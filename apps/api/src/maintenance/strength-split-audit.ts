/* eslint-disable no-console */
import { PrismaClient } from '@prisma/client';
import { readRoutineState } from '../common/routine-state';
import { parseStrengthSplitRecord, strengthSplitForPrompt, STRENGTH_SPLIT_LABEL, STRENGTH_SPLIT_CATALOG_GROUPS, type StrengthSplitGroup } from '../common/strength-split';
import { gymExerciseLibrary } from '../training-plans/gym-exercise-library';

// Auditoria SO' DE LEITURA (30/11/2026, pedido de Elton): "o treino de musculacao nao segue a divisao que eu escolhi". Mostra, para UM aluno, o que a IA RECEBEU e o que a IA ENTREGOU:
//   1) a revisao da rotina, a resposta de divisao gravada e se ela VALE para a IA (a resposta so' vale para a revisao em que foi dada);
//   2) o pedido exatamente como vai no prompt (strengthSplitForPrompt);
//   3) no programa mais recente, para cada dia de musculacao: os grupos do catalogo dos exercicios entregues x os grupos pedidos (marca OK / FORA).
// ai-scope: nao-ia (auditoria interna; nada daqui vai para a IA e NADA e' gravado).
//   node dist/maintenance/strength-split-audit.js --code=11     (aluno pelo codigo de 7 digitos, sem os zeros; obrigatorio)
// A saida usa so' o codigo do aluno (nunca nome, e-mail ou CPF) para poder ser colada no chat.

const WEEKDAY = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const groupOfExercise = new Map(gymExerciseLibrary.map((exercise) => [exercise.id, exercise.group]));

async function main() {
  const codeArg = process.argv.find((arg) => arg.startsWith('--code='));
  const code = codeArg ? Number(codeArg.split('=')[1]) : NaN;
  if (!Number.isInteger(code) || code <= 0) { console.log('Use --code=NUMERO (codigo do aluno sem os zeros).'); return; }
  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findFirst({ where: { studentCode: code }, select: { id: true, studentCode: true } });
    if (!user) { console.log(`Aluno com codigo ${code} nao encontrado.`); return; }
    const [routine, state] = await Promise.all([readRoutineState(prisma, user.id), prisma.weeklyRoutineState.findUnique({ where: { userId: user.id }, select: { strengthSplit: true, revision: true } })]);
    const strengthDays = routine.days.filter((day) => !day.noTraining && day.modalities.includes('forca')).map((day) => day.weekday).sort((a, b) => a - b);
    const record = parseStrengthSplitRecord(state?.strengthSplit);
    const forPrompt = strengthSplitForPrompt(record, routine.revision, strengthDays);

    console.log(`== Aluno cod. ${String(code).padStart(7, '0')} ==`);
    console.log(`Revisao atual da rotina: ${routine.revision}`);
    console.log(`Dias de musculacao na rotina: ${strengthDays.length ? strengthDays.map((d) => WEEKDAY[d]).join(', ') : 'nenhum'}`);
    if (!record) console.log('Resposta de divisao gravada: NENHUMA (a aluna nunca respondeu / a gravacao nao aconteceu).');
    else {
      console.log(`Resposta gravada: revisao ${record.answeredRevision}, em ${record.answeredAt || '?'}, com preferencia = ${record.hasPreference ? 'SIM' : 'NAO'}`);
      for (const [weekday, groups] of Object.entries(record.days)) console.log(`   ${WEEKDAY[Number(weekday)] ?? weekday}: ${groups.length ? groups.map((g) => STRENGTH_SPLIT_LABEL[g]).join(' + ') : '(sem preferencia)'}`);
      console.log(record.answeredRevision === routine.revision ? 'A resposta VALE para a geracao atual.' : `A resposta e' de OUTRA revisao (${record.answeredRevision} x ${routine.revision}): NAO vai para a IA ate a aluna responder de novo.`);
    }
    console.log(forPrompt ? `Pedido que a IA RECEBE no prompt: ${JSON.stringify(forPrompt)}` : 'Pedido que a IA recebe no prompt: NULL (a IA divide livremente).');

    const plan = await prisma.trainingPlan.findFirst({
      where: { userId: user.id }, orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, createdAt: true, sessions: { where: { modality: 'forca' }, orderBy: { scheduledDate: 'asc' }, select: { id: true, weekday: true, scheduledDate: true, structure: true } } },
    });
    if (!plan) { console.log('Sem programa gerado.'); return; }
    console.log(`\nPrograma mais recente criado em ${plan.createdAt.toISOString().slice(0, 16)}Z: ${plan.sessions.length} dia(s) de musculacao.`);
    const requested = new Map(forPrompt?.map((entry) => [entry.weekday, entry.grupos.map((g) => g.gruposDoCatalogo)]) ?? []);
    for (const session of plan.sessions) {
      const structure = (session.structure ?? {}) as { exercises?: Array<{ id?: string; name?: string }> };
      const exercises = Array.isArray(structure.exercises) ? structure.exercises : [];
      const delivered = exercises.map((exercise) => groupOfExercise.get(exercise.id ?? '') ?? 'fora_do_catalogo');
      const counts = delivered.reduce<Record<string, number>>((acc, g) => { acc[g] = (acc[g] ?? 0) + 1; return acc; }, {});
      const asked = requested.get(session.weekday);
      let verdict = 'sem pedido para este dia';
      if (asked) {
        const askedGroups = new Set(asked.flat());
        const missing = asked.filter((options) => !options.some((g) => delivered.includes(g as never))).length;
        const outside = delivered.filter((g) => !askedGroups.has(g)).length;
        verdict = missing === 0 && outside === 0 ? 'OK (so grupos pedidos)' : missing === 0 ? `PARCIAL: todos os grupos pedidos apareceram, mas ${outside} exercicio(s) de outro grupo` : `FORA: ${missing} grupo(s) pedido(s) sem nenhum exercicio; ${outside} exercicio(s) de outro grupo`;
      }
      console.log(` - ${WEEKDAY[session.weekday]} ${session.scheduledDate.toISOString().slice(0, 10)}: ${exercises.length} exercicios; grupos entregues: ${Object.entries(counts).map(([g, n]) => `${g} x${n}`).join(', ') || '(nenhum)'} -> ${verdict}`);
    }
    console.log('\nLegenda dos grupos pedidos:', (Object.keys(STRENGTH_SPLIT_LABEL) as StrengthSplitGroup[]).map((g) => `${STRENGTH_SPLIT_LABEL[g]}=[${STRENGTH_SPLIT_CATALOG_GROUPS[g].join(',')}]`).join(' '));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error('Falha na auditoria:', error instanceof Error ? error.message : error); process.exitCode = 1; });
