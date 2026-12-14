// Aplicativos ja' instalados (antes de 14/12/2026) so' conhecem as zonas 1 e 2 juntas (id 'Z1-Z2') e nao desenham 'Z1' nem 'Z2'.
// Quem nao pedir o formato de 6 zonas recebe as duas unidas; a IA e o painel continuam vendo as seis.
import type { Zone } from './physiology-models';

type LegacyZone = Omit<Zone, 'id'> & { id: Zone['id'] | 'Z1-Z2' };

export function legacyZones(zones: Zone[] | null | undefined): LegacyZone[] | null | undefined {
  const z1 = zones?.find((zone) => zone.id === 'Z1');
  const z2 = zones?.find((zone) => zone.id === 'Z2');
  if (!zones || !z1 || !z2) return zones;
  const merged: LegacyZone = { ...z2, id: 'Z1-Z2', label: 'Abaixo do L1 (zonas 1 e 2)', speedKmh: [0, z2.speedKmh[1]], paceSecondsPerKm: [z2.paceSecondsPerKm[0], null], ...(z2.heartRate ? { heartRate: [0, z2.heartRate[1]] } : {}) };
  return [merged, ...zones.filter((zone) => zone.id !== 'Z1' && zone.id !== 'Z2')];
}

// Aplica a troca em todo campo `zones` da resposta (perfil, tabelas e referencia operacional).
export function forInstalledApps<T>(response: T): T {
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return value;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, key === 'zones' ? legacyZones(item as Zone[] | null) : walk(item)]));
  };
  return walk(response) as T;
}
