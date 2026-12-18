import { SessionExecutionLinkService } from '../src/activity-execution/session-execution-link.service';

// 18/12/2026 (ordem de Elton, relato da aluna Roberta): treino gravado no Panzeri Run com um treino do programa ESCOLHIDO. A escolha vale como vinculo; a atividade fica
// no dia feito e o treino escolhido vai para esse dia (a mudanca de dia em si e' do executed-date-move, ja' testado). Aqui: quando liga e quando NAO liga.
type Row = Record<string, any>;
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function harness(over: { activity?: Row | null; session?: Row | null; activeLinksOfActivity?: number } = {}) {
  const activity = over.activity === undefined ? { id: 'act1', userId: 'u1', sport: 'corrida', startedAt: d('2026-12-17'), utcOffsetMinutes: -180, physicalEventId: null, physicalIdentityStatus: null } : over.activity;
  const session = over.session === undefined ? { id: 's1', userId: 'u1', planId: 'p1', modality: 'corrida', title: 'Tiros 5,7 km', origin: 'agent', scheduledDate: d('2026-12-16'), prescribedDate: null, executionLinks: [] } : over.session;
  const prisma = {
    activityLog: { findUnique: jest.fn(async () => activity), findMany: jest.fn(async () => []) },
    trainingSession: { findUnique: jest.fn(async () => session) },
    sessionExecutionLink: { count: jest.fn(async () => over.activeLinksOfActivity ?? 0) },
  };
  const service = new SessionExecutionLinkService(prisma as never);
  const link = jest.spyOn(service, 'linkActivityToSessionAsStudent').mockResolvedValue({ dateMove: { moved: true, reason: 'moved', from: '2026-12-16', to: '2026-12-17' } } as never);
  return { service, link };
}

describe('gravacao ligada ao treino escolhido ao iniciar', () => {
  it('o caso da Roberta: escolheu o treino de quarta e gravou na quinta -> liga, confirma o movimento e o treino vai para a quinta (dia feito)', async () => {
    const h = harness();
    expect(await h.service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: true, title: 'Tiros 5,7 km', moved: true, from: '2026-12-16', to: '2026-12-17' });
    expect(h.link).toHaveBeenCalledWith('u1', 'act1', 's1', { confirmIncompatible: true, confirmMove: true });
  });

  it('modalidade diferente: nao liga (corrida nao cumpre fortalecimento); a atividade segue como extra', async () => {
    const h = harness({ session: { id: 's1', userId: 'u1', planId: 'p1', modality: 'fortalecimento_corredores', title: 'Fortalecimento', origin: 'agent', scheduledDate: d('2026-12-16'), executionLinks: [] } });
    expect(await h.service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: false, reason: 'modality_incompatible' });
    expect(h.link).not.toHaveBeenCalled();
  });

  it('treino ja cumprido por OUTRA execucao fisica (ex.: relogio): nao toma, para nao contar duas vezes', async () => {
    const h = harness({ session: { id: 's1', userId: 'u1', planId: 'p1', modality: 'corrida', title: 'Tiros', origin: 'agent', scheduledDate: d('2026-12-16'), executionLinks: [{ activityLogId: 'outra-atividade' }] } });
    expect(await h.service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: false, reason: 'session_already_done' });
    expect(h.link).not.toHaveBeenCalled();
  });

  it('reenvio: atividade ja ligada a este treino nao liga de novo nem move em duplicata, e devolve o mesmo aviso', async () => {
    const h = harness({ session: { id: 's1', userId: 'u1', planId: 'p1', modality: 'corrida', title: 'Tiros 5,7 km', origin: 'agent', scheduledDate: d('2026-12-17'), prescribedDate: d('2026-12-16'), executionLinks: [{ activityLogId: 'act1' }] } });
    expect(await h.service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: true, title: 'Tiros 5,7 km', moved: true, from: '2026-12-16', to: '2026-12-17' });
    expect(h.link).not.toHaveBeenCalled();
  });

  it('atividade ja ligada a outro treino, treino extra, treino de outro aluno e inexistente: nao liga', async () => {
    expect(await harness({ activeLinksOfActivity: 1 }).service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: false, reason: 'activity_already_linked' });
    expect(await harness({ session: { id: 's1', userId: 'u1', modality: 'corrida', origin: 'device_extra', executionLinks: [] } }).service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: false, reason: 'session_is_extra' });
    expect(await harness({ session: { id: 's1', userId: 'outro', modality: 'corrida', origin: 'agent', executionLinks: [] } }).service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: false, reason: 'session_not_found' });
    expect(await harness({ session: null }).service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: false, reason: 'session_not_found' });
    expect(await harness({ activity: { id: 'act1', userId: 'outro' } }).service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: false, reason: 'activity_not_found' });
  });

  it('se o vinculo normal recusar (ex.: dois feedbacks para escolher), nao lanca erro: a gravacao segue o caminho normal', async () => {
    const h = harness();
    h.link.mockRejectedValue(new Error('feedback_choice_required'));
    expect(await h.service.linkRecordedToChosenSession('u1', 'act1', 's1')).toEqual({ linked: false, reason: 'link_refused' });
  });
});
