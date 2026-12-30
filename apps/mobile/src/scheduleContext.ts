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
// Aceita "7:00", "07:00" e tambem so' a hora cheia, "7" ou "14" (sem os dois pontos) -> "07:00"/"14:00".
// 30/12/2026 (bug real, aluna nova Giovanna): o campo mostra exemplo "19:00" mas o mascaramento
// (maskTime) so' insere os dois pontos quando ha' 3+ digitos digitados — quem digita so' "14"
// pensando em "14h" fica com o campo mostrando exatamente "14", sem erro visivel na hora, e so'
// descobre que algo esta errado quando tenta salvar a rotina inteira e recebe uma mensagem generica
// que nao aponta qual dos varios campos (atividade/dias/horario/duracao/esforco) esta faltando.
// Em vez de depender so' da mascara de digitacao, a validacao agora aceita hora cheia como resposta
// valida — e' exatamente o que a pessoa quis dizer.
export function parseTime(text: string): string | null {
  const trimmed = text.trim();
  const hourOnly = trimmed.match(/^(\d{1,2})$/);
  if (hourOnly) {
    const hour = Number(hourOnly[1]);
    return hour <= 23 ? `${hourOnly[1].padStart(2, '0')}:00` : null;
  }
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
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
  for (const [index, item] of draft.own.entries()) {
    const time = parseTime(item.time);
    const durationMin = Number(item.duration);
    if (!item.activity || item.weekdays.length === 0 || !time || !Number.isInteger(durationMin) || durationMin < 5 || durationMin > 720 || !item.effort) {
      // 30/12/2026: a mensagem agora diz QUAL atividade e QUAL campo esta faltando, em vez de listar
      // os cinco campos genericamente — quem tem so' uma atividade sabia nao conseguia saber o que
      // exatamente estava errado (bug real, aluna nova Giovanna: era so' o horario, "14" sem os
      // minutos, mas a mensagem antiga nao deixava isso claro).
      const label = item.activity || `atividade ${index + 1}`;
      const missing: string[] = [];
      if (!item.activity) missing.push('a atividade');
      if (item.weekdays.length === 0) missing.push('os dias');
      if (!time) missing.push('o horário (ex.: 19:00, ou só "19" para hora cheia)');
      if (!Number.isInteger(durationMin) || durationMin < 5 || durationMin > 720) missing.push('a duração em minutos (entre 5 e 720)');
      if (!item.effort) missing.push('o esforço');
      return { data: null, error: `Em "${label}", falta informar: ${missing.join(', ')}. Ou toque em "Remover" para tirar essa atividade.` };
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
