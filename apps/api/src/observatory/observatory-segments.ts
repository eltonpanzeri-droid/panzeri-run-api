import type { ObsTraining, TrainingSegment } from './observatory.types';

// Tipos de treino do Observatorio (um so' lugar para insights e evolucao da dor).
export const SEGMENT_IDS: TrainingSegment[] = ['corrida', 'extra_corrida', 'fortalecimento', 'musculacao', 'extra_geral', 'outras'];
export const SEGMENT_LABEL: Record<TrainingSegment, string> = {
  corrida: 'Corrida (prescrita)', extra_corrida: 'Corrida extra', fortalecimento: 'Fortalecimento para corredores', musculacao: 'Musculação', extra_geral: 'Extras de outras modalidades', outras: 'Outras modalidades (prescritas)',
};
export const RUN_SEGMENTS = new Set<TrainingSegment>(['corrida', 'extra_corrida']);
export const segmentOf = (t: ObsTraining): TrainingSegment => t.segment ?? (t.group === 'corrida' ? 'corrida' : t.group === 'forca' ? 'musculacao' : 'outras');
