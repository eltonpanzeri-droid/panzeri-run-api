// E-mail UNICO (23/12/2026, ordem de Elton): avisa quem tem relogio conectado que os treinos de 21, 22 e 23/12 podem nao ter chegado ao Panzeri Run e que, se faltar, e' preciso registrar a mao.
// Funcao PURA (texto + HTML na identidade do Panzeri Run). Nao cita IA, "plano" nem "motor". Nao promete recuperacao automatica.
import { APP_URL, CONSENT_REVIEW_PROVIDER_LABEL, joinLabels } from './consent-review-email';

const NAVY = '#06122B';
const LIME = '#B1F700';
const LOGO = 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host/landing-assets/panzeri-run-logo-oficial-480.png';
export const MISSED_WORKOUTS_EMAIL_TRIGGER = 'missed_workouts_notice_20261223';

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function missedWorkoutsEmail(input: { firstName: string; providers: string[]; alsoGotConsentNotice: boolean; appUrl?: string }): { subject: string; text: string; html: string } {
  const appUrl = input.appUrl ?? APP_URL;
  const where = joinLabels(input.providers.map((id) => CONSENT_REVIEW_PROVIDER_LABEL[id] ?? id));
  const subject = 'Seus treinos de 21, 22 e 23/12 podem não ter chegado ao Panzeri Run';
  const intro = `Entre os dias 21 e 23/12, uma falha no Panzeri Run pode ter impedido que os treinos gravados no seu relógio (${where}) chegassem até nós. Já corrigimos, e os treinos novos voltam a chegar sozinhos.`;
  const steps = [
    'Abra o Panzeri Run e vá na tela "Semana".',
    'Toque no treino do dia (ou em "Adicionar treino", se ele não estava no seu programa).',
    'Informe tempo, distância e como foi, e salve.',
  ];
  const why = 'Vale registrar: sem o registro, o treino não conta como feito e não entra na sua Evolução.';
  const consentLine = input.alsoGotConsentNotice ? 'Se você recebeu o aviso pedindo para confirmar a autorização do relógio, pode ignorá-lo: não precisa mais confirmar nada.' : null;
  const closing = 'Você não precisa desconectar o relógio nem refazer nada. Se tiver qualquer dúvida, é só responder esta mensagem.';
  const text = [`Olá, ${input.firstName}!`, '', intro, '', 'Se você treinou nesses dias e o treino não aparece, registre manualmente:', ...steps.map((step, i) => `${i + 1}. ${step}`), '', why, ...(consentLine ? ['', consentLine] : []), '', closing, '', `Abra o Panzeri Run: ${appUrl}`].join('\n');

  const stepRows = steps.map((step, i) => `
        <tr><td style="padding:0 0 8px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;"><tr>
          <td width="56" align="center" valign="top" style="padding:12px 0 12px 12px;"><div style="background:${NAVY};color:${LIME};border-radius:10px;padding:8px 0;font-size:18px;font-weight:800;font-style:italic;">${i + 1}</div></td>
          <td valign="top" style="padding:14px 14px 14px 12px;font-size:15px;color:${NAVY};line-height:1.5;">${esc(step)}</td>
        </tr></table></td></tr>`).join('');
  const note = (value: string) => `<div style="background:#ffffff;border-radius:14px;border:1px solid #e2e8f0;padding:18px;font-size:14px;color:#334155;line-height:1.6;margin-bottom:10px;">${esc(value)}</div>`;

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${NAVY};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${NAVY};"><tr><td align="center" style="padding:16px 0;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
    <tr><td style="padding:0 20px 16px 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0B1A38;border-radius:16px;border-bottom:4px solid ${LIME};"><tr><td style="padding:22px;">
      <img src="${LOGO}" width="96" alt="Panzeri Run" style="display:block;border:0;height:auto;margin:0 0 12px 0;">
      <div style="font-size:24px;font-weight:800;font-style:italic;color:#ffffff;margin-top:8px;">Olá, ${esc(input.firstName)}! Seus treinos de 21 a 23/12.</div>
      <div style="font-size:14px;color:#cbd5e1;margin-top:6px;line-height:1.5;">${esc(intro)}</div>
    </td></tr></table></td></tr>
    <tr><td style="padding:0 20px;"><div style="font-size:13px;font-weight:800;letter-spacing:1px;color:${LIME};margin:4px 0 12px 0;">SE O TREINO NÃO APARECE, REGISTRE À MÃO</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stepRows}</table>
    </td></tr>
    <tr><td style="padding:8px 20px 8px 20px;">${note(why)}${consentLine ? note(consentLine) : ''}${note(closing)}</td></tr>
    <tr><td align="center" style="padding:8px 20px 20px 20px;"><a href="${esc(appUrl)}" style="display:inline-block;background:${LIME};color:${NAVY};font-weight:800;font-style:italic;font-size:16px;text-decoration:none;padding:14px 28px;border-radius:12px;">Abrir o Panzeri Run</a></td></tr>
  </table>
</td></tr></table></body></html>`;
  return { subject, text, html };
}
