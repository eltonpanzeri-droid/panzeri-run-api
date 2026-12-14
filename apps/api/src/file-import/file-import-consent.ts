import { ConsentCapability } from '../provider-hub/provider-connector';

// Autorizacao para IMPORTAR arquivos de treino (versao 1.0 de 13/12/2026). RASCUNHO redigido por Claude como revisor juridico, a pedido de Elton, enquanto nao ha advogado. Qualquer mudanca de texto, grupo ou
// finalidade muda o hash e exige nova versao. Decisao de Elton (13/12/2026): o arquivo enviado pelo aluno e' dado dele, venha do aplicativo que vier (nao ha ligacao do Panzeri Run com o servico de origem).
export const FILE_IMPORT_PROVIDER_ID = 'file_import';

export const FILE_IMPORT_CONSENT: ConsentCapability = {
  version: '1.1',
  dateLabel: '14/12/2026',
  title: 'Importar seu histórico de treinos',
  intro: 'Envie os arquivos dos seus treinos antigos (FIT, GPX, TCX, um ZIP com eles ou o ZIP exportado pelo Strava, com a planilha). Escolha o que o Panzeri Run pode guardar.',
  sections: [
    {
      heading: null,
      paragraphs: [
        'Ao autorizar, você permite que o Panzeri Run leia os arquivos que você enviar e guarde e use os dados dos treinos: data e horário, duração, distância, ritmo e velocidade, frequência cardíaca, cadência, potência, calorias e, se você marcar “Percurso GPS”, o trajeto, a localização e a altitude. Se você marcar “Detalhes dos treinos”, guardamos também o que mais o arquivo trouxer sobre cada treino: voltas, dinâmica de corrida, temperatura, aparelho, nome do treino e anotações e, pela planilha do Strava, tênis, esforço percebido e treinos registrados à mão. Se você marcar “Arquivo original”, guardamos o arquivo completo, com tudo o que ele contém (inclusive o trajeto e dados do seu perfil gravados pelo aparelho, como peso, altura e idade); sem essa marcação ele não é guardado. Usamos esses dados para acompanhar o seu treinamento, a sua evolução e o seu histórico, e o seu treinador também pode vê-los.',
        'Envie somente arquivos de treinos seus. Nós não nos conectamos ao aplicativo ou relógio de onde o arquivo veio: recebemos apenas o que você enviar.',
        'Inteligência artificial: os dados que você autorizar, incluindo o percurso GPS, podem ser enviados à Anthropic, fornecedora da tecnologia de inteligência artificial usada pelo Panzeri Run (o Atlas), o que pode envolver transferência internacional de dados, conforme a Política de Privacidade. Você pode desligar esse uso a qualquer momento.',
        'Você pode retirar esta autorização quando quiser e pedir a exclusão dos treinos importados.',
      ],
    },
  ],
  groups: [
    { id: 'activity', label: 'Treinos dos arquivos', description: 'Data, horário, duração, distância, ritmo, frequência cardíaca, cadência, potência e calorias.', required: false, categories: ['activity'] },
    { id: 'route', label: 'Percurso GPS', description: 'Trajeto, localização e altitude gravados no arquivo. Dado sensível. Depende de “Treinos dos arquivos”.', required: false, categories: ['activity_route'], requires: ['activity'] },
    { id: 'extras', label: 'Detalhes dos treinos', description: 'Voltas, dinâmica de corrida, temperatura, aparelho, nome, anotações, tênis e esforço. Anotações podem falar da sua saúde. Depende de “Treinos dos arquivos”.', required: false, categories: ['activity_sensors'], requires: ['activity'] },
    { id: 'original', label: 'Arquivo original', description: 'Guardar o arquivo como você enviou, com tudo o que ele contém. Depende de “Treinos dos arquivos” e “Percurso GPS”.', required: false, categories: ['profile'], requires: ['activity', 'route'] },
  ],
  purposes: ['history', 'tracking', 'plan_comparison', 'indicators', 'coach_view', 'map_and_terrain'],
  optionalPurposes: [
    {
      id: 'ai_external',
      label: 'Usar os treinos importados nas análises com inteligência artificial (Atlas)',
      description: 'Permite usar os treinos importados em análises personalizadas com o Atlas, o que envolve o envio dos dados necessários à Anthropic. Pode ser desligado a qualquer momento.',
      external: true,
      changeableAfterConnect: true,
    },
  ],
  acknowledgementText: 'Os arquivos são de treinos meus. Autorizo o Panzeri Run a ler, guardar e utilizar os dados marcados, para acompanhamento e gestão do meu treinamento, incluindo as análises com inteligência artificial e o envio dos dados necessários à Anthropic, como descrito acima.',
  confirmButtonLabel: 'Autorizar e continuar',
};
