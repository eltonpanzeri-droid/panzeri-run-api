import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { APPLE_HEALTH_CONSENT } from '../apple-health/apple-health-consent';
import { extendedHistory } from '../common/extended-history';
import { COROS_CONSENT } from '../coros/coros-consent';
import { GARMIN_CONSENT } from '../garmin/garmin-consent';
import { MessagingService } from '../messaging/messaging.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConsentCapability } from '../provider-hub/provider-connector';
import { isConsentVersionAccepted, ProviderConsentService } from '../provider-hub/provider-consent.service';
import { ZEPP_CONSENT } from '../zepp/zepp-consent';
import { CONSENT_REVIEW_EMAIL_TRIGGER, consentReviewEmail } from './consent-review-email';

// 22/12/2026 (ordem de Elton): e-mail UNICO para quem esta conectado a um relogio com o texto ANTIGO da autorizacao (a sincronizacao fica parada ate confirmar). Mesmo criterio do aviso
// no aplicativo (ConsentReviewNoticeService), so' com a chave EXTENDED_HISTORY_ENABLED ligada. Uma vez por aluno (MessageLog); falha de envio tenta de novo na proxima hora; teto por rodada
// para nunca disparar um lote enorme de uma vez. Modulo folha porque o MessagingModule ja' importa o NotificationsModule.
export const CONSENT_REVIEW_EMAIL_PER_RUN = 150;

@Injectable()
export class ConsentReviewEmailService {
  private readonly logger = new Logger(ConsentReviewEmailService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly consent: ProviderConsentService,
    private readonly messaging: MessagingService,
  ) {}

  @Cron('20 * * * *')
  async send(limit = CONSENT_REVIEW_EMAIL_PER_RUN): Promise<number> {
    if (!extendedHistory() || this.running) return 0;
    this.running = true;
    let sent = 0;
    try {
      const current: Record<string, ConsentCapability> = { apple_health: APPLE_HEALTH_CONSENT, coros: COROS_CONSENT, zepp: ZEPP_CONSENT, garmin: GARMIN_CONSENT };
      const rows = await this.consent.activeConnections(Object.keys(current));
      const byUser = new Map<string, string[]>();
      for (const row of rows) {
        if (isConsentVersionAccepted(current[row.provider], row.consentVersion)) continue;
        byUser.set(row.userId, [...(byUser.get(row.userId) ?? []), row.provider]);
      }
      for (const [userId, providers] of byUser) {
        if (sent >= limit) break;
        try {
          if (await this.messaging.hasEverSentTrigger(userId, CONSENT_REVIEW_EMAIL_TRIGGER)) continue;
          const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
          if (!user) continue;
          const email = consentReviewEmail({ firstName: user.name.trim().split(/\s+/)[0] || 'aluno', providers: [...new Set(providers)] });
          const result = await this.messaging.sendEmail(userId, { subject: email.subject, content: email.text, html: email.html, trigger: CONSENT_REVIEW_EMAIL_TRIGGER });
          if (result.ok) sent += 1;
        } catch (error) {
          this.logger.warn(`E-mail de revisao de autorizacao nao enviado: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (sent > 0) this.logger.log(`E-mail de revisao de autorizacao enviado a ${sent} aluno(s).`);
    } catch (error) {
      this.logger.warn(`Falha ao preparar o e-mail de revisao de autorizacao: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.running = false;
    }
    return sent;
  }
}
