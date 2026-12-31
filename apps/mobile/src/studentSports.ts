// Esportes que a aluna pode escolher para uma atividade (31/12/2026, pedido de Elton). As chaves sao as de apps/api/src/common/sport-label.ts (um teste confere que as listas batem).
export const STUDENT_SPORTS: Array<{ key: string; label: string }> = [
  { key: 'run', label: 'Corrida' }, { key: 'walk', label: 'Caminhada' }, { key: 'bike', label: 'Bike' }, { key: 'swim', label: 'Natação' },
  { key: 'strength', label: 'Musculação' }, { key: 'functional', label: 'Treino funcional' }, { key: 'crossfit', label: 'CrossFit' },
  { key: 'tennis', label: 'Tênis ou beach tênis' }, { key: 'tabletennis', label: 'Tênis de mesa' }, { key: 'soccer', label: 'Futebol' },
  { key: 'volleyball', label: 'Vôlei' }, { key: 'basketball', label: 'Basquete' }, { key: 'handball', label: 'Handebol' },
  { key: 'martial', label: 'Lutas' }, { key: 'pilates', label: 'Pilates' }, { key: 'yoga', label: 'Yoga' }, { key: 'dance', label: 'Dança' },
  { key: 'rowing', label: 'Remo' }, { key: 'elliptical', label: 'Elíptico' }, { key: 'stairs', label: 'Escada' }, { key: 'climbing', label: 'Escalada' },
  { key: 'surf', label: 'Surfe' }, { key: 'skate', label: 'Patinação' }, { key: 'golf', label: 'Golfe' },
];
