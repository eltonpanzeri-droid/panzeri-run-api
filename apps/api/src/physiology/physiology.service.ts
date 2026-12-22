import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { confidenceFor, effectiveReference, REPORTED_RESULTS_LIMITATION, withCurrentZones, type ReferencePayload } from './operational-reference';
import { ageOn, estimateFromPerformance, estimateThresholdsAndZones, formatPaceSeconds, kmhToPaceSeconds, MODEL_VERSION, normalizeSex, resolveHrMax, zonesFrom, type Indicator, type Origin } from './physiology-models';
import { ASSESSMENT_METHODS, INDICATOR_UNITS, METHOD_LABELS, normalizeExternalResults, parsePerformedAt, type CanonicalKey, type ExternalResultsInput } from './physiology-input';
import { composeIndicators, nextReassessmentDue, selectReference } from './reference-selection';
import { buildRows, buildZonesFromValues, THREE_KM_PRECISION_NOTE, type ReferenceTable } from './reference-tables';
import { LATEST_TEST_ORDER } from '../fitness-tests/performance-calculations';

// Testes físicos, Lote 2 (30/10/2026). Três camadas separadas:
//  1) PhysiologicalAssessment.rawResults (e FitnessTest.totalSeconds/FC/notes): o que foi informado, nunca recalculado;
//  2) PhysiologicalIndicator: valores medidos, informados ou estimados, com origem, confiança e faixa;
//  3) OperationalReference: referência vigente que a IA lê; histórico append-only, com justificativa.
// Nenhuma chamada de rede ou de IA acontece dentro das transações.

type Tx = Prisma.TransactionClient;
export interface Actor { id: string; role: string }
export interface ThreeKmInput { totalSeconds: number; avgHeartRate?: number | null; maxHeartRate?: number | null; environment: string; notes?: string | null; performedAt?: string | null; weightKg?: number | null }
export interface TestRecordedEvent { userId: string; method: string; assessmentId: string | null; fitnessTestId: string | null; source: 'student' | 'coach' }
export interface ExternalInput { method: string; methodLabel?: string | null; performedAt: string; results: ExternalResultsInput; notes?: string | null; weightKg?: number | null }

const MEASURED_BY_PROFESSIONAL = new Set(['ergospirometry', 'lactate']);
const brtToday = (now: Date) => new Date(now.getTime() - 3 * 3_600_000);
const dateKey = (d: Date) => d.toISOString().slice(0, 10);
const brDate = (d: Date) => `${dateKey(d).slice(8, 10)}/${dateKey(d).slice(5, 7)}/${dateKey(d).slice(0, 4)}`;

@Injectable()
export class PhysiologyService {
  private readonly logger = new Logger(PhysiologyService.name);
  constructor(private readonly prisma: PrismaService) {}

  // 22/12/2026: ouvintes avisados DEPOIS de um teste novo ser gravado (avisos ao treinador e e-mail da aluna; ver physical-test-notices.service.ts). Falha de ouvinte nunca afeta o registro.
  private readonly recordedListeners: Array<(event: TestRecordedEvent) => unknown> = [];
  onRecorded(listener: (event: TestRecordedEvent) => unknown) {
    this.recordedListeners.push(listener);
  }
  private emitRecorded(event: TestRecordedEvent) {
    for (const listener of this.recordedListeners) {
      void Promise.resolve()
        .then(() => listener(event))
        .catch((error) => this.logger.warn(`Ouvinte do teste registrado falhou (nao bloqueia): ${(error as Error).message?.slice(0, 120)}`));
    }
  }

