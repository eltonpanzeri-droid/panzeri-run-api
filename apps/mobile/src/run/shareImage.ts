import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { captureNode } from './captureWeb';
import * as Sharing from 'expo-sharing';

// Compartilhar o cartao como IMAGEM (06/12/2026, Elton: no PWA do iPhone os cartoes apareciam mas nao compartilhavam). No navegador a captura devolve um endereco "data:" e o Safari tratava como link;
// aqui o cartao vira um arquivo PNG de verdade, entregue a folha de compartilhar do aparelho (navigator.share com arquivo) ou, sem ela, baixado. Aplicativo nativo segue como antes.
export const IS_WEB = Platform.OS === 'web';

export async function makeCardFile(node: unknown, minWidth?: number): Promise<File> {
  const dataUri = await captureNode(node, minWidth);
  const blob = await (await fetch(dataUri)).blob();
  return new File([blob], 'panzeri-run.png', { type: 'image/png' });
}

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

// Chamar DIRETO do toque da aluna, com o arquivo ja' pronto: o iPhone so' abre a folha de compartilhar se o pedido vier logo apos o toque.
export async function shareCardFile(file: File, title: string): Promise<ShareOutcome> {
  const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
  if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return 'shared';
    } catch (error) {
      if ((error as { name?: string })?.name === 'AbortError') return 'cancelled';
      // qualquer outra falha cai no download abaixo
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

// Prepara o arquivo no navegador assim que o cartao termina de aparecer (e a cada mudanca de modelo), para o toque em "Compartilhar" ja' encontrar tudo pronto.
export function useWebCardFile(cardRef: { current: unknown }, active: boolean, deps: ReadonlyArray<unknown>, minWidth?: number): { file: File | null; failed: boolean } {
  const [state, setState] = useState<{ file: File | null; failed: boolean }>({ file: null, failed: false });
  useEffect(() => {
    if (!IS_WEB || !active) return undefined;
    let alive = true;
    setState({ file: null, failed: false });
    const timer = setTimeout(async () => {
      try {
        if (!cardRef.current) throw new Error('sem cartao');
        const file = await makeCardFile(cardRef.current, minWidth);
        if (alive) setState({ file, failed: false });
      } catch {
        if (alive) setState({ file: null, failed: true });
      }
    }, 900);
    return () => { alive = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ...deps]);
  return state;
}

export async function shareCardNative(node: unknown, width?: number): Promise<void> {
  // Com largura pedida, a imagem sai nesse tamanho, na mesma proporcao do cartao na tela.
  const size = width ? await new Promise<{ width: number; height: number } | null>((resolve) => {
    const view = node as { measure?: (callback: (x: number, y: number, w: number, h: number) => void) => void };
    if (!view.measure) return resolve(null);
    view.measure((_x, _y, w, h) => resolve(w > 0 && h > 0 ? { width, height: Math.round((width * h) / w) } : null));
  }) : null;
  const uri = await captureRef(node as never, { format: 'png', quality: 1, result: 'tmpfile', ...(size ?? {}) });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Compartilhar treino' });
}
