import { fileDetails } from '../src/file-import/file-details';
import { withoutPositions } from '../src/file-import/file-import.service';
import { readStravaSummary, stravaDate } from '../src/file-import/strava-summary';

const header = 'Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Filename,Elapsed Time,Moving Time,Distance,Elevation Gain,Activity Gear,Perceived Exertion';
const csv = `${header}\r\n1,"Dec 13, 2025, 10:22:01 PM","Longo, com chuva",Run,3600,10.02,activities/1.fit.gz,3600.0,3500,10020.5,80,Tênis azul,7\r\n2,"Dec 14, 2025, 9:00:00 AM",Academia,Weight Training,2700,0,,2700,2700,0,,,\r\n`;

describe('guardar tudo na importação', () => {
  it('lê a planilha do Strava com colunas repetidas, vírgula dentro do texto e todas as colunas preenchidas', () => {
    const rows = readStravaSummary(csv)!;
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ stravaId: '1', modality: 'corrida', distanceMeters: 10021, movingSec: 3500, elevationGain: 80, fileName: 'activities/1.fit.gz' });
    expect(rows[0].startedAt.toISOString()).toBe('2025-12-13T22:22:01.000Z');
    expect(rows[0].columns['Activity Name']).toBe('Longo, com chuva');
    expect(rows[0].columns['Activity Gear']).toBe('Tênis azul');
    expect(rows[1]).toMatchObject({ modality: 'forca', distanceMeters: null, fileName: null });
  });

  it('entende a data em português e recusa planilha desconhecida', () => {
    expect(stravaDate('13 de dez. de 2025, 10:22:01')?.toISOString()).toBe('2025-12-13T10:22:01.000Z');
    expect(readStravaSummary('a,b\n1,2\n')).toBeNull();
  });

  it('guarda nome, anotação e temperatura do GPX', async () => {
    const gpx = '<gpx creator="Relogio X"><trk><name>Volta no parque</name><desc>Dor leve no joelho</desc><trkseg><trkpt><extensions><gpxtpx:atemp>24</gpxtpx:atemp></extensions></trkpt></trkseg></trk></gpx>';
    expect(await fileDetails(Buffer.from(gpx), 'gpx')).toEqual({ format: 'gpx', creator: 'Relogio X', name: 'Volta no parque', description: 'Dor leve no joelho', temperatureAvgC: 24 });
  });

  it('sem autorização de percurso não sobra coordenada nem altitude', () => {
    const clean = withoutPositions({ laps: [{ start_position_lat: 1, end_position_long: 2, total_ascent: 3, avg_altitude: 4, total_distance: 5 }], 'Ganho de elevação': '80', 'Elevation Gain': '80' });
    expect(clean).toEqual({ laps: [{ total_distance: 5 }] });
  });
});
