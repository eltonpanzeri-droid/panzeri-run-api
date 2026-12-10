import { toThreeKmTest } from '../src/training-plans/physical-test';
import { testIsStale } from '../src/training-plans/physical-test';
import { nextReassessmentDue, selectReference } from '../src/physiology/reference-selection';
import { effectiveReference } from '../src/physiology/operational-reference';

const date = (v: string) => new Date(`${v}T00:00:00.000Z`);

describe('teste de 3 km na semana', () => {
  it('mantem aquecimento e desaquecimento e tira a meta de ritmo do trecho de 3 km', () => {
    const block = (distanceValue: number) => ({ label: 'x', distanceValue, paceRange: 'a', speedRange: 'b', durationMinLower: distanceValue * 360, durationMinUpper: distanceValue * 360 });
    const out = toThreeKmTest({ type: 'run', blocks: [block(1.5), block(3), block(1)] });
    expect(out.physicalTest).toBe('3km');
    expect(out.blocks.map((b) => b.label)).toEqual(['Aquecimento', 'Teste de 3 km (o melhor que puder)', 'Desaquecimento']);
    expect(out.blocks[1].paceRange).toBeUndefined();
    expect(out.blocks[0].paceRange).toBe('a');
    expect(out.distanceKm).toBe(5.5);
    expect(out.durationMin).toBe(33);
  });

  it('sem trecho de 3 km na resposta, usa 1 km + 3 km + 1 km sem ritmo prescrito', () => {
    const out = toThreeKmTest({ type: 'run', blocks: [], representativePaceSecondsPerKm: 360 });
    expect(out.distanceKm).toBe(5);
    expect(out.durationMin).toBe(30);
    expect(out.blocks.some((b) => Boolean((b as { paceRange?: string }).paceRange))).toBe(false);
  });

  it('vencido: sem teste ou com mais de 6 meses pela data do teste', () => {
    const now = date('2026-12-10');
    expect(testIsStale(null, now)).toBe(true);
    expect(testIsStale(date('2025-08-13'), now)).toBe(true);
    expect(testIsStale(date('2026-07-01'), now)).toBe(false);
    expect(nextReassessmentDue([{ id: 'a', method: 'three_km', performedAt: date('2026-06-10'), createdAt: now }])).toEqual(date('2026-12-10'));
  });
});

describe('referencia principal escolhida pelo aluno', () => {
  const rows = [
    { id: 'ergo', method: 'ergospirometry', performedAt: date('2025-08-13'), createdAt: date('2025-08-14') },
    { id: '3k', method: 'three_km', performedAt: date('2026-12-10'), createdAt: date('2026-12-10') },
  ];
  it('a escolha vale mais que a regra automatica; sem escolha, ou com escolha inexistente, vale a regra', () => {
    expect(selectReference(rows, 'ergo')).toMatchObject({ reference: { id: 'ergo' }, reason: 'escolha_do_aluno' });
    expect(selectReference(rows)?.reference.id).toBe('3k');
    expect(selectReference(rows, 'apagada')?.reference.id).toBe('3k');
  });

  it('ajuste feito em cima de outra avaliacao nao passa para a escolhida', () => {
    const row = (version: number, source: string, assessmentId: string, performedAt: string, reason = 'unica') => ({ version, source, createdAt: date('2026-12-10'), justification: '', payload: { reference: { assessmentId, performedAt, reason }, indicators: [], zones: null, limitations: [] } });
    const oldAdjustment = row(2, 'ai_adjustment', '3k', '2026-12-10');
    const chosenErgo = row(3, 'tests', 'ergo', '2025-08-13', 'escolha_do_aluno');
    expect(effectiveReference([chosenErgo, oldAdjustment] as never).current).toBe(chosenErgo);
  });
});
