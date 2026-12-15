// Dor forte (ordem de Elton, 14/12/2026): no lugar de cada corrida entra uma CAMINHADA CURTA; o aluno e' orientado a deixar so' o
// fortalecimento na rotina se a dor continuar forte, e a voltar com a corrida quando ela ficar moderada ou leve.
export const PAIN_WALK_TITLE = 'Caminhada curta';

export const PAIN_WALK_INSTRUCTION = '- DOR FORTE RECENTE (relato estruturado): NAO prescreva corrida, trote nem intervalado. Em cada dia de corrida da rotina prescreva uma CAMINHADA CURTA e confortavel (uma unica parte "continua", em ritmo de caminhada, titulo "' + PAIN_WALK_TITLE + '"), e escreva em notes para parar se a dor piorar. Os dias de forca e fortalecimento seguem, adaptados a regiao dolorida.';

export const PAIN_WALK_STUDENT_NOTE = 'Por causa da dor forte que você relatou, no lugar da corrida entrou uma caminhada curta. Se a dor piorar ao caminhar, pare e procure um profissional de saúde. Se a dor continuar forte, mude a sua rotina de treinos e deixe apenas o fortalecimento na próxima semana. Quando a dor ficar moderada ou leve, volte a colocar a corrida na rotina. Conte como ela está em "Relatar dor".';

// Intervalado nunca e' caminhada curta: a sessao e' retida para o treinador revisar (nada e' reescrito no lugar).
export const isNotAWalk = (parts: Array<{ kind: string }> | null | undefined) => (parts ?? []).some((part) => part.kind !== 'continua');
