# Auditoria dos dados de evolução e registro — 03/12/2026

Pedido de Elton: verificar contradições, redundâncias e se chegam dados certos (relatos × dispositivos). Só leitura: nenhum código foi alterado.

**Base:** código do repositório, capturas do painel de uma aluna (caso usado como exemplo) e um teste temporário com dados fictícios (removido depois). **Não houve acesso ao banco de produção**, então não sei quantas alunas são afetadas.

## Conclusão

Elton tem razão: hoje o Panzeri Run não tem uma definição única de "o que a aluna fez". Cada parte calcula de um jeito, parte dos números é cópia do programa, e isso chega à IA que prescreve.

## Falhas confirmadas

### 1. O programa é gravado como execução
- `apps/mobile/App.tsx` (`defaultCompletionDraft`, ~14181-14183): sem relógio vinculado, tempo, distância e ritmo começam preenchidos com os do programa.
- `App.tsx` (~5151-5153): são enviados sempre, inclusive em "não fiz".
- `workout-completions.service.ts` (~469-470): vão para o texto do prontuário, que não é corrigido quando o relógio sincroniza depois.
- Evidência: três registros do caso têm ritmo idêntico ao programado, enquanto o calendário mostra outra distância ou "não feito".
- Já conhecida desde 20/10 (caso Duane): corrigiu-se só a leitura em um painel, não a origem. `reassessment.service.ts:198` continua somando km de treino não feito e envia à IA.

### 2. "Volume prescrito" apaga treinos não registrados das semanas passadas
- `evolution-metric.service.ts:106-111`: ao gerar a semana nova, a anterior é arquivada; deste cálculo saem as sessões arquivadas sem registro e sem vínculo.
- Reproduzido: 44,4 km programados, 1 de 4 corridas registrada → mostra prescrito 11,4, realizado 11,4, aderência 100%, cobertura 100%.
- Nas capturas: três semanas com razão exatamente 1,0 e diferença 0, quando o gráfico "Volume semanal" mostra 44, 46 e 16,5 km prescritos.
- Atinge: prescrito, diferença, razão, cobertura e "sem registro" na aba Explorar, na evolução da aluna (mesma fonte) e no contexto da IA.

### 3. Relação aguda:crônica sem significado
- `observation-reader.service.ts:849-880`: janelas de 28 e 42 dias. Com até 4 semanas de histórico as duas têm os mesmos pontos.
- Reproduzido: 8 → 11,4 → 4,4 → 28,2 km resulta em 1,000 nas quatro semanas.
- Semanas sem km são ignoradas (não contam como zero) e a semana em andamento entra. A IA recebe esse valor.

### 4. Maior longão ignora o relógio
- `training-plans.service.ts` (~914-920 e ~2263): só considera a distância gravada no registro da aluna (digitada ou copiada do programa). Atividade do relógio sem registro não conta; histórico anterior ao programa também não.
- No caso: o "recorde de 11,4 km" é quase certamente o valor do programa (semana com razão exatamente 1,0; a própria aluna relatou ter interrompido). Confirmar abrindo o treino.
- O painel mostra 111 registros de ritmo e 48 semanas de ritmo médio vindos do relógio, que o recorde não consulta.

### 5. Histórico semanal da IA usa só o registro digitado
- `training-plans.service.ts` (~1083-1105): duração e treinos concluídos vêm do registro; sem tempo, assume o programado. Treino feito no relógio e sem registro aparece como "sem registro".

### 6. Prioridade relógio × digitado muda conforme a tela

| Onde | O que vale |
|---|---|
| Gráficos do treinador (Volume semanal, calendário) | relógio; senão digitado feito/ajustado |
| Aba Explorar e estado do atleta (IA) | relógio + digitado sem vínculo |
| Histórico semanal (IA) | só digitado |
| Maior longão (IA) | só digitado |
| Análise de execução, corrida | relógio, depois digitado |
| Análise de execução, duração de força (`execution-analysis.ts:521`) | **digitado antes do relógio** |
| Medalhas de distância (`medals.service.ts:350-379`) | só digitado |
| Melhores marcas | relógio; senão digitado |
| Carga interna (esforço × minutos) | relógio; senão digitado (pode ser o programado) |
| Reavaliação (IA) | digitado, inclusive "não fez" |
| Prontuário (IA) | digitado no momento do registro |

## Contradições visíveis sem causa determinada
- Semana de 30/11: aba Explorar mostra **51,5 km** prescritos; o gráfico "Volume semanal" e a soma dos treinos dão ~33,5. Hipótese: sessões de versões diferentes do programa somadas. Precisa listar as sessões dessa semana no banco.
- "Média de 21 **dias**" em um gráfico e "MM21 **semanas**" no outro, ambos desenhando linha com 3 a 5 semanas.

## Rótulos que confundem (não são erro de conta)
- "Aderência 81%" ao lado de "30 de 62": a aderência exclui os sem registro.
- "Razão realizado/prescrito" e "Distância realizada/prescrita" são indicadores diferentes com nomes quase iguais.

## Não auditado
Sono, HRV, FC de repouso e demais dados de saúde do relógio; importação e duplicidade por provedor; telas de evolução no aplicativo; como o Relator cruza texto com números; percentual "114,6%" do painel "O que chegou à IA".

## Plano proposto (aguarda aprovação)
1. **Medir:** consulta somente leitura para contar registros iguais ao programa sem relógio, e a semana de 51,5 km.
2. **Estancar:** campos de execução vazios sem relógio; servidor descarta números em "não fiz" (Deploy); formulário no próximo build.
3. **Uma fonte única de "realizado":** relógio > digitado confirmado > desconhecido, usada por todos os itens da tabela.
4. **Corrigir cálculos:** prescrito de semanas passadas; aguda:crônica sem valor enquanto não houver histórico suficiente.
5. **Histórico:** marcar suspeitos sem apagar e refazer o resumo do prontuário.

**Decisão de metodologia pendente (Elton):** corridas do relógio anteriores ao programa devem contar no maior longão enviado à IA? (respeitando consentimento e a exclusão do Strava).
