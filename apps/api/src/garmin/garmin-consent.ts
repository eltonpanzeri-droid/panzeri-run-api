import { extendedHistory } from '../common/extended-history';
import { ConsentCapability } from '../provider-hub/provider-connector';

// Textos de autorizacao Garmin — versao 1.2 (19/11/2026: grupo de ciclo menstrual, Women's Health API; a 1.1 de 09/11/2026 acrescentou o percurso GPS e a temperatura; a 1.0 de 08/11/2026 nao tinha nenhum dos dois). Mesmo desenho da COROS/Zepp: TRES autorizacoes INDEPENDENTES (nenhuma caixa vem marcada; nenhuma e' presumida a partir da outra):
//  1. CONEXAO (este documento): importar atividades e os grupos de saude que a aluna selecionar.
//  2. ENVIO DE TREINOS AO RELOGIO (finalidade `watch_delivery`, tela propria): opcional, depois de conectar.
//  3. ANALISE COM O ATLAS / Anthropic (finalidade `ai_external`, tela propria): opcional. Regra da Garmin (declarada na Politica, secao 5D): dados Garmin e derivados NUNCA treinam, avaliam ou
//     melhoram modelos de IA; so' resumos, so' com esta autorizacao separada e retiravel.
// Coerencia com a Politica de Privacidade (5D): ha' um grupo proprio de Percurso GPS (09/11/2026, opcional, depende de Atividades) e, desde 19/11/2026, um grupo proprio de Ciclo menstrual (agenda do ciclo; gestacao nunca e' guardada). O Starter nao traz historico: nao existe "importar atividades anteriores".
// O texto do envio de treinos foi conferido com a Training API V2 (08/11/2026): a Garmin permite criar, atualizar e APAGAR treino e agendamento. Ajustar ANTES de qualquer aluna conectar nao exige nova
// versao; depois disso, qualquer mudanca muda o hash e EXIGE nova versao.
export const GARMIN_CONSENT: ConsentCapability = {
  version: extendedHistory() ? '1.3' : '1.2',
  dateLabel: extendedHistory() ? '14/12/2026' : '19/11/2026',
  compatibleVersions: ['1.0', '1.1', '1.2', '1.3'].filter((v) => v !== (extendedHistory() ? '1.3' : '1.2')),
  title: 'Conecte sua Garmin ao Panzeri Run',
  intro: 'Conecte sua conta Garmin ao Panzeri Run para acompanhar seus treinos e sua recuperação em um só lugar.',
  sections: [
    {
      heading: null,
      paragraphs: [
        'Com sua autorização, poderemos receber as atividades registradas pelo seu relógio Garmin (como distância, duração, ritmo, frequência cardíaca, cadência, potência, elevação, temperatura, voltas e, se você marcar, o percurso GPS) e, se você marcar, dados de saúde e bem-estar (como sono, frequência cardíaca de repouso, variabilidade da frequência cardíaca, estresse, Body Battery, VO₂ máximo, peso e composição corporal, oxigenação do sangue, respiração, temperatura da pele, pressão arterial, nutrição e hidratação, passos e atividade do dia, inclusive minuto a minuto) e, se você marcar, a agenda do seu ciclo menstrual (início, duração e fase).',
        'Essas informações serão utilizadas para acompanhar sua evolução e sua recuperação, comparar os treinos planejados com os realizados e personalizar seu treinamento. Seu treinador vê no painel os dados que você autorizou. Elas não substituem avaliação médica.',
      ],
    },
    {
      heading: 'Você escolhe quais dados compartilhar',
      paragraphs: [
        'Marque abaixo apenas os grupos de dados que você quer compartilhar. O que você não marcar não será guardado nem utilizado. Na página da Garmin você também controla o que ela compartilha conosco. Nem todos os dados estarão sempre disponíveis: isso depende do seu relógio e do que a Garmin disponibilizar.',
        (extendedHistory() ? 'Chegam os dados a partir da conexão e os do último mês antes dela, que é o que a Garmin permite pedir; o que for mais antigo você pode enviar por arquivo, em “Importar histórico de treinos”.' : 'Os dados chegam a partir da conexão: a Garmin não envia o histórico de atividades anteriores a ela.') + ' O percurso GPS (trajeto e localização da atividade) só é guardado se você marcar o grupo “Percurso GPS”. O ciclo menstrual (a agenda do ciclo na Garmin: início, duração e fase) só é guardado se você marcar o grupo “Ciclo menstrual”. Os sintomas que você registra na Garmin e qualquer informação de gestação não são recebidos nem guardados.',
        'O identificador da sua conta Garmin é necessário apenas para vincular a conexão.',
      ],
    },
    {
      heading: 'O que esta autorização não inclui',
      paragraphs: [
        'Esta autorização não inclui o envio de treinos ao seu relógio nem a análise dos seus dados por inteligência artificial. Cada uma tem a sua própria autorização, opcional e separada, que você pode conceder ou não depois de conectar.',
      ],
    },
    {
      heading: 'Como seus dados são protegidos e como você controla',
      paragraphs: [
        'As credenciais de acesso à Garmin ficam guardadas de forma cifrada, e o Panzeri Run não pede a sua senha da Garmin (você entra na página da própria Garmin). A origem de cada dado é preservada. Os dados da Garmin não são vendidos nem usados para publicidade.',
        'Você pode consultar e retirar cada autorização quando quiser, desconectar sua conta e pedir a exclusão dos dados importados; ao desconectar, avisamos a Garmin para encerrar o compartilhamento. Para receber uma cópia dos seus dados da Garmin, peça por e-mail. Os detalhes estão na Política de Privacidade.',
      ],
    },
  ],
  groups: [
    { id: 'account', label: 'Identificação da conta Garmin', description: 'Identificador da conta, necessário apenas para vincular a conexão. É o mínimo para a conexão existir.', required: true, categories: ['profile'] },
    { id: 'activity', label: 'Atividades', description: 'Data e horário, tipo, distância, duração, ritmo e calorias das corridas e demais atividades.', required: false, categories: ['activity'] },
    { id: 'sensors', label: 'Frequência cardíaca, cadência, potência, elevação e temperatura', description: 'Informações registradas durante a atividade, como a dinâmica de corrida e a temperatura do ar, quando o seu relógio as medir. Depende de “Atividades”.', required: false, categories: ['activity_sensors'], requires: ['activity'] },
    { id: 'route', label: 'Percurso GPS', description: 'Trajeto e localização da atividade, quando disponíveis. Depende de “Atividades”.', required: false, categories: ['activity_route'], requires: ['activity'] },
    { id: 'sleep', label: 'Sono e recuperação', description: 'Duração e etapas do sono, horários e pontuação de sono, quando o seu relógio os medir.', required: false, categories: ['sleep'] },
    { id: 'daily', label: 'Saúde diária', description: 'Passos, distância e atividade do dia e frequência cardíaca de repouso, quando o seu relógio os medir.', required: false, categories: ['daily_activity', 'resting_heart_rate'] },
    { id: 'hrv', label: 'Variabilidade da frequência cardíaca (HRV)', description: 'HRV, quando o seu relógio a medir.', required: false, categories: ['hrv'] },
    { id: 'stress', label: 'Estresse e Body Battery', description: 'Níveis de estresse e de energia (Body Battery) ao longo do dia, quando o seu relógio os medir.', required: false, categories: ['lifestyle_load'] },
    { id: 'vo2', label: 'VO₂ máximo e idade fitness', description: 'Estimativas de VO₂ máximo (corrida e bicicleta) e de idade fitness calculadas pela Garmin, quando o seu relógio as medir.', required: false, categories: ['vo2_max'] },
    { id: 'body', label: 'Peso e composição corporal', description: 'Peso, gordura corporal, massa muscular, água e IMC que você registrou na Garmin ou que uma balança Garmin enviou.', required: false, categories: ['body_composition'] },
    { id: 'oxygen', label: 'Oxigenação do sangue (SpO₂)', description: 'Medidas de saturação de oxigênio ao longo do dia ou sob demanda, quando o seu relógio as medir.', required: false, categories: ['pulse_ox'] },
    { id: 'respiration', label: 'Respiração', description: 'Respirações por minuto ao longo do dia e as variações da respiração durante o sono, quando o seu relógio as medir.', required: false, categories: ['respiratory_rate'] },
    { id: 'skin_temp', label: 'Temperatura da pele', description: 'Desvio da temperatura da pele em relação ao seu padrão, quando o seu relógio o medir.', required: false, categories: ['skin_temperature'] },
    { id: 'snapshot', label: 'Health Snapshot', description: 'Medição de 2 minutos com frequência cardíaca, variabilidade, oxigênio, respiração e estresse, quando você a fizer no relógio.', required: false, categories: ['heart_rate'] },
    { id: 'blood_pressure', label: 'Pressão arterial', description: 'Leituras de pressão arterial (sistólica, diastólica e pulso) feitas com um aparelho Garmin ou registradas por você. É um dado de saúde sensível.', required: false, categories: ['clinical_vitals'] },
    { id: 'cycle', label: 'Ciclo menstrual (agenda do ciclo)', description: 'Início, duração e fase do seu ciclo menstrual, registrados no acompanhamento do ciclo da Garmin Connect. Dado sensível. Os sintomas e a gestação não são recebidos.', required: false, categories: ['menstrual_cycle'] },
    { id: 'nutrition', label: 'Nutrição e hidratação', description: 'Calorias, macronutrientes e alimentos que você registrou na Garmin, e a água que você registrou.', required: false, categories: ['nutrition'] },
  ],
  // Finalidades OBRIGATORIAS descritas no texto da conexao. 'ai_external', 'ai_internal', 'watch_delivery' e qualquer outra NAO estao aqui => nao autorizadas por este consentimento.
  purposes: ['history', 'tracking', 'plan_comparison', 'indicators', 'coach_view'],
  optionalPurposes: [
    {
      id: 'watch_delivery',
      label: 'Enviar meus treinos ao relógio',
      description: 'Permite que o Panzeri Run envie seus treinos de corrida programados à sua conta Garmin, para sincronização com o seu relógio. Autorização própria, separada da conexão.',
      external: false,
      changeableAfterConnect: true,
      screen: {
        version: '1.0',
        dateLabel: '08/11/2026',
        title: 'Receba seus treinos no relógio Garmin',
        paragraphs: [
          'O Panzeri Run pode enviar seus treinos de corrida programados para a sua conta Garmin, para você sincronizá-los com o relógio Garmin e acompanhar no relógio as etapas do treino, como corrida, intervalos e recuperação, conforme os recursos do seu modelo.',
          'O que é enviado é a descrição técnica do treino: nome, data, etapas (distância ou tempo) e ritmos-alvo. Não enviamos seu nome, dados de saúde, relatos seus nem comentários do treinador.',
          'Quando seu treinador atualizar uma prescrição, o Panzeri Run atualiza os treinos que já enviou e apaga os que saírem do programa. Se você retirar esta autorização, o Panzeri Run apaga do seu Garmin Connect os treinos que enviou e para de enviar.',
          'Esta autorização é opcional, separada e não é presumida a partir da conexão com a Garmin.',
        ],
        checkboxText: 'Autorizo o Panzeri Run a enviar meus treinos programados à minha conta Garmin, para sincronização com meu relógio.',
        buttonLabel: 'Autorizar envio de treinos',
      },
    },
    {
      id: 'ai_external',
      label: 'Análise com o Atlas (inteligência artificial)',
      description: 'Permite usar seus dados Garmin autorizados em análises personalizadas com o Atlas, incluindo o envio de resumos à Anthropic. Autorização própria, separada da conexão.',
      external: true,
      changeableAfterConnect: true,
      screen: {
        version: '1.1',
        dateLabel: '19/11/2026',
        title: 'Personalize seus treinos com o Atlas',
        paragraphs: [
          'O Atlas é a inteligência artificial utilizada pelo Panzeri Run para ajudar a analisar seu treinamento e orientar a personalização das próximas sessões.',
          'Com sua autorização, o Atlas poderá utilizar resumos e indicadores derivados das informações que você autorizou compartilhar da sua Garmin — treinos e as medidas dos grupos autorizados — para avaliar como você respondeu às sessões e gerar a análise ou a recomendação de treino que você pediu. Para isso, o Panzeri Run poderá transmitir esses resumos à Anthropic, empresa fornecedora da tecnologia de inteligência artificial usada pelo Atlas, o que envolve transferência internacional de dados.',
          'Se você marcou o grupo “Ciclo menstrual” na conexão, a agenda do seu ciclo, que é um dado sensível, também poderá ser usada pelo Atlas, junto com os demais dados que você autorizou.',
          'O Panzeri Run não usa dados da Garmin, nem informações derivadas deles, para treinar, avaliar ou melhorar modelos de inteligência artificial.',
          'A recusa desta autorização não impede você de conectar a Garmin nem de usar as funcionalidades que não dependam desse processamento. Se você não autorizar, os dados Garmin não serão enviados à inteligência artificial.',
          'Você pode retirar esta autorização quando quiser, em Privacidade e permissões. Ao retirar, o envio futuro cessa e os resultados de inteligência artificial já gerados com seus dados Garmin são invalidados ou atualizados.',
          'As análises automatizadas podem apresentar limitações e não substituem avaliação médica.',
        ],
        checkboxText: 'Autorizo o Panzeri Run a utilizar meus dados Garmin autorizados para análises personalizadas com o Atlas, incluindo o envio de resumos à Anthropic para processamento por inteligência artificial.',
        buttonLabel: 'Autorizar análise com Atlas',
      },
    },
  ],
  acknowledgementText: 'Autorizo o Panzeri Run a acessar e utilizar os dados que eu selecionar na conexão com a Garmin, para acompanhamento e gestão do meu treinamento.',
  confirmButtonLabel: 'Conectar minha conta Garmin',
};

