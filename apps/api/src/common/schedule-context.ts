// Atividades por conta propria e horarios habituais (12/12/2026, Elton). E' CONTEXTO para o treinador e a IA: nunca entra na rotina prescrita, na aderencia
// nem no vinculo com o relogio. Aqui so' se valida o formato; o que fazer com a informacao e' julgamento da IA.
export const OWN_ACTIVITY_EFFORTS = ['leve', 'moderado', 'forte'] as const;
const PRESCRIBED_MODALITIES = ['corrida', 'forca', 'fortalecimento_corredores'];
const WEEKDAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface OwnActivity { activity: string; weekdays: number[]; time: string; durationMin: number; effort: (typeof OWN_ACTIVITY_EFFORTS)[number] }
export interface TrainingTime { weekday: number; modality: string; time: string }
export interface ScheduleContext { ownActivities: OwnActivity[]; trainingTimes: TrainingTime[] }

export const EMPTY_SCHEDULE_CONTEXT: ScheduleContext = { ownActivities: [], trainingTimes: [] };

const isWeekday = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6;
const asList = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') as Record<string, unknown>[] : []);

// null = formato invalido (o chamador responde 400). Nada e' corrigido em silencio.
export function normalizeScheduleContext(input: unknown): ScheduleContext | null {
  const source = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const activities = asList(source.ownActivities);
  const times = asList(source.trainingTimes);
  if (activities.length > 20 || times.length > 30) return null;
  const ownActivities: OwnActivity[] = [];
  for (const item of activities) {
    const activity = typeof item.activity === 'string' ? item.activity.trim().slice(0, 40) : '';
    const weekdays = Array.isArray(item.weekdays) ? [...new Set(item.weekdays.filter(isWeekday))].sort() : [];
    const time = typeof item.time === 'string' ? item.time : '';
    const durationMin = Number(item.durationMin);
    const effort = OWN_ACTIVITY_EFFORTS.find((value) => value === item.effort);
    if (!activity || weekdays.length === 0 || !TIME.test(time) || !Number.isInteger(durationMin) || durationMin < 5 || durationMin > 720 || !effort) return null;
    ownActivities.push({ activity, weekdays, time, durationMin, effort });
  }
  const trainingTimes: TrainingTime[] = [];
  for (const item of times) {
    if (!isWeekday(item.weekday) || !PRESCRIBED_MODALITIES.includes(String(item.modality)) || typeof item.time !== 'string' || !TIME.test(item.time)) return null;
    trainingTimes.push({ weekday: item.weekday, modality: String(item.modality), time: item.time });
  }
  return { ownActivities, trainingTimes };
}

export function scheduleContextForPrompt(data: unknown) {
  const context = normalizeScheduleContext(data);
  if (!context || (context.ownActivities.length === 0 && context.trainingTimes.length === 0)) return null;
  return {
    comoUsar: 'Atividades que o aluno JA FAZ por conta propria e os horarios em que mais costuma treinar. NAO prescreva essas atividades nem as conte como treino feito; leve em conta a carga e a proximidade delas ao decidir os treinos desta semana.',
    atividadesPorContaPropria: context.ownActivities.map((item) => ({ atividade: item.activity, dias: item.weekdays.map((day) => WEEKDAY_NAMES[day]), horario: item.time, duracaoMin: item.durationMin, esforco: item.effort })),
    horariosHabituaisDosTreinosPrescritos: context.trainingTimes.map((item) => ({ dia: WEEKDAY_NAMES[item.weekday], modalidade: item.modality, horario: item.time })),
  };
}
