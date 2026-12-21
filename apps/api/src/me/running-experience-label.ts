// Frase que a aluna escolheu na entrevista. Os quatro valores "Corro atualmente..." sao gravados como codigo
// (currently_lt_3m etc.); os demais ja sao gravados como o proprio texto. So para exibir (aviso no Telegram e
// linha do prontuario): o valor gravado em preferences/answers continua o mesmo.
const CURRENTLY_RUNNING_TEXT: Record<string, string> = {
  currently_lt_3m: 'Corro atualmente, comecei há menos de 3 meses.',
  currently_lt_6m: 'Corro atualmente, comecei há menos de 6 meses.',
  currently_lt_1y: 'Corro atualmente, comecei há menos de 1 ano.',
  currently_gt_1y: 'Corro atualmente, comecei há mais de 1 ano.',
};

export function runningExperienceText(value: unknown): string {
  const raw = value === undefined || value === null ? '' : String(value);
  return CURRENTLY_RUNNING_TEXT[raw] ?? raw;
}