// GATE DO CICLO (19/11/2026, ordem de Elton): enquanto a Garmin nao liberar a Women's Health API para o app, o grupo "Ciclo menstrual" fica ESCONDIDO e vale o texto 1.1 de antes (identico, byte a byte, ao que as alunas
// ja' aceitaram: ninguem precisa reconfirmar por algo que ainda nao envia dado). Com GARMIN_WOMENS_HEALTH_ENABLED=true vale o texto completo (1.2), e quem ja' conectou reconfirma uma vez.
const CYCLE_SENTENCE_IN_LIST = ' e, se você marcar, a agenda do seu ciclo menstrual (início, duração e fase).';
const CYCLE_SENTENCE_IN_CHOICE = 'O ciclo menstrual (a agenda do ciclo na Garmin: início, duração e fase) só é guardado se você marcar o grupo “Ciclo menstrual”. Os sintomas que você registra na Garmin e qualquer informação de gestação não são recebidos nem guardados.';
const CYCLE_SENTENCE_IN_AI = 'Se você marcou o grupo “Ciclo menstrual” na conexão, a agenda do seu ciclo, que é um dado sensível, também poderá ser usada pelo Atlas, junto com os demais dados que você autorizou.';

export function garminConsentWithoutCycle(full: ConsentCapability = GARMIN_CONSENT): ConsentCapability {
  const clone = JSON.parse(JSON.stringify(full)) as ConsentCapability;
  clone.version = '1.1';
  clone.dateLabel = '09/11/2026';
  for (const section of clone.sections) {
    section.paragraphs = (section.paragraphs ?? []).map((text) => {
      if (text.includes(CYCLE_SENTENCE_IN_LIST)) return text.replace(CYCLE_SENTENCE_IN_LIST, '.');
      if (text.includes(CYCLE_SENTENCE_IN_CHOICE)) return text.replace(CYCLE_SENTENCE_IN_CHOICE, 'O Panzeri Run não recebe dados de saúde da mulher (como o ciclo menstrual).');
      return text;
    });
  }
  clone.groups = clone.groups.filter((group) => group.id !== 'cycle');
  for (const purpose of clone.optionalPurposes ?? []) {
    if (purpose.id !== 'ai_external' || !purpose.screen) continue;
    purpose.screen.version = '1.0';
    purpose.screen.dateLabel = '08/11/2026';
    purpose.screen.paragraphs = purpose.screen.paragraphs.filter((text) => text !== CYCLE_SENTENCE_IN_AI);
  }
  return clone;
}

export const garminWomensHealthEnabled = (config: { get<T = string>(key: string): T | undefined }): boolean => config.get<string>('GARMIN_WOMENS_HEALTH_ENABLED')?.trim().toLowerCase() === 'true';
export const garminConsentFor = (config: { get<T = string>(key: string): T | undefined }): ConsentCapability => (garminWomensHealthEnabled(config) ? GARMIN_CONSENT : garminConsentWithoutCycle());
