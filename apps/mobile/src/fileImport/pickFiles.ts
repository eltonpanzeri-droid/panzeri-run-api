// Aplicativo das lojas: seletor de arquivos do aparelho (14/12/2026). Na web vale pickFiles.web.ts.
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Alert } from 'react-native';
import { ByteSource, rangedSource } from './zip';

export interface InputFile { name: string; source: ByteSource; release: () => void }

/** ZIP interno (Garmin) e' descompactado na memoria: limite menor no celular. */
export const MAX_INNER_ZIP_BYTES = 150 * 1024 * 1024;

export async function pickFiles(): Promise<InputFile[]> {
  // '*/*' de proposito: FIT, GPX e TCX nao tem tipo registrado no Android; o nome do arquivo e' conferido depois.
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: true, copyToCacheDirectory: true });
  if (result.canceled) return [];
  return result.assets.map((asset) => {
    const file = new File(asset.uri);
    const handle = file.open();
    return {
      name: asset.name,
      source: rangedSource(handle.size ?? asset.size ?? 0, (start, length) => { handle.offset = start; return handle.readBytes(length); }),
      // apaga a copia temporaria depois do envio
      release: () => { try { handle.close(); file.delete(); } catch { /* a copia some com o cache do sistema */ } },
    };
  });
}

export function confirmDestructive(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert('Confirmar', message, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Excluir', style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
