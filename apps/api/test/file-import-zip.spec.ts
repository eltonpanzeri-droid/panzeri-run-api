import { zipSync, strToU8, strFromU8 } from '../../mobile/node_modules/fflate';
import { blobSource, listZipActivities, memorySource, rangedSource } from '../../mobile/src/fileImport/zip';

// Leitor de ZIP usado no aplicativo das lojas (14/12/2026): sem DecompressionStream, lendo o arquivo por trechos.
const source = (data: Uint8Array) => rangedSource(data.byteLength, (start, length) => data.slice(start, start + length));
const gpx = '<gpx>' + 'a'.repeat(600_000) + '</gpx>';

describe('leitor de ZIP do aplicativo', () => {
  it('entrega só os arquivos de treino, inclusive os do ZIP interno e com acento no nome', async () => {
    const inner = zipSync({ 'corrida interna.fit': strToU8('fit-interno') });
    const zip = zipSync({ 'atividades/manhã.gpx': strToU8(gpx), 'foto.jpg': strToU8('x'), '__MACOSX/a.fit': strToU8('x'), 'DI_CONNECT/upload.zip': inner });
    const picked = await listZipActivities(source(zip), 10_000_000);
    expect(picked.map((p) => p.name).sort()).toEqual(['atividades/manhã.gpx', 'corrida interna.fit']);
    for (const item of picked) {
      const body = strFromU8((await item.read()) as Uint8Array);
      expect(body).toBe(item.name.endsWith('.gpx') ? gpx : 'fit-interno');
    }
  });

  it('no navegador (arquivo como Blob) continua entregando o mesmo conteúdo', async () => {
    const picked = await listZipActivities(blobSource(new Blob([zipSync({ 'a.gpx': strToU8(gpx) }) as never])), 10_000_000);
    expect(await ((await picked[0].read()) as Blob).text()).toBe(gpx);
  });

  it('ZIP interno grande demais não some em silêncio', async () => {
    const zip = zipSync({ 'upload.zip': zipSync({ 'a.fit': strToU8('abc'.repeat(100)) }) });
    const picked = await listZipActivities(memorySource(zip), 10);
    expect(picked).toHaveLength(1);
    await expect(picked[0].read()).rejects.toThrow('grande demais');
  });

  it('arquivo que não é ZIP avisa', async () => {
    await expect(listZipActivities(memorySource(strToU8('nada')), 10)).rejects.toThrow('Não foi possível abrir o ZIP');
  });
});
