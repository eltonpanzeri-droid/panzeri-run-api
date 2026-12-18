// Conferencia dos treinos IMPORTADOS por arquivo (18/12/2026, pedido de Elton): quantos entraram, como foram classificados e quais ficaram de fora do volume.
// So' leitura. O Strava (integracao) nao e' usado; aqui o que vale e' o arquivo que o aluno enviou (provedor file_import), cujos dados pertencem ao aluno.
import { isRunModality } from '../activity-execution/canonical-modality';

export interface ImportAuditRow {
  id: string;
  startedAt: Date;
  sport: string | null;
  distanceMeters: number | null;
  executionClassification: string | null;
  exclusionMode: string | null;
  physicalIdentityStatus: string | null;
}

export interface ImportAudit {
  total: number;
  byClassification: { corresponding: number; alternative: number; ambiguous: number; semClassificacao: number };
  excluidas: number;
  identidadeAmbigua: number;
  semDistancia: number;
  porAno: Array<{ ano: number; total: number; semClassificacao: number; kmCorrida: number }>;
  semClassificacao: Array<{ id: string; data: string; modalidade: string | null; km: number | null; motivo: string }>;
  semClassificacaoOmitidas: number;
}

const COUNTING = new Set(['corresponding', 'alternative', 'ambiguous']);
const LIST_LIMIT = 100;

export function buildImportAudit(rows: ImportAuditRow[]): ImportAudit {
  const audit: ImportAudit = {
    total: rows.length,
    byClassification: { corresponding: 0, alternative: 0, ambiguous: 0, semClassificacao: 0 },
    excluidas: 0, identidadeAmbigua: 0, semDistancia: 0, porAno: [], semClassificacao: [], semClassificacaoOmitidas: 0,
  };
  const years = new Map<number, { ano: number; total: number; semClassificacao: number; kmCorrida: number }>();
  const unclassified: ImportAudit['semClassificacao'] = [];
  for (const row of [...rows].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())) {
    const year = row.startedAt.getUTCFullYear();
    const bucket = years.get(year) ?? { ano: year, total: 0, semClassificacao: 0, kmCorrida: 0 };
    years.set(year, bucket);
    bucket.total++;
    if (row.exclusionMode != null) audit.excluidas++;
    if (row.physicalIdentityStatus != null && row.physicalIdentityStatus !== 'unique' && row.physicalIdentityStatus !== 'matched') audit.identidadeAmbigua++;
    if (row.distanceMeters == null || row.distanceMeters <= 0) audit.semDistancia++;
    const classification = row.executionClassification;
    if (classification && COUNTING.has(classification)) {
      audit.byClassification[classification as 'corresponding' | 'alternative' | 'ambiguous']++;
      if (row.distanceMeters && isRunModality(row.sport)) bucket.kmCorrida += row.distanceMeters / 1000;
      continue;
    }
    audit.byClassification.semClassificacao++;
    bucket.semClassificacao++;
    const motivo = row.exclusionMode != null ? 'excluida pelo aluno ou pelo treinador'
      : row.physicalIdentityStatus != null && row.physicalIdentityStatus !== 'unique' && row.physicalIdentityStatus !== 'matched' ? 'possivel duplicidade (identidade fisica ambigua)'
      : 'ainda nao classificada';
    unclassified.push({ id: row.id, data: row.startedAt.toISOString().slice(0, 10), modalidade: row.sport, km: row.distanceMeters ? Math.round(row.distanceMeters / 100) / 10 : null, motivo });
  }
  audit.semClassificacao = unclassified.slice(0, LIST_LIMIT);
  audit.semClassificacaoOmitidas = Math.max(0, unclassified.length - LIST_LIMIT);
  audit.porAno = [...years.values()].sort((a, b) => b.ano - a.ano).map((y) => ({ ...y, kmCorrida: Math.round(y.kmCorrida * 10) / 10 }));
  return audit;
}
