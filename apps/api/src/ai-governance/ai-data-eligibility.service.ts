import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { ConnectorRegistry, LEGACY_PROVIDER_IDS } from '../provider-hub/connector-registry';
import { ConsentCapability } from '../provider-hub/provider-connector';
import { HEALTH_CONNECT_CONSENT, HEALTH_CONNECT_PROVIDER_ID } from '../health-connect/health-connect-consent';
import { APPLE_HEALTH_CONSENT, APPLE_HEALTH_PROVIDER_ID } from '../apple-health/apple-health-consent';
import { isLegacyConsentProvider, LEGACY_CONSENT_DOCUMENTS, LEGACY_CONSENT_PROVIDERS } from '../legacy-consent/legacy-consent';
import { grantedPolarHealthCategories, POLAR_HEALTH_PROVIDER_ID } from '../polar/polar-health-consent';
import { PANZERI_RUN_PROVIDER_ID, RUN_RECORDING_CONSENT } from '../run-recording/run-consent';
import { FILE_IMPORT_CONSENT, FILE_IMPORT_PROVIDER_ID } from '../file-import/file-import-consent';
import { isConnectionConsentCurrent, isPurposeCurrent } from '../provider-hub/provider-consent.service';
import { AiDestination, AiScope } from './ai-scope';

// Elegibilidade de dados para IA (Central Universal de Integracoes, Lote 1). UMA regra, universal, por (usuario, provedor, categoria, destino):
//
//  - Apple Health (28/10/2026, decisao de produto: usar o maximo de dado AUTORIZADO, SEM autorizacao especifica para IA): segue o consentimento por categoria JA' registrado. Sem registro (aluna que
//    so' usou o aplicativo antigo) = comportamento anterior; com registro ativo e texto vigente, cada categoria (activity, activity_sensors, activity_route) vale enquanto autorizada; registro
//    retirado (ou texto desatualizado) = nada do Apple Health alimenta a IA. Nao ha finalidade 'ai_*' nem trava de ambiente para o Apple Health.
//  - Provedores LEGADOS (Polar, Wahoo, Strava, Health Connect): comportamento atual preservado (elegiveis). Eles NAO tem consentimento de
//    finalidade "IA" por provedor; isso e' um achado registrado para a revisao juridica, fora do escopo desta mudanca.
//  - Provedores da Central (conector com documento de consentimento): so' elegiveis quando TODAS as condicoes valem:
//      1. (destino externo) o provedor foi LIBERADO para envio a IA externa — trava dupla: constante no codigo (EXTERNAL_AI_APPROVED_PROVIDERS, hoje VAZIA)
//         E variavel de ambiente <ID>_EXTERNAL_AI_ENABLED=true. Liberar exige uma mudanca de codigo revisada, nao so' uma variavel esquecida;
//      2. existe conexao ATIVA do aluno com o provedor;
//      3. a categoria dos dados foi autorizada pelo aluno;
//      4. a finalidade especifica ('ai_external' ou 'ai_internal') foi autorizada pelo aluno, separadamente.
//  - Provedor desconhecido (nem legado nem conector registrado) aparecendo no historico do aluno: BLOQUEADO (fail-closed).
//
// Revogar a finalidade tem efeito imediato: o escopo e' recalculado a cada geracao e reconferido na hora da chamada (AiEgressGuard).

