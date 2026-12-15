// Navegador: seletor de arquivos da propria pagina.
import { blobSource, ByteSource } from './zip';

export interface InputFile { name: string; source: ByteSource; release: () => void }

export const MAX_INNER_ZIP_BYTES = 600 * 1024 * 1024;

export function pickFiles(): Promise<InputFile[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = '.fit,.gpx,.tcx,.gz,.zip,.csv';
    input.onchange = () => resolve(Array.from(input.files ?? []).map((file) => ({ name: file.name, source: blobSource(file), release: () => undefined })));
    input.click();
  });
}

export function confirmDestructive(message: string): Promise<boolean> {
  return Promise.resolve(window.confirm(message));
}
