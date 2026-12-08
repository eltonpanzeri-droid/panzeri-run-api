// Catálogo de LEITURA da Evolução da aluna (13/11/2026, decisão de Elton: 6 áreas, texto por REGRA, sem IA). Para cada indicador: o que a escala significa, por que importa e o que o nível da aluna indica.
// Escala (mínimo/máximo) NÃO é repetida aqui: vem do VariableRegistry (fonte única). Aqui ficam só a polaridade (o que é bom) e os textos.
//
// STATUS: 'rascunho_a_revisar' — textos escritos por Claude no tom do exemplo de Elton; ele revisa cada frase (e o advogado, o que for mostrado à aluna). Regras de redação (as mesmas de
// indicatorMeanings.ts): inferência com fonte é permitida ("está associado a"), nunca causa direta nem diagnóstico; nenhum indicador é analisado sozinho.
// Polaridade: levelGoodWhen = quando o NÍVEL é bom (alto/baixo); null = o nível sozinho não diz se é bom ou ruim (ex.: esforço, volume). trendGoodWhen = para que lado a MUDANÇA é melhora.
export const EVOLUTION_READING_STATUS = 'rascunho_a_revisar' as const;
export const EVOLUTION_READING_VERSION = '2026-11-13';
// Só semanas/registros desde esta data entram (regra de Elton, 05/11/2026).
/** Indicador calculado só para a tela (não é variável do registro): aumento semanal do volume REALIZADO, em %. */
export const VOLUME_INCREASE_ID = 'training.volumeIncreasePct';
export const EVOLUTION_SINCE = new Date('2026-08-01T00:00:00-03:00');

export type AreaId = 'training' | 'load' | 'sleep' | 'wellbeing' | 'adherence';
export type LevelGoodWhen = 'high' | 'low' | null;
export type TrendGoodWhen = 'up' | 'down' | null;

export interface IndicatorReading {
  variableId: string;
  area: AreaId;
  /** Nome curto, usado nas frases ("qualidade do sono"). */
  name: string;
  levelGoodWhen: LevelGoodWhen;
  /** 08/12/2026 (Elton): escala em que o MEIO (3 de 1 a 5) é "igual ao normal": um lado é melhor e o outro pior, sem exigir quase o topo para contar como bom. */
  centered?: boolean;
  /** Frase de situação própria por nível (substitui "está bom/merece atenção"). */
  levelHeadline?: { good: string; middle: string; poor: string };
  trendGoodWhen: TrendGoodWhen;
  /** O que a escala significa (frase completa, já com o nome do indicador). */
  scaleText: string;
  /** Por que o indicador importa. */
  why: string;
  /** O que o nível da aluna indica. Indicadores sem direção (levelGoodWhen null) usam só `neutral`. */
  meaning: { good?: string; middle?: string; poor?: string; neutral?: string };
  /** Indicador sem "bom/ruim" que tem regra de texto pela POSIÇÃO da média na escala (ex.: esforço percebido alto/médio/baixo). Posição >= 0,65 = high; <= 0,4 = low. */
  positionMeaning?: { high: string; middle: string; low: string };
  /** Palavras da tendência quando o indicador não tem polaridade: above = valores subiram, below = valores caíram (ex.: ritmo: "ritmo mais lento"/"ritmo mais rápido"). */
  phrases?: { above: string; below: string };
  /** Mudança conta como 10% do valor de referência (e não da escala): para volume, ritmo e medidas do relógio, cuja escala do registro é só um limite técnico. */
  relativeChange?: boolean;
  /** Série semanal: a semana em curso (incompleta) fica fora e o texto comenta a ÚLTIMA SEMANA OBSERVÁVEL contra o padrão. */
  weekly?: { unitLabel: string };
  /** Lido por endpoint próprio (ex.: dor), fora do resumo geral das áreas. */
  virtual?: boolean;
  /** Não aparece nos números nem na contagem do card da ÁREA (a leitura continua disponível sob o gráfico). Ordem de Elton, 15/11/2026: volume extra semanal fora da área. */
  hiddenFromAreaGuide?: boolean;
  /** Medido pelo relógio: usa só a fonte principal da aluna (nunca mistura fontes) e, no sono, só a sessão principal da noite. */
  wearable?: boolean;
  /** O que a TENDÊNCIA da aluna representa (voz de professor), para indicadores sem "bom/ruim": above = valores subindo, below = caindo, stable = sem mudança relevante. */
  trendMeaning?: { above: string; below: string; stable: string };
  /** 26/11/2026 (ordem de Elton): indicador SEM bom/ruim no nível, mas cuja DIREÇÃO em relação ao padrão da PRÓPRIA aluna tem leitura: para que lado da mudança é bom sinal ou merece atenção (ex.: HRV subindo = bom sinal). */
  trendJudge?: { above: 'good' | 'attention'; below: 'good' | 'attention' };
  /** 26/11/2026: o que se julga é a REGULARIDADE (desvio em relação ao padrão, para os dois lados). regularWithin = média dos desvios absolutos até a qual está regular (mesma unidade do indicador). */
  regularity?: { regularWithin: number; regularMeaning: string; irregularMeaning: string };
  /** Frase do padrão de longo prazo (substitui "O seu caso mostra uma média de..."). */
  habitualTemplate?: (mean: string, n: number) => string;
}

const WATCH_FOOTER = 'Esse indicador, sozinho, não diz se você está bem ou mal: cada dado é uma parte de um todo e pode ajudar mais ou atrapalhar mais conforme o número. O que mostramos é o seu padrão de longo prazo e para onde a sua tendência aponta, lidos junto com os demais dados para montar treinos mais assertivos. Não é diagnóstico.';
const NEUTRAL_FOOTER = 'Esse indicador não é "bom" ou "ruim" por si só: o que ele mostra depende da intenção dos seus treinos e do momento da preparação, por isso é acompanhado junto com os demais.';

