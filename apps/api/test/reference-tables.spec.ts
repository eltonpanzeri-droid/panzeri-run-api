import { effectiveReference, ReferencePayload } from '../src/physiology/operational-reference';
import { PhysiologyService } from '../src/physiology/physiology.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateThreeKmTestDto } from '../src/fitness-tests/dto/create-three-km-test.dto';
import { buildRows, buildZonesFromValues } from '../src/physiology/reference-tables';

describe('tabelas de referência fisiológica', () => {
  const pace = (kmPace: number) => 3600 / kmPace;
  const values = [
    { key: 'vvo2max_kmh', value: 15, origin: 'reported' }, { key: 'hrmax_bpm', value: 190, origin: 'reported' },
    { key: 'l2_speed_kmh', value: pace(270), origin: 'estimated' }, { key: 'l1_speed_kmh', value: pace(300), origin: 'adjusted' }, { key: 'l1_hr_bpm', value: 152, origin: 'reported' },
  ];

  it('margem de 2% no pace de L1 e L2 (exemplo de Elton: 5:00 e 4:30)', () => {
    const [top, l2, l1] = buildRows(values);
    expect(l1.paceRange).toBe('4:54 a 5:06/km');
    expect(l2.paceRange).toBe('4:25 a 4:35/km');
    expect(top.paceRange).toBeNull();
  });

  it('percentuais pela velocidade e pela FC máxima; o que não existe fica vazio; só o estimado é marcado', () => {
    const [top, l2, l1] = buildRows(values);
    expect(top).toMatchObject({ vo2: null, percentSpeed: 100, percentHeartRate: 100 });
    expect(l1).toMatchObject({ percentSpeed: 80, percentHeartRate: 80, speedKmh: { estimated: false } });
    expect(l2).toMatchObject({ heartRate: null, percentHeartRate: null, speedKmh: { estimated: true } });
  });

  it('6 zonas na tabela (Z2 em cima do L1) com Z5 em 3%; sem L1 não inventa zonas', () => {
    const zones = buildZonesFromValues(values)!;
    expect(zones.map((z) => z.id)).toEqual(['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6']);
    expect(zones[4].speedKmh).toEqual([14.55, 15.45]);
    expect(buildZonesFromValues(values.filter((v) => v.key !== 'l1_speed_kmh'))).toBeNull();
  });

  // Regressão: desde 30/10 a validação sem as barras recusava toda data e nenhum teste de 3 km da tela era salvo.
  it('teste de 3 km com data e peso é aceito; data mal formatada é recusada', async () => {
    const dto = (extra: object) => validate(plainToInstance(CreateThreeKmTestDto, { totalSeconds: 1200, environment: 'rua', ...extra }));
    expect(await dto({ performedAt: '2026-12-08', weightKg: 62.5 })).toHaveLength(0);
    expect(await dto({ performedAt: '08/12/2026' })).toHaveLength(1);
  });
});

describe('tables(): uma tabela por teste e uma por ajuste', () => {
  const ind = (key: string, value: number, origin: string) => ({ key, value, origin });
  const ergo = { id: 'a1', method: 'ergospirometry', methodLabel: null, performedAt: new Date('2026-10-20T00:00:00Z'), createdAt: new Date('2026-10-21T12:00:00Z'), weightKg: 78.4,
    indicators: [ind('vo2max', 52.3, 'reported'), ind('vvo2max_kmh', 16, 'reported'), ind('hrmax_bpm', 184, 'reported'), ind('l2_speed_kmh', 13.4, 'reported'), ind('l2_hr_bpm', 168, 'reported'), ind('l2_vo2', 45.1, 'reported'), ind('l1_speed_kmh', 9, 'reported'), ind('l1_hr_bpm', 138, 'reported')] };
  const adjustment = { id: 'r2', source: 'ai_adjustment', createdAt: new Date('2026-11-25T12:00:00Z'), justification: 'Sustentou ritmos acima do L1 com esforço leve em treinos recentes.',
    payload: { reference: null, limitations: [], zones: null, indicators: ergo.indicators.map((i) => (i.key === 'l1_speed_kmh' ? { ...i, value: 10.8, origin: 'adjusted' } : i)), adjustment: { proposedBy: 'ia', changes: [{ key: 'l1_speed_kmh', from: 9, to: 10.8 }] } } };
  const prisma = {
    user: { findUnique: async () => ({ heightCm: 178 }) },
    physiologicalAssessment: { findMany: async () => [ergo] },
    operationalReference: { findMany: async () => [{ ...adjustment, version: 2 }] },
  };

  it('o ajuste vira nova tabela, em uso, sem alterar a do teste; no gráfico ele só marca o que mudou', async () => {
    const out = await new PhysiologyService(prisma as never).tables('u1');
    if (process.env.DUMP_TABLES) require('fs').writeFileSync(process.env.DUMP_TABLES, JSON.stringify(out));
    expect(out.tables.map((t) => [t.kind, t.current, t.weightKg])).toEqual([['ajuste', true, null], ['teste', false, 78.4]]);
    expect(out.tables[1].rows[2].speedKmh?.value).toBe(9);
    expect(out.tables[0].rows[2].speedKmh?.value).toBe(10.8);
    expect(out.tables[0].chartValues).toEqual({ l1_speed_kmh: 10.8 });
  });
});

describe('registrar teste antigo (08/12/2026)', () => {
  const row = (version: number, source: string, day: string, performedAt: string, indicators: Array<[string, number, string]>) => ({
    id: `r${version}`, version, source, justification: '', createdAt: new Date(`${day}T15:00:00Z`),
    payload: { reference: { assessmentId: 'x', method: 'ergospirometry', performedAt }, zones: null as ReferencePayload['zones'], limitations: [], indicators: indicators.map(([key, value, origin]) => ({ key, value, origin, unit: 'km/h', confidence: 'alta' })) },
  });
  const base: Array<[string, number, string]> = [['vvo2max_kmh', 16, 'reported'], ['l2_speed_kmh', 13.4, 'reported'], ['l1_speed_kmh', 9, 'reported']];
  const adjustment = row(2, 'ai_adjustment', '2026-11-25', '2026-10-20', [base[0], base[1], ['l1_speed_kmh', 10.8, 'adjusted']]);

  it('teste antigo registrado depois do ajuste não apaga o ajuste dos treinos', () => {
    const rows = [row(3, 'tests', '2026-12-08', '2026-10-20', base), adjustment, row(1, 'tests', '2026-10-21', '2026-10-20', base)];
    const { current, adjustments } = effectiveReference(rows);
    expect(current?.source).toBe('ai_adjustment');
    expect(current?.payload.indicators.find((i) => i.key === 'l1_speed_kmh')?.value).toBe(10.8);
    expect(current?.payload.zones?.[2].speedKmh).toEqual([11.34, 13.4]);
    expect(adjustments).toHaveLength(1);
  });

  it('teste FEITO depois do ajuste passa a valer', () => {
    const { current, adjustments } = effectiveReference([row(3, 'tests', '2026-12-08', '2026-12-01', base), adjustment]);
    expect(current?.source).toBe('tests');
    expect(adjustments).toHaveLength(0);
  });
});
