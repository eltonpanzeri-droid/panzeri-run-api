// Navegador (PWA): a biblioteca react-native-view-shot chama findNodeHandle, que NAO existe na web (erro em todo compartilhamento do iPhone ate' 06/12/2026), e tambem nao deixa pedir fundo
// transparente (o cartao "sem fundo" saia com fundo branco). Por isso a captura usa o html2canvas direto, com fundo transparente, e devolve o PNG como "data:".
// @ts-expect-error html2canvas e' resolvido pelo metro.config.js (fica ao lado do react-native-view-shot)
import html2canvas from 'html2canvas';

export async function captureNode(node: unknown, minWidth?: number): Promise<string> {
  const shown = (node as { offsetWidth?: number }).offsetWidth ?? 0;
  const scale = minWidth && shown > 0 ? Math.max(2, minWidth / shown) : 2;
  const canvas = await (html2canvas as (element: unknown, options: object) => Promise<HTMLCanvasElement>)(node, { backgroundColor: null, scale, useCORS: true });
  return canvas.toDataURL('image/png');
}
