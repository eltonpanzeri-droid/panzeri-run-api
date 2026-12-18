import { buildAgentView, REPORTED_RESULTS_LIMITATION } from '../src/physiology/operational-reference';
import { PhysiologyService } from '../src/physiology/physiology.service';

const assessment = { id: 'a1', method: 'ergospirometry', methodLabel: null, performedAt: new Date('2026-12-01T00:00:00Z'), createdAt: new Date('2026-12-05T12:00:00Z'), source: 'student', rawResults: { vo2max: 41 }, notes: null };

const service = (plan: unknown, testsVersion: number | null) => new PhysiologyService({
  physiologicalAssessment: { findMany: async () => [{ ...assessment, edits: [] }] },
  fitnessTest: { findMany: async () => [] },
  trainingPlan: { findFirst: async () => plan },
  operationalReference: { findFirst: async () => (testsVersion === null ? null : { version: testsVersion }) },
} as never);

const plan = (testsVersion: number | null) => ({ planCode: 7, createdAt: new Date(), inputSnapshot: { physiologicalReference: testsVersion === null ? null : { testsVersion } } });

describe('testes fisicos no painel do treinador', () => {
  it('lista a ergoespirometria informada pelo aluno', async () => {
    const data = await service(plan(2), 2).coachTests('u1');
    expect(data.tests[0]).toMatchObject({ methodLabel: 'Ergoespirometria', performedAt: '2026-12-01', results: { vo2max: 41 } });
    expect(data.program.status).toBe('usou');
  });

  it('avisa quando o programa ativo e anterior ao teste', async () => {
    expect((await service(plan(null), 1).coachTests('u1')).program.status).toBe('anterior_ao_teste');
    expect((await service(plan(1), 2).coachTests('u1')).program.status).toBe('anterior_ao_teste');
  });

  it('sem programa ativo nao afirma nada', async () => {
    expect((await service(null, 1).coachTests('u1')).program.status).toBe('sem_programa');
  });
});

describe('teste registrado pelo aluno tem confiança alta (decisão de 08/12/2026)', () => {
  it('referência antiga gravada como "moderada" chega à IA como "alta", sem a ressalva; estimativa de modelo não muda', () => {
    const view = buildAgentView({
      version: 1, source: 'tests', createdAt: new Date(), justification: '',
      payload: {
        reference: null, zones: null, limitations: [REPORTED_RESULTS_LIMITATION, 'outra'],
        indicators: [
          { key: 'vo2max', value: 45, unit: 'ml/kg/min', origin: 'reported', confidence: 'moderada' },
          { key: 'l2_speed_kmh', value: 11, unit: 'km/h', origin: 'estimated', confidence: 'moderada' },
        ],
      },
    } as never, [], new Date());
    expect(view.indicadores.map((i) => i.confianca)).toEqual(['alta', 'moderada']);
    expect(view.limitacoes).toEqual(['outra']);
    expect(view.aviso).toContain('respeite o aluno');
  });
});
