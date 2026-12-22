# Plano: importar o histórico antigo de mensalidades da Apple e do Google

Data: 21/12/2026. Status: **proposto** (nada foi implementado nem testado). Gatilho de revisão: decisão de Elton sobre os 3 pontos da seção 6.

## 1. Objetivo
Hoje o painel mostra só as mensalidades registradas desde 21/12/2026 (tabela `StorePayment`) mais o período vigente. Elton quer ver **todas** as mensalidades já pagas pela loja, mês a mês, para cada aluno que paga por Apple ou Google, para controlar a assinatura recorrente.

## 2. O que já existe (fato, no código)
- Tabela `StorePayment` com `transactionId` único: importar o mesmo mês duas vezes não duplica.
- Credenciais da Apple já configuradas na API (`APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_PRIVATE_KEY`, `APPLE_BUNDLE_ID`) e código que assina a consulta (`apps/api/src/billing/apple-store-status.ts`).
- Chave do RevenueCat (`REVENUECAT_SECRET_API_KEY`, versão 1 da API) usada hoje só para o período vigente de cada aluno.
- **Não existe** nenhuma credencial nem código da Google Play Developer API no repositório.
- Cada aluno da loja já tem, desde o primeiro acesso ao histórico, uma linha `SYNC` com o id da transação mais recente. Esse id serve de ponto de partida para pedir o histórico inteiro à Apple.

## 3. Fontes possíveis (documentadas, **não testadas** por nós)
| Fonte | O que entrega | Credencial | Observação |
|---|---|---|---|
| Apple, histórico de transações (`GET /inApps/v2/history/{transactionId}`) | Todas as transações da assinatura: data, validade, id, e o preço/moeda quando a Apple informa | Já temos | Cobre só iPhone. Resposta vem assinada (JWS) e precisa ser decodificada |
| RevenueCat, API v2 (lista de compras do cliente) | Compras das duas lojas numa consulta só | Exige chave **v2**, que é outra chave (não a atual) | Se funcionar, resolve Apple e Google de uma vez. Precisa confirmar na conta do Panzeri Run |
| Google Play Developer API (pedidos/`orders`) | Cada cobrança com valor | Exige conta de serviço nova, com permissão no Play Console | Mais trabalho: Elton precisa criar a conta de serviço |
| Relatórios do Play Console (CSV mensal de vendas) | Todas as cobranças com valor | Acesso ao relatório | Plano B manual, sem código de API |

## 4. Proposta, em fases curtas (cada uma só com ordem de Elton)
**Fase 0 — verificação, somente leitura, 1 aluno (Volnei).** Testar qual fonte devolve as mensalidades antigas e o valor. Nada é gravado. Resultado: tabela "fonte × funciona? × traz valor?". Sem isso, qualquer escolha é palpite.

**Fase 1 — importação do iPhone (Apple).** Para cada aluno da loja com id de transação conhecido, pedir o histórico e gravar as linhas faltantes em `StorePayment` com `source = 'import'`. Primeiro uma execução de **simulação** (lista o que gravaria, sem gravar); só depois a real, em lotes pequenos e por ordem de Elton.

**Fase 2 — importação do Android (Google).** Pela fonte que a Fase 0 mostrar que funciona (RevenueCat v2, conta de serviço ou relatório).

**Fase 3 — estornos.** Hoje toda renovação aparece como "Pago", **inclusive se a loja devolveu o dinheiro depois**. Precisamos registrar reembolso/estorno (aviso `CANCELLATION` por motivo de suporte/cobrança do RevenueCat e a consulta de histórico da Apple trazem isso) e marcar o mês como "Reembolsado". Esta fase vale também sem a importação.

## 5. Regras da importação
- Só leitura nas lojas; grava apenas em `StorePayment`. Nunca muda status, acesso, programa de treino, e-mail ou aviso ao aluno.
- Idempotente (`transactionId` único) e reexecutável. Compra de teste (sandbox) fica de fora.
- Valor só quando a loja informa; nunca estimado por R$ 19,90. Valor da loja pode ser **bruto ou líquido** de imposto/comissão: mostrar como "valor informado pela loja".
- Não roda contra o banco de produção a partir do meu computador: seria uma tarefa da própria API, disparada por Elton (ou endpoint restrito ao treinador), com limite de ritmo e registro do que foi gravado.
- Mudança de schema só se necessário (ex.: coluna de reembolso); a importação sozinha usa a tabela que já existe.

## 6. O que preciso que Elton decida
1. **Posso fazer a Fase 0** (consulta só de leitura, com a chave do RevenueCat que já existe, em 1 aluno)? Se o RevenueCat v2 for necessário, você gera a chave v2 (leitura) no painel do RevenueCat e a coloca no EasyPanel; eu não vejo nem copio o valor.
2. Para o Android: aceita criar uma **conta de serviço** do Google Play com permissão só de leitura de pedidos, caso o RevenueCat não resolva?
3. Os **estornos** (Fase 3) entram antes ou junto da importação? Recomendo antes: um mês reembolsado aparecendo como "Pago" engana o controle mensal.

## 7. Riscos
- Fonte não devolver o valor: a lista mostra "valor não informado pela loja" (como hoje).
- Histórico da Apple limitado ao que a Apple guarda para a assinatura atual; assinaturas antigas já encerradas podem não vir.
- Transferência de compra entre contas (restauração) pode associar mensalidades antigas ao aluno errado: a importação só usa o aluno dono do id da transação no RevenueCat.
- Alunos que já pagaram pelo Asaas e depois migraram para a loja: o histórico do Asaas continua separado (já aparece na lista de faturas).

## 8. Rollback
Linhas importadas têm `source = 'import'`: apagar todas com um único comando de exclusão filtrado por essa origem, sem tocar no restante.
