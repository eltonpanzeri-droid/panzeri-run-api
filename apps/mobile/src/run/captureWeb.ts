// Aplicativo nativo: nao usa esta captura (o Metro escolhe captureWeb.web.ts no navegador).
export function captureNode(_node: unknown, _minWidth?: number): Promise<string> {
  return Promise.reject(new Error('captura web indisponivel no aplicativo nativo'));
}
