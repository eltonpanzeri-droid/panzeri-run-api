import { RECORD_RULES, recordWindow, type RecordWindow } from './acute-chronic';
import { MathLayerService, type SeriesPoint } from './math-layer.service';
import type { VariableDefinition } from './variable-registry';
import { GUIDE_TEXT_OVERRIDES, LOAD_AREA_TEXTS, TRAINING_AREA_TEXTS, WELLBEING_AREA_TEXTS } from './evolution-guide-texts';
import { AREA_INFO, AREA_READING, EVOLUTION_READING_STATUS, EVOLUTION_READING_VERSION, EVOLUTION_SINCE, READING_CATALOG, type AreaId, type IndicatorReading } from './evolution-reading-catalog';

// Leitura da Evolução da aluna por REGRA (13/11/2026, decisão de Elton: sem IA). Funções puras e testáveis; o serviço só busca as séries. Toda média e janela aqui vem da camada matemática existente
// (MathLayerService/buildAcuteChronic: "uma matemática só"); este arquivo só CLASSIFICA e monta o texto. Regras (rascunho a revisar por Elton):
//  - só observações desde EVOLUTION_SINCE; menos de MIN_OBSERVATIONS registros = "dados insuficientes" (nada é dito sobre o padrão);
//  - nível (bom/intermediário/ruim) só para indicadores com polaridade conhecida: posição da média na escala (>= 75% do lado bom = bom; <= 37,5% = ruim). Escala 1–5: média 4 é bom, 2,5 é ruim;
//  - tendência: curto prazo = aguda (7) × crônica (28) da camada matemática; longo prazo = crônica × tudo o que veio antes dela (>= 14 registros antes). Mudança só conta se passa de 10% da escala
//    (sem escala: 10% do valor de referência); abaixo disso, "estável";
//  - indicador SEM polaridade (esforço, volume, ritmo) nunca vira "melhora" ou "piora": só "acima/abaixo do habitual", e fica fora da contagem de bom/ruim da síntese.
export const MIN_OBSERVATIONS = 8;
export const MIN_BEFORE_FOR_LONG_TREND = 14;
// Séries SEMANAIS (volume, razão, extras): as janelas de 7 e 28 registros virariam 28 semanas, que ainda não existem desde 01/08. Usa as MESMAS janelas que o gráfico já mostra: média das últimas 3 semanas
// (aguda) contra a média das últimas 8 semanas completas (crônica), e o longo prazo = crônica contra as semanas anteriores (>= 4).
export const WEEKLY_ACUTE_SIZE = 3;
// 16/12/2026 (desenho de Elton): curto 3 semanas, medio 7 (fixo) e longo que cresce com o historico (14, 21 e 28 semanas). Curto x medio = mudanca no padrao;
// medio x longo = mudanca grande no padrao; a inversao de curto contra medio, mantida por duas semanas, = mudanca de tendencia.
export const WEEKLY_CHRONIC_SIZE = 7;
export const WEEKLY_LONG_STEPS = [14, 21, 28] as const;
export function weeklyLongSize(weeks: number): number | null {
  return [...WEEKLY_LONG_STEPS].reverse().find((size) => weeks >= size) ?? null;
}

/** Inversao das medias curta e media: os dois ultimos pontos do mesmo lado, o anterior do outro, com diferenca que vale (10%). */
export function weeklyReversal(values: number[]): 'up' | 'down' | null {
  if (values.length < WEEKLY_CHRONIC_SIZE + 2) return null;
  const gap = (end: number) => {
    const avg = (size: number) => mean(values.slice(end - size, end));
    return { diff: avg(WEEKLY_ACUTE_SIZE) - avg(WEEKLY_CHRONIC_SIZE), reference: Math.abs(avg(WEEKLY_CHRONIC_SIZE)) };
  };
  const [now, previous, before] = [gap(values.length), gap(values.length - 1), gap(values.length - 2)];
  if (now.reference === 0 || Math.abs(now.diff) < now.reference * CHANGE_FRACTION) return null;
  const side = Math.sign(now.diff);
  if (Math.sign(previous.diff) !== side || Math.sign(before.diff) === side || before.diff === 0) return null;
  return side > 0 ? 'up' : 'down';
}
export const MIN_BEFORE_FOR_LONG_TREND_WEEKLY = 4;
export const CHANGE_FRACTION = 0.1;
export const GOOD_FRACTION = 0.75;
export const POOR_FRACTION = 0.375;

export type Level = 'good' | 'middle' | 'poor';
export type Verdict = 'improved' | 'worsened' | 'stable' | 'above' | 'below';
export type Bucket = 'good' | 'steady' | 'attention' | 'tracked' | 'insufficient';
// 26/11/2026 (ordem de Elton): a aluna quer saber se esta bem em CADA indicador, como esta ficando e o que isso representa. Tom = a leitura em linguagem de aluna (bom / intermediario ou estavel / merece atencao / apenas acompanhado).
export type Tone = 'good' | 'steady' | 'attention' | 'neutral';
const TONE_OF_BUCKET: Record<Bucket, Tone> = { good: 'good', steady: 'steady', attention: 'attention', tracked: 'neutral', insufficient: 'neutral' };

export interface TrendReading { verdict: Verdict; delta: number }

// Os blocos do desenho de Elton (14/11/2026): "O que é?", "Como interpretar?", "Quais são os seus números?", "Como você está?" e "Limitações desse dado". Tudo por regra, sem IA.
export interface GuideRow { label: string; value: string; note?: string }
export interface IndicatorGuide { whatIs: string; howToRead: string; numbers: GuideRow[]; numbersNote?: string; howYouAre: string[]; limitations: string[] }
export interface IndicatorResult {
  variableId: string;
  name: string;
  status: 'ok' | 'insufficient';
  bucket: Bucket;
  level: Level | null;
  mean: number | null;
  n: number;
  short: TrendReading | null;
  long: TrendReading | null;
  /** Nível da média móvel curta e da longa (só indicadores com lado melhor); alimenta a leitura da área. */
  shortLevel: Level | null;
  longLevel: Level | null;
  texts: { whatItMeasures: string; habitual: string; trend: string | null; meaning: string | null };
  guide: IndicatorGuide;
  /** Leitura em linguagem de aluna deste indicador (ver Tone) e a frase de situacao ("esta bom e estavel"). Opcionais para nao quebrar quem monta resultados a mao. */
  tone?: Tone;
  headline?: string;
  /** Valor mostrado na linha do card da area quando a media assinada confunde (regularidade: variacao media em minutos/pontos). */
  valueText?: string;
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const round1 = (value: number) => Math.round(value * 10) / 10;

export function formatValue(value: number, variableId: string, unit?: string): string {
  const side = value > 0 ? 'mais cedo' : 'mais tarde';
  if (variableId === 'wearable.bedtimeDeviationMin' || variableId === 'wearable.wakeDeviationMin') {
    const total = Math.round(Math.abs(value));
    if (total === 0) return 'no horário habitual';
    return `${total >= 60 ? `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')} min` : `${total} min`} ${side}`;
  }
  if (variableId === 'workout.bedtimeShiftScore' || variableId === 'workout.wakeTimeShiftScore') {
    const points = Math.round(Math.abs(value) * 10) / 10;
    return points === 0 ? 'no horário habitual' : `${String(points).replace('.', ',')} ${points < 2 ? 'ponto' : 'pontos'} ${side}`;
  }
  if (variableId === 'activity.avgPaceSecondsKm') {
    const total = Math.round(value);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}/km`;
  }
  if (variableId === 'training.volumeRatioCompletedPrescribed') return `${Math.round(value * 100)}%`;
  if (unit === 'min') {
    const total = Math.round(value);
    return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')} min`;
  }
  if (unit === 'bpm') return `${Math.round(value)} bpm`;
  if (unit === 'spm') return `${Math.round(value)} spm`;
  if (unit === 'horas') return `${String(round1(value)).replace('.', ',').replace(',0', '')} h`;
  if (unit === 'pontos') return `${Math.round(value)} pontos`;
  const text = String(round1(value)).replace('.', ',');
  if (unit === '%') return `${text.replace(',0', '')}%`;
  if (unit === 'km') return `${text.replace(',0', '')} km`;
  return text.replace(',0', '');
}

// Escala centrada (Elton, 08/12): 4 e 5 = melhora, 3 = estável, 1 e 2 = piora; a média segue o arredondamento (meio ponto).
export const CENTERED_MARGIN = 0.5;
export function levelOf(value: number, scale: { min: number; max: number } | undefined, goodWhen: 'high' | 'low' | null, centered = false): Level | null {
  if (!goodWhen || !scale || scale.max <= scale.min) return null;
  if (centered) {
    const diff = (value - (scale.min + scale.max) / 2) * (goodWhen === 'high' ? 1 : -1);
    return diff >= CENTERED_MARGIN ? 'good' : diff <= -CENTERED_MARGIN ? 'poor' : 'middle';
  }
  const position = (value - scale.min) / (scale.max - scale.min);
  const goodSide = goodWhen === 'high' ? position : 1 - position;
  return goodSide >= GOOD_FRACTION ? 'good' : goodSide <= POOR_FRACTION ? 'poor' : 'middle';
}

