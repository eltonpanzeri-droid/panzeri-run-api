import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { CONFIRMED_STATUSES, COURTESY_STATUS, STUDENT_METRICS_POPULATION } from '../coach/subscription-groups.util';
import { MessagingService } from '../messaging/messaging.service';
import { PrismaService } from '../prisma/prisma.service';
import { STREAK_LIMIT, weekReadyHtml, weekReadyText, weekTrend, type WeekReadyData } from './weekly-email';
import { weekMedalNames, weekTotals } from './weekly-email-data';
import { weekReadyToken } from './week-ready-optout';

// E-mail de domingo 12h (21/12/2026, ordem de Elton): avisa que o programa da proxima semana ja pode ser gerado, com o resumo da semana que termina. So' leitura dos registros do proprio aluno.
// ai-scope: nao-ia (e-mail enviado ao proprio aluno; nada disto alimenta agente e nada aqui escolhe treino).
const DAY_MS = 86_400_000;
const APP_URL = 'https://panzerirun.eltonpanzeripersonal.com.br';
const DEFAULT_API = 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host';
const SEND_INTERVAL_MS = 600; // o provedor de e-mail limita o ritmo de envio
const pad = (n: number) => String(n).padStart(2, '0');
const dm = (date: Date) => `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}`;

/** Segunda-feira (meia-noite UTC, como as datas programadas) da semana corrente no fuso de Sao Paulo. */
export function mondayOfSaoPaulo(now: Date): Date {
  const local = new Date(now.getTime() - 3 * 3_600_000);
  const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(day - ((local.getUTCDay() + 6) % 7) * DAY_MS);
}

@Injectable()
export class WeekReadyEmailService {
  private readonly logger = new Logger(WeekReadyEmailService.name);
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly messaging: MessagingService, private readonly config: ConfigService) {}

  private unsubscribeUrl(userId: string): string {
    const api = (this.config.get<string>('APP_PUBLIC_URL') ?? DEFAULT_API).replace(/\/$/, '');
    return `${api}/week-ready/unsubscribe?u=${encodeURIComponent(userId)}&t=${weekReadyToken(this.config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-access-secret', userId)}`;
  }

  @Cron('0 12 * * 0', { timeZone: 'America/Sao_Paulo' })
  async sundayRun() {
    if (this.running) return;
    this.running = true;
    try {
      const result = await this.run(new Date());
      this.logger.log(`E-mail de domingo: ${result.sent} enviado(s), ${result.skipped} pulado(s), ${result.failed} falha(s).`);
    } catch (error) {
      this.logger.warn(`E-mail de domingo falhou: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  async run(now: Date, pauseMs = SEND_INTERVAL_MS): Promise<{ sent: number; skipped: number; failed: number }> {
    const weekStart = mondayOfSaoPaulo(now);
    const nextStart = new Date(weekStart.getTime() + 7 * DAY_MS);
    const trigger = `week_ready:${nextStart.toISOString().slice(0, 10)}`; // um por aluno por semana
    const students = await this.prisma.user.findMany({
      // quem tem acesso, concluiu a entrevista e ainda nao tem o programa da proxima semana
      where: { ...STUDENT_METRICS_POPULATION, weekReadyEmailOptOut: false, subscriptionStatus: { in: [...CONFIRMED_STATUSES, COURTESY_STATUS] }, onboardingInterview: { is: { completedAt: { not: null } } }, plans: { none: { status: 'active', startDate: nextStart } } },
      select: { id: true, name: true },
    });
    const result = { sent: 0, skipped: 0, failed: 0 };
    for (const student of students) {
      try {
        const already = await this.prisma.messageLog.findFirst({ where: { userId: student.id, trigger, status: 'sent' }, select: { id: true } });
        if (already) { result.skipped += 1; continue; }
        // sem resumo (falha de leitura) o aviso sai assim mesmo
        const { week, trend } = await this.summary(student.id, weekStart).catch(() => ({ week: null, trend: null }));
        const data: WeekReadyData = { weekLabel: `${dm(nextStart)} a ${dm(new Date(nextStart.getTime() + 6 * DAY_MS))}`, week, trend, appUrl: APP_URL, unsubscribeUrl: this.unsubscribeUrl(student.id) };
        const args = { firstName: (student.name ?? '').trim().split(/\s+/)[0] || 'tudo bem', data };
        const outcome = await this.messaging.sendEmail(student.id, { trigger, subject: 'Já dá para gerar o seu programa da semana', content: weekReadyText(args), html: weekReadyHtml(args), headers: { 'List-Unsubscribe': `<${data.unsubscribeUrl}>` } });
        if (outcome.ok) result.sent += 1; else result.failed += 1;
        if (pauseMs > 0) await new Promise((resolve) => setTimeout(resolve, pauseMs));
      } catch (error) {
        result.failed += 1;
        this.logger.warn(`E-mail de domingo nao enviado (${student.id}): ${(error as Error).message}`);
      }
    }
    return result;
  }

  private async summary(userId: string, weekStart: Date) {
    const totalsOf = (back: number) => weekTotals(this.prisma, userId, new Date(weekStart.getTime() - back * 7 * DAY_MS));
    const weeks: Awaited<ReturnType<typeof weekTotals>>[] = [];
    // as 5 primeiras para a media; depois so' continua enquanto a sequencia de semanas treinadas nao quebrar
    for (let back = 0; back < STREAK_LIMIT; back += 1) {
      if (back >= 5 && weeks.some((item) => !item || item.done + (item.extras ?? 0) === 0)) break;
      weeks.push(await totalsOf(back));
    }
    const medals = await weekMedalNames(this.prisma, userId, weekStart);
    const [week, previous] = weeks;
    return { week: week ? { ...week, previousKm: previous && previous.km > 0 ? previous.km : null, medals } : null, trend: weekTrend(weeks) };
  }
}