export const READING_CATALOG: IndicatorReading[] = [
  // ------------------------------------------------------------------ Sono e recuperação
  {
    variableId: 'workout.preSleepQuality', area: 'sleep', name: 'qualidade do sono', levelGoodWhen: 'high', trendGoodWhen: 'up',
    scaleText: 'Nesse quesito (qualidade do sono, de 1 a 5), números mais perto de 5 significam que você tende a dormir bem.',
    why: 'Dormir bem é importante para a recuperação, a prontidão e a possibilidade de evoluir: um bom sono está associado a menos risco de lesões e indica que você está suportando bem a carga de treinamento.',
    meaning: {
      good: 'Por esse parâmetro, você tem boas condições de recuperação, de prontidão para treinar e de tolerância ao esforço.',
      middle: 'Por esse parâmetro, a sua recuperação está num nível intermediário: há espaço para melhorar a prontidão e a tolerância ao esforço.',
      poor: 'Por esse parâmetro, você tem menos prontidão para treinar e menor tolerância ao esforço, e pode ter dificuldade para evoluir. Vale observar também a fadiga, o esforço percebido e a sua resposta aos treinos.',
    },
  },
  {
    variableId: 'workout.sleepInterruption', area: 'sleep', name: 'interrupções do sono', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (interrupções do sono, de 1 a 5), números mais perto de 1 significam que o seu sono quase não é interrompido; mais perto de 5, que ele é muito interrompido.',
    why: 'Um sono fragmentado costuma ser menos reparador, mesmo quando o total de horas parece suficiente, e pode reduzir a recuperação entre os treinos.',
    meaning: {
      good: 'Por esse parâmetro, o seu sono tende a ser contínuo, o que favorece a recuperação.',
      middle: 'Por esse parâmetro, o seu sono tem algumas interrupções: a recuperação pode ficar um pouco abaixo do que seria possível.',
      poor: 'Por esse parâmetro, o seu sono é bastante interrompido, o que tende a reduzir a recuperação, a prontidão e a tolerância ao esforço.',
    },
  },
  {
    variableId: 'workout.sleepDifficulty', area: 'sleep', name: 'dificuldade para pegar no sono', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (dificuldade para pegar no sono, de 1 a 5), números mais perto de 1 significam que você dorme com facilidade; mais perto de 5, que tem muita dificuldade.',
    why: 'Demorar para dormir costuma vir de estresse, excesso de estímulos à noite, treino tarde ou ansiedade, e quando se repete pode encurtar o sono e reduzir a recuperação.',
    meaning: {
      good: 'Por esse parâmetro, você pega no sono com facilidade, o que favorece a recuperação.',
      middle: 'Por esse parâmetro, às vezes você demora para dormir: vale cuidar da rotina da noite para proteger a recuperação.',
      poor: 'Por esse parâmetro, você tem bastante dificuldade para pegar no sono, o que tende a reduzir o tempo de descanso, a prontidão e a tolerância ao esforço.',
    },
  },
  // ------------------------------------------------------------------ Bem-estar
  {
    variableId: 'workout.preMentalFatigue', area: 'wellbeing', name: 'cansaço mental antes do treino', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (cansaço mental antes do treino, de 1 a 5), números mais perto de 1 significam que você chega aos treinos com a cabeça descansada; mais perto de 5, com muito cansaço mental.',
    why: 'O cansaço mental pesa na disposição e na qualidade da execução; quando se repete, costuma acompanhar sobrecarga de rotina, estresse ou recuperação insuficiente.',
    meaning: {
      good: 'Por esse parâmetro, você tem chegado aos treinos com boa disposição mental.',
      middle: 'Por esse parâmetro, você chega aos treinos com algum cansaço mental, o que pode reduzir um pouco a disposição.',
      poor: 'Por esse parâmetro, você tem chegado aos treinos com muito cansaço mental, o que costuma reduzir a disposição e a qualidade da execução.',
    },
  },
  {
    variableId: 'workout.preStressLevel', area: 'wellbeing', name: 'nível de estresse', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (nível de estresse, de 1 a 5), números mais perto de 1 significam pouco estresse; mais perto de 5, muito estresse.',
    why: 'O estresse do dia a dia soma-se ao do treino: quando fica alto por muito tempo, a recuperação e a tolerância à carga tendem a cair.',
    meaning: {
      good: 'Por esse parâmetro, o seu nível de estresse está baixo, o que favorece a recuperação e a tolerância ao treino.',
      middle: 'Por esse parâmetro, o seu estresse está num nível intermediário: vale observar como ele evolui junto com o sono e a fadiga.',
      poor: 'Por esse parâmetro, o seu estresse está alto, o que tende a reduzir a recuperação e a tolerância à carga de treino.',
    },
  },
  {
    variableId: 'workout.stressEventFrequency', area: 'wellbeing', name: 'momentos de estresse nas últimas 24 horas', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (momentos de estresse nas últimas 24 horas, de 1 a 5), números mais perto de 1 significam poucos momentos de estresse; mais perto de 5, muitos.',
    why: 'Muitos momentos de estresse ao longo do dia indicam uma rotina mais pesada, que tende a competir com a recuperação.',
    meaning: {
      good: 'Por esse parâmetro, o seu dia a dia tem tido poucos momentos de estresse.',
      middle: 'Por esse parâmetro, o seu dia a dia tem alguns momentos de estresse, num nível intermediário.',
      poor: 'Por esse parâmetro, o seu dia a dia tem tido muitos momentos de estresse, o que tende a competir com a sua recuperação.',
    },
  },
  {
    variableId: 'workout.preMotivation', area: 'wellbeing', name: 'vontade de treinar', levelGoodWhen: 'high', trendGoodWhen: 'up',
    scaleText: 'Nesse quesito (vontade de treinar, de 1 a 5), números mais perto de 5 significam muita vontade de treinar; mais perto de 1, pouca.',
    why: 'A motivação sustenta a constância, e uma queda prolongada pode acompanhar fadiga, sobrecarga ou mudanças na rotina, entre outras causas.',
    meaning: {
      good: 'Por esse parâmetro, você está com boa vontade de treinar, o que ajuda a manter a constância.',
      middle: 'Por esse parâmetro, a sua vontade de treinar está num nível intermediário.',
      poor: 'Por esse parâmetro, a sua vontade de treinar está baixa, o que pode acompanhar cansaço, sobrecarga ou mudanças na rotina e merece atenção.',
    },
  },
  // ------------------------------------------------------------------ Resposta à carga
  {
    variableId: 'workout.prePhysicalFatigue', area: 'wellbeing', name: 'cansaço físico antes do treino', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (cansaço físico antes do treino, de 1 a 5), números mais perto de 1 significam que você chega aos treinos com o corpo descansado; mais perto de 5, com muito cansaço.',
    why: 'Chegar com cansaço aos treinos, de forma repetida, costuma indicar recuperação insuficiente entre as sessões e pode aumentar o risco de lesões.',
    meaning: {
      good: 'Por esse parâmetro, você tem chegado aos treinos com o corpo bem recuperado, o que indica boa tolerância à carga.',
      middle: 'Por esse parâmetro, você chega aos treinos com algum cansaço físico: a recuperação entre as sessões está num nível intermediário.',
      poor: 'Por esse parâmetro, você tem chegado aos treinos com muito cansaço físico, o que sugere recuperação insuficiente entre as sessões.',
    },
  },
  {
    variableId: 'workout.postPhysicalFatigue', area: 'load', name: 'cansaço físico provocado pelo treino', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (cansaço físico provocado pelo treino, de 1 a 5), números mais perto de 5 significam que o treino te deixou com muito cansaço.',
    why: 'Mostra o quanto cada treino pesa no seu corpo; é esperado variar com a intensidade e a duração prescritas.',
    meaning: {
      good: 'Por esse parâmetro, os treinos têm te deixado pouco cansaço físico, o que indica que você está suportando bem a carga.',
      middle: 'Por esse parâmetro, os treinos têm deixado um cansaço físico moderado: vale cuidar da recuperação entre as sessões.',
      poor: 'Por esse parâmetro, os treinos têm te deixado muito cansaço físico, sinal de que a carga está pesando.',
    },
  },
  {
    variableId: 'workout.perceivedEffort', area: 'load', name: 'esforço percebido', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (esforço percebido, de 1 a 10), números mais perto de 10 significam treinos sentidos como muito difíceis; mais perto de 1, muito leves.',
    why: 'É a sua leitura do esforço de cada treino e, junto com o tempo de treino, compõe a carga interna que usamos para acompanhar a sua resposta ao treinamento. Quem está começando, por ter menor capacidade física, costuma perceber os treinos com esforço maior.',
    meaning: { neutral: NEUTRAL_FOOTER },
    positionMeaning: {
      high: 'Perceber os treinos quase sempre com esforço alto pode indicar boa tolerância ao esforço, mas também que a intensidade está sempre muito forte, o que pode comprometer o seu desenvolvimento no médio e no longo prazo, aumentar o risco de lesões e até levar ao abandono dos treinos.',
      middle: 'Perceber os treinos com esforço intermediário, variando conforme a intenção de cada sessão, é esperado numa preparação que alterna treinos leves, moderados e intensos.',
      low: 'Perceber os treinos quase sempre com esforço baixo pode indicar boa tolerância ao esforço ou treinos mais leves, o que é esperado em fases de base e de recuperação; vale ler junto com o ritmo e com a evolução dos seus treinos.',
    },
    relativeChange: true,
  },
  {
    variableId: 'workout.postMentalFatigue', area: 'load', name: 'cansaço mental provocado pelo treino', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (cansaço mental provocado pelo treino, de 1 a 5), números mais perto de 5 significam que o treino te cansou muito mentalmente; mais perto de 1, muito pouco.',
    why: 'Mostra o quanto o treino exige da sua cabeça, além do corpo.',
    meaning: {
      good: 'Por esse parâmetro, os treinos têm te cansado pouco mentalmente, o que favorece a constância.',
      middle: 'Por esse parâmetro, os treinos têm exigido um tanto da sua cabeça.',
      poor: 'Por esse parâmetro, os treinos têm te cansado muito mentalmente, o que pode pesar na vontade de treinar.',
    },
  },
  {
    variableId: 'workout.emotionalExperienceDuring', area: 'load', name: 'experiência emocional durante o treino', levelGoodWhen: 'high', trendGoodWhen: 'up',
    scaleText: 'Nesse quesito (experiência emocional durante o treino, de 1 a 5), números mais perto de 5 significam que você se sentiu muito bem durante o treino; mais perto de 1, muito mal.',
    why: 'Treinar com prazer sustenta a constância; treinos vividos como ruins, repetidamente, podem afastar você da rotina.',
    meaning: {
      good: 'Por esse parâmetro, você tem vivido os treinos de forma positiva, o que favorece a constância.',
      middle: 'Por esse parâmetro, a sua experiência durante os treinos é mista: há treinos bons e treinos mais difíceis emocionalmente.',
      poor: 'Por esse parâmetro, você tem se sentido mal durante os treinos, o que costuma vir junto com menos vontade de treinar e pior desempenho e merece atenção.',
    },
  },
  {
    variableId: 'workout.mentalStateChangePrePost', area: 'load', name: 'mudança do estado mental com o treino', levelGoodWhen: 'high', trendGoodWhen: 'up', centered: true,
    levelHeadline: { good: 'o treino está te trazendo melhora emocional.', middle: 'o seu estado emocional tem ficado estável com o treino.', poor: 'o seu estado emocional tem piorado com o treino.' },
    scaleText: 'Nesse quesito (mudança do estado mental antes × depois do treino, de 1 a 5), 3 significa que você terminou como começou; mais perto de 5, que o treino te deixou muito melhor; mais perto de 1, muito pior.',
    why: 'Mostra se o treino está te fazendo bem do ponto de vista mental.',
    meaning: {
      good: 'Notas 4 e 5 mostram melhora: o treino tem te deixado melhor do que você chegou, o que favorece a constância.',
      middle: 'Nota 3 mostra estabilidade: você tem terminado os treinos parecido com como começou.',
      poor: 'Notas 1 e 2 mostram piora: você tem saído dos treinos pior do que chegou, o que costuma acompanhar sobrecarga e merece atenção.',
    },
  },
  {
    variableId: 'activity.avgHeartRateBpm', area: 'load', name: 'frequência cardíaca média dos treinos', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (frequência cardíaca média de cada atividade, em bpm), números maiores significam que o coração trabalhou mais naquele treino.',
    why: 'Mostra a resposta do coração aos treinos. Muda com a intensidade, o calor, o sono e o tipo de treino: escolha a modalidade para comparar treinos parecidos.',
    meaning: {}, relativeChange: true,
    phrases: { above: 'frequência cardíaca mais alta nos treinos', below: 'frequência cardíaca mais baixa nos treinos' },
  },
  {
    variableId: 'workout.sessionInternalLoad', area: 'load', name: 'carga de cada treino', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (carga de cada treino, esforço percebido × minutos, em UA), números maiores significam treinos que pesaram mais.',
    why: 'Mostra o peso de cada sessão específica.',
    meaning: {}, relativeChange: true,
    phrases: { above: 'aumento da carga por treino', below: 'redução da carga por treino' },
  },
  {
    variableId: 'workout.weeklyInternalLoad', area: 'load', name: 'carga acumulada por semana', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (carga acumulada por semana, em UA), números maiores significam semanas que pesaram mais.',
    why: 'Mostra a tendência semanal do que o seu corpo recebeu.',
    meaning: {}, relativeChange: true, weekly: { unitLabel: 'semana' },
    phrases: { above: 'aumento da carga semanal', below: 'redução da carga semanal' },
    habitualTemplate: (mean, n) => `A sua carga costuma ficar em torno de ${mean} por semana (${n} semanas completas desde 01/08/2026).`,
  },
  {
    variableId: 'training.acwr', area: 'load', name: 'relação entre o volume recente e o seu hábito', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (relação entre o volume dos últimos 28 dias e o dos últimos 42 dias), 1,0 significa volume recente igual ao seu hábito; acima, mais volume que o hábito; abaixo, menos.',
    why: 'Mostra se você está correndo mais ou menos do que está acostumada.',
    meaning: {}, relativeChange: true, weekly: { unitLabel: 'semana' },
    phrases: { above: 'volume recente acima do hábito', below: 'volume recente abaixo do hábito' },
  },
  {
    variableId: VOLUME_INCREASE_ID, area: 'load', name: 'aumento semanal do volume', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (aumento semanal do volume realizado, em %), números positivos significam que você correu mais que na semana anterior; negativos, menos.',
    why: 'Mostra o tamanho dos saltos de volume de uma semana para a outra.',
    meaning: {}, relativeChange: false, weekly: { unitLabel: 'semana' },
    phrases: { above: 'aumentos maiores de volume', below: 'aumentos menores ou reduções de volume' },
    habitualTemplate: (mean, n) => `Em média, o seu volume variou ${mean} de uma semana para a outra (${n} variações semanais desde 01/08/2026).`,
  },
  {
    variableId: 'checkin.weekDemandVsNormal', area: 'load', name: 'exigência da semana comparada ao seu normal', levelGoodWhen: 'low', trendGoodWhen: 'down', centered: true,
    scaleText: 'Nesse quesito (exigência da semana comparada ao seu normal, de 1 a 5), números mais perto de 5 significam semanas sentidas como bem mais exigentes que o normal.',
    why: 'Ajuda a perceber semanas mais pesadas que o habitual, que merecem mais cuidado com o descanso.',
    meaning: {
      good: 'Por esse parâmetro, as semanas têm sido sentidas como mais leves que o seu normal.',
      middle: 'Por esse parâmetro, as semanas têm exigido o seu normal.',
      poor: 'Por esse parâmetro, as semanas têm sido mais difíceis que o seu normal, o que pode gerar mais fadiga, cansaço e queda de desempenho.',
    },
  },
  // ------------------------------------------------------------------ Bem-estar e rotina: movimento do dia pelo relógio (15/11/2026)
  {
    variableId: 'wearable.dailySteps', area: 'wellbeing', name: 'passos do dia', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (passos por dia, medidos pelo seu relógio), números maiores significam mais movimento no dia.',
    why: 'Mostra o quanto você se movimenta fora dos treinos, o que também pesa na sua carga total do dia.',
    meaning: {}, phrases: { above: 'mais passos por dia', below: 'menos passos por dia' },
  },
  {
    variableId: 'wearable.dailyActiveKcal', area: 'wellbeing', name: 'calorias ativas do dia', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (calorias ativas por dia, estimadas pelo seu relógio), números maiores significam mais gasto de energia fora do repouso.',
    why: 'Ajuda a enxergar a carga total que o seu corpo recebe no dia, somando treino e rotina.',
    meaning: {}, phrases: { above: 'mais calorias ativas por dia', below: 'menos calorias ativas por dia' },
  },
  {
    variableId: 'wearable.dailyDistanceKm', area: 'wellbeing', name: 'distância do dia', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (distância por dia, medida pelo seu relógio), números maiores significam que você se deslocou mais no dia.',
    why: 'Soma treino e deslocamentos do dia a dia e mostra o seu nível de movimento.',
    meaning: {}, phrases: { above: 'mais distância por dia', below: 'menos distância por dia' },
  },
  // ------------------------------------------------------------------ Sono: horário de dormir e de acordar (relato e relógio; 15/11/2026)
  {
    variableId: 'workout.bedtimeShiftScore', area: 'sleep', regularity: { regularWithin: 1, regularMeaning: "A regularidade do horário ajuda a qualidade do sono e, com isso, a prontidão, a recuperação e a resposta aos treinos.", irregularMeaning: "A irregularidade tende a piorar a qualidade do sono e, com isso, atrapalhar a prontidão, a recuperação e a resposta aos treinos." }, name: 'horário de dormir (seu relato)', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (horário de dormir em relação ao seu habitual, de −3 a +3), números positivos significam que você foi dormir mais cedo e negativos, mais tarde; 3 é mais de 1 hora antes do habitual.',
    why: 'Mostra a regularidade do seu horário de dormir, do ponto de vista de quem relata.',
    meaning: {}, phrases: { above: 'dormir mais cedo', below: 'dormir mais tarde' },
  },
  {
    variableId: 'workout.wakeTimeShiftScore', area: 'sleep', regularity: { regularWithin: 1, regularMeaning: "A regularidade do horário ajuda a qualidade do sono e, com isso, a prontidão, a recuperação e a resposta aos treinos.", irregularMeaning: "A irregularidade tende a piorar a qualidade do sono e, com isso, atrapalhar a prontidão, a recuperação e a resposta aos treinos." }, name: 'horário de acordar (seu relato)', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (horário de acordar em relação ao seu habitual, de −3 a +3), números positivos significam que você acordou mais cedo e negativos, mais tarde; 3 é mais de 1 hora antes do habitual.',
    why: 'Mostra a regularidade do seu horário de acordar, do ponto de vista de quem relata.',
    meaning: {}, phrases: { above: 'acordar mais cedo', below: 'acordar mais tarde' },
  },
  {
    variableId: 'wearable.bedtimeDeviationMin', area: 'sleep', regularity: { regularWithin: 30, regularMeaning: "A regularidade do horário ajuda a qualidade do sono e, com isso, a prontidão, a recuperação e a resposta aos treinos.", irregularMeaning: "A irregularidade tende a piorar a qualidade do sono e, com isso, atrapalhar a prontidão, a recuperação e a resposta aos treinos." }, name: 'horário de dormir (relógio)', levelGoodWhen: null, trendGoodWhen: null, wearable: true,
    scaleText: 'Nesse quesito (horário de dormir em relação ao seu padrão, medido pelo relógio, em minutos), números positivos significam que você dormiu mais cedo que o seu padrão e negativos, mais tarde.',
    why: 'Mostra, com precisão, a regularidade do seu horário de dormir.',
    meaning: {}, phrases: { above: 'dormir mais cedo', below: 'dormir mais tarde' },
  },
  {
    variableId: 'wearable.wakeDeviationMin', area: 'sleep', regularity: { regularWithin: 30, regularMeaning: "A regularidade do horário ajuda a qualidade do sono e, com isso, a prontidão, a recuperação e a resposta aos treinos.", irregularMeaning: "A irregularidade tende a piorar a qualidade do sono e, com isso, atrapalhar a prontidão, a recuperação e a resposta aos treinos." }, name: 'horário de acordar (relógio)', levelGoodWhen: null, trendGoodWhen: null, wearable: true,
    scaleText: 'Nesse quesito (horário de acordar em relação ao seu padrão, medido pelo relógio, em minutos), números positivos significam que você acordou mais cedo que o seu padrão e negativos, mais tarde.',
    why: 'Mostra, com precisão, a regularidade do seu horário de acordar.',
    meaning: {}, phrases: { above: 'acordar mais cedo', below: 'acordar mais tarde' },
  },
  {
    variableId: 'checkin.bodyResponseVsNormal', area: 'wellbeing', name: 'resposta do corpo comparada ao seu normal', levelGoodWhen: 'high', trendGoodWhen: 'up', centered: true,
    scaleText: 'Nesse quesito (resposta do corpo comparada ao seu normal, de 1 a 5), 3 significa dentro do normal; mais perto de 5, muito melhor que o normal; mais perto de 1, muito pior.',
    why: 'É a sua leitura da semana sobre como o corpo respondeu aos treinos.',
    meaning: {
      good: 'Por esse parâmetro, o seu corpo vem respondendo melhor que o seu normal, sinal de boa adaptação.',
      middle: 'Por esse parâmetro, o seu corpo vem respondendo dentro do seu normal.',
      poor: 'Por esse parâmetro, o seu corpo vem respondendo pior que o seu normal, o que costuma acompanhar sobrecarga ou recuperação insuficiente e merece atenção.',
    },
  },
  {
    variableId: 'checkin.postWeekMotivation', area: 'wellbeing', name: 'vontade de continuar treinando', levelGoodWhen: 'high', trendGoodWhen: 'up',
    scaleText: 'Nesse quesito (vontade de continuar treinando no fim da semana, de 1 a 5), números mais perto de 5 significam muita vontade; mais perto de 1, pouca.',
    why: 'A vontade de seguir treinando sustenta a constância e costuma cair quando a carga ou a rotina pesam demais.',
    meaning: {
      good: 'Por esse parâmetro, você termina as semanas com vontade de continuar, o que sustenta a constância.',
      middle: 'Por esse parâmetro, a sua vontade de continuar ao fim da semana está num nível intermediário.',
      poor: 'Por esse parâmetro, você tem terminado as semanas com pouca vontade de continuar, o que pode acompanhar cansaço, sobrecarga ou mudanças na rotina e merece atenção.',
    },
  },
  {
    variableId: 'workout.sleepDurationHoursEstimate', area: 'sleep', trendJudge: { above: 'good', below: 'attention' }, name: 'duração estimada do sono', levelGoodWhen: null, trendGoodWhen: null, relativeChange: true,
    scaleText: 'Nesse quesito (duração estimada do sono, em horas), números maiores significam noites mais longas.',
    why: 'É a sua estimativa de quanto você dormiu; o relógio, quando existe, mede com mais precisão.',
    meaning: {}, phrases: { above: 'noites mais longas', below: 'noites mais curtas' },
  },
  {
    variableId: 'wearable.sleepLightMin', area: 'sleep', name: 'sono leve (relógio)', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (sono leve, estimado pelo relógio), números maiores significam mais tempo em sono leve na noite.',
    why: 'Faz parte da arquitetura do sono; as fases são estimativas do relógio.',
    meaning: {}, phrases: { above: 'mais sono leve', below: 'menos sono leve' },
  },
  {
    variableId: 'wearable.sleepScore', area: 'sleep', trendJudge: { above: 'good', below: 'attention' }, name: 'pontuação do sono (relógio)', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (pontuação do sono calculada pelo fabricante do relógio, de 0 a 100), números maiores significam uma pontuação maior na escala daquela marca.',
    why: 'É a pontuação do fabricante, não uma medida do Panzeri Run; cada marca calcula a sua.',
    meaning: {}, phrases: { above: 'pontuação do sono mais alta', below: 'pontuação do sono mais baixa' },
  },
  // ------------------------------------------------------------------ Dor (leitura por endpoint próprio; 0 = sem dor, treino sem feedback também vale 0)
  {
    variableId: 'pain.perWorkout', area: 'load', virtual: true, name: 'dor por treino', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (dor por treino, de 0 a 10), 0 significa sem dor, 1 dor muito leve e 10 dor extremamente forte. Até 30/11/2026 a dor era marcada como leve, moderada ou forte; essas respostas foram convertidas em 3, 5 e 8.',
    why: 'Dor é um dos sinais mais importantes que acompanhamos: dor que se repete ou aumenta pesa nas nossas decisões.',
    meaning: {
      good: 'Por esse parâmetro, você tem treinado sem dor ou com dor mínima, o que indica boa tolerância à carga.',
      middle: 'Por esse parâmetro, você tem relatado dor leve ou moderada em alguns treinos: vale acompanhar se ela se repete.',
      poor: 'Por esse parâmetro, a dor tem aparecido com frequência ou forte nos seus treinos, o que costuma estar ligado a pior desempenho e a maior risco de lesão e merece atenção.',
    },
  },
  {
    variableId: 'pain.reports', area: 'load', virtual: true, name: 'relatos de dor', levelGoodWhen: 'low', trendGoodWhen: 'down',
    scaleText: 'Nesse quesito (intensidade dos relatos de dor, de 1 a 10), números maiores significam dor mais intensa.',
    why: 'Mostra a intensidade da dor que você relatou em "Relatar dor".',
    meaning: {
      good: 'Por esse parâmetro, os seus relatos de dor são de intensidade baixa.',
      middle: 'Por esse parâmetro, os seus relatos de dor são de intensidade moderada.',
      poor: 'Por esse parâmetro, os seus relatos de dor são de intensidade alta, o que pede atenção.',
    },
  },
  // ------------------------------------------------------------------ Aderência
  {
    variableId: 'training.adherencePercent', area: 'adherence', name: 'aderência semanal', levelGoodWhen: 'high', trendGoodWhen: 'up',
    scaleText: 'Nesse quesito (aderência semanal, de 0% a 100%), números mais perto de 100% significam que você tem feito a maior parte dos treinos registrados.',
    why: 'A constância é um dos principais motores da evolução: treinar com regularidade permite que o corpo se adapte de forma segura.',
    meaning: {
      good: 'Por esse parâmetro, você tem sido constante nos treinos, o que favorece a adaptação e a evolução.',
      middle: 'Por esse parâmetro, a sua constância está num nível intermediário: há espaço para consolidar a rotina de treinos.',
      poor: 'Por esse parâmetro, a sua constância tem sido baixa, o que dificulta a adaptação e a evolução; vale entender o que tem atrapalhado a rotina.',
    },
  },
  {
    variableId: 'execution.timeInBandPct', area: 'adherence', name: 'tempo dentro da faixa de ritmo prescrita', levelGoodWhen: 'high', trendGoodWhen: 'up',
    scaleText: 'Nesse quesito (tempo dentro da faixa de ritmo prescrita, de 0% a 100%), números mais perto de 100% significam que você correu quase todo o tempo no ritmo pedido.',
    why: 'Correr no ritmo prescrito é o que dá ao treino o estímulo planejado: nem de menos, nem de mais.',
    meaning: {
      good: 'Por esse parâmetro, você tem executado os treinos de forma fiel ao ritmo prescrito.',
      middle: 'Por esse parâmetro, você tem ficado parte do tempo dentro do ritmo prescrito e parte fora.',
      poor: 'Por esse parâmetro, você tem passado pouco tempo dentro do ritmo prescrito, o que muda o estímulo que o treino pretendia dar.',
    },
  },
  // ------------------------------------------------------------------ Treinamento
  {
    variableId: 'training.volumeCompletedTotalKm', area: 'training', name: 'volume semanal realizado', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (volume semanal realizado, em quilômetros), números maiores significam mais quilômetros percorridos na semana.',
    why: 'Em geral, correr mais quilômetros por semana tende a levar a melhores resultados, mas também pode trazer maior risco de lesões e de sobrecarga. Mostramos o seu padrão e a sua tendência.',
    meaning: {},
    relativeChange: true,
    weekly: { unitLabel: 'semana' },
    phrases: { above: 'aumento do volume', below: 'redução do volume' },
    habitualTemplate: (mean, n) => `A sua tendência de longo prazo é de cerca de ${mean} de volume por semana (${n} semanas completas desde 01/08/2026).`,
  },
  {
    variableId: 'training.volumePrescribedKm', area: 'training', name: 'volume semanal prescrito', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (volume semanal prescrito, em quilômetros), números maiores significam que o seu programa pediu mais quilômetros na semana.',
    why: 'É o que o programa pediu, não o que você fez: as mudanças aqui vêm das decisões do programa. Não qualificamos o volume: mostramos o padrão e a tendência.',
    meaning: {}, relativeChange: true, weekly: { unitLabel: 'semana' },
    phrases: { above: 'aumento do volume prescrito', below: 'redução do volume prescrito' },
    habitualTemplate: (mean, n) => `O seu programa tem pedido cerca de ${mean} por semana (${n} semanas completas desde 01/08/2026).`,
  },
  {
    variableId: 'training.volumeRatioCompletedPrescribed', area: 'training', name: 'realizado em relação ao prescrito', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (realizado em relação ao prescrito, em %), 100% significa que você fez exatamente o volume prescrito; mais que isso, mais do que o prescrito; menos, menos do que o prescrito.',
    why: 'Mostra o quanto o que você fez se aproximou do que o programa pediu, semana a semana. Não qualifica: o que importa é o seu padrão e para onde a tendência aponta.',
    meaning: {}, relativeChange: true, weekly: { unitLabel: 'semana' },
    phrases: { above: 'realizado mais acima do prescrito', below: 'realizado mais abaixo do prescrito' },
    habitualTemplate: (mean, n) => `Em média, você realizou ${mean} do volume prescrito (${n} semanas completas desde 01/08/2026).`,
  },
  {
    variableId: 'training.volumeExtraKm', area: 'training', hiddenFromAreaGuide: true, name: 'volume extra semanal', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (volume extra semanal, em quilômetros), números maiores significam mais quilômetros feitos por iniciativa sua, além do prescrito.',
    why: 'Mostra o quanto você correu além do que o programa pediu. Não qualificamos: mostramos o padrão e a tendência.',
    meaning: {}, relativeChange: true, weekly: { unitLabel: 'semana' },
    phrases: { above: 'aumento dos quilômetros extras', below: 'redução dos quilômetros extras' },
    habitualTemplate: (mean, n) => `Nas semanas em que fez extras, você correu cerca de ${mean} além do prescrito (${n} semanas desde 01/08/2026).`,
  },
  {
    variableId: 'activity.avgPaceSecondsKm', area: 'training', name: 'ritmo médio', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (ritmo médio, em minutos por quilômetro), números menores significam ritmo mais rápido; maiores, mais lento.',
    why: 'Mostramos apenas a métrica e a tendência, sem avaliar capacidade: o ritmo médio depende do tipo de treino do dia (leve, longo ou intenso). Com o passar do tempo é natural que a média fique mais rápida, mas isso acontece principalmente no longo prazo.',
    meaning: {},
    relativeChange: true,
    phrases: { above: 'ritmo médio mais lento', below: 'ritmo médio mais rápido' },
  },
  {
    variableId: 'activity.cadenceAvg', area: 'training', name: 'cadência', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (cadência, em passos por minuto), números maiores significam mais passos por minuto.',
    why: 'Mostramos apenas a métrica e a tendência: não existe uma cadência certa, ela varia com as características físicas, o ritmo e o terreno.',
    meaning: {}, relativeChange: true,
    phrases: { above: 'aumento da cadência', below: 'redução da cadência' },
  },
  {
    variableId: 'execution.timeInBandPct', area: 'training', name: 'tempo dentro da faixa de ritmo prescrita', levelGoodWhen: null, trendGoodWhen: null,
    scaleText: 'Nesse quesito (tempo dentro da faixa de ritmo prescrita, em %), 100% significa que todo o tempo observável do treino ficou dentro da faixa prescrita.',
    why: 'Mostra como você seguiu a prescrição durante o treino, e não só no ritmo médio.',
    meaning: {}, relativeChange: true,
    phrases: { above: 'mais tempo dentro da faixa', below: 'menos tempo dentro da faixa' },
  },
  // ------------------------------------------------------------------ Sono e recuperação medidos pelo RELÓGIO (14/11/2026: números objetivos + a nossa matemática; só tendência, sem julgar o nível)
  {
    variableId: 'wearable.sleepDurationMin', area: 'sleep', trendJudge: { above: 'good', below: 'attention' }, name: 'tempo total de sono (relógio)', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (tempo total de sono medido pelo relógio, em horas), números maiores significam mais horas dormidas por noite.',
    why: 'O tempo de sono é a base da recuperação entre os treinos. O relógio estima esse tempo, então usamos o seu próprio padrão como referência.',
    meaning: { neutral: WATCH_FOOTER }, phrases: { above: 'aumento do tempo de sono', below: 'queda do tempo de sono' },
  },
  {
    variableId: 'wearable.sleepDeepMin', area: 'sleep', name: 'sono profundo (relógio)', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (sono profundo estimado pelo relógio, em horas), números maiores significam mais tempo na fase mais restauradora do sono.',
    why: 'O sono profundo está associado à recuperação física. As fases do sono são estimativas do aparelho, não medidas clínicas, e variam entre marcas.',
    meaning: { neutral: WATCH_FOOTER }, phrases: { above: 'aumento do sono profundo', below: 'queda do sono profundo' },
  },
  {
    variableId: 'wearable.sleepRemMin', area: 'sleep', name: 'sono REM (relógio)', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (sono REM estimado pelo relógio, em horas), números maiores significam mais tempo na fase do sono ligada à recuperação mental e ao aprendizado.',
    why: 'O sono REM está associado à recuperação mental e emocional. As fases do sono são estimativas do aparelho, não medidas clínicas, e variam entre marcas.',
    meaning: { neutral: WATCH_FOOTER }, phrases: { above: 'aumento do sono REM', below: 'queda do sono REM' },
  },
  {
    variableId: 'wearable.hrvLastNightAvg', area: 'sleep', trendJudge: { above: 'good', below: 'attention' }, name: 'variabilidade da frequência cardíaca (HRV) da noite', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (variabilidade da frequência cardíaca, HRV, medida pelo relógio durante a noite), a unidade e o método dependem do aparelho, por isso só comparamos com o seu próprio padrão.',
    why: 'A HRV mostra o quanto o intervalo entre os batimentos varia. Em geral, valores acima do seu normal costumam acompanhar boa recuperação, e valores abaixo podem acompanhar cansaço, estresse ou sono ruim, entre outras causas.',
    meaning: { neutral: WATCH_FOOTER }, phrases: { above: 'aumento da HRV', below: 'queda da HRV' },
  },
  {
    variableId: 'wearable.restingHeartRateBpm', area: 'sleep', trendJudge: { above: 'attention', below: 'good' }, name: 'frequência cardíaca de repouso (relógio)', levelGoodWhen: null, trendGoodWhen: null, wearable: true, relativeChange: true,
    scaleText: 'Nesse quesito (frequência cardíaca de repouso medida pelo relógio, em batimentos por minuto), números menores significam um coração batendo mais devagar em repouso.',
    why: 'Em geral, a frequência de repouso cai com o melhor condicionamento e com boa recuperação; valores acima do seu normal podem acompanhar cansaço, estresse ou sono ruim, entre outras causas.',
    meaning: { neutral: WATCH_FOOTER }, phrases: { above: 'aumento da frequência de repouso', below: 'queda da frequência de repouso' },
  },
];

