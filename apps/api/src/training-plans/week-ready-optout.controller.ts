import { Controller, Get, Query, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { verifyWeekReadyToken } from './week-ready-optout';

// Descadastro do aviso de domingo. O link do e-mail so' abre a confirmacao: nada muda sem o segundo toque (programas de e-mail abrem links sozinhos para verificar).
const page = (title: string, body: string) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="margin:0;background:#06122B;font:16px/1.5 Arial,sans-serif;color:#152033"><div style="max-width:480px;margin:48px auto;padding:32px;background:#fff;border-radius:16px;text-align:center"><div style="font:700 12px Arial;letter-spacing:1px;color:#06122B">PANZERI RUN</div><h1 style="font-size:22px;margin:12px 0">${title}</h1>${body}</div></body></html>`;
const button = (href: string, label: string) => `<p><a href="${href}" style="display:inline-block;background:#B1F700;color:#06122B;font-weight:700;text-decoration:none;border-radius:10px;padding:12px 20px">${label}</a></p>`;

type HtmlResponse = { type: (value: string) => { send: (value: string) => void } };

@Controller('week-ready')
export class WeekReadyOptOutController {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  @Get('unsubscribe')
  async unsubscribe(@Query('u') userId: string | undefined, @Query('t') token: string | undefined, @Query('do') action: string | undefined, @Res() response: HtmlResponse) {
    const send = (title: string, body: string) => response.type('html').send(page(title, body));
    const secret = this.config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-access-secret';
    if (!userId || !token || !verifyWeekReadyToken(secret, userId, token)) return send('Link inválido', '<p>Não foi possível confirmar este link. Se quiser parar de receber este aviso, fale com o seu treinador.</p>');
    const link = `unsubscribe?u=${encodeURIComponent(userId)}&t=${encodeURIComponent(token)}&do=`;
    if (action !== 'stop' && action !== 'resume') {
      return send('Este aviso é importante', `<p>É ele que lembra você de gerar o programa de treino da semana. Sem gerar o programa, os treinos da semana não aparecem.</p>${button('https://panzerirun.eltonpanzeripersonal.com.br', 'Continuar recebendo')}<p><a href="${link}stop" style="color:#475569">Mesmo assim, não quero mais receber</a></p>`);
    }
    try {
      await this.prisma.user.update({ where: { id: userId }, data: { weekReadyEmailOptOut: action === 'stop' } });
    } catch {
      return send('Não deu certo agora', '<p>Tente de novo em alguns minutos.</p>');
    }
    return action === 'stop'
      ? send('Pronto, você não vai mais receber', `<p>O aviso de domingo foi desligado. Lembre de gerar o seu programa da semana no Panzeri Run.</p>${button(`${link}resume`, 'Quero receber de novo')}`)
      : send('Combinado, o aviso está ligado', '<p>Você volta a receber o aviso aos domingos.</p>');
  }
}
