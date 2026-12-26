import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MessagingService } from '../messaging/messaging.service';
import { PrismaService } from '../prisma/prisma.service';
import { PERMISSIONS_UPDATE_EMAIL_TRIGGER, permissionsUpdateEmail } from './permissions-update-email';

// 26/12/2026 (ordem de Elton): e-mail "melhorias no Panzeri Run, confira as suas permissões" para toda aluna, domingo 27/12 às 09:00 (São Paulo). Mesma audiência da mensagem de Natal: aluna ativa,
// inclusive inativa/ex-aluna; ficam de fora prospecto (pending), conta de teste e conta arquivada/apagada. Uma vez por aluna (MessageLog); teto por rodada; falha de envio tenta de novo na rodada seguinte.
// Roda a cada 10 min das 09:00 às 12:50 de 27/12, então uma reinicialização às 09:00 não perde o envio.
export const PERMISSIONS_UPDATE_EMAIL_PER_RUN = 100;

@Injectable()
export class PermissionsUpdateEmailService {
  private readonly logger = new Logger(PermissionsUpdateEmailService.name);
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly messaging: MessagingService) {}

  @Cron('*/10 9-12 27 12 *', { timeZone: 'America/Sao_Paulo' })
  async send(limit = PERMISSIONS_UPDATE_EMAIL_PER_RUN): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    let sent = 0;
    try {
      const students = await this.prisma.user.findMany({
        where: { role: 'student', accountStatus: 'active', isTestAccount: false, subscriptionStatus: { not: 'pending' } },
        select: { id: true, name: true },
        orderBy: { createdAt: 'asc' },
      });
      for (const student of students) {
        if (sent >= limit) break;
        try {
          if (await this.messaging.hasEverSentTrigger(student.id, PERMISSIONS_UPDATE_EMAIL_TRIGGER)) continue;
          const email = permissionsUpdateEmail({ firstName: student.name.trim().split(/\s+/)[0] || 'aluno' });
          const result = await this.messaging.sendEmail(student.id, { subject: email.subject, content: email.text, html: email.html, trigger: PERMISSIONS_UPDATE_EMAIL_TRIGGER });
          if (result.ok) sent += 1;
        } catch (error) {
          this.logger.warn(`E-mail de atualizacao de permissoes nao enviado a uma aluna: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (sent > 0) this.logger.log(`E-mail de atualizacao de permissoes enviado a ${sent} aluna(s).`);
    } catch (error) {
      this.logger.warn(`Falha no e-mail de atualizacao de permissoes: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.running = false;
    }
    return sent;
  }
}
