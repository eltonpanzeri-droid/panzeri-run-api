// 21/12/2026 (pedido de Elton): o aviso do Telegram ao fim da entrevista traz mais dados da pessoa, e a entrevista passou a perguntar de onde ela veio.
// So' texto para o treinador. Nada aqui decide treino; a resposta de origem NAO vai para a IA de prescricao (ver stripRoutineKeysFromAnswers).

export const ACQUISITION_SOURCE_KEY = 'acquisition_source';

// Codigos gravados nas respostas da entrevista -> texto legivel para o treinador. Os mesmos codigos estao em apps/mobile/App.tsx (pergunta 'acquisition_source').
export const ACQUISITION_SOURCE_LABELS: Record<string, string> = {
  indicacao: 'Indicação de alguém (amigo, aluno ou treinador)',
  busca_loja: 'Busca na App Store ou Google Play',
  busca_google: 'Pesquisa no Google',
  instagram_organico: 'Instagram (conteúdo orgânico)',
  tiktok_organico: 'TikTok (conteúdo orgânico)',
  youtube_organico: 'YouTube (conteúdo orgânico)',
  outras_redes_organico: 'Outra rede social (conteúdo orgânico)',
  anuncio_instagram_facebook: 'Anúncio no Instagram ou Facebook',
  anuncio_tiktok: 'Anúncio no TikTok',
  anuncio_google_youtube: 'Anúncio no Google ou YouTube',
  anuncio_outro: 'Outro anúncio patrocinado',
  evento_assessoria: 'Evento, prova ou assessoria esportiva',
  outro: 'Outro',
};

/** Texto da origem; valor desconhecido passa como veio e ausente vira "não informou". */
export function acquisitionSourceText(value: unknown): string {
  const code = typeof value === 'string' ? value.trim() : '';
  if (!code) return 'não informou';
  return ACQUISITION_SOURCE_LABELS[code] ?? code;
}

/** Idade completa em anos na data `now`; nulo se a data for invalida, futura ou absurda. */
export function ageInYears(birthDate: Date | null | undefined, now: Date): number | null {
  if (!birthDate || Number.isNaN(birthDate.getTime())) return null;
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const beforeBirthday = now.getUTCMonth() < birthDate.getUTCMonth() || (now.getUTCMonth() === birthDate.getUTCMonth() && now.getUTCDate() < birthDate.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 && age <= 120 ? age : null;
}

export type StudentIntakeInfoInput = {
  email?: string | null;
  phone?: unknown;
  age: number | null;
  city?: unknown;
  state?: unknown;
  hasAccess: boolean;
  acquisitionSource?: unknown;
};

const clean = (value: unknown): string => (value === undefined || value === null ? '' : String(value).trim());

/** Linhas extras do aviso "entrevista completa". So' campos que a pessoa informou; sem dado de saude. */
export function studentIntakeInfoLines(input: StudentIntakeInfoInput): string[] {
  const place = [clean(input.city), clean(input.state)].filter(Boolean).join('/');
  return [
    clean(input.email) ? `E-mail: ${clean(input.email)}` : '',
    clean(input.phone) ? `WhatsApp: ${clean(input.phone)}` : '',
    input.age !== null ? `Idade: ${input.age} anos` : '',
    place ? `Cidade: ${place}` : '',
    `Pagamento: ${input.hasAccess ? 'confirmado' : 'ainda não confirmado (o programa de treino só é montado depois)'}`,
    `Como conheceu o Panzeri Run: ${acquisitionSourceText(input.acquisitionSource)}`,
  ].filter(Boolean);
}
