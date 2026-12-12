// Navegador (PWA): a biblioteca react-native-view-shot chama findNodeHandle, que NAO existe na web (erro em todo compartilhamento do iPhone ate' 06/12/2026), e tambem nao deixa pedir fundo
// transparente (o cartao "sem fundo" saia com fundo branco). Por isso a captura usa o html2canvas direto, com fundo transparente, e devolve o PNG como "data:".
// @ts-expect-error html2canvas e' resolvido pelo metro.config.js (fica ao lado do react-native-view-shot)
import html2canvas from 'html2canvas';

// Nitidez (12/12/2026): o <Image> da web e' um fundo CSS, que o html2canvas reduz ao tamanho da tela antes de ampliar (arte borrada na exportacao). Na copia usada
// para a captura, o fundo vira um <img> do mesmo tamanho e posicao, desenhado com a resolucao original do arquivo.
async function sharpenImages(root: HTMLElement): Promise<void> {
  const view = root.ownerDocument.defaultView;
  if (!view) return;
  const jobs = Array.from(root.querySelectorAll<HTMLElement>('div')).map(async (box) => {
    const style = view.getComputedStyle(box);
    const url = /^url\("(.+)"\)$/.exec(style.backgroundImage)?.[1];
    const fit = style.backgroundSize;
    if (!url || (fit !== 'contain' && fit !== 'cover') || !box.clientWidth || !box.clientHeight) return;
    const image = root.ownerDocument.createElement('img');
    image.src = url;
    try { await image.decode(); } catch { return; } // sem a imagem carregada, fica o desenho antigo
    const ratio = (fit === 'contain' ? Math.min : Math.max)(box.clientWidth / image.naturalWidth, box.clientHeight / image.naturalHeight);
    const width = image.naturalWidth * ratio;
    const height = image.naturalHeight * ratio;
    image.style.cssText = `position:absolute;max-width:none;width:${width}px;height:${height}px;left:${(box.clientWidth - width) / 2}px;top:${(box.clientHeight - height) / 2}px`;
    box.style.backgroundImage = 'none';
    box.style.overflow = 'hidden';
    box.appendChild(image);
  });
  await Promise.all(jobs);
}

export async function captureNode(node: unknown, minWidth?: number): Promise<string> {
  const shown = (node as { offsetWidth?: number }).offsetWidth ?? 0;
  const scale = minWidth && shown > 0 ? Math.max(2, minWidth / shown) : 2;
  const canvas = await (html2canvas as (element: unknown, options: object) => Promise<HTMLCanvasElement>)(node, { backgroundColor: null, scale, useCORS: true, onclone: (_doc: Document, element: HTMLElement) => sharpenImages(element) });
  return canvas.toDataURL('image/png');
}
