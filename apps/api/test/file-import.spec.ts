import { gzipSync } from 'node:zlib';
import { ActivityFileError, readActivityFile } from '../src/file-import/activity-file';
import { alreadyRecorded } from '../src/file-import/already-recorded';
import { compareObservations, identitySport, ObservedActivity } from '../src/activity-execution/physical-activity-identity';
import { selectCanonicalObservation } from '../src/activity-execution/physical-canonical';
import { externalAiUnlockedFor } from '../src/ai-governance/ai-data-eligibility.service';
import { FileImportService } from '../src/file-import/file-import.service';

const options = { timezoneOffsetMinutes: -180, fallbackModality: 'outra', now: new Date('2026-12-14T00:00:00Z') };
const at = (sec: number) => new Date(Date.UTC(2025, 2, 10, 10, 0, 0) + sec * 1000).toISOString();
// ~3 m/s para o norte; uma pausa parada de 5 minutos no meio
const gpx = (type = 'running') => {
  const points: string[] = [];
  for (let i = 0; i <= 600; i += 1) {
    const t = i <= 300 ? i : i + 300;
    points.push(`<trkpt lat="${(-25 + i * 0.000027).toFixed(6)}" lon="-49.000000"><ele>900</ele><time>${at(t)}</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>150</gpxtpx:hr><gpxtpx:cad>85</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions></trkpt>`);
  }
  return `<?xml version="1.0"?><gpx version="1.1"><trk><name>Longo</name><type>${type}</type><trkseg>${points.join('')}</trkseg></trk></gpx>`;
};
const tcx = `<?xml version="1.0"?><TrainingCenterDatabase><Activities><Activity Sport="Running"><Id>${at(0)}</Id><Lap StartTime="${at(0)}"><TotalTimeSeconds>600</TotalTimeSeconds><DistanceMeters>2000</DistanceMeters><Calories>150</Calories><Track>
<Trackpoint><Time>${at(0)}</Time><DistanceMeters>0</DistanceMeters><HeartRateBpm><Value>140</Value></HeartRateBpm></Trackpoint>
<Trackpoint><Time>${at(600)}</Time><DistanceMeters>2000</DistanceMeters><HeartRateBpm><Value>160</Value></HeartRateBpm></Trackpoint></Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

describe('leitura do arquivo enviado', () => {
  it('GPX: conta o tempo em movimento (a pausa fica de fora), distância, FC; cadência de corrida não é gravada', async () => {
    const a = await readActivityFile(Buffer.from(gpx()), options);
    expect(a.modality).toBe('corrida');
    expect(a.durationSec).toBeGreaterThanOrEqual(598);
    expect(a.durationSec).toBeLessThanOrEqual(602);
    expect(a.distanceMeters).toBeGreaterThan(1750);
    expect(a.distanceMeters).toBeLessThan(1850);
    expect(a.avgHeartRateBpm).toBe(150);
    expect(a.cadenceAvg).toBeNull();
    expect(a.utcOffsetMinutes).toBe(-180);
    expect(a.hasRoute).toBe(true);
    expect(a.points.length).toBeLessThan(220); // um ponto a cada 3 s
  });
  it('TCX comprimido: usa os totais da volta', async () => {
    const a = await readActivityFile(gzipSync(Buffer.from(tcx)), options);
    expect(a).toMatchObject({ format: 'tcx', durationSec: 600, distanceMeters: 2000, caloriesKcal: 150, avgHeartRateBpm: 150, maxHeartRateBpm: 160, modality: 'corrida', hasRoute: false });
  });
  it('recusa percurso sem horário, formato desconhecido, arquivo vazio e data impossível', async () => {
    const code = async (content: string) => readActivityFile(Buffer.from(content), options).then(() => 'ok', (e: ActivityFileError) => e.code);
    expect(await code('<gpx><trk><trkseg><trkpt lat="1" lon="1"></trkpt></trkseg></trk></gpx>')).toBe('no_activity');
    expect(await code('nome;data')).toBe('unknown_format');
    expect(await code('')).toBe('invalid_file');
    expect(await code(tcx.split(at(0)).join('1990-01-01T00:00:00Z').split(at(600)).join('1990-01-01T00:10:00Z'))).toBe('implausible_date');
  });
  it('arquivo malicioso com muitas aberturas sem fechamento termina logo', async () => {
    const started = Date.now();
    await expect(readActivityFile(Buffer.from('<gpx>' + '<trk>'.repeat(200_000)), options)).rejects.toBeInstanceOf(ActivityFileError);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe('proteções apontadas na revisão', () => {
  it('muitos pontos no mesmo horário não travam o servidor', async () => {
    const point = `<trkpt lat="-25" lon="-49"><ele>900</ele><time>${at(0)}</time></trkpt>`;
    const last = `<trkpt lat="-25.01" lon="-49"><ele>900</ele><time>${at(600)}</time></trkpt>`;
    const started = Date.now();
    await readActivityFile(gzipSync(Buffer.from(`<gpx><trk><trkseg>${point.repeat(60_000)}${last}</trkseg></trk></gpx>`)), options);
    expect(Date.now() - started).toBeLessThan(3000);
  });
  it('modalidade não informada no arquivo não vira motivo para contar de novo', async () => {
    const a = await readActivityFile(Buffer.from(gpx('other')), { ...options, fallbackModality: 'corrida' });
    expect(a).toMatchObject({ modality: 'corrida', modalityPresumed: true });
    expect(identitySport('file_import', 'corrida', { file: { modalityPresumed: true } })).toBeNull();
  });
  it('disparo falso de 30 s não esconde nem substitui o treino de verdade', () => {
    const run = { startedAt: new Date(at(120)), durationSec: 3600, sport: 'corrida' };
    expect(alreadyRecorded(run, { startedAt: new Date(at(0)), durationSec: 30, sport: 'corrida' })).toBe(false);
  });
});

describe('o mesmo treino não conta duas vezes', () => {
  const span = (startSec: number, durationSec: number, sport = 'corrida') => ({ startedAt: new Date(at(startSec)), durationSec, sport });
  it('já registrado: mesmo horário (ou sobreposição grande) com modalidade compatível', () => {
    expect(alreadyRecorded(span(0, 3600), span(40, 4200, 'esteira'))).toBe(true);
    expect(alreadyRecorded(span(0, 3600), span(600, 3000))).toBe(true);
    expect(alreadyRecorded(span(0, 1800), span(3600, 1800))).toBe(false);
    expect(alreadyRecorded(span(0, 1800), span(0, 1800, 'forca'))).toBe(false);
  });
  const observed = (id: string, provider: string, durationSec: number): ObservedActivity => ({ id, userId: 'u', provider, sport: 'corrida', startedAt: new Date(at(0)), durationSec, distanceMeters: 10000, observerKey: provider });
  it('relógio que chega depois, com duração diferente por causa das pausas, é o mesmo treino e prevalece sobre o arquivo', () => {
    expect(compareObservations(observed('a', 'file_import', 4200), observed('b', 'polar', 3300))).toMatchObject({ verdict: 'same', reason: 'uploaded_file_copy' });
    const base = { providerMetrics: null, durationSec: 100, distanceMeters: 100, caloriesKcal: null, avgHeartRateBpm: null, maxHeartRateBpm: null, cadenceAvg: null, powerAvgWatts: null, elevationGainMeters: null, hasRoute: null };
    const chosen = selectCanonicalObservation([{ ...base, id: 'a', provider: 'file_import', avgHeartRateBpm: 150, hasRoute: true }, { ...base, id: 'b', provider: 'polar' }]);
    expect(chosen?.canonicalId).toBe('b');
  });
});

describe('serviço de importação', () => {
  const build = (existing: unknown[], allowed: string[]) => {
    const created: any[] = [];
    const tx = {
      $executeRaw: jest.fn(),
      activityLog: { findMany: jest.fn(async () => existing), create: jest.fn(async ({ data }: any) => { created.push(data); return { id: 'log1' }; }), update: jest.fn(async ({ where }: any) => ({ id: where.id })) },
      rawExternalActivity: { upsert: jest.fn(async () => ({ id: 'raw1' })) },
      activityTimeSeriesPoint: { createMany: jest.fn(), deleteMany: jest.fn() },
    };
    const consent = { writeWhileAuthorized: jest.fn(async (_u: string, write: any) => write(tx, { allowed: new Set(allowed), ai: true })) };
    const link = { classify: jest.fn(async () => null), reconcileAffectedByIdentity: jest.fn() };
    const service = new FileImportService({} as never, consent as never, link as never, {} as never);
    return { service, tx, created, link };
  };
  const send = (s: FileImportService) => s.importFile('u1', Buffer.from(gpx()), options, options.now);

  it('grava sem o percurso quando o GPS não foi autorizado', async () => {
    const { service, created, tx, link } = build([], ['activity']);
    await expect(send(service)).resolves.toMatchObject({ status: 'imported', date: '2025-03-10' });
    expect(created[0]).toMatchObject({ provider: 'file_import', hasRoute: false, elevationGainMeters: null, externalId: 'start:2025-03-10T10:00:00' });
    expect((tx.activityTimeSeriesPoint.createMany.mock.calls[0] as any)[0].data.every((p: any) => p.latitude === null)).toBe(true);
    expect(link.classify).toHaveBeenCalledWith('log1');
  });
  it('não grava de novo o que o relógio já registrou', async () => {
    const { service, created } = build([{ startedAt: new Date(at(30)), durationSec: 900, sport: 'corrida', provider: 'polar', externalId: 'x' }], ['activity', 'activity_route']);
    await expect(send(service)).resolves.toMatchObject({ status: 'already_there' });
    expect(created).toHaveLength(0);
  });
  // 15/12/2026 (caso Duane): enviar o arquivo e' deliberado; registro EXCLUIDO nao o barra, registro ATIVO do mesmo treino sim.
  const excluded = (over: Record<string, unknown> = {}) => ({ id: 'old1', startedAt: new Date(at(0)), durationSec: null, sport: 'corrida', provider: 'zepp', externalId: 'z1', exclusionMode: 'deleted', ...over });
  it('treino que a aluna excluiu volta quando ela envia o arquivo, avisando que voltou', async () => {
    const { service, created } = build([excluded(), excluded({ id: 'old2', provider: 'panzeri_run', externalId: 'p1' })], ['activity']);
    await expect(send(service)).resolves.toMatchObject({ status: 'imported', date: '2025-03-10', returnedAfterExclusion: true });
    expect(created).toHaveLength(1);
  });
  it('com um registro ATIVO do mesmo treino, o arquivo continua sendo repetido mesmo havendo excluidos', async () => {
    const { service, created } = build([excluded(), { ...excluded({ id: 'ativo', provider: 'polar', externalId: 'p9' }), exclusionMode: null, durationSec: 900 }], ['activity']);
    await expect(send(service)).resolves.toMatchObject({ status: 'already_there' });
    expect(created).toHaveLength(0);
  });
  it('arquivo importado antes e excluido depois: reativa aquele registro em vez de criar outro', async () => {
    const { service, created, tx } = build([excluded({ id: 'mesmo', provider: 'file_import', externalId: 'start:2025-03-10T10:00:00' })], ['activity']);
    await expect(send(service)).resolves.toMatchObject({ status: 'imported', returnedAfterExclusion: true });
    expect(created).toHaveLength(0);
    expect(tx.activityLog.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'mesmo' }, data: expect.objectContaining({ exclusionMode: null, excludedBy: null, durationSec: expect.any(Number), physicalEventId: null }) }));
    expect(tx.activityTimeSeriesPoint.deleteMany).toHaveBeenCalledWith({ where: { activityLogId: 'mesmo' } });
  });
  it('treino novo comum nao e marcado como "voltou"', async () => {
    const { service } = build([], ['activity']);
    expect(await send(service)).not.toHaveProperty('returnedAfterExclusion');
  });
  it('sem autorização nada é gravado', async () => {
    await expect(send(build([], []).service)).rejects.toMatchObject({ status: 403 });
  });
  it('a IA só recebe com a segunda trava ligada no servidor', () => {
    expect(externalAiUnlockedFor('file_import', { get: () => undefined })).toBe(false);
    expect(externalAiUnlockedFor('file_import', { get: () => 'true' as never })).toBe(true);
  });
});

// 15/12/2026: a planilha do Strava segue a mesma regra do arquivo (excluido nao barra; so' registro ativo).
describe('planilha do Strava com treino excluido', () => {
  const csv = 'Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Filename\r\n111,"Mar 10, 2025, 1:00:00 PM",Corrida,Run,3600,10,\r\n';
  const build = (existing: unknown[]) => {
    const created: any[] = [];
    const tx = {
      $executeRaw: jest.fn(),
      activityLog: { findMany: jest.fn(async () => existing), create: jest.fn(async ({ data }: any) => { const row = { id: 'novo', exclusionMode: null, ...data }; created.push(row); return row; }), update: jest.fn(async ({ where }: any) => ({ id: where.id, exclusionMode: null })) },
      rawExternalActivity: { upsert: jest.fn(async () => ({ id: 'raw1' })) },
      importedActivityDetail: { upsert: jest.fn() },
    };
    const consent = { writeWhileAuthorized: jest.fn(async (_u: string, write: any) => write(tx, { allowed: new Set(['activity', 'activity_sensors']), ai: true })) };
    const link = { classify: jest.fn(async () => null), reconcileAffectedByIdentity: jest.fn() };
    return { service: new FileImportService({} as never, consent as never, link as never, {} as never), tx, created };
  };
  const old = { id: 'ex1', startedAt: new Date('2025-03-10T13:00:00Z'), durationSec: null, sport: 'corrida', provider: 'zepp', externalId: 'z1', exclusionMode: 'deleted' };

  it('linha sem arquivo cujo treino foi excluido: o treino volta e a data e avisada', async () => {
    const { service, created } = build([old]);
    const out: any = await service.importStravaSummary('u1', csv);
    if (out.status === 'rejected') throw new Error(out.message);
    expect(out.created).toBe(1);
    expect(out.completed).toBe(0);
    expect(out.returned).toHaveLength(1);
    expect(created).toHaveLength(1);
  });
  it('com registro ativo do mesmo treino continua apenas completando', async () => {
    const { service, created } = build([old, { ...old, id: 'ativo', exclusionMode: null, provider: 'polar', externalId: 'p1', durationSec: 3600 }]);
    const out: any = await service.importStravaSummary('u1', csv);
    expect(out).toMatchObject({ completed: 1, created: 0, returned: [] });
    expect(created).toHaveLength(0);
  });
  it('mesmo treino da planilha importado antes e excluido: reativa o registro em vez de criar outro', async () => {
    const { service, created, tx } = build([{ ...old, provider: 'file_import', externalId: 'start:2025-03-10T13:00:00' }]);
    const out: any = await service.importStravaSummary('u1', csv);
    expect(out).toMatchObject({ created: 1, returned: [expect.any(String)] });
    expect(created).toHaveLength(0);
    expect(tx.activityLog.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'ex1' }, data: expect.objectContaining({ exclusionMode: null, physicalEventId: null }) }));
  });
});
