'use client';

import React from 'react';
import { ChevronRight } from 'lucide-react';

// Observatório: setinha de explicação (30/12/2026, ordem de Elton: "um botão que explique melhor cada dado, uma setinha pequena que eu posso expandir"). O texto fica fechado até a pessoa tocar.
// Cada cartão, indicador e tabela busca o seu texto aqui pelo título. Linguagem simples: o que é, como é calculado e como ler.

export function HelpButton({ open, onToggle, label = 'Entenda este dado' }: { open: boolean; onToggle: () => void; label?: string }) {
  return (
    <button type="button" className="obsHelpBtn" aria-expanded={open} aria-label={open ? 'Fechar a explicação' : label} title={open ? 'Fechar a explicação' : label} onClick={(event) => { event.stopPropagation(); onToggle(); }}>
      <ChevronRight size={12} aria-hidden="true" />
    </button>
  );
}
export function HelpBody({ text, open }: { text: string; open: boolean }) {
  return open ? <div className="obsHelpBody" role="note">{text}</div> : null;
}

const norm = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Chave igual ao título inteiro (EXACT) ou contida nele (PART). A busca ignora acento, maiúscula e pontuação.
const EXACT: Array<[string, string]> = [
  ['Participantes', 'Quantas alunas diferentes entram nos números desta aba depois dos filtros. Só conta quem tem semanas completas no período.'],
  ['Treinos de corrida', 'Treinos de corrida prescritos ou extras de alunas ativas. O mesmo treino recebido de duas fontes (relógio e registro manual) conta uma vez só.'],
  ['Quilômetros', 'Soma dos km dos treinos de corrida. Treino sem distância válida conta como treino mas não soma km.'],
  ['Semanas corridas', 'Quantas semanas inteiras (segunda a domingo) o período tem. A semana em andamento nunca entra.'],
  ['Total de relatos no Relatar dor', 'Quantas vezes as alunas usaram o botão Relatar dor no período. É um relato avulso, com local e nota de 1 a 10. Ele não é ligado a nenhum treino.'],
  ['Total de relatos (Relatar dor)', 'Quantas vezes as alunas usaram o botão Relatar dor no período. É um relato avulso, com local e nota de 1 a 10. Ele não é ligado a nenhum treino.'],
  ['Intensidade média dos relatos (1 a 10)', 'Média das notas de 1 a 10 dadas no Relatar dor. Nota maior significa dor mais forte.'],
  ['Soma das notas', 'Todas as notas do Relatar dor somadas. Serve para comparar o peso total da dor entre períodos ou grupos, não para ler uma dor individual.'],
  ['Relatos por 1.000 km corridos', 'Quantos relatos do Relatar dor existem para cada 1.000 km corridos no mesmo grupo e período. Não diz que o relato veio da corrida: compara a dor com o volume de corrida.'],
  ['Soma das notas por 1.000 km', 'Soma das notas do Relatar dor dividida pelos km de corrida, multiplicada por 1.000. É um índice descritivo de peso da dor em relação ao volume.'],
  ['Treinos elegíveis', 'Treinos de corrida que entram nas análises depois das exclusões (origem Strava, identidade ambígua, histórico anterior à entrada e duplicados).'],
  ['Excluídos (Strava + ambíguos)', 'Treinos deixados de fora dos totais por restrição de uso do provedor (Strava) ou porque não foi possível saber se são o mesmo treino físico.'],
  ['Conflitos de dor no mesmo treino', 'Treinos em que a aluna marcou “sem dor” e também relatou dor. Vale a dor relatada.'],
];
const PART: Array<[string, string]> = [
  ['A · Treinos com dor no feedback', 'Treinos em que a aluna marcou dor ao registrar o feedback, em qualquer modalidade. O número menor mostra o total de treinos analisados.'],
  ['B · Corridas com dor por 1.000 km', 'Quantas corridas com dor marcada existem para cada 1.000 km corridos. Conta só corrida (prescrita e extra) com distância válida.'],
  ['C · Intensidade média dos relatos após o treino', 'Nota média de 1 a 10 dos treinos com dor. Entram só os treinos em que a aluna marcou dor, então nota alta aqui não quer dizer que a dor é frequente.'],
  ['C2 · Intensidade média dos relatos no Relatar dor', 'Nota média de 1 a 10 dos relatos feitos no botão Relatar dor, que é separado do feedback do treino.'],
  ['D · Intensidade média geral por treino', 'Nota média de 0 a 10 em todos os treinos. Treino sem dor vale 0, então o número cai quando a dor é rara.'],
  ['E2 · Soma das notas do Relatar dor por 1.000 km', 'Soma das notas do Relatar dor dividida pelos km de corrida, multiplicada por 1.000.'],
  ['E · Pontos de intensidade por 1.000 km', 'Soma das notas de dor dos treinos de corrida dividida pelos km corridos, multiplicada por 1.000. Pesa a dor pela intensidade, não só pela quantidade.'],
  ['G · Cobertura de feedback', 'Em quantos treinos a aluna respondeu o feedback. Treino sem resposta é tratado como sem dor, então cobertura baixa pode esconder dor.'],
  ['Distribuição do volume semanal', 'Quantas alunas existem em cada faixa de km corridos por semana. Cada semana de cada aluna cai em uma faixa.'],
  ['Pace por faixa de volume semanal', 'Pace médio de cada faixa de km semanal. O pace é o tempo total dividido pela distância total dos treinos da faixa, não a média dos paces. Pace menor significa mais rápido.'],
  ['Evolução do pace de grupos fixos', 'Acompanha o mesmo grupo de alunas ao longo das semanas. O grupo é definido pelas primeiras semanas e nunca é reclassificado.'],
  ['Treinos com dor por nível, a cada 1.000 km', 'Para cada grupo, quantos treinos com dor leve, moderada e forte existem a cada 1.000 km. Quanto maior a coluna, mais treinos com dor naquele nível.'],
  ['Exposição anterior', 'Olha os 28 dias antes de cada treino para ver quanto a aluna vinha correndo e fazendo força. Usa só o que veio antes do treino, nunca depois.'],
  ['Dimensões em preparação', 'Itens que ainda não têm dado confiável. Por isso não mostram gráfico.'],
  ['Relatar dor, visão geral', 'Resumo dos relatos feitos no botão Relatar dor. Eles são analisados à parte: não são ligados a nenhum treino.'],
  ['Fases do ciclo menstrual', 'Mostra como dor, adesão e volume variam entre as fases do ciclo. Só entram alunas que registraram o ciclo. A fase de cada dia é uma estimativa feita a partir dos registros dela.'],
  ['Procedência, período e atualização', 'De onde vêm os dados, o período analisado e quando foram calculados pela última vez.'],
  ['Volume semanal por faixa', 'Para cada faixa de km semanal: quantas alunas, quantos km e o km médio por semana corrida.'],
  ['Pace por faixa', 'Pace agregado (tempo total dividido pela distância total) de cada faixa. Também mostra o pace típico das alunas: o 1º quartil, a mediana e o 3º quartil.'],
  ['Grupos fixos', 'Para cada grupo fixo: o pace na linha de base e quanto ele mudou depois, em segundos por km. Número negativo significa que ficou mais rápido.'],
  ['Dor por tipo de treino', 'Para cada tipo de treino: quantos treinos tiveram dor marcada no feedback e quantos a cada 100 treinos. Leve, moderada e forte vêm da nota de 1 a 10 (3, 5 e 8 nos registros antigos).'],
  ['Relatar dor como taxa de exposição', 'O Relatar dor não diz em qual treino a dor aconteceu. Aqui os relatos do período são divididos pelos treinos de cada tipo no mesmo período. É uma comparação de exposição, não uma atribuição.'],
  ['Corridas por faixa de distância', 'Corridas agrupadas por distância, com pace e dor de cada faixa. Mostra se a dor aparece mais nas corridas longas ou nas curtas.'],
  ['Alunas por volume semanal', 'Em qual faixa de km semanal cada aluna se encaixa nas últimas 10 semanas completas. Ela entra na maior faixa em que correu o piso em pelo menos 7 das 10 semanas.'],
  ['Relatos por faixa de nota', 'Quantos relatos do Relatar dor existem em cada faixa de nota (1 a 2, 3 a 4 e assim por diante) e que parte do total isso representa.'],
  ['Relatos por local da dor', 'Para cada local do corpo: quantas alunas relataram, quantos relatos, nota média e taxas por 1.000 km e por 100 treinos.'],
  ['Relatos por lado', 'Direito ou esquerdo, quando a aluna informou o lado do local da dor.'],
  ['local da dor x tipo de treino', 'Relatos do local divididos pelos treinos de cada tipo, a cada 100 treinos. É exposição, não diz que a dor veio daquele tipo de treino.'],
  ['treinos e dor do treino', 'Por fase do ciclo: quantas alunas, dias de observação, treinos e treinos com dor a cada 100 treinos. Dias-aluna é a soma dos dias que cada aluna passou na fase.'],
  ['Relatar dor por fase', 'Relatos do botão Relatar dor em cada fase do ciclo e as taxas por 100 treinos e por 100 km.'],
  ['adesão por fase', 'Treinos programados até ontem que têm registro, divididos pelos programados, em cada fase. Sem registro não prova que a aluna não treinou.'],
  ['km e pace por fase', 'Corridas, km e pace em cada fase do ciclo. “Km por aluna por semana” divide os km pelos dias que as alunas passaram na fase.'],
  ['local da dor × fase', 'Para cada local, quantos relatos existem em cada fase e quantos a cada 100 treinos daquela fase.'],
  ['Qualidade e cobertura dos dados', 'Quanto dado entrou, quanto ficou de fora e por quê. Serve para saber se pode confiar nos números das outras abas.'],
  ['Dor por grupo', 'Dor dos treinos de corrida em cada grupo escolhido nos filtros. A taxa principal é treinos com dor a cada 1.000 km.'],
  ['Volume dos 28 dias anteriores', 'Alunas agrupadas pelo volume de corrida dos 28 dias antes do treino, com a dor registrada depois.'],
  ['Força dos 28 dias anteriores', 'Alunas agrupadas pelas sessões de força por semana dos 28 dias antes do treino, com a dor registrada depois.'],
  ['Evolução semanal treinos com dor a cada 100 treinos', 'Semana a semana, de cada 100 treinos quantos tiveram dor marcada no feedback. Cada ponto usa o histórico desde o início do período. Para ver a variação de cada semana use a aba Evolução da dor.'],
  ['Evolução semanal nota média por treino', 'Semana a semana, soma das notas de dor (1 a 10) dividida por todos os treinos. Treino sem dor vale 0, então a média cai quando a dor fica rara ou leve. Vai de 0 a 10.'],
  ['Nota média por treino, com ou sem dor', 'Soma das notas de dor dividida por todos os treinos, inclusive os sem dor, que valem 0. Vai de 0 a 10.'],
  ['Evolução semanal corridas com dor por 1.000 km', 'Semana a semana, quantas corridas com dor existem a cada 1.000 km corridos. Só entra corrida prescrita e extra.'],
  ['Evolução semanal intensidade média dos treinos com dor', 'Semana a semana, a nota média de 1 a 10 só dos treinos com dor. Mostra se, quando dói, está doendo mais ou menos.'],
  ['Evolução semanal relatos no Relatar dor', 'Quantos relatos do botão Relatar dor foram feitos em cada semana.'],
  ['Evolução semanal nota média do Relatar dor', 'Nota média de 1 a 10 dos relatos do Relatar dor em cada semana. Semana sem relato fica em branco.'],
  ['Evolução semanal relatos por 1.000 km', 'Relatos do Relatar dor divididos pelo volume da mesma semana. É uma comparação de exposição e não diz que a dor veio de um treino.'],
];
const EXACT_MAP = new Map(EXACT.map(([key, text]) => [norm(key), text]));
const PART_LIST = PART.map(([key, text]) => [norm(key), text] as const);

export function helpFor(title: string | undefined): string | undefined {
  if (!title) return undefined;
  const n = norm(title);
  const exact = EXACT_MAP.get(n);
  if (exact) return exact;
  return PART_LIST.find(([key]) => n.includes(key))?.[1];
}
