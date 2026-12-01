import { MathLayerService, type SeriesPoint } from './math-layer.service';
import { buildAcuteChronic } from './acute-chronic';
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
export const WEEKLY_CHRONIC_SIZE = 8;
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

export function levelOf(value: number, scale: { min: number; max: number } | undefined, goodWhen: 'high' | 'low' | null): Level | null {
  if (!goodWhen || !scale || scale.max <= scale.min) return null;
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

function howToReadText(entry: IndicatorReading, scale: { min: number; max: number } | undefined, weekly: boolean): string {
  const unitWord = weekly ? 'semanas' : 'registros';
  const direction = `Depois olhamos para onde você está indo: comparamos a média dos ${unitWord} mais recentes com a de mais longo prazo.`;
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
  return `Este indicador não é "bom" nem "ruim" por si só: o que importa é a direção. ${direction} Uma mudança só conta quando passa de 10% do seu próprio valor; abaixo disso, consideramos estabilidade.`;
}

function limitationsText(entry: IndicatorReading, n: number, extra: { weekly: boolean; insufficient: boolean; provenanceNote: string | null }): string[] {
  const out: string[] = [
    'Este não é o único dado que olhamos: aqui analisamos tendências, sempre junto com os demais dados.',
    'Só entram registros desde 01/08/2026.',
  ];
  if (extra.insufficient) out.push(`Ainda não há registros suficientes (${n} de ${MIN_OBSERVATIONS} necessários) para esta leitura: ela ganha força conforme você registra.`);
  else if (n < 20) out.push(`Ainda são poucos registros (${n}): a leitura vai ficando mais firme com o tempo.`);
  if (extra.weekly) out.push('A semana em curso fica fora até terminar.');
  if (SELF_REPORTED_PREFIXES.some((prefix) => entry.variableId.startsWith(prefix))) out.push('Este dado é informado por você, então reflete a sua percepção no momento do registro.');
  if (entry.wearable) {
    out.push('É uma estimativa do relógio, não uma medida clínica, e muda de uma marca para outra: usamos só a fonte principal do seu relógio.');
    out.push('Cada dado é uma parte de um todo e pode ajudar mais ou atrapalhar mais conforme o número: mostramos o seu padrão de longo prazo e para onde a tendência aponta, lidos junto com os demais dados.');
  }
  if (entry.levelGoodWhen === null && !entry.wearable) out.push('Este indicador não é bom nem ruim por si só: depende da intenção dos seus treinos e do momento da preparação.');
  if (entry.variableId === 'activity.avgPaceSecondsKm') {
    out.push('O ritmo médio depende do tipo de treino do dia (leve, longo ou intenso). Ritmo estimado pelo GPS não entra nesta média, e treinos com ritmo impossível ficam de fora.');
    if (extra.provenanceNote) out.push(extra.provenanceNote);
  }
  if (entry.variableId === 'training.volumeRatioCompletedPrescribed') out.push('O realizado inclui os treinos extras; semana sem volume prescrito não entra.');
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
export function headlineOf(entry: Pick<IndicatorReading, 'phrases'>, tone: Tone, trendVerdict: Verdict | undefined, regular: boolean | null): string {
  const move = trendVerdict === 'improved' ? 'melhorando' : trendVerdict === 'worsened' ? 'em tendência de piora' : trendVerdict === 'stable' ? 'estável' : null;
  const dir = trendVerdict === 'above' ? (entry.phrases?.above ?? 'valores mais altos') : trendVerdict === 'below' ? (entry.phrases?.below ?? 'valores mais baixos') : null;
  if (regular !== null) return regular ? 'você está regular, e isso é bom.' : 'você tem variado bastante, e isso merece atenção.';
  if (tone === 'good') return `está bom${move ? ` e ${move}` : dir ? ` (com tendência de ${dir})` : ''}.`;
  if (tone === 'attention') return `merece atenção${trendVerdict === 'worsened' ? ': está em tendência de piora' : dir ? `: tendência de ${dir}` : ''}.`;
  if (tone === 'steady') return `está num nível intermediário ou estável${move && move !== 'estável' ? `, ${move}` : ''}.`;
  return dir ? `é apenas acompanhado (sem bom ou ruim por si só): tendência de ${dir}.` : 'é apenas acompanhado (sem bom ou ruim por si só): sem mudança relevante.';
}

// "Como você está?" no molde de Elton (15/11/2026): média, padrão de longo prazo, padrão de curto prazo, tendência de mudança e a última sessão contra as duas tendências. Só descreve; nunca qualifica.
function relativeTo(value: number, base: number): 'dentro' | 'acima' | 'abaixo' {
  const threshold = Math.abs(base) * CHANGE_FRACTION;
  return Math.abs(value - base) < threshold || threshold === 0 ? 'dentro' : value > base ? 'acima' : 'abaixo';
}
export function standardHowYouAre(input: { meanText: string; weekly: boolean; chronic: number | null; acute: number | null; last: number; fmt: (v: number) => string; short: TrendReading | null; phrases?: { above: string; below: string }; interpretation?: string | null }): string {
  const { meanText, weekly, chronic, acute, last, fmt, short, phrases, interpretation } = input;
  const parts = [`${weekly ? 'Sua média semanal' : 'Sua média'} é ${meanText}.`];
  parts.push(chronic != null ? `Seu padrão de longo prazo está em ${fmt(chronic)}.` : 'Ainda não há registros suficientes para o seu padrão de longo prazo.');
  parts.push(acute != null ? `Seu padrão de curto prazo está em ${fmt(acute)}.` : 'Ainda não há registros suficientes para o seu padrão de curto prazo.');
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
    parts.push(s === l ? `Sua última ${what} registrada esteve ${s} das suas tendências de curto e de longo prazo.` : `Sua última ${what} registrada esteve ${s} da sua tendência de curto prazo, mas ${l} da de longo prazo.`);
  }
  if (interpretation) parts.push(interpretation);
  return parts.join(' ');
}
export function prescribedHowYouAre(input: { meanText: string; chronic: number | null; acute: number | null; fmt: (v: number) => string; verdict: Verdict | undefined }): string {
  const { meanText, chronic, acute, fmt, verdict } = input;
  const trend = verdict === 'above' ? 'alta' : verdict === 'below' ? 'baixa' : 'estabilidade';
  const clauses = [chronic != null ? `no longo prazo prescrevemos ${fmt(chronic)}` : null, acute != null ? `no curto prazo ${fmt(acute)}` : null].filter((c): c is string => !!c);
  return `A média de volume semanal prescrito é ${meanText}${clauses.length ? `, ${clauses.join(', ')}` : ''} e a tendência está de ${trend}.`;
}

function weeklyWindows(math: MathLayerService, recent: SeriesPoint[]) {
  const acute = math.movingAverage(recent, { kind: 'observation_count', size: WEEKLY_ACUTE_SIZE });
  const chronic = math.movingAverage(recent, { kind: 'observation_count', size: WEEKLY_CHRONIC_SIZE });
  const acuteOk = !acute.isPartialWindow && acute.n > 0 && acute.value != null;
  const chronicOk = !chronic.isPartialWindow && chronic.n > 0 && chronic.value != null;
  return {
    acute: { complete: acuteOk, value: acute.value },
    chronic: { complete: chronicOk, value: chronic.value, windowStart: chronic.windowStart ? chronic.windowStart.toISOString() : null },
    difference: acuteOk && chronicOk ? (acute.value as number) - (chronic.value as number) : null,
  };
}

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
          { label: 'Sua média', value: '—', note: `${recent.length} ${entry.weekly ? 'semanas completas' : 'registros'} desde 01/08/2026` },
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
  const level = levelOf(overall, scale, entry.levelGoodWhen);

  const ac = entry.weekly ? weeklyWindows(math, recent) : buildAcuteChronic(math, recent, definition, null);
  let short: TrendReading | null = null;
  if (ac.acute.complete && ac.chronic.complete && ac.difference != null && ac.chronic.value != null) {
    short = { delta: ac.difference, verdict: verdictOf(ac.difference, ac.chronic.value, scale, entry.trendGoodWhen, entry.relativeChange) };
  }
  let long: TrendReading | null = null;
  if (ac.chronic.complete && ac.chronic.value != null && ac.chronic.windowStart) {
    const start = new Date(ac.chronic.windowStart).getTime();
    const before = recent.filter((p) => p.timestamp.getTime() < start).map((p) => p.value);
    if (before.length >= (entry.weekly ? MIN_BEFORE_FOR_LONG_TREND_WEEKLY : MIN_BEFORE_FOR_LONG_TREND)) {
      const baseline = mean(before);
      long = { delta: ac.chronic.value - baseline, verdict: verdictOf(ac.chronic.value - baseline, baseline, scale, entry.trendGoodWhen, entry.relativeChange) };
    }
  }

  const bucket = bucketOf(level, short, directional);
  const band = entry.positionMeaning ? positionBand(overall, scale) : null;
  // "O que isso indica": o texto do nível (ou da posição na escala) + o que a TENDÊNCIA representa + o rodapé neutro (só quando não há texto de nível). Tendência mais recente primeiro; sem ela, a de longo prazo.
  // a mudança mais recente, se houve; senão a de longo prazo; senão "estável" (se houve leitura)
  const trendVerdict = short && short.verdict !== 'stable' ? short.verdict : long && long.verdict !== 'stable' ? long.verdict : (short ?? long)?.verdict;
  const trendKey = trendVerdict === 'above' ? 'above' : trendVerdict === 'below' ? 'below' : trendVerdict === 'stable' ? 'stable' : null;
  const regular = entry.regularity ? mean(recent.map((p) => Math.abs(p.value))) <= entry.regularity.regularWithin : null;
  let tone: Tone = TONE_OF_BUCKET[bucket];
  if (regular !== null) tone = regular ? 'good' : 'attention';
  else if (entry.trendJudge && (trendKey === 'above' || trendKey === 'below')) tone = entry.trendJudge[trendKey];
  else if (entry.trendJudge && trendKey === 'stable') tone = 'steady';
  const regularText = entry.regularity && regular !== null ? (regular ? entry.regularity.regularMeaning : entry.regularity.irregularMeaning) : null;
  const headline = headlineOf(entry, tone, trendVerdict, regular);
  const regularityValue = entry.regularity ? mean(recent.map((p) => Math.abs(p.value))) : null;
  const valueText = regularityValue == null ? undefined : (unitOf(definition) === 'min' ? `variação média de ${Math.round(regularityValue)} min` : `variação média de ${fmtNum(regularityValue)} ${regularityValue === 1 ? 'ponto' : 'pontos'}`);
  const levelText = level ? (entry.meaning[level] ?? null) : band && entry.positionMeaning ? entry.positionMeaning[band] : regularText;
  const meaningParts = [levelText, trendKey && entry.trendMeaning ? entry.trendMeaning[trendKey] : null].filter((part): part is string => !!part);
  const meaning = meaningParts.length > 0 ? meaningParts.join(' ') : null;
  const unit = scale && 'unit' in scale ? (scale as { unit?: string }).unit : undefined;
  const meanText = formatValue(overall, entry.variableId, unit);
  let habitual = entry.habitualTemplate ? entry.habitualTemplate(meanText, recent.length) : `O seu caso mostra uma média de ${meanText} (${recent.length} registros desde 01/08/2026).`;
  if (entry.weekly) habitual += ` ${lastWeekSentence(recent[recent.length - 1].value, overall, (value) => formatValue(value, entry.variableId, unit))}`;
  const trendText = trendSentence(short, long, entry.phrases);
  const fmt = (value: number) => formatValue(value, entry.variableId, unit);
  const lastPoint = recent[recent.length - 1];
  const acuteOk = ac.acute.complete && ac.acute.value != null;
  const chronicOk = ac.chronic.complete && ac.chronic.value != null;
  const acuteSize = entry.weekly ? WEEKLY_ACUTE_SIZE : 7;
  const chronicSize = entry.weekly ? WEEKLY_CHRONIC_SIZE : 28;
  const unitWord = entry.weekly ? 'semanas' : 'registros';
  const numbers: GuideRow[] = [
    { label: 'Sua média', value: meanText, note: `média aritmética de ${recent.length} ${entry.weekly ? 'semanas completas' : 'registros'} desde 01/08/2026` },
    { label: 'Tendência de longo prazo', value: chronicOk ? fmt(ac.chronic.value as number) : '—', note: `média móvel longa: média dos ${chronicSize} ${unitWord} mais recentes${chronicOk ? '' : ' (ainda sem registros suficientes)'}` },
    { label: 'Tendência de curto prazo', value: acuteOk ? fmt(ac.acute.value as number) : '—', note: `média móvel curta: média dos ${acuteSize} ${unitWord} mais recentes${acuteOk ? '' : ' (ainda sem registros suficientes)'}` },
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
  const going = acuteOk && chronicOk
    ? `Para onde você está indo: a média dos ${acuteSize} ${unitWord} mais recentes é ${fmt(ac.acute.value as number)}, contra ${fmt(ac.chronic.value as number)} na média dos ${chronicSize} mais recentes. A recente está ${withArticle(compareWord(ac.acute.value as number, ac.chronic.value as number))} de longo prazo.${trendText ? ` ${trendText}` : ''}`
    : `Para onde você está indo: ainda não há registros suficientes para comparar o curto e o longo prazo.${trendText ? ` ${trendText}` : ''}`;
  const lastVsMean = compareWord(lastPoint.value, overall);
  const lastLine = `O seu último registro foi ${fmt(lastPoint.value)} (${dateBr(lastPoint.timestamp)}), ${lastVsMean === 'praticamente igual' ? 'em linha com a sua média' : `${lastVsMean} da sua média`}.`;
  const howYouAreDefault = [`Em resumo: ${headline}`, where, going, ...(meaning ? [meaning] : []), lastLine, 'Esse é um dos dados que cruzamos com os demais para ajustar os seus treinos.'];
  const howYouAre = !override ? howYouAreDefault
    : override.howYouAre === 'prescribed'
      ? [prescribedHowYouAre({ meanText, chronic: chronicOk ? (ac.chronic.value as number) : null, acute: acuteOk ? (ac.acute.value as number) : null, fmt, verdict: trendVerdict })]
      : [standardHowYouAre({ meanText, weekly: !!entry.weekly, chronic: chronicOk ? (ac.chronic.value as number) : null, acute: acuteOk ? (ac.acute.value as number) : null, last: lastPoint.value, fmt, short, phrases: entry.phrases, interpretation: override.interpretation && trendKey ? override.interpretation[trendKey] : null })];

  return {
    variableId: entry.variableId, name: entry.name, status: 'ok', bucket, level, mean: overall, n: recent.length, short, long,
    tone, headline, ...(valueText ? { valueText } : {}),
    shortLevel: acuteOk ? levelOf(ac.acute.value as number, scale, entry.levelGoodWhen) : null,
    longLevel: chronicOk ? levelOf(ac.chronic.value as number, scale, entry.levelGoodWhen) : null,
    texts: { whatItMeasures, habitual, trend: trendText, meaning },
    guide: {
      whatIs: override ? override.whatIs.join('\n\n') : whatItMeasures,
      howToRead: override ? override.howToRead.join('\n\n') : howToReadText(entry, scale, !!entry.weekly),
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

// Uma linha por indicador (26/11/2026, ordem de Elton): nome (media): situacao em uma frase + o que isso representa para a aluna. Agrupado por tom, comecando pelo que merece atencao.
function indicatorLine(indicator: IndicatorResult): string {
  const meaning = indicator.texts.meaning;
  return `${cap(indicator.name)} (${indicator.valueText ?? indicator.guide.numbers[0].value}): ${indicator.headline ?? ''}${meaning ? ` ${meaning}` : ''}`.replace(/\s+/g, ' ').trim();
}
const TONE_GROUP_LABEL: Record<Tone, string> = {
  attention: 'Merecem atenção:',
  steady: 'Em nível intermediário ou estável:',
  good: 'Estão bons:',
  neutral: 'Apenas acompanhados (não são bons nem ruins por si só):',
};
export function groupedIndicatorLines(indicators: IndicatorResult[]): string[] {
  const lines: string[] = [];
  for (const tone of ['attention', 'steady', 'good', 'neutral'] as Tone[]) {
    const group = indicators.filter((indicator) => (indicator.tone ?? TONE_OF_BUCKET[indicator.bucket]) === tone);
    if (group.length === 0) continue;
    lines.push(TONE_GROUP_LABEL[tone], ...group.map(indicatorLine));
  }
  return lines;
}

// "Como você está?" da ÁREA em 4 partes (01/12/2026, formato proposto a Elton): (1) SITUAÇÃO em uma frase; (2) COMO ISSO INTERFERE no treino e na recuperação; (3) os indicadores em listas, agrupadas por tema quando a área
// tem muitos (sono: horários e percepção / medido pelo relógio / recuperação); (4) os números numa frase só. Só descreve o que já foi calculado; os textos de (2) são RASCUNHO a revisar por Elton e pelo jurídico (tema saúde).
const AREA_INTERFERES: Record<AreaId, string> = {
  training: 'O volume, o ritmo e a regularidade dos seus treinos mostram se a carga está sendo construída do jeito planejado; é a base para decidir quanto aumentar, manter ou aliviar nas próximas semanas.',
  load: 'A carga de treino que o seu corpo recebeu, comparada com o que ele costuma suportar, ajuda a ver se a semana foi leve, adequada ou pesada demais; isso orienta o quanto exigir de você no programa seguinte.',
  adherence: 'Quando você cumpre o que foi prescrito, o treino consegue construir a adaptação planejada; quando falta, o programa seguinte precisa ser ajustado, e isso muda a carga das próximas semanas.',
  sleep: 'Dormir pouco ou mal costuma reduzir a capacidade de absorver o treino e de se recuperar entre as sessões; por isso cruzamos o seu sono com a carga e com o esforço percebido antes de decidir quanto exigir.',
  wellbeing: 'Estresse, motivação e cansaço mudam como o corpo responde ao treino; quando pioram, pesamos a carga com mais cuidado, e quando melhoram ficamos mais confortáveis para exigir.',
};
const AREA_SUBGROUPS: Partial<Record<AreaId, Array<{ title: string; ids: string[] }>>> = {
  sleep: [
    { title: 'Seus horários e a sua percepção do sono:', ids: ['workout.preSleepQuality', 'workout.sleepInterruption', 'workout.sleepDifficulty', 'workout.sleepDurationHoursEstimate', 'workout.bedtimeShiftScore', 'workout.wakeTimeShiftScore', 'wearable.bedtimeDeviationMin', 'wearable.wakeDeviationMin'] },
    { title: 'Sono medido pelo relógio:', ids: ['wearable.sleepScore', 'wearable.sleepDurationMin', 'wearable.sleepLightMin', 'wearable.sleepDeepMin', 'wearable.sleepRemMin'] },
    { title: 'Recuperação (variabilidade da frequência cardíaca e frequência cardíaca de repouso):', ids: ['wearable.hrvLastNightAvg', 'wearable.restingHeartRateBpm'] },
  ],
};
function situationLine(counts: AreaSummary['counts'], text: string): string {
  if (counts.evaluated === 0) return `Situação: ${text}`;
  const verdict = counts.attention > 0 && counts.attention >= counts.good ? 'esta área precisa de atenção' : counts.good > 0 && counts.attention === 0 ? 'esta área está boa' : 'esta área está em nível intermediário, com pontos a observar';
  return `Situação: ${verdict}. ${text}`;
}
function areaIndicatorLists(id: AreaId, ok: IndicatorResult[]): string[] {
  const groups = AREA_SUBGROUPS[id];
  if (!groups) return groupedIndicatorLines(ok);
  const lines: string[] = [];
  const used = new Set<string>();
  for (const group of groups) {
    const members = ok.filter((indicator) => group.ids.includes(indicator.variableId));
    members.forEach((indicator) => used.add(indicator.variableId));
    if (members.length === 0) continue;
    lines.push(group.title, ...groupedIndicatorLines(members));
  }
  const rest = ok.filter((indicator) => !used.has(indicator.variableId));
  if (rest.length > 0) lines.push('Outros indicadores:', ...groupedIndicatorLines(rest));
  return lines;
}
function numbersSentence(ok: IndicatorResult[]): string | null {
  const parts = ok.map((indicator) => {
    const row = (label: string) => indicator.guide.numbers.find((item) => item.label === label)?.value;
    const mean = row('Sua média');
    const short = row('Tendência de curto prazo');
    return mean ? `${indicator.name} ${mean}${short && short !== '—' ? ` (recente ${short})` : ''}` : null;
  }).filter((part): part is string => !!part);
  return parts.length > 0 ? `Seus números em resumo (média e, entre parênteses, a média recente): ${parts.join('; ')}.` : null;
}

// Card da ÁREA (14/11/2026, desenho de Elton): "O que é?", "Como interpretar?", "Quais são os seus números?", "Como você está?" (análise detalhada e CRUZADA dos indicadores) e "Limitações".
function buildAreaGuide(id: AreaId, allIndicators: IndicatorResult[], text: string, meaning: string | null, counts: AreaSummary['counts']): AreaGuide {
  const info = AREA_INFO[id];
  // indicadores marcados como fora do card da área (ex.: volume extra) não entram nos números nem na contagem
  const indicators = allIndicators.filter((indicator) => !READING_CATALOG.find((entry) => entry.variableId === indicator.variableId)?.hiddenFromAreaGuide);
  const catalog = (variableId: string) => READING_CATALOG.find((entry) => entry.variableId === variableId);
  const whatIs = [info.whatIs, ...indicators.map((indicator) => catalog(indicator.variableId)?.scaleText).filter((line): line is string => !!line)];

  const numbers: GuideRow[] = indicators.map((indicator) => {
    const byLabel = (label: string) => indicator.guide.numbers.find((row) => row.label === label)?.value ?? '—';
    if (indicator.status !== 'ok') return { label: cap(indicator.name), value: 'poucos registros', note: 'ainda não há registros suficientes' };
    return { label: cap(indicator.name), value: `média ${byLabel('Sua média')}`, note: `curto prazo ${byLabel('Tendência de curto prazo')} · longo prazo ${byLabel('Tendência de longo prazo')} · último ${byLabel('Seu último registro')}` };
  });

  const ok = indicators.filter((indicator) => indicator.status === 'ok');
  const good = ok.filter((indicator) => indicator.bucket === 'good').map((indicator) => indicator.name);
  const attention = ok.filter((indicator) => indicator.bucket === 'attention').map((indicator) => indicator.name);
  const steady = ok.filter((indicator) => indicator.bucket === 'steady').map((indicator) => indicator.name);
  const tracked = ok.filter((indicator) => indicator.bucket === 'tracked');
  const missing = indicators.filter((indicator) => indicator.status !== 'ok').map((indicator) => indicator.name);

  const summaryNumbers = numbersSentence(ok);
  const howYouAre: string[] = [situationLine(counts, text), `Como isso interfere no seu treino e na sua recuperação: ${AREA_INTERFERES[id]}`, ...areaIndicatorLists(id, ok), ...(summaryNumbers ? [summaryNumbers] : [])];
  // cruzamento entre indicadores (regra): o que vários sinais juntos dizem
  if (counts.evaluated >= 2 && attention.length >= 2) {
    howYouAre.push(`Lendo em conjunto: ${joinNames(attention)} apontam para a mesma direção de atenção. Quando mais de um sinal aponta para o mesmo lado, a leitura ganha peso: não é um número isolado, é um padrão.`);
  } else if (counts.evaluated >= 2 && good.length >= 2 && attention.length === 0) {
    howYouAre.push(`Lendo em conjunto: ${joinNames(good)} vão bem ao mesmo tempo. Um reforça o outro, o que dá mais firmeza à leitura de que esta área está favorecendo o seu treino.`);
  } else if (good.length >= 1 && attention.length >= 1) {
    howYouAre.push(`Lendo em conjunto: ${joinNames(good)} vão bem, enquanto ${joinNames(attention)} pedem atenção. A sua situação tem pontos fortes e pontos a cuidar, e é esse cruzamento que usamos para decidir onde ajustar.`);
  } else if (steady.length > 0 && attention.length === 0 && good.length === 0) {
    howYouAre.push(`Lendo em conjunto: ${joinNames(steady)} estão num nível intermediário ou estável, sem sinal forte para nenhum dos lados neste momento.`);
  }
  if (missing.length > 0) howYouAre.push(`Ainda sem leitura por falta de registros: ${joinNames(missing)}.`);
  if (meaning) howYouAre.push(meaning);
  howYouAre.push('É assim que cruzamos os seus dados para montar treinos mais assertivos: cada indicador é uma parte de um todo, e o conjunto diz mais do que qualquer número sozinho.');

  const limitations = [
    'Estes não são os únicos dados que olhamos: aqui analisamos tendências, sempre junto com os demais dados.',
    'Só entram registros desde 01/08/2026.',
    ...(missing.length > 0 ? [`Alguns indicadores ainda não têm registros suficientes: ${joinNames(missing)}.`] : []),
    ...(tracked.length > 0 ? ['Alguns indicadores são apenas acompanhados, porque dependem da intenção dos seus treinos.'] : []),
    ...(indicators.some((indicator) => READING_CATALOG.find((entry) => entry.variableId === indicator.variableId)?.wearable) ? ['Os dados do relógio são estimativas do aparelho, não medidas clínicas, e muda de uma marca para outra.'] : []),
    ...(indicators.some((indicator) => SELF_REPORTED_PREFIXES.some((prefix) => indicator.variableId.startsWith(prefix))) ? ['Boa parte dos dados desta área é informada por você, então reflete a sua percepção no momento do registro.'] : []),
  ];
  if (id === 'training') return buildCustomAreaGuide(TRAINING_AREA_TEXTS, null, indicators, numbers, missing);
  if (id === 'load') return buildCustomAreaGuide(LOAD_AREA_TEXTS, LOAD_AREA_TEXTS, indicators, numbers, missing);
  // Bem-estar e rotina: textos de Elton/rascunho; a análise cruzada ("Como você está?") segue a de sempre.
  if (id === 'wellbeing') {
    return { whatIs: [WELLBEING_AREA_TEXTS.whatIs], howToRead: WELLBEING_AREA_TEXTS.howToRead, numbers, howYouAre, limitations: [WELLBEING_AREA_TEXTS.limitation, ...(missing.length > 0 ? [`Alguns indicadores ainda não têm registros suficientes: ${joinNames(missing)}.`] : [])] };
  }
  return { whatIs, howToRead: info.howToRead, numbers, howYouAre, limitations };
}

const countWord = (n: number) => `${n} ${n === 1 ? 'indicador' : 'indicadores'}`;
const verbOf = (n: number, one: string, many: string) => (n === 1 ? one : many);

// Evolução do treinamento no molde de Elton (15/11/2026): quantos indicadores principais, como estão o longo e o curto prazo e quantos sugerem mudança. Só conta; não qualifica o volume nem o ritmo.
export function trainingHowYouAre(indicators: IndicatorResult[]): string[] {
  const ok = indicators.filter((indicator) => indicator.status === 'ok');
  if (ok.length === 0) return ['Ainda não há registros suficientes para avaliar este quesito. Conforme você registra os treinos, esta leitura aparece aqui.'];
  const out: string[] = [];
  const missing = indicators.length - ok.length;
  out.push(`Nesse quesito, observamos ${indicators.length} indicadores principais${missing > 0 ? `; ${ok.length} já têm registros suficientes para esta leitura` : ''}.`);
  const directional = ok.filter((indicator) => indicator.bucket !== 'tracked');
  const levelLine = (label: string, levels: Array<Level | null>) => {
    const known = levels.filter((level): level is Level => level !== null);
    if (known.length === 0) return null;
    const good = known.filter((l) => l === 'good').length;
    const middle = known.filter((l) => l === 'middle').length;
    const poor = known.filter((l) => l === 'poor').length;
    return `${label}, ${countWord(good)} ${good === 1 ? 'está mais próximo' : 'estão mais próximos'} de uma classificação boa, ${countWord(middle)} ${middle === 1 ? 'apresenta' : 'apresentam'} comportamento neutro e ${countWord(poor)} ${poor === 1 ? 'apresenta' : 'apresentam'} um comportamento mais negativo.`;
  };
  const longLine = levelLine('No longo prazo', directional.map((indicator) => indicator.longLevel));
  const shortLine = levelLine('No curto prazo', directional.map((indicator) => indicator.shortLevel));
  if (longLine) out.push(longLine);
  if (shortLine) out.push(shortLine);
  const withShort = ok.filter((indicator) => indicator.short);
  if (withShort.length > 0) {
    const verdicts = withShort.map((indicator) => (indicator.short as TrendReading).verdict);
    const count = (v: Verdict) => verdicts.filter((x) => x === v).length;
    const bits: string[] = [];
    if (count('worsened') > 0) bits.push(`${countWord(count('worsened'))} ${verbOf(count('worsened'), 'sugere', 'sugerem')} tendência de mudança para pior`);
    if (count('improved') > 0) bits.push(`${countWord(count('improved'))} ${verbOf(count('improved'), 'sugere', 'sugerem')} tendência de mudança para melhor`);
    if (count('above') > 0) bits.push(`${countWord(count('above'))} ${verbOf(count('above'), 'mostra', 'mostram')} tendência de aumento`);
    if (count('below') > 0) bits.push(`${countWord(count('below'))} ${verbOf(count('below'), 'mostra', 'mostram')} tendência de redução`);
    bits.push(`${countWord(count('stable'))} ${verbOf(count('stable'), 'mostra', 'mostram')} tendência de manutenção`);
    out.push(`Olhando a tendência de curto prazo de ${withShort.length} ${withShort.length === 1 ? 'indicador' : 'indicadores'}: ${bits.join('; ')}.`);
  }
  return out;
}

function buildCustomAreaGuide(
  texts: { whatIs: string; howToRead: string; numbersNote: string; limitation: string },
  closings: { closingWorse: string; closingOk: string } | null,
  indicators: IndicatorResult[], numbers: GuideRow[], missing: string[],
): AreaGuide {
  const howYouAre = trainingHowYouAre(indicators);
  howYouAre.push(...groupedIndicatorLines(indicators.filter((indicator) => indicator.status === 'ok')));
  if (closings && indicators.some((indicator) => indicator.status === 'ok')) {
    const worse = indicators.some((indicator) => indicator.status === 'ok' && (indicator.bucket === 'attention' || indicator.short?.verdict === 'worsened' || indicator.short?.verdict === 'above'));
    howYouAre.push(worse ? closings.closingWorse : closings.closingOk);
  }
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

export function buildAreaSummary(id: AreaId, indicators: IndicatorResult[]): AreaSummary {
  const area = AREA_READING.find((a) => a.id === id) as (typeof AREA_READING)[number];
  const counts = { good: 0, steady: 0, attention: 0, tracked: 0, insufficient: 0, evaluated: 0 };
  for (const indicator of indicators) {
    counts[indicator.bucket] += 1;
    if (indicator.bucket === 'good' || indicator.bucket === 'steady' || indicator.bucket === 'attention') counts.evaluated += 1;
  }
  if (counts.evaluated === 0) {
    const tracked = counts.tracked > 0 ? ` ${counts.tracked} ${plural(counts.tracked, 'indicador é acompanhado', 'indicadores são acompanhados')}, sem julgamento de bom ou ruim.` : '';
    const earlyText = `Nesse quesito (${area.title.toLowerCase()}), ainda não há registros suficientes para avaliar o seu padrão.${tracked}`;
    return { id, title: area.title, counts, text: earlyText, meaning: null, indicators, guide: buildAreaGuide(id, indicators, earlyText, null, counts) };
  }
  const parts: string[] = [];
  if (counts.good > 0) parts.push(`${counts.good} ${plural(counts.good, 'apresenta', 'apresentam')} melhora ou padrão bom`);
  if (counts.steady > 0) parts.push(`${counts.steady} ${plural(counts.steady, 'está', 'estão')} em nível intermediário ou estável`);
  if (counts.attention > 0) parts.push(`${counts.attention} ${plural(counts.attention, 'apresenta', 'apresentam')} piora ou padrão que merece atenção`);
  const tracked = counts.tracked > 0 ? ` ${counts.tracked === 1 ? 'Outro' : 'Outros'} ${counts.tracked} ${plural(counts.tracked, 'indicador é apenas acompanhado', 'indicadores são apenas acompanhados')}, porque ${counts.tracked === 1 ? 'depende' : 'dependem'} da intenção dos treinos.` : '';
  const missing = counts.insufficient > 0 ? ` ${counts.insufficient} ${plural(counts.insufficient, 'indicador ainda não tem', 'indicadores ainda não têm')} registros suficientes.` : '';
  const text = `Nesse quesito (${area.title.toLowerCase()}), dos ${counts.evaluated} ${plural(counts.evaluated, 'indicador avaliado', 'indicadores avaliados')}, ${parts.join('; ')}.${tracked}${missing}`;
  const meaning = counts.good / counts.evaluated >= 0.6 ? area.meaning.favorable : counts.attention / counts.evaluated >= 0.4 ? area.meaning.attention : area.meaning.mixed;
  return { id, title: area.title, counts, text, meaning, indicators, guide: buildAreaGuide(id, indicators, text, meaning, counts) };
}

export const EVOLUTION_SUMMARY_META = { version: EVOLUTION_READING_VERSION, status: EVOLUTION_READING_STATUS, since: EVOLUTION_SINCE.toISOString().slice(0, 10) } as const;
export { READING_CATALOG };
