// Atividades por conta propria e horarios habituais (12/12/2026). Funcoes puras da tela da rotina: o que o aluno digita -> o que a API recebe.
export type OwnActivityDraft = { activity: string; weekdays: number[]; time: string; duration: string; effort: string };
export type ScheduleDraft = { own: OwnActivityDraft[]; times: Record<string, string> };
export type ScheduleData = {
  ownActivities: Array<{ activity: string; weekdays: number[]; time: string; durationMin: number; effort: string }>;
  trainingTimes: Array<{ weekday: number; modality: string; time: string }>;
};
export type TrainingSlot = { weekday: number; modality: string; label: string };

export const newOwnActivity = (): OwnActivityDraft => ({ activity: '', weekdays: [], time: '', duration: '', effort: '' });
export const timeKey = (slot: Pick<TrainingSlot, 'weekday' | 'modality'>) => `${slot.weekday}:${slot.modality}`;

// "1930" -> "19:30" enquanto digita.
export function maskTime(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, -2)}:${digits.slice(-2)}` : digits;
}
// Aceita "7:00" e "07:00"; devolve "07:00" ou null.
export function parseTime(text: string): string | null {
  const match = text.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function draftFromData(data: ScheduleData): ScheduleDraft {
  return {
    own: data.ownActivities.map((item) => ({ activity: item.activity, weekdays: item.weekdays, time: item.time, duration: String(item.durationMin), effort: item.effort })),
    times: Object.fromEntries(data.trainingTimes.map((item) => [timeKey(item), item.time])),
  };
}

// Horario dos treinos prescritos e' opcional (em branco = varia); nas atividades por conta propria tudo e' obrigatorio.
export function scheduleFromDraft(draft: ScheduleDraft, slots: TrainingSlot[]): { data: ScheduleData | null; error: string | null } {
  const ownActivities: ScheduleData['ownActivities'] = [];
  for (const item of draft.own) {
    const time = parseTime(item.time);
    const durationMin = Number(item.duration);
    if (!item.activity || item.weekdays.length === 0 || !time || !Number.isInteger(durationMin) || durationMin < 5 || durationMin > 720 || !item.effort) {
      return { data: null, error: 'Nas atividades que você já faz, informe a atividade, os dias, o horário (ex.: 19:00), a duração em minutos e o esforço. Ou toque em "Remover".' };
    }
    ownActivities.push({ activity: item.activity, weekdays: item.weekdays, time, durationMin, effort: item.effort });
  }
  const trainingTimes: ScheduleData['trainingTimes'] = [];
  for (const slot of slots) {
    const raw = (draft.times[timeKey(slot)] ?? '').trim();
    if (!raw) continue;
    const time = parseTime(raw);
    if (!time) return { data: null, error: `Confira o horário de ${slot.label} (ex.: 07:00) ou deixe em branco se varia.` };
    trainingTimes.push({ weekday: slot.weekday, modality: slot.modality, time });
  }
  return { data: { ownActivities, trainingTimes }, error: null };
}
