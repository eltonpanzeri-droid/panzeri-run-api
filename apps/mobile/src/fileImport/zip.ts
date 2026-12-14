// Leitor de ZIP no navegador (Importar historico, 13/12/2026): o ZIP e' aberto no aparelho do aluno e so' os arquivos de treino saem dele; fotos, mensagens e o resto da exportacao nao sao enviados.
export interface PickedFile { name: string; read: () => Promise<Blob> }

const ACTIVITY = /\.(fit|gpx|tcx)(\.gz)?$/i;
const MAX_ENTRY_BYTES = 25 * 1024 * 1024;
// A exportacao da Garmin guarda os treinos em ZIPs dentro do ZIP: abre um nivel.
const MAX_INNER_ZIP_BYTES = 600 * 1024 * 1024;

export const isActivityName = (name: string): boolean => ACTIVITY.test(name) && !name.startsWith('__MACOSX/') && !/(^|\/)\./.test(name);

const view = async (blob: Blob, start: number, end: number) => new DataView(await blob.slice(start, end).arrayBuffer());

// Descompacta contando os bytes: o tamanho declarado no ZIP nao e' confiavel.
async function inflate(blob: Blob, limit: number): Promise<Blob> {
  const Stream = (globalThis as unknown as { DecompressionStream?: new (format: string) => unknown }).DecompressionStream;
  if (!Stream) throw new Error('Este navegador não abre ZIP. Atualize o navegador ou envie os arquivos descompactados.');
  const piped = (blob as unknown as { stream: () => { pipeThrough: (s: unknown) => unknown } }).stream().pipeThrough(new Stream('deflate-raw'));
  const reader = (piped as { getReader: () => { read: () => Promise<{ done: boolean; value?: Uint8Array }>; cancel: () => Promise<void> } }).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done || !value) return new Blob(chunks as never);
    total += value.byteLength;
    if (total > limit) { await reader.cancel(); throw new Error('arquivo grande demais.'); }
    chunks.push(value);
  }
}

export async function listZipActivities(file: Blob, depth = 0): Promise<PickedFile[]> {
  const tailStart = Math.max(0, file.size - 65_557);
  const tail = await view(file, tailStart, file.size);
  let end = -1;
  for (let i = tail.byteLength - 22; i >= 0; i -= 1) if (tail.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('Não foi possível abrir o ZIP.');
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const offset = tail.getUint32(end + 16, true);
  if (count === 0xffff || offset === 0xffffffff) throw new Error('ZIP grande demais. Descompacte e envie os arquivos em partes.');
  const directory = await view(file, offset, offset + size);
  const decoder = new TextDecoder();
  const out: PickedFile[] = [];
  let at = 0;
  for (let n = 0; n < count && at + 46 <= directory.byteLength; n += 1) {
    if (directory.getUint32(at, true) !== 0x02014b50) break;
    const method = directory.getUint16(at + 10, true);
    const compressed = directory.getUint32(at + 20, true);
    const uncompressed = directory.getUint32(at + 24, true);
    const nameLength = directory.getUint16(at + 28, true);
    const extra = directory.getUint16(at + 30, true);
    const comment = directory.getUint16(at + 32, true);
    const local = directory.getUint32(at + 42, true);
    const name = decoder.decode(new Uint8Array(directory.buffer, at + 46, nameLength));
    at += 46 + nameLength + extra + comment;
    const inner = depth === 0 && /\.zip$/i.test(name) && !name.startsWith('__MACOSX/');
    const limit = inner ? MAX_INNER_ZIP_BYTES : MAX_ENTRY_BYTES;
    if ((!inner && !isActivityName(name)) || uncompressed > limit || (method !== 0 && method !== 8)) continue;
    const read = async () => {
      const header = await view(file, local, local + 30);
      const start = local + 30 + header.getUint16(26, true) + header.getUint16(28, true);
      const data = file.slice(start, start + compressed);
      return method === 0 ? data : inflate(data, limit);
    };
    if (inner) out.push(...(await listZipActivities(await read(), depth + 1)));
    else out.push({ name, read });
  }
  return out;
}
