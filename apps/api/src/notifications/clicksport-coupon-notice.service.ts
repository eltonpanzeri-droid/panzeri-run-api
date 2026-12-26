import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

// 26/12/2026 (ordem de Elton): aviso DENTRO do Panzeri Run (sininho + notificacao no celular) sobre o cupom de 20% nas fotos do @clicksport360 para quem treina na Avenida Francisco Firmo de Matos, em Contagem.
// Limite de 20 pessoas (controlado pelo fotografo, nao pelo Panzeri Run). Nao ha como saber onde cada aluna treina, entao vai para todas e o texto diz para quem e' o desconto.
// Mesma regra da mensagem de Natal: toda aluna, inclusive inativa/ex-aluna; ficam de fora prospecto (pending), conta de teste e conta arquivada/apagada. Uma vez por aluna (externalRef).
// Roda a cada 10 min, das 12:00 as 20:50 de 26 e 27/12, entao uma reinicializacao nao perde o envio. Sem e-mail e sem build.
export const CLICKSPORT_NOTIFICATION_TYPE = 'CLICKSPORT_COUPON';
export const CLICKSPORT_REF = 'clicksport360-cupom-2026-12';
export const CLICKSPORT_TITLE = 'Desconto nas fotos de treino 📸';
export const CLICKSPORT_MESSAGE = 'Conseguimos um desconto para as alunas que treinam na Avenida Francisco Firmo de Matos, em Contagem: 20% nas fotos do @clicksport360. O cupom vale para 20 pessoas. Acesse clicksport360.fotto.com.br e use o cupom Panzerirun20 na hora da compra. Equipe Panzeri Run';

@Injectable()
export class ClicksportCouponNoticeService {
  private readonly logger = new Logger(ClicksportCouponNoticeService.name);
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService) {}

  @Cron('*/10 12-20 26-27 12 *', { timeZone: 'America/Sao_Paulo' })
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
          const created = await this.notifications.notifyUserIfNotRecent(student.id, { type: CLICKSPORT_NOTIFICATION_TYPE, title: CLICKSPORT_TITLE, message: CLICKSPORT_MESSAGE, externalRef: CLICKSPORT_REF }, 24 * 365);
          if (created) sent += 1;
        } catch (error) {
          this.logger.warn(`Aviso do cupom nao enviado a uma aluna: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (sent > 0) this.logger.log(`Aviso do cupom enviado a ${sent} aluna(s).`);
    } catch (error) {
      this.logger.warn(`Falha no aviso do cupom: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.running = false;
    }
    return sent;
  }
}
