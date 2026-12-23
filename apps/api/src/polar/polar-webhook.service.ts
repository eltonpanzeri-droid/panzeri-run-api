import { Injectable, Logger, OnApplicationBootstrap, UnauthorizedException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PolarService } from './polar.service';
import { PolarActivityIngestionService } from './polar-activity-ingestion.service';

const ACCESSLINK_BASE = 'https://www.polaraccesslink.com';
const WEBHOOK_RETRY_DELAY_MS = 60_000;

// Webhook de notificacao Polar (03/10/2026). Contrato oficial usado: header
// `Polar-Webhook-Signature` = HMAC-SHA256 em hex do CORPO BRUTO, chave = signature_secret_key
// (devolvida uma vez na criacao do webhook). Evento de interesse: `event: "EXERCISE"` com `user_id`.
// Ping de criacao e eventos nao tratados sao aceitos (200) sem processamento.
@Injectable()
export class PolarWebhookService {
  private readonly logger = new Logger(PolarWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly polar: PolarService,
    private readonly ingestion: PolarActivityIngestionService,
  ) {}

  // Fail-closed: sem assinatura cadastrada, sem cabecalho, ou assinatura divergente -> 401.
  async verifySignature(rawBody: Buffer | undefined, signatureHeader: string | undefined): Promise<void> {
    if (!rawBody || !signatureHeader) throw new UnauthorizedException('Assinatura de webhook ausente.');
    const subscription = await this.prisma.polarWebhookSubscription.findFirst({ orderBy: { createdAt: 'desc' } });
    if (!subscription) throw new UnauthorizedException('Webhook Polar nao registrado.');
    const secret = this.polar.decryptSecret(subscription.signatureSecretEncrypted);
    const expected = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('hex'));
    const received = Buffer.from(signatureHeader.trim().toLowerCase());
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      throw new UnauthorizedException('Assinatura de webhook invalida.');
    }
  }

  // Nunca chamado de dentro do request HTTP: o controller responde 200 e dispara isto em background.
  // Usa o mesmo sync() de sempre — webhook, polling e botao manual sao gatilhos do mesmo mecanismo.
  async handleEvent(body: { event?: unknown; user_id?: unknown } | null | undefined): Promise<void> {
    if (!body || body.event !== 'EXERCISE' || body.user_id == null) return;
    const connection = await this.prisma.polarConnection.findUnique({ where: { polarUserId: String(body.user_id) } });
    // Evento atrasado de uma conexao revogada: a requisicao HTTP ja foi respondida 200, mas o dado
    // NAO e' coletado (consentimento revogado). Nada de sync, nada de retry agendado.
    if (!connection || connection.disconnectedAt) return;
    const result = await this.ingestion.sync(connection.userId);
    // Sync manual/polling em andamento devolve in_progress e o evento seria perdido ate o fallback.
    // Uma unica nova tentativa atrasada cobre a janela sem criar fila nem loop.
    if (result.status === 'in_progress') {
      setTimeout(() => {
        this.ingestion.sync(connection.userId).catch((error: unknown) =>
          this.logger.warn(`Retentativa de webhook Polar falhou: ${error instanceof Error ? error.message : String(error)}`));
      }, WEBHOOK_RETRY_DELAY_MS);
    }
  }

  // Registro AUTOMATICO do webhook na Polar (23/12/2026, ordem de Elton: o treino tem que aparecer assim que sai do relogio e vai para o Polar Flow). Ate aqui o registro nunca era feito,
  // entao so' a rotina de varredura trazia o treino. Contrato oficial (documentacao AccessLink v3): POST /v3/webhooks com autenticacao Basic (client id e secret), resposta 201
  // { data: { id, events, url, signature_secret_key } }; so' UM webhook por aplicativo (409 se ja existe); a chave de assinatura so' vem na criacao; a Polar desativa o webhook apos 7 dias de falha
  // (por isso a conferencia periodica reativa). Idempotente e seguro com varias execucoes: so' cria quando falta ou quando a URL mudou. Nunca loga segredo.
  private ensuring = false;

  onApplicationBootstrap(): void {
    // Espera o servidor subir: a Polar manda um PING na criacao e ele precisa ser respondido com 200.
    setTimeout(() => { void this.ensureRegistered(); }, 45_000).unref?.();
  }

  @Cron('*/30 * * * *')
  async scheduledEnsure(): Promise<void> {
    await this.ensureRegistered();
  }

  async ensureRegistered(): Promise<'skipped' | 'already' | 'reactivated' | 'registered' | 'failed'> {
    if (this.ensuring) return 'skipped';
    this.ensuring = true;
    try {
      let credentials: { basic: string; webhookUrl: string };
      try { credentials = this.polar.appCredentials(); } catch { return 'skipped'; } // Polar nao configurada neste ambiente
      const headers = { Authorization: credentials.basic, Accept: 'application/json' };
      const info = await this.fetchWebhookInfo(headers);
      if (info === undefined) return 'failed';
      const stored = await this.prisma.polarWebhookSubscription.findFirst({ orderBy: { createdAt: 'desc' } });
      if (stored && info && info.url === credentials.webhookUrl) {
        if (info.active === false) {
          const activated = await fetch(`${ACCESSLINK_BASE}/v3/webhooks/activate`, { method: 'POST', headers }).catch(() => null);
          if (!activated || !activated.ok) { this.logger.warn(`Polar: nao foi possivel reativar o webhook (status ${activated?.status ?? 'sem resposta'}).`); return 'failed'; }
          this.logger.log('Webhook Polar reativado.');
          return 'reactivated';
        }
        return 'already';
      }
      // A chave de assinatura so' existe na criacao. Se a Polar ja tem um webhook que nao conhecemos (ou de outra URL), remove e recria para obter a chave.
      if (info) {
        const removed = await fetch(`${ACCESSLINK_BASE}/v3/webhooks/${encodeURIComponent(info.id)}`, { method: 'DELETE', headers }).catch(() => null);
        if (!removed || (!removed.ok && removed.status !== 404)) { this.logger.warn(`Polar: nao foi possivel remover o webhook antigo (status ${removed?.status ?? 'sem resposta'}).`); return 'failed'; }
      }
      await this.create(credentials.webhookUrl, headers);
      return 'registered';
    } catch (error) {
      this.logger.warn(`Registro automatico do webhook Polar falhou: ${error instanceof Error ? error.message.slice(0, 120) : 'erro'}`);
      return 'failed';
    } finally {
      this.ensuring = false;
    }
  }

  // undefined = erro ao consultar; null = a Polar nao tem webhook; objeto = o que existe la.
  private async fetchWebhookInfo(headers: Record<string, string>): Promise<{ id: string; url: string; active: boolean } | null | undefined> {
    let response: Response;
    try { response = await fetch(`${ACCESSLINK_BASE}/v3/webhooks`, { headers }); } catch { return undefined; }
    if (response.status === 204) return null;
    if (!response.ok) { this.logger.warn(`Polar: consulta do webhook falhou (status ${response.status}).`); return undefined; }
    const body = (await response.json().catch(() => null)) as { data?: Array<{ id?: unknown; url?: unknown; active?: unknown }> } | null;
    const first = body?.data?.[0];
    if (!first || first.id == null || typeof first.url !== 'string') return null;
    return { id: String(first.id), url: first.url, active: first.active !== false };
  }

  private async create(url: string, headers: Record<string, string>): Promise<void> {
    const response = await fetch(`${ACCESSLINK_BASE}/v3/webhooks`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ url, events: ['EXERCISE'] }) });
    if (!response.ok) throw new Error(`a Polar recusou o registro do webhook (status ${response.status})`);
    const parsed = (await response.json().catch(() => null)) as { data?: { id?: unknown; signature_secret_key?: unknown }; id?: unknown; signature_secret_key?: unknown } | null;
    const payload = parsed?.data ?? parsed;
    const secret = payload?.signature_secret_key;
    if (typeof secret !== 'string' || !secret) throw new Error('resposta da Polar sem a chave de assinatura');
    const polarWebhookId = typeof payload?.id === 'string' || typeof payload?.id === 'number' ? String(payload.id) : null;
    await this.prisma.polarWebhookSubscription.create({ data: { url, polarWebhookId, signatureSecretEncrypted: this.polar.encryptSecret(secret) } });
    this.logger.log('Webhook Polar registrado.');
  }
}
