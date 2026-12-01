/* eslint-disable no-console */
import { PrismaClient } from '@prisma/client';
import { normalizePolarModality, PolarNormalizerInput } from '../polar/polar-activity-normalizer';

// Reparo pontual (01/12/2026, ordem de Elton): ate' 30/11 a Polar gravava esteira (TREADMILL_RUNNING) e trilha (TRAIL_RUNNING) como modalidade "outra", e essas corridas ficavam fora das melhores marcas.
// O normalizador foi corrigido; esta rotina REAPLICA o normalizador ao payload bruto ja' guardado (RawExternalActivity) das atividades Polar gravadas como "outra".
// So' troca "outra" -> "corrida". Nada e' apagado, nada e' rebaixado, o payload bruto nao muda e vinculos/classificacoes ja' feitos nao sao tocados.
//   node dist/maintenance/polar-run-sport-repair.js                       (SO' MOSTRA o que mudaria, todas as contas)
//   node dist/maintenance/polar-run-sport-repair.js --apply               (aplica)
//   REPAIR_EMAIL=email node dist/maintenance/polar-run-sport-repair.js    (limita a uma conta)
async function main() {
  const apply = process.argv.includes('--apply');
  const email = (process.env.REPAIR_EMAIL ?? '').trim().toLowerCase();
  const prisma = new PrismaClient();
  try {
    let userId: string | undefined;
    if (email) {
      const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (!user) throw new Error('Conta nao encontrada.');
      userId = user.id;
    }
    const logs = await prisma.activityLog.findMany({
      where: { provider: 'polar', sport: 'outra', ...(userId ? { userId } : {}) },
      select: { id: true, userId: true, startedAt: true, distanceMeters: true, rawActivityId: true },
      orderBy: { startedAt: 'asc' },
    });
    let changed = 0;
    let kept = 0;
    let noRaw = 0;
    for (const log of logs) {
      const raw = log.rawActivityId ? await prisma.rawExternalActivity.findUnique({ where: { id: log.rawActivityId }, select: { payload: true } }) : null;
      if (!raw || !raw.payload || typeof raw.payload !== 'object') { noRaw += 1; continue; }
      const next = normalizePolarModality(raw.payload as PolarNormalizerInput);
      if (next !== 'corrida') { kept += 1; continue; }
      const label = `${log.startedAt.toISOString().slice(0, 10)} ${Math.round((log.distanceMeters ?? 0) / 10) / 100} km (conta ${log.userId.slice(0, 8)})`;
      if (!apply) { console.log(`[so mostra] outra -> corrida: ${label}`); changed += 1; continue; }
      // condicao no where: so' troca se ainda estiver "outra" (idempotente e seguro contra corrida concorrente)
      const result = await prisma.activityLog.updateMany({ where: { id: log.id, sport: 'outra' }, data: { sport: 'corrida' } });
      if (result.count > 0) { changed += 1; console.log(`[corrigido] outra -> corrida: ${label}`); }
    }
    console.log(`${logs.length} atividade(s) Polar "outra" examinada(s): ${changed} ${apply ? 'corrigida(s)' : 'seriam corrigidas'}, ${kept} continuam "outra", ${noRaw} sem payload bruto.`);
    if (!apply) console.log('Nada foi alterado (use --apply para aplicar).');
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
