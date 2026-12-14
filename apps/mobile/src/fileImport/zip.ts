// Leitor de ZIP no aparelho (Importar historico, 13/12/2026; aplicativo das lojas em 14/12/2026): o ZIP e' aberto no aparelho do aluno e so' os arquivos de treino saem dele; fotos, mensagens e o resto
// da exportacao nao sao enviados. Sem dependencia de tela: o navegador e o aplicativo entram pelo ByteSource.
import { Inflate } from 'fflate';

export type UploadBody = Blob | Uint8Array;

export interface ByteSource {
  size: number;
  bytes: (start: number, end: number) => Promise<Uint8Array>;
  part: (start: number, end: number) => ByteSource;
  /** Descompacta (deflate puro) a fonte inteira; o tamanho declarado no ZIP nao e' confiavel, por isso conta os bytes. */
  inflate: (limit: number) => Promise<ByteSource>;
  whole: () => Promise<UploadBody>;
}

export interface PickedFile { name: string; read: () => Promise<UploadBody> }

const ACTIVITY = /\.(fit|gpx|tcx)(\.gz)?$/i;
const MAX_ENTRY_BYTES = 25 * 1024 * 1024;
const TOO_BIG = 'arquivo grande demais.';
const CHUNK = 256 * 1024;

export const isActivityName = (name: string): boolean => ACTIVITY.test(name) && !name.startsWith('__MACOSX/') && !/(^|\/)\./.test(name);
/** Planilha da exportacao do Strava (nome, tenis, esforco e treinos registrados a' mao). */
export const isSummaryName = (name: string): boolean => /(^|\/)activities\.csv$/i.test(name) && !name.startsWith('__MACOSX/');

async function inflateChunks(source: ByteSource, limit: number): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const stream = new Inflate((chunk) => {
    total += chunk.byteLength;
    if (total > limit) throw new Error(TOO_BIG);
    chunks.push(chunk);
  });
  for (let at = 0; at < source.size; at += CHUNK) {
    stream.push(await source.bytes(at, Math.min(source.size, at + CHUNK)), at + CHUNK >= source.size);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.byteLength; }
  return out;
}

export function memorySource(data: Uint8Array): ByteSource {
  const source: ByteSource = {
    size: data.byteLength,
    bytes: async (start, end) => data.slice(start, end),
    part: (start, end) => memorySource(data.subarray(start, end)),
    inflate: async (limit) => memorySource(await inflateChunks(source, limit)),
    whole: async () => data.slice(),
  };
  return source;
}

/** Fonte que le por trechos (arquivo no aparelho): o ZIP nao precisa caber inteiro na memoria. */
export function rangedSource(size: number, read: (start: number, length: number) => Uint8Array): ByteSource {
  const source: ByteSource = {
    size,
    bytes: async (start, end) => read(start, Math.max(0, Math.min(size, end) - start)),
    part: (from, to) => rangedSource(Math.max(0, Math.min(size, to) - from), (start, length) => read(from + start, length)),
    inflate: async (limit) => memorySource(await inflateChunks(source, limit)),
    whole: async () => read(0, size),
  };
  return source;
}

// Navegador: mantem o descompactador do proprio navegador, que nao carrega o arquivo inteiro na memoria.
export function blobSource(blob: Blob): ByteSource {
  return {
    size: blob.size,
    bytes: async (start, end) => new Uint8Array(await blob.slice(start, end).arrayBuffer()),
    part: (start, end) => blobSource(blob.slice(start, end)),
    inflate: async (limit) => {
      const Stream = (globalThis as unknown as { DecompressionStream?: new (format: string) => unknown }).DecompressionStream;
      if (!Stream) throw new Error('Este navegador não abre ZIP. Atualize o navegador ou envie os arquivos descompactados.');
      const piped = (blob as unknown as { stream: () => { pipeThrough: (s: unknown) => unknown } }).stream().pipeThrough(new Stream('deflate-raw'));
      const reader = (piped as { getReader: () => { read: () => Promise<{ done: boolean; value?: Uint8Array }>; cancel: () => Promise<void> } }).getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done || !value) return blobSource(new Blob(chunks as never));
        total += value.byteLength;
        if (total > limit) { await reader.cancel(); throw new Error(TOO_BIG); }
        chunks.push(value);
      }
    },
    whole: async () => blob,
  };
}

const view = async (source: ByteSource, start: number, end: number) => {
  const data = await source.bytes(start, end);
  return new DataView(data.buffer, data.byteOffset, data.byteLength);
};

// Nomes de arquivo em UTF-8 (sem depender de TextDecoder, que falta em alguns aparelhos).
function utf8(data: Uint8Array): string {
  let raw = '';
  for (let i = 0; i < data.length; i += 1) raw += `%${data[i].toString(16).padStart(2, '0')}`;
  try { return decodeURIComponent(raw); } catch { return Array.from(data, (c) => String.fromCharCode(c)).join(''); }
}

/** `maxInnerBytes`: a exportacao da Garmin guarda os treinos em ZIPs dentro do ZIP (abre um nivel). O celular aguenta menos que o computador. */
export async function listZipActivities(file: ByteSource, maxInnerBytes: number, depth = 0): Promise<PickedFile[]> {
  const tailStart = Math.max(0, file.size - 65_557);
  const tail = await view(file, tailStart, file.size);
  let end = -1;
  for (let i = tail.byteLength - 22; i >= 0; i -= 1) if (tail.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('Não foi possível abrir o ZIP.');
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const offset = tail.getUint32(end + 16, true);
  if (count === 0xffff || offset === 0xffffffff) throw new Error('ZIP grande demais. Descompacte e envie os arquivos em partes.');
  const directoryBytes = await file.bytes(offset, offset + size);
  const directory = new DataView(directoryBytes.buffer, directoryBytes.byteOffset, directoryBytes.byteLength);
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
    const name = utf8(directoryBytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + extra + comment;
    const inner = depth === 0 && /\.zip$/i.test(name) && !name.startsWith('__MACOSX/');
    if ((!inner && !isActivityName(name) && !isSummaryName(name)) || (method !== 0 && method !== 8)) continue;
    const limit = inner ? maxInnerBytes : MAX_ENTRY_BYTES;
    if (uncompressed > limit) {
      // Nunca sumir em silencio: o arquivo aparece na lista dos que nao entraram.
      out.push({ name, read: async () => { throw new Error(inner ? 'ZIP interno grande demais para este aparelho. Envie pelo navegador de um computador.' : TOO_BIG); } });
      continue;
    }
    const read = async (): Promise<ByteSource> => {
      const header = await view(file, local, local + 30);
      const start = local + 30 + header.getUint16(26, true) + header.getUint16(28, true);
      const data = file.part(start, start + compressed);
      return method === 0 ? data : data.inflate(limit);
    };
    if (inner) out.push(...(await listZipActivities(await read(), maxInnerBytes, depth + 1)));
    else out.push({ name, read: async () => (await read()).whole() });
  }
  return out;
}