// Provedores da Central cujo envio a fornecedores externos de IA foi liberado. 'zepp' foi LIBERADO por Elton em 21/10/2026 ("manda ver no Atlas"; condicoes do provedor,
// politica de privacidade e consentimento tratados como resolvidos por ele). Continua valendo a SEGUNDA trava: a variavel ZEPP_EXTERNAL_AI_ENABLED precisa estar ligada no servidor, e cada aluno
// so' entra com a autorizacao propria, separada, sobre o texto vigente. Alterar esta lista e' uma decisao de produto/juridica.
// 'health_connect' LIBERADO por Elton em 22/10/2026 (Atlas com a autorizacao propria do aluno, tambem para o Health Connect); a segunda trava continua sendo HEALTH_CONNECT_EXTERNAL_AI_ENABLED.
// 'coros' LIBERADO por Elton em 30/10/2026 (Atlas com a autorizacao propria da aluna; a pagina do COROS MCP lista "aplicativos de coaching com IA que analisam treinos e prescrevem treinos" entre os usos previstos); a segunda trava continua sendo COROS_EXTERNAL_AI_ENABLED.
// 'garmin' LIBERADO por Elton em 08/11/2026 (premissa de 01/11: a IA tem acesso a tudo, exceto Strava/sem consentimento): Atlas so' com a autorizacao propria da aluna e so' resumos (Politica 5D; dados Garmin
// nunca treinam modelos). Segunda trava: GARMIN_EXTERNAL_AI_ENABLED=true no servidor.
// 'wear_os' LIBERADO por Elton (17/11/2026): o aplicativo do relogio e' nosso; o texto de consentimento inclui a IA (e o percurso). Segunda trava: WEAR_OS_EXTERNAL_AI_ENABLED=true no servidor.
// 'panzeri_run' (treino gravado no proprio Panzeri Run, 21/11/2026): o texto de consentimento ja' inclui a IA e o percurso (premissa de 01/11). Segunda trava: PANZERI_RUN_EXTERNAL_AI_ENABLED=true no servidor.
// 'file_import' (arquivos enviados pelo aluno, 13/12/2026): o texto de consentimento inclui a IA. Segunda trava: FILE_IMPORT_EXTERNAL_AI_ENABLED=true no servidor.
export const EXTERNAL_AI_APPROVED_PROVIDERS: readonly string[] = ['zepp', 'health_connect', 'coros', 'garmin', 'wear_os', 'panzeri_run', 'file_import'];

// Provedores cuja conexao e' do APARELHO (sem OAuth/conector na Central) mas que tem consentimento por categoria/finalidade gravado em ProviderConnection. Para estes, o antigo atalho
// "provedor legado = elegivel como antes" NAO vale: a IA so' recebe o que o aluno autorizou (Health Connect, 22/10/2026).
export const DEVICE_CONSENT_PROVIDERS: Readonly<Record<string, ConsentCapability>> = { [HEALTH_CONNECT_PROVIDER_ID]: HEALTH_CONNECT_CONSENT, [PANZERI_RUN_PROVIDER_ID]: RUN_RECORDING_CONSENT, [FILE_IMPORT_PROVIDER_ID]: FILE_IMPORT_CONSENT };

// Trava dupla do envio externo, reutilizavel fora do servico de elegibilidade (ex.: tela de autorizacoes).
export function externalAiUnlockedFor(provider: string, config: { get<T = string>(key: string): T | undefined }): boolean {
  if (!EXTERNAL_AI_APPROVED_PROVIDERS.includes(provider)) return false;
  return config.get<string>(`${provider.toUpperCase()}_EXTERNAL_AI_ENABLED`)?.trim().toLowerCase() === 'true';
}

// Categorias SENSIVEIS do Apple Saude que tambem alimentam a IA (10/11/2026, decisao de Elton de 01/11): pressao arterial/glicemia e ciclo menstrual, SO' do Apple Saude e SO' com o grupo marcado pela aluna
// sobre o texto vigente (v2.2). Para qualquer outro provedor ficam SEMPRE bloqueadas (fail-closed): o texto dos demais conectores nao cobre IA para estes dados.
export const APPLE_SENSITIVE_AI_CATEGORIES = ['clinical_vitals', 'menstrual_cycle'] as const;

// Categorias de saude e recuperacao (autorizadas uma a uma pelo aluno). Cada par provedor:categoria e' avaliado separadamente no escopo de IA.
export const HEALTH_AI_CATEGORIES = ['sleep', 'hrv', 'daily_activity', 'resting_heart_rate', 'vo2_max', 'body_composition', 'pulse_ox', 'skin_temperature', 'respiratory_rate', 'nutrition', 'heart_rate', 'mobility', 'lifestyle_load'] as const; // Apple Saude tambem usa esta lista (29/10/2026); pressao, glicemia e ciclo ficam de fora