export function verdictOf(delta: number, reference: number, scale: { min: number; max: number } | undefined, trendGoodWhen: 'up' | 'down' | null, relative = false): Verdict {
  const threshold = !relative && scale && scale.max > scale.min ? (scale.max - scale.min) * CHANGE_FRACTION : Math.abs(reference) * CHANGE_FRACTION;
  if (!(Math.abs(delta) >= threshold) || threshold === 0) return 'stable';
  if (!trendGoodWhen) return delta > 0 ? 'above' : 'below';
  return (delta > 0) === (trendGoodWhen === 'up') ? 'improved' : 'worsened';
}

const VERDICT_PHRASE: Record<Verdict, string> = {
  improved: 'melhora', worsened: 'piora', stable: 'estabilidade', above: 'valores acima do habitual', below: 'valores abaixo do habitual',
};

/** "Estavel" so' diz que nao mudou: se e' bom ou nao depende da faixa em que esta' (16/12/2026, pedido de Elton). */
export function stableSentence(level: Level | null): string {
  if (level === 'good') return 'Estável aqui é bom sinal porque o seu número está numa faixa boa.';
  if (level === 'poor') return 'Estável não quer dizer bom: o seu número está parado numa faixa que pede atenção.';
  if (level === 'middle') return 'Estável não quer dizer bom nem ruim: o seu número está numa faixa intermediária.';
  return 'Estável quer dizer apenas que não mudou; por si só, não é bom nem ruim.';
}

export function trendSentence(short: TrendReading | null, long: TrendReading | null, phrases?: { above: string; below: string }): string | null {
  if (!short && !long) return null;
  const word = (verdict: Verdict) => (phrases && verdict === 'above' ? phrases.above : phrases && verdict === 'below' ? phrases.below : VERDICT_PHRASE[verdict]);
  if (short && long) {
    if (short.verdict === long.verdict) return short.verdict === 'stable' ? 'A tendência é estável, tanto no curto quanto no longo prazo.' : `A tendência mostra ${word(short.verdict)}, tanto no curto quanto no longo prazo.`;
    return `A tendência mostra ${word(short.verdict)} no curto prazo e ${word(long.verdict)} no longo prazo.`;
  }
  return short ? `A tendência de curto prazo mostra ${word(short.verdict)} (ainda não há registros suficientes para o longo prazo).` : `A tendência de longo prazo mostra ${word((long as TrendReading).verdict)} (ainda não há registros suficientes para o curto prazo).`;
}

// Esforço percebido e afins: o texto depende da POSIÇÃO da média na escala (alta/intermediária/baixa), sem chamar de bom ou ruim.
export const POSITION_HIGH = 0.65;
export const POSITION_LOW = 0.4;
export function positionBand(value: number, scale: { min: number; max: number } | undefined): 'high' | 'middle' | 'low' | null {
  if (!scale || scale.max <= scale.min) return null;
  const position = (value - scale.min) / (scale.max - scale.min);
  return position >= POSITION_HIGH ? 'high' : position <= POSITION_LOW ? 'low' : 'middle';
}

// Última semana observável contra o padrão (volume): só descreve; nunca qualifica.
export function lastWeekSentence(last: number, baseline: number, format: (value: number) => string): string {
  const threshold = Math.abs(baseline) * CHANGE_FRACTION;
  const diff = last - baseline;
  const where = Math.abs(diff) < threshold || threshold === 0 ? 'em linha com o seu padrão' : diff > 0 ? 'acima do seu padrão' : 'abaixo do seu padrão';
  return `A última semana observável teve ${format(last)}, ${where} de ${format(baseline)} por semana.`;
}

