// "Estruturar treino extra" (01/12/2026, pedido de Elton): a PROPRIA aluna monta um treino extra para si (aquecimento, blocos, intervalos, desaquecimento) e o executa com o Iniciar treino guiado.
// Funcoes PURAS (sem React Native): convertem o que a aluna digitou na mesma estrutura de blocos que a prescricao usa (StoredRunStructure), para o executor ja' existente. Nada aqui prescreve: so' converte o que ela
// escreveu e valida estrutura (numeros e faixa de ritmo no formato "5:30 a 6:00"). Decisoes de Elton: SEM limite nem bloqueio; so' o aviso de que o treino nao foi gerado pela IA; conta como "extra" no historico.
import { StoredRunBlock, StoredRunStructure, parsePaceRange, structureToWorkout } from './prescription';

export type ExtraBlockDraft =
  | { id: string; type: 'continuo'; label: string; km: string; paceMin: string; paceMax: string }
  | { id: string; type: 'intervalado'; repeat: string; workLabel: string; workM: string; workPaceMin: string; workPaceMax: string; recoveryLabel: string; recoveryM: string; recoveryPaceMin: string; recoveryPaceMax: string };

export const EXTRA_WORKOUT_NOTICE = 'Esse treino não foi gerado pelos nossos treinadores de IA. A execução dele será considerada dentro do seu histórico nas próximas prescrições. Bom treino!';
export const EXTRA_WORKOUT_DEFAULT_TITLE = 'Treino extra estruturado';

const toNumber = (text: string): number | null => {
  const value = Number(text.trim().replace(',', '.'));
  return Number.isFinite(value) ? value : null;
};
const hasText = (text: string) => text.trim().length > 0;

// Faixa de ritmo digitada em dois campos ("5:30" e "6:00"): vazios = sem meta; um so' preenchido ou fora do formato = erro (nunca adivinha).
function paceRangeOf(min: string, max: string): { range: string | null; error: string | null } {
  if (!hasText(min) && !hasText(max)) return { range: null, error: null };
  const text = `${min.trim()} a ${max.trim()}`;
  return parsePaceRange(text) ? { range: text, error: null } : { range: null, error: 'Ritmo: preencha os dois campos no formato 5:30 e 6:00 (o primeiro não pode ser maior que o segundo).' };
}

export function newContinuousBlock(label = 'Principal'): ExtraBlockDraft {
  return { id: `c${Math.random().toString(36).slice(2, 8)}`, type: 'continuo', label, km: '', paceMin: '', paceMax: '' };
}
export function newIntervalBlock(): ExtraBlockDraft {
  return { id: `i${Math.random().toString(36).slice(2, 8)}`, type: 'intervalado', repeat: '', workLabel: 'Forte', workM: '', workPaceMin: '', workPaceMax: '', recoveryLabel: 'Leve', recoveryM: '', recoveryPaceMin: '', recoveryPaceMax: '' };
}

export function blocksToStructure(blocks: ExtraBlockDraft[]): { structure: StoredRunStructure | null; error: string | null } {
  if (blocks.length === 0) return { structure: null, error: 'Adicione pelo menos um bloco ao treino.' };
  const out: StoredRunBlock[] = [];
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const where = `Bloco ${index + 1}`;
    if (block.type === 'continuo') {
      const km = toNumber(block.km);
      if (km === null || km <= 0) return { structure: null, error: `${where}: informe a distância em km (maior que zero).` };
      const pace = paceRangeOf(block.paceMin, block.paceMax);
      if (pace.error) return { structure: null, error: `${where}: ${pace.error}` };
      out.push({ label: block.label.trim() || 'Principal', distanceValue: km, distanceUnit: 'km', durationType: 'distance', paceRange: pace.range });
    } else {
      const repeat = toNumber(block.repeat);
      const work = toNumber(block.workM);
      const recovery = toNumber(block.recoveryM);
      if (repeat === null || !Number.isInteger(repeat) || repeat < 1 || repeat > 99) return { structure: null, error: `${where}: informe quantas repetições (número inteiro, de 1 a 99).` };
      if (work === null || work <= 0) return { structure: null, error: `${where}: informe a distância do trecho forte em metros.` };
      if (recovery === null || recovery <= 0) return { structure: null, error: `${where}: informe a distância da recuperação em metros.` };
      const workPace = paceRangeOf(block.workPaceMin, block.workPaceMax);
      const recoveryPace = paceRangeOf(block.recoveryPaceMin, block.recoveryPaceMax);
      if (workPace.error) return { structure: null, error: `${where} (forte): ${workPace.error}` };
      if (recoveryPace.error) return { structure: null, error: `${where} (recuperação): ${recoveryPace.error}` };
      out.push({
        repeatCount: repeat,
        steps: [
          { label: block.workLabel.trim() || 'Forte', distanceValue: work, distanceUnit: 'm', durationType: 'distance', paceRange: workPace.range },
          { label: block.recoveryLabel.trim() || 'Leve', distanceValue: recovery, distanceUnit: 'm', durationType: 'distance', paceRange: recoveryPace.range },
        ],
      });
    }
  }
  const structure: StoredRunStructure = { type: 'run', source: 'student', blocks: out };
  // a mesma validacao do executor: se ele nao aceitar, a aluna ve a mensagem em vez de um treino que nao inicia
  if (!structureToWorkout({ id: 'extra-custom', title: EXTRA_WORKOUT_DEFAULT_TITLE, structure })) return { structure: null, error: 'Não consegui montar esse treino. Confira as distâncias e as repetições.' };
  return { structure, error: null };
}
