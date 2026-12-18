import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PhysiologyService } from '../src/physiology/physiology.service';

// Edição de testes físicos (17/12/2026, ordem de Elton: aluna e treinador; o valor anterior fica guardado). Banco em memória.
let seq = 0;
const id = () => `id${++seq}`;

function fakeDb(users: Record<string, { birthDate: Date | null; sex: string | null }>) {
  const t = { fitness: [] as any[], assess: [] as any[], ind: [] as any[], ref: [] as any[], edits: [] as any[] };
  const match = (row: any, where: any = {}): boolean => Object.entries(where).every(([k, v]) => row[k] === v);
  const withRel = (r: any, include?: any) => ({
    ...r,
    ...(include?.indicators ? { indicators: t.ind.filter((i) => i.assessmentId === r.id) } : {}),
    ...(include?.fitnessTest ? { fitnessTest: t.fitness.find((f) => f.id === r.fitnessTestId) ?? null } : {}),
  });
  const db: any = {
    user: { findUnique: async ({ where }: any) => users[where.id] ?? null, update: async ({ where, data }: any) => Object.assign(users[where.id], data) },
    fitnessTest: {
      create: async ({ data }: any) => { const row = { id: id(), createdAt: new Date('2026-10-30T12:00:00Z'), ...data }; t.fitness.push(row); return row; },
      update: async ({ where, data }: any) => { const row = t.fitness.find((r) => r.id === where.id); Object.assign(row, data); return row; },
    },
    physiologicalAssessment: {
      findMany: async ({ where, include }: any) => t.assess.filter((x) => match(x, where)).map((r) => withRel(r, include)),
      findFirst: async ({ where, include }: any) => { const r = t.assess.find((x) => match(x, where)); return r ? withRel(r, include) : null; },
      findUnique: async ({ where, include }: any) => { const r = t.assess.find((x) => (where.id ? x.id === where.id : x.fitnessTestId === where.fitnessTestId)); return r ? withRel(r, include) : null; },
      create: async ({ data }: any) => { const row = { id: id(), domain: 'aerobic', createdAt: new Date('2026-10-30T12:00:00Z'), ...data }; t.assess.push(row); return row; },
      update: async ({ where, data }: any) => { const row = t.assess.find((r) => r.id === where.id); Object.assign(row, data); return row; },
    },
    physiologicalAssessmentEdit: { create: async ({ data }: any) => { t.edits.push({ id: id(), createdAt: new Date(), ...data }); } },
    physiologicalIndicator: {
      deleteMany: async ({ where }: any) => { t.ind = t.ind.filter((i) => i.assessmentId !== where.assessmentId); },
      createMany: async ({ data }: any) => { t.ind.push(...data.map((d: any) => ({ id: id(), ...d }))); },
    },
    operationalReference: {
      findFirst: async ({ where }: any) => [...t.ref].filter((r) => match(r, where)).sort((a, b) => b.version - a.version)[0] ?? null,
      create: async ({ data }: any) => { const row = { id: id(), createdAt: new Date(), ...data }; t.ref.push(row); return row; },
    },
    $transaction: async (fn: any) => fn(db),
  };
  return { db, t };
}

const A = 'alunoA', B = 'alunoB', COACH = { id: 'treinador', role: 'coach' }, STUDENT = { id: A, role: 'student' };
const users = { [A]: { birthDate: new Date('1985-05-10'), sex: 'masculino' }, [B]: { birthDate: new Date('1990-01-01'), sex: 'feminino' } };
const vo2 = (t: any, assessmentId: string) => t.ind.find((i: any) => i.assessmentId === assessmentId && i.key === 'vo2max');

