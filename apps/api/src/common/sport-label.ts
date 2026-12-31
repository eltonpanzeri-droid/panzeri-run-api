// Nome e icone do esporte que o relogio registrou, e reconhecimento das atividades que o aluno declarou fazer por conta propria
// (etapas 2 e 3, 13/12/2026, Elton). E' so' apresentacao e contexto: nada aqui cria treino, carga ou vinculo.
import { sportNames } from './bike-kind';
import { normalizeScheduleContext } from './schedule-context';

export type SportKey =
  | 'run' | 'walk' | 'bike' | 'swim' | 'strength' | 'functional' | 'crossfit' | 'tennis' | 'tabletennis' | 'soccer' | 'volleyball' | 'basketball' | 'handball'
  | 'martial' | 'pilates' | 'yoga' | 'dance' | 'rowing' | 'elliptical' | 'stairs' | 'climbing' | 'surf' | 'skate' | 'golf';

const SPORTS: Record<SportKey, { label: string; icon: string }> = {
  run: { label: 'Corrida', icon: '🏃' }, walk: { label: 'Caminhada', icon: '🚶' }, bike: { label: 'Bike', icon: '🚴' }, swim: { label: 'Natação', icon: '🏊' },
  strength: { label: 'Musculação', icon: '🏋️' }, functional: { label: 'Treino funcional', icon: '🤸' }, crossfit: { label: 'CrossFit', icon: '🏋️' },
  tennis: { label: 'Tênis ou beach tênis', icon: '🎾' }, tabletennis: { label: 'Tênis de mesa', icon: '🏓' }, soccer: { label: 'Futebol', icon: '⚽' },
  volleyball: { label: 'Vôlei', icon: '🏐' }, basketball: { label: 'Basquete', icon: '🏀' }, handball: { label: 'Handebol', icon: '🤾' },
  martial: { label: 'Lutas', icon: '🥋' }, pilates: { label: 'Pilates', icon: '🧘' }, yoga: { label: 'Yoga', icon: '🧘' }, dance: { label: 'Dança', icon: '💃' },
  rowing: { label: 'Remo', icon: '🚣' }, elliptical: { label: 'Elíptico', icon: '🏃' }, stairs: { label: 'Escada', icon: '🪜' }, climbing: { label: 'Escalada', icon: '🧗' },
  surf: { label: 'Surfe', icon: '🏄' }, skate: { label: 'Patinação', icon: '⛸️' }, golf: { label: 'Golfe', icon: '⛳' },
};

// HKWorkoutActivityType (Apple) e ExerciseSessionRecord.EXERCISE_TYPE_* (Health Connect). Codigo fora da tabela fica sem nome especifico.
const APPLE: Record<number, SportKey> = {
  6: 'basketball', 8: 'martial', 9: 'climbing', 11: 'functional', 13: 'bike', 14: 'dance', 16: 'elliptical', 20: 'functional', 21: 'golf', 23: 'handball', 24: 'walk', 28: 'martial', 35: 'rowing',
  37: 'run', 41: 'soccer', 44: 'stairs', 45: 'surf', 46: 'swim', 47: 'tabletennis', 48: 'tennis', 50: 'strength', 51: 'volleyball', 52: 'walk', 57: 'yoga', 63: 'functional', 65: 'martial',
  66: 'pilates', 77: 'dance', 78: 'dance',
};
const HEALTH_CONNECT: Record<number, SportKey> = {
  5: 'basketball', 8: 'bike', 9: 'bike', 10: 'functional', 11: 'martial', 13: 'functional', 16: 'dance', 25: 'elliptical', 32: 'golf', 35: 'handball', 36: 'functional', 37: 'walk', 39: 'skate',
  44: 'martial', 48: 'pilates', 51: 'climbing', 53: 'rowing', 54: 'rowing', 56: 'run', 57: 'run', 60: 'skate', 64: 'soccer', 68: 'stairs', 69: 'stairs', 70: 'strength', 72: 'surf', 73: 'swim',
  74: 'swim', 75: 'tabletennis', 76: 'tennis', 78: 'volleyball', 79: 'walk', 81: 'strength', 83: 'yoga',
};
// Nome em texto (Polar, Garmin, Zepp, COROS). A ordem importa: o mais especifico vem antes.
const BY_NAME: Array<[RegExp, SportKey]> = [
  [/cross[ _-]?fit/i, 'crossfit'], [/table[ _-]?tennis|t[eê]nis de mesa/i, 'tabletennis'], [/tennis|t[eê]nis/i, 'tennis'], [/soccer|futebol|futsal/i, 'soccer'],
  [/volley|v[oô]lei/i, 'volleyball'], [/basket|basquete/i, 'basketball'], [/handball|handebol/i, 'handball'], [/martial|boxing|box|jiu|judo|karate|muay|fight|luta/i, 'martial'],
  [/pilates/i, 'pilates'], [/yoga|ioga/i, 'yoga'], [/danc|dan[çc]a/i, 'dance'], [/row|remo/i, 'rowing'], [/elliptical|el[ií]ptic/i, 'elliptical'], [/stair|escada/i, 'stairs'],
  [/climb|escalada/i, 'climbing'], [/surf/i, 'surf'], [/skat|patina/i, 'skate'], [/golf/i, 'golf'], [/swim|nata/i, 'swim'], [/cycl|bik|spinning/i, 'bike'], [/walk|hik|caminh/i, 'walk'],
  [/run|corrida|treadmill/i, 'run'], [/strength|weight|muscula/i, 'strength'], [/functional|hiit|cross[ _-]?train|circuit|funcional/i, 'functional'],
];
const BY_MODALITY: Record<string, SportKey> = { corrida: 'run', esteira: 'run', caminhada: 'walk', bike: 'bike', natacao: 'swim', forca: 'strength', funcional: 'functional' };

