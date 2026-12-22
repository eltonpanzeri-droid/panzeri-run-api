// E-mail de revisao da autorizacao do relogio (22/12/2026, ordem de Elton): depois que EXTENDED_HISTORY_ENABLED foi ligada, quem estava conectado com o texto antigo parou
// de sincronizar ate confirmar o texto novo. Funcao PURA (texto + HTML na identidade do Panzeri Run). Nao cita IA, "plano" nem "motor".
const NAVY = '#06122B';
const LIME = '#B1F700';
const LOGO = 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host/landing-assets/panzeri-run-logo-oficial-480.png';
export const APP_URL = 'https://panzerirun.eltonpanzeripersonal.com.br';
export const CONSENT_REVIEW_EMAIL_TRIGGER = 'consent_review_email';

export const CONSENT_REVIEW_PROVIDER_LABEL: Record<string, string> = { garmin: 'Garmin', coros: 'COROS', zepp: 'Zepp / Amazfit', apple_health: 'Apple Saúde' };

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function joinLabels(labels: string[]): string {
  if (labels.length <= 1) return labels[0] ?? 'seu relógio';
  return `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`;
}

export function consentReviewEmail(input: { firstName: string; providers: string[]; appUrl?: string }): { subject: string; text: string; html: string } {
  const appUrl = input.appUrl ?? APP_URL;
  const labels = input.providers.map((id) => CONSENT_REVIEW_PROVIDER_LABEL[id] ?? id);
  const where = joinLabels(labels);
  const subject = 'Falta 1 confirmação para o seu relógio voltar a sincronizar';
  const steps = [
    'Atualize o Panzeri Run para a versão mais recente (loja de aplicativos).',
    'Abra o Panzeri Run e entre em "Dispositivos e integrações".',
    `Toque em ${where}, leia o texto novo da autorização e confirme.`,
  ];
  const intro = `Atualizamos o texto da autorização de dados do seu relógio (${where}). Por segurança, a sincronização fica parada até você ler e confirmar o texto novo.`;
  const gap = 'Os treinos feitos desde que a sincronização parou não entram sozinhos. Depois de confirmar, os próximos chegam normalmente, e você pode lançar os anteriores manualmente no Panzeri Run, se quiser que apareçam no histórico.';
  const text = [`Olá, ${input.firstName}!`, '', intro, '', 'Como resolver, em 1 minuto:', ...steps.map((step, i) => `${i + 1}. ${step}`), '', gap, '', `Abra o Panzeri Run: ${appUrl}`].join('\n');

  const stepRows = steps.map((step, i) => `
        <tr><td style="padding:0 0 8px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;"><tr>
          <td width="56" align="center" valign="top" style="padding:12px 0 12px 12px;"><div style="background:${NAVY};color:${LIME};border-radius:10px;padding:8px 0;font-size:18px;font-weight:800;font-style:italic;">${i + 1}</div></td>
          <td valign="top" style="padding:14px 14px 14px 12px;font-size:15px;color:${NAVY};line-height:1.5;">${esc(step)}</td>
        </tr></table></td></tr>`).join('');

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${NAVY};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${NAVY};"><tr><td align="center" style="padding:16px 0;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
    <tr><td style="padding:0 20px 16px 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0B1A38;border-radius:16px;border-bottom:4px solid ${LIME};"><tr><td style="padding:24px;">
      <img src="${LOGO}" width="96" alt="Panzeri Run" style="display:block;border:0;height:auto;margin:0 0 12px 0;">
      <div style="font-size:24px;font-weight:800;font-style:italic;color:#ffffff;margin-top:8px;">Olá, ${esc(input.firstName)}! Falta 1 confirmação.</div>
      <div style="font-size:14px;color:#cbd5e1;margin-top:6px;line-height:1.5;">${esc(intro)}</div>
    </td></tr></table></td></tr>
    <tr><td style="padding:0 20px;"><div style="font-size:13px;font-weight:800;letter-spacing:1px;color:${LIME};margin:4px 0 12px 0;">COMO RESOLVER, EM 1 MINUTO</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stepRows}</table>
    </td></tr>
    <tr><td style="padding:8px 20px 16px 20px;"><div style="background:#ffffff;border-radius:14px;border:1px solid #e2e8f0;padding:18px;font-size:14px;color:#334155;line-height:1.6;">${esc(gap)}</div></td></tr>
    <tr><td align="center" style="padding:8px 20px 20px 20px;"><a href="${esc(appUrl)}" style="display:inline-block;background:${LIME};color:${NAVY};font-weight:800;font-style:italic;font-size:16px;text-decoration:none;border-radius:12px;padding:14px 28px;">Abrir o Panzeri Run</a></td></tr>
  </table>
</td></tr></table></body></html>`;
  return { subject, text, html };
}
