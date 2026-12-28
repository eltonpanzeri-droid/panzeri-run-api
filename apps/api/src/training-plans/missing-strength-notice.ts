// 28/12/2026 (ordem de Elton): quando o reparo de um dia de forca/fortalecimento falha, a semana boa e' MANTIDA e o treinador recebe este aviso no Telegram, em linguagem simples.
// Funcao pura (so' monta o texto): quem chama informa nome, codigo e as datas ja formatadas.
export interface MissingStrengthNoticeInput {
  studentName: string;
  studentCode: string;
  days: Array<{ dateLabel: string; modality: string; reason: string }>;
}

const MODALITY_LABEL: Record<string, string> = {
  forca: 'musculação',
  fortalecimento_corredores: 'fortalecimento para corredores',
};

export const strengthModalityLabel = (modality: string) => MODALITY_LABEL[modality] ?? modality;

export function buildMissingStrengthNotice(input: MissingStrengthNoticeInput): string {
  const count = input.days.length;
  const lines = input.days.map((day) => `• ${day.dateLabel}: ${strengthModalityLabel(day.modality)}`);
  const reasons = [...new Set(input.days.map((day) => day.reason))].slice(0, 3).join(' | ');
  return [
    `⚠️ Semana gerada, mas ${count === 1 ? 'faltou 1 treino' : `faltaram ${count} treinos`} de força.`,
    `Aluno: ${input.studentName} (Cod. ${input.studentCode})`,
    '',
    `O que aconteceu: a IA montou a semana, mas ${count === 1 ? 'não escreveu este treino' : 'não escreveu estes treinos'} e a segunda tentativa, só para ${count === 1 ? 'esse dia' : 'esses dias'}, também não deu certo:`,
    ...lines,
    '',
    `A semana foi mantida e já está no painel. ${count === 1 ? 'Só esse dia ficou' : 'Só esses dias ficaram'} sem treino, e a aluna não vê nada ${count === 1 ? 'nele' : 'neles'}.`,
    '',
    `O que fazer: no painel da aluna, adicione um treino ${count === 1 ? 'nesse dia' : 'nesses dias'} ou refaça a semana.`,
    `Causa técnica (para registro): ${reasons || 'não identificada'}`,
  ].join('\n');
}
