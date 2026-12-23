import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MessagingService } from '../messaging/messaging.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderConsentService } from '../provider-hub/provider-consent.service';
import { CONSENT_REVIEW_EMAIL_TRIGGER } from './consent-review-email';
import { MISSED_WORKOUTS_EMAIL_TRIGGER, missedWorkoutsEmail } from './missed-workouts-email';

// 23/12/2026 (ordem de Elton): e-mail UNICO para quem tem relogio conectado (Garmin, COROS, Zepp, Apple Saude, as marcas afetadas pela troca de texto da autorizacao) avisando que os treinos de
// 21, 22 e 23/12 podem nao ter chegado e que e' preciso registrar a mao. Uma vez por aluno (MessageLog); teto por rodada; falha de envio tenta de novo na proxima rodada (10 min). So' envia ate
// SEND_UNTIL: quem conectar o relogio depois dessa data nao teve nenhum treino perdido e nao deve receber o aviso.
export const MISSED_WORKOUTS_EMAIL_PER_RUN = 100;
export const MISSED_WORKOUTS_SEND_UNTIL = new Date('2026-12-27T02:59:59Z'); // 26/12/2026 23:59 (Sao Paulo)
const PROVIDERS = ['garmin', 'coros', 'zepp', 'apple_health'];

@Injectable()
export class MissedWorkoutsEmailService implements OnApplicationBootstrap {
  private readonly logger = new Logger(MissedWorkoutsEmailService.name);
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly consent: ProviderConsentService, private readonly messaging: MessagingService) {}

  // Ordem de Elton: sair LOGO. Primeira rodada 90 s depois da API subir (sem esperar o relogio) e depois a cada 10 min ate acabar; o teto por rodada continua evitando um lote gigante de uma vez.
  onApplicationBootstrap(): void {
    setTimeout(() => { void this.send(); }, 90_000).unref?.();
  }

  @Cron('*/10 * * * *')
  async send(limit = MISSED_WORKOUTS_EMAIL_PER_RUN, now = new Date()): Promise<number> {
    if (now > MISSED_WORKOUTS_SEND_UNTIL || this.running) return 0;
    this.running = true;
    let sent = 0;
    try {
      const rows = await this.consent.activeConnections(PROVIDERS);
      const byUser = new Map<string, string[]>();
      for (const row of rows) byUser.set(row.userId, [...(byUser.get(row.userId) ?? []), row.provider]);
      for (const [userId, providers] of byUser) {
        if (sent >= limit) break;
        try {
          if (await this.messaging.hasEverSentTrigger(userId, MISSED_WORKOUTS_EMAIL_TRIGGER)) continue;
          const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
          if (!user) continue;
          const alsoGotConsentNotice = await this.messaging.hasEverSentTrigger(userId, CONSENT_REVIEW_EMAIL_TRIGGER);
          const email = missedWorkoutsEmail({ firstName: user.name.trim().split(/\s+/)[0] || 'aluno', providers: [...new Set(providers)], alsoGotConsentNotice });
          const result = await this.messaging.sendEmail(userId, { subject: email.subject, content: email.text, html: email.html, trigger: MISSED_WORKOUTS_EMAIL_TRIGGER });
          if (result.ok) sent += 1;
        } catch (error) {
          this.logger.warn(`E-mail de treinos perdidos nao enviado: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (sent > 0) this.logger.log(`E-mail de treinos de 21 a 23/12 enviado a ${sent} aluno(s).`);
    } catch (error) {
      this.logger.warn(`Falha ao preparar o e-mail de treinos perdidos: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.running = false;
    }
    return sent;
  }
}
