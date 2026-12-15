import { gzipSync } from 'node:zlib';
import { zipSync, strToU8 } from '../../mobile/node_modules/fflate';
import { ActivityFileError, readActivityFile } from '../src/file-import/activity-file';
import { isActivityName, isSummaryName, listZipActivities, memorySource } from '../../mobile/src/fileImport/zip';
import { buildSyntheticFit } from './helpers/synthetic-fit';

// 14/12/2026 (Elton): a importacao depende do FORMATO do arquivo, nao da empresa. Todos os formatos aceitos, soltos, comprimidos e dentro de ZIP.
const options = { timezoneOffsetMinutes: -180, fallbackModality: 'outra', now: new Date('2026-12-14T00:00:00Z') };
const start = new Date('2026-10-18T09:00:00Z');
const at = (sec: number) => new Date(start.getTime() + sec * 1000).toISOString();

const fit = buildSyntheticFit({ start, seconds: 600, speedMs: 3 });
const gpx = `﻿<?xml version="1.0" encoding="UTF-8"?>\r\n<gpx version="1.1" creator="qualquer"><trk><trkseg>${Array.from({ length: 601 }, (_, i) => `<trkpt lat="${(-25 + i * 0.000027).toFixed(6)}" lon="-49.0"><time>${at(i)}</time></trkpt>`).join('')}</trkseg></trk></gpx>`;
// alguns exportadores escrevem espacos antes da declaracao e usam prefixos de namespace nas extensoes
const tcx = `          <?xml version="1.0" encoding="UTF-8"?><TrainingCenterDatabase xmlns:ns3="x"><Activities><Activity Sport="Running"><Id>${at(0)}</Id><Lap StartTime="${at(0)}"><TotalTimeSeconds>600.0</TotalTimeSeconds><DistanceMeters>1800.0</DistanceMeters><Track>
<Trackpoint><Time>${at(0)}</Time><DistanceMeters>0.0</DistanceMeters><Extensions><ns3:TPX><ns3:Speed>3.0</ns3:Speed></ns3:TPX></Extensions></Trackpoint>
<Trackpoint><Time>${at(600)}</Time><DistanceMeters>1800.0</DistanceMeters></Trackpoint></Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

const files: Record<string, Buffer> = { 'a.fit': fit, 'b.gpx': Buffer.from(gpx), 'c.tcx': Buffer.from(tcx) };

describe('importação por formato de arquivo', () => {
  it.each(Object.keys(files))('%s: solto e comprimido (.gz) dão o mesmo treino', async (name) => {
    const plain = await readActivityFile(files[name], options);
    expect(plain.format).toBe(name.split('.')[1]);
    expect(plain.startedAt.toISOString()).toBe(start.toISOString());
    expect(plain.durationSec).toBeGreaterThanOrEqual(599);
    expect(plain.durationSec).toBeLessThanOrEqual(601);
    expect(plain.distanceMeters).toBeGreaterThan(1750);
    expect(plain.distanceMeters).toBeLessThan(1850);
    await expect(readActivityFile(gzipSync(files[name]), options)).resolves.toMatchObject({ format: plain.format, distanceMeters: plain.distanceMeters });
  });

  it('ZIP com os três formatos, .gz, maiúsculas, pastas e um ZIP dentro do ZIP: tudo é encontrado e lido', async () => {
    const zip = zipSync({
      'activities/1.fit.gz': new Uint8Array(gzipSync(fit)),
      'activities/2.GPX': new Uint8Array(files['b.gpx']),
      'activities/3.tcx.gz': new Uint8Array(gzipSync(files['c.tcx'])),
      'uploads/pacote.zip': zipSync({ '4.FIT': new Uint8Array(fit) }),
      'activities.csv': strToU8('a,b'),
      'fotos/x.jpg': strToU8('x'),
    });
    const picked = await listZipActivities(memorySource(zip), 10_000_000);
    const activities = picked.filter((item) => isActivityName(item.name));
    expect(activities.map((item) => item.name).sort()).toEqual(['4.FIT', 'activities/1.fit.gz', 'activities/2.GPX', 'activities/3.tcx.gz']);
    expect(picked.filter((item) => isSummaryName(item.name))).toHaveLength(1);
    for (const item of activities) {
      await expect(readActivityFile(Buffer.from((await item.read()) as Uint8Array), options)).resolves.toMatchObject({ startedAt: start });
    }
  });

  it('FIT: corrida, caminhada e bicicleta saem com a modalidade do arquivo; multiesporte é recusado com aviso', async () => {
    const modality = async (sport: number) => (await readActivityFile(buildSyntheticFit({ start, sport }), options)).modality;
    expect([await modality(1), await modality(11), await modality(2)]).toEqual(['corrida', 'caminhada', 'bike']);
    await expect(readActivityFile(buildSyntheticFit({ start, sessions: 2 }), options)).rejects.toMatchObject({ code: 'multiple_activities' } as Partial<ActivityFileError>);
  });
});
