import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from '../billing/telegram.service';
import { AlertEventRow, buildProviderEventAlert, isWorkoutEvent } from './provider-event-alert';

// 23/12/2026: a cada 15 min, avisa no Telegram os treinos descartados/falhos desde a ultima checagem. O ponto de partida fica em CoachMilestone (sem migracao).
// Primeira execucao: comeca de agora (nao despeja o passado). Se o Telegram falhar, o ponto NAO avanca e a proxima rodada tenta de novo.
export const PROVIDER_EVENT_ALERT_CURSOR_KEY = 'provider_event_alert_cursor';
const MAX_ROWS = 500;

@Injectable()
export class ProviderEventAlertService {
  private readonly logger = new Logger(ProviderEventAlertService.name);
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly telegram: TelegramService) {}

  @Cron('*/15 * * * *')
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.run();
    } catch (error) {
      this.logger.warn(`Falha ao checar treinos descartados: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  async run(now = new Date()): Promise<{ checked: number; alerted: boolean }> {
    const cursor = await this.prisma.coachMilestone.findUnique({ where: { key: PROVIDER_EVENT_ALERT_CURSOR_KEY } });
    const since = cursor && typeof (cursor.detail as { at?: string } | null)?.at === 'string' ? new Date((cursor.detail as { at: string }).at) : null;
    if (!since) {
      await this.saveCursor(now);
      return { checked: 0, alerted: false };
    }
    const events = await this.prisma.providerInboundEvent.findMany({
      where: { status: { in: ['discarded', 'dead'] }, updatedAt: { gt: since, lte: now } },
      orderBy: { updatedAt: 'asc' },
      take: MAX_ROWS,
      select: { provider: true, eventType: true, status: true, lastError: true, receivedAt: true, userId: true, updatedAt: true, category: true },
    });
    // Descarte de resumo do dia/sono/HRV nao interessa: filtra cedo para nao gastar consulta de aluna.
    const relevant = events.filter((event) => event.status === 'dead' || isWorkoutEvent(event.eventType));
    const userIds = [...new Set(relevant.map((event) => event.userId).filter((id): id is string => !!id))];
    const users = userIds.length ? await this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, studentCode: true, name: true } }) : [];
    const userById = new Map(users.map((user) => [user.id, user]));
    // Estado da conexao so' de quem teve descarte por autorizacao (grupos marcados e versao do texto; nada de token).
    const deniedUserIds = [...new Set(relevant.filter((event) => /categoria (nao autorizada|retirada)/i.test(event.lastError ?? '') && event.userId).map((event) => event.userId as string))];
    const connections = deniedUserIds.length ? await this.prisma.providerConnection.findMany({ where: { userId: { in: deniedUserIds } }, select: { userId: true, provider: true, grantedCategories: true, consentVersion: true, disconnectedAt: true } }) : [];
    const connectionByKey = new Map(connections.map((c) => [`${c.userId}|${c.provider}`, { categories: Array.isArray(c.grantedCategories) ? (c.grantedCategories as string[]) : [], consentVersion: c.consentVersion ?? null, disconnected: !!c.disconnectedAt }]));
    const rows: AlertEventRow[] = relevant.map((event) => ({ provider: event.provider, eventType: event.eventType, status: event.status, lastError: event.lastError, receivedAt: event.receivedAt, studentCode: event.userId ? userById.get(event.userId)?.studentCode ?? null : null, studentName: event.userId ? userById.get(event.userId)?.name ?? null : null, category: event.category, connection: event.userId ? connectionByKey.get(`${event.userId}|${event.provider}`) ?? null : null }));
    const message = buildProviderEventAlert(rows);
    // Se veio o limite de linhas, avanca so' ate o ultimo evento lido; o resto sai na proxima rodada.
    const nextCursor = events.length >= MAX_ROWS ? events[events.length - 1].updatedAt : now;
    if (message) await this.telegram.notifyCoach(message);
    await this.saveCursor(nextCursor);
    return { checked: events.length, alerted: !!message };
  }

  private async saveCursor(at: Date) {
    await this.prisma.coachMilestone.upsert({
      where: { key: PROVIDER_EVENT_ALERT_CURSOR_KEY },
      update: { detail: { at: at.toISOString() } },
      create: { key: PROVIDER_EVENT_ALERT_CURSOR_KEY, detail: { at: at.toISOString() } },
    });
  }
}
