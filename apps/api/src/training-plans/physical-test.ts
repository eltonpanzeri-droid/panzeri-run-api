// Teste de 3 km dentro da semana (10/12/2026, decisoes de Elton). Funcoes PURAS.
// A pergunta aparece quando nao ha teste ou o MAIS RECENTE (data real) passou de 6 meses. Se o aluno disser sim, o teste ENTRA no lugar de um treino de corrida;
// a IA escolhe o dia (marcando o titulo com TEST_MARKER, para nao mudar o formato da resposta). O aviso sobre dor vai no proprio cartao.

export const TEST_MARKER = 'TESTE_3KM';
export const TEST_VALID_MONTHS = 6;
export const TEST_SESSION_TITLE = 'Teste de 3 km';
export const TEST_SESSION_NOTES = 'Corra os 3 km no menor tempo que conseguir. Se não der para correr o tempo todo, tudo bem: faça o melhor que puder. Anote o tempo e, se possível, a frequência cardíaca. Com dor forte, que atrapalhe a corrida, cancele o teste. Com um incômodo que não atrapalha correr, pode fazer. Passando mal, doente, com dor no peito ou tontura, não faça e procure um médico.';

export const TEST_PROMPT_INSTRUCTION = `O aluno pediu para fazer o teste de 3 km nesta semana. Escolha UM dos dias de corrida da rotina para o teste, no lugar do treino daquele dia (nunca como treino extra), preferindo um dia descansado e longe de um treino forte. Nesse dia escreva title exatamente como "${TEST_MARKER}" e monte as partes assim: aquecimento (continua), depois uma parte continua de exatamente 3 km (o teste), depois desaquecimento (continua). Monte o restante da semana considerando que o teste e' um esforco maximo.`;

export function testIsStale(lastTestDate: Date | null, now: Date): boolean {
  if (!lastTestDate) return true;
  const limit = new Date(lastTestDate.getTime());
  limit.setUTCMonth(limit.getUTCMonth() + TEST_VALID_MONTHS);
  return limit.getTime() < now.getTime();
}

interface Block { label?: string; repeatCount?: number; distanceValue?: number | string; distanceUnit?: string; paceRange?: string; speedRange?: string; durationMin?: number; durationMinLower?: number; durationMinUpper?: number; durationRange?: string; durationType?: string; [key: string]: unknown }

const isTestBlock = (block: Block) => !block.repeatCount && Math.abs(Number(block.distanceValue) - 3) < 0.01;

function plainBlock(label: string, distanceKm: number, secondsPerKm: number): Block {
  const seconds = Math.round(distanceKm * secondsPerKm);
  return { label, durationType: 'distance', distanceValue: distanceKm, distanceUnit: 'km', durationMin: Math.round(seconds / 60), durationMinLower: seconds, durationMinUpper: seconds };
}

// Transforma a corrida do dia escolhido no teste: mantem o aquecimento/desaquecimento que a IA montou e tira a meta de ritmo do trecho de 3 km (esforco maximo).
// Sem um trecho de 3 km na resposta, usa o protocolo simples (1 km leve, 3 km, 1 km leve), sem ritmo prescrito em nenhum trecho.
export function toThreeKmTest<T extends { blocks?: unknown; representativePaceSecondsPerKm?: number | null; durationMin?: number | null; distanceKm?: number | null }>(structure: T) {
  const blocks = (Array.isArray(structure.blocks) ? structure.blocks : []) as Block[];
  const index = blocks.findIndex(isTestBlock);
  const pace = structure.representativePaceSecondsPerKm ?? 420;
  let next: Block[];
  if (index >= 0) {
    next = blocks.map((block, i) => {
      if (i !== index) return { ...block, label: i < index ? 'Aquecimento' : 'Desaquecimento' };
      const { paceRange: _pace, speedRange: _speed, ...rest } = block;
      return { ...rest, label: 'Teste de 3 km (o melhor que puder)' };
    });
  } else {
    next = [plainBlock('Aquecimento', 1, pace), plainBlock('Teste de 3 km (o melhor que puder)', 3, pace), plainBlock('Desaquecimento', 1, pace)];
  }
  const distanceKm = Number(next.reduce((total, b) => total + (b.repeatCount ? 0 : Number(b.distanceValue) || 0), 0).toFixed(1));
  const durationMin = Math.round(next.reduce((total, b) => total + (Number(b.durationMinLower) + Number(b.durationMinUpper) || 0) / 2, 0) / 60) || structure.durationMin || 0;
  const { durationRange: _range, ...base } = structure as T & { durationRange?: string };
  return { ...base, blocks: next, distanceKm, durationMin, physicalTest: '3km' as const };
}
