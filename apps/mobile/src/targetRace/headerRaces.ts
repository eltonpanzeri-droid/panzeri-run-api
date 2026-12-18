// Provas alvo no cartao fixo do topo (18/12/2026, pedido de Elton): "Prova alvo principal" e "Proxima prova alvo". Funcao pura, sem tela.
export interface HeaderRaceInput {
  id: string;
  name: string;
  raceDate: string; // YYYY-MM-DD
  priority: string;
  status: string;
  outcome?: 'feita' | 'nao_feita' | null;
}

export interface HeaderRaces {
  principal: HeaderRaceInput | null;
  next: HeaderRaceInput | null;
}

/**
 * So' provas em andamento e que ainda nao aconteceram. Principal = a mais proxima marcada como principal. Proxima = a mais proxima de todas, mesmo que seja a principal.
 */
export function pickHeaderRaces(races: HeaderRaceInput[], todayIso: string): HeaderRaces {
  const upcoming = races
    .filter((r) => r.status === 'em_andamento' && !r.outcome && r.raceDate.slice(0, 10) >= todayIso)
    .sort((a, b) => a.raceDate.localeCompare(b.raceDate));
  const principal = upcoming.find((r) => r.priority === 'principal') ?? null;
  // Proxima = a mais proxima de todas (pode ser a propria principal): a linha sempre aparece quando ha prova futura (ordem de Elton, 18/12/2026).
  const next = upcoming[0] ?? null;
  return { principal, next };
}

/** "Maratona de Floripa · 14/06/2027" */
export function headerRaceLabel(race: Pick<HeaderRaceInput, 'name' | 'raceDate'>): string {
  const [y, m, d] = race.raceDate.slice(0, 10).split('-');
  return `${race.name} · ${d}/${m}/${y}`;
}
