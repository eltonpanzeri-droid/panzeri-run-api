import { ObservationReaderService } from '../src/training-intelligence/observation-reader.service';

// Evolucao objetiva (04/10/2026): pace e cadencia entram como variaveis longitudinais pela MESMA
// arquitetura (registro + leitor + motor). Cadencia so' de atividade com cadencia valida; pace
// derivado de duracao/distancia; ausencia nunca vira zero.

function buildReader(logs: unknown[], links: unknown[] = []) {
  const prisma = { activityLog: { findMany: jest.fn().mockResolvedValue(logs) }, sessionExecutionLink: { findMany: jest.fn().mockResolvedValue(links) } };
  return { reader: new ObservationReaderService(prisma as never, {} as never, {} as never), prisma };
}

function log(overrides: Record<string, unknown>) {
  return {
    id: 'log-1', userId: 'aluno-1', provider: 'polar', sport: 'corrida', startedAt: new Date('2026-10-03T09:00:00Z'),
    distanceMeters: 30080, durationSec: 9367, cadenceAvg: 162, ...overrides,
  };
}

describe('ObservationReaderService — activity.* (ActivityLog)', () => {
  it('pace derivado de duracao/distancia, com rastro ate o ActivityLog', async () => {
    const { reader } = buildReader([log({})]);
    const obs = await reader.getObservations('aluno-1', 'activity.avgPaceSecondsKm');
    expect(obs).toHaveLength(1);
    expect(obs[0].value).toBe(Math.round(9367 / 30.08));
    expect(obs[0].context).toMatchObject({ activityLogId: 'log-1', provider: 'polar', modality: 'corrida' });
    expect(obs[0].source).toBe('activity_objective');
  });

  it('I: so cadencia valida entra — sem cadencia ou cadencia 0 nao gera observacao (nunca zero)', async () => {
    const { reader } = buildReader([
      log({ id: 'a', cadenceAvg: 170 }),
      log({ id: 'b', cadenceAvg: null }),
      log({ id: 'c', cadenceAvg: 0 }),
    ]);
    const obs = await reader.getObservations('aluno-1', 'activity.cadenceAvg');
    expect(obs.map((o) => o.value)).toEqual([170]);
  });

  // 02/11/2026 — FC media da atividade, de QUALQUER modalidade (ritmo/cadencia seguem so' de corrida); ausente ou 0 nunca vira observacao.
  it('FC media: entra de qualquer modalidade, com a modalidade no contexto; ausente ou 0 nao gera observacao', async () => {
    const { reader } = buildReader([
      log({ id: 'run', sport: 'corrida', avgHeartRateBpm: 152 }),
      log({ id: 'gym', sport: 'forca', avgHeartRateBpm: 118 }),
      log({ id: 'none', avgHeartRateBpm: null }),
      log({ id: 'zero', avgHeartRateBpm: 0 }),
    ]);
    const obs = await reader.getObservations('aluno-1', 'activity.avgHeartRateBpm');
    // (mesma data/hora nos dois: so' o conjunto importa, nao a ordem)
    expect(obs.map((o) => [o.value, o.context.modality]).sort()).toEqual([[118, 'musculacao'], [152, 'corrida']]);
    // cadencia continua so' de corrida
    expect((await buildReader([log({ id: 'gym', sport: 'forca', cadenceAvg: 90 })]).reader.getObservations('aluno-1', 'activity.cadenceAvg'))).toHaveLength(0);
  });

  // 16/12/2026: atividade vinculada a um treino do programa vale pela modalidade do TREINO (titulo dado pelo treinador), nao pelo nome do relogio.
  it('FC media: atividade de "forca" do relogio vinculada a um treino de fortalecimento para corredores conta como fortalecimento', async () => {
    const { reader } = buildReader(
      [log({ id: 'gym', sport: 'forca', avgHeartRateBpm: 118 }), log({ id: 'free', sport: 'forca', avgHeartRateBpm: 110 })],
      [{ activityLogId: 'gym', trainingSession: { modality: 'fortalecimento_corredores' } }],
    );
    const obs = await reader.getObservations('aluno-1', 'activity.avgHeartRateBpm');
    expect(obs.map((o) => [o.value, o.context.modality]).sort()).toEqual([[110, 'musculacao'], [118, 'fortalecimento']]);
  });

  it('F: atividade sem distancia/duracao nao gera pace', async () => {
    const { reader } = buildReader([log({ id: 'a', distanceMeters: null }), log({ id: 'b', durationSec: null }), log({ id: 'c', distanceMeters: 0 })]);
    expect(await reader.getObservations('aluno-1', 'activity.avgPaceSecondsKm')).toHaveLength(0);
  });

  it('consulta atividades correspondente/alternativa/pendente (ambigua com identidade resolvida) do proprio aluno; medidas objetivas nao dependem de ser prescrita ou extra', async () => {
    const { reader, prisma } = buildReader([]);
    await reader.getObservations('aluno-1', 'activity.cadenceAvg');
    expect(prisma.activityLog.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'aluno-1', executionClassification: { in: ['corresponding', 'alternative', 'ambiguous'] } },
    }));
  });
});
