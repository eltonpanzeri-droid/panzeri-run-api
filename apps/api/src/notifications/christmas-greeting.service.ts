import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

// 25/12/2026 (ordem de Elton): mensagem de Feliz Natal DENTRO do Panzeri Run (sininho + notificacao no celular), as 09:00 (Sao Paulo).
// Sem e-mail e sem build. Vai para toda aluna, inclusive inativa/ex-aluna; ficam de fora prospecto (pending), conta de teste e conta arquivada/apagada.
// Uma vez por aluna (externalRef): rodar de novo nunca duplica. Roda a cada 10 min das 09:00 as 12:50 de 25/12, entao uma reinicializacao as 09:00 nao perde o envio.
export const CHRISTMAS_NOTIFICATION_TYPE = 'CHRISTMAS_GREETING';
export const CHRISTMAS_REF = 'natal-2026';
export const CHRISTMAS_TITLE = 'Feliz Natal! 🎄';
export const CHRISTMAS_MESSAGE = 'Obrigado por correr com a gente neste ano. Cada treino é parte da sua evolução, que nem sempre é uma linha reta. Aproveite o dia com quem você gosta e descanse. O Panzeri Run continua com você em 2027. Equipe Panzeri Run';

@Injectable()
export class ChristmasGreetingService {
  private readonly logger = new Logger(ChristmasGreetingService.name);
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService) {}

  @Cron('*/10 9-12 25 12 *', { timeZone: 'America/Sao_Paulo' })
  async tick(): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    let sent = 0;
    try {
      const students = await this.prisma.user.findMany({
        where: { role: 'student', accountStatus: 'active', isTestAccount: false, subscriptionStatus: { not: 'pending' } },
        select: { id: true },
        orderBy: { createdAt: 'asc' },
      });
      for (const student of students) {
        try {
          const created = await this.notifications.notifyUserIfNotRecent(student.id, { type: CHRISTMAS_NOTIFICATION_TYPE, title: CHRISTMAS_TITLE, message: CHRISTMAS_MESSAGE, externalRef: CHRISTMAS_REF }, 24 * 365);
          if (created) sent += 1;
        } catch (error) {
          this.logger.warn(`Mensagem de Natal nao enviada a uma aluna: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (sent > 0) this.logger.log(`Mensagem de Natal enviada a ${sent} aluna(s).`);
    } catch (error) {
      this.logger.warn(`Falha na mensagem de Natal: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.running = false;
    }
    return sent;
  }
}
