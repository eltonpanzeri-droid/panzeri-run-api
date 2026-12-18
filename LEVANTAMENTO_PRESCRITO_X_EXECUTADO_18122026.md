# Levantamento: prescrito x executado (18/12/2026)

Ordem de Elton (18/12/2026): o card do treino prescrito vai para o dia feito (em qualquer semana); o REGISTRO da prescrição fica na semana e no dia programados. Contas de volume prescrito, número de treinos prescritos e aderência contam na semana prescrita; contas de execução (treinos feitos, volume executado) contam na semana em que o treino aconteceu. Semana sem programa: o treino feito ali precisa existir e aparecer. Este documento é só leitura: nenhum código foi alterado.

## 1. Como está hoje (FATO, lido no código)

- `moveSessionToExecutedDate` (`activity-execution/executed-date-move.ts`) muda `scheduledDate`, `weekday` e **`planId`** do treino para o programa que cobre o dia feito. Só `prescribedDate` guarda o dia prescrito. O programa de origem se perde (a semana pode ter várias versões).
- Sem programa que cubra o dia feito: não move (`no_plan`). O vínculo continua; a atividade vale pela data real.
- **Já existe** exibição de semana sem programa para treinos EXTRAS: `extrasOfWeekWithoutProgram` (`training-plans/training-plans.service.ts`, ~l.3573) lê `TrainingSession` com `origin` extra pelo `scheduledDate`, sem depender do programa, e monta uma semana "sem programa". Treino PRESCRITO movido não entra aí.
- Extras materializados vão para um programa por `materializeExtraActivity` (semana → ativo → mais antigo) e a tela esconde os que caem fora da semana do programa (`belongsToPlanWeek`).

## 2. Contas de prescrição que hoje usam o dia atual do card (precisam usar o dia prescrito)

Confirmadas:
1. `evolution/evolution-metric.service.ts` ~l.265: o balde semanal agrupa por `s.scheduledDate` e conta **prescritas, feitas, não feitas, sem registro e km prescrito/total no MESMO balde**. Com o card movido, "prescrito" e "feito" caem na semana da execução. Precisa separar: prescritas/km prescrito pela semana de `prescribedDate ?? scheduledDate`; feitas/km realizado pela semana de `scheduledDate`.
2. `evolution-metric.service.ts` ~l.587, 621, 627: `prescribed = sessions.filter(isPrescribed && scheduledDate na semana)` (resumo da semana atual/anterior e janelas). Mesma troca.
3. `activity-execution/weekly-realized-totals.ts` l.180: `prescribed = sessions da semana por scheduledDate, sem extras`. A semana do total realizado deve seguir a execução; a lista de prescritos dessa conta deve seguir o prescrito.
4. `coach/coach.service.ts` ~l.2377 (aderência de 30 dias: prescritas x concluídas) e l.2582/2628 (textos "prescritos / aderência"): a classificar.

A classificar (usam `scheduledDate` e/ou plano, ainda sem veredito): `training-intelligence/athlete-state-snapshot.service.ts`, `observatory/observatory-insights.ts`, `reassessment/*`, `technical-manager/technical-manager-agent.service.ts`, `training-plans/training-analyst.service.ts`, `medals/*`, `training-intelligence/observation-reader.service.ts` (aqui `scheduledDate` = dia executado para RPE e execução, correto), `activity-execution/execution-*.ts`. São 69 arquivos que citam `scheduledDate`; só os acima tratam "prescrito".

Execução (já correta com o card movido): variáveis de RPE/execução do `observation-reader`, totais realizados.

## 3. Leituras de programa (`trainingPlan.find*/count`): 56 em 20 arquivos

- 29 filtram `status: 'active'` (ou `scheduled`): **um programa de registro com `status: 'record'` seria ignorado por elas sem mudar nada.**
- 27 NÃO filtram status e precisam de revisão uma a uma se existir programa de registro:
  - "existe algum programa?" / "primeira vez": `me/routine.service.ts:168`, `notifications.service.ts:127`, `training-plans.service.ts` l.534, 550, 717, 725, 777, 1986/1990, 2071, 3011 (um programa de registro faria a aluna parecer "já tem programa" e esconderia o fluxo de gerar a semana);
  - "primeiro programa" / início do histórico: `best-marks.service.ts:78`, `evolution-metric.service.ts:651`;
  - métricas de geração: `coach.service.ts:1275, 1666` (contariam o registro como geração);
  - histórico enviado à IA: `training-plans.service.ts:1098`;
  - telas/painel: `coach.service.ts:111`, `training-plans.service.ts:705`, `workout-completions.service.ts:448` (planCode);
  - vínculo/move: `executed-date-move.ts:39`, `session-execution-link.service.ts:1314-1320` (é onde o registro seria usado);
  - outros: `training-analyst.service.ts:326`, `strength-split-audit.ts:42`, `training-plans.service.ts:237, 578, 595, 1859`.

## 4. Duas soluções para o treino feito em semana sem programa

**A. Programa de registro da semana** (ideia de Elton). Programa sem prescrição, `status: 'record'`, criado só quando algum treino/feedback precisar de lugar. Prós: todo o modelo "treino pertence a um programa" continua valendo. Contras: as 27 leituras acima (e qualquer nova) precisam ignorá-lo; risco de esconder o botão de gerar a semana; cria linhas novas por semana.

**B. Sem programa novo: `planId` passa a ser SEMPRE o programa de prescrição, e a tela monta a semana pelo dia.** Mover só muda `scheduledDate`/`weekday` (dia feito); `planId` e `prescribedDate` ficam; a tela da semana W mostra os treinos com `scheduledDate` em W de qualquer programa (mesmo padrão de `extrasOfWeekWithoutProgram`) e deixa de mostrar, no programa de origem, os que foram para outra semana. Contas de prescrição leem `planId` + `prescribedDate`; contas de execução leem `scheduledDate`. Prós: sem programa novo, sem migração obrigatória, o programa de origem nunca se perde, o registro da prescrição fica exato. Contras: muda o comportamento de mover (hoje troca o `planId`); o apresentador de semana e as contas de prescrição acima precisam mudar; treinos já movidos antes perderam o programa de origem (ficam como estão).

Recomendação: **B**. Resolve "semana sem programa" e "registro da prescrição" com a mesma mudança e evita o risco da lista de 27 leituras. A só valeria se Elton quiser um contêiner explícito por semana.

## 5. Decisões que dependem de Elton
1. A ou B.
2. Treinos já movidos (programa de origem perdido): aceitar só o `prescribedDate`? (recomendado: sim, sem backfill).
3. Indicador "treinos feitos em dia diferente do prescrito" (`prescribedDate` ≠ `scheduledDate`, extra fica fora): criar junto ou depois?

## 6. Limites deste levantamento
Não rodei nada em produção. A lista da seção 2 está confirmada só nos pontos citados; os demais arquivos foram identificados por busca e não classificados um a um.
