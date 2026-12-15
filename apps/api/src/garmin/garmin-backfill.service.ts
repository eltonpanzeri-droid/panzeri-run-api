import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { extendedHistory } from '../common/extended-history';
import { ProviderConnectionService } from '../provider-hub/provider-connection.service';
import { ProviderConsentService } from '../provider-hub/provider-consent.service';
import { ProviderDataCategory } from '../provider-hub/provider-connector';
import { GARMIN_PROVIDER_ID } from './garmin.connector';

// 14/12/2026: historico anterior a conexao. Documentacao Garmin (Activity API 2.1, secao 7, "Historical Data"): no maximo 1 mes por pedido e por usuario; resposta 202 e os dados chegam
// depois pelo mesmo aviso dos dados novos; pedido repetido = 409. A secao e' de acesso "Enterprise": se a nossa licenca nao incluir, a Garmin recusa e fica registrado no log.
const BASE = 'https://apis.garmin.com/wellness-api/rest/backfill/';
const RANGE_SEC = 30 * 86_400;
export const GARMIN_BACKFILL_ENDPOINTS: Partial<Record<ProviderDataCategory, string[]>> = {
  activity: ['activities'], daily_activity: ['dailies'], sleep: ['sleeps'], hrv: ['hrv'], resting_heart_rate: ['dailies'], body_composition: ['bodyComps'],
};

@Injectable()
export class GarminBackfillService {
  private readonly logger = new Logger(GarminBackfillService.name);

  constructor(
    private readonly consent: ProviderConsentService,
    private readonly connections: ProviderConnectionService,
  ) {}

  async request(userId: string, now = new Date()): Promise<number> {
    const snapshot = await this.consent.snapshot(GARMIN_PROVIDER_ID, userId);
    if (!snapshot) return 0;
    const granted = snapshot.categories as ProviderDataCategory[];
    const wanted = new Map<string, ProviderDataCategory>();
    for (const category of granted) for (const endpoint of GARMIN_BACKFILL_ENDPOINTS[category] ?? []) if (!wanted.has(endpoint)) wanted.set(endpoint, category);
    const endSec = Math.floor(now.getTime() / 1000);
    let sent = 0;
    for (const [endpoint, category] of wanted) {
      const event = `history_requested:${endpoint}`;
      if (await this.connections.hasEvent(GARMIN_PROVIDER_ID, userId, event)) continue;
      await this.connections.widenCollectFrom(GARMIN_PROVIDER_ID, userId, new Date((endSec - RANGE_SEC) * 1000));
      let status = 0;
      try {
        const token = await this.connections.getAccessToken(GARMIN_PROVIDER_ID, userId, category);
        const response = await fetch(`${BASE}${endpoint}?summaryStartTimeInSeconds=${endSec - RANGE_SEC + 60}&summaryEndTimeInSeconds=${endSec}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
        status = response.status;
      } catch {
        continue; // rede: tenta na proxima rodada
      }
      if (status === 429 || status >= 500) continue;
      // aceito, repetido ou recusado: nao se insiste
      await this.connections.recordEvent(GARMIN_PROVIDER_ID, userId, event, { status });
      if (status !== 202 && status !== 409) this.logger.warn(`Garmin recusou o pedido de historico (${endpoint}): HTTP ${status}.`);
      else sent += 1;
    }
    return sent;
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async requestPending() {
    if (!extendedHistory()) return;
    try {
      const rows = await this.consent.activeConnections([GARMIN_PROVIDER_ID]);
      for (const row of rows) await this.request(row.userId);
    } catch (error) {
      this.logger.warn(`Falha ao pedir historico Garmin: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
