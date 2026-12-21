import { earnedInWeek } from '../src/medals/earned-date';
import { mondayOfSaoPaulo, WeekReadyEmailService } from '../src/training-plans/week-ready-email.service';
import { verifyWeekReadyToken, weekReadyToken } from '../src/training-plans/week-ready-optout';
import { WeekReadyOptOutController } from '../src/training-plans/week-ready-optout.controller';
import { trendLines, weekReadyHtml, weekReadyLine, weekTrend } from '../src/training-plans/weekly-email';

// 21/12/2026 — e-mail de domingo 12h e medalhas do e-mail pela data do treino (caso: "Maratona" de um treino antigo, importado, listada como da semana).
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const award = (category: string, name: string, periodStart: string | null, periodEnd: string | null) => ({ periodStart: periodStart ? day(periodStart) : null, periodEnd: periodEnd ? day(periodEnd) : null, achievement: { category, code: name, name } });

describe('medalhas do e-mail', () => {
  it('so entra o que foi conquistado na semana; treino antigo importado agora fica de fora', () => {
    const names = earnedInWeek([
      award('distancia_unica', 'Maratona', null, '2026-03-21'),
      award('distancia_unica', '30 km', null, '2026-12-19'),
      award('volume_semanal', 'semana que fechou antes', '2026-12-07', null), // fechou na segunda 14/12
      award('volume_semanal', 'esta semana', '2026-12-14', null),
      award('treinos_concluidos', '100 treinos', null, null),
    ], day('2026-12-14'), day('2026-12-21')).map((a) => a.achievement.name);
    expect(names).toEqual(['30 km', 'esta semana']);
  });
});

describe('e-mail de domingo', () => {
  it('a segunda-feira e a de Sao Paulo, inclusive no domingo ao meio-dia', () => {
    expect(mondayOfSaoPaulo(new Date('2026-12-27T15:00:00Z')).toISOString().slice(0, 10)).toBe('2026-12-21');
  });
  it('sem treino: acolhe, sem cobrar, e leva ao botao de gerar', () => {
    expect(weekReadyLine(null)).toContain('recomeçar');
    const html = weekReadyHtml({ firstName: 'Ana', data: { weekLabel: '28/12 a 03/01', week: null, appUrl: 'https://x' } });
    expect(html).toContain('Gerar meu programa da semana');
    expect(html).not.toContain('COMO FOI A SUA SEMANA');
  });
  it('envia uma vez por semana: quem ja recebeu e pulado; falha na leitura do resumo nao impede o aviso', async () => {
    const sent: string[] = [];
    const prisma = {
      user: { findMany: async () => [{ id: 'a', name: 'Ana Souza' }, { id: 'b', name: 'Bia' }] },
      messageLog: { findFirst: async ({ where }: { where: { userId: string } }) => (where.userId === 'b' ? { id: 'm' } : null) },
    };
    const messaging = { sendEmail: async (userId: string, params: { trigger: string }) => { sent.push(`${userId}:${params.trigger}`); return { ok: true }; } };
    const result = await new WeekReadyEmailService(prisma as never, messaging as never, { get: () => undefined } as never).run(new Date('2026-12-27T15:00:00Z'), 0);
    expect(result).toEqual({ sent: 1, skipped: 1, failed: 0 });
    expect(sent).toEqual(['a:week_ready:2026-12-28']);
  });
});

describe('descadastro do aviso de domingo', () => {
  const run = async (token: string, action?: string) => {
    const update = jest.fn(async () => ({}));
    let html = '';
    const controller = new WeekReadyOptOutController({ user: { update } } as never, { get: () => 's' } as never);
    await controller.unsubscribe('u1', token, action, { type: () => ({ send: (value: string) => { html = value; } }) });
    return { update, html };
  };
  it('o e-mail diz que o aviso e importante e tem o link', () => {
    const html = weekReadyHtml({ firstName: 'Ana', data: { weekLabel: 'x', week: null, appUrl: 'https://x', unsubscribeUrl: 'https://api/sair' } });
    expect(html).toContain('Este aviso é importante');
    expect(html).toContain('https://api/sair');
  });
  it('abrir o link nao muda nada; so o segundo toque desliga; codigo errado nao faz nada', async () => {
    const good = weekReadyToken('s', 'u1');
    const open = await run(good);
    expect(open.html).toContain('Este aviso é importante');
    expect(open.update).not.toHaveBeenCalled();
    expect((await run(good, 'stop')).update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { weekReadyEmailOptOut: true } });
    expect((await run('ab', 'stop')).update).not.toHaveBeenCalled();
    expect(verifyWeekReadyToken('s', 'u2', good)).toBe(false);
  });
});

describe('ritmo no aviso de domingo', () => {
  const week = (done: number, km: number) => ({ done, km });
  it('semana sem registro conta zero; antes do primeiro registro nao entra na media', () => {
    expect(weekTrend([week(3, 20), week(2, 10), null, week(4, 30), null])).toMatchObject({ weeks: 3, avgWorkouts: 2, avgKm: 13.3, streak: 2 });
    expect(trendLines(weekTrend([week(1, 5), week(2, 10), week(2, 12)]))).toEqual(['3 semanas seguidas treinando.', 'Média das 2 semanas anteriores: 2 treinos por semana e 11 km.']);
  });
  it('aluno novo ou parado: nada a mostrar, sem cobranca', () => {
    expect(weekTrend([null, null, null, null, null])).toBeNull();
    expect(trendLines(weekTrend([week(1, 5), null]))).toEqual([]);
  });
});