export function bucketOf(level: Level | null, short: TrendReading | null, directional: boolean): Bucket {
  if (!directional) return 'tracked';
  const verdict = short?.verdict ?? null;
  if (level === 'poor') return 'attention';
  if (level === 'good') return verdict === 'worsened' ? 'steady' : 'good';
  // nível intermediário (ou sem escala): decide a tendência de curto prazo
  if (verdict === 'improved') return 'good';
  if (verdict === 'worsened') return 'attention';
  return 'steady';
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const fmtNum = (value: number) => String(round1(value)).replace('.', ',').replace(',0', '');
// Dia local do Brasil (os instantes de atividade vêm em UTC).
const dateBr = (date: Date) => {
  const local = new Date(date.getTime() - 3 * 3600 * 1000);
  return `${String(local.getUTCDate()).padStart(2, '0')}/${String(local.getUTCMonth() + 1).padStart(2, '0')}/${local.getUTCFullYear()}`;
};
const LEVEL_WORD: Record<Level, string> = { good: 'bom', middle: 'intermediário', poor: 'de atenção' };
const SELF_REPORTED_PREFIXES = ['workout.', 'checkin.', 'cycle.'];

export function windowsExplanation(mode: WindowMode): string {
  if (mode === 'dias') return `Curto prazo são ${RECORD_RULES.short.size} registros dos últimos ${RECORD_RULES.short.days} dias; médio prazo, ${RECORD_RULES.medium.size} registros em até ${RECORD_RULES.medium.days} dias; longo prazo, ${RECORD_RULES.long.size} registros em até ${RECORD_RULES.long.days} dias. Sem registros novos suficientes, mostramos o último prazo válido, com as datas.`;
  const word = mode === 'semanas' ? 'semanas' : 'respostas do check-in';
  return `Curto prazo são as últimas ${WEEKLY_ACUTE_SIZE} ${word}, médio prazo as últimas ${WEEKLY_CHRONIC_SIZE} e longo prazo as últimas ${WEEKLY_LONG_STEPS.join(', ')} ${word}, conforme o seu histórico cresce.`;
}

function howToReadText(entry: IndicatorReading, scale: { min: number; max: number } | undefined, weekly: boolean): string {
  const unitWord = weekly ? 'semanas' : 'registros';
  const direction = `Depois olhamos para onde você está indo: comparamos a média dos ${unitWord} mais recentes com a de mais longo prazo.`;
  if (entry.centered && entry.levelGoodWhen && scale) {
    const mid = (scale.min + scale.max) / 2;
    const better = entry.levelGoodWhen === 'high' ? 'acima' : 'abaixo';
    const worse = entry.levelGoodWhen === 'high' ? 'abaixo' : 'acima';
    return `Neste indicador, ${fmtNum(mid)} é o seu normal: ${better} disso é um bom sinal e ${worse} disso pede atenção. ${direction}`;
  }
  if (entry.levelGoodWhen && scale && scale.max > scale.min) {
    const range = scale.max - scale.min;
    const high = entry.levelGoodWhen === 'high';
    const goodFrom = high ? scale.min + GOOD_FRACTION * range : scale.max - GOOD_FRACTION * range;
    const poorLimit = high ? scale.min + POOR_FRACTION * range : scale.max - POOR_FRACTION * range;
    const side = high ? `quanto mais perto de ${fmtNum(scale.max)}, melhor` : `quanto mais perto de ${fmtNum(scale.min)}, melhor`;
    const bands = high
      ? `a partir de ${fmtNum(goodFrom)} é um bom nível e até ${fmtNum(poorLimit)} pede atenção`
      : `até ${fmtNum(goodFrom)} é um bom nível e a partir de ${fmtNum(poorLimit)} pede atenção`;
    return `Neste indicador, ${side}. Olhamos a sua média na escala: ${bands}; entre os dois é um nível intermediário. ${direction} Uma mudança só conta quando passa de ${fmtNum(range * CHANGE_FRACTION)} na escala; abaixo disso, consideramos estabilidade.`;
  }
  return `Neste indicador o que importa é a direção. ${direction} Uma mudança só conta quando passa de 10% do seu próprio valor; abaixo disso, consideramos estabilidade.`;
}

function limitationsText(entry: IndicatorReading, n: number, extra: { weekly: boolean; insufficient: boolean; provenanceNote: string | null }): string[] {
  const out: string[] = [
    'Este não é o único dado que olhamos: aqui analisamos tendências, sempre junto com os demais dados.',
  ];
  if (extra.insufficient) out.push(`Ainda não há registros suficientes (${n} de ${MIN_OBSERVATIONS} necessários) para esta leitura: ela ganha força conforme você registra.`);
  else if (n < 20) out.push(`Ainda são poucos registros (${n}): a leitura vai ficando mais firme com o tempo.`);
  if (extra.weekly) out.push('A semana em curso fica fora até terminar.');
  if (SELF_REPORTED_PREFIXES.some((prefix) => entry.variableId.startsWith(prefix))) out.push('Este dado é informado por você, então reflete a sua percepção no momento do registro.');
  if (entry.wearable) {
    out.push('É uma estimativa do relógio, não uma medida clínica, e muda de uma marca para outra: usamos só a fonte principal do seu relógio.');
    out.push('Cada dado é uma parte de um todo e pode ajudar mais ou atrapalhar mais conforme o número: mostramos o seu padrão de longo prazo e para onde a tendência aponta, lidos junto com os demais dados.');
  }
  if (entry.levelGoodWhen === null && !entry.wearable) out.push('O que este número quer dizer depende da intenção dos seus treinos e do momento da preparação.');
  if (entry.variableId === 'activity.avgPaceSecondsKm') {
    out.push('O ritmo médio depende do tipo de treino do dia (leve, longo ou intenso). Ritmo estimado pelo GPS não entra nesta média, e treinos com ritmo impossível ficam de fora.');
    if (extra.provenanceNote) out.push(extra.provenanceNote);
  }
  if (entry.variableId === 'training.volumeRatioCompletedPrescribed') out.push('O realizado inclui os treinos extras; semana sem volume prescrito não entra, nem a primeira semana do programa (incompleta).');
  if (entry.variableId === 'activity.avgPaceSecondsKm' || entry.variableId.startsWith('training.volume')) out.push('Só corrida entra nos quilômetros.');
  return out;
}

// Limitações: o texto escrito por Elton (quando existe) no lugar do padrão; sobram só os avisos que dependem dos números da aluna (poucos registros, ritmo estimado).
function limitationsFor(entry: IndicatorReading, n: number, extra: { weekly: boolean; insufficient: boolean; provenanceNote: string | null }): string[] {
  const override = GUIDE_TEXT_OVERRIDES[entry.variableId];
  if (!override) return limitationsText(entry, n, extra);
  const out = [...override.limitations];
  if (extra.insufficient) out.push(`Ainda não há registros suficientes (${n} de ${MIN_OBSERVATIONS} necessários) para esta leitura: ela ganha força conforme você registra.`);
  else if (n < 20) out.push(`Ainda são poucos registros (${n}): a leitura vai ficando mais firme com o tempo.`);
  if (extra.provenanceNote) out.push(extra.provenanceNote);
  return out;
}

// Frase de SITUACAO do indicador (26/11/2026): comeca em minuscula para servir depois de "Em resumo:" e de "Nome (media):".
const unitOf = (definition: Pick<VariableDefinition, 'scale'>): string | undefined => (definition.scale && 'unit' in definition.scale ? (definition.scale as { unit?: string }).unit : undefined);
export function headlineOf(entry: Pick<IndicatorReading, 'phrases'>, tone: Tone, trendVerdict: Verdict | undefined, regular: boolean | null, level: Level | null = null): string {
  const move = trendVerdict === 'improved' ? 'melhorando' : trendVerdict === 'worsened' ? 'em tendência de piora' : trendVerdict === 'stable' ? 'estável' : null;
  const dir = trendVerdict === 'above' ? (entry.phrases?.above ?? 'valores mais altos') : trendVerdict === 'below' ? (entry.phrases?.below ?? 'valores mais baixos') : null;
  if (regular !== null) return regular ? 'você está regular, e isso é bom.' : 'você tem variado bastante, e isso merece atenção.';
  // com nível conhecido, a frase diz uma coisa só (nada de "intermediário ou estável, melhorando")
  if (level) {
    const trend = trendVerdict === 'improved' ? 'melhorando' : trendVerdict === 'worsened' ? 'piorando' : trendVerdict === 'stable' ? 'estável' : null;
    if (level === 'poor') return `merece atenção${trend === 'melhorando' ? ', mas está melhorando' : trend ? ` e está ${trend}` : ''}.`;
    const base = level === 'good' ? 'está bom' : 'está no meio da escala';
    return `${base}${!trend ? '' : trend === 'piorando' ? ', mas piorando' : ` e ${trend}`}.`;
  }
  if (tone === 'good') return `está bom${move ? ` e ${move}` : dir ? ` (com tendência de ${dir})` : ''}.`;
  if (tone === 'attention') return `merece atenção${trendVerdict === 'worsened' ? ': está em tendência de piora' : dir ? `: tendência de ${dir}` : ''}.`;
  if (tone === 'steady') return `está num nível intermediário ou estável${move && move !== 'estável' ? `, ${move}` : ''}.`;
  return dir ? `tendência de ${dir}.` : 'sem mudança relevante.';
}

// "Como você está?" no molde de Elton (15/11/2026): média, padrão de longo prazo, padrão de curto prazo, tendência de mudança e a última sessão contra as duas tendências. Só descreve; nunca qualifica.
function relativeTo(value: number, base: number): 'dentro' | 'acima' | 'abaixo' {
  const threshold = Math.abs(base) * CHANGE_FRACTION;
  return Math.abs(value - base) < threshold || threshold === 0 ? 'dentro' : value > base ? 'acima' : 'abaixo';
}
export function standardHowYouAre(input: { meanText: string; weekly: boolean; notices?: { short: string | null; medium: string | null; long: string | null }; long?: number | null; chronic: number | null; acute: number | null; last: number; fmt: (v: number) => string; short: TrendReading | null; phrases?: { above: string; below: string }; interpretation?: string | null }): string {
  const { meanText, weekly, chronic, acute, last, fmt, short, phrases, interpretation } = input;
  const parts = [`${weekly ? 'Sua média semanal' : 'Sua média'} é ${meanText}.`];
  const long = input.long ?? null;
  parts.push(input.notices?.long ?? (long != null ? `Seu padrão de longo prazo está em ${fmt(long)}.` : 'Ainda não há histórico suficiente para o seu padrão de longo prazo.'));
  parts.push(input.notices?.medium ?? (chronic != null ? `Seu padrão de médio prazo está em ${fmt(chronic)}.` : 'Ainda não há registros suficientes para o seu padrão de médio prazo.'));
  parts.push(input.notices?.short ?? (acute != null ? `Seu padrão de curto prazo está em ${fmt(acute)}.` : 'Ainda não há registros suficientes para o seu padrão de curto prazo.'));
  const window = weekly ? 'semanas' : 'sessões';
  if (short) {
    if (short.verdict === 'stable') parts.push(`Não estamos observando tendência de mudança nas últimas ${window}.`);
    else if (short.verdict === 'above' || short.verdict === 'below') parts.push(`Estamos observando tendência de ${(short.verdict === 'above' ? phrases?.above : phrases?.below) ?? (short.verdict === 'above' ? 'valores mais altos' : 'valores mais baixos')} nas últimas ${window}.`);
    else parts.push(`Estamos observando tendência de ${short.verdict === 'improved' ? 'melhora' : 'piora'} nas últimas ${window}.`);
  }
  if (chronic != null && acute != null) {
    const s = relativeTo(last, acute);
    const l = relativeTo(last, chronic);
    const what = weekly ? 'semana' : 'sessão';
    parts.push(s === l ? `Sua última ${what} registrada esteve ${s} das suas tendências de curto e de médio prazo.` : `Sua última ${what} registrada esteve ${s} da sua tendência de curto prazo, mas ${l} da de médio prazo.`);
  }
  if (interpretation) parts.push(interpretation);
  return parts.join(' ');
}
export function prescribedHowYouAre(input: { meanText: string; long?: number | null; chronic: number | null; acute: number | null; fmt: (v: number) => string; verdict: Verdict | undefined }): string {
  const { meanText, chronic, acute, fmt, verdict } = input;
  const trend = verdict === 'above' ? 'alta' : verdict === 'below' ? 'baixa' : 'estabilidade';
  const long = input.long ?? null;
  const clauses = [long != null ? `no longo prazo prescrevemos ${fmt(long)}` : null, chronic != null ? `no médio prazo ${fmt(chronic)}` : null, acute != null ? `no curto prazo ${fmt(acute)}` : null].filter((c): c is string => !!c);
  return `A média de volume semanal prescrito é ${meanText}${clauses.length ? `, ${clauses.join(', ')}` : ''} e a tendência está de ${trend}.`;
}

// 16/12/2026 (desenho de Elton): a mesma logica em tudo. Curto 3, medio 7; o longo e' 28 dias nos indicadores do dia a dia e 14, 21 ou 28 semanas nos semanais.
// 'respostas' = o check-in, respondido uma vez por semana. Os agentes de IA seguem com a conta propria (acute-chronic.ts), sem mudanca.
export type WindowMode = 'semanas' | 'respostas' | 'dias';
export function windowModeOf(entry: Pick<IndicatorReading, 'weekly'>, definition: Pick<VariableDefinition, 'expectedFrequency'>): WindowMode {
  return entry.weekly ? 'semanas' : definition.expectedFrequency === 'per_week' ? 'respostas' : 'dias';
}

function trendWindows(math: MathLayerService, recent: SeriesPoint[], mode: WindowMode, now: Date) {
  if (mode === 'dias') {
    // Registros dentro do prazo (regra de Elton, 16/12/2026). complete = a janela e' de agora; value tambem vem quando e' a ultima valida (anterior).
    const of = (rule: { size: number; days: number }) => {
      const found = recordWindow(recent, rule, now);
      return { complete: !!found?.current, value: found?.value ?? null, n: found ? rule.size : 0, size: rule.size, found };
    };
    const acute = of(RECORD_RULES.short);
    const chronic = of(RECORD_RULES.medium);
    const long = of(RECORD_RULES.long);
    return {
      acute, chronic, long: long.found, longSize: RECORD_RULES.long.size, longValue: long.value, longCount: long.n,
      difference: acute.complete && chronic.value != null ? (acute.value as number) - chronic.value : null,
    };
  }
  const of = (size: number) => {
    const result = math.movingAverage(recent, { kind: 'observation_count', size });
    const complete = !result.isPartialWindow && result.n > 0 && result.value != null;
    return { complete, value: result.value, n: result.n, size, found: null as RecordWindow | null };
  };
  const acute = of(WEEKLY_ACUTE_SIZE);
  const chronic = of(WEEKLY_CHRONIC_SIZE);
  const longSize = weeklyLongSize(recent.length);
  const longWindow = longSize ? of(longSize) : null;
  return {
    acute, chronic, long: null as RecordWindow | null, longSize,
    longValue: longWindow?.complete ? (longWindow.value as number) : null,
    longCount: longWindow?.n ?? 0,
    difference: acute.complete && chronic.complete ? (acute.value as number) - (chronic.value as number) : null,
  };
}

/** Texto do prazo sem registros novos (redacao de Elton, 16/12/2026). null = a janela e' de agora (ou o indicador e' semanal). */
export function windowNotice(label: 'curto' | 'médio' | 'longo', rule: { size: number; days: number }, found: RecordWindow | null, fmt: (v: number) => string): string | null {
  if (found?.current) return null;
  if (!found) return `Ainda não há ${label} prazo: são precisos ${rule.size} registros dentro de ${rule.days} dias.`;
  return `Último ${label} prazo: ${fmt(found.value)} (${rule.size} registros de ${dayMonth(found.start)} a ${dayMonth(found.end)}). Nos últimos ${rule.days} dias não houve registros suficientes. Quando houver ${rule.size}, dentro do prazo de ${rule.days} dias, ele é atualizado. Continuaremos a levar em conta os registros anteriores como base.`;
}
const dayMonth = (date: Date) => dateBr(date).slice(0, 5);

export function buildIndicatorResult(entry: IndicatorReading, definition: Pick<VariableDefinition, 'variableId' | 'scale' | 'expectedFrequency'>, series: SeriesPoint[], math: MathLayerService, now: Date = new Date(), provenanceNote: string | null = null): IndicatorResult {
  const whatItMeasures = `${entry.scaleText} ${entry.why}`;
  const override = GUIDE_TEXT_OVERRIDES[entry.variableId];
  // Série semanal: a semana em curso é incompleta e fica fora (regra de Elton, 05/11/2026).
  const cutoff = entry.weekly ? now.getTime() - 7 * 86_400_000 : Infinity;
  const recent = series.filter((p) => Number.isFinite(p.value) && p.timestamp.getTime() >= EVOLUTION_SINCE.getTime() && p.timestamp.getTime() <= cutoff).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  if (recent.length < MIN_OBSERVATIONS) {
    const lastPoint = recent[recent.length - 1];
    return { variableId: entry.variableId, name: entry.name, status: 'insufficient', bucket: 'insufficient', level: null, mean: null, n: recent.length, short: null, long: null, shortLevel: null, longLevel: null,
      texts: { whatItMeasures, habitual: 'Ainda não há registros suficientes para mostrar o seu padrão neste indicador.', trend: null, meaning: null }, tone: 'neutral', headline: '',
      guide: {
        whatIs: override ? override.whatIs.join('\n\n') : whatItMeasures,
        howToRead: override ? override.howToRead.join('\n\n') : howToReadText(entry, definition.scale, !!entry.weekly),
        ...(entry.weekly ? { numbersNote: 'A semana atual não entra na conta.' } : {}),
        numbers: [
          { label: 'Sua média', value: '—', note: `${recent.length} ${entry.weekly ? 'semanas completas' : 'registros'}` },
          { label: 'Tendência de longo prazo', value: '—', note: 'média móvel longa: ainda sem registros suficientes' },
          { label: 'Tendência de curto prazo', value: '—', note: 'média móvel curta: ainda sem registros suficientes' },
          { label: 'Seu último registro', value: lastPoint ? formatValue(lastPoint.value, entry.variableId, definition.scale && 'unit' in definition.scale ? (definition.scale as { unit?: string }).unit : undefined) : '—', note: lastPoint ? dateBr(lastPoint.timestamp) : undefined },
        ],
        howYouAre: [`Ainda não temos registros suficientes de ${entry.name} para dizer como você está (são necessários pelo menos ${MIN_OBSERVATIONS}). Continue registrando: assim que houver o bastante, esta leitura aparece aqui.`],
        limitations: limitationsFor(entry, recent.length, { weekly: !!entry.weekly, insufficient: true, provenanceNote }),
      } };
  }
  const overall = mean(recent.map((p) => p.value));
  const scale = definition.scale;
  const directional = entry.levelGoodWhen !== null;
  const level = levelOf(overall, scale, entry.levelGoodWhen, entry.centered);

  const mode = windowModeOf(entry, definition);
  const ac = trendWindows(math, recent, mode, now);
  let short: TrendReading | null = null;
  if (ac.acute.complete && ac.difference != null && ac.chronic.value != null) {
    short = { delta: ac.difference, verdict: verdictOf(ac.difference, ac.chronic.value, scale, entry.trendGoodWhen, entry.relativeChange) };
  }
  let long: TrendReading | null = null;
  const { longSize, longValue, longCount } = ac;
  // Semana em que a janela longa troca de tamanho: o numero muda sem o aluno ter mudado nada, entao nao se le mudanca.
  const windowChanged = mode !== 'dias' && longSize != null && recent.length === longSize;
  if (longValue != null && !windowChanged && ac.chronic.complete && ac.chronic.value != null) {
    long = { delta: ac.chronic.value - longValue, verdict: verdictOf(ac.chronic.value - longValue, longValue, scale, entry.trendGoodWhen, entry.relativeChange) };
  }

  const bucket = bucketOf(level, short, directional);
  const band = entry.positionMeaning ? positionBand(overall, scale) : null;
  // "O que isso indica": o texto do nível (ou da posição na escala) + o que a TENDÊNCIA representa + o rodapé neutro (só quando não há texto de nível). Tendência mais recente primeiro; sem ela, a de longo prazo.
  // a mudança mais recente, se houve; senão a de longo prazo; senão "estável" (se houve leitura)
  const trendVerdict = short && short.verdict !== 'stable' ? short.verdict : long && long.verdict !== 'stable' ? long.verdict : (short ?? long)?.verdict;
  // melhora/piora também têm direção de valor: o texto de tendência (valores subindo ou caindo) vale para indicadores com lado melhor.
  const raised = trendVerdict === 'above' || (trendVerdict === 'improved' && entry.trendGoodWhen === 'up') || (trendVerdict === 'worsened' && entry.trendGoodWhen === 'down');
  const trendKey = !trendVerdict ? null : trendVerdict === 'stable' ? 'stable' : raised ? 'above' : 'below';
  const regular = entry.regularity ? mean(recent.map((p) => Math.abs(p.value))) <= entry.regularity.regularWithin : null;
  let tone: Tone = TONE_OF_BUCKET[bucket];
  if (regular !== null) tone = regular ? 'good' : 'attention';
  else if (entry.trendJudge && (trendKey === 'above' || trendKey === 'below')) tone = entry.trendJudge[trendKey];
  else if (entry.trendJudge && trendKey === 'stable') tone = 'steady';
  const regularText = entry.regularity && regular !== null ? (regular ? entry.regularity.regularMeaning : entry.regularity.irregularMeaning) : null;
  const headline = level && entry.levelHeadline ? entry.levelHeadline[level] : headlineOf(entry, tone, trendVerdict, regular, level);
  const regularityValue = entry.regularity ? mean(recent.map((p) => Math.abs(p.value))) : null;
  const valueText = regularityValue == null ? undefined : (unitOf(definition) === 'min' ? `variação média de ${Math.round(regularityValue)} min` : `variação média de ${fmtNum(regularityValue)} ${regularityValue === 1 ? 'ponto' : 'pontos'}`);
  const levelText = level ? (entry.meaning[level] ?? null) : band && entry.positionMeaning ? entry.positionMeaning[band] : regularText;
  const meaningParts = [levelText, trendKey && entry.trendMeaning ? entry.trendMeaning[trendKey] : null].filter((part): part is string => !!part);
  const meaning = meaningParts.length > 0 ? meaningParts.join(' ') : null;
  const unit = scale && 'unit' in scale ? (scale as { unit?: string }).unit : undefined;
  const meanText = formatValue(overall, entry.variableId, unit);
  let habitual = entry.habitualTemplate ? entry.habitualTemplate(meanText, recent.length) : `O seu caso mostra uma média de ${meanText} (${recent.length} registros).`;
  if (entry.weekly) habitual += ` ${lastWeekSentence(recent[recent.length - 1].value, overall, (value) => formatValue(value, entry.variableId, unit))}`;
  const trendText = trendSentence(short, long, entry.phrases);
  const fmt = (value: number) => formatValue(value, entry.variableId, unit);
  const lastPoint = recent[recent.length - 1];
  const acuteOk = ac.acute.complete && ac.acute.value != null;
  const chronicOk = ac.chronic.complete && ac.chronic.value != null;
  const notices = mode !== 'dias' ? { short: null, medium: null, long: null } : {
    short: windowNotice('curto', RECORD_RULES.short, ac.acute.found, fmt),
    medium: windowNotice('médio', RECORD_RULES.medium, ac.chronic.found, fmt),
    long: windowNotice('longo', RECORD_RULES.long, ac.long, fmt),
  };
  const acuteSize = WEEKLY_ACUTE_SIZE;
  const chronicSize = WEEKLY_CHRONIC_SIZE;
  const unitWord = mode;
  const span = (size: number) => (mode === 'dias' ? `dos ${size} registros` : `das ${size} ${unitWord}`);
  const current = (label: string, size: number, found: RecordWindow | null) => (found ? `média móvel ${label}: ${size} registros de ${dayMonth(found.start)} a ${dayMonth(found.end)}` : `média móvel ${label}: média das ${size} ${unitWord} mais recentes`);
  const numbers: GuideRow[] = [
    { label: 'Sua média', value: meanText, note: `média aritmética de ${recent.length} ${entry.weekly ? 'semanas completas' : 'registros'}` },
    { label: 'Tendência de longo prazo', value: longValue != null ? fmt(longValue) : '—', note: notices.long ?? (longValue != null ? `${current('longa', longSize as number, ac.long)}${windowChanged ? ' (a partir desta semana o longo prazo usa esse tamanho)' : ''}` : `média móvel longa: aparece a partir de ${WEEKLY_LONG_STEPS[0]} ${unitWord} de histórico`) },
    { label: 'Tendência de médio prazo', value: ac.chronic.value != null && (mode === 'dias' || chronicOk) ? fmt(ac.chronic.value) : '—', note: notices.medium ?? (chronicOk ? current('média', chronicSize, ac.chronic.found) : `média móvel média: ainda sem histórico de ${chronicSize} ${unitWord}`) },
    { label: 'Tendência de curto prazo', value: ac.acute.value != null && (mode === 'dias' || acuteOk) ? fmt(ac.acute.value) : '—', note: notices.short ?? (acuteOk ? current('curta', acuteSize, ac.acute.found) : `média móvel curta: ainda sem histórico de ${acuteSize} ${unitWord}`) },
    { label: 'Seu último registro', value: fmt(lastPoint.value), note: entry.weekly ? `semana de ${dateBr(lastPoint.timestamp)}` : dateBr(lastPoint.timestamp) },
  ];

  // "Como você está?": análise detalhada deste indicador, em parágrafos (onde você está, para onde vai, o que isso quer dizer, último registro).
  const scaleText = scale && scale.max > scale.min ? ` (escala de ${fmtNum(scale.min)} a ${fmtNum(scale.max)})` : '';
  const where = level
    ? `${cap(entry.name)}: a sua média é ${meanText}${scaleText}, o que coloca esse indicador num nível ${LEVEL_WORD[level]}.`
    : band
      ? `${cap(entry.name)}: a sua média é ${meanText}${scaleText}, uma posição ${band === 'high' ? 'alta' : band === 'low' ? 'baixa' : 'intermediária'} na escala.`
      : `${cap(entry.name)}: a sua média é ${meanText}.`;
  const compareWord = (value: number, base: number) => {
    const threshold = Math.abs(base) * CHANGE_FRACTION;
    return Math.abs(value - base) < threshold || threshold === 0 ? 'praticamente igual' : value > base ? 'acima' : 'abaixo';
  };
  // 26/11/2026: concordancia ("praticamente igual À de longo prazo", "acima DA de longo prazo"); antes saia "praticamente igual da de".
  const withArticle = (word: string) => (word === 'praticamente igual' ? `${word} à` : `${word} da`);
  const going = acuteOk && ac.chronic.value != null && (mode === 'dias' || chronicOk)
    ? `Para onde você está indo: a média ${span(acuteSize)} mais recentes é ${fmt(ac.acute.value as number)}, contra ${fmt(ac.chronic.value)} na média ${span(chronicSize)}. O curto prazo está ${withArticle(compareWord(ac.acute.value as number, ac.chronic.value))} de médio prazo.${trendText ? ` ${trendText}` : ''}`
    : `Para onde você está indo: ${notices.short ?? 'ainda não há registros suficientes para comparar o curto e o médio prazo.'}${trendText ? ` ${trendText}` : ''}`;
  const lastVsMean = compareWord(lastPoint.value, overall);
  const weeklyNotes: string[] = [];
  if (windowChanged) weeklyNotes.push(`A partir desta semana o seu longo prazo passa a usar ${longSize} semanas. O número pode mudar por isso, e não porque o seu treino mudou.`);
  if (longValue != null && !windowChanged && ac.chronic.complete && ac.chronic.value != null) weeklyNotes.push(`Médio contra longo prazo: ${fmt(ac.chronic.value as number)} na média ${span(chronicSize)} e ${fmt(longValue)} na média ${span(longSize as number)}. ${long && long.verdict !== 'stable' ? 'Há uma mudança grande no seu padrão.' : 'O seu padrão segue parecido.'}`);
  const reversal = entry.weekly ? weeklyReversal(recent.map((p) => p.value)) : null;
  if (reversal) weeklyNotes.push(`A média das últimas ${WEEKLY_ACUTE_SIZE} semanas cruzou a das últimas ${WEEKLY_CHRONIC_SIZE} para ${reversal === 'up' ? 'cima' : 'baixo'} e se manteve: é um sinal de mudança de tendência.`);
  if (short?.verdict === 'stable') weeklyNotes.push(stableSentence(level));
  for (const notice of [notices.medium, notices.long]) if (notice) weeklyNotes.push(notice);
  const lastLine = `O seu último registro foi ${fmt(lastPoint.value)} (${dateBr(lastPoint.timestamp)}), ${lastVsMean === 'praticamente igual' ? 'em linha com a sua média' : `${lastVsMean} da sua média`}.`;
  const howYouAreDefault = [`Em resumo: ${headline}`, where, going, ...weeklyNotes, ...(meaning ? [meaning] : []), lastLine, 'Esse é um dos dados que cruzamos com os demais para ajustar os seus treinos.'];
  const howYouAre = !override ? howYouAreDefault
    : override.howYouAre === 'prescribed'
      ? [prescribedHowYouAre({ meanText, long: longValue, chronic: chronicOk ? (ac.chronic.value as number) : null, acute: acuteOk ? (ac.acute.value as number) : null, fmt, verdict: trendVerdict })]
      : [standardHowYouAre({ meanText, weekly: !!entry.weekly, notices, long: notices.long ? null : longValue, chronic: chronicOk ? (ac.chronic.value as number) : null, acute: acuteOk ? (ac.acute.value as number) : null, last: lastPoint.value, fmt, short, phrases: entry.phrases, interpretation: override.interpretation && trendKey ? override.interpretation[trendKey] : null })];

  return {
    variableId: entry.variableId, name: entry.name, status: 'ok', bucket, level, mean: overall, n: recent.length, short, long,
    tone, headline, ...(valueText ? { valueText } : {}),
    shortLevel: acuteOk ? levelOf(ac.acute.value as number, scale, entry.levelGoodWhen, entry.centered) : null,
    longLevel: chronicOk ? levelOf(ac.chronic.value as number, scale, entry.levelGoodWhen, entry.centered) : null,
    texts: { whatItMeasures, habitual, trend: trendText, meaning },
    guide: {
      whatIs: override ? override.whatIs.join('\n\n') : whatItMeasures,
      howToRead: `${override ? override.howToRead.join('\n\n') : howToReadText(entry, scale, !!entry.weekly)}\n\n${windowsExplanation(mode)}`,
      numbers, ...(entry.weekly ? { numbersNote: 'A semana atual não entra na conta.' } : {}), howYouAre,
      limitations: limitationsFor(entry, recent.length, { weekly: !!entry.weekly, insufficient: false, provenanceNote }),
    },
  };
}

export interface AreaGuide { whatIs: string[]; howToRead: string; numbers: GuideRow[]; numbersNote?: string; howYouAre: string[]; limitations: string[] }

export interface AreaSummary {
  id: AreaId;
  title: string;
  counts: { good: number; steady: number; attention: number; tracked: number; insufficient: number; evaluated: number };
  text: string;
  meaning: string | null;
  indicators: IndicatorResult[];
  guide: AreaGuide;
}

const joinNames = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`);

// "Como você está?" da ÁREA (08/12/2026, ordem de Elton): direto, no molde dele: "Como 3 dos 6 indicadores apresentaram aumento, eles sinalizam ...". Pode não dar certeza ("sinalizam"), mas diz
// algo ao aluno. Sem listar indicador por indicador, sem repetir números (têm bloco próprio), sem explicar a conta e sem ficar dizendo se é bom ou ruim. Textos são rascunho a revisar por Elton.
// A conta SEMPRE fecha com o total da área: o maior grupo vira a frase principal e o resto é dito em seguida (inclusive o que ainda não tem registros).
type Direction = 'up' | 'down' | 'stable' | 'moved';
type Words = 'size' | 'burden' | 'quality';
const MOVED: Record<Words, Record<Direction, [string, string]>> = {
  size: { up: ['apresentou aumento', 'apresentaram aumento'], down: ['apresentou redução', 'apresentaram redução'], stable: ['ficou estável', 'ficaram estáveis'], moved: ['mudou de valor', 'mudaram de valor'] },
  burden: { up: ['apontou mais exigência', 'apontaram mais exigência'], down: ['apontou menos exigência', 'apontaram menos exigência'], stable: ['ficou estável', 'ficaram estáveis'], moved: ['mudou de valor', 'mudaram de valor'] },
  quality: { up: ['apresentou melhora', 'apresentaram melhora'], down: ['apresentou piora', 'apresentaram piora'], stable: ['ficou estável', 'ficaram estáveis'], moved: ['mudou sem indicar melhora ou piora', 'mudaram sem indicar melhora ou piora'] },
};
function countSentence(directions: Direction[], total: number, words: Words, meaning: Record<'up' | 'down' | 'stable' | 'mixed', string>): string {
  const k = (d: Direction) => directions.filter((x) => x === d).length;
  const dominant = k('stable') >= Math.max(k('up'), k('down')) && k('stable') > 0 ? 'stable' : k('up') > k('down') ? 'up' : k('down') > k('up') ? 'down' : 'mixed';
  const part = (d: Direction) => `${k(d)} ${MOVED[words][d][k(d) === 1 ? 0 : 1]}`;
  const without = total - directions.length;
  const withoutText = without > 0 ? [`${without} ainda ${without === 1 ? 'não tem' : 'não têm'} registros suficientes`] : [];
  const order: Direction[] = ['up', 'down', 'stable', 'moved'];
  if (dominant === 'mixed') {
    const parts = [...order.filter((d) => k(d) > 0).map(part), ...withoutText];
    return `Os ${total} indicadores se dividem (${joinNames(parts)}), o que sinaliza ${meaning.mixed}.`;
  }
  const n = k(dominant);
  const verb = MOVED[words][dominant][n === 1 ? 0 : 1];
  if (total === 1) return `Como o único indicador desta área ${verb}, ele sinaliza ${meaning[dominant]}.`;
  const subject = n === total ? `os ${total} indicadores` : `${n} dos ${total} indicadores`;
  const rest = [...order.filter((d) => d !== dominant && k(d) > 0).map(part), ...withoutText];
  const others = total - n;
  const onlyMissing = without === others;
  const tail = rest.length === 0 ? ''
    : onlyMissing ? (others === 1 ? ' O outro ainda não tem registros suficientes.' : ` Os outros ${others} ainda não têm registros suficientes.`)
      : others === 1 ? ` Do outro, ${rest[0]}.` : ` Dos outros ${others}, ${joinNames(rest)}.`;
  return `Como ${subject} ${verb}, ${n === 1 ? 'isso sinaliza' : 'eles sinalizam'} ${meaning[dominant]}.${tail}`;
}

// O valor subiu ou caiu? Melhora/piora também têm direção de valor.
function valueRose(indicator: IndicatorResult): boolean {
  const verdict = (indicator.short as TrendReading).verdict;
  const good = READING_CATALOG.find((entry) => entry.variableId === indicator.variableId)?.trendGoodWhen;
  return verdict === 'above' || (verdict === 'improved' && good === 'up') || (verdict === 'worsened' && good === 'down');
}

// Sono (08/12/2026, ordem de Elton): uma frase só é pouco para tantos indicadores. Cada um diz como está e o que tem a ver com recuperação, saúde e desempenho (nunca diagnóstico), separando o que a
// pessoa relata (só nos dias de treino) do que o relógio mede (normalmente todas as noites); o veredito vem do conjunto. Textos são rascunho a revisar por Elton (tema saúde).
const SLEEP_RELATION: Record<string, string> = {
  'workout.preSleepQuality': 'Sono de boa qualidade está associado a melhor recuperação, menos lesões e melhor desempenho.',
  'workout.sleepInterruption': 'Acordar várias vezes quebra o descanso e está associado a recuperação pior e mais cansaço no treino seguinte.',
  'workout.sleepDifficulty': 'Demorar para pegar no sono costuma acompanhar estresse ou treino muito tarde e encurta o tempo de recuperação.',
  'workout.sleepDurationHoursEstimate': 'Dormir pouco com frequência está associado a mais risco de adoecer e de se lesionar e a queda de desempenho.',
  'workout.bedtimeShiftScore': 'Dormir em horários regulares ajuda o corpo a descansar melhor.',
  'workout.wakeTimeShiftScore': 'Acordar em horários regulares ajuda a manter o sono e a disposição.',
  'wearable.bedtimeDeviationMin': 'Variações grandes no horário de dormir costumam piorar a qualidade do sono e a disposição.',
  'wearable.wakeDeviationMin': 'Variações grandes no horário de acordar costumam desorganizar o sono e a disposição.',
  'wearable.sleepScore': 'É a nota do próprio relógio para a noite: notas mais altas costumam acompanhar melhor recuperação.',
  'wearable.sleepDurationMin': 'Dormir pouco com frequência está associado a mais risco de adoecer e de se lesionar e a queda de desempenho.',
  'wearable.sleepDeepMin': 'O sono profundo é a fase ligada à recuperação do corpo e dos músculos e às defesas do organismo.',
  'wearable.sleepRemMin': 'O sono REM está ligado à recuperação mental, à memória e ao aprendizado dos movimentos.',
  'wearable.sleepLightMin': 'O sono leve ocupa a maior parte da noite e deve ser lido junto com o profundo e o REM.',
  'wearable.hrvLastNightAvg': 'Variabilidade dentro ou acima do seu normal costuma acompanhar boa recuperação; queda por vários dias pode aparecer com cansaço acumulado, estresse ou começo de doença.',
  'wearable.restingHeartRateBpm': 'Frequência de repouso subindo por vários dias pode acompanhar cansaço acumulado, estresse, desidratação ou começo de doença.',
};
const SLEEP_GROUPS: Array<{ title: string; match: (id: string) => boolean }> = [
  { title: 'O que você relata (só nos dias em que treina):', match: (id) => id.startsWith('workout.') },
  { title: 'O que o relógio mede no sono (normalmente todas as noites):', match: (id) => id.startsWith('wearable.') && id !== 'wearable.hrvLastNightAvg' && id !== 'wearable.restingHeartRateBpm' },
  { title: 'Sinais de recuperação medidos pelo relógio:', match: (id) => id === 'wearable.hrvLastNightAvg' || id === 'wearable.restingHeartRateBpm' },
];
function sleepLine(indicator: IndicatorResult): string {
  const row = (label: string) => indicator.guide.numbers.find((item) => item.label === label)?.value;
  const average = indicator.valueText ?? row('Sua média');
  const recent = row('Tendência de curto prazo');
  const numbers = average ? ` (${average}${!indicator.valueText && recent && recent !== '—' ? `; recente ${recent}` : ''})` : '';
  // duração: além da tendência, como a média fica diante da referência de 7 a 9 horas para adultos
  const hours = indicator.mean == null ? null : indicator.variableId === 'wearable.sleepDurationMin' ? indicator.mean / 60 : indicator.variableId === 'workout.sleepDurationHoursEstimate' ? indicator.mean : null;
  const band = hours == null ? '' : hours < 7 ? 'abaixo das 7 a 9 horas indicadas para adultos; ' : hours <= 9 ? 'dentro das 7 a 9 horas indicadas para adultos; ' : 'acima das 9 horas; ';
  return `${cap(indicator.name)}${numbers}: ${band}${indicator.headline ?? ''} ${SLEEP_RELATION[indicator.variableId] ?? ''}`.trim();
}
function sleepHowYouAre(indicators: IndicatorResult[], ok: IndicatorResult[], opening: string, comparison: string | null): string[] {
  const tone = (t: Tone) => ok.filter((indicator) => indicator.tone === t).length;
  const good = tone('good'), middle = tone('steady'), attention = tone('attention');
  const judged = good + middle + attention;
  const verdict = judged === 0 ? null
    : attention / judged >= 0.4 ? 'o conjunto aponta que o seu sono está limitando a recuperação'
      : good / judged >= 0.6 ? 'o conjunto aponta um sono que favorece a recuperação'
        : 'o conjunto aponta um sono razoável, com espaço para melhorar a recuperação';
  const lines = [opening];
  if (verdict) lines.push(`Dos indicadores que têm um lado melhor, ${good} ${good === 1 ? 'está bom' : 'estão bons'}, ${middle} no meio e ${attention} ${attention === 1 ? 'pede' : 'pedem'} atenção: ${verdict}. Nenhum deles diz isso sozinho.`);
  if (comparison) lines.push(comparison);
  for (const group of SLEEP_GROUPS) {
    const members = ok.filter((indicator) => group.match(indicator.variableId));
    if (members.length > 0) lines.push(group.title, ...members.map(sleepLine));
  }
  const missing = indicators.filter((indicator) => indicator.status !== 'ok').map((indicator) => indicator.name);
  if (missing.length > 0) lines.push(`Ainda sem registros suficientes: ${joinNames(missing)}.`);
  return lines;
}

// Relato x relógio: duração do sono nas MESMAS noites (Elton: até 15 minutos de diferença é próximo; acima disso, dizemos que percebemos).
export const SLEEP_CLOSE_MINUTES = 15;
export const SLEEP_MIN_MATCHED_NIGHTS = 5;
export function sleepComparisonSentence(pairs: Array<{ reportedMin: number; watchMin: number }>): string | null {
  if (pairs.length < SLEEP_MIN_MATCHED_NIGHTS) return null;
  const average = (pick: (pair: { reportedMin: number; watchMin: number }) => number) => mean(pairs.map(pick));
  const reported = average((pair) => pair.reportedMin), watch = average((pair) => pair.watchMin);
  const diff = Math.round(reported - watch);
  const text = (minutes: number) => formatValue(minutes, 'sleep', 'min');
  const base = `nas ${pairs.length} noites em que temos os dois, você relata em média ${text(reported)} de sono e o relógio mede ${text(watch)}`;
  return Math.abs(diff) <= SLEEP_CLOSE_MINUTES
    ? `Relato e relógio: ${base}. Os dois estão próximos.`
    : `Relato e relógio: percebemos que eles estão diferentes. ${cap(base)}, ou seja, o seu relato fica ${Math.abs(diff)} minutos ${diff > 0 ? 'acima' : 'abaixo'} do relógio. Levamos os dois em conta.`;
}

export function areaHowYouAre(id: AreaId, indicators: IndicatorResult[], comparison: string | null = null): string[] {
  const ok = indicators.filter((indicator) => indicator.status === 'ok');
  if (ok.length === 0) return ['Ainda não há registros suficientes para dizer como você está aqui. Conforme você registra, esta leitura aparece.'];
  const tooEarly = ['Ainda é cedo para dizer para onde os seus indicadores estão indo.'];
  const of = (variableId: string) => ok.find((indicator) => indicator.variableId === variableId);
  const names = (bucket: Bucket) => ok.filter((indicator) => indicator.bucket === bucket).map((indicator) => indicator.name);
  const attention = names('attention');
  const favor = names('good');
  const signals = [
    ...(favor.length > 0 ? [`A seu favor: ${joinNames(favor.slice(0, 4))}.`] : []),
    ...(attention.length > 0 ? [`Vale cuidar de: ${joinNames(attention.slice(0, 3))}.`] : []),
  ];
  const withTrend = ok.filter((indicator) => indicator.short);

  if (id === 'training') {
    if (withTrend.length === 0) return tooEarly;
    const directions = withTrend.map((indicator): Direction => {
      if ((indicator.short as TrendReading).verdict === 'stable') return 'stable';
      // ritmo é em segundos por km: valor menor = ritmo maior
      const rose = valueRose(indicator);
      return (indicator.variableId === 'activity.avgPaceSecondsKm' ? !rose : rose) ? 'up' : 'down';
    });
    const ratio = of('training.volumeRatioCompletedPrescribed')?.mean;
    const complete = ratio == null || ratio >= 0.85;
    const lighterProgram = of('training.volumePrescribedKm')?.short?.verdict === 'below';
    return [countSentence(directions, indicators.length, 'size', {
      up: complete ? 'mais suporte à carga e boa adesão aos treinos' : 'mais suporte à carga, embora parte do volume do programa venha ficando por fazer',
      down: lighterProgram ? 'um momento de treino mais leve, acompanhando o programa' : 'que a sua capacidade de treinar está diminuindo neste momento',
      stable: complete ? 'um volume que vem se mantendo, acompanhando o programa (manter não é bom nem ruim por si: depende do volume em que você se mantém e do seu objetivo)' : 'um volume que vem se mantendo, mas com parte do volume do programa ficando por fazer',
      mixed: 'um momento de ajuste nos treinos',
    })];
  }
  if (id === 'load') {
    if (withTrend.length === 0) return tooEarly;
    const directions = withTrend.map((indicator): Direction => {
      if ((indicator.short as TrendReading).verdict === 'stable') return 'stable';
      // em experiência e estado mental, valor maior é bom: subir não é mais exigência
      const good = READING_CATALOG.find((entry) => entry.variableId === indicator.variableId)?.trendGoodWhen;
      return (good === 'up' ? !valueRose(indicator) : valueRose(indicator)) ? 'up' : 'down';
    });
    return [countSentence(directions, indicators.length, 'burden', {
      up: 'que o corpo está sendo mais exigido, o que pode gerar mais fadiga e pede atenção à recuperação',
      down: 'menos exigência sobre o corpo neste momento',
      stable: withTrend.some((indicator) => indicator.level === 'poor') ? 'um esforço que não mudou, mas com algum ponto numa faixa que pede atenção' : 'um esforço que não mudou',
      mixed: 'uma carga em ajuste',
    }), ...signals];
  }
  if (id === 'adherence') {
    const adherence = of('training.adherencePercent');
    if (adherence?.mean != null) {
      const main = adherence.mean >= 80 ? 'Você vem cumprindo o programa com regularidade.' : adherence.mean >= 60 ? 'Você vem cumprindo boa parte do programa, com algumas falhas.' : 'Muitos treinos do programa vêm ficando por fazer, e isso segura a evolução.';
      const verdict = adherence.short?.verdict;
      return [main, ...(verdict === 'improved' ? ['Nas últimas semanas a regularidade melhorou.'] : verdict === 'worsened' ? ['Nas últimas semanas a regularidade caiu.'] : [])];
    }
  }
  if (withTrend.length === 0) return tooEarly;
  const directions = withTrend.map((indicator): Direction => {
    const verdict = (indicator.short as TrendReading).verdict;
    return verdict === 'improved' ? 'up' : verdict === 'worsened' ? 'down' : verdict === 'stable' ? 'stable' : 'moved';
  });
  const heavy = attention.length / ok.length >= 0.4;
  const meaning: Record<'up' | 'down' | 'stable' | 'mixed', string> = id === 'sleep'
    ? { up: 'melhor recuperação entre os treinos', down: 'menos recuperação entre os treinos', stable: heavy ? 'um sono que ainda limita a recuperação entre os treinos' : 'um sono que vem sustentando a recuperação', mixed: 'uma recuperação irregular' }
    : { up: 'mais disposição e capacidade de absorver os treinos', down: 'que a sua capacidade de treinar está reduzindo', stable: heavy ? 'uma rotina que está pesando na disposição para treinar' : 'uma disposição que vem dando suporte aos treinos', mixed: 'uma disposição que oscila' };
  const opening = countSentence(directions, indicators.length, 'quality', meaning);
  if (id === 'sleep') return sleepHowYouAre(indicators, ok, opening, comparison);
  return [opening, ...signals];
}

// "Como voce esta'?" com profundidade (16/12/2026, pedido de Elton): um paragrafo por indicador, com os numeros, a direcao e a faixa.
function areaDetailLines(indicators: IndicatorResult[]): string[] {
  return indicators.filter((indicator) => indicator.status === 'ok').map((indicator) => {
    const value = (label: string) => indicator.guide.numbers.find((row) => row.label === label)?.value;
    const medium = value('Tendência de médio prazo');
    const parts = [`curto prazo ${value('Tendência de curto prazo') ?? '—'}`, ...(medium ? [`médio prazo ${medium}`] : []), `longo prazo ${value('Tendência de longo prazo') ?? '—'}`];
    const verdict = indicator.short?.verdict;
    const direction = verdict ? (verdict === 'stable' ? `Sem mudança recente. ${stableSentence(indicator.level)}` : `No curto prazo há ${VERDICT_PHRASE[verdict]}.`) : 'Ainda sem registros suficientes para falar em mudança recente.';
    return `${cap(indicator.name)}: média de todo o histórico ${value('Sua média') ?? '—'}; ${parts.join(', ')}. ${direction}`;
  });
}

// Card da ÁREA (14/11/2026, desenho de Elton): "O que é?", "Como interpretar?", "Quais são os seus números?", "Como você está?" e "Limitações".
function buildAreaGuide(id: AreaId, allIndicators: IndicatorResult[], comparison: string | null = null): AreaGuide {
  const info = AREA_INFO[id];
  // indicadores marcados como fora do card da área (ex.: volume extra) não entram nos números nem na contagem
  const indicators = allIndicators.filter((indicator) => !READING_CATALOG.find((entry) => entry.variableId === indicator.variableId)?.hiddenFromAreaGuide);
  const catalog = (variableId: string) => READING_CATALOG.find((entry) => entry.variableId === variableId);
  const whatIs = [info.whatIs, ...indicators.map((indicator) => catalog(indicator.variableId)?.scaleText).filter((line): line is string => !!line)];

  const numbers: GuideRow[] = indicators.map((indicator) => {
    const byLabel = (label: string) => indicator.guide.numbers.find((row) => row.label === label)?.value ?? '—';
    if (indicator.status !== 'ok') return { label: cap(indicator.name), value: 'poucos registros', note: 'ainda não há registros suficientes' };
    const medium = byLabel('Tendência de médio prazo');
    const unit = READING_CATALOG.find((entry) => entry.variableId === indicator.variableId)?.weekly ? 'sem.' : /registros/.test(indicator.guide.numbers.find((row) => row.label === 'Tendência de curto prazo')?.note ?? '') ? 'reg.' : 'resp.';
    const hasMedium = indicator.guide.numbers.some((row) => row.label === 'Tendência de médio prazo');
    return { label: cap(indicator.name), value: `média ${byLabel('Sua média')}`, note: `curto prazo${hasMedium ? ` (3 ${unit})` : ''} ${byLabel('Tendência de curto prazo')}${hasMedium ? ` · médio (7 ${unit}) ${medium}` : ''} · longo prazo ${byLabel('Tendência de longo prazo')} · último ${byLabel('Seu último registro')}` };
  });

  const missing = indicators.filter((indicator) => indicator.status !== 'ok').map((indicator) => indicator.name);
  const howYouAre = [...areaHowYouAre(id, indicators, comparison), ...areaDetailLines(indicators)];

  const limitations = [
    'Estes não são os únicos dados que olhamos: aqui analisamos tendências, sempre junto com os demais dados.',
    ...(missing.length > 0 ? [`Alguns indicadores ainda não têm registros suficientes: ${joinNames(missing)}.`] : []),
    ...(indicators.some((indicator) => READING_CATALOG.find((entry) => entry.variableId === indicator.variableId)?.wearable) ? ['Os dados do relógio são estimativas do aparelho, não medidas clínicas, e muda de uma marca para outra.'] : []),
    ...(indicators.some((indicator) => SELF_REPORTED_PREFIXES.some((prefix) => indicator.variableId.startsWith(prefix))) ? ['Boa parte dos dados desta área é informada por você, então reflete a sua percepção no momento do registro.'] : []),
  ];
  if (id === 'training') return buildCustomAreaGuide(TRAINING_AREA_TEXTS, howYouAre, numbers, missing);
  if (id === 'load') return buildCustomAreaGuide(LOAD_AREA_TEXTS, howYouAre, numbers, missing);
  // Bem-estar e rotina: textos de Elton/rascunho.
  if (id === 'wellbeing') {
    return { whatIs: [WELLBEING_AREA_TEXTS.whatIs], howToRead: WELLBEING_AREA_TEXTS.howToRead, numbers, howYouAre, limitations: [WELLBEING_AREA_TEXTS.limitation, ...(missing.length > 0 ? [`Alguns indicadores ainda não têm registros suficientes: ${joinNames(missing)}.`] : [])] };
  }
  if (id === 'sleep') {
    const withSource = indicators.map((indicator, index) => {
      const source = indicator.variableId.startsWith('wearable.') ? 'relógio' : 'seu relato';
      const row = numbers[index];
      return { source, row: row.label.includes('(') && /relato|relógio/.test(row.label) ? row : { ...row, label: `${row.label} (${source})` } };
    });
    const ordered = [...withSource.filter((item) => item.source === 'seu relato'), ...withSource.filter((item) => item.source === 'relógio')].map((item) => item.row);
    return { whatIs, howToRead: info.howToRead, numbers: ordered, numbersNote: 'Seu relato: o que você responde, só nos dias em que treina. Relógio: o que o aparelho mede, normalmente todas as noites.', howYouAre, limitations: [...limitations, 'No relato, a duração do sono é escolhida em faixas de uma hora; a comparação com o relógio é aproximada.'] };
  }
  return { whatIs, howToRead: info.howToRead, numbers, howYouAre, limitations };
}

function buildCustomAreaGuide(texts: { whatIs: string; howToRead: string; numbersNote: string; limitation: string }, howYouAre: string[], numbers: GuideRow[], missing: string[]): AreaGuide {
  return {
    whatIs: [texts.whatIs],
    howToRead: texts.howToRead,
    numbers,
    numbersNote: texts.numbersNote,
    howYouAre,
    limitations: [texts.limitation, ...(missing.length > 0 ? [`Alguns indicadores ainda não têm registros suficientes: ${joinNames(missing)}.`] : [])],
  };
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function buildAreaSummary(id: AreaId, indicators: IndicatorResult[], comparison: string | null = null): AreaSummary {
  const area = AREA_READING.find((a) => a.id === id) as (typeof AREA_READING)[number];
  const counts = { good: 0, steady: 0, attention: 0, tracked: 0, insufficient: 0, evaluated: 0 };
  for (const indicator of indicators) {
    counts[indicator.bucket] += 1;
    if (indicator.bucket === 'good' || indicator.bucket === 'steady' || indicator.bucket === 'attention') counts.evaluated += 1;
  }
  if (counts.evaluated === 0) {
    const earlyText = `Nesse quesito (${area.title.toLowerCase()}), ainda não há registros suficientes para avaliar o seu padrão.`;
    return { id, title: area.title, counts, text: earlyText, meaning: null, indicators, guide: buildAreaGuide(id, indicators, comparison) };
  }
  const parts: string[] = [];
  if (counts.good > 0) parts.push(`${counts.good} ${plural(counts.good, 'apresenta', 'apresentam')} melhora ou padrão bom`);
  if (counts.steady > 0) parts.push(`${counts.steady} ${plural(counts.steady, 'está', 'estão')} em nível intermediário ou estável`);
  if (counts.attention > 0) parts.push(`${counts.attention} ${plural(counts.attention, 'apresenta', 'apresentam')} piora ou padrão que merece atenção`);
  const missing = counts.insufficient > 0 ? ` ${counts.insufficient} ${plural(counts.insufficient, 'indicador ainda não tem', 'indicadores ainda não têm')} registros suficientes.` : '';
  const text = `Nesse quesito (${area.title.toLowerCase()}), dos ${counts.evaluated} ${plural(counts.evaluated, 'indicador avaliado', 'indicadores avaliados')}, ${parts.join('; ')}.${missing}`;
  const meaning = counts.good / counts.evaluated >= 0.6 ? area.meaning.favorable : counts.attention / counts.evaluated >= 0.4 ? area.meaning.attention : area.meaning.mixed;
  return { id, title: area.title, counts, text, meaning, indicators, guide: buildAreaGuide(id, indicators, comparison) };
}

export const EVOLUTION_SUMMARY_META = { version: EVOLUTION_READING_VERSION, status: EVOLUTION_READING_STATUS, since: EVOLUTION_SINCE.toISOString().slice(0, 10) } as const;
export { READING_CATALOG };