// "O que isso indica" para os indicadores SEM bom/ruim (14/11/2026, ordem de Elton: o Panzeri Run é o professor da aluna e diz o que a tendência dela representa; não explica a conta). Rascunho a revisar.
// Sem causa direta e sem diagnóstico: "pode refletir", "costuma acompanhar".
const TREND_MEANING: Record<string, { above: string; below: string; stable: string }> = {
  'workout.perceivedEffort': {
    above: 'Nas últimas semanas você vem percebendo os treinos mais pesados do que o seu habitual: pode ser uma fase de carga maior, mais cansaço ou menos recuperação entre os treinos.',
    below: 'Nas últimas semanas você vem percebendo os treinos mais leves do que o seu habitual: pode ser uma fase de base ou de recuperação, ou o corpo se adaptando ao treino.',
    stable: 'A sua percepção de esforço está estável: os treinos vêm sendo sentidos de forma parecida com o seu habitual.',
  },
  'workout.postPhysicalFatigue': {
    above: 'Os treinos vêm deixando você com mais cansaço do que o habitual: acompanhe junto com o sono e o esforço percebido.',
    below: 'Os treinos vêm deixando você com menos cansaço do que o habitual.',
    stable: 'O cansaço que os treinos deixam está estável, parecido com o seu habitual.',
  },
  'checkin.weekDemandVsNormal': {
    above: 'As suas semanas vêm parecendo mais exigentes do que o normal: vale cuidar do descanso.',
    below: 'As suas semanas vêm parecendo menos exigentes do que o normal.',
    stable: 'A exigência das suas semanas está estável, parecida com o seu normal.',
  },
  'training.volumeCompletedTotalKm': {
    above: 'O seu volume semanal vem aumentando. Em geral, correr mais quilômetros tende a levar a melhores resultados, mas também aumenta o risco de lesões e de sobrecarga: vale cuidar da recuperação e do sono.',
    below: 'O seu volume semanal vem diminuindo. Menos quilômetros reduzem a sobrecarga; se isso se mantiver por muito tempo, tende a levar a menos ganho de resultado.',
    stable: 'O seu volume semanal está estável: você vem mantendo o mesmo padrão de carga, o que dá tempo para o corpo se adaptar.',
  },
  'training.volumePrescribedKm': {
    above: 'O programa vem pedindo mais quilômetros por semana: a carga prescrita está subindo.',
    below: 'O programa vem pedindo menos quilômetros por semana: a carga prescrita está caindo, como acontece em semanas de ajuste ou descanso.',
    stable: 'O programa vem pedindo um volume estável por semana.',
  },
  'training.volumeRatioCompletedPrescribed': {
    above: 'Você vem fazendo uma parte maior do volume prescrito, ou até passando dele.',
    below: 'Você vem fazendo uma parte menor do volume prescrito. Se foi por imprevisto, tudo bem; se foi por cansaço ou dor, conte no feedback do treino.',
    stable: 'Você vem mantendo a mesma relação entre o que faz e o que o programa pede.',
  },
  'training.volumeExtraKm': {
    above: 'Você vem fazendo cada vez mais quilômetros por iniciativa própria, além do prescrito: isso soma carga e pede atenção à recuperação.',
    below: 'Você vem fazendo menos quilômetros extras do que antes.',
    stable: 'Os seus quilômetros extras estão estáveis.',
  },
  'activity.avgPaceSecondsKm': {
    above: 'O seu ritmo médio vem ficando mais lento. Isso pode refletir mais treinos leves, calor, cansaço ou uma fase de base: o ritmo médio depende do tipo de treino do dia.',
    below: 'O seu ritmo médio vem ficando mais rápido. É natural que a média melhore com o passar do tempo, e isso aparece principalmente no longo prazo.',
    stable: 'O seu ritmo médio está estável. É natural: a média costuma ficar mais rápida com o passar do tempo, principalmente no longo prazo.',
  },
  'wearable.sleepDurationMin': {
    above: 'Você vem dormindo mais horas por noite do que o seu habitual. Em geral, mais tempo de sono favorece a recuperação.',
    below: 'Você vem dormindo menos horas por noite do que o seu habitual. Em geral, dormir menos reduz a recuperação e a prontidão para treinar.',
    stable: 'O seu tempo de sono está estável, parecido com o seu habitual.',
  },
  'wearable.sleepDeepMin': {
    above: 'Você vem tendo mais sono profundo do que o seu habitual, fase ligada à recuperação física.',
    below: 'Você vem tendo menos sono profundo do que o seu habitual, fase ligada à recuperação física.',
    stable: 'O seu sono profundo está estável, parecido com o seu habitual.',
  },
  'wearable.sleepRemMin': {
    above: 'Você vem tendo mais sono REM do que o seu habitual, fase ligada à recuperação mental.',
    below: 'Você vem tendo menos sono REM do que o seu habitual, fase ligada à recuperação mental.',
    stable: 'O seu sono REM está estável, parecido com o seu habitual.',
  },
  'wearable.sleepScore': {
    above: 'A pontuação do seu sono vem subindo em relação ao seu padrão, sinal de que o descanso está melhorando.',
    below: 'A pontuação do seu sono vem caindo em relação ao seu padrão: um descanso pior pode reduzir a prontidão e a recuperação.',
    stable: 'A pontuação do seu sono está estável, parecida com o seu padrão.',
  },
  'workout.sleepDurationHoursEstimate': {
    above: 'Você vem dormindo mais horas do que o seu habitual. Em geral, mais tempo de sono favorece a recuperação.',
    below: 'Você vem dormindo menos horas do que o seu habitual. Em geral, dormir menos reduz a recuperação e a prontidão para treinar.',
    stable: 'A sua duração de sono está estável, parecida com o seu habitual.',
  },
  'wearable.hrvLastNightAvg': {
    above: 'A sua HRV está acima do seu normal, o que costuma acompanhar boa recuperação.',
    below: 'A sua HRV está abaixo do seu normal, o que pode acompanhar cansaço, estresse ou sono ruim.',
    stable: 'A sua HRV está estável, parecida com o seu normal.',
  },
  'activity.avgHeartRateBpm': {
    above: 'A sua frequência cardíaca nos treinos subiu: o coração está sendo mais exigido, o que pode vir de treinos mais intensos, calor, pouco sono ou cansaço.',
    below: 'A sua frequência cardíaca nos treinos caiu: pode ser sinal de adaptação (o coração trabalhando menos para o mesmo treino) ou de treinos mais leves.',
    stable: 'A sua frequência cardíaca nos treinos está estável: o coração vem respondendo como de costume.',
  },
  'wearable.restingHeartRateBpm': {
    above: 'A sua frequência cardíaca de repouso está acima do seu normal, o que pode acompanhar cansaço, estresse ou sono ruim.',
    below: 'A sua frequência cardíaca de repouso está abaixo do seu normal, o que costuma acompanhar boa recuperação e melhor condicionamento.',
    stable: 'A sua frequência cardíaca de repouso está estável, parecida com o seu normal.',
  },
};
for (const entry of READING_CATALOG) entry.trendMeaning = TREND_MEANING[entry.variableId];

