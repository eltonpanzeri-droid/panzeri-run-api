// Recordes pessoais feitos nesta semana (cartao "Esta semana", 12/12/2026). Usa as marcas ja' calculadas pelo servidor; so' e' recorde quando havia marca anterior.
import { BestMarksResponse, formatMarkTime } from './bestMarks';

export function newRecordLines(data: BestMarksResponse | null, weekStart: string): string[] {
  const records = (data?.marks ?? []).filter((distance) => distance.best && distance.ranking.length >= 2 && distance.best.localDate >= weekStart);
  if (records.length === 0) return [];
  const list = records.map((distance) => `${distance.label} em ${formatMarkTime(distance.best!.seconds)}`);
  const joined = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} e ${list[list.length - 1]}`;
  return [`${list.length === 1 ? 'Novo recorde pessoal' : 'Novos recordes pessoais'}: ${joined}.`];
}
