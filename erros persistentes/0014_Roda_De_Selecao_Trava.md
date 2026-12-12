# 0014 — Roda de seleção de números trava no celular

## Rodadas
1. 04/09 — aluno não entendia que precisava mexer na roda: adicionado aviso. 08/09 (Thaís, Duane) — roda "parava de responder": espera de 150 ms entre os eventos de rolagem.
2. 12/09 — no feedback de treino, rodas de tempo/distância movidas para janela própria (conflito de rolagem).
3. 10/12 (relato no Android) — sem gravar no servidor a cada parada, sem reposicionar durante o arrasto, campo "Ou digite" abaixo da roda.
4. 12/12 (aluno Dante) — altura travou em 151 e depois em 186. Não se sabe se ele usava a web ou o aplicativo da loja (1.0.7, sem a correção de 10/12). Não reproduzido.

## Correção de 12/12
Na entrevista, a roda saiu: número, ritmo, tempo e data são digitados no teclado (`apps/mobile/src/typedAnswer.ts`, mesmo formato gravado). Gravação sem resposta do servidor é interrompida em 20 s, para os botões não ficarem presos.
Visto em tela na web com aluno fictício: o campo de número (altura), do aviso de valor incompleto até gravar. Ritmo, tempo e data: só testes automáticos. Nada visto em celular.

## Ainda usa roda
Feedback do treino (distância, tempo e outras, em `App.tsx`). Se travar ali, trocar pelo mesmo campo de digitar.

## Aprendizado sistêmico
Cada rodada corrigiu um detalhe da rolagem, sem reproduzir o travamento em aparelho. Rolagem dentro de rolagem é frágil no navegador; para dado que a pessoa sabe de cor, digitar é mais simples.
