// E-mail de atualização de permissões (26/12/2026, ordem de Elton): enviado a todas as alunas em 27/12 às 9h. Funcao PURA (texto + HTML na identidade do Panzeri Run).
// Texto de aluna: sem travessão, sem vírgula antes de "e", fala "Panzeri Run" e "programa de treino" (nunca IA, motor ou plano).
const NAVY = '#06122B';
const LIME = '#B1F700';
const LOGO = 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host/landing-assets/panzeri-run-logo-oficial-480.png';
export const PERMISSIONS_UPDATE_APP_URL = 'https://panzerirun.eltonpanzeripersonal.com.br';
export const PERMISSIONS_UPDATE_EMAIL_TRIGGER = 'permissions_update_email';

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function permissionsUpdateEmail(input: { firstName: string; appUrl?: string }): { subject: string; text: string; html: string } {
  const appUrl = input.appUrl ?? PERMISSIONS_UPDATE_APP_URL;
  const subject = 'Melhorias no Panzeri Run: confira as suas permissões';
  const headline = `Olá, ${input.firstName}! Estamos sempre melhorando o Panzeri Run.`;
  const intro = 'Algumas dessas melhorias dependem de uma atualização das suas permissões. Por isso, de tempos em tempos, pedimos que você confira essa tela.';
  const steps = [
    'Abra o Panzeri Run e entre em "Menu".',
    'Toque em "Dispositivos e integrações".',
    'Confira as suas permissões e atualize o que for pedido, para que mais dados cheguem ao Panzeri Run.',
  ];
  const whyTitle = 'Por que pedimos isso de novo?';
  const why = 'Porque cuidamos dos seus dados com muita responsabilidade e privacidade. Nenhum grupo de dados novo passa a ser coletado sem a sua autorização, você escolhe o que compartilha e pode retirar a autorização quando quiser. Quando você atualiza as permissões, as informações que chegam nos ajudam a melhorar o seu programa de treino.';
  const text = [`Olá, ${input.firstName}!`, '', 'Estamos sempre melhorando o Panzeri Run.', '', intro, '', 'Como atualizar, em 1 minuto:', ...steps.map((step, i) => `${i + 1}. ${step}`), '', whyTitle, why, '', `Abra o Panzeri Run: ${appUrl}`].join('\n');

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
      <div style="font-size:24px;font-weight:800;font-style:italic;color:#ffffff;margin-top:8px;">${esc(headline)}</div>
      <div style="font-size:14px;color:#cbd5e1;margin-top:6px;line-height:1.5;">${esc(intro)}</div>
    </td></tr></table></td></tr>
    <tr><td style="padding:0 20px;"><div style="font-size:13px;font-weight:800;letter-spacing:1px;color:${LIME};margin:4px 0 12px 0;">COMO ATUALIZAR, EM 1 MINUTO</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stepRows}</table>
    </td></tr>
    <tr><td style="padding:8px 20px 16px 20px;"><div style="background:#ffffff;border-radius:14px;border:1px solid #e2e8f0;padding:18px;font-size:14px;color:#334155;line-height:1.6;"><div style="font-size:15px;font-weight:800;color:${NAVY};margin-bottom:6px;">${esc(whyTitle)}</div>${esc(why)}</div></td></tr>
    <tr><td align="center" style="padding:8px 20px 20px 20px;"><a href="${esc(appUrl)}" style="display:inline-block;background:${LIME};color:${NAVY};font-weight:800;font-style:italic;font-size:16px;text-decoration:none;border-radius:12px;padding:14px 28px;">Abrir o Panzeri Run</a></td></tr>
  </table>
</td></tr></table></body></html>`;
  return { subject, text, html };
}