export const isSportKey = (value: unknown): value is SportKey => typeof value === 'string' && Object.prototype.hasOwnProperty.call(SPORTS, value);

// Esportes que a aluna pode escolher para uma atividade (31/12/2026), na ordem da lista do aplicativo.
export const STUDENT_SPORT_OPTIONS: Array<{ key: SportKey; label: string; icon: string }> = (Object.keys(SPORTS) as SportKey[]).map((key) => ({ key, ...SPORTS[key] }));

// Valor grosso da coluna ActivityLog.sport para a escolha da aluna (as contas leem essa coluna). Esporte sem modalidade propria no sistema vale 'outra'.
const COARSE_BY_SPORT: Partial<Record<SportKey, string>> = { run: 'corrida', walk: 'caminhada', bike: 'bike', swim: 'natacao', strength: 'forca', functional: 'funcional', crossfit: 'funcional' };
export const coarseSportFor = (key: SportKey): string => COARSE_BY_SPORT[key] ?? 'outra';

type LogLike = { sport?: string | null; providerMetrics?: unknown; studentSport?: string | null };
const asRecord = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

export function sportKey(log: LogLike): SportKey | null {
  // Escolha da aluna (31/12/2026): vale mais que o que a plataforma disse.
  if (isSportKey(log.studentSport)) return log.studentSport;
  const metrics = asRecord(log.providerMetrics);
  const apple = asRecord(metrics.activityType);
  const names = [...sportNames(metrics), apple.name].filter((name): name is string => typeof name === 'string');
  // O nome em texto vem primeiro porque so' ele distingue CrossFit do funcional generico.
  for (const name of names) {
    const found = BY_NAME.find(([pattern]) => pattern.test(name));
    if (found) return found[1];
  }
  const appleRaw = typeof apple.raw === 'number' ? APPLE[apple.raw] : undefined;
  const hcRaw = asRecord(metrics.exerciseType).raw;
  return appleRaw ?? (typeof hcRaw === 'number' ? HEALTH_CONNECT[hcRaw] : undefined) ?? BY_MODALITY[log.sport ?? ''] ?? null;
}

export function sportLabel(log: LogLike): { label: string; icon: string } | null {
  const key = sportKey(log);
  return key ? SPORTS[key] : null;
}

// Nomes oferecidos na tela da rotina -> esportes do relogio que contam como aquela atividade.
const DECLARED: Record<string, SportKey[]> = {
  CrossFit: ['crossfit', 'functional'], Funcional: ['functional', 'crossfit'], 'Musculação': ['strength'], 'Natação': ['swim'], Bike: ['bike'], Spinning: ['bike'],
  'Beach tênis': ['tennis'], 'Tênis': ['tennis'], Futebol: ['soccer'], 'Vôlei': ['volleyball'], Lutas: ['martial'], Pilates: ['pilates'], Yoga: ['yoga'], 'Dança': ['dance'],
};

// Atividade declarada que corresponde ao que o relogio registrou naquele dia da semana (0 = domingo). Corrida nunca: corrida e' o que prescrevemos.
export function declaredActivityFor(log: LogLike, scheduleData: unknown, weekday: number): string | null {
  const key = sportKey(log);
  if (!key || key === 'run') return null;
  const own = normalizeScheduleContext(scheduleData)?.ownActivities ?? [];
  return own.find((item) => item.weekdays.includes(weekday) && DECLARED[item.activity]?.includes(key))?.activity ?? null;
}