export const AI_PURPOSE_BY_DESTINATION: Record<AiDestination, string> = { internal_ai: 'ai_internal', external_ai: 'ai_external' };

export type EligibilityReason =
  | 'legacy_provider_unchanged'
  | 'unknown_provider'
  | 'provider_locked'
  | 'not_connected'
  | 'category_not_granted'
  | 'purpose_not_granted'
  | 'allowed';

export interface EligibilityDecision { allowed: boolean; reason: EligibilityReason }

@Injectable()
export class AiDataEligibility {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ConnectorRegistry,
    private readonly config: ConfigService,
  ) {}

  // Trava dupla do envio externo (ver cabecalho). Lida a cada decisao.
  isExternalAiUnlocked(provider: string): boolean {
    return externalAiUnlockedFor(provider, this.config);
  }

  async decide(userId: string, provider: string, options: { category: string; destination: AiDestination }): Promise<EligibilityDecision> {
    if (provider === APPLE_HEALTH_PROVIDER_ID) return this.decideAppleHealth(userId, options.category);
    // Polar/Wahoo ja' conectadas (22/10/2026): enquanto a aluna NAO decidiu sobre o Atlas (sem registro) vale o comportamento anterior; quando decide, vale a escolha dela. Sem trava de ambiente
    // (o fluxo anterior ja' enviava resumos a IA sem ela): a trava so' existe para os provedores novos.
    const legacyDoc = isLegacyConsentProvider(provider) ? LEGACY_CONSENT_DOCUMENTS[provider] : undefined;
    const deviceConsent = DEVICE_CONSENT_PROVIDERS[provider] ?? legacyDoc;
    if (!deviceConsent && LEGACY_PROVIDER_IDS.includes(provider)) return { allowed: true, reason: 'legacy_provider_unchanged' };
    const connector = deviceConsent ? { consent: deviceConsent } : this.registry.get(provider);
    if (!connector?.consent) return { allowed: false, reason: 'unknown_provider' };
    if (options.destination === 'external_ai' && !legacyDoc && !this.isExternalAiUnlocked(provider)) return { allowed: false, reason: 'provider_locked' };
    const connection = await this.prisma.providerConnection.findUnique({
      where: { provider_userId: { provider, userId } },
      select: { disconnectedAt: true, grantedCategories: true, grantedPurposes: true, purposeConsents: true, consentVersion: true, consentTextHash: true },
    });
    if (!connection && legacyDoc) {
      // Sem registro = a aluna ainda nao decidiu (comportamento anterior). MAS a linha mora numa tabela que o backup NAO guarda: se ela ja' tinha RECUSADO e a linha sumiu (restauracao),
      // a ultima decisao fica na auditoria (preservada) e a recusa continua valendo — nunca volta a enviar dados a IA sem ela saber.
      const last = await this.prisma.providerConnectionEvent?.findFirst?.({ where: { userId, provider, type: { in: ['purposes_granted', 'purposes_revoked'] } }, orderBy: { createdAt: 'desc' }, select: { type: true } });
      return last?.type === 'purposes_revoked' ? { allowed: false, reason: 'purpose_not_granted' } : { allowed: true, reason: 'legacy_provider_unchanged' };
    }
    if (!connection || connection.disconnectedAt) return { allowed: false, reason: 'not_connected' };
    const categories = Array.isArray(connection.grantedCategories) ? (connection.grantedCategories as unknown[]) : [];
    if (!categories.includes(options.category) || (options.category !== 'profile' && !isConnectionConsentCurrent(connector.consent, connection))) return { allowed: false, reason: 'category_not_granted' };
    const purposes = Array.isArray(connection.grantedPurposes) ? (connection.grantedPurposes as unknown[]) : [];
    const purposeId = AI_PURPOSE_BY_DESTINATION[options.destination];
    // A autorizacao so' vale sobre o texto vigente: texto alterado depois => nova autorizacao (fail-closed).
    if (!purposes.includes(purposeId) || !isPurposeCurrent(connector.consent, purposeId, connection.purposeConsents)) return { allowed: false, reason: 'purpose_not_granted' };
    return { allowed: true, reason: 'allowed' };
  }

  // Categorias de saude da Polar que podem alimentar a IA agora. Vazio (tudo bloqueado) quando: o destino nao e' a IA externa; o Atlas nao foi autorizado de forma explicita e vigente para a Polar
  // (reason 'allowed' — nunca 'legacy_provider_unchanged'); ou a aluna nao marcou o grupo (texto vigente, linha ativa).
  private async polarHealthCategoriesForAi(userId: string, destination: AiDestination): Promise<Set<string>> {
    if (destination !== 'external_ai') return new Set();
    const atlas = await this.decide(userId, 'polar', { category: 'activity', destination });
    if (atlas.reason !== 'allowed') return new Set();
    const row = await this.prisma.providerConnection.findUnique({
      where: { provider_userId: { provider: POLAR_HEALTH_PROVIDER_ID, userId } },
      select: { disconnectedAt: true, grantedCategories: true, consentVersion: true, consentTextHash: true },
    });
    // Os grupos da Polar tambem cobrem dados que a IA trata como categoria propria (08/12/2026): respiracao vem na recuperacao noturna; VO2 maximo e FC de repouso do perfil, no grupo de frequencia cardiaca.
    const allowed = new Set<string>(grantedPolarHealthCategories(row));
    if (allowed.has('hrv')) allowed.add('respiratory_rate');
    if (allowed.has('heart_rate')) { allowed.add('vo2_max'); allowed.add('resting_heart_rate'); }
    return allowed;
  }

  // Apple Health: respeita o consentimento por categoria ja' existente (nenhuma autorizacao nova para IA). Fail-closed quando ha registro retirado ou texto desatualizado.
  private async decideAppleHealth(userId: string, category: string): Promise<EligibilityDecision> {
    const connection = await this.prisma.providerConnection.findUnique({
      where: { provider_userId: { provider: APPLE_HEALTH_PROVIDER_ID, userId } },
      select: { disconnectedAt: true, grantedCategories: true, consentVersion: true, consentTextHash: true },
    });
    if (!connection) {
      // Sem registro = a aluna so' usou o aplicativo antigo (comportamento anterior). Se o registro sumiu mas a ultima decisao auditada foi a retirada, a retirada continua valendo.
      const last = await this.prisma.providerConnectionEvent?.findFirst?.({ where: { userId, provider: APPLE_HEALTH_PROVIDER_ID, type: { in: ['connected', 'disconnected'] } }, orderBy: { createdAt: 'desc' }, select: { type: true } });
      return last?.type === 'disconnected' ? { allowed: false, reason: 'not_connected' } : { allowed: true, reason: 'legacy_provider_unchanged' };
    }
    if (connection.disconnectedAt) return { allowed: false, reason: 'not_connected' };
    const categories = Array.isArray(connection.grantedCategories) ? (connection.grantedCategories as unknown[]) : [];
    if (!categories.includes(category) || !isConnectionConsentCurrent(APPLE_HEALTH_CONSENT, connection)) return { allowed: false, reason: 'category_not_granted' };
    return { allowed: true, reason: 'allowed' };
  }

  // Conjunto de provedores que NAO podem alimentar a IA deste aluno agora. Considera os conectores da Central e qualquer provedor desconhecido que ja
  // tenha gravado atividades para o aluno (fail-closed).
  async scopeFor(userId: string, destination: AiDestination = 'external_ai', category = 'activity'): Promise<AiScope> {
    const blocked = new Set<string>();
    const consentProviders = [...this.registry.list().filter((c) => c.consent).map((c) => ({ id: c.id, categories: c.categories as readonly string[] | undefined })), ...Object.entries(DEVICE_CONSENT_PROVIDERS).map(([id, consent]) => ({ id, categories: consent.groups.flatMap((g) => g.categories as readonly string[]) as readonly string[] | undefined })), ...LEGACY_CONSENT_PROVIDERS.map((id) => ({ id: id as string, categories: undefined as readonly string[] | undefined }))];
    for (const connector of consentProviders) {
      if (!(await this.decide(userId, connector.id, { category, destination })).allowed) blocked.add(connector.id);
    }
    const seen = await this.prisma.activityLog.findMany({ where: { userId }, distinct: ['provider'], select: { provider: true } });
    for (const { provider } of seen) {
      if ((LEGACY_PROVIDER_IDS.includes(provider) && !DEVICE_CONSENT_PROVIDERS[provider] && provider !== APPLE_HEALTH_PROVIDER_ID) || blocked.has(provider)) continue;
      if (!(await this.decide(userId, provider, { category, destination })).allowed) blocked.add(provider);
    }
    // Saude e recuperacao: cada categoria exige a propria autorizacao do aluno (alem da finalidade de IA e da liberacao do provedor).
    const blockedHealth = new Set<string>();
    for (const connector of consentProviders) {
      for (const healthCategory of HEALTH_AI_CATEGORIES) {
        if (!(connector.categories ?? []).includes(healthCategory)) continue;
        if (!(await this.decide(userId, connector.id, { category: healthCategory, destination })).allowed) blockedHealth.add(`${connector.id}:${healthCategory}`);
      }
    }
    // Apple Saude (29/10/2026): a saude do dia a dia segue o consentimento POR CATEGORIA ja' registrado (sem autorizacao nova de IA). Categoria nao autorizada, retirada ou com texto desatualizado fica
    // fora do contexto da IA. Pressao arterial, glicemia e ciclo menstrual (APPLE_SENSITIVE_AI_CATEGORIES) so' entram com o grupo marcado sobre o texto vigente (v2.2).
    for (const healthCategory of [...HEALTH_AI_CATEGORIES, ...APPLE_SENSITIVE_AI_CATEGORIES]) {
      if (!(await this.decide(userId, APPLE_HEALTH_PROVIDER_ID, { category: healthCategory, destination })).allowed) blockedHealth.add(`${APPLE_HEALTH_PROVIDER_ID}:${healthCategory}`);
    }
    // Nenhum outro provedor entrega pressao/glicemia/ciclo a IA (ex.: pressao da Garmin segue fora).
    for (const provider of new Set([...consentProviders.map((c) => c.id), 'garmin', 'zepp', 'coros', 'health_connect', 'polar', 'wahoo', 'strava'])) {
      for (const sensitive of APPLE_SENSITIVE_AI_CATEGORIES) blockedHealth.add(`${provider}:${sensitive}`);
    }
    // Ciclo menstrual da Garmin (19/11/2026, ordem de Elton): entra na IA SO' com a categoria autorizada E a finalidade de IA da Garmin sobre o texto vigente (mesma regra das demais categorias de saude da Garmin).
    if ((await this.decide(userId, 'garmin', { category: 'menstrual_cycle', destination })).allowed) blockedHealth.delete('garmin:menstrual_cycle');
    // Polar (01/11/2026, ordem de Elton): a saude da Polar (sono, HRV, atividade diaria) alimenta a IA quando a aluna (1) AUTORIZOU o Atlas para a Polar, de forma EXPLICITA e sobre o texto vigente
    // (o mesmo texto que cobre os treinos — legacy-consent.ts; "sem decisao" NAO vale como autorizacao para saude) e (2) marcou aquele grupo de saude, sobre o texto vigente (polar-health-consent.ts).
    // Qualquer outra situacao continua bloqueada (fail-closed). Wahoo nao tem dado de saude: segue bloqueado.
    const polarHealthGranted = await this.polarHealthCategoriesForAi(userId, destination);
    for (const healthCategory of HEALTH_AI_CATEGORIES) if (!polarHealthGranted.has(healthCategory)) blockedHealth.add(`polar:${healthCategory}`);
    for (const healthCategory of HEALTH_AI_CATEGORIES) blockedHealth.add(`wahoo:${healthCategory}`);
    return { userId, destination, blocked: [...blocked].sort(), blockedHealth: [...blockedHealth].sort(), computedAt: Date.now() };
  }
}