// Texto fixo de cada GRANDE ÁREA (14/11/2026, desenho de Elton: "O que é?" e "Como interpretar?"). Rascunho a revisar.
export const AREA_INFO: Record<AreaId, { whatIs: string; howToRead: string }> = {
  training: {
    whatIs: 'Aqui você acompanha a evolução do seu treinamento: quantos quilômetros você corre por semana, quanto o seu programa pediu, quanto do prescrito você realizou e como está o seu ritmo médio.',
    howToRead: 'Em volume e ritmo o que importa é a direção. Veja se o seu volume vem subindo, estável ou caindo, e se o seu ritmo médio vem ficando mais rápido ou mais lento ao longo das semanas. Lembre que o ritmo médio muda devagar, principalmente no longo prazo.',
  },
  load: {
    whatIs: 'Resposta à carga mostra como o seu corpo reage ao treino: o cansaço com que você chega aos treinos, o que cada treino te deixa, o esforço que você percebe e o quanto as suas semanas parecem exigentes.',
    howToRead: 'O cansaço antes do treino é melhor quanto menor. O esforço percebido, o cansaço depois do treino e a exigência da semana dependem do que foi prescrito: olhe a direção e o conjunto, e não um número só.',
  },
  sleep: {
    whatIs: 'Sono e recuperação reúne como você dorme, do seu ponto de vista (qualidade, interrupções e dificuldade para pegar no sono), e o que o seu relógio mede (tempo de sono, sono profundo, REM, variabilidade da frequência cardíaca e frequência de repouso).',
    howToRead: 'Nos itens que você informa, a escala mostra qual lado é melhor. Nos itens do relógio, o que importa é o seu padrão e a direção da tendência: cada pessoa tem o seu normal, e mudanças em relação a ele são o que contam.',
  },
  wellbeing: {
    whatIs: 'Bem-estar reúne o que você sente no dia a dia e que pesa na sua recuperação e na sua constância: cansaço mental, estresse e vontade de treinar.',
    howToRead: 'Em cansaço mental e estresse, números menores são melhores; em vontade de treinar, números maiores são melhores. Compare a sua média com a escala e veja para onde a tendência aponta.',
  },
  adherence: {
    whatIs: 'Aderência mostra a sua constância nos treinos e o quanto você tem seguido o ritmo prescrito quando corre.',
    howToRead: 'Quanto mais perto de 100%, mais você tem feito do que foi proposto. Veja se a sua constância está estável ou mudando, e lembre que ficar fora da faixa de ritmo nem sempre é falha: terreno, calor e cansaço influenciam.',
  },
};

