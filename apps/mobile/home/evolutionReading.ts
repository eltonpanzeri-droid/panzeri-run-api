import { createContext, useContext, useEffect, useState } from 'react';
import { fetchJsonAuth } from './homeApi';

// Leitura da Evolução por regra (GET /me/evolution/summary), compartilhada por TODAS as telas da Evolução (14/11/2026): o carrossel de cards e a frase "O seu caso" sob cada gráfico leem a MESMA
// resposta do servidor (uma chamada, guardada por um minuto). Nenhuma conta ou texto é feito aqui. O token vem do contexto que o EvolutionHub fornece; fora dele (telas antigas) nada é buscado.
export type ReadingAreaId = 'training' | 'load' | 'sleep' | 'wellbeing' | 'adherence';

export interface GuideRowDto { label: string; value: string; note?: string }
export interface IndicatorGuideDto { whatIs: string; howToRead: string; numbers: GuideRowDto[]; numbersNote?: string; howYouAre: string[]; limitations: string[] }
export interface AreaGuideDto { whatIs: string[]; howToRead: string; numbers: GuideRowDto[]; numbersNote?: string; howYouAre: string[]; limitations: string[] }
export interface IndicatorDto {
  variableId: string; name: string; status: 'ok' | 'insufficient'; bucket: 'good' | 'steady' | 'attention' | 'tracked' | 'insufficient';
  texts: { whatItMeasures: string; habitual: string; trend: string | null; meaning: string | null };
  guide: IndicatorGuideDto;
}
export interface AreaDto { id: ReadingAreaId; title: string; text: string; meaning: string | null; counts: { evaluated: number }; indicators: IndicatorDto[]; guide: AreaGuideDto }
export interface SummaryDto { areas: AreaDto[] }

export const EvolutionReadingContext = createContext<string | null>(null);

const TTL_MS = 60_000;
const cache = new Map<string, { at: number; promise: Promise<SummaryDto | null> }>();

export function loadEvolutionSummary(accessToken: string): Promise<SummaryDto | null> {
  const hit = cache.get(accessToken);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise;
  const promise = fetchJsonAuth<SummaryDto>('/me/evolution/summary', accessToken).then((summary) => {
    if (!summary) cache.delete(accessToken); // erro: a próxima tela tenta de novo
    return summary;
  });
  cache.set(accessToken, { at: Date.now(), promise });
  return promise;
}

/** undefined = carregando; null = sem leitura (erro ou sem token). */
export function useEvolutionSummary(accessToken: string | null): SummaryDto | null | undefined {
  const [data, setData] = useState<SummaryDto | null | undefined>(accessToken ? undefined : null);
  useEffect(() => {
    if (!accessToken) { setData(null); return undefined; }
    let alive = true;
    loadEvolutionSummary(accessToken).then((summary) => { if (alive) setData(summary); });
    return () => { alive = false; };
  }, [accessToken]);
  return data;
}

// Ids dos textos "O que isso representa" que não são ids de variável.
const MEANING_TO_VARIABLE: Record<string, string> = { 'load.weekly': 'workout.weeklyInternalLoad', 'training.volume': 'training.volumeCompletedTotalKm', 'activity.weeklyAvgPaceSecondsKm': 'activity.avgPaceSecondsKm' };

export function findIndicator(summary: SummaryDto | null | undefined, id: string | null | undefined): IndicatorDto | null {
  if (!summary || !id) return null;
  const variableId = MEANING_TO_VARIABLE[id] ?? id;
  for (const area of summary.areas) {
    const found = area.indicators.find((indicator) => indicator.variableId === variableId);
    if (found) return found;
  }
  return null;
}

// Leitura de UM indicador numa modalidade (GET /me/evolution/indicator): os cinco blocos sob o gráfico acompanham a modalidade escolhida (15/11/2026, bug do RPE igual em qualquer modalidade).
const modalityCache = new Map<string, Promise<IndicatorDto | null>>();
function loadModalityReading(token: string, variableId: string, modality: string): Promise<IndicatorDto | null> {
  const key = `${token}|${variableId}|${modality}`;
  const hit = modalityCache.get(key);
  if (hit) return hit;
  const path = variableId.startsWith('pain.') ? `/me/pain-reports/reading?variableId=${encodeURIComponent(variableId)}` : `/me/evolution/indicator?variableId=${encodeURIComponent(variableId)}&modality=${encodeURIComponent(modality)}`;
  const promise = fetchJsonAuth<IndicatorDto>(path, token).then((r) => { if (!r) modalityCache.delete(key); return r; });
  modalityCache.set(key, promise);
  setTimeout(() => modalityCache.delete(key), TTL_MS);
  return promise;
}

/** reading: leitura (da modalidade, quando pedida); loading: a modalidade ainda está sendo buscada. */
export function useIndicatorReadingState(id: string | null | undefined, modality?: string | null): { reading: IndicatorDto | null; loading: boolean } {
  const token = useContext(EvolutionReadingContext);
  const summary = useEvolutionSummary(token);
  const variableId = id ? (MEANING_TO_VARIABLE[id] ?? id) : null;
  const [fetched, setFetched] = useState<{ key: string; reading: IndicatorDto | null } | null>(null);
  // A dor (pain.*) tem leitura própria, sem modalidade (todo treino registrado sem relato vale zero).
  const isPain = !!variableId && variableId.startsWith('pain.');
  const remoteModality = isPain ? 'dor' : modality;
  const key = token && variableId && remoteModality ? `${variableId}|${remoteModality}` : null;
  useEffect(() => {
    if (!key || !token || !variableId || !remoteModality) return undefined;
    let alive = true;
    loadModalityReading(token, variableId, remoteModality).then((reading) => { if (alive) setFetched({ key, reading }); });
    return () => { alive = false; };
  }, [key, token, variableId, remoteModality]);
  if (!remoteModality) return { reading: findIndicator(summary, id), loading: false };
  if (fetched && fetched.key === key) return { reading: fetched.reading, loading: false };
  return { reading: null, loading: true };
}

export function useIndicatorReading(id: string | null | undefined, modality?: string | null): IndicatorDto | null {
  return useIndicatorReadingState(id, modality).reading;
}

/** Qual indicador de volume comenta o gráfico, conforme as séries marcadas (realizado/prescrito/extras). */
export function volumeReadingId(series: Iterable<'percorrido' | 'prescrito' | 'extras'>): string | null {
  const set = new Set(series);
  if (set.has('percorrido') && set.has('prescrito')) return 'training.volumeRatioCompletedPrescribed';
  if (set.has('prescrito')) return 'training.volumePrescribedKm';
  if (set.has('percorrido')) return 'training.volumeCompletedTotalKm';
  if (set.has('extras')) return 'training.volumeExtraKm';
  return null;
}
