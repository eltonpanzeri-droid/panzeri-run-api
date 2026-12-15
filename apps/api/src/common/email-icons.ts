// Icones dos e-mails (15/12/2026): PNG verde-limao sobre circulo azul-marinho, servidos pela API em /landing-assets/icon-<nome>.png (gerados por identidade-visual-panzeri-run/icones-email/gerar_icones.py).
export type EmailIcon = 'run' | 'clock' | 'check' | 'flame' | 'route' | 'gauge' | 'dumbbell' | 'medal' | 'calendar' | 'flag' | 'heart';
export const EMAIL_ASSET_BASE = 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host/landing-assets';

// Imagem decorativa (alt vazio: o texto ao lado ja diz a informacao).
export function emailIcon(name: EmailIcon, size = 32, base: string = EMAIL_ASSET_BASE): string {
  return `<img src="${base}/icon-${name}.png" width="${size}" height="${size}" alt="" style="display:block;border:0;width:${size}px;height:${size}px">`;
}
