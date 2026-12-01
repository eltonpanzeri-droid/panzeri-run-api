// Conteudos do carrossel "Conhecimento para evoluir" (01/12/2026). Regras PURAS: conferem o que o treinador cadastra e escolhem a ordem na tela. Sem IA, sem dado da aluna.
// Links e imagem: so' http(s) (nunca javascript:, data:, etc.). Cada rede aceita so' o seu dominio, para um cartao "Instagram" nao apontar para outro lugar por engano.

export const KNOWLEDGE_LIMITS = { category: 40, title: 120, subtitle: 200, url: 500, maxActive: 30 } as const;
export type KnowledgePlatform = 'instagram' | 'youtube' | 'site';
export const KNOWLEDGE_PLATFORMS: readonly KnowledgePlatform[] = ['instagram', 'youtube', 'site'];

export interface KnowledgeCardInput {
  category: string; title: string; subtitle: string | null; imageUrl: string | null;
  instagramUrl: string | null; youtubeUrl: string | null; siteUrl: string | null; active: boolean; sortOrder: number;
}
export type KnowledgeCardCheck = { ok: true; value: KnowledgeCardInput } | { ok: false; message: string };

const text = (value: unknown, max: number): string | null => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null);
const hostMatches = (host: string, domains: string[]) => domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
const DOMAINS: Record<KnowledgePlatform, string[] | null> = { instagram: ['instagram.com'], youtube: ['youtube.com', 'youtu.be'], site: null };

// URL valida (http/https, com dominio); undefined/vazio = sem link; invalida = null com erro
export function checkUrl(value: unknown, platform: KnowledgePlatform | 'image'): { url: string | null; error: boolean } {
  if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) return { url: null, error: false };
  if (typeof value !== 'string' || value.trim().length > KNOWLEDGE_LIMITS.url) return { url: null, error: true };
  let parsed: URL;
  try { parsed = new URL(value.trim()); } catch { return { url: null, error: true }; }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return { url: null, error: true };
  if (!parsed.hostname.includes('.')) return { url: null, error: true };
  if (platform !== 'image' && platform !== 'site') {
    const allowed = DOMAINS[platform];
    if (allowed && !hostMatches(parsed.hostname.toLowerCase(), allowed)) return { url: null, error: true };
  }
  return { url: parsed.toString(), error: false };
}

export function sanitizeKnowledgeCard(input: unknown): KnowledgeCardCheck {
  const raw = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const category = text(raw.category, KNOWLEDGE_LIMITS.category);
  const title = text(raw.title, KNOWLEDGE_LIMITS.title);
  if (!category) return { ok: false, message: 'Informe a categoria do conteúdo.' };
  if (!title) return { ok: false, message: 'Informe o título do conteúdo.' };
  const image = checkUrl(raw.imageUrl, 'image');
  const instagram = checkUrl(raw.instagramUrl, 'instagram');
  const youtube = checkUrl(raw.youtubeUrl, 'youtube');
  const site = checkUrl(raw.siteUrl, 'site');
  if (image.error) return { ok: false, message: 'A imagem precisa ser um endereço http(s) válido (use uma imagem sua).' };
  if (instagram.error) return { ok: false, message: 'O link do Instagram precisa ser um endereço de instagram.com.' };
  if (youtube.error) return { ok: false, message: 'O link do YouTube precisa ser um endereço de youtube.com ou youtu.be.' };
  if (site.error) return { ok: false, message: 'O link do site precisa ser um endereço http(s) válido.' };
  if (!instagram.url && !youtube.url && !site.url) return { ok: false, message: 'Informe pelo menos um link (Instagram, YouTube ou site).' };
  const order = typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder) ? Math.max(-9999, Math.min(9999, Math.round(raw.sortOrder))) : 0;
  return { ok: true, value: { category, title, subtitle: text(raw.subtitle, KNOWLEDGE_LIMITS.subtitle), imageUrl: image.url, instagramUrl: instagram.url, youtubeUrl: youtube.url, siteUrl: site.url, active: raw.active !== false, sortOrder: order } };
}

// Ordem na tela (v1, sem IA e sem dado da aluna): a ordem manual do treinador (menor primeiro) e, em empate, o mais recente primeiro; so' os ativos; no maximo 12 cartoes.
export function orderForStudent<T extends { active: boolean; sortOrder: number; createdAt: Date }>(cards: T[]): T[] {
  return cards.filter((card) => card.active).sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 12);
}
