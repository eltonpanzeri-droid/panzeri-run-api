import { Injectable, Logger, Optional } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { PolarActivityIngestionService } from './polar-activity-ingestion.service';
import { PolarHealthIngestionService } from './polar-health-ingestion.service';

// Sincronizacao automatica da Polar (03/10/2026; corrigida em 23/12/2026). O webhook da Polar nunca foi registrado (register() nao e' chamado), entao ESTA rotina e' o que faz o treino
// aparecer sozinho. Defeito corrigido em 23/12: ela usava @Interval de 60 min, que (1) reinicia a contagem a cada deploy/reinicio da API e (2) tinha o corte de "defasada" igual ao proprio
// intervalo, de modo que quem sincronizou na rodada anterior parecia "recente" na rodada seguinte e era pulado (na pratica 2 h ou nunca). Agora e' um agendamento no relogio (a cada 10 min,
// independe de reinicio) e o corte e' MENOR que o intervalo, entao toda conexao ativa e' conferida a cada rodada. Reaproveita o sync() existente (idempotente, com trava por aluna).
// Limites oficiais da AccessLink (500 + usuarios*20 por 15 min): com no maximo 50 conexoes por rodada, folga grande.
const CHECK_EVERY_CRON = '*/10 * * * *';
const STALE_AFTER_MS = 8 * 60_000;
const MAX_CONNECTIONS_PER_RUN = 50;

@Injectable()
export class PolarSyncFallbackSchedulerService {
  private readonly logger = new Logger(PolarSyncFallbackSchedulerService.name);

  // Mesma trava do BillingSyncSchedulerService: sem ela, uma execucao lenta sobreporia a seguinte.
  private isRunning = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ingestion: PolarActivityIngestionService,
    // Saude e recuperacao (23/10/2026): so' age com POLAR_HEALTH_ENABLED ligado e so' para quem autorizou. Nao altera o fluxo de exercicios.
    @Optional() private readonly health?: PolarHealthIngestionService,
  ) {}

  @Cron(CHECK_EVERY_CRON)
  async syncStaleConnections(now: Date = new Date()) {
    if (this.isRunning) {
      this.logger.warn('Fallback de sincronizacao Polar ainda estava rodando — pulando esta execucao.');
      return;
    }
    this.isRunning = true;
    try {
      const cutoff = new Date(now.getTime() - STALE_AFTER_MS);
      const stale = await this.prisma.polarConnection.findMany({
        where: { disconnectedAt: null, OR: [{ lastSyncCompletedAt: null }, { lastSyncCompletedAt: { lt: cutoff } }] },
        orderBy: { lastSyncCompletedAt: { sort: 'asc', nulls: 'first' } },
        select: { userId: true },
        take: MAX_CONNECTIONS_PER_RUN,
      });
      let synced = 0;
      let failed = 0;
      for (const connection of stale) {
        try {
          await this.ingestion.sync(connection.userId);
          synced++;
        } catch (error) {
          failed++;
          this.logger.warn(`Fallback Polar falhou para um usuario: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      this.logger.log(`Fallback Polar: ${stale.length} conexao(oes) elegivel(is), ${synced} sincronizada(s), ${failed} falha(s).`);
      try { const h = (await this.health?.syncStale(now)) ?? { eligible: 0, synced: 0, failed: 0 }; if (h.eligible > 0) this.logger.log(`Saude Polar: ${h.eligible} elegivel(is), ${h.synced} sincronizada(s), ${h.failed} falha(s).`); }
      catch (error) { this.logger.warn(`Saude Polar: rotina falhou: ${error instanceof Error ? error.message.slice(0, 100) : 'erro'}`); }
    } finally {
      this.isRunning = false;
    }
  }
}
