import { createHmac, timingSafeEqual } from 'node:crypto';

// Link de descadastro do aviso de domingo: id do aluno + codigo assinado (sem login). Prefixo proprio: o codigo de outro e-mail nao vale aqui.
export function weekReadyToken(secret: string, userId: string): string {
  return createHmac('sha256', secret).update(`week-ready-optout:${userId}`).digest('hex');
}

export function verifyWeekReadyToken(secret: string, userId: string, token: string): boolean {
  const expected = Buffer.from(weekReadyToken(secret, userId), 'hex');
  const provided = Buffer.from(token, 'hex');
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}
