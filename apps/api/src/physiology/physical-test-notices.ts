// 22/12/2026 (pedido de Elton): avisos dos testes fisicos. So' texto: (1) Telegram quando um teste de 3 km entra no programa; (2) Telegram quando a aluna registra um teste
// (qualquer metodo) com tempo, frequencia cardiaca e zonas; (3) e-mail para a aluna com as zonas e como o Panzeri Run as usa. Nada aqui calcula zona nem decide treino: as zonas
// chegam prontas do servico de fisiologia (referencia em uso) e sao apenas formatadas.
import { formatPaceSeconds, type Zone } from './physiology-models';

const NAVY = '#06122B';
const LIME = '#B1F700';
const LOGO = 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host/landing-assets/panzeri-run-logo-oficial-480.png';
export const APP_URL = 'https://panzerirun.eltonpanzeripersonal.com.br';

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 872 s -> "14:32"; 3725 s -> "1:02:05". */
export function clockLabel(totalSeconds: number): string {
  const total = Math.round(totalSeconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

const ZONE_TITLES: Record<string, string> = { Z1: 'Muito leve', Z2: 'Leve', Z3: 'Moderado', Z4: 'Intenso', Z5: 'Muito intenso (VO₂máx)', Z6: 'Severo' };
const ZONE_EXPLANATIONS: Record<string, string> = {
  Z1: 'Esforço muito confortável, de aquecimento e recuperação. Dá para conversar sem pausa.',
  Z2: 'Esforço leve e confortável, em cima do seu primeiro limiar (L1). Dá para conversar. É a base da maior parte dos treinos.',
  Z3: 'Esforço moderado: a respiração fica mais presente, mas controlada. Serve para sustentar ritmo por mais tempo.',
  Z4: 'Esforço forte e desconfortável, entre o seu segundo limiar (L2) e o VO₂máx. Só se sustenta por períodos limitados.',
  Z5: 'Esforço muito forte, na velocidade do seu VO₂máx. Aparece em tiros e intervalos.',
  Z6: 'Esforço máximo e curtíssimo, acima do VO₂máx. Só em tiros bem curtos.',
};

/** "6:40 a 5:55/km · 128 a 141 bpm" (pace do mais rapido ao mais lento). Zona 1 e' "mais lenta que", zona aberta e' "mais rapida que". */
export function zoneRangeText(zone: Zone): string {
  const [fast, slow] = zone.paceSecondsPerKm;
  let pace: string;
  if (zone.open === 'fast') pace = `mais rápido que ${formatPaceSeconds(fast)}/km`;
  else if (slow == null) pace = `mais lento que ${formatPaceSeconds(fast)}/km`;
  else pace = `${formatPaceSeconds(slow)} a ${formatPaceSeconds(fast)}/km`;
  const hr = zone.heartRate ? (zone.heartRate[0] <= 0 ? `até ${Math.round(zone.heartRate[1])} bpm` : `${Math.round(zone.heartRate[0])} a ${Math.round(zone.heartRate[1])} bpm`) : null;
  return hr ? `${pace} · ${hr}` : pace;
}

export interface TestSummary {
  methodLabel: string;
  performedAtLabel: string; // dd/mm/aaaa
  totalSeconds: number | null;
  distanceMeters: number | null;
  avgHeartRate: number | null;
  maxHeartRate: number | null;
}

function resultLines(test: TestSummary): string[] {
  const lines: string[] = [];
  if (test.totalSeconds != null && test.totalSeconds > 0) {
    const km = test.distanceMeters != null && test.distanceMeters > 0 ? test.distanceMeters / 1000 : null;
    const pace = km ? ` (${String(Math.round(km * 10) / 10).replace('.', ',')} km, ritmo ${formatPaceSeconds(test.totalSeconds / km)}/km)` : '';
    lines.push(`Tempo: ${clockLabel(test.totalSeconds)}${pace}`);
  }
  const hr = [test.avgHeartRate != null ? `FC média ${test.avgHeartRate} bpm` : '', test.maxHeartRate != null ? `FC máxima ${test.maxHeartRate} bpm` : ''].filter(Boolean);
  if (hr.length) lines.push(`Frequência cardíaca: ${hr.join(' · ')}`);
  return lines;
}

export interface TestRegisteredTelegramInput {
  studentName: string;
  studentCode: string;
  test: TestSummary;
  zones: Zone[] | null;
  referenceLabel: string | null; // "Teste de 3 km | 22/12/2026"
  isReference: boolean;
}

export function testRegisteredTelegramText(input: TestRegisteredTelegramInput): string {
  const { test } = input;
  const lines = [
    '🧪 Aluno registrou um teste físico',
    '',
    `Aluno: ${input.studentName} (Cod. ${input.studentCode})`,
    `Teste usado: ${test.methodLabel}`,
    `Data do teste: ${test.performedAtLabel}`,
    ...resultLines(test),
  ];
  if (input.zones) {
    lines.push('', input.isReference ? `Zonas dela agora (referência: ${input.referenceLabel ?? test.methodLabel}):` : `Zonas em uso (este teste NÃO é a referência atual; referência: ${input.referenceLabel ?? 'outro teste'}):`);
    for (const zone of input.zones) lines.push(`${zone.id} ${ZONE_TITLES[zone.id] ?? ''}: ${zoneRangeText(zone)}`);
  } else {
    lines.push('', 'Zonas: este teste não traz dados suficientes para calcular as zonas (faltam os limiares).');
  }
  return lines.join('\n');
}

export function threeKmInPlanTelegramText(input: { studentName: string; studentCode: string; dayLabel: string; origin: 'pedido' | 'aceito' }): string {
  return [
    '🧪 Teste de 3 km incluído no programa',
    '',
    `Aluno: ${input.studentName} (Cod. ${input.studentCode})`,
    `Dia do teste: ${input.dayLabel}`,
    input.origin === 'pedido' ? 'Origem: a aluna pediu o teste no aplicativo.' : 'Origem: o teste foi aceito ao gerar a semana.',
    'Quando ela registrar o resultado, você recebe outro aviso com tempo, frequência cardíaca e zonas.',
  ].join('\n');
}

export interface StudentTestEmailInput {
  firstName: string;
  test: TestSummary;
  zones: Zone[];
  appUrl?: string;
}

export const ZONES_USE_TEXT = 'Usamos as suas zonas para prescrever os treinos: cada treino do seu programa indica em qual zona ele deve ser feito, e a maior parte da corrida fica nas zonas mais leves. Os números são uma referência, não uma chave: calor, umidade, subida, fadiga e o seu estado do dia mudam onde cada zona acontece. Por isso, algumas vezes o programa usa uma zona diferente da esperada, de propósito, e explica o motivo no treino. Na próxima vez que o Panzeri Run montar o seu programa de treino, ele já usa estas zonas.';
export const TEST_PRECISION_TEXT = 'Os dados dos testes são usados como referência. À medida que outros indicadores analisados apresentarem mudanças relevantes, vamos ajustar esses valores.';

export function studentTestEmail(input: StudentTestEmailInput): { subject: string; text: string; html: string } {
  const { firstName, test, zones } = input;
  const appUrl = input.appUrl ?? APP_URL;
  const results = resultLines(test);
  const subject = 'Seu teste foi registrado: veja suas zonas de treino';

  const text = [
    `Olá, ${firstName}!`,
    '',
    `Registramos o seu teste (${test.methodLabel}, ${test.performedAtLabel}).`,
    ...results,
    '',
    'Suas zonas de treino:',
    ...zones.map((zone) => `${zone.id} ${ZONE_TITLES[zone.id] ?? ''}: ${zoneRangeText(zone)}`),
    '',
    'Como usamos as zonas:',
    ZONES_USE_TEXT,
    '',
    TEST_PRECISION_TEXT,
    '',
    `Abra o Panzeri Run: ${appUrl}`,
  ].join('\n');

  const zoneRows = zones.map((zone) => `
        <tr><td style="padding:0 0 8px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;"><tr>
            <td width="64" align="center" valign="top" style="padding:12px 0 12px 12px;"><div style="background:${NAVY};color:${LIME};border-radius:10px;padding:10px 0;font-size:16px;font-weight:800;font-style:italic;border-bottom:3px solid ${LIME};">${esc(zone.id)}</div></td>
            <td valign="top" style="padding:12px 14px 12px 12px;">
              <div style="font-size:15px;font-weight:700;color:${NAVY};">${esc(ZONE_TITLES[zone.id] ?? zone.label)}</div>
              <div style="font-size:14px;font-weight:700;color:#0f172a;margin-top:2px;">${esc(zoneRangeText(zone))}</div>
              <div style="font-size:13px;color:#475569;line-height:1.5;margin-top:4px;">${esc(ZONE_EXPLANATIONS[zone.id] ?? '')}</div>
            </td>
          </tr></table>
        </td></tr>`).join('');

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${NAVY};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${NAVY};"><tr><td align="center" style="padding:16px 0;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
    <tr><td style="padding:0 20px 16px 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0B1A38;border-radius:16px;border-bottom:4px solid ${LIME};"><tr><td style="padding:24px;">
      <img src="${LOGO}" width="96" alt="Panzeri Run" style="display:block;border:0;height:auto;margin:0 0 12px 0;">
      <div style="font-size:24px;font-weight:800;font-style:italic;color:#ffffff;margin-top:8px;">Olá, ${esc(firstName)}! Seu teste foi registrado.</div>
      <div style="font-size:14px;color:#cbd5e1;margin-top:6px;">${esc(test.methodLabel)} · ${esc(test.performedAtLabel)}</div>
    </td></tr></table></td></tr>
    ${results.length ? `<tr><td style="padding:0 20px 16px 20px;"><div style="background:#ffffff;border-radius:14px;border:1px solid #e2e8f0;padding:18px;font-size:15px;color:${NAVY};line-height:1.7;">${results.map((line) => esc(line)).join('<br>')}</div></td></tr>` : ''}
    <tr><td style="padding:0 20px;"><div style="font-size:13px;font-weight:800;letter-spacing:1px;color:${LIME};margin:4px 0 12px 0;">SUAS ZONAS DE TREINO</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${zoneRows}</table>
    </td></tr>
    <tr><td style="padding:8px 20px 16px 20px;"><div style="background:#ffffff;border-radius:14px;border:1px solid #e2e8f0;padding:18px;">
      <div style="font-size:13px;font-weight:800;letter-spacing:1px;color:${NAVY};">COMO USAMOS AS ZONAS</div>
      <div style="font-size:14px;color:#334155;line-height:1.6;margin-top:8px;">${esc(ZONES_USE_TEXT)}</div>
      <div style="font-size:12px;color:#64748b;line-height:1.5;margin-top:10px;">${esc(TEST_PRECISION_TEXT)}</div>
    </div></td></tr>
    <tr><td align="center" style="padding:8px 20px 20px 20px;"><a href="${esc(appUrl)}" style="display:inline-block;background:${LIME};color:${NAVY};font-weight:800;font-style:italic;font-size:16px;text-decoration:none;border-radius:12px;padding:14px 28px;">Abrir o Panzeri Run</a></td></tr>
  </table>
</td></tr></table></body></html>`;

  return { subject, text, html };
}
