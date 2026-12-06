// Navegador (PWA): a biblioteca react-native-view-shot chama findNodeHandle, que NAO existe na web (erro em todo compartilhamento do iPhone ate' 06/12/2026). Usa direto o modulo web dela,
// que recebe o elemento da pagina e devolve o PNG como "data:".
// @ts-expect-error modulo JS sem tipos
import RNViewShot from 'react-native-view-shot/src/RNViewShot.web';

export function captureNode(node: unknown): Promise<string> {
  return (RNViewShot as { captureRef: (view: unknown, options: object) => Promise<string> }).captureRef(node, { format: 'png', quality: 1, result: 'data-uri' });
}