describe('edição de teste físico', () => {
  it('a aluna corrige um teste que ela informou: valor novo vale, o antigo fica guardado, origem e cadastro originais continuam e a referência da IA é recalculada', async () => {
    const { db, t } = fakeDb(users);
    const svc = new PhysiologyService(db);
    const { id: assessmentId } = await svc.recordExternal(A, { method: 'ergospirometry', performedAt: '2026-10-10', results: { vo2max: 56.2, vvo2max_kmh: 17.5 } }, STUDENT);
    const refsBefore = t.ref.length;
    await svc.editAssessment(A, assessmentId, { method: 'ergospirometry', performedAt: '2026-10-11', results: { vo2max: 52.0, vvo2max_kmh: 16.5 }, notes: 'digitei errado' }, STUDENT);
    expect(vo2(t, assessmentId)).toMatchObject({ value: 52, origin: 'reported' });
    expect(t.assess[0]).toMatchObject({ source: 'student', enteredByUserId: A, notes: 'digitei errado' });
    expect(t.assess[0].performedAt.toISOString().slice(0, 10)).toBe('2026-10-11');
    expect(t.edits).toHaveLength(1);
    expect(t.edits[0]).toMatchObject({ assessmentId, userId: A, editedByUserId: A, editedByRole: 'student' });
    expect(t.edits[0].previous.rawResults).toMatchObject({ vo2max: 56.2 });
    expect(t.edits[0].previous.indicators.find((i: any) => i.key === 'vo2max').value).toBe(56.2);
    expect(t.ref.length).toBe(refsBefore + 1); // a referência que a IA lê mudou
  });

  it('o treinador corrige o teste que o aluno relatou: continua "informado pelo aluno" (nunca vira medido) e o editor fica registrado', async () => {
    const { db, t } = fakeDb(users);
    const svc = new PhysiologyService(db);
    const { id: assessmentId } = await svc.recordExternal(A, { method: 'ergospirometry', performedAt: '2026-10-10', results: { vo2max: 56.2 } }, STUDENT);
    await svc.editAssessment(A, assessmentId, { method: 'ergospirometry', performedAt: '2026-10-10', results: { vo2max: 54 } }, COACH);
    expect(vo2(t, assessmentId)).toMatchObject({ value: 54, origin: 'reported' });
    expect(t.assess[0].source).toBe('student');
    expect(t.edits[0]).toMatchObject({ editedByUserId: 'treinador', editedByRole: 'coach' });
  });

  it('teste de 3 km: o tempo novo recalcula tudo, o registro legado e o valor anterior (inclusive a coluna do 3 km) ficam guardados', async () => {
    const { db, t } = fakeDb(users);
    const svc = new PhysiologyService(db);
    await svc.saveThreeKm(A, { totalSeconds: 780, environment: 'rua', avgHeartRate: 165, performedAt: '2026-10-20' });
    const assessmentId = t.assess[0].id;
    const vo2Before = t.fitness[0].vo2maxEstimated;
    await svc.editAssessment(A, assessmentId, { method: 'three_km', performedAt: '2026-10-20', results: { totalSeconds: 720 } }, STUDENT);
    expect(t.fitness[0]).toMatchObject({ totalSeconds: 720, environment: 'rua', avgHeartRate: 165 }); // ambiente e FC média continuam os do registro
    expect(t.fitness[0].vo2maxEstimated).toBeGreaterThan(vo2Before);
    expect(t.edits).toHaveLength(1);
    expect(t.edits[0].previous.fitnessTest).toMatchObject({ totalSeconds: 780, vo2maxEstimated: vo2Before });
    expect(t.edits[0].previous.rawResults).toMatchObject({ totalSeconds: 780 });
  });

  it('o 3 km não troca de método; teste de outro aluno não é encontrado; dado inválido é recusado e NADA é gravado', async () => {
    const { db, t } = fakeDb(users);
    const svc = new PhysiologyService(db);
    await svc.saveThreeKm(A, { totalSeconds: 780, environment: 'rua', performedAt: '2026-10-20' });
    const assessmentId = t.assess[0].id;
    await expect(svc.editAssessment(A, assessmentId, { method: 'ergospirometry', performedAt: '2026-10-20', results: { vo2max: 50 } }, STUDENT)).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.editAssessment(B, assessmentId, { method: 'three_km', performedAt: '2026-10-20', results: { totalSeconds: 720 } }, { id: B, role: 'student' })).rejects.toBeInstanceOf(NotFoundException);
    const { id: external } = await svc.recordExternal(A, { method: 'ergospirometry', performedAt: '2026-10-10', results: { vo2max: 56.2 } }, STUDENT);
    await expect(svc.editAssessment(A, external, { method: 'ergospirometry', performedAt: '2999-01-01', results: { vo2max: 50 } }, STUDENT)).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.editAssessment(A, external, { method: 'ergospirometry', performedAt: '2026-10-10', results: { vo2max: 5000 } }, STUDENT)).rejects.toBeInstanceOf(BadRequestException);
    expect(t.edits).toHaveLength(0);
    expect(vo2(t, external)?.value).toBe(56.2);
  });
});
