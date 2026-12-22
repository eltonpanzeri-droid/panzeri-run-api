import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderEventHealth, summarizeProviderEvents } from './provider-event-health';

// 22/12/2026 — Aluno > Integracoes > "Avisos das plataformas": saude dos avisos recebidos nos ultimos 7 dias, de TODAS as marcas. SOMENTE LEITURA.
// A conta externa da aluna so' e' usada aqui DENTRO para achar avisos que ainda nao tinham dono; nunca e' devolvida. So' saem contagens, datas e motivo traduzido.
const WINDOW_DAYS = 7;

@Injectable()
export class ProviderEventHealthService {
  constructor(private readonly prisma: PrismaService) {}

  async forStudent(studentId: string): Promise<{ studentId: string; windowDays: number; providers: ProviderEventHealth[] }> {
    const user = await this.prisma.user.findUnique({ where: { id: studentId }, select: { id: true } });
    if (!user) throw new NotFoundException('Aluno nao encontrado.');
    const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000);
    const connections = await this.prisma.providerConnection.findMany({ where: { userId: studentId }, select: { provider: true, externalAccountId: true } });
    const owners: Array<{ userId: string } | { provider: string; externalAccountId: string }> = [{ userId: studentId }];
    for (const connection of connections) if (connection.externalAccountId) owners.push({ provider: connection.provider, externalAccountId: connection.externalAccountId });
    const rows = await this.prisma.providerInboundEvent.findMany({
      where: { receivedAt: { gte: since }, OR: owners },
      orderBy: { receivedAt: 'desc' },
      take: 3000,
      select: { provider: true, eventType: true, status: true, lastError: true, receivedAt: true },
    });
    return { studentId, windowDays: WINDOW_DAYS, providers: summarizeProviderEvents(rows) };
  }
}
