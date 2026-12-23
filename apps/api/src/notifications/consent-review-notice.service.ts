import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { APPLE_HEALTH_CONSENT } from '../apple-health/apple-health-consent';
import { extendedHistory } from '../common/extended-history';
import { COROS_CONSENT } from '../coros/coros-consent';
import { GARMIN_CONSENT } from '../garmin/garmin-consent';
import { ConsentCapability } from '../provider-hub/provider-connector';
import { isConsentVersionAccepted, ProviderConsentService } from '../provider-hub/provider-consent.service';
import { ZEPP_CONSENT } from '../zepp/zepp-consent';
import { NotificationsService } from './notifications.service';

// 14/12/2026 (ordem de Elton): depois que a loja aprovar o build (chave EXTENDED_HISTORY_ENABLED), quem esta' conectado com o texto antigo recebe UM aviso para revisar a autorizacao.
export const CONSENT_REVIEW_TYPE = 'CONSENT_REVIEW';

@Injectable()
export class ConsentReviewNoticeService {
  private readonly logger = new Logger(ConsentReviewNoticeService.name);

  constructor(private readonly consent: ProviderConsentService, private readonly notifications: NotificationsService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async send(): Promise<number> {
    if (!extendedHistory()) return 0;
    const current: Record<string, ConsentCapability> = { apple_health: APPLE_HEALTH_CONSENT, coros: COROS_CONSENT, zepp: ZEPP_CONSENT, garmin: GARMIN_CONSENT };
    let sent = 0;
    try {
      const rows = await this.consent.activeConnections(Object.keys(current));
      for (const userId of new Set(rows.filter((row) => !isConsentVersionAccepted(current[row.provider], row.consentVersion)).map((row) => row.userId))) {
        const done = await this.notifications.notifyUserIfNotRecent(userId, {
          type: CONSENT_REVIEW_TYPE,
          title: 'Revise a autorização do seu relógio',
          message: 'Agora trazemos mais do seu histórico de treinos. Atualize o Panzeri Run, abra Dispositivos e integrações, leia o texto novo e confirme. Até confirmar, a sincronização fica parada.',
        }, 24 * 365);
        if (done) sent += 1;
      }
    } catch (error) {
      this.logger.warn(`Falha ao avisar sobre a revisao de autorizacao: ${error instanceof Error ? error.message : String(error)}`);
    }
    return sent;
  }
}
