// "Estruturar treino extra" no servidor (01/12/2026, pedido de Elton): a aluna monta o proprio treino de corrida (blocos continuos e intervalados) e ele pode seguir para o relogio como os treinos da semana.
// Funcoes PURAS: conferem a ESTRUTURA enviada pelo aplicativo (numeros, repeticoes, formato do ritmo) e a normalizam no mesmo formato de blocos que o gerador de programas escreve (distancia em km, ritmo "5:30 a 6:00").
// Nada aqui prescreve ou corrige: se algo estiver fora do formato, recusa com mensagem clara. Decisao de Elton: sem limite de volume nem de intensidade (so' o aviso de que nao foi gerado pela IA).

export const STRUCTURED_EXTRA_MAX_BLOCKS = 20;
export const STRUCTURED_EXTRA_MAX_REPEATS = 99;

export interface SanitizedRunBlock {
  label: string;
  repeatCount?: number;
  steps?: Array<{ label: string; durationType: 'distance'; distanceValue: number; distanceUnit: 'km'; paceRange: string | null }>;
  durationType?: 'distance';
  distanceValue?: number;
  distanceUnit?: 'km';
  paceRange?: string | null;
}
export interface StructuredExtraResult { ok: true; structure: { type: 'run'; source: 'student'; blocks: SanitizedRunBlock[] }; distanceKm: number }
export interface StructuredExtraRefusal { ok: false; message: string }

const PACE = /^\s*(\d{1,2}):([0-5]\d)(?:\s*\/\s*km)?\s*(?:a|–|-|—)\s*(\d{1,2}):([0-5]\d)(?:\s*\/\s*km)?\s*$/i;
const asRecord = (value: unknown): Record<string, unknown> | null => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
const label = (value: unknown, fallback: string) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 40) : fallback);
const num = (value: unknown): number | null => {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.trim().replace(',', '.')) : NaN;
  return Number.isFinite(n) ? n : null;
};
const km3 = (km: number) => Math.round(km * 1000) / 1000;
const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

// faixa "m:ss a m:ss" (rapido a lento); vazia/ausente = sem meta; fora do formato ou invertida = recusa (null + erro)
function paceOf(value: unknown): { range: string | null; error: boolean } {
  if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) return { range: null, error: false };
  if (typeof value !== 'string') return { range: null, error: true };
  const m = PACE.exec(value);
  if (!m) return { range: null, error: true };
  const fast = Number(m[1]) * 60 + Number(m[2]);
  const slow = Number(m[3]) * 60 + Number(m[4]);
  if (fast <= 0 || fast > slow) return { range: null, error: true };
  return { range: `${fmt(fast)} a ${fmt(slow)}`, error: false };
}

// distancia de um passo em km (aceita km ou m, como o aplicativo envia)
function stepKm(step: Record<string, unknown>): number | null {
  const value = num(step.distanceValue);
  if (value === null || value <= 0) return null;
  const km = step.distanceUnit === 'm' ? value / 1000 : step.distanceUnit === 'km' || step.distanceUnit === undefined ? value : null;
  return km === null || km > 1000 ? null : km3(km);
}

export function sanitizeStructuredExtra(input: unknown): StructuredExtraResult | StructuredExtraRefusal {
  const root = asRecord(input);
  const blocks = root && Array.isArray(root.blocks) ? root.blocks : null;
  if (!blocks || blocks.length === 0) return { ok: false, message: 'Adicione pelo menos um bloco ao treino.' };
  if (blocks.length > STRUCTURED_EXTRA_MAX_BLOCKS) return { ok: false, message: `Use no máximo ${STRUCTURED_EXTRA_MAX_BLOCKS} blocos.` };
  const out: SanitizedRunBlock[] = [];
  let total = 0;
  for (let index = 0; index < blocks.length; index += 1) {
    const raw = asRecord(blocks[index]);
    const where = `Bloco ${index + 1}`;
    if (!raw) return { ok: false, message: `${where}: formato inválido.` };
    if (raw.repeatCount !== undefined || raw.steps !== undefined) {
      const repeat = num(raw.repeatCount);
      const steps = Array.isArray(raw.steps) ? raw.steps : null;
      if (repeat === null || !Number.isInteger(repeat) || repeat < 1 || repeat > STRUCTURED_EXTRA_MAX_REPEATS) return { ok: false, message: `${where}: informe repetições de 1 a ${STRUCTURED_EXTRA_MAX_REPEATS}.` };
      if (!steps || steps.length !== 2) return { ok: false, message: `${where}: o intervalado precisa de um trecho forte e uma recuperação.` };
      const parsed: NonNullable<SanitizedRunBlock['steps']> = [];
      let perRepeat = 0;
      for (let s = 0; s < 2; s += 1) {
        const step = asRecord(steps[s]);
        const km = step ? stepKm(step) : null;
        if (!step || km === null) return { ok: false, message: `${where}: informe a distância ${s === 0 ? 'do trecho forte' : 'da recuperação'}.` };
        const pace = paceOf(step.paceRange);
        if (pace.error) return { ok: false, message: `${where}: ritmo no formato 5:30 a 6:00 (do mais rápido ao mais lento).` };
        parsed.push({ label: label(step.label, s === 0 ? 'Forte' : 'Leve'), durationType: 'distance', distanceValue: km, distanceUnit: 'km', paceRange: pace.range });
        perRepeat += km;
      }
      total += repeat * perRepeat;
      out.push({ label: label(raw.label, 'Serie intervalada'), repeatCount: repeat, steps: parsed });
    } else {
      const km = stepKm(raw);
      if (km === null) return { ok: false, message: `${where}: informe a distância.` };
      const pace = paceOf(raw.paceRange);
      if (pace.error) return { ok: false, message: `${where}: ritmo no formato 5:30 a 6:00 (do mais rápido ao mais lento).` };
      total += km;
      out.push({ label: label(raw.label, 'Principal'), durationType: 'distance', distanceValue: km, distanceUnit: 'km', paceRange: pace.range });
    }
  }
  return { ok: true, structure: { type: 'run', source: 'student', blocks: out }, distanceKm: km3(total) };
}

// Sessao montada pela propria aluna que PODE ir para o relogio: origem "treino extra da aluna" + estrutura de corrida marcada como dela. As demais sessoes extras (registro do que ja foi feito, atividade do relogio) nunca vao.
export function isStudentStructuredSession(session: { origin?: string | null; structure?: unknown }): boolean {
  const structure = asRecord(session.structure);
  return session.origin === 'student_extra' && structure?.type === 'run' && structure.source === 'student';
}
