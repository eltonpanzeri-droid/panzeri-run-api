import { OperationalReferenceService } from '../src/physiology/operational-reference.service';
import { withCurrentZones } from '../src/physiology/operational-reference';
import { zonesFrom } from '../src/physiology/physiology-models';
import { forInstalledApps } from '../src/physiology/zone-compat';

// Regressões da revisão independente das zonas (14/12/2026).
const indicators = [['l1_speed_kmh', 10], ['l2_speed_kmh', 13], ['vvo2max_kmh', 15]].map(([key, value]) => ({ key, value, unit: 'km/h' }));
const zones = zonesFrom({ l1: 10, l2: 13, vvo2: 15, l1Hr: 140, l2Hr: 165, hrMax: 185 });

describe('zonas: L2 muito perto do L1', () => {
  it('a Z2 para no meio entre L1 e L2, na velocidade e na FC, e a Z3 não some', () => {
    const [, z2, z3] = zonesFrom({ l1: 12, l2: 12.4, vvo2: 15, l1Hr: 150, l2Hr: 156, hrMax: 185 });
    expect(z2.speedKmh).toEqual([11.4, 12.2]);
    expect(z3.speedKmh).toEqual([12.2, 12.4]);
    expect(z2.heartRate).toEqual([143, 153]);
    expect(z3.heartRate).toEqual([153, 156]);
  });
  it('com L2 mais de 5% acima do L1, continua 5% para cima', () => {
    expect(zones[1].speedKmh).toEqual([9.5, 10.5]);
  });
});

describe('zonas: aplicativos já instalados', () => {
  it('sem pedir o formato novo, Z1 e Z2 saem juntas como Z1-Z2 (o aplicativo antigo não desenha Z1 nem Z2)', () => {
    const old: any = forInstalledApps({ zones, tables: [{ zones }], operationalReference: { createdAt: new Date(), payload: { zones } }, vazio: { zones: null } });
    for (const list of [old.zones, old.tables[0].zones, old.operationalReference.payload.zones]) {
      expect(list.map((z: any) => z.id)).toEqual(['Z1-Z2', 'Z3', 'Z4', 'Z5', 'Z6']);
      expect(list[0]).toMatchObject({ speedKmh: [0, 10.5], paceSecondsPerKm: [343, null], heartRate: [0, 147] });
    }
    expect(old.operationalReference.createdAt).toBeInstanceOf(Date);
    expect(old.vazio.zones).toBeNull();
    expect(zones).toHaveLength(6);
  });
});

describe('zonas: versões gravadas com desenho antigo', () => {
  it.each([[['Z1', 'Z2', 'Z3']], [['Z1-Z2', 'Z3', 'Z4']], [['Z1-Z2', 'Z3', 'Z4', 'Z5', 'Z6']]])('recalcula %j com as seis zonas', (ids) => {
    const payload: any = { indicators, zones: ids.map((id) => ({ id })) };
    expect(withCurrentZones(payload).zones!.map((z) => z.id)).toEqual(['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6']);
    expect(payload.zones).toHaveLength(ids.length);
  });
});

describe('zonas: 3 km antigo seguido de teste novo não reinterpreta o passado', () => {
  it('o período anterior fica com a referência do 3 km e o gráfico marca a mudança', async () => {
    const prisma: any = {
      operationalReference: { findMany: async () => [{ version: 1, source: 'tests', createdAt: new Date('2026-12-14T15:00:00Z'), justification: '', payload: { reference: null, indicators, zones } }] },
      fitnessTest: { findMany: async () => [{ id: 't1', totalSeconds: 900, maxHeartRate: null, performedAt: null, createdAt: new Date('2026-09-01T12:00:00Z') }] },
      user: { findUnique: async () => ({ birthDate: new Date('1985-05-10'), sex: 'masculino' }) },
    };
    const periods = await new OperationalReferenceService(prisma).timeline('a');
    expect(periods).toHaveLength(2);
    expect(periods[0].from).toBe('0000-01-01');
    expect(periods[0].l2).toBeLessThan(13);
    expect(periods[1]).toMatchObject({ from: '2026-12-14', l1: 10, l2: 13 });
  });
});