export interface AreaReading {
  id: AreaId;
  title: string;
  /** Texto da síntese conforme o predomínio: favorável / misto / atenção. Fixo, igual para todas as alunas. */
  meaning: { favorable: string; mixed: string; attention: string };
}

export const AREA_READING: AreaReading[] = [
  {
    id: 'sleep', title: 'Sono e recuperação',
    meaning: {
      favorable: 'Isso indica que o seu corpo está recuperando bem entre os treinos, o que sustenta a prontidão, a tolerância à carga e a evolução.',
      mixed: 'Isso indica que a sua recuperação está em equilíbrio: há pontos bons e pontos que merecem cuidado para não limitar a prontidão e a evolução.',
      attention: 'Isso indica que a sua recuperação está limitada: com menos descanso, a prontidão e a tolerância ao esforço tendem a cair e a evolução pode ficar mais lenta.',
    },
  },
  {
    id: 'wellbeing', title: 'Bem-estar e rotina',
    meaning: {
      favorable: 'Isso indica que a sua disposição e o seu equilíbrio emocional estão favorecendo o treino e a constância.',
      mixed: 'Isso indica que o seu bem-estar tem altos e baixos: vale acompanhar de perto para que a rotina não pese na recuperação.',
      attention: 'Isso indica que a rotina está pesando na sua disposição, o que tende a reduzir a recuperação e a constância se continuar assim.',
    },
  },
  {
    id: 'load', title: 'Resposta à carga',
    meaning: {
      favorable: 'Isso indica que o seu corpo está respondendo bem à carga de treino atual.',
      mixed: 'Isso indica que a resposta à carga está em equilíbrio, com alguns sinais de cansaço que merecem acompanhamento.',
      attention: 'Isso indica que o corpo está tendo dificuldade para se recuperar da carga atual: é um sinal para observar o descanso e como você se sente nos próximos treinos.',
    },
  },
  {
    id: 'adherence', title: 'Aderência',
    meaning: {
      favorable: 'Isso indica que você está sendo constante e fiel ao que foi prescrito, o que favorece a adaptação e a evolução.',
      mixed: 'Isso indica que a sua constância está em equilíbrio: há espaço para consolidar a rotina e a fidelidade ao prescrito.',
      attention: 'Isso indica que a constância ou a fidelidade ao prescrito estão baixas, o que dificulta a adaptação e a evolução.',
    },
  },
  {
    id: 'training', title: 'Evolução do treinamento',
    meaning: {
      favorable: 'Isso indica que a sua preparação está evoluindo de forma consistente.',
      mixed: 'Isso indica que a sua preparação segue em andamento; o que conta é a direção, junto com a intenção de cada treino.',
      attention: 'Isso indica pontos da preparação que merecem atenção; esses indicadores são lidos junto com a intenção de cada treino.',
    },
  },
];