  private async userFacts(db: Pick<PrismaService, 'user'> | Tx, userId: string) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { birthDate: true, sex: true } });
    if (!user) throw new NotFoundException('Aluno não encontrado.');
    return { sex: normalizeSex(user.sex), birthDate: user.birthDate };
  }

  // ---- teste de 3 km (criação, edição e recálculo usam o mesmo caminho) ----
  async saveThreeKm(userId: string, input: ThreeKmInput, testId?: string) {
    const now = new Date();
    const performedAt = input.performedAt ? parsePerformedAt(input.performedAt, brtToday(now)) : new Date(`${dateKey(brtToday(now))}T00:00:00.000Z`);
    if (!performedAt) throw new BadRequestException('Data do teste inválida. Use uma data existente que não seja futura.');
    if (testId) {
      const existing = await this.prisma.fitnessTest.findFirst({ where: { id: testId, userId, testType: '3km' }, select: { id: true } });
      if (!existing) throw new NotFoundException('Teste não encontrado.');
    }
    const facts = await this.userFacts(this.prisma, userId);
    const saved = await this.prisma.$transaction(async (tx) => {
      const test = await this.applyThreeKm(tx, userId, facts, { ...input, performedAt, ...(testId ? { editedBy: { id: userId, role: 'student' } } : {}) }, testId);
      await this.refreshReference(tx, userId);
      return test;
    });
    if (!testId) this.emitRecorded({ userId, method: 'three_km', assessmentId: null, fitnessTestId: saved.id, source: 'student' });
    return saved;
  }

  private async applyThreeKm(tx: Tx, userId: string, facts: { sex: ReturnType<typeof normalizeSex>; birthDate: Date | null }, input: Omit<ThreeKmInput, 'performedAt'> & { performedAt: Date; source?: string; assessmentCreatedAt?: Date; editedBy?: Actor }, testId?: string) {
    const estimate = estimateFromPerformance({ distanceMeters: 3000, totalSeconds: input.totalSeconds, observedMaxHeartRate: input.maxHeartRate ?? null, sex: facts.sex, age: ageOn(facts.birthDate, input.performedAt) });
    const vo2 = estimate.indicators.find((i) => i.key === 'vo2max')!.value;
    const vvo2 = estimate.indicators.find((i) => i.key === 'vvo2max_kmh')!.value;
    // Colunas legadas (lidas por agentes, medalhas e painel): recebem o valor do modelo vigente. O resultado original não muda.
    const derived = { vo2maxEstimated: vo2, vvo2Kmh: vvo2, paceSecondsPerKm: Math.round(input.totalSeconds / 3), performedAt: input.performedAt, modelVersion: MODEL_VERSION };
    const raw = { totalSeconds: input.totalSeconds, avgHeartRate: input.avgHeartRate ?? null, maxHeartRate: input.maxHeartRate ?? null, environment: input.environment, notes: input.notes ?? null };
    // Edicao (nao recalculo do modelo): o valor anterior fica guardado antes de qualquer mudanca.
    if (testId && input.editedBy) {
      const current = await tx.physiologicalAssessment.findUnique({ where: { fitnessTestId: testId }, select: { id: true } });
      if (current) await this.snapshotBeforeEdit(tx, current.id, userId, input.editedBy);
    }
    const test = testId
      ? await tx.fitnessTest.update({ where: { id: testId }, data: { totalSeconds: input.totalSeconds, avgHeartRate: input.avgHeartRate, maxHeartRate: input.maxHeartRate, environment: input.environment, notes: input.notes, ...derived }, select: { id: true, testType: true, totalSeconds: true, paceSecondsPerKm: true, vo2maxEstimated: true, vvo2Kmh: true, environment: true, createdAt: true } })
      : await tx.fitnessTest.create({ data: { userId, testType: '3km', totalSeconds: input.totalSeconds, avgHeartRate: input.avgHeartRate, maxHeartRate: input.maxHeartRate, environment: input.environment, notes: input.notes, ...derived }, select: { id: true, testType: true, totalSeconds: true, paceSecondsPerKm: true, vo2maxEstimated: true, vvo2Kmh: true, environment: true, createdAt: true } });
    await this.persistAssessment(tx, {
      userId, method: 'three_km', methodLabel: null, performedAt: input.performedAt, source: input.source ?? 'student', enteredByUserId: userId,
      rawResults: raw, limitations: estimate.limitations, notes: input.notes ?? null, weightKg: input.weightKg, fitnessTestId: test.id, indicators: estimate.indicators, createdAt: input.assessmentCreatedAt, keepProvenance: Boolean(input.editedBy),
    });
    return test;
  }

  // ---- avaliação externa (ergoespirometria, Cooper, 5 km, lactato, outro) ----
  // Validação e cálculo dos indicadores: UM só caminho, usado ao registrar e ao editar. `professional` = o teste vale como medido pelo treinador (origem do registro, não de quem edita).
  private async prepareExternal(userId: string, input: ExternalInput, professional: boolean) {
    if (!ASSESSMENT_METHODS.includes(input.method as (typeof ASSESSMENT_METHODS)[number])) throw new BadRequestException('Método de avaliação desconhecido.');
    const now = new Date();
    const performedAt = parsePerformedAt(input.performedAt, brtToday(now));
    if (!performedAt) throw new BadRequestException('Data da avaliação inválida. Use uma data existente que não seja futura.');
    const normalized = normalizeExternalResults(input.method, input.results ?? {});
    if (normalized.errors.length > 0) throw new BadRequestException(normalized.errors);
    const facts = await this.userFacts(this.prisma, userId);
    const origin: Origin = professional && MEASURED_BY_PROFESSIONAL.has(input.method) ? 'measured' : 'reported';
    const confidence = 'alta'; // medido ou informado pelo aluno: o resultado registrado é respeitado

    const indicators: Indicator[] = (Object.entries(normalized.indicators) as Array<[CanonicalKey, number]>).map(([key, value]) => ({
      key, value, unit: INDICATOR_UNITS[key], origin, confidence, basis: { informadoPor: professional ? 'treinador' : 'aluno' },
    }));
    const limitations: string[] = [];
    const providedKeys = new Set(indicators.map((i) => i.key));
    const provided = normalized.indicators;

    if (normalized.performance) {
      const estimate = estimateFromPerformance({
        distanceMeters: normalized.performance.distanceMeters, totalSeconds: normalized.performance.totalSeconds, sex: facts.sex, age: ageOn(facts.birthDate, performedAt),
        provided: { vo2max: provided.vo2max, vvo2max_kmh: provided.vvo2max_kmh, hrmax_bpm: provided.hrmax_bpm },
      });
      for (const item of estimate.indicators) if (!providedKeys.has(item.key as CanonicalKey)) indicators.push(item);
      limitations.push(...estimate.limitations);
    } else if (provided.vvo2max_kmh !== undefined && (provided.l1_speed_kmh === undefined || provided.l2_speed_kmh === undefined)) {
      // Resultado fisiológico sem L1/L2: estima os limiares a partir da velocidade informada, sem inventar VO₂.
      const hr = resolveHrMax({ provided: provided.hrmax_bpm ?? null, observed: null, sex: facts.sex, age: ageOn(facts.birthDate, performedAt) });
      if (hr.indicator && !providedKeys.has('hrmax_bpm')) indicators.push(hr.indicator);
      limitations.push(...hr.limitations);
      const thresholds = estimateThresholdsAndZones({ vvo2: provided.vvo2max_kmh, vo2: provided.vo2max ?? null, hrMax: hr.hrMax, hrIsReal: provided.hrmax_bpm !== undefined, sex: facts.sex, lowBase: false });
      for (const item of thresholds.indicators) if (!providedKeys.has(item.key as CanonicalKey)) indicators.push(item);
    }
    if (origin === 'reported') limitations.push(REPORTED_RESULTS_LIMITATION);
    const label = input.methodLabel?.trim().slice(0, 80) || null;
    return { performedAt, indicators, limitations, label };
  }

  async recordExternal(userId: string, input: ExternalInput, actor: Actor) {
    const professional = actor.role === 'coach' || actor.role === 'admin';
    const { performedAt, indicators, limitations, label } = await this.prepareExternal(userId, input, professional);
    const saved = await this.prisma.$transaction(async (tx) => {
      const assessment = await this.persistAssessment(tx, {
        userId, method: input.method, methodLabel: input.method === 'other' ? label : null, performedAt, source: professional ? 'coach' : 'student', enteredByUserId: actor.id,
        rawResults: input.results as unknown as Prisma.InputJsonValue, limitations, notes: input.notes?.trim() || null, weightKg: input.weightKg, fitnessTestId: null, indicators,
      });
      await this.refreshReference(tx, userId);
      return { id: assessment.id };
    });
    this.emitRecorded({ userId, method: input.method, assessmentId: saved.id, fitnessTestId: null, source: professional ? 'coach' : 'student' });
    return saved;
  }

  // ---- edição de um teste já registrado (17/12/2026, ordem de Elton: aluna e treinador) ----
  // Mesmo cálculo do registro (prepareExternal/applyThreeKm), a origem do registro (aluno ou treinador) e a data de cadastro permanecem, o valor ANTERIOR fica guardado
  // (PhysiologicalAssessmentEdit) e a referência operacional que a IA lê é recalculada na mesma transação. Nada de rede ou IA dentro dela.
  async editAssessment(userId: string, assessmentId: string, input: ExternalInput, actor: Actor) {
    const existing = await this.prisma.physiologicalAssessment.findFirst({ where: { id: assessmentId, userId, domain: 'aerobic' }, include: { fitnessTest: true } });
    if (!existing) throw new NotFoundException('Teste não encontrado.');
    if (existing.fitnessTestId && existing.fitnessTest) {
      // teste de 3 km com registro legado: o método não muda; vale o tempo (e a FC máxima, quando informada); ambiente e FC média continuam os do registro.
      if (input.method !== 'three_km') throw new BadRequestException('O método de um teste de 3 km não pode ser alterado. Registre um novo teste.');
      const normalized = normalizeExternalResults('three_km', input.results ?? {});
      if (normalized.errors.length > 0) throw new BadRequestException(normalized.errors);
      const totalSeconds = normalized.performance?.totalSeconds;
      if (!totalSeconds) throw new BadRequestException('Informe o tempo do teste de 3 km.');
      if (totalSeconds < 300 || totalSeconds > 7200) throw new BadRequestException('O tempo do teste de 3 km deve ficar entre 5:00 e 2:00:00.');
      const now = new Date();
      const performedAt = parsePerformedAt(input.performedAt, brtToday(now));
      if (!performedAt) throw new BadRequestException('Data da avaliação inválida. Use uma data existente que não seja futura.');
      const facts = await this.userFacts(this.prisma, userId);
      const maxHeartRate = normalized.indicators.hrmax_bpm != null ? Math.round(normalized.indicators.hrmax_bpm) : existing.fitnessTest.maxHeartRate;
      await this.prisma.$transaction(async (tx) => {
        await this.applyThreeKm(tx, userId, facts, {
          totalSeconds, avgHeartRate: existing.fitnessTest!.avgHeartRate, maxHeartRate, environment: existing.fitnessTest!.environment, notes: input.notes?.trim() || null,
          performedAt, weightKg: input.weightKg ?? existing.weightKg, editedBy: actor,
        }, existing.fitnessTestId!);
        await this.refreshReference(tx, userId);
      });
      return { id: existing.id };
    }
    const professionalRecord = existing.source === 'coach';
    const { performedAt, indicators, limitations, label } = await this.prepareExternal(userId, input, professionalRecord);
    await this.prisma.$transaction(async (tx) => {
      await this.snapshotBeforeEdit(tx, existing.id, userId, actor);
      await this.persistAssessment(tx, {
        userId, method: input.method, methodLabel: input.method === 'other' ? label : null, performedAt, source: existing.source, enteredByUserId: existing.enteredByUserId,
        rawResults: input.results as unknown as Prisma.InputJsonValue, limitations, notes: input.notes?.trim() || null, weightKg: input.weightKg, fitnessTestId: null, indicators,
        keepProvenance: true, assessmentId: existing.id, createdAt: existing.createdAt,
      });
      await this.refreshReference(tx, userId);
    });
    return { id: existing.id };
  }

  // Guarda o estado completo ANTES da edição (resultado informado, indicadores, coluna legada do 3 km, quem editou).
  private async snapshotBeforeEdit(tx: Tx, assessmentId: string, userId: string, actor: Actor) {
    const current = await tx.physiologicalAssessment.findUnique({ where: { id: assessmentId }, include: { indicators: true, fitnessTest: true } });
    if (!current) return;
    const previous = {
      method: current.method, methodLabel: current.methodLabel, performedAt: dateKey(current.performedAt), weightKg: current.weightKg, source: current.source, enteredByUserId: current.enteredByUserId,
      rawResults: current.rawResults, limitations: current.limitations, notes: current.notes,
      indicators: current.indicators.map((i) => ({ key: i.key, value: i.value, unit: i.unit, origin: i.origin, confidence: i.confidence, rangeLow: i.rangeLow, rangeHigh: i.rangeHigh, modelVersion: i.modelVersion, basis: i.basis })),
      fitnessTest: current.fitnessTest ? {
        totalSeconds: current.fitnessTest.totalSeconds, avgHeartRate: current.fitnessTest.avgHeartRate, maxHeartRate: current.fitnessTest.maxHeartRate, environment: current.fitnessTest.environment, notes: current.fitnessTest.notes,
        vo2maxEstimated: current.fitnessTest.vo2maxEstimated, vvo2Kmh: current.fitnessTest.vvo2Kmh, paceSecondsPerKm: current.fitnessTest.paceSecondsPerKm, performedAt: current.fitnessTest.performedAt ? dateKey(current.fitnessTest.performedAt) : null, modelVersion: current.fitnessTest.modelVersion,
      } : null,
    };
    await tx.physiologicalAssessmentEdit.create({ data: { assessmentId, userId, editedByUserId: actor.id, editedByRole: actor.role, previous: previous as unknown as Prisma.InputJsonValue } });
  }

  private async persistAssessment(tx: Tx, a: { userId: string; method: string; methodLabel: string | null; performedAt: Date; source: string; enteredByUserId: string | null; rawResults: unknown; limitations: string[]; notes: string | null; weightKg?: number | null; fitnessTestId: string | null; indicators: Indicator[]; createdAt?: Date; /** edicao: a origem (aluno/treinador) e quem registrou o teste continuam os do registro original */ keepProvenance?: boolean; assessmentId?: string }) {
    const data = {
      method: a.method, methodLabel: a.methodLabel, performedAt: a.performedAt, ...(a.keepProvenance ? {} : { source: a.source, enteredByUserId: a.enteredByUserId }),
      rawResults: a.rawResults as Prisma.InputJsonValue, limitations: a.limitations as unknown as Prisma.InputJsonValue, notes: a.notes,
      ...(a.weightKg != null ? { weightKg: a.weightKg } : {}),
    };
    const existing = a.assessmentId ? { id: a.assessmentId, createdAt: a.createdAt } : a.fitnessTestId ? await tx.physiologicalAssessment.findUnique({ where: { fitnessTestId: a.fitnessTestId }, select: { id: true, createdAt: true } }) : null;
    // A edição de um teste de 3 km do próprio aluno substitui o resultado informado; a data de cadastro original permanece.
    const assessment = existing
      ? await tx.physiologicalAssessment.update({ where: { id: existing.id }, data })
      : await tx.physiologicalAssessment.create({ data: { ...data, source: a.source, enteredByUserId: a.enteredByUserId, userId: a.userId, fitnessTestId: a.fitnessTestId, ...(a.createdAt ? { createdAt: a.createdAt } : {}) } });
    // Teste NOVO (nao edicao nem recalculo): a escolha anterior do aluno deixa de valer e o pedido de teste foi atendido.
    if (!existing && !a.createdAt) await tx.user.update({ where: { id: a.userId }, data: { mainAssessmentId: null, testRequestedAt: null } });
    await tx.physiologicalIndicator.deleteMany({ where: { assessmentId: assessment.id } });
    if (a.indicators.length > 0) {
      await tx.physiologicalIndicator.createMany({
        data: a.indicators.map((i) => ({
          assessmentId: assessment.id, userId: a.userId, key: i.key, value: i.value, unit: i.unit, origin: i.origin, confidence: i.confidence,
          rangeLow: i.rangeLow ?? null, rangeHigh: i.rangeHigh ?? null, modelVersion: i.origin === 'estimated' ? MODEL_VERSION : null, basis: i.basis as Prisma.InputJsonValue,
        })),
      });
    }
    return assessment;
  }

  // ---- referência operacional (camada 3), recalculada a partir das avaliações ----
  async refreshReference(tx: Tx, userId: string) {
    const built = await this.buildProfile(tx, userId);
    if (!built) return null;
    const latestTests = await tx.operationalReference.findFirst({ where: { userId, source: 'tests' }, orderBy: { version: 'desc' }, select: { payload: true } });
    if ((latestTests?.payload as { signature?: string } | null)?.signature === built.signature) return null; // nada mudou: idempotente
    const justification = `Referência recalculada a partir das avaliações: ${built.referenceLabel}. Motivo da escolha: ${built.reasonText}`;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const last = await tx.operationalReference.findFirst({ where: { userId }, orderBy: { version: 'desc' }, select: { version: true } });
      try {
        return await tx.operationalReference.create({ data: { userId, version: (last?.version ?? 0) + 1, source: 'tests', referenceAssessmentId: built.profile.reference!.assessmentId, payload: { ...built.profile, signature: built.signature } as unknown as Prisma.InputJsonValue, justification } });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      }
    }
    throw new Error('Não foi possível gravar a referência operacional (concorrência).');
  }

  private async buildProfile(db: Pick<PrismaService, 'physiologicalAssessment' | 'user'> | Tx, userId: string) {
    const rows = await db.physiologicalAssessment.findMany({ where: { userId, domain: 'aerobic' }, include: { indicators: true } });
    const chosen = await db.user.findUnique({ where: { id: userId }, select: { mainAssessmentId: true } });
    const choice = selectReference(rows, chosen?.mainAssessmentId);
    if (!choice) return null;
    const byAssessment = new Map(rows.map((r) => [r.id, r.indicators.map((i) => ({ key: i.key, value: i.value, origin: i.origin }))]));
    const merged = composeIndicators(choice, rows, byAssessment);
    const detail = (assessmentId: string, key: string) => rows.find((r) => r.id === assessmentId)?.indicators.find((i) => i.key === key);
    const indicators = merged.map((m) => {
      const d = detail(m.assessmentId, m.key)!;
      const isSpeed = m.key.endsWith('speed_kmh') || m.key === 'vvo2max_kmh';
      return {
        key: m.key, value: m.value, unit: d.unit, origin: m.origin, confidence: confidenceFor(m.origin, d.confidence), rangeLow: d.rangeLow, rangeHigh: d.rangeHigh,
        ...(isSpeed ? { paceSecondsPerKm: Math.round(kmhToPaceSeconds(m.value)), pace: `${formatPaceSeconds(kmhToPaceSeconds(m.value))}/km` } : {}),
        from: { assessmentId: m.assessmentId, method: m.method, performedAt: dateKey(m.performedAt), fromReference: m.fromReference },
      };
    });
    const val = (key: string) => indicators.find((i) => i.key === key)?.value ?? null;
    const l1 = val('l1_speed_kmh'), l2 = val('l2_speed_kmh'), top = val('vvo2max_kmh');
    const zones = l1 != null && l2 != null && top != null ? zonesFrom({ l1, l2, vvo2: top, l1Hr: val('l1_hr_bpm'), l2Hr: val('l2_hr_bpm'), hrMax: val('hrmax_bpm') }) : null;
    const ref = choice.reference;
    const referenceLabel = `${ref.methodLabel ?? METHOD_LABELS[ref.method] ?? ref.method} | ${brDate(ref.performedAt)}`;
    const reasonText = {
      escolha_do_aluno: 'escolhida pelo aluno como referência principal.',
      unica: 'única avaliação registrada.', mais_recente: 'avaliação mais recente.',
      ergoespirometria_ate_60_dias: 'ergoespirometria feita até 60 dias antes da avaliação mais recente.',
      mais_recente_ergoespirometria_antiga: 'avaliação mais recente (a ergoespirometria tem mais de 60 dias de diferença).',
    }[choice.reason];
    const limitations = [...new Set([...(Array.isArray(ref.limitations) ? (ref.limitations as string[]) : []), ...(merged.some((m) => !m.fromReference) ? ['Alguns indicadores vêm de outra avaliação, com método e data indicados em cada um.'] : [])])];
    const due = nextReassessmentDue(rows);
    const profile = {
      reference: { assessmentId: ref.id, method: ref.method, methodLabel: ref.methodLabel ?? METHOD_LABELS[ref.method] ?? ref.method, performedAt: dateKey(ref.performedAt), reason: choice.reason, gapDays: choice.gapDays, label: `Avaliação de referência atual: ${referenceLabel}` },
      indicators, zones, limitations, modelVersion: MODEL_VERSION,
      nextReassessmentDueAt: due ? dateKey(due) : null,
    };
    // A assinatura inclui o motivo da escolha e todas as avaliacoes existentes: uma avaliacao nova gera nova versao mesmo quando a referencia continua a mesma (a IA precisa do motivo atual).
    const signature = JSON.stringify([ref.id, choice.reason, choice.gapDays, rows.map((r) => r.id).sort(), indicators.map((i) => [i.key, i.value, i.from.assessmentId]), MODEL_VERSION]);
    return { profile, signature, referenceLabel, reasonText };
  }

  // 10/12/2026: o aluno escolhe qual avaliacao e' a principal das zonas (so' as proprias).
  async setMainReference(userId: string, assessmentId: string) {
    const found = await this.prisma.physiologicalAssessment.findFirst({ where: { id: assessmentId, userId, domain: 'aerobic' }, select: { id: true } });
    if (!found) throw new NotFoundException('Avaliação não encontrada.');
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { mainAssessmentId: assessmentId } });
      await this.refreshReference(tx, userId);
    });
    return this.profile(userId);
  }

  async requestThreeKmTest(userId: string, requested: boolean) {
    await this.prisma.user.update({ where: { id: userId }, data: { testRequestedAt: requested ? new Date() : null } });
    return { requested };
  }

  async profile(userId: string) {
    const built = await this.buildProfile(this.prisma, userId);
    const assessments = await this.prisma.physiologicalAssessment.findMany({ where: { userId }, orderBy: [{ performedAt: 'desc' }, { createdAt: 'desc' }], select: { id: true, method: true, methodLabel: true, performedAt: true, source: true, rawResults: true, createdAt: true } });
    const operational = (await this.effective(userId))?.row ?? null;
    const choices = await this.prisma.user.findUnique({ where: { id: userId }, select: { testRequestedAt: true } });
    return {
      testRequested: Boolean(choices?.testRequestedAt),
      ...(built?.profile ?? { reference: null, indicators: [], zones: null, limitations: [], modelVersion: MODEL_VERSION, nextReassessmentDueAt: null }),
      assessments: assessments.map((a) => ({ id: a.id, method: a.method, methodLabel: a.methodLabel ?? METHOD_LABELS[a.method] ?? a.method, performedAt: dateKey(a.performedAt), source: a.source, rawResults: a.rawResults, createdAt: a.createdAt })),
      operationalReference: operational ? { version: operational.version, source: operational.source, justification: operational.justification, createdAt: operational.createdAt, payload: withCurrentZones(operational.payload) } : null,
    };
  }

  // Painel do treinador (08/12/2026): TODOS os testes do aluno (qualquer método, inclusive 3 km antigos ainda fora da estrutura nova)
  // e a versão da referência que o programa ativo registrou ao ser gerado. Só leitura.
  async coachTests(userId: string) {
    const [assessments, legacy, plan] = await Promise.all([
      this.prisma.physiologicalAssessment.findMany({ where: { userId }, include: { edits: { orderBy: { createdAt: 'desc' } } }, orderBy: [{ performedAt: 'desc' }, { createdAt: 'desc' }] }),
      this.prisma.fitnessTest.findMany({ where: { userId, assessment: null }, orderBy: LATEST_TEST_ORDER }),
      this.prisma.trainingPlan.findFirst({ where: { userId, status: 'active' }, orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }], select: { planCode: true, createdAt: true, inputSnapshot: true } }),
    ]);
    const operational = await this.prisma.operationalReference.findFirst({ where: { userId, source: 'tests' }, orderBy: { version: 'desc' }, select: { version: true } });
    const used = (plan?.inputSnapshot as { physiologicalReference?: { testsVersion?: number | null } | null } | null | undefined)?.physiologicalReference;
    const programStatus = !plan ? 'sem_programa'
      : used === undefined ? 'desconhecido'
      : operational ? (used?.testsVersion === operational.version ? 'usou' : 'anterior_ao_teste')
      : 'desconhecido';
    return {
      tests: [
        ...assessments.map((a) => ({ id: a.id, method: a.method, methodLabel: a.methodLabel ?? METHOD_LABELS[a.method] ?? a.method, performedAt: dateKey(a.performedAt), registeredAt: a.createdAt, source: a.source, results: a.rawResults, notes: a.notes, weightKg: a.weightKg, editable: true, edits: a.edits.map((e) => ({ editedAt: e.createdAt, editedByRole: e.editedByRole, previous: e.previous })) })),
        ...legacy.map((t) => ({ id: t.id, methodLabel: 'Teste de 3 km (registro antigo)', performedAt: dateKey(t.performedAt ?? brtToday(t.createdAt)), registeredAt: t.createdAt, source: 'student', results: { totalSeconds: t.totalSeconds, avgHeartRate: t.avgHeartRate, maxHeartRate: t.maxHeartRate, environment: t.environment }, notes: t.notes })),
      ],
      program: plan ? { planCode: plan.planCode, createdAt: plan.createdAt, status: programStatus } : { planCode: null, createdAt: null, status: programStatus },
    };
  }

  // Versão vigente da referência (a mesma regra que a IA usa).
  private async effective(userId: string) {
    const rows = await this.prisma.operationalReference.findMany({ where: { userId }, orderBy: { version: 'desc' }, take: 50 });
    const { current } = effectiveReference(rows.map((r) => ({ ...r, payload: r.payload as unknown as ReferencePayload })));
    return current ? { row: current } : null;
  }

  // Tabelas de referência (08/12/2026): uma por teste e uma por ajuste de referência (treinos ou treinador), da mais nova para a mais antiga.
  async tables(userId: string) {
    const [user, assessments, adjustments, latest] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { heightCm: true, mainAssessmentId: true } }),
      this.prisma.physiologicalAssessment.findMany({ where: { userId, domain: 'aerobic' }, include: { indicators: true }, orderBy: [{ performedAt: 'desc' }, { createdAt: 'desc' }] }),
      this.prisma.operationalReference.findMany({ where: { userId, source: { in: ['ai_adjustment', 'coach_adjustment'] } }, orderBy: { version: 'desc' } }),
      this.effective(userId),
    ]);
    const adjusted = latest && latest.row.source !== 'tests' ? latest.row.id : null;
    const referenceId = adjusted ? null : selectReference(assessments, user?.mainAssessmentId)?.reference.id ?? null;
    const fromTests: ReferenceTable[] = assessments.map((a) => ({
      id: a.id, kind: 'teste', method: a.method, title: a.methodLabel ?? METHOD_LABELS[a.method] ?? a.method, date: dateKey(a.performedAt), current: a.id === referenceId,
      weightKg: a.weightKg ?? null, note: a.method === 'three_km' ? THREE_KM_PRECISION_NOTE : null, justification: null,
      rows: buildRows(a.indicators), zones: buildZonesFromValues(a.indicators),
      chartValues: Object.fromEntries(a.indicators.map((i) => [i.key, i.value])), changes: [],
    }));
    const fromAdjustments: ReferenceTable[] = adjustments.map((row) => {
      const payload = row.payload as unknown as ReferencePayload;
      const changes = payload.adjustment?.changes ?? [];
      return {
        id: row.id, kind: 'ajuste', method: null, title: row.source === 'coach_adjustment' ? 'Ajustada pelo treinador' : 'Ajustada pelos treinos',
        date: dateKey(brtToday(row.createdAt)), current: row.id === adjusted, weightKg: null, note: null, justification: row.justification,
        rows: buildRows(payload.indicators), zones: buildZonesFromValues(payload.indicators),
        chartValues: Object.fromEntries(changes.map((c) => [c.key, c.to])), changes: changes.map((c) => ({ key: c.key, from: c.from, to: c.to })),
      };
    });
    // `zones` = zonas em uso agora (as que a IA recebe), que podem combinar indicadores de mais de um teste.
    const zones = latest ? withCurrentZones(latest.row.payload).zones : null;
    return { heightCm: user?.heightCm ?? null, zones, tables: [...fromAdjustments, ...fromTests].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)) };
  }

  // Histórico para gráfico e tabela: só pontos que existem (nada de ponto artificial quando o indicador falta).
  async history(userId: string, filter: { method?: string; indicator?: string }) {
    const rows = await this.prisma.physiologicalAssessment.findMany({
      where: { userId, domain: 'aerobic', ...(filter.method && filter.method !== 'all' ? { method: filter.method } : {}) },
      include: { indicators: (filter.indicator ? { where: { key: filter.indicator } } : true) as true }, orderBy: [{ performedAt: 'asc' }, { createdAt: 'asc' }],
    });
    const built = await this.buildProfile(this.prisma, userId);
    const referenceId = built?.profile.reference.assessmentId ?? null;
    return rows.map((r) => ({
      assessmentId: r.id, performedAt: dateKey(r.performedAt), method: r.method, methodLabel: r.methodLabel ?? METHOD_LABELS[r.method] ?? r.method, rawResults: r.rawResults, weightKg: r.weightKg, notes: r.notes, hasFitnessTest: r.fitnessTestId != null,
      isReference: r.id === referenceId,
      indicators: r.indicators.map((i) => ({ key: i.key, value: i.value, unit: i.unit, origin: i.origin, confidence: confidenceFor(i.origin, i.confidence) })),
    }));
  }

  // ---- recálculo dos 3 km antigos com o modelo vigente (idempotente; o resultado original não é tocado) ----
  async recomputeLegacy(opts: { dryRun: boolean }) {
    const tests = await this.prisma.fitnessTest.findMany({
      where: { testType: '3km', OR: [{ modelVersion: null }, { modelVersion: { not: MODEL_VERSION } }] },
      orderBy: { createdAt: 'asc' },
    });
    const users = new Set<string>();
    const sample: Array<{ id: string; totalSeconds: number; vo2Before: number; vo2After: number | null }> = [];
    let updated = 0;
    for (const test of tests) {
      const performedAt = test.performedAt ?? new Date(`${dateKey(brtToday(test.createdAt))}T00:00:00.000Z`);
      const facts = await this.userFacts(this.prisma, test.userId);
      if (opts.dryRun) {
        const e = estimateFromPerformance({ distanceMeters: 3000, totalSeconds: test.totalSeconds, observedMaxHeartRate: test.maxHeartRate, sex: facts.sex, age: ageOn(facts.birthDate, performedAt) });
        if (sample.length < 20) sample.push({ id: test.id, totalSeconds: test.totalSeconds, vo2Before: test.vo2maxEstimated, vo2After: e.indicators.find((i) => i.key === 'vo2max')?.value ?? null });
        continue;
      }
      await this.prisma.$transaction(async (tx) => {
        await this.applyThreeKm(tx, test.userId, facts, { totalSeconds: test.totalSeconds, avgHeartRate: test.avgHeartRate, maxHeartRate: test.maxHeartRate, environment: test.environment, notes: test.notes, performedAt, assessmentCreatedAt: test.createdAt }, test.id);
      });
      users.add(test.userId);
      updated += 1;
    }
    if (!opts.dryRun) for (const userId of users) await this.prisma.$transaction((tx) => this.refreshReference(tx, userId));
    this.logger.log(`recomputeLegacy dryRun=${opts.dryRun} candidatos=${tests.length} atualizados=${updated}`);
    return { dryRun: opts.dryRun, candidates: tests.length, updated, users: users.size, sample };
  }
}
