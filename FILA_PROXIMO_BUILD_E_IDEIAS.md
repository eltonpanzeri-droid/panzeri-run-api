# Fila do próximo build e ideias — documento vivo

Criado em 01/11/2026 por ordem de Elton: não gerar build a cada pequena mudança. Aqui ficam (A) o que já foi feito no código e só chega ao aplicativo das lojas (Android/iPhone) no próximo build, e (B) ideias e decisões que ainda não foram implementadas.

**Regra (também no CLAUDE.md e no PRONTUARIO.md):** ao final de toda mudança no código que exige build nativo (qualquer coisa em `apps/mobile`, permissões do `app.json`, módulos nativos), registrar aqui NO MESMO DIA. Ideia discutida e não feita entra na parte B. Quando um build for gerado e enviado, mover os itens da parte A para a parte C com o número do build.

Como saber se precisa de build: o PWA (iPhone pelo Safari e navegador) recebe a mudança no deploy; o app instalado pela loja só recebe com um build novo. Mudança só na API ou no painel NÃO entra aqui.

---

## PRÓXIMO BUILD (1.0.9) — LISTA CONSOLIDADA, conferida em 22/12/2026 (ordem de Elton: "atualize a lista para o próximo build")

**Base dos aplicativos das lojas hoje:** Android 1.0.8 (versionCode 25, commit ea5a456, 15/12) e iPhone 1.0.8 (compilação 26, commit b940612, 15/12). O iPhone 26 está um pouco mais atrás que o Android 25: também não tem a confirmação ao excluir atividade nem a lista de treinos que voltaram (ad28190, fc55a2a), pendência já aberta de igualar o iPhone. Conferi pelo histórico do Git: **23 mudanças em `apps/mobile` vieram depois do Android 25**; nenhuma em `apps/wearos`. Não conferi no aparelho nenhuma das mudanças abaixo.

**Como ler:** a parte 1 é o que já está no código, vale no PWA com o Deploy do web e NÃO está nos aplicativos das lojas. Não conferi quais Deploys do web foram feitos desde 15/12: os itens de 21 e 22/12 dependem de um Deploy do web novo. A parte 2 não existe em lugar nenhum (nem no PWA) e ficou para o próximo build.

### Parte 1 — Feito, no PWA (com o Deploy do web) e fora dos aplicativos das lojas
**15/12**
- Confirmação ao excluir atividade; importar arquivo de treino excluído e lista dos que voltaram; restaurar feedbacks cancelados e proteção da exclusão (ad28190, fc55a2a). Já está no Android 25, **não** no iPhone 26.
- Calendário, painel e gráfico passam a usar todo o histórico (24cb079).

**16/12**
- Resumo com "Todo o histórico" × "No Panzeri Run", ponto de milhar nos km e zona 5 "Muito intenso (VO2máx)" (9abb650).
- Continuar na semana aberta depois de identificar ou registrar uma atividade (f13ac5b).
- Cartão da atividade extra com os números em destaque; figurinhas com foto opcional e só com o símbolo (82a4fba).
- Não mostrar o mesmo treino duas vezes; aviso de duplicação na importação; frase "Recente × hábito" em dias (6e50624).
- Convite ao teste físico para quem ainda não tem zonas (812818f).
- Gráficos com tendências de curto, médio e longo prazo (fd4da36) e gráficos de monotonia e strain semanal (012ea3f).

**17/12**
- Quatro grupos de modalidade na Evolução (983b366).
- Editar teste físico guardando o valor anterior (33a3081).

**18/12**
- Gravação ligada ao treino escolhido; treino movido para o dia feito, com texto na tela de resumo da gravação (75640df).
- Linha "Média do período selecionado" nos gráficos (0bb2642).
- Card "Medalhas da semana" na tela inicial (91728dd).
- Cartão do topo com objetivo tocável e provas alvo; a linha da próxima prova aparece sempre (cbadf18, 6eb6947).
- Cartão das atividades importadas e extras redesenhado (3fcb2d7); Compartilhar liberado na musculação e no fortalecimento importados (28ebede).
- Tela de medalhas por período e categoria, com a data certa (8b10c97).
- Recordes pessoais compartilháveis, datas por contagem e abertura de semanas antigas (c9d9b2f).

**21/12**
- Mensagens da tela Semana para quem ainda não pagou: "Já temos os dados para montar seu treino" e "Falta o pagamento e a entrevista" (c02cac1).
- Pergunta "Como você conheceu o Panzeri Run?" como primeira da entrevista, 13 opções (0b67b8c).

**22/12**
- Texto da tela de testes físicos: "O Panzeri Run usa esse resultado..." (838b557).
- Sininho de avisos no cartão do topo, com o número de avisos não lidos (594e1c9).

### Parte 1b — Feito em 22/12 (tarde), por ordem de Elton, também fora das lojas (PWA com o Deploy do web)
Tudo no commit `5b9818d` (e `bf91dd6` para as duas primeiras). **Nada visto em aparelho nem em tela.**
- **Musculação/fortalecimento, figurinhas discretas:** MINI EM LINHA, EM LISTA, EM PÍLULAS e NÚMEROS GRANDES, com a marca do Panzeri Run (`StrengthShareScreen.tsx`). Sem exercícios (importado ou digitado à mão) a tela abre por elas. "Esforço relativo" ficou de fora: não temos o dado.
- **Gráfico feito × prescrito:** COMPLETO (exemplo de Elton), MÉDIO, MINI e EM BARRAS por bloco (`PaceGraphStickers.tsx`, ligado em `ShareActivityScreen.tsx`). Só aparecem em treino com faixa prescrita e curva do ritmo. A faixa-alvo usa os ritmos prescritos de cada bloco; os nomes L2/VO₂máx do exemplo não vêm no dado.
- **Conquistas por período e recorde pessoal:** COM FUNDO, SEM FUNDO e MINI (`AchievementShareScreen.tsx`). Atividades importadas usam os modelos pequenos acima.
- **Importar histórico no aplicativo:** passo a passo aberto, "peça pelo computador", "não descompacte o ZIP" e conferência "encontrei N arquivos, enviar?" antes do envio (`FileImportCard.tsx`).
- **Indicador "treinos do programa feitos em dia diferente do prescrito"** no cartão "Esta semana" (`feitosEmOutroDia`) e **aderência de 30 dias do painel de dados do treinador pelo dia prescrito** (`coach.service.ts`). **Exige Deploy da API (sem migração).**
- **Compartilhar para musculação/fortalecimento digitado à mão** (`sessionShareFor` em `App.tsx`).

### Parte 2 — O QUE CONTINUA PENDENTE (não feito em lugar nenhum)
1. **Imagens dos exercícios** (`artifacts/exercicios-musculacao/`): NÃO entram no aplicativo até Elton corrigir as imagens (ou mandar usar as de 03/12).
2. **Decisão de Elton (Android): Mapbox × OpenGL ES.** O replay 3D elevou o OpenGL ES exigido de 2.0 para 3.0 e tirou 653 aparelhos do 1.0.8. Só se resolve trocando ou removendo o Mapbox. Decidir ANTES do build.
3. **Pendências do indicador/gravação (18/12):** o texto do resumo da gravação já existe; falta apenas conferir em aparelho.
4. **Importação do histórico antigo das LOJAS (pagamentos Apple/Google)** — NÃO é build: plano em `PLANO_IMPORTACAO_HISTORICO_LOJAS.md`; Elton disse "1 sim 2 sim 3 sim" (consulta só de leitura no Volnei; conta de serviço do Google Play só de leitura se o RevenueCat não resolver; estornos antes da importação). Nada executado ainda.
5. **Importar histórico do aplicativo:** a conferência foi feita, mas o texto/telas completos da importação por arquivo ainda precisam de teste real com ZIP do Strava, Garmin, Polar e COROS (conferir que "Enviar" funciona e que o ZIP não é descompactado).
6. **Músculos/exercícios:** musculação digitada à mão agora tem cartão, mas só com os modelos que não dependem de lista de exercícios.

### CHECKLIST ANTES DE GERAR O BUILD (para não esquecer nada)
- [ ] Elton manda o build (ordem expressa). Perguntar: um build só para iPhone e Android, igual ao Android 25 (o iPhone 26 está um pouco atrás: faltam a confirmação ao excluir atividade e a lista de treinos que voltaram).
- [ ] Decidir o Mapbox/OpenGL ES (item 2).
- [ ] Subir a versão no `app.json` (1.0.9) e o versionCode/buildNumber; conferir o Android pelo script de 16 KB do `.aab`.
- [ ] Conferir esta lista contra o Git: `git log ea5a456..HEAD -- apps/mobile apps/wearos` (hoje são cerca de 30 mudanças; qualquer commit novo em `apps/mobile` entra).
- [ ] `EXPO_PUBLIC_MAPBOX_TOKEN` no EAS (production), se o replay 3D continuar.
- [ ] Rodar `tsc` do mobile e da API e a suíte completa antes do build.
- [ ] Deploy da API e do web ANTES, para o aplicativo novo encontrar o servidor novo.
- [ ] Testar em aparelho: sininho, mensagens de quem não pagou, pergunta de origem na entrevista, figurinhas de musculação, gráfico feito × prescrito (completo, médio, mini, barras), conquistas com fundo/sem fundo/mini, importação com conferência, treino movido de dia, musculação digitada à mão com Compartilhar.
- [ ] Textos das lojas: "O que há de novo" em português; declarações de privacidade (arquivo de treino) e classificação etária da Apple já estavam abertas desde 15/12.
- [ ] Depois de aprovado nas duas lojas: mover os itens para a parte C com o número do build e registrar no PRONTUARIO.

## 18/12/2026 — Recordes pessoais e compartilhar conquistas
- Cartão compartilhável das conquistas do período e do recorde pessoal (`AchievementShareScreen`), medalhas de recorde por distância na tela de conquistas, "Compartilhar recorde" em Melhores marcas e no compartilhar treino. Só chega ao celular com o próximo build (ou Deploy do web no PWA). A abertura de semanas antigas (limite de 52 semanas) é correção da API e vale já com o Deploy da API.

## 18/12/2026 — Tela de medalhas por período e categoria
- Períodos (última semana/último mês/datas), categorias recolhidas, explicação no fim, aviso de histórico importado. Pendente: figurinhas das conquistas por período e medalhas/figurinha de RP.

## 18/12/2026 — Cartão do topo (objetivo tocável + provas alvo) e Compartilhar em mais atividades
- `AppHeader` com objetivo tocável e linhas das provas alvo; `AlternativeActivityCard` com Compartilhar para atividades com distância. Conferir no aparelho.

## 18/12/2026 — Cartão das atividades importadas/extras redesenhado
- Blocos com ícone por dado e botões menores coloridos (`AlternativeActivityCard`, `ActivityLinkControls`). Conferir na tela do aparelho. Ideia pendente: figurinhas para compartilhar nessas atividades.

## 18/12/2026 — Card "Medalhas da semana" na tela inicial e média de km por semana com semanas paradas
- Card compacto no topo da tela inicial (`LastWeekMedalsCard`) e subtítulo da média de km ("N semanas no período, M com km"). Dependem de build/PWA; a API (zeros no volume realizado) vai no Deploy.

## BUILD 1.0.8 (JÁ ENVIADO às lojas em 15/12) — lista consolidada de 14/12/2026, agora só histórico

**13/12/2026 (noite): Elton mandou incluir o que ficara de fora. Os builds versionCode 23 (Android) e 25 (iPhone) NÃO devem ser enviados às lojas. Feito depois deles (entra no próximo build 1.0.8):** nome e ícone do esporte do relógio e reconhecimento da atividade declarada (etapas 2 e 3; servidor no Deploy); intensidade das corridas por zona (Evolução do treinamento); replay "RELEVO 3D" com Mapbox (só aparece com a variável `EXPO_PUBLIC_MAPBOX_TOKEN` cadastrada no EAS; Política `2026-12-13.1`). Ciclista feminina recebida e incluída (com e sem fundo). Chave do Mapbox cadastrada por Elton no EAS (production, texto simples) em 13/12. Aguardam Elton: imagens dos exercícios (corrigidas, ou ordem de usar as de 03/12).

**13/12/2026: Elton mandou gerar os builds. `app.json` em 1.0.8; builds Android e iPhone enfileirados no EAS, sem envio às lojas.**

Base: tudo o que mudou em `apps/mobile` depois do build 1.0.7 (commit 9d25e3b, 01/12). O Wear OS não teve mudança desde então. Esta é a lista válida; as seções mais antigas abaixo são o detalhe e o histórico.

### 1. Pronto no código (entra no build; no PWA vale com o Deploy do web)

**Testes físicos**
- Tabela por teste (VO₂máx, L2/PCR, L1), zonas, margem de 2% no pace, ajuste dos treinos como nova tabela e no gráfico (f989d22). Precisa do Deploy da API antes.
- Campo de peso no registro do teste e aviso de menor precisão do 3 km (f989d22).
- Percentual do L1 e do L2 calculado pela velocidade (b2c3022).
- Aviso junto ao campo de data: pode registrar testes antigos (08/12). Precisa do Deploy da API antes.

**Compartilhar**
- Um único botão por treino, abrindo o cartão certo; esteira e treino sem GPS também abrem (1467ec8).
- Cartão "ESTEIRA" e moldura "Foto + números", com cidade/estado opcionais (d86a00e, d50f680, 64ea0fc).
- Cartão de força com os dados do relógio ou "PROGRAMADO" identificado (3bf4a71).
- Calorias e FC nos cartões de corrida e modelos PAINEL, ESFORÇO e FOTO + ESFORÇO (81e3c1b).
- "Compartilhar" nos treinos extras e na corrida registrada à mão (000283d, 83807f6). Musculação extra digitada à mão segue sem cartão.
- As correções 03101b2 e 8c68264 são do PWA (Compartilhar no iPhone pelo navegador).

**Replay do trajeto (relato de Elton, 08/12)**
- Voltar sempre visível; durante o replay, tocar na tela mostra Pausar e Reiniciar; boneco sem bola com as pernas em movimento; câmera 3D mais alta e adiantada para o corredor não sair da tela; calorias no replay; opção experimental SATÉLITE 3D (iPhone).

**Tela inicial**
- "Esta semana": sono e cansaço dizem como a pessoa está, em duas frases (08/12).
- Evolução: textos fixos sem "não é bom nem ruim" e gráfico sem leitura sem a mensagem "não calculamos" (08/12).
- Evolução: leitura da carga semanal sem escolher modalidade (apelido `load.weekly`); com modalidade o 1.0.7 já funciona após o Deploy da API (08/12).

**Treinos e menu**
- Registro de treino não vem preenchido com o programado (a19d1b8).
- Arrastar e reagendar treino para o dia em que foi feito (f7d1c9f).
- Barra de rolagem visível no menu (8cca336).

**Pedidos de 10/12 (prontos no código)**
- Cartões novos de compartilhar: GRÁFICO DO RITMO (prescrito × realizado) e RELATÓRIO DO TREINO (só quando o treino tem esses dados).
- Todos os modelos de cartão visíveis em linhas, sem rolar para o lado (corrida e força).
- Cartão de força: tempo do relógio; sem ele, o informado pelo aluno; programado só sem os dois (saiu a opção "Programado" quando há relógio).
- Texto do teste de 3 km: dados usados como referência e ajustados com outros indicadores (também no servidor).


**Roda de números e musculação (10/12, "pode fazer os dois" — prontos no código, nada visto em aparelho)**
- Roda: rola dentro da tela no Android, não volta sozinha, resposta aparece na hora e grava no "Continuar"; dá para digitar o número.
- Musculação: séries, repetições e pausa por exercício (Deploy da API); tempo estimado do treino montado; "Segui o treino como planejado" sem tempo e sem relógio grava o estimado.

**Testes físicos: pergunta na semana e referência principal (10/12, "pode implementar" — prontos no código, nada visto em aparelho)**
- Pergunta antes de gerar a semana (sem teste ou teste mais recente com mais de 6 meses); "Saiba mais"; cartão próprio do teste com cancelar e registrar resultado.
- Testes físicos: "Quero fazer um novo teste", "usar como referência principal?" com zonas lado a lado, "Trocar", zonas em primeiro lugar.
- A pergunta e as telas exigem build nos apps instalados (PWA no Deploy do web). Servidor: Deploy da API (tem migração).

**Provas (11/12, pedido de Elton — pronto no código, nada visto em aparelho)**
- Tela de provas: data certa (antes "Invalid Date" / "em NaN dias") e "hoje/amanhã" pelo fuso do aparelho.
- Prova que já passou mostra "Feita ✓" ou "Não feita", separado da situação (Arquivada etc.). Exige o Deploy da API (campo novo); a tela, build nos apps instalados (PWA no Deploy do web).

**Compartilhar duplicado na musculação (11/12, relato de Elton) — corrigido no código, nada visto em aparelho**
- No card "Atividade alternativa" (atividade do relógio ainda sem treino ligado) o botão Compartilhar era sempre de corrida; numa musculação abria a tela de corrida, sem os cartões, além do botão certo do treino. Agora só aparece para corrida/esteira. Exige build nos apps instalados (PWA no Deploy do web).

**Entrevista pulava pergunta e "Voltar" caía no começo (12/12, relato do aluno Dante) — corrigido no código, nada visto em aparelho**
- Objetivo, "o que mais dificulta" e "o que você espera" sumiam ao serem respondidas: não dava para marcar mais de uma e o "Voltar" ia para o início. Conta nova também voltava à primeira pergunta ao reabrir. Vale no web após o Deploy; nos apps instalados, só com o build.
- Texto de apresentação da entrevista reescrito por Elton (12/12); a segunda tela de boas-vindas saiu.
- Entrevista: a roda de números saiu, o aluno digita (travava; dossiê 0014).
- Faixas dos números abertas (braço pedia no mínimo 30 cm). Ciclo menstrual exige também o Deploy da API.
- CEP: o botão mostra "Salvando..." enquanto grava (a correção das respostas que se apagavam é na API, vale já no Deploy).
- Primeiro programa: pergunta "Quer um treino para hoje?" ao salvar a rotina, aviso de semana seguinte liberada e texto das semanas anteriores à entrada. Até o build, os aplicativos das lojas incluem hoje sem perguntar.
- Figurinha de Bike Indoor no compartilhar (nos aplicativos das lojas só com o build). Registro manual de bike ainda não a recebe: não há como saber se foi indoor.
- Figurinha de Mountain Bike (mesma condição do build). Ideia a decidir: deixar o aluno escolher a figurinha quando o relógio só informar "bike".
- Texto novo do cartão "Esta semana" (adesão, volume, destaques e sono).
- Figurinha de Ciclismo e símbolo de ciclismo.
- Figurinha e símbolo de Natação.
- Figurinhas e símbolo de CrossFit.
- Figurinhas e símbolo de Beach Tennis.
- Ciclismo sem fundo. Ciclista feminina incluída em 13/12 (com e sem fundo).
- Cartão "Ritmo por km" mostra todos os quilômetros em treino longo (13/12, relato de Elton; antes parava no 14). Não visto em aparelho.
- A decidir: versões sem fundo das artes de bike, natação e esteira.

**Atividades por conta própria na rotina (12/12, ideia de Elton) — etapa 1 IMPLEMENTADA em 12/12 e etapas 2 e 3 em 13/12 (nas lojas só com o build)**
- Dois blocos bem separados: o que o Panzeri Run prescreve (corrida, musculação, fortalecimento) e o que o aluno já faz (CrossFit, beach tênis, triathlon etc.), com dias, horário, duração e esforço. Dados guardados à parte da rotina atual.
- Etapas: (1) rotina, painel e IA; (2) nomes e ícones dos esportes que vêm do relógio; (3) reconhecer no relógio a atividade declarada, sem marcá-la como treino prescrito.

**Proporção de intensidade por zona (10/12, pedido de Elton) — IMPLEMENTADA em 13/12**
- Tela mostrando a relação entre as zonas (Z1+Z2 leve, Z3 moderado, Z4 a Z6 intenso). Precisa de build nos apps instalados.

**Acrescentado em 14/12 (no PWA vale com o Deploy do web; nas lojas, só com o build)**
- Mover treino pede confirmação (arrastar, Reagendar e o novo "Voltar para ..."); arrastar só depois de segurar o botão; marca "Movido de Qui 10/12" no cartão. O registro da mudança é do servidor e vale para qualquer versão após o Deploy da API (migração `20261214120000_session_date_changes`). Caso Lorena.
- Relatório de parciais por km em treino longo (cartão de compartilhar) não corta mais nos 14 km (6268267).
- Ganho de elevação da Polar corrigido (servidor, só Deploy) e cartão lendo o valor corrigido (6268267).

**Visual novo (14/12)**
- **Visual novo e logo oficial (14/12/2026)**: cabeçalho, cores, símbolo, ícones, abertura, figurinha do mapa muscular/força e ícones da Zepp e do relógio (Wear OS), tudo do arquivo original.

**Importar histórico por arquivo no aplicativo das lojas (14/12, pronto no código, nada visto em aparelho)**
- Seletor de arquivos e leitura de ZIP no celular (dependências novas: `expo-document-picker`, `expo-file-system`, `fflate`). ZIP interno da Garmin acima de 150 MB não abre no celular (aparece na lista dos que não entraram).

**Acrescentado em 14/12 à noite (pronto no código; no PWA vale com o Deploy)**
- Figurinhas do resumo da semana (17 modelos, com e sem fundo), botão "Compartilhar resumo da semana" (precisa também do Deploy da API).
- Figurinhas sem fundo de bike indoor, mountain bike, natação e esteira; símbolo das artes trocado pelo da logo oficial.
- Importação: guarda todos os dados do arquivo, o original e a planilha do Strava (texto de autorização versão 1.1, rascunho; advogado).

**Acrescentado em 14/12 (zonas e navegação; tudo em código, no PWA vale com o Deploy da API, do web e do painel)**
- Zonas Z1 a Z6 (Z2 em cima do L1 com 5% para mais e para menos), cores novas, gráfico de intensidade com a marca "Zonas atualizadas em DD/MM" e sem reescrever o passado.
- Atalho "Suas zonas de treino atuais" na tela inicial.
- "Página inicial" no menu e toque no cartão do topo leva ao início.

- Confirmação "é isso mesmo?" para rotina sem dia de corrida e botão de gerar o treino que volta 10 min e 1 s depois da primeira tentativa (14/12).

**Acrescentado em 15/12 (nas lojas só com o build):** Wahoo com Atlas e percurso GPS na tela da conexão; seletor de tipo de bicicleta (ciclismo, indoor, mountain bike) e cartão de compartilhar para bike digitada à mão.

**IMPORTANTE (Elton, 16/12): quem ainda não fez teste** (nas lojas só com o build; no PWA vale com o Deploy do web): o atalho da tela inicial vira "Descubra suas zonas de treino" e a tela de zonas explica e traz os botões "Fazer o teste de 3 km" e "Informar outro teste". Conferir no aparelho com uma conta SEM teste e com uma conta COM teste.

**IMPORTANTE (Elton, 16/12): padrão novo dos gráficos** (nas lojas só com o build; no PWA vale com o Deploy da API e do web): "Volume semanal de treino" na tela inicial, logo depois das zonas, e o mesmo gráfico na Evolução (indicadores semanais, por treino e sensações): barras, curto/médio/longo prazo (3, 7, 28), mais os indicadores novos Monotonia e Strain semanal (Evolução, parte de carga), faixa habitual, períodos, "Escolher datas" e legenda com valores. Conferir no aparelho.

**IMPORTANTE (Elton, 16/12): quatro grupos de modalidade** (corrida, fortalecimento para corredores, musculação, outras) nos botões de modalidade da Evolução, na carga, monotonia e strain. Nas lojas só com o build; no PWA vale com o Deploy da API e do web. Conferir no aparelho com uma aluna que faça corrida e musculação.

**IMPORTANTE (Elton, 17/12): editar testes físicos.** Panzeri Run: Testes físicos > Capacidade aeróbia > "Meus testes e correções" > "Corrigir" (reabre o formulário preenchido; o valor anterior fica guardado no servidor). Nas lojas só com o build; no PWA vale com o Deploy do web. Exige Deploy da API com a migração `20261217120000_physical_test_edits`. Painel do treinador: botão "Editar" (vale com o painel local atualizado).

### 1-B. Importação e períodos (atualizado 14/12/2026)

- Períodos máximos: código pronto (atrás da chave `EXTENDED_HISTORY_ENABLED`; Apple e Health Connect precisam deste build).
- **DEPOIS que as lojas aprovarem o build:** ligar `EXTENDED_HISTORY_ENABLED=true` na API (EasyPanel). Isso publica os textos novos e envia o aviso para revisar a autorização.
- Teste com arquivos reais e revisão do advogado: deixaram de travar o build (ordem de Elton, 14/12).

### 2. Anotado para este build e AINDA SEM CÓDIGO (só começa com ordem de Elton)

- Imagens novas das fichas das lojas (capturas do aparelho, depois do build).

- Imagens dos exercícios: PARA DEPOIS (14/12); aguardam a correção de Elton. Não colocar antes disso.
- Temas de cores (5 opções): decidido em 09/11, adiado de novo em 14/12. Não entra sem nova ordem.

### 3. Antes de gerar
- Aplicativo do relógio (Wear OS) tem build próprio: o ícone novo exige `versionCode` 100004 (0.2.2, já no código; compilação sem assinatura conferida em 14/12). Falta Elton assinar com `apps/wearos/assinar-wear.ps1` e enviar na faixa Wear OS. O ícone da Zepp é enviado por Elton no console da Zepp.
- `app.json` já está em 1.0.8; os números de build sobem sozinhos no EAS. Os builds de 13/12 (Android 23, iPhone 25) não vão às lojas.
- Deploy da API publicado antes do build.
- Conferir typecheck e suítes; rodar o script de 16 KB no `.aab`.
- Enviar a lista completa a Elton para conferência.

- Declarações de privacidade nas lojas (App Store e Play) precisam citar Mapbox e Google Maps antes de enviar.
- A importação por arquivo nas lojas muda o que o aplicativo coleta: revisar as declarações de privacidade no mesmo envio.

### 4. Validar no aparelho (nada disto foi visto em aparelho)
- Importar um FIT e um ZIP real no Android e no iPhone, interromper no meio e excluir os importados.
- Cartões: musculação do relógio e manual, corrida com e sem GPS, esteira, com e sem foto, com e sem cidade.
- Replay no iPhone: vista 3D (corredor sempre na tela), SATÉLITE 3D (há relevo na região?), boneco no mapa, botões.
- Arrastar treino, "Compartilhar" em extra, barra do menu, registro de treino em branco.
- Testes físicos: salvar um 3 km real, informar o peso, abrir a tabela e o gráfico.

---

- (14/12) Segurar e arrastar o treino, confirmar, cancelar e voltar; rolar a tela com o dedo sobre o botão não pode mover.

## 16/12/2026 — Correções das Questões 1 a 9 que só chegam ao app das lojas com build
- Resumo com "Todo o histórico" x "No Panzeri Run" e ponto de milhar.
- Nome "Muito intenso (VO2máx)" na zona 5.
- Continuar na semana aberta depois de identificar ou registrar uma atividade.
- Cartão da atividade extra com distância, tempo, ritmo, FC, cadência e calorias.
- Figurinhas com foto opcional e figurinha de força "só o símbolo".

## 16/12/2026 — Aviso de duplicação na importação e frase "Recente x hábito" em dias
- Só chegam ao app das lojas com build.

## A. Histórico da parte "esperando build" (itens até 01/12/2026 já foram nos builds 1.0.3 a 1.0.7)

| Data | O que mudou | Onde (arquivo) | PWA |
|---|---|---|---|
| 01/11/2026 | **Dicas para montar a rotina** na tela de rotina: item 1 (maior parte da disponibilidade para corrida, rotina que consiga cumprir) para todos; item 2 (um dia com cerca de 240 min) só para quem tem prova alvo ativa de 21 km ou mais | `apps/mobile/App.tsx` (`RoutineEditScreen`) | Vale no deploy; aluna precisa reinstalar o ícone para ver |

| 01/11/2026 | **Aviso de uso do ciclo menstrual pela IA** no topo da aba "Ciclo", com o texto de Elton (sem caixa de marcar; "ao registrar, você consente"). Substitui a frase antiga "não altera sua prescrição", que contradizia o servidor | `apps/mobile/App.tsx` (`MenstrualCycleScreen`) | Vale no deploy; aluna reinstala o ícone |

| 01/11/2026 | **Versão do app no fim do menu** ("Panzeri Run · versão X", lida do `app.json` via `expo-constants`; sem dependência nova) | `apps/mobile/App.tsx` (menu lateral, abaixo de "Sair") | Vale no deploy; no PWA mostra a versão do `app.json` no deploy (só muda quando subirmos a versão) |
| 01/11/2026 | **Polar: cartão ÚNICO (saúde + Atlas, um "Salvar")** e a saúde da Polar (sono, HRV, atividade diária) passa a alimentar a IA quando a aluna autoriza o Atlas e marca o grupo. Texto da saúde v1.1 (sem a frase que contradizia o Atlas), Atlas da Polar v1.1 cobrindo treinos + saúde, Política atualizada (`2026-11-01.1`), regra nova em `ai-data-eligibility.service.ts`. O cartão separado do Atlas só continua para a Wahoo | `apps/mobile/src/polarHealth/PolarHealthConsentCard.tsx`, `apps/mobile/App.tsx`; servidor: `polar-health-consent.ts`, `legacy-consent.ts`, `ai-data-eligibility.service.ts`, `legal-content.ts` | Vale no deploy (servidor + PWA). **App nativo antigo:** mostra os dois cartões separados (ambos funcionam com os textos novos do servidor); o cartão único chega no próximo build |
| 01/11/2026 | **Rotina × programa (erro #0012, caso Duane):** janela "Confira sua rotina antes de gerar" (mesma tabela da tela de rotina), aviso fixo ao salvar a rotina ("vale a partir da próxima geração"), cartão "Sua rotina mudou depois que este programa foi gerado" com o botão "Gerar de novo com a minha rotina nova" (só quando a semana não começou e nada foi registrado). Servidor: `GET /training-plans/routine-alignment` e `useNewRoutine` em `generate-current-week` | `apps/mobile/App.tsx` (`RoutineTable`, `RoutineConfirmModal`, `Week`, `RoutineEditScreen`); servidor: `training-plans.service.ts`, `training-plans.controller.ts`; painel: `page.tsx` | Vale no deploy (servidor + PWA + painel); **app nativo antigo** segue sem a janela e sem o botão (o servidor continua compatível); chegam no próximo build |
| 01/11/2026 | **Botão "Adicionar como parte deste treino"** (relógio que parou e recomeçou) agora é um botão de verdade, com explicação na tela "Escolha o treino" (caso Duane) | `apps/mobile/App.tsx` | Já vale no PWA; app nativo só no próximo build |
| 01/11/2026 | **Excluir ou ignorar atividade** (botão em cada atividade do relógio + seção "Atividades ignoradas" com Desfazer) — caso Duane | `apps/mobile/App.tsx` | Já vale no PWA; app nativo só no próximo build (a API e o painel já valem após o deploy) |
| 02/11/2026 | **Evolução da aluna (lote 1):** faixa cinza dos gráficos agora vem do servidor (mesma matemática do painel) e seletor de modalidade dentro do gráfico; etiqueta "corrida" em Ritmo e Cadência | `apps/mobile/home/*`, `src/activityDetail.tsx`; servidor: `me.controller.ts` | Vale no deploy (PWA); app nativo só no próximo build |
| 02/11/2026 | **Evolução em seis áreas (esqueleto):** menu "Evolução" abre o painel das seis áreas (treinamento, resposta à carga, sono e recuperação, bem-estar, dor, aderência) com aviso de interpretação no topo; Dor ainda "em construção" | `apps/mobile/home/EvolutionHub.tsx`, `App.tsx` (`Progress` com `focus`), `FeelingsDetailScreen.tsx` | Vale no deploy (PWA); app nativo só no próximo build |
| 02/11/2026 | **Área Dor da Evolução:** gráfico de dor por treino (cor por modalidade; círculo cheio = respondeu, vazado = sem resposta, considerado zero) + lista de relatos avulsos; aviso de feedbacks pendentes passa a contar atividades do relógio sem vínculo | `apps/mobile/home/PainArea.tsx`, `EvolutionHub.tsx`; servidor: `pain-reports/*`, `weekly-checkin.service.ts` | Vale no deploy (servidor + PWA); app nativo só no próximo build |
| 02/11/2026 | **Evolução do treinamento (lote 4):** cartões de diferença e razão realizado × prescrito (semanas completas) e tempo dentro da faixa de ritmo prescrita; faixa do gráfico de volume agora vem do servidor; "Seu ritmo médio" corrigido | `apps/mobile/home/EvolutionObjective.tsx`, `insights.ts`, `App.tsx` (`KmLineChart`) | Vale no deploy do app (PWA); app nativo só no próximo build |
| 02/11/2026 | **Resposta à carga (lote 5):** carga de cada treino por modalidade, carga acumulada por semana, razão aguda ÷ crônica da carga, volume aguda ÷ crônica e exigência da semana; rota nova `GET /me/training-load` | `apps/mobile/home/LoadSection.tsx`, `EvolutionHub.tsx`, `insights.ts`; servidor: `coach/me-training-load.controller.ts` | Vale no deploy (API + PWA); app nativo só no próximo build |
| 02/11/2026 | **Evolução, lote 6:** sono medido pelo relógio (duração, fases, pontuação, HRV) com escolha de fonte; itens do check-in semanal e frequência de estresse no Bem-estar; aderência por semana; frequência cardíaca média de cada atividade; `?source=` no endpoint do aluno e variável `activity.avgHeartRateBpm` | `apps/mobile/home/WearableSleepSection.tsx`, `AdherenceSection.tsx`, `LoadSection.tsx`, `FeelingsDetailScreen.tsx`, `insights.ts`; servidor: `me.controller.ts`, `variable-registry.ts`, `observation-reader.service.ts` | Vale no deploy (API + PWA); app nativo só no próximo build |
| 02/11/2026 | **Evolução, lote 7:** textos "O que isso representa" em todos os indicadores (rascunho a revisar), carga semanal com faixa/média do servidor e botões de modalidade (variável nova `workout.weeklyInternalLoad`), cartão de volume da Home na matemática do servidor | `apps/mobile/home/indicatorMeanings.ts`, `IndicatorMeaning.tsx`, `LoadSection.tsx`, `EvolutionObjective.tsx`, `HomeScreen.tsx`; servidor: `variable-registry.ts`, `observation-reader.service.ts`, `internal-load.ts` | Vale no deploy (API + PWA); app nativo só no próximo build |
| 02/11/2026 | **Evolução, lote 8:** grade das seis áreas na tela principal (Home) e ritmo médio semanal (variável nova `activity.weeklyAvgPaceSecondsKm`, também no Explorador do admin) | `apps/mobile/home/EvolutionAreaGrid.tsx`, `HomeScreen.tsx`, `EvolutionHub.tsx`, `EvolutionObjective.tsx`, `App.tsx`; servidor: `variable-registry.ts`, `observation-reader.service.ts`, `explorer-catalog.ts` | Vale no deploy (API + PWA); app nativo só no próximo build |
| 03/11/2026 | **Desacoplamento da FC, Lote 1:** cálculo, tabela `ActivityHrDecoupling` (migração), leitor e cinco variáveis por faixa de duração (ainda sem tela). Lotes seguintes: Evolução + admin, contexto da IA, aguda × crônica 7×28 | `training-intelligence/hr-decoupling.ts`, `hr-decoupling-store.ts`, `variable-registry.ts`, `observation-reader.service.ts`, `prisma/schema.prisma` | Lote 1 vale no deploy da API (migração); telas dos Lotes 2+ exigem deploy do app/PWA e, no nativo, o próximo build |
| 03/11/2026 | **Desacoplamento da FC, Lote 2:** tela "Desacoplamento da frequência cardíaca" na área Resposta à carga (cinco faixas, referências, quais corridas entram), auditoria por corrida no painel, preenchimento em segundo plano | `apps/mobile/home/HrDecouplingSection.tsx`, `hrDecouplingInfo.ts`, `LoadSection.tsx`, `indicatorMeanings.ts`; `apps/admin/app/ti/hr-decoupling-audit.tsx`; servidor: `hr-decoupling-backfill.service.ts`, rotas `/me/hr-decoupling/audit` e `/coach/students/:id/hr-decoupling/audit` | API + PWA/admin no deploy; app nativo só no próximo build |
| 03/11/2026 | **Aguda × crônica 7×28 em todos os indicadores:** bloco `acuteChronic` na leitura de tela, cartão no painel, frase neutra na Evolução da aluna, cadastro de leitura (rascunho a revisar por Elton) | `training-intelligence/acute-chronic.ts`, `variable-reading-guide.ts`, `training-intelligence-query.service.ts`; `apps/admin/app/ti/explorer.tsx`; `apps/mobile/home/insights.ts`, `FeelingsDetailScreen.tsx`, `EvolutionObjective.tsx` | API + PWA/admin no deploy; app nativo só no próximo build |
| 03/11/2026 | **Lote 3 — IA recebe desacoplamento da FC por faixa (7 dias) e aguda × crônica 7×28 em texto curto** (prescritor e Agente de Evolução; hipótese cadastrada só como rascunho) | `training-intelligence/ai-recent-trend-context.ts`, `athlete-state-snapshot.service.ts`, `compact-agent-context.ts`, `training-plans/prescription-agent.service.ts`, `reassessment/*` | Só deploy da API (sem build nativo) |
| 03/11/2026 | **Lote 4 — visão global por domínio (nível + tendência) para a IA e lógica de risco por conjunto de indicadores** (prescritor e Agente de Evolução) | `training-intelligence/domain-overview.ts`, `athlete-state-snapshot.service.ts`, `compact-agent-context.ts`, `training-plans/prescription-agent.service.ts`, `reassessment/*` | Só deploy da API (sem build nativo) |
| 03/11/2026 | **Contexto da IA: ficha por modalidade idêntica à geral não é mais enviada duas vezes** (`identicoAModalidade`) | `training-intelligence/compact-agent-context.ts` | Só deploy da API (sem build nativo) |
| 03/11/2026 | **Condensação do prontuário: feedback antigo pesa menos sempre + meta de 4.500 caracteres + segunda passada de redução** | `reassessment/evolution-agent.service.ts` | Só deploy da API (sem build nativo) |
| 03/11/2026 | **Visão global por domínio: carga semanal e duração da sessão passam a ser alimentadas (fim das regras mortas) + teste-guarda** | `training-intelligence/domain-overview.ts`, `internal-load.ts` | Só deploy da API (sem build nativo) |
| 03/11/2026 | **Google (versão 15 recusada): Health Connect sem calorias totais, saturação, frequência respiratória, nutrição e hidratação; consentimento v1.4; ciclo NÃO no Android.** Plano completo do build: `PLANO_PROXIMO_BUILD.md` | `apps/mobile/app.json`, `healthConnect/categories.ts`; servidor: `health-connect-consent.ts`, `legal-content.ts`; teste `google-play-minimum-scope.spec.ts` | Servidor (texto v1.4) vale no deploy; **o manifesto só chega com o build novo (Android 1.0.3)** |
| 03/11/2026 | **Conta de revisão do Google Play** (`revisao-google-...`, acesso ativo + 35 dias de dados sintéticos de recuperação, comandos `status-google` e `seed-google`) | `app-review/review-accounts.ts`, `app-review/cli.ts`, `test/app-review-google.spec.ts` | Só deploy da API (sem build nativo); depois Elton roda o comando e testa o login |
| 03/11/2026 | **Passo a passo do Samsung Health no cartão do Health Connect** (5 passos recolhidos; frase antiga substituída). Não validado em Galaxy Watch real | `apps/mobile/src/healthConnect/samsungGuide.ts`, `HealthConnectCard.tsx`; teste `samsung-health-guide.spec.ts` | PWA no deploy do app; **app nativo só no próximo build (não está no 1.0.3)** |
| 04/11/2026 | **Feedback do treino: o rascunho não se perde mais ao detalhar a dor** (persistido; "Voltar ao feedback do treino" no relato de dor, volta sozinho ao enviar) | `apps/mobile/App.tsx`, `src/completionDrafts.ts`, `src/completionDraftsStorage.ts`; teste `completion-drafts.spec.ts` | PWA no deploy do app; **app nativo só no próximo build** |
| 04/11/2026 | **Apple Saúde: aviso "nenhum treino chegou" na sincronização** (mostra o que conferir quando entram dados de saúde e nenhum treino) | `apps/mobile/src/appleHealthSync/appleHealthSyncLogic.ts`, `AppleHealthSyncCard.tsx`; teste `apple-health-sync-guidance.spec.ts` | **Só iPhone nativo: próximo build iOS** (não está no 1.0.3) |
| 05/11/2026 | **Apple Saúde: ler TODAS as séries do treino que o HealthKit tiver (frequência cardíaca, distância, passos/cadência, velocidade, potência, passada, tempo de contato com o solo, oscilação vertical, energia, altitude/elevação e percurso) ao longo do treino** (regra "pegar TUDO", nunca só parte; gráficos de ritmo, FC, cadência, potência etc., esteira incluída); pendente confirmar no Saúde da aluna se a distância tem vários pontos | `PanzeriAppleHealthModule.swift`, `appleHealthSync`, ingestão + série | **Só iPhone nativo: próximo build iOS**; revisar texto de consentimento antes |
| 06/11/2026 | **Apple Watch: cartão "Envio de treinos ao Apple Watch"** em Dispositivos e integrações > Apple Watch (caixa **"Autorizo o envio de treinos ao Apple Watch"** + botão **"Sincronizar envio de treinos ao relógio"**). O botão "Enviar ao Apple Watch" **SAIU do card de cada treino** (aparecia até para quem não tem Apple Watch). Ordem do Elton | `apps/mobile/src/appleWatchDelivery/AppleWatchWorkoutsCard.tsx`, `App.tsx`; botão antigo `AppleWatchSendButton.tsx` removido | **Só iPhone nativo: próximo build iOS** |
| 06/11/2026 | **Apple Watch: envio automático dos treinos dos próximos 7 dias ao abrir o Panzeri Run** (só com a caixa de autorização marcada; não reenvia o já enviado nem o alterado; 1 tentativa por abertura; para na 1ª recusa do iPhone) | `autoSendWeekToAppleWatch.ts`, `useAppleWatchAutoSend.ts`, `App.tsx`; teste `apple-watch-auto-send.spec.ts` | **Só iPhone nativo: próximo build iOS** |
| 06/11/2026 | **FEITO em 06/11/2026 (sem advogado, ordem do Elton) — texto legal do envio ao Apple Watch:** a seção 4 da Política agora descreve a autorização marcada, o botão sincronizar e o envio ao abrir (versão legal 2026-11-06.1); o texto de versões antigas (botão no card) continua descrito. Vale no DEPLOY da API | `apps/api/src/legal/legal-content.ts`; teste `privacy-store-page.spec.ts` | **Bloqueia o build iOS** (API/texto antes) |
| 06/11/2026 | **Esteira = corrida no envio de treino ao relógio** (Apple Watch, Zepp, COROS) — `isRunModality`. **Já vale no DEPLOY da API (sem build)**; registrado aqui só para o Elton saber que a aluna de esteira passa a ver o envio | `canonical-modality.ts`, tradutores e publicadores | Sem build |

- **(08/11/2026, Elton) Botão Voltar + voltar do sistema em todas as telas do Panzeri Run — código PRONTO, espera o build nativo** (`apps/mobile/src/tabHistory.ts`, `useTabHistory.ts`, `App.tsx`). No PWA vale com o Deploy do app. Android: o botão voltar do celular volta de tela (no início fecha o aplicativo); iPhone: só o botão "Voltar" na tela. Etapas internas de uma tela não entram. Conferir em aparelho antes de dar como validado.

- **(08/11/2026, Elton) GARMIN COMPLETA — cartão "Garmin" em Dispositivos e integrações + Privacidade e permissões** (`apps/mobile/src/garmin/GarminIntegration.tsx`, ligado em `App.tsx`): conexão com todos os grupos (atividades, sensores, sono, dia, HRV, estresse/Body Battery, VO₂ máx, peso/composição corporal), envio de treinos ao relógio (criar/atualizar/apagar) e Atlas, cada um com autorização própria; sem GPS. A API (lotes 1 a 3) vale no Deploy; o PWA recebe o cartão no Deploy do app; **Android e iPhone nativos só no próximo build**. Detalhes e limites no PRONTUARIO (08/11/2026, noite). **Lote 5 (08/11/2026): o cartão também tem os grupos oxigênio, respiração, temperatura da pele, Health Snapshot, pressão arterial e nutrição/hidratação.** Pendente: painéis da aluna e do admin para esses tipos e o arquivo FIT (dinâmica de corrida).
- **(09/11/2026, Elton) MELHORES MARCAS — Lotes 1 (API) e 2 (telas da aluna em Evolução e do painel) prontos; bloco para o agente (lote 4) ainda não.** 15 distâncias, marcas só do que foi registrado + subtela de relatos da entrevista + bloco para o agente (lote 4). Regras e limites no PRONTUARIO (09/11/2026). Tela da aluna: PWA no Deploy do app; **Android e iPhone nativos só no próximo build**.
- **(09/11/2026, Elton) TREINOS — "Completar antes" leva ao treino sem feedback; selo "Feedback pendente / ✓ Feedback enviado" em cada cartão de treino; teclado não cobre mais o campo do check-in semanal.** Código pronto (`apps/mobile/App.tsx`, `src/appScroll.ts`, `src/feedbackStatus.ts`, `src/keyboardLayout.ts`, `src/useKeyboardHeight.ts`). PWA no Deploy do app (reinstalar o ícone); **Android e iPhone nativos só no próximo build**. Conferir em iPhone (rolagem e teclado). Detalhes no PRONTUARIO (09/11/2026).
- **(09/11/2026, Elton) CASO TIAGO — correção da compra de teste do Google como compra real: FEITA** (só API, vale no Deploy; sem build). Falta: aviso no painel ao remover testador (não feito) e conferir o campo de ambiente no primeiro evento real do RevenueCat. Detalhes no PRONTUARIO (09/11/2026).
- **(09/11/2026, Elton) RELATÓRIO MENSAL POR E-MAIL — pronto, envio automático DESLIGADO.** Só API e painel (migração nova): **não exige build**. Falta: Deploy, Elton aprovar o e-mail de teste (botão na ficha da aluna > Evolução) e então ligar `MONTHLY_REPORT_ENABLED=true`. Ideias para depois: aderência, gráficos em imagem, aviso no Telegram, opção de não receber também no app. Detalhes no PRONTUARIO (09/11/2026).
- **(09/11/2026, Elton) TEMAS DO PANZERI RUN PARA A ALUNA — DECIDIDO PARA O PRÓXIMO BUILD, ainda SEM código.** A aluna escolhe a aparência do Panzeri Run (opcional, como o painel do treinador já tem claro/escuro). **5 opções:** 3 escuras, com fundo PRETO e o realce variando entre **verde**, **cinza** e **branco**; e **2 claras** (fundo branco; só duas variações). Hoje a Home usa uma paleta clara própria (`apps/mobile/home/homeTheme.ts`, "só tema claro por enquanto") e `theme/tokens.ts` (identidade da marca); o resto do `App.tsx` tem muitas cores fixas no código, então o trabalho é grande (tokens por tema + varredura das telas + conferir contraste/legibilidade). Precisa guardar a escolha da aluna (dispositivo e/ou conta). Exige build nativo; PWA recebe no Deploy do app. Antes de fazer: diagnóstico e plano por lotes com aprovação de Elton.
- **(09/11/2026, Elton) MELHORES MARCAS v3 na tela da aluna** (cartões em grade com mini-gráfico, selo NOVO, detalhe animado, registros manuais com motivo): PWA no Deploy do app; **Android e iPhone nativos só no próximo build**. **Termos de Uso com a cláusula de veracidade (versão 2026-11-09.1)**: só API, vale no Deploy; o texto novo aparece no cadastro e na tela Privacidade e dados.
- **(09/11/2026, Elton) PROVA ALVO COM CIDADE, UF E HORÁRIO DA LARGADA** (para o futuro índice de bulbo úmido, WBGT): formulário da aluna (`apps/mobile/App.tsx`, `src/targetRace/raceLocation.ts`). API/painel e **migração** `20261109180000_target_race_location` valem no Deploy; PWA no Deploy do app; **Android e iPhone nativos só no próximo build**. Quando o app nativo antigo cadastrar prova, não pede cidade/horário (a API aceita sem). Ainda NÃO vai para a IA nem entra em regra de treino.

- **(13/11/2026, Elton) RELATAR PROBLEMA (Frente 1 do planejamento) — código PRONTO, espera Deploy (servidor/painel/PWA) e o próximo build (Android/iPhone nativos).** Menu "Relatar problema": tipo (erro, dificuldade de utilização, dados incorretos, sugestão), descrição, até 3 imagens, dados do aparelho (sistema, versão do sistema, modelo, versão do app); a aluna vê "Meus relatos" com a situação. Telegram avisa o treinador; painel "Relatos de problema" (IA e sistema) com imagens, situação e anotação. App: `apps/mobile/src/problemReport/*`, `App.tsx`; API: `apps/api/src/problem-reports/*` + migração `20261113120000_problem_reports` (vale no Deploy da API); painel: `apps/admin/app/problem-reports.tsx`. Não validado ao vivo.

- **(13/11/2026, Elton) CADASTRO CURTO ANTES DO PAGAMENTO (Frente 5) — código PRONTO.** Nome, e-mail, telefone e CPF na criação da conta, direto para o pagamento; depois de pagar, completar cadastro + entrevista (que agora também pergunta a barreira e a expectativa). API (vale no Deploy, ANTES do app) + painel + PWA no Deploy; **Android e iPhone nativos só no próximo build** (o nativo antigo continua com as 5 perguntas). Detalhes em `PLANO_ONBOARDING_SEM_5_PERGUNTAS.md`.

- **(13/11/2026) APPLE SAÚDE: SÉRIES DO TREINO MAIS ROBUSTAS (caso Lorena) — código PRONTO, só chega à aluna no PRÓXIMO BUILD iPhone.** O app (a) reconfere a cada sincronização os treinos dos últimos 45 dias (antes só os da janela de data), (b) não encerra a tentativa na 1ª leitura vazia (desiste na 3ª) e (c) relata ao servidor o que o iPhone entregou (`POST /apple-health/series/diagnostic`, só contagens). Servidor e painel ("Diagnóstico do app" no payload bruto) valem no Deploy. `AppleHealthSyncCard.tsx`, `appleHealthSyncLogic.ts`, `apple-health-ingestion.service.ts`, `coach.service.ts`, `admin page.tsx`.

- **(13/11/2026, Elton) RITMO ESTIMADO PELO GPS quando o relógio não entrega a série — IMPLEMENTADO (código pronto, não validado ao vivo). Servidor/análise vale no Deploy; o gráfico tracejado com aviso: PWA no Deploy do app e nativos só no próximo build.** Regra geral (não para uma aluna), só quando falta a série medida, para gráfico e percentual dentro da faixa; avisa aluna e IA; nunca entra em recordes. Plano em `PLANO_RITMO_ESTIMADO_GPS.md` (calcular na leitura, não guardar; 5 lotes).

- **(13 e 14/11/2026, Elton) EVOLUÇÃO POR REGRA COM CARDS QUE ROLAM PARA OS LADOS (Frente 2) — código PRONTO, não validado ao vivo.** API `GET /me/evolution/summary` + faixa "Leitura da sua evolução" (resumo da área + um indicador por card) nas áreas treinamento, aderência, carga, sono e bem-estar. Textos em `evolution-reading-catalog.ts` são RASCUNHO a revisar por Elton. **API no Deploy; carrossel no PWA com o Deploy do app; nativos só no próximo build.** Nenhum gráfico foi removido.
- **(14/11/2026, Elton) REGRAS DE ESFORÇO, VOLUME, RITMO E RELÓGIO na Evolução — PRONTO.** Esforço: texto por posição da média (risco de intensidade sempre forte, iniciantes); volume: padrão de longo prazo, última semana observável, tendência, sem qualificar, e **3 gráficos fixos (prescrito, realizado, comparação)** em `apps/mobile/App.tsx`; ritmo: só métrica e tendência; relógio: sono total/profundo/REM, HRV e FC de repouso por tendência (fonte principal). **Textos: Deploy da API. Gráficos novos: PWA no Deploy do app; nativos no próximo build.**
- **(14/11/2026, Elton) RITMO: relógio + treino preenchido, ritmo impossível fora da média e aviso "Você confirma esse dado?" — PRONTO, só API** (vale no Deploy, sem build; PWA e nativos já mostram). A série que a IA lê não mudou.
- **(14/11/2026, Elton) TELA INICIAL: frase da semana sob o "Boa tarde", cartão de hoje menor com "feedback enviado/falta o feedback" e "Você tem mais de um treino hoje (N)", sem o link "Ver evolução", "Treinos por modalidade" como cartão próprio após os gráficos de volume, e links de "Fontes científicas" removidos das telas de Evolução (o menu mantém).** `apps/mobile/home/{homeLogic,HomeScreen,EvolutionObjective,FeelingsDetailScreen}.ts*`, `App.tsx`. **PWA no Deploy do app; nativos só no próximo build.** Atenção: aqueles links eram contextuais para a diretriz 1.4.1 da Apple.
- **(13/11/2026, Elton) COMUNICADO EM MASSA POR E-MAIL (versão 1.0.4) — PRONTO, só API e painel (Ferramentas), sem build.** Prévia, teste para o próprio e-mail, confirmação da contagem, envio em segundo plano idempotente. Falta o Elton usar (Deploy antes).
- **(12/11/2026) APPLE SAÚDE: botão "Continuar e sincronizar" cinza (caso Lorena) corrigido NO SERVIDOR** (Apple e Health Connect gravam a versão atual do texto ao salvar grupos). Vale no Deploy da API.
- **(13/11/2026) FUNIL POR COORTE e aviso de compra à Meta só na primeira compra** — API e painel, sem build.

- 07/12/2026 — Testes físicos: percentual do L1/L2 calculado automaticamente pela velocidade (saem os campos de % digitado).

## B. Ideias e decisões ainda NÃO implementadas

- **(22/12/2026, ordem de Elton) PENDÊNCIA: publicar o Panzeri Run também na GALAXY STORE (loja da Samsung).** Hoje o Android está só na Google Play. Origem: newsletter Samsung Developer de 22/12 (Galaxy Store GitHub Action / Content Publish API). O que falta: (1) criar conta de vendedor no Seller Portal da Samsung (passo de Elton; criar conta é ação dele); (2) preparar ficha, imagens e textos no formato da loja; (3) enviar o `.aab`/APK do mesmo build da Play e passar pela revisão; (4) conferir se o aplicativo funciona sem os serviços do Google no aparelho Samsung (Health Connect, login, notificações push) e se a loja pede declaração de privacidade/saúde própria; (5) só depois pensar em automatizar os envios pela API (hoje os builds saem pelo EAS). Custo e exigências da Samsung NÃO verificados. Não depende de build novo: pode usar o mesmo `.aab`; o ideal é começar junto com o 1.0.9.

- **(13/12/2026, Elton) TRAZER TODO O HISTÓRICO DE TREINOS do aluno.** FEITO na versão web (14/12): "Importar histórico" em Dispositivos e integrações (FIT, GPX, TCX, .gz e ZIP; arquivo de qualquer origem, decisão de Elton). Falta: (1) DEPENDE DE BUILD: o mesmo no aplicativo das lojas (precisa de seletor de arquivos, `expo-document-picker`); (2) aumentar o período automático onde a plataforma permitir (hoje: Apple Saúde até 3 anos; Health Connect 1 ano com permissão de histórico; COROS e Zepp 30 dias; Wahoo 7 dias; Polar só treinos novos); (3) testar com exportações reais de Strava, Garmin, Polar e COROS; (4) advogado revisar o texto de autorização da importação.

## C. Já foi em build (histórico)
- **Android 1.0.3 e iOS 1.0.3 (compilação 17), gerados em 03/11/2026** a partir do commit `881340c`: tudo da parte A acima chega ao app instalado com estes builds (itens de `apps/mobile` de 01 a 03/11, Google sem as 5 permissões, campo de senha corrigido, Testes físicos, conciliação). Android: APK de teste `ef807498-23cf-4fc6-9129-ca4bbe77ccc9` e `.aab` `cfb08469-373a-40a4-9bb3-22aaa66d9f73` (Elton sobe no Play Console); iOS `cc0f6058-bd3d-4065-8d45-ab1fc10520ec` com envio ao App Store Connect agendado. Itens da parte B continuam NÃO implementados. Itens da parte A só da API/painel não entram em build.

- Android 1.0.2 (versionCode 15) e iOS 1.0.2 (compilação 16), gerados em 31/10/2026 e enviados às revisões. Lista completa: `ATUALIZACOES_DESDE_ULTIMO_BUILD.md`.

| 09/11/2026 | **App nativo nunca usa o Asaas** (caso Renatha): sem loja disponível mostra "atualize o aplicativo"; fatura pendente regulariza pela loja; texto do cartão no nativo. Código em `apps/mobile/App.tsx` (subscribe, openSubscriptionCheckout, handleCta). O servidor já recusa `/billing/checkout` do app nativo no Deploy da API. **Exige build** (app). |
| 10/11/2026 | **Conexão com autorização do relógio e da IA na mesma tela** (Zepp, COROS, Garmin; Health Connect registra o Atlas junto do Salvar) | `apps/mobile/src/{zepp,coros,garmin}/*Integration.tsx`, `src/integrations/pendingPurposeGrants.ts`, `src/healthConnect/HealthConnectConsent.tsx` | PWA no Deploy do app; **nativo só no build 1.0.4** |
| 10/11/2026 | **Aceite do ciclo menstrual na aba Ciclo** (cartão com aceite/retirada) | `apps/mobile/App.tsx` (`MenstrualCycleScreen`); servidor: `menstrual-cycle/*` | PWA no Deploy do app; **nativo só no build 1.0.4** |
| 10/11/2026 | **Apple Saúde: séries do treino (FC, ritmo, potência, cadência, distância) ao longo do tempo** | `apps/mobile/modules/panzeri-apple-health/ios/PanzeriAppleHealthModule.swift` (`readWorkoutSeries`), `src/index.ts`, `src/appleHealthSync/*`; servidor: `apple-health/apple-health-series.ts` | **Só iPhone nativo: build 1.0.4**; Swift sem compilação local |
| 10/11/2026 | **TEMAS — adiados** (medida: ~880 cores fixas, 38 arquivos de estilo estático). Plano em PRONTUARIO (10/11/2026, lote 6) | `apps/mobile/theme/tokens.ts`, `home/homeTheme.ts`, `App.tsx` | fora do 1.0.4 |
| 10/11/2026 | **BUILDS 1.0.4 GERADOS** (Android `28f53233…`, versionCode 18; iPhone `5cedbde5…`, compilação 18): tudo da parte A acima + lotes 1–4 do pacote. Mover a parte A para a parte C quando Elton enviar às lojas. Itens fora: temas, COROS extras, Wahoo planos, Health Connect séries. | EAS | em C após o envio |
- **(14/11/2026, Elton) CORREÇÕES DA EVOLUÇÃO — PRONTAS, não validadas visualmente:** cards do carrossel compactos com "Ver explicação"; encaixe correto na web; "O seu caso" sob cada gráfico e "O que isso representa" recolhido; card duplicado de volume removido, botão "Comparar prescrito × realizado" no gráfico interativo com frase conforme a seleção. `apps/mobile/home/{EvolutionReadingCards,IndicatorMeaning,evolutionReading,EvolutionHub}`, `App.tsx`; servidor: 3 indicadores novos no catálogo. **API no Deploy; PWA no Deploy do app; nativos só no próximo build.**
- **(14/11/2026, Elton) PAINEL "SEU RESUMO" NA TELA INICIAL com período livre — PRONTO, não validado visualmente.** `apps/mobile/home/{SummaryPanel,summaryPanelLogic,HomeScreen}`, `App.tsx` (cartões antigos removidos); servidor `GET /me/evolution/panel`. **API no Deploy; PWA no Deploy do app; nativos só no próximo build.**
- **(14/11/2026, Elton) EVOLUÇÃO REDESENHADA — PRONTA, não validada visualmente:** card único por área com 5 botões (sem rolagem lateral) e 5 blocos sob cada gráfico (O que é / Como interpretar / Seus números / Como você está / Limitações); **semana em curso fora dos números gerais e nova área "Esta semana"** na tela inicial (junto do antigo acompanhamento). `apps/mobile/home/{AreaGuideCard,GuideAccordion,IndicatorMeaning,ThisWeekCard,EvolutionHub,evolutionReading}`, `App.tsx`; servidor `evolution-summary.ts`, `summary-panel.ts`. **API no Deploy primeiro; PWA no Deploy do app; nativos só no próximo build.**

## 15/11/2026 — Textos da Evolução do treinamento (ordem de Elton)

**Para o PRÓXIMO BUILD (nativo):** levar junto a estrutura nova do app, já aplicada no PWA: botão "Quais são os seus números?" primeiro e aberto, nota "A semana atual não entra na conta" abaixo dos números, parágrafos separados por linha em branco, cadência e "tempo dentro da faixa" com os 5 botões, e sem os gráficos "Diferença: realizado − prescrito" e "Ritmo médio por semana" na tela da aluna.

- Textos (servidor, valem com o Deploy da API, também no PWA): `apps/api/src/training-intelligence/evolution-guide-texts.ts` — área "Evolução do treinamento" e os indicadores volume realizado, volume prescrito (com "Como estipulamos a prescrição"), razão realizado ÷ prescrito, cadência, ritmo médio por treino e tempo dentro da faixa de ritmo prescrita. São os textos de Elton, a revisar por ele.
- "Como você está?" dos indicadores usa o molde dele (média, padrão de longo prazo, padrão de curto prazo, tendência de mudança, última sessão contra as duas tendências); o do volume prescrito usa o molde "Como prescrevemos seu volume". O da área conta quantos indicadores sugerem aumento, redução ou manutenção no curto prazo.
- Gráficos fora do painel da aluna: "Diferença: realizado − prescrito" (fica só a razão) e "Ritmo médio por semana" (continua para o painel do treinador e para a IA).
- Pendente: o texto de "Limitações" do tempo dentro da faixa traz a palavra "esteira" (escrita por Elton); confirmar se fica.
- Pendente: as outras áreas (carga, sono, bem-estar, aderência) seguem com os textos antigos até Elton mandar os novos.

## 15/11/2026 — Resposta à carga (ordem de Elton)

**Para o PRÓXIMO BUILD (nativo):** tudo abaixo já aparece no PWA após o Deploy; no nativo entra no próximo build.
- **Bug do RPE igual em qualquer modalidade:** o gráfico mudava, mas os números e os textos sob ele vinham sempre da leitura geral. Agora `GET /me/evolution/indicator?variableId=&modality=` devolve a leitura SÓ da modalidade e os cinco botões acompanham a escolha. Corrigido também o total das séries "combinadas" (carga semanal, aderência): sem modalidade usa só a série marcada `global`.
- Seletor de modalidade em destaque (`ModalityPicker`): título "Escolha a modalidade", cor por modalidade e faixa "Você está vendo: X". Corrida abre selecionada nos gráficos da área.
- Novos indicadores no card da área e com cinco botões: carga de cada treino, carga acumulada por semana, relação do volume (28 ÷ 42 dias) e **aumento semanal do volume realizado** (gráfico de barras verde/amarelo/vermelho: até +10% verde, +10% a +20% amarelo, acima de +20% vermelho — faixas em `evolution-summary.service.ts`, a revisar por Elton).
- Desacoplamento da FC saiu da tela da aluna (Elton vai reavaliar os critérios; componente e API continuam).
- Textos da área e dos indicadores de carga: `evolution-guide-texts.ts` (rascunho meu no estilo da Evolução do treinamento; "Como você está?" diz sem medo que piora se liga a pior desempenho e mais risco; limitações sem aviso de diagnóstico).
- Em todas as áreas: sumiu das Limitações o aviso "não é diagnóstico / não substitui avaliação de médico" (ordem de Elton).
- Pendente: Elton quer saber por que a relação de volume usa 28 ÷ 42 dias; está explicado no texto, e a alternativa seria 7 ÷ 28 (decisão dele, mexe também na leitura da IA).

## 15/11/2026 — Sono e Bem-estar e rotina (ordem de Elton)

**Para o PRÓXIMO BUILD (nativo):** já aparece no PWA após o Deploy; no nativo entra no próximo build.
- **Horário de dormir e de acordar:** dois gráficos de cada. Relato da aluna em escala de −3 a +3 (positivo = mais cedo, 0 = habitual, teto em "mais de 1 hora") e, para quem tem relógio, o desvio em minutos do padrão dela (mediana das últimas 14 noites da mesma fonte, mínimo 5). Cada um com 5 botões. Não se misturam: a aluna pode perceber que dorme diferente do que acha.
- **Sem seletor de modalidade** no sono e no bem-estar (só na carga).
- **Bem-estar e rotina** (nome novo): uma tela só, com prontidão pré-treino (inclui cansaço físico), check-in da semana e, do relógio, passos, calorias ativas e distância. **Resposta pós-treino** foi para a Resposta à carga. Passos e calorias saíram de "Minha recuperação".
- Textos novos em evolution-guide-texts.ts (rascunho meu, a revisar por Elton).
- Pendente: cruzar relato × relógio na mesma noite (frase "você relatou X, o relógio mostrou Y"); outros dados do relógio (SpO₂, temperatura da pele, composição corporal, nutrição) só quando o consentimento correspondente for pedido.

## 15/11/2026 — Leituras que faltavam e dor com zero
- Entram no próximo build nativo (no PWA após o Deploy): leitura dos 8 indicadores que diziam "sem registros suficientes" por engano e os cinco botões da área Dor (dor por treino 0 a 3; zero para treino sem dor ou sem feedback; relatos avulsos).

## 16/11/2026 — Divisão da musculação por dia (exige build nativo)
- A pergunta "preferência de distribuição por grupo muscular" (na tela da rotina e antes de gerar a semana) é código do app: **PWA recebe no Deploy do app web; Android/iPhone nativo só no próximo build.** Quem está em build antigo não é perguntado e fica com a IA livre (o servidor não bloqueia).
- Ideia não feita: mostrar a preferência da aluna no painel do treinador (aba Rotina).

## 17/11/2026 — GPS em todas as integrações (exceto Health Connect) + Panz Fit dentro do Panzeri Run (ordem de Elton; exige build)
- **Decisão:** o percurso de treino (GPS) passa a ser pedido em **todas as integrações, exceto Health Connect** (a recusa da Google foi sobre o escopo do Health Connect; as outras não passam por essa regra). Objetivos: entender onde a aluna corre, temperatura, altimetria e **mapas de percurso no estilo Strava**. Substitui o "GPS adiado" de 01/11. O GPS só vale **durante o treino**; nada fora dele.
- **Estado por integração (a conferir antes de construir):** Apple Saúde já tem o grupo "Percurso GPS" (código pronto); Zepp, COROS, Wahoo e Garmin têm ingestão com percurso/grupo próprio, mas falta conferir o que cada fabricante entrega (e há um comentário antigo no catálogo da Garmin dizendo "sem percurso", em conflito com o grupo de 09/11); **Polar** descarta localização de propósito (`polar-location-filter.ts`) e a leitura de GPX/TCX/FIT nunca foi construída; **Strava** não tem ingestão de percurso (regras próprias do Strava); **Health Connect/Samsung** fica sem rota. **Wear OS (Galaxy Watch)** grava o GPS direto no relógio durante o treino (fase 3 do Wear OS).
- **Panz Fit entra no Panzeri Run:** o app de execução de corrida com GPS que Elton criou (ver memória panz-fit-integration-vision) será incorporado, pensado sobretudo para **alunas sem relógio** marcarem os treinos. Isso é o Panzeri Run gravando o GPS do celular durante o treino (permissão de localização "enquanto usa o app", só com o treino em andamento).
- **A decidir/cuidar quando for construir (não decidido ainda):** (1) texto de privacidade e declarações da Play/Apple (localização precisa, serviço em primeiro plano) com a revisão do advogado ainda pendente; (2) consentimento novo por integração (mudar o texto obriga reconfirmar); (3) **IA:** pela premissa de 01/11 o percurso ENTRA na IA com consentimento; o que existe hoje (textos de consentimento da Apple Saúde, 2.x) diz que o percurso não vai à IA — mudar isso exige texto novo e reconfirmação das alunas já conectadas; no Wear OS e no Panz Fit o consentimento já nasce com a IA incluída; (4) temperatura por local/hora exige consulta a um serviço de clima: coordenadas saem do servidor, precisa de decisão de privacidade; (5) mapas no estilo Strava exigem um provedor de mapas (licença/custos); (6) o app novo pedirá permissão de localização ao instalar: nova revisão das lojas.

## 17/11/2026 — Atualizar o texto de consentimento da Apple Saúde: o percurso vai à IA (ordem de Elton; próximo build)
- **Por quê:** a premissa de 01/11 manda o percurso GPS para a IA com consentimento; o texto atual do Apple Saúde (consentimento 2.x, grupo "Percurso GPS") diz que o percurso **não** vai à IA e `ai-data-eligibility.service.ts` o mantém fora.
- **O que fazer no próximo build:** (1) texto novo dizendo que o percurso é usado pela IA; (2) nova versão do consentimento (muda o hash: quem já conectou precisa **reconfirmar**, e até lá o compartilhamento fica suspenso para o grupo); (3) liberar o percurso na elegibilidade da IA só para quem aceitou o texto novo; (4) mesma conferência nos textos de Zepp, COROS, Garmin e Wahoo/Polar quando o percurso delas for ligado; (5) conferir o texto da Política de Privacidade (revisão do advogado pendente). Não implementado.

## 17/11/2026 — Wear OS: gravar a corrida, enviar ao Panzeri Run, autorização e IA (ordem de Elton)
- **Feito (código, commits locais, nada em produção):** app do relógio grava a corrida (FC, distância, pace, GPS só durante o treino; tempo da atividade, do cronômetro e em movimento) e envia automaticamente (`POST /wear/activities`); servidor recebe como fonte `wear_os` (atividade + série com percurso, identidade física contra duplicata do Health Connect, vínculo com o treino prescrito); consentimento próprio (grupos: corridas, frequência cardíaca, percurso GPS; IA incluída no texto e desligável); cartão de autorização na tela Samsung / Galaxy Watch.
- **Para ligar em produção (Elton):** (1) **aprovar o texto** `wear-consent.ts` (rascunho do Claude; tem de passar pelo advogado; o parágrafo do serviço de meteorologia JÁ FOI RETIRADO (decisão de Elton, 17/11: os dados da aluna não vão a serviço de clima nem a terceiros além do fornecedor de IA)); (2) definir no servidor `WEAR_OS_EXTERNAL_AI_ENABLED=true` (segunda trava da IA); (3) Deploy da API (migração `WearDevice` + rotas) e do app web; (4) build do app do celular (cartões) e do app do relógio (Play: faixa de relógio na mesma ficha, declaração de serviço em primeiro plano `health|location` com vídeo, segurança de dados com localização precisa, política de privacidade atualizada).
- **Ainda não existe:** mapa do percurso estilo Strava (ver ETAPA FUTURA abaixo), altimetria nas telas (clima/temperatura por local foi DESCARTADO por ora, ver abaixo), o percurso do relógio alimentando a leitura da IA (hoje a elegibilidade deixa passar quando a aluna mantém a IA ligada, mas nenhum texto de prompt usa o percurso ainda), entrada no catálogo de integrações e no painel do treinador (origem "Relógio Wear OS" já aparece no rótulo da atividade).

## 17/11/2026 — ETAPAS FUTURAS registradas por Elton (Wear OS / percurso)
- **Mapa do percurso no estilo Strava (etapa futura, ordem de Elton):** desenhar o trajeto de cada corrida num mapa (tela da aluna e do painel do treinador), com altimetria e, depois, comparação entre treinos do mesmo local. Os pontos (latitude, longitude, altitude, ritmo e frequência por segundo) já são gravados em `ActivityTimeSeriesPoint` para o Wear OS, Apple Saúde (quando autorizado), Zepp, COROS e Garmin. Falta: provedor de mapas (licença e custo; nenhum dado da aluna pode ser enviado a terceiro além do que a autorização permite, então preferir mapa que só baixa imagem/ladrilho sem mandar o trajeto), tela, e o texto do consentimento já fala em "mapa do percurso".
- **Clima/temperatura por local e hora: DESCARTADO por ora (Elton, 17/11/2026):** não enviaremos dados da aluna a serviço de meteorologia. Se um dia voltar, exige nova decisão e novo texto de consentimento (nova versão).
- **Percurso lido pela IA:** a autorização já permite, mas nenhum prompt usa o percurso ainda; fazer junto com o mapa.
- **Wear OS publicado:** ver `apps/wearos/PUBLICACAO_PLAY.md` (checklist, declaração de serviço em primeiro plano, segurança de dados e trecho da política, todos rascunhos).

## 17/11/2026 — Wear OS liberado para TODAS as alunas (ordem de Elton), com aviso de funcionalidade nova
- Nada de "em teste" nem lista de alunas: o cartão do relógio aparece na tela Samsung / Galaxy Watch para todas (Android e PWA). Aviso fixo no alto: "Funcionalidade nova ... estamos trabalhando para melhorá-lo ... envie em Relatar problema", com botão que abre a tela Relatar problema.
- **Atenção ao lançar:** o cartão manda a aluna abrir o aplicativo do Panzeri Run no relógio. Para não confundir, **publicar o app do relógio na Play (ao menos em teste aberto) no mesmo dia em que o build do celular com os cartões sair**. Antes disso o cartão aparece mas não há o que instalar.

## 18/11/2026 — Envio ao Apple Watch logo que o treino é gerado (exige build do iPhone)
- Ordem de Elton (caso Volnei): a aluna só gera o treino com o Panzeri Run aberto, então o envio ao Apple Watch sai assim que a geração termina, e o resultado aparece na tela (antes falhas eram silenciosas). Só vale para quem já fez um envio manual com sucesso (permissão do iPhone dada).
- Código: `apps/mobile/src/appleWatchDelivery/sendAfterGeneration.ts` + `watchSendLock.ts` (um envio por vez), chamado nos dois caminhos de sucesso de `runGenerateCurrentWeek` em `App.tsx`; o envio da abertura (`useAppleWatchAutoSend`) usa a mesma trava.
- Sem build isto NÃO chega ao iPhone nativo. O e-mail a cada programa gerado e o aviso "confira se chegou ao relógio" já saem só com o Deploy da API.
- Validação em aparelho real pendente (não há iPhone aqui): gerar o treino com um Apple Watch pareado e conferir se os treinos aparecem no relógio sem abrir outra tela.

## 18/11/2026 — Escolha ritmo/velocidade na prescrição (exige build nativo; no PWA vale com o Deploy do web)
- `apps/mobile/src/paceView/*` + `App.tsx` (SessionPrescription). Pedido da aluna Thais via Elton. Validar na tela: botões aparecem, escolha persiste ao reabrir, intervalado e contínuo convertem.

## 19/11/2026 — Carimbo "Prova marcada por você" e alerta de descanso nos outros treinos do dia (exige build nativo; no PWA vale com o Deploy do web)
- `apps/mobile/src/raceDay/raceDay.ts` + `App.tsx` (lista de treinos da semana). Validar na tela: carimbo no cartão da prova; alerta nos outros treinos do mesmo dia; nenhum alerta em dia sem prova. Pendente: carimbo no painel do treinador.

## 19/11/2026 — Tela "Preferências de notificações" (exige build nativo; no PWA vale com o Deploy do web)
- `apps/mobile/src/notificationPreferences/NotificationPreferencesScreen.tsx` + menu em `App.tsx`. Servidor: orquestrador de avisos proativos (ver PRONTUARIO 19/11). Validar: temas ligam/desligam, faixa por tema, máximo por dia, horário, salvar e reabrir.

## 19/11/2026 (tarde) — itens que exigem build nativo
- Bandeirinha 🏁 no cartão da prova (aluna); botão "Baixar meus dados" em Privacidade (no aplicativo abre o compartilhamento; no PWA baixa arquivo); tela de preferências de notificações com teto 36 (0/6/12/24/36). Validar no aparelho: baixar dados e salvar/enviar o arquivo; bandeira aparece só em cartão de prova.
- **Ideia a avaliar (NÃO fazer sem ordem):** enxugar blocos `byModality` do contexto da IA (economia ~9% por geração; risco de perder detalhe; comparar 2–3 gerações reais).

## 19/11/2026 (noite) — BUILD 1.0.5: lista fechada
- Versão do `app.json`: **1.0.5**. Entra tudo da parte A dos itens de 11/11 em diante (relatar problema, cadastro curto, Evolução por regra/redesenho, tela inicial, ritmo estimado pelo GPS, Apple Saúde mais robusto, divisão da musculação, ritmo/velocidade, bandeirinha da prova, preferências de notificações, baixar meus dados, envio ao Apple Watch ao gerar, cartões do Wear OS).
- **Fora (ordem de Elton):** mapa estilo Strava, Panz Fit no Panzeri Run, economia de contexto da IA. **Fora (decisão técnica):** temas das alunas (precisam de ciclo próprio com conferência visual).
- Servidor/painel (sem build): Apple Saúde v2.3 (percurso à IA, reconfirmação), divisão da musculação no painel, avisos proativos (desligados), painel "Avisos enviados".

## 19/11/2026 (madrugada) — Ciclo no aplicativo (exige build nativo; no PWA vale com o Deploy do web)
- Tela Ciclo: sintomas em lista + relato livre no registro do dia; seção "Relatório do seu ciclo" (pedir relatório mensal, um por mês); rótulo do grupo do ciclo no cartão da Garmin. Arquivos: `apps/mobile/src/cycleReport/*`, `App.tsx` (DaySheet e MenstrualCycleScreen), `src/garmin/GarminIntegration.tsx`. Validar: salvar sintomas/relato e reabrir o dia; pedir relatório e ver o limite do mês; conectar Garmin e ver o grupo do ciclo.
- Ideia não feita: análise agregada e anônima do ciclo da comunidade (lembrete semanal no Telegram às segundas).

## 19/11/2026 (noite) — SEGURADO para depois do build 1.0.5 (ordem de Elton) e estudos feitos
- **Mapa do percurso e Panz Fit dentro do Panzeri Run: SEGURADOS** (não entram no 1.0.5). Estudo do Panz Fit (pasta do Elton em Desktop, PANZ FIT/panz-fit, Expo SDK 54, Mapbox, SQLite, GPS em segundo plano, treino estruturado `panzfit://workout`): três caminhos — (1) "Abrir no Panz Fit" + volta da atividade; (2) embutir (exige localização em segundo plano: declaração e vídeo no Play, revisão extra da Apple; risco de recusa); (3) Panz Fit envia a atividade ao Panzeri Run como o Wear OS faz. Recomendação: 1 + 3 primeiro, 2 em build isolado. Mapa: faltam o endpoint de percurso da aluna e a tela; plano = ladrilhos do Mapbox desenhados no aparelho (trajeto não sai do aparelho; exige ok de Elton para o Mapbox receber os pedidos de ladrilho e o token público EXPO_PUBLIC_MAPBOX_TOKEN).
- **Polar com percurso:** a licença da AccessLink (Polar API agreement) NÃO proíbe GPS; exige autorização explícita da aluna, aviso claro do que é guardado e usado, política de privacidade, crédito "Polar" ao mostrar dados e exclusão ao pedido. Tecnicamente existe GET /v3/exercises/{id}?route=true (e /gpx, /tcx), escopo accesslink.read_all. Hoje o filtro polar-location-filter.ts descarta coordenadas de propósito. Falta: grupo de percurso no consentimento da Polar (nova versão, reconfirma), buscar e guardar os pontos, mostrar crédito Polar. Pode ser testado por Elton (relógio Polar).
- **Envio de planos à Wahoo: BLOQUEADO por falta de especificação.** A Wahoo tem POST /v1/plans (arquivo JSON em base64, external_id, provider_updated_at) e escopo plans_write (que a tabela de escopos da documentação não lista: confirmar com a Wahoo). O formato do arquivo de plano está num PDF separado que não temos. O plano só aparece no ELEMNT/RIVAL se estiver ligado a um treino agendado de hoje a 6 dias à frente, e o foco é ciclismo (a modalidade bike saiu do Panzeri Run em 31/07). Precisa: PDF do formato, confirmação do escopo e decisão se vale para corrida.
- Health Connect (séries/voltas) e COROS (extras): mantidos como estão, por ordem de Elton.

- 19/11 (noite): crédito "Dados fornecidos pela Polar" no detalhe do treino (`apps/mobile/src/activityDetail.tsx`) — exige build nativo; PWA no Deploy do web.

## Cuidado fixo de todo build Android (20/11/2026): páginas de 16 KB
Antes de enviar um `.aab` à Play, rodar `python -I apps/mobile/check-16kb-alignment.py caminho.aab`. Resultado esperado: arm64-v8a e x86_64 com 0 bibliotecas abaixo de 16 KB (32 bits podem ficar em 4 KB). Repetir ao atualizar Expo, React Native, RevenueCat, Health Connect ou o plugin do Gradle do Wear OS. Detalhes no PRONTUARIO (20/11/2026).

## Iniciar treino no Panzeri Run (21/11/2026) — EXIGE BUILD NOVO (TestFlight primeiro)
Código pronto e commitado (sub-lotes 1.1 a 1.5); servidor já pode ir no Deploy (rotas `/me/run/*` e `canonical-choice`, migração `20261121120000_student_canonical_choice`). Aplicativo: versão 1.0.6 com expo-location/speech/haptics. Validar no iPhone antes de qualquer envio às lojas. Pendências em PRONTUARIO (21/11/2026, sub-lotes 1.4b e 1.5).

## 22/11/2026 — O QUE FICA PARA O PRÓXIMO BUILD (iPhone: build 24; Android: 1.0.6) — conferido contra o código
**Estado dos builds hoje:** iPhone, build **23** (1.0.6) = Iniciar treino + linha "FONTE" + correção do PWA; está em revisão externa do TestFlight (Juliana e Lucelane). **Não está na 23** nada do que vem abaixo. Android: produção é a 1.0.5; o Android 1.0.6 ainda NÃO foi gerado (Iniciar treino e tudo abaixo entram nele).

**Entra no build 24 / Android 1.0.6 (telas, `apps/mobile`):**
1. **Cancelar feedback** — botão "Cancelar feedback" ao lado de "Alterar feedback" (`App.tsx`: `cancelCompletion`/`runCancelCompletion`, prop `onCancelFeedback` do `CompletionForm`). Valida: cancelar um feedback salvo, ver o treino voltar a "sem registro", e que o texto antigo some da tela (fica guardado no servidor).
2. **Data realizada prevalece** — texto "Este treino foi prescrito para ser realizado em DD/MM." no cartão (`prescribedIsoDate`); pergunta de conflito ao vincular (`date_conflict` → reenvia com `confirmMove`); avisos novos nas telas "Vincular atividade" e "Desfazer vínculo". Valida: vincular uma atividade feita em outro dia e ver o treino mudar de dia; desfazer e ver voltar; conflito com outra corrida no mesmo dia.
3. **Arrastar para reagendar** — `SwipeMoveHandle` (arrastar o cartão para o lado mostra ▲ dia anterior / ▼ dia seguinte). **Não validado em aparelho nem no PWA**; conferir se não atrapalha a rolagem vertical.
- **Observação de compatibilidade:** com o servidor novo e o app ANTIGO (1.0.5 em produção), vincular continua funcionando; só no caso raro de conflito (outra corrida no mesmo dia) o app antigo mostra a mensagem e não oferece "mover mesmo assim". Não quebra nada.

**NÃO exige build (só Deploy):**
- **API:** regra de mover/devolver o treino, `DELETE /workout-completions/:id`, `confirmMove`, e-mail novo. **A migração `20261122120000_session_prescribed_date` roda no Deploy da API** (coluna nova; rollback `DROP COLUMN`). Fazer o Deploy da API ANTES de qualquer teste das telas novas.
- **E-mail do programa da semana** (HTML com cartões e barras): vale na próxima geração de programa após o Deploy da API. Conferir o e-mail real recebido.
- **PWA (panzeri-run-app):** o Deploy do web leva as telas 1 a 3 ao PWA e também corrige o deploy que estava falhando (mapa nativo separado). Quem usa o PWA precisa reinstalar/atualizar o ícone para ver.
- **Reparo dos dados do Elton (sexta 20/11 × sábado 21/11):** comando `executed-date-repair` (por padrão só mostra), rodar DEPOIS do Deploy da API, com o e-mail da conta, um passo por vez no chat.

**Segue no build (já estava na fila):** tudo da seção "Iniciar treino no Panzeri Run (21/11/2026)" e o aviso do Google de página de 16 KB (rodar o script antes de subir o `.aab`).

**Pendência de abril/2027 (aviso da Apple ITMS-90725):** a partir de abril/2027 só entram builds feitos com o SDK do iOS 27 (Xcode 27). Atualizar o Expo/imagem de build em março/2027, como tarefa própria com teste.

**Ideias NÃO feitas (não fazer sem ordem):** cartões de Evolução para compartilhar (sem a linha "FONTE" no início, decisão de 21/11); mapa 3D (Mapbox); chave do mapa do Android (hoje só o desenho do trajeto); e-mail com gráfico mais rico/interativo só dentro do aplicativo.

## Observações do teste de "Iniciar treino" (24/11/2026, Elton testou numa corrida real) — a implementar no build 24
Elton avisou que mandará mais temas em mensagens separadas; esta seção cresce. NADA implementado ainda.
1. Contagem regressiva OU progressiva: o aluno escolhe (hoje só mostra "FALTAM ...").
2. Mostrar em **km**, não em metros: "FALTAM 10,55 km" / "FALTAM 0,25 km" (hoje "FALTAM 10761 m").
3. **Tela bloqueada:** sinal sonoro e vibração não funcionam. (Investigar: limite do sistema no iPhone com a tela bloqueada x o que o aplicativo pode fazer em segundo plano.)
4. Com outros aplicativos abertos (inclusive câmera) funcionou; o aluno NÃO fechou o Panzeri Run, como recomendado.
5. Treino contínuo, mas treino com fases/partes deveria ser **mais descrito** na tela de gravação.
6. **Botões de áudio e de vibração dentro da gravação** (pode ser um "x"/liga-desliga), para o aluno mudar de ideia durante a corrida.
7. Ao passar dos 10,8 km planejados, mostrou "treino cumprido" e **continuou registrando** (comportamento certo — manter).
8. **Contagem regressiva de 3 s ao iniciar:** Elton tocou em "Iniciar treino", o aplicativo fez perguntas (permissões do sistema, ele não lembra quais) com o treino já rodando e ele levou ~7 s para responder e começar a correr. Fazer: pedir as permissões ANTES de gravar e só começar a gravar após uma contagem de 3 s. Investigar quais perguntas apareceram (localização? notificações? movimento?).

## Compartilhar treino (24/11/2026, teste do Elton) — observações e ideia dos cartões
**Defeitos do que já existe (corrigir no build 24):**
9. **"Com fundo" ficou carregando para sempre** ("Carregando o mapa...") e nunca terminou; "Sem fundo" funcionou. Investigar a geração do mapa (imagem do mapa não chegando/sem tempo limite) e colocar tempo limite com mensagem e alternativa.
10. **Tela do compartilhar sobe demais:** o cartão não ocupa a tela direito, fica colado em cima e o relógio/barra do iPhone cobre os botões "Com fundo / Sem fundo", atrapalhando o toque. Respeitar a área segura e centralizar.
11. **Cinzas da figurinha sem fundo** (texto "TEMPO/RITMO/ELEVAÇÃO" e afins) estão apagados demais: reforçar o contraste. O restante da figurinha sem fundo "ficou excelente" — manter.

**Ideia (NÃO feita, aguardando ordem): vários modelos de cartão para o aluno escolher** (o Strava lançou vários novos). Diretrizes do Elton:
- Usar as nossas métricas; diferencial: além de coletar, **comparamos com o prescrito** (prescrito × realizado). Alguns modelos com a comparação, outros sem.
- Disponível também para treinos **registrados por relógios** (integrações), não só gravados no Panzeri Run.
- **Musculação:** cartão com um **corpo (frente/costas) com os músculos trabalhados destacados** nos treinos assinalados, e dados do treino/exercícios.
- **Fortalecimento para corredores:** cartão com uma **silhueta fazendo afundo** (ou outro exercício) e os dados do treino.
- Sempre gerar algumas opções criativas, que deixem o aluno com vontade de compartilhar.
- Cuidado: criar modelos ORIGINAIS do Panzeri Run (não copiar a arte do Strava).
- **Reaproveitar a tela "Treino completo" nos cartões (Elton, 24/11):** o gráfico de ritmo com a faixa prescrita (laranja) e o texto do relatório ("permaneceu X% dentro da faixa, Y% mais lento, Z% mais rápido") ficaram muito bons e devem virar modelos de cartão. **Atenção: a versão sem fundo (transparente) precisa funcionar** — gráfico e texto legíveis sobre qualquer foto/vídeo (traços e textos claros com contorno/sombra, sem depender de fundo escuro).
- **Músculos dos cartões de musculação:** a origem pode ser a descrição de cada exercício do catálogo (já existe lá). Além disso, o **aluno poderia corrigir ou assinalar os músculos ele mesmo**, principalmente em **treino extra** que resolveu fazer — dá flexibilidade e autonomia/responsabilidade. (Conferir como a descrição do catálogo traz os músculos; sem implementar.)
- Observação do Elton: a tela "Treino completo" também ajuda o agente de IA a entender como a aluna **sem relógio** executa o treino.
- **Replay do trajeto (Elton, 24/11, viu num vídeo gravado da tela):** (a) enquanto o ponto segue o mapa, faltou um **contador que acompanha o replay**: km percorridos e **pace correspondente** naquele ponto; (b) quando houver relógio, mostrar também a **frequência cardíaca** (só se o dado existir, nunca inventar); (c) hoje ele precisou **gravar a tela** — o ideal é **baixar o replay como vídeo no celular** ou **compartilhar direto** para Instagram, TikTok etc. (Viabilidade do vídeo exportado a investigar: hoje o replay só existe na tela.)

## Treino do relógio × treino do Panzeri Run (24/11/2026, teste do Elton com Polar)
12. **Comportamento aprovado pelo Elton (manter):** treino gravado no Panzeri Run + mesmo treino gravado no relógio e sincronizado → aparece "Este treino também foi gravado pelo relógio" com os botões "Usar o do relógio no lugar" / "Manter o do Panzeri Run" (mais "Trocar treino vinculado", "Desfazer vínculo", "Excluir ou ignorar esta atividade"). Mostra "Polar — 58 min · 10,73 km · FC média 144 bpm · cadência · tem dados a mais".
13. **PRIORIDADE ALTA (palavras do Elton: "muito importante"): cartões de compartilhar e mapa/replay também para treinos vindos do relógio.** Hoje, ao abrir o replay do treino vindo do relógio (Polar), aparece "Este treino não tem percurso para mostrar — o percurso só existe quando o treino foi gravado com GPS e a gravação do percurso está autorizada". Investigar: (a) se cada integração (Polar, Garmin, COROS, Zepp, Samsung, Wahoo...) entrega o percurso/GPS e em que formato (FIT/GPX/API); (b) se o percurso está sendo guardado na importação; (c) permissão de gravar percurso. Depois, ligar tudo isso aos mesmos cartões e ao replay do Panzeri Run. Não prometer por integração antes de verificar.

## Nova funcionalidade pedida (24/11/2026): "Estruturar treino extra"
14. Na tela de Treinos, hoje existem "Registrar treino extra" (registro do que foi feito) e "Gravar um treino livre" (sem etapas: grava tempo, distância, ritmo e percurso). Elton quer uma terceira opção, **"Estruturar treino extra"**: a própria aluna **monta um treino extra para si, com fases, intervalos etc.** (aquecimento, blocos, descanso, desaquecimento...), e depois pode executá-lo com a gravação guiada (avisos por voz/vibração por etapa), igual aos treinos prescritos. Perguntas abertas para tratar antes de implementar: o treino estruturado vai para o relógio (regra: toda integração envia o treino ao relógio)? entra no histórico/Evolução como "extra" sem alterar o programa da IA? limites de segurança? Nada implementado.
   **DECISÕES do Elton (24/11/2026) para o item 14:**
   1. **Relógio:** SIM, enviar o treino montado ao relógio, desde que não gere complicação de autorização. Hipótese do Elton (a confirmar no código): como as marcas integradas já aceitam treinos enviados pelo Panzeri Run (feitos por aluno, treinador ou IA), não deve exigir autorização nova.
   2. **Programa/Evolução:** o treino extra entra como **"extra"** e **DEVE ser considerado tanto pelo agente de IA quanto pelas contas do sistema, inclusive medalhas e Evolução**. Não altera o programa que a IA monta, mas conta no histórico/carga.
   3. **Segurança:** SEM limite nem bloqueio. Apenas um aviso (texto aproximado do Elton): "Esse treino não foi gerado por nossos treinadores de IA. A execução dele será considerada dentro do seu histórico nas próximas prescrições. Bom treino!"

## Precisão do GPS: Panzeri Run × Polar (26/11/2026, mesma corrida gravada nos dois)
Dados: Polar 10,833 km em 54:28,9 (ritmo médio ~5:02/km); Panzeri Run 11,037 km em 54:30 (~4:56/km). Diferença +204 m (+1,9%). Em 24/11 foi 10,85 km (Panzeri) × 10,73 km (Polar): +1,1%. O Panzeri Run mediu MAIS nas duas corridas.
15. **Ritmo atual sem suavização (causa provável do "Acelere" com o relógio dizendo que estava no ritmo):** em `apps/mobile/src/run/track.ts` (`currentSpeedMps`), quando o GPS tem precisão ≤ 25 m usa direto a velocidade instantânea da ÚLTIMA amostra, sem média de janela; `engine.ts` usa esse valor para decidir "Reduza o ritmo"/"Acelere o ritmo" (`zoneAnnouncement`). Oscilação normal do GPS vira aviso falso. Proposta (aguardando ordem): média numa janela de ~10–15 s e só avisar se a faixa for desrespeitada por alguns segundos seguidos.
16. **Distância somada ponto a ponto (`normalizeTrack`/`shouldAcceptPoint`):** aceita pontos com precisão até 50 m e só descarta deslocamento < 2 m em < 8 s; ruído do GPS em zigue-zague tende a SUPERESTIMAR a distância. Não dá para afirmar qual aparelho está certo sem um percurso de medida conhecida. Proposta (aguardando ordem): teste de calibração em percurso medido (ex.: pista de 400 m) antes de mexer no filtro; depois ajustar (precisão mais exigente e/ou suavização). NÃO ajustar "para bater com o Polar".
   **DECISÃO do Elton (26/11/2026) para o item 15 — espera antes do aviso de ritmo ("Acelere"/"Reduza"):** só avisa depois de ficar fora da faixa, seguido, por: **5 s** em etapa de até 100 m; **10 s** de 100 m a 1 km; **15 s** acima de 1 km. Proposta minha (a confirmar): para etapa definida por TEMPO converter pelo ritmo da faixa (≤30 s → 5 s; 30 s a 5 min → 10 s; >5 min → 15 s). A média do "ritmo atual" na tela usa janela do mesmo tamanho da espera. Hoje: sem espera antes do 1º aviso e 30 s de intervalo entre avisos (`ENGINE.zoneCooldownMs`). Nada implementado.
   **Strava da Lucelane (26/11):** NÃO usar a API do Strava para essa conferência (Strava está como "não usado pela IA"; risco nos termos). Alternativa: a própria aluna exporta o arquivo original da corrida pelo site do Strava; comparar com os 874 pontos guardados do Panzeri Run (corrida de 25/11 07:12). Pendente: Elton ver se a aba "Atividades externas" dela já traz a corrida do Strava.
   **Correção (26/11, Elton):** a prescrição é POR DISTÂNCIA — a conversão por tempo proposta acima NÃO se aplica. Regra final do item 15: 5 s (até 100 m), 10 s (100 m a 1 km), 15 s (acima de 1 km). Etapa por tempo (o código do gravador ainda aceita, mas a prescrição não gera): padrão de 10 s.

## IDEIA (26/11/2026, NAO feita — aguardando ordem): "Conhecimento para evoluir" / "Conhecimento em movimento" na tela inicial
- Carrossel de cartões de conteúdo do Elton (categoria, título, subtítulo, imagem, link) na tela inicial, ABAIXO do treino do dia e da semana; botão "Ver todos" e nova aba "Conteúdos" (hoje a barra tem Início, Treinos, Perfil, Conta; ficaria com 5). Mockup recebido do Elton mostra: saudação, "Você está em dia: 6 de 9 treinos feitos", treino de hoje, "Sua semana" com 21,6/34,6 km, e os cartões.
- Regras simples, SEM IA: priorizar conteúdos ainda não vistos, alternar recentes e antigos, recomendar por objetivo e fase.
- Minha recomendação de escopo v1: carrossel com deslizar manual e avanço automático lento (5–6 s, nunca 3 s), pausa ao tocar, respeitar "reduzir movimento"; cadastro dos cartões no painel (título, categoria, imagem, link) para publicar sem build; contagem AGREGADA de cliques. Personalização por interesse só depois (cliques por aluna = dado pessoal; temas de saúde podem ser dado sensível; precisa constar na política de privacidade; revisão jurídica pendente).
- Imagens do mockup vêm de banco externo (images.openai.com): NÃO usar; só imagens do Elton ou com licença.
- Títulos com tom de recomendação de saúde ("o que a ciência recomenda", quanto carboidrato consumir) pedem revisão de redação/jurídico.
- Pergunta aberta ao Elton: onde ficam os conteúdos (Instagram, YouTube, blog)? Quem publica e atualiza?
- Mockup visual do carrossel (26/11, imagem do Elton): cada cartão traz ícones de plataforma (Instagram, YouTube, site) e um ícone de SALVAR (marcador). Implica: um conteúdo pode ter até 3 links (um por plataforma) e a aluna pode salvar. Decidir com o Elton se "salvar" entra na v1. Fotos do mockup são geradas por IA: não usar; imagens reais do Elton. Cuidado: ícones pequenos precisam de área de toque mínima (~44 px); a linha "Sua semana" não mostra a letra do dia nos dias feitos.

## VISÃO ESTRATÉGICA (26/11/2026, documento do Elton; NADA implementado, sem projeto técnico definitivo)
Ecossistema em 4 pilares: (1) **Panzeri Knowledge** (biblioteca de conteúdos do Elton: título, descrição, categoria, capa, texto/transcrição e links Instagram/YouTube/Substack/Blogspot; esteira "Conhecimento para evoluir" na tela inicial); (2) **Registro esportivo gratuito** (GPS, treinos intervalados, histórico, indicadores básicos, conteúdos; porta de entrada para o plano pago); (3) **Panzeri MCP** (conhecimento e ferramentas gratuitas — calculadoras, simuladores — para o ChatGPT; canal de aquisição, a validar); (4) **Premium** (plano individualizado, readequação, análises, acompanhamento).
Pontos de atenção levantados por mim (26/11):
- **Plano gratuito mexe em dado compartilhado:** hoje o acesso depende de SubscriptionStatus. Um estado "gratuito" tocaria cobrança, crons de sincronização, avisos, painel do treinador, funil e geração de treino. Regra do projeto: listar todos os consumidores e escritores ANTES de alterar. Definir o que o usuário gratuito é (não é aluno nem prospecto) e mantê-lo fora das métricas de alunos.
- **Dados de localização/rota de usuários gratuitos:** política de privacidade e termos precisam cobrir; revisão jurídica pendente.
- **Lojas (Apple/Google):** oferta gratuita + upgrade pago segue as regras de assinatura; verificar antes de desenhar.
- **MCP/ChatGPT:** exigências de publicação e alcance orgânico não garantidos (o próprio documento admite). Só depois de validar; não construir antes.
- **Calculadoras/"prontidão para distâncias":** conteúdo de saúde, exigem texto de ressalva e revisão.
- **Sequência sugerida:** (a) biblioteca + esteira na tela inicial (custo baixo, público próprio); (b) registro gratuito (maior, exige desenho do acesso); (c) MCP por último. Definir uma meta de sucesso antes de investir em cada etapa.
- **Atualização da visão (26/11, em discussão, NÃO decidido):** o registro gratuito de corridas perdeu força (concorre com Strava/Nike, custo de suporte e dados, conversão desconhecida). Alternativa em avaliação: conteúdos, calculadoras e simuladores gratuitos; registro de corridas e planejamento só para assinantes; possível período experimental. Minha leitura: colocar as ferramentas gratuitas NA WEB (site/landing, indexáveis e usáveis por ChatGPT/MCP) evita criar o estado "gratuito" no aplicativo e a complexidade de acesso/lojas, e serve de isca para a assinatura. Período experimental mexe nas regras de cobrança (primeira cobrança após o teste, cancelamento antes do fim) e gera custo real de IA para quem não converte: decidir limites antes. Medir antes de investir: cliques nos conteúdos, visitas ao site, instalações e assinaturas.

## Evolução — melhoria de textos e dados (26/11/2026, ordem de Elton) — só API/servidor, sem build
- FEITO: botões "OTHER"/"RUNNING" (modalidade bruta do provedor) viram modalidade canônica (`modalityForDisplay`); concordância do texto "igual à de longo prazo"; comando de auditoria só leitura `data-audit` (ver PRONTUARIO).
- A FAZER (aguardando aval do formato): "Como você está?" com (1) frase de SITUAÇÃO (bom / precisa melhorar), (2) linha de COMO ISSO INTERFERE (treino, recuperação), (3) listas longas agrupadas (ex.: sono: horários, sono medido pelo relógio, HRV), (4) números em uma frase só; textos continuam rascunho a revisar por Elton e pelo jurídico (tema saúde).
- A CONFERIR com o resultado da auditoria: cadência sem registros (hipótese: `cadenceAvg` só é calculado ao normalizar a série, e parte das séries só é reconstruída ao abrir o detalhe), FC de repouso do relógio sem registros.
- **(26/11/2026, Elton) ÍCONE NO CARTÃO DE COMPARTILHAR:** usar o ícone oficial do Panzeri Run (quadrado arredondado azul-escuro, três barras verde-limão cortadas na diagonal e círculo azul no canto) nos cartões de compartilhar treino. Imagem guardada em `apps/mobile/assets/brand/icone-panzeri-run-para-cartao.webp` (enviada por Elton "apenas para registrar"; NÃO aplicada ainda). Na versão SEM FUNDO (figurinha), conferir como o ícone fica sobre fotos/vídeos (fundo transparente).

## ORDEM PERMANENTE (26/11/2026, Elton, repetida): SEM TRAVAS DE DADO, SÓ O HEALTH CONNECT TEM LIMITE
- As limitações (percurso GPS e afins) existem SÓ por causa do Health Connect e da exigência do Google Play no envio do build. Marcas que não passam por ele ficam livres: Polar, Garmin, COROS, Zepp, **Wahoo**, Apple Saúde, Wear OS. Memória: `feedback_no_locks_except_health_connect`. O consentimento explícito da aluna (grupo opcional, versão/hash, retirada que apaga) continua obrigatório (LGPD).
- **Polar:** Elton criou `POLAR_ROUTE_ENABLED=true` no EasyPanel (26/11). A variável é lida ao iniciar o servidor: precisa de Deploy/reinício. Depois: consentimento 1.4 com o grupo "Percurso GPS dos treinos"; quem já autorizou outros grupos reconfirma uma vez; só corridas DEPOIS da autorização trazem o percurso.
- **Wahoo — A FAZER:** `apps/api/src/wahoo/wahoo-fit.ts` (`readWahooFit`) descarta latitude/longitude ("GPS adiado... só a Garmin tem") e `seriesRows` nem tem os campos. Liberar exige um grupo de consentimento "Percurso GPS" (o Wahoo hoje só tem o consentimento da conexão/escopos, sem grupos como COROS/Zepp/Polar): servidor (`ProviderConsentService`, texto/versão, apagar ao retirar), cartão no aplicativo (build) e Política. Nada alterado ainda.
- **Garmin, COROS, Zepp:** grupo de percurso já implementado (a aluna precisa autorizar e treinar depois). **Apple Saúde:** leitura do percurso no módulo nativo (build). **Health Connect:** fora por decisão do Google Play.

- (28/11/2026) Cartão de compartilhamento/replay: safe area no topo, liberação do botão Compartilhar (mapa não "terminava" de carregar no iPhone) e relógio do replay (tempo, distância, ritmo e FC ao vivo). Mobile = precisa de build; API (hr/d por ponto) = Deploy.

## 01/12/2026 — Semana sempre com os 7 dias e com "Adicionar treino" (pedido de Elton; EXIGE BUILD — tela de Treinos; parte da API no Deploy)
**IMPLEMENTADO em 01/12/2026 (código pronto, NÃO validado em aparelho).** Elton treinou ANTES de gerar a semana (30/11) e a tela "Treino da semana" só mostrava "Sua semana está liberada / Gerar treino da semana": sem calendário, sem como registrar o treino. Pedido: **sempre aparecem todos os dias (Seg a Dom) e a opção de adicionar treino em cada um**, mesmo que (a) a semana ainda não tenha sido gerada ou (b) o dia não esteja na rotina da aluna (ex.: Elton não treina domingo e domingo não aparece).
- **Causa no código (conferida):** (1) `App.tsx` — o botão "Registrar treino extra" (e o "Gravar um treino livre") só aparece quando existe `plan` ativo e liberado; sem programa da semana a tela mostra só o cartão "Gerar treino da semana". Os dias vêm das sessões do programa, então dia sem treino na rotina não existe na tela. (2) API — `TrainingPlansService.createManualSession` (rota do painel) exige programa ativo ("gere a semana antes de adicionar um treino avulso") e recusa dia que já passou; a rota usada pelo "Registrar treino extra" da aluna precisa ser conferida (se também exige programa ativo, tem de ser aliviada).
- **O que fazer:** (a) a tela de Treinos monta a grade Seg–Dom da semana mostrada a partir das datas da semana, não só das sessões; (b) cada dia traz "+ Adicionar treino" (registrar treino extra naquele dia / gravar treino livre); (c) com a semana não gerada, mostrar a grade E o cartão "Gerar treino da semana"; (d) o treino registrado antes da geração precisa aparecer no dia dele e depois NÃO duplicar quando a semana for gerada (conferir a vinculação/duplicidade com o programa gerado depois); (e) registrar extra sem programa ativo deve funcionar no servidor, sem criar programa nem mexer na geração. Contagem como "extra" segue a regra existente (conta na Evolução/IA).
- **Cuidados:** não inventar treino prescrito para dia de descanso (só registro/adicionar da própria aluna); dia de descanso da rotina continua sendo descanso para a IA; testar semana passada (só registrar o que foi feito), semana atual e próxima.
- **Feito (01/12/2026):** (API) a resposta de "semana não gerada" (`GET /training-plans/week...`) agora traz `sessions`, `alternativeActivities` e `pendingActivities` com o que a aluna já registrou naquela semana (treino extra e atividade do relógio), via `extrasOfWeekWithoutProgram` (só leitura; falha = listas vazias); `addStudentExtraSession` passa a usar o programa mais recente quando não há programa ATIVO (sem nenhum programa na vida: mensagem clara). (Mobile `App.tsx`) a tela monta SEMPRE os 7 dias da semana mostrada (`renderDayGroup`): dia sem treino mostra "Dia livre"; cada dia de HOJE ou PASSADO tem "＋ Adicionar treino" (abre o registro de treino extra com aquela data); a semana sem programa gerado mostra a grade + os extras já registrados abaixo do cartão "Gerar treino da semana". **Dia futuro não tem o botão** (a API só aceita extra de hoje ou dia passado). O bloco de domingo depois do meio-dia (mostra a semana SEGUINTE) não leva a grade. Testes: `week-without-program-extras.spec.ts` (4). **Validar no iPhone:** (1) semana atual sem programa gerado: aparecem Seg–Dom e o botão; (2) registrar extra num dia passado e ver aparecer no dia; (3) depois de gerar a semana, o treino registrado antes continua no dia certo e não duplica (conferir!); (4) dia futuro sem botão. **Deploy da API ANTES; PWA no Deploy do app; nativos no build.**

## 01/12/2026 — Iniciar treino e cartão: observações dos testes IMPLEMENTADAS (exige build nativo; NÃO validadas em aparelho)
Itens da lista de 24/11 e 26/11 (numeração da fila): **2** mostra em **km** ("FALTAM 10,55 km"); **1** a aluna escolhe "o que falta" (regressiva) ou "o que já fez" (progressiva), na tela de início e dentro da gravação (toque no cartão da etapa); **6** botões de voz e vibração dentro da gravação; **5** lista "Etapas do treino" na gravação (✓ feita, ▶ atual, ○ próximas, com distância e faixa de ritmo); **8** a permissão de localização é pedida ANTES e há contagem de 3 s (cancelável) antes de gravar; **15** aviso de ritmo só quando a MÉDIA dos últimos X s (X = 5 s etapa até 100 m, 10 s até 1 km, 15 s acima; sem etapa/por tempo 10 s) está fora da faixa e a janela está 75% coberta; 30 s entre avisos; o "ritmo atual" da tela usa a mesma média (não usa mais a velocidade instantânea do GPS); **11** cartão: cinzas mais claros e, na figurinha sem fundo, texto claro com contorno de sombra; **ícone oficial** do Panzeri Run no cartão e no replay (`icone-panzeri-run-para-cartao.webp`).
- **Item 3 (tela bloqueada):** a voz agora usa `useApplicationAudioSession: false` (sessão de áudio própria do sistema; o `app.json` já tem "audio" em UIBackgroundModes) e há `Vibration.vibrate` além do Haptics. **O motor de toque do iPhone (Haptics) não funciona com a tela bloqueada; a vibração simples pode ou não funcionar** — depende do aparelho: VALIDAR no iPhone com a tela bloqueada e dizer o que aconteceu.
- Arquivos: `src/run/{engine,track,tracking,RunScreen,ShareActivityScreen}.tsx/ts`; testes `run-engine.spec.ts` (+5 sobre a espera/média).

## 01/12/2026 — "Estruturar treino extra" e "Divisão da musculação" na Rotina: IMPLEMENTADOS (exigem build; NÃO validados em aparelho)
- **Estruturar treino extra (item 14):** botão "Estruturar treino extra" na tela de Treinos (só no aplicativo; precisa de GPS). A aluna monta blocos CONTÍNUOS (nome livre: Aquecimento/Principal/Desaquecimento, km, faixa de ritmo opcional) e INTERVALADOS (repetições, trecho forte e recuperação em metros, faixa de ritmo opcional); o aviso de Elton ("não foi gerado pelos nossos treinadores de IA... será considerado no seu histórico... Bom treino!") aparece na montagem e na tela de início; depois executa pelo Iniciar treino guiado (voz/vibração/etapas/ritmo). Não está ligado a nenhum treino prescrito (`prescribedSessionId = null`, `custom: true`); SEM limite nem bloqueio. Arquivos: `src/run/{extraWorkout.ts (puro), ExtraWorkoutBuilder.tsx, prescription.ts (nome do bloco da aluna), RunScreen.tsx}`, `App.tsx`; testes `extra-workout.spec.ts` (4). **Pendente:** envio do treino montado ao RELÓGIO (decisão de Elton: sim, se não pedir autorização nova — não feito); conferir que o treino entra como "extra" na Evolução/medalhas/IA como os demais treinos livres gravados (mesma rota `/me/run`, sem vínculo com programa).
- **Divisão da musculação (a aluna ver e alterar):** cartão "Divisão da musculação por dia" na tela de Rotina (menu): mostra o que ela marcou (ou "ainda não respondeu: o Panzeri Run divide livremente"), com "Conferir ou alterar a divisão" (mesmo formulário do aviso antes de gerar; `PUT /me/strength-split` com a revisão da rotina). Aviso honesto: vale para os PRÓXIMOS treinos gerados (ou ao refazer um dia), não muda o programa já gerado. Arquivos: `App.tsx` (`StrengthSplitCard`).
- **Validar no iPhone:** (1) montar um treino com aquecimento + 4x400 m + desaquecimento e executar; (2) conferir que o resumo mostra "Prescrito × realizado" e que o treino aparece como extra no dia; (3) abrir Rotina e ver/alterar a divisão.

## 01/12/2026 — Treino estruturado da aluna vai ao RELÓGIO + versão com a plataforma (exige build; API no Deploy)
- **Estruturar treino extra → relógio (item 14, decisão 1 de Elton):** na montagem há agora "Salvar na semana e enviar ao relógio" com a escolha do dia (hoje até +6 dias) — `POST /training-plans/structured-extra` (API: `createStructuredExtraSession`, `structured-extra.ts`). Cria a sessão de corrida como treino EXTRA da aluna (`origin=student_extra`, estrutura `type:'run'` com `source:'student'`, distância somada), no programa ATIVO (sem programa ativo: "gere o treino da semana antes"; ela ainda pode iniciar sem enviar). Os publicadores COROS, Garmin e Zepp e a lista do Wear OS passaram a aceitar SÓ essa marca (o extra comum e a atividade do relógio continuam fora); o Apple Watch já aceitava (só barra `device_extra`/`type extra`). Dispara a sincronização (`requestZeppWorkoutSync 'session_edited'`); quem não tem integração que recebe treino só vê o treino na semana. Mantém "Iniciar agora, sem enviar ao relógio". Sem limite de volume/intensidade; aviso de que não foi gerado pela IA. Testes: `structured-extra.spec.ts` (8), `zepp-workout.spec.ts` (+1). **Validar:** com COROS/Garmin/Zepp/Apple Watch/Wear OS reais — não há nenhuma conta de teste dessas marcas com o Elton (ele usa Polar, que não recebe treino): validar com uma aluna que use COROS ou Garmin. **Não validado ao vivo.** A execução guiada pelo cartão da semana usa o `session.id` (vincula pela conciliação normal).
- **Versão no menu:** o fim do menu agora mostra "Panzeri Run · versão X ios | android | pwa" (para o treinador confirmar com a aluna o que ela realmente usa). O `app.json` está em **1.0.6**; subir para 1.0.7 (ou a versão do build) é decisão do momento do build.

## 01/12/2026 — BUILD ÚNICO iPhone + Android: LISTA FECHADA (ordem de Elton: TUDO junto, NADA para trás, iPhone e Android iguais)
**Regra:** um só `app.json` (mesma versão nos dois; `buildNumber`/`versionCode` sobem sozinhos pelo EAS), o mesmo código JavaScript nos dois e o PWA com o Deploy do web. Nenhum item sai da lista sem ordem dele. Antes de gerar: conferir esta lista, rodar `tsc` e as suítes, e rodar o script de 16 KB no `.aab`.
**A) PRONTO no código, entra no build (ver as seções de 01/12/2026 acima):** cancelar feedback; data realizada prevalece; arrastar para reagendar; dor Não/Sim + nota 1–10 (app, Evolução, relatório do ciclo); semana com 7 dias + Adicionar treino; Iniciar treino (km, regressiva/progressiva, voz e vibração, lista de etapas, permissão + 3 s, ritmo por média, voz com tela bloqueada); cartão/replay (área segura, botão libera, relógio ao vivo, contraste, ícone oficial); Estruturar treino extra (+ enviar ao relógio); divisão da musculação na Rotina; versão com plataforma no menu; Iniciar treino/16 KB do build 24.
**B) A FAZER antes do build (pedido de Elton "TUDO"):** (1) vários modelos de cartão originais (prescrito × realizado; "Treino completo" com gráfico de ritmo e faixa; musculação com corpo e músculos; fortalecimento com silhueta de afundo; todos com versão sem fundo legível); (2) replay em vista 3D (Etapa 1: câmera inclinada seguindo o corredor + ícone) — iPhone com Apple Maps, Android com Google Maps; (3) baixar/compartilhar o replay como VÍDEO; (4) Evolução "Como você está?" no formato de 4 partes; (5) leitura do percurso no Apple Saúde (módulo nativo); (6) calibração do GPS (teste em pista medida) e ajuste do filtro; (7) carrossel "Conhecimento para evoluir" (v1 sem IA).
**C) PARIDADE iPhone × Android (o que difere por natureza ou por falta de insumo):** (a) MAPA do cartão/replay: iPhone usa Apple Maps; **Android só desenha o trajeto sem mapa até existir uma chave do Google Maps (Maps SDK for Android)** — a chave e a conta no Google Cloud são do Elton; sem ela o 3D no Android não existe; (b) vibração com a tela bloqueada: o iPhone limita; (c) Apple Saúde/Apple Watch × Health Connect/Wear OS: cada sistema tem o seu, por natureza; (d) Android grava com serviço em primeiro plano (sem permissão "sempre": `isAndroidBackgroundLocationEnabled=false`, decisão antiga) — validar com a tela bloqueada num Android real; (e) cobrança: App Store × Google Play.
**D) DEPENDEM DE FORA (não é código):** chave do Google Maps; arquivos dos logotipos oficiais (se quiser logos nos selos do painel); aluna com COROS/Garmin/Zepp para validar o envio ao relógio; pista medida para o GPS; revisão do advogado (percurso GPS, ECA Digital/18+, ciclo agregado, textos da dor); versão do build (1.0.7?).

## 01/12/2026 — Itens do bloco B feitos até agora (ordem de Elton: "faça o que dá pra fazer"; a chave do Google Maps fica por último)
- **B4 "Como você está?" da ÁREA em 4 partes — FEITO (só API/Deploy, sem build):** (1) "Situação: ..." em uma frase; (2) "Como isso interfere no seu treino e na sua recuperação: ..." (texto por área, RASCUNHO a revisar por Elton e jurídico); (3) indicadores em listas — no Sono agrupados por tema (horários e percepção / medido pelo relógio / recuperação: HRV e FC de repouso), nas demais por tom (atenção, intermediário, bom, apenas acompanhados); (4) "Seus números em resumo ..." numa frase só (média e média recente). Vale para as áreas Sono, Bem-estar e Aderência; Treino e Carga mantêm os textos próprios de Elton. Arquivo: `evolution-summary.ts`; teste novo em `evolution-summary.spec.ts`.
- **B1 Modelos de cartão — PARCIAL (exige build):** o Compartilhar ganhou o seletor MAPA / RITMO POR KM / PRESCRITO × REALIZADO, cada um com COM FUNDO e SEM FUNDO (texto claro com contorno de sombra). "Ritmo por km": uma barra por km (maior = mais rápido), com a faixa prescrita quando existe (km fora da faixa em âmbar); parciais calculadas do percurso (`splitsFromRoute`, qualquer origem). "Prescrito × realizado": distância, tempo e ritmo pedidos x feitos + 1ª frase do relatório, só quando o treino está ligado a um prescrito. **FALTAM:** o cartão da MUSCULAÇÃO (corpo frente/costas com os músculos destacados, vindos do catálogo ou marcados pela aluna) e o do FORTALECIMENTO (silhueta de afundo): dependem de arte original do corpo — precisam de desenho/aprovação visual. Não vi nenhum cartão na tela (precisa de aparelho).
- **Restam do bloco B (ordem de Elton):** B2 replay 3D, B3 baixar/compartilhar o replay como vídeo, B5 percurso no Apple Saúde (módulo nativo), B6 calibração do GPS (pista medida), B7 carrossel "Conhecimento para evoluir"; **por último:** chave do Google Maps.

## 01/12/2026 — Bloco B, continuação: B2 feito (iPhone); B3, B5 e B6 apurados
- **B2 Replay em 3D (Etapa 1) — FEITO para o iPhone (exige build; não visto em aparelho):** no replay, seletor DE CIMA / VISTA 3D (só no iPhone). A câmera do Apple Maps inclina (60°), fica a ~450 m e SEGUE o corredor, virando para a direção dos próximos 15 s do treino (média circular; não gira bruscamente em curva ou ruído; parado = mantém a última direção); o ícone de corredor (círculo verde-água com figura andando) substitui a bolinha; ao fim volta ao percurso inteiro. Atualiza a câmera a cada ~0,4 s. Arquivos: `route.ts` (`bearingDeg`, `replayCamera`), `NativeMap.native.tsx`, `RouteMap.tsx`, `ShareActivityScreen.tsx`; testes em `run-route.spec.ts` (+4). **Android: sem mapa nem 3D até a chave do Google Maps** (o código de câmera já usa `zoom`, que é o parâmetro do Google Maps).
- **B3 Replay como VÍDEO — NÃO feito, por decisão técnica:** gerar o vídeo dentro do aplicativo exige uma biblioteca nativa nova (gravação de tela do próprio app ou codificador de vídeo). Cada biblioteca nativa nova pode quebrar o build e, no Android, as páginas de 16 KB que o Google exige. Não vou incluir sem testar num build de TestFlight. Hoje a aluna grava a tela do celular (o replay já mostra as instruções). Próximo passo sugerido: testar uma biblioteca de gravação de tela (ReplayKit no iPhone, MediaProjection no Android) num build de teste antes de decidir.
- **B5 Percurso do Apple Saúde — JÁ EXISTE:** o módulo nativo já tem `readWorkoutRoute` (lê `HKWorkoutRoute`) e o cartão de sincronização do Apple Saúde já o usa e envia ao servidor (consentimento Apple v2.3 com o percurso). Não há nada a construir: falta só validar num iPhone com Apple Watch/relógio que grave rota.
- **B6 Calibração do GPS — precisa de TESTE DE CAMPO:** sem um percurso de medida conhecida não dá para dizer qual aparelho está certo (Panzeri Run mediu 1 a 2% a mais que a Polar). Protocolo sugerido: numa pista de 400 m, correr 5 voltas (2 km) gravando ao mesmo tempo no Panzeri Run e no relógio; comparar com 2.000 m; repetir em rua com trecho de medida conhecida. NÃO ajustar o filtro "para bater com o relógio".

## 01/12/2026 — B7 Carrossel "Conhecimento para evoluir" (v1) FEITO (exige MIGRAÇÃO no Deploy da API + build; painel no Deploy do admin)
- **O que é:** carrossel logo abaixo do treino do dia e da semana na tela inicial da aluna; some se não houver conteúdo. **Sem IA e sem dado por aluna:** a ordem é a manual do treinador (menor primeiro; empate = mais recente); só ativos, no máximo 12; o clique soma um CONTADOR AGREGADO (Instagram, YouTube, site) e não guarda nada da aluna. Desliza à mão; avança sozinho a cada 6 s (nunca 3 s), pausa 15 s ao tocar, não avança com "reduzir movimento" ligado; botões de 44 px.
- **Painel:** nova tela **Conteúdos** (menu Alunas): cadastrar, editar, ordenar, ativar/desativar e apagar; mostra os cliques. Regras: precisa de categoria, título e pelo menos um link; Instagram só de instagram.com, YouTube só de youtube.com/youtu.be, site e imagem só http(s) (nada de `javascript:`/`data:`); no máximo 30 ativos. **Imagem = endereço de uma imagem do próprio Elton** (nunca banco externo).
- **Banco:** tabela NOVA `KnowledgeCard` (migração `20261201120000_knowledge_cards`, aditiva; rollback `DROP TABLE "KnowledgeCard"`). **Roda no Deploy da API: fazer o Deploy da API ANTES de cadastrar.**
- **Arquivos:** API `src/knowledge/*`, `app.module.ts`; admin `knowledge-cards.tsx`, `page.tsx`; mobile `home/KnowledgeCarousel.tsx`, `home/HomeScreen.tsx`. Testes: `knowledge-cards.spec.ts` (9).
- **Fora da v1 (decisão de Elton pendente):** botão "Ver todos" e nova aba "Conteúdos" (a barra ficaria com 5), ícone de SALVAR, recomendação por interesse (cliques por aluna = dado pessoal; temas de saúde podem ser dado sensível; exige política de privacidade e revisão jurídica). Perguntas abertas: onde ficam os conteúdos (Instagram, YouTube, blog) e quem publica e atualiza.
- **Cuidado jurídico:** títulos com tom de recomendação de saúde ("o que a ciência recomenda", quanto comer) pedem revisão de redação antes de publicar (o painel avisa).

## Melhores marcas na tela inicial (01/12/2026)
- Cartão "Suas melhores marcas" na tela inicial (5 km, 10 km, meia, maratona; "Ver todas" abre Evolução > Melhores marcas), só com marcas feitas DEPOIS de começar no Panzeri Run (início = primeiro programa; senão, criação da conta). Exige Deploy da API (campo sinceStart) e build nativo/PWA.
- Correção: Polar esteira/trilha agora entram como corrida (só dali pra frente; atividades Polar antigas já gravadas como "outra" não foram reprocessadas).
- Decisão pendente de Elton: atividades vindas do Strava entram nas marcas?
- 01/12/2026 decisão de Elton: atividades do Strava ENTRAM nas melhores marcas (nada a mudar; o cálculo não exclui origem).
- Reparo Polar: `node dist/maintenance/polar-run-sport-repair.js` (só mostra) e `--apply` (troca "outra" -> "corrida" pelo payload bruto das atividades Polar antigas de esteira/trilha). Rodar no console da API após o Deploy.

## 01/12/2026 — Acréscimos à LISTA FECHADA do build (ordem de Elton: o dimensionamento da tela de compartilhar TEM que ir)
- **Tela de compartilhar (item 10 de 24/11):** área segura no topo e embaixo (`useSafeAreaInsets` em `ShareActivityScreen.tsx`: página, replay e botões fora da barra do iPhone), botão Compartilhar liberado, relógio do replay. Exige build (não é Deploy).
- **Cartão "Suas melhores marcas" na tela inicial** (`home/BestMarksHome.tsx`, ligado em `HomeScreen`/`App.tsx`): exige build nativo + PWA, e Deploy da API (`sinceStart`).
- **Polar esteira/trilha como corrida:** Deploy da API; o reparo das atividades antigas é AUTOMÁTICO: migração `20261201150000_polar_treadmill_trail_run_repair` roda sozinha no Deploy (o contêiner aplica `db:migrate:deploy` ao subir); Elton não roda nada (decisão de 01/12). O comando manual `polar-run-sport-repair` fica só como alternativa.

## 01/12/2026 — Google Maps no Android: código PRONTO, falta a chave (passo de Elton)
- `apps/mobile/app.config.js` (novo): lê `GOOGLE_MAPS_ANDROID_API_KEY` do build (segredo do EAS; a chave NUNCA vai ao repositório) e, se existir, liga o Maps SDK no Android e marca `extra.googleMapsAndroid=true`. `RouteMap.tsx` (`hasNativeMap`) e `ShareActivityScreen.tsx` passam a usar o mapa nativo e o seletor DE CIMA/VISTA 3D no Android SÓ com a chave; sem a chave, tudo igual a antes (desenho do trajeto). iPhone não muda.
- Passos de Elton: (1) projeto no Google Cloud com cobrança ativada; (2) ativar "Maps SDK for Android"; (3) criar chave restrita ao app Android (pacote com.panzerirun.app + SHA-1 da assinatura do Google Play/EAS) e à API Maps SDK for Android; (4) guardar no EAS como segredo `GOOGLE_MAPS_ANDROID_API_KEY`; (5) gerar o build.
- **(01/12/2026, FEITO por Elton) Chave do Google Maps:** projeto `panzeri-run` no Google Cloud com faturamento (conta "Panzeri Run"), Maps SDK for Android ativado, chave restrita a "Apps Android" (com.panzerirun.app, SHA-1 da chave de assinatura do Play e da chave de upload) + só Maps SDK for Android, e guardada no EAS como segredo `GOOGLE_MAPS_ANDROID_API_KEY` (ambiente production, visibilidade secret). O build Android de PRODUÇÃO já sai com mapa e 3D. Builds do perfil "preview" NÃO têm a variável (ficam sem mapa). Falta: alerta de orçamento (R$ 10) no faturamento; conferir no aparelho após o build.

## 01/12/2026 — Cartões de MUSCULAÇÃO e de FORTALECIMENTO (B1 fechado; exige build; NÃO visto em aparelho)
- Estilo aprovado por Elton (exemplo que ele enviou): fundo azul-marinho, corpo translúcido azulado, músculos trabalhados em verde-limão com brilho, símbolo oficial da marca em verde-limão. Arte ORIGINAL do Panzeri Run (a imagem dele serviu só de referência de estilo).
- **Musculação:** corpo de frente e de costas (`bodyMap.ts`, `BodyMapSvg.tsx`), músculos vindos do GRUPO de cada exercício da biblioteca (`gymGroups.ts`, gerado de `gym-exercise-library.ts`; o teste `body-map.spec.ts` falha se a tabela do aplicativo divergir da biblioteca). Intensidade só conta quantos exercícios tocam o grupo; exercício sem id conhecido não destaca nada. Mostra exercícios, séries e duração. COM FUNDO e SEM FUNDO.
- **Fortalecimento para corredores:** silhueta de afundo (perna da frente em verde-limão) + nomes dos exercícios.
- Botão "Compartilhar treino ›" na lista de exercícios do treino (só aparece com músculo conhecido ou fortalecimento). Telas: `StrengthShareScreen.tsx`; ligação em `App.tsx` (`StrengthExerciseList`).
- Não feito (ideia anterior): a aluna corrigir os músculos à mão em treino extra.

## 01/12/2026 — Mapa muscular reescrito: corpo VETORIZADO da ilustração de Elton (substitui o desenho dos cartões acima)
- O desenho antigo (feito à mão em curvas) foi rejeitado por Elton ("o formato do corpo, as curvas"). Agora o contorno de cada vista (frente e costas) e as regiões musculares vêm da ilustração de referência dele, VETORIZADA (`bodyArt.ts`, gerado por `apps/mobile/tools/body-art`; imagem e scripts guardados lá). Componente `MuscleBodyMap.tsx` (substitui `BodyMapSvg.tsx`), cinco níveis de intensidade (0/30/55/80/100), esquerda e direita independentes, recorte pelo contorno, símbolo oficial da marca em verde-limão (`showLogo`).
- Limites declarados a Elton: um deltoide só na frente (+ posterior nas costas); só glúteo máximo; vasto medial junto do reto femoral; panturrilha/tibial menos nítidos (na imagem são só sombra); abdômen em 3 blocos por lado. Brilho por camadas de contorno (sem `feGaussianBlur`, que não é igual em todo aparelho). Wordmark "PANZERI RUN" é texto (não existe arquivo do logotipo escrito no projeto).
- Aprovação: implícita (Elton seguiu para o próximo item após ver a prévia). Exige build; não visto em aparelho.
- (01/12/2026, Elton) Fortalecimento para corredores: a silhueta de afundo foi REJEITADA ("horrível"); trocada por um CORREDOR de lado (membros afilados em curvas, pernas em verde-limão, linhas de velocidade). `bodyMap.ts` (`RUNNER_PARTS`, `limbPath`, `blobPath`), `MuscleBodyMap.tsx` (`RunnerFigure`). Exige build; não visto em aparelho.
- (01/12/2026, Elton) O corredor feito à mão também foi REJEITADO ("horroroso"). Elton gerou a ilustração do corredor (`apps/mobile/tools/body-art/referencia-corredor.webp`) e ela foi VETORIZADA (`runnerArt.ts`; `RUNNER_OUTLINE`/`RUNNER_REGIONS` em `bodyMap.ts`; `RunnerFigure` em `MuscleBodyMap.tsx`). Limite: só contorno e músculos acesos; sem o volume/sombra da ilustração original. Exige build; não visto em aparelho.

## 01/12/2026 — Figuras por sexo (ordem de Elton: versão masculina e feminina em todos os cartões com figura)
- PRONTO: ligação por sexo. `bodySex.ts` (`bodySexOf`, `BodySexContext`; o sexo vem do `savedMe.sex` da entrevista: só "Feminino" vira feminina, quem não informou recebe a masculina), `BODY_VIEWS_BY_SEX` e `RUNNER_BY_SEX` em `bodyMap.ts`, `MuscleBodyMap`/`RunnerFigure` com `sex`, provider no topo do `App.tsx`. Sem arte feminina (`female: null`), o cartão aparece SÓ com texto para mulheres (nunca com figura do outro sexo).
- FALTA: vetorizar a arte feminina (corpo frente/costas e corredora). Elton enviou as duas imagens no chat, mas elas NÃO ficaram salvas em arquivo (chegaram no meio do trabalho). Precisa reenviar como mensagem nova ou salvar em `apps/mobile/tools/body-art/` (`referencia-corredora.webp`, `referencia-corpo-feminino.webp`). Depois: rodar os scripts da pasta com a imagem nova, gerar `bodyArtFemale.ts`/`runnerArtFemale.ts` e trocar os `null` de `BODY_VIEWS_BY_SEX.female`/`RUNNER_BY_SEX.female`.
- Só os cartões 4 (musculação) e 5 (fortalecimento) têm figura; Mapa, Ritmo por km e Prescrito × realizado não têm corpo.
- (01/12/2026) ARTE FEMININA FEITA: corpo (frente/costas) e corredora vetorizados das ilustrações de Elton (`bodyArtFemale.ts`, `runnerArtFemale.ts`; `BODY_VIEWS_BY_SEX.female`, `RUNNER_BY_SEX.female` preenchidos). Mulheres veem a versão feminina em TODOS os cartões com figura (musculação e fortalecimento); quem não informou o sexo vê a masculina. Limites: a arte feminina não tem trapézio, eretores, sóleo e antebraço como regiões; abdômen em 4 blocos por lado (a masculina tem 3); contorno do corpo feminino mais irregular (a imagem é mais escura); pequeno recorte entre as coxas nas costas. Não visto em aparelho. Exige build.

## 01/12/2026 — Cartões extras, recolher relatório, contorno feminino (vai no build)
- Corrida: 9 modelos novos na tela de compartilhar (lista, selos, trajeto + números, distância grande, só o trajeto, hora de início, dia da semana, vertical, foto + números). A aluna escolhe o modelo na hora. "Foto + números" abre a galeria (texto de permissão da foto atualizado no app.json).
- Força: 4 modelos (corpo + dados, lista de exercícios, séries em destaque, só o corpo), para musculação e fortalecimento, nas versões masculina e feminina.
- Tela TREINOS: "Relatório da semana anterior" tem Recolher/Mostrar (começa aberto).
- Corpo feminino: contorno mais liso e sem serrilhado entre as coxas (costas). Faltam na arte feminina: trapézio, eretores, sóleo, antebraço e adutores (a ilustração de referência não desenha esses músculos); precisa de nova ilustração para entrar.
- Sem calorias, temperatura, cidade, flyover 3D nem vídeo (dados/replay inexistentes).

## 01/12/2026 (noite) — Mapa muscular em camadas (substitui os bonecos vetorizados nos cartões de força)
- Pacote de Elton/Codex: base + camada transparente por músculo (masculino, feminino, corredor, corredora), 48 imagens WebP (1,1 MB) em apps/mobile/assets/muscle-maps. Opacidade da camada = intensidade (30/55/80/100 → 0,4/0,62/0,85/1). Inclui músculos que faltavam: trapézio, eretores, sóleo, antebraço (nunca acende: sem grupo na biblioteca), adutores.
- Código: muscleLayers.ts (puro, testado), MuscleLayerMap.tsx, muscleMapAssets.ts (gerado por tools/body-art/camadas_converter.py). StrengthShareScreen usa as camadas; arte vetorial antiga (bodyArt*.ts, MuscleBodyMap.tsx) ficou sem uso nos cartões, a remover depois da validação em aparelho.
- Limite conhecido: a cabeça dos corredores está cortada na borda da imagem do pacote; no corredor masculino há um retângulo escuro no canto superior direito.

## 01/12/2026 (noite) — BUILD 1.0.7 (iPhone + Android) DISPARADO por ordem de Elton
- `app.json` em **1.0.7** (mesmo código JavaScript e mesma versão nos dois; `buildNumber`/`versionCode` sobem pelo EAS). Perfil `production`; sem envio automático às lojas. Depois do Android: rodar o script de 16 KB no `.aab`.
- Suíte da API: 374 de 384 suítes passam. As 10 que falham NÃO são deste build: 5 são testes de texto de código antigos (admin sem WatchSummary desde 30/11, agente da prova de 19/11, Central de provedores x Wahoo, resumo de dor, mais 2 de landing) e `physiology-di` cai por falha de processo do Jest. Registrar e corrigir em lote próprio.

- 01/12/2026 21:07 — iOS 1.0.7 (24) enviado à revisão da Apple (EAS Submit + App Store Connect). Android 1.0.7 (22) no rascunho de Produção do Google Play com declarações de serviço em primeiro plano e de saúde preenchidas; falta confirmar o envio para revisão.

- 02/12/2026 — Elton informou que a 1.0.7 foi autorizada e está no ar. Itens do build 1.0.7 passam a histórico (feitos); o que falta é o Deploy da API e a validação em aparelho.
- 03/12/2026 — Elton confirmou o Android 1.0.7 (22) aceito e no ar na Google Play.

## 02/12/2026 — Pronto no código, ENTRA NO PRÓXIMO BUILD (não está na 1.0.7)
- Um único botão "Compartilhar" por treino, abrindo o cartão certo (commit 1467ec8). Esteira / treino sem GPS passa a abrir a tela de compartilhar.
- Cartão "ESTEIRA" com a arte de Elton (d86a00e).
- Moldura "Foto + números" sobre a foto da aluna: corrida, musculação e fortalecimento (d86a00e), com cidade/estado opcionais na corrida (d50f680) e o logo dos riscos livre do canto verde (64ea0fc).
- Versão do build: subir `app.json` para 1.0.8 antes de disparar.

**Validar no aparelho:** musculação do relógio e manual, corrida com GPS (com e sem cidade; o nome vem do geocodificador do celular), esteira, foto real por trás da moldura, ícones.

**Pendências ligadas a isto:**
- Política de privacidade: citar que o ponto de partida do percurso pode ser enviado ao serviço de endereços do celular (Apple/Google) para achar a cidade (entra na revisão jurídica).
- Decidir se o "Compartilhar" da tela de fim de gravação (`RunScreen`) também deve ser unificado.
- Sem cidade em esteira e musculação (não há GPS).

## 03/12/2026 — Cartão de força com os dados do relógio (caso Ju; entra no próximo build; só aplicativo, sem Deploy)

- Antes: o cartão de musculação/fortalecimento usava SEMPRE o tempo do programa, mesmo depois de sincronizar o relógio.
- Agora: com relógio ligado ao treino, o padrão é "DADOS DO RELÓGIO" (duração, calorias, FC média e máxima, só o que chegou, com a FONTE), e a aluna pode escolher "PROGRAMADO". Sem relógio, o cartão diz "PROGRAMADO" e avisa para sincronizar.
- Validar no aparelho: antes e depois de sincronizar, em todos os modelos (inclusive o com foto, que com relógio troca exercícios/séries por calorias e FC).
- Calorias e FC nos cartões de corrida: feito no mesmo dia (seção abaixo).

## 03/12/2026 — Cartões de CORRIDA com calorias e FC + mais modelos (ordem de Elton; entra no próximo build; só aplicativo)

- **ORDEM PERMANENTE de Elton: os cartões de compartilhar têm VÁRIAS OPÇÕES; a aluna escolhe.** Vale para este e os próximos builds: não reduzir modelos; cartão novo entra como opção a mais.
- Calorias, FC média e FC máxima nos cartões de corrida (só o que o treino tem; nada estimado), com a escolha "COM CALORIAS E FC" / "SEM". Aparece em mapa, ritmo por km, prescrito x realizado, lista, selos, painel, trajeto + números, distância grande e esteira. Os modelos mínimos (só o trajeto, hora de início, dia da semana, vertical, foto + números) ficam sem.
- Modelos novos: **PAINEL**, **ESFORÇO** e **FOTO + ESFORÇO** (os dois últimos só aparecem quando há calorias ou FC; funcionam na esteira).
- Corrigido junto: o cartão de esteira nunca mostrava a FC (lia só os pontos do percurso, que a esteira não tem).
- Validar no aparelho: corrida de relógio com GPS, esteira, corrida gravada no Panzeri Run (FC dos pontos, sem calorias), com e sem foto.

## 03/12/2026 — ANOTADO PARA O PRÓXIMO BUILD, NÃO FEITO (ordem de Elton: só registrar, não começar agora)

**1. Trava nas perguntas (relato de aluno no Android, 03/12).** "Travou muito na hora de responder as perguntas"; o seletor de números que rola "demora demais pra passar e trava a resposta". Não reproduzido em aparelho. Causas prováveis lidas no código (`apps/mobile/App.tsx`): `WheelColumn` rola dentro do ScrollView da tela sem `nestedScrollEnabled`; a roda de altura começa em 100 cm; `choose()` só marca a resposta após o retorno do servidor e cada parada da roda dispara um salvamento. Correção proposta: liberar a rolagem, marcar na hora e salvar por trás ("Continuar" segue esperando o salvamento) e permitir digitar a altura.

**2. Musculação (alinhamento de Elton).**
- Séries, repetições e pausa POR EXERCÍCIO (hoje a IA dá um único valor para a sessão toda; as regras de pausa não funcionam sem isso). Cuidado: mudar o formato da resposta da IA já derrubou gerações (limite de gramática); testar antes.
- Mostrar o tempo estimado do treino montado (2 s por repetição + pausas + intervalo entre exercícios). É contagem de tempo, não prescrição. A IA tenta ocupar o tempo informado pela aluna, que é o teto.
- Registro sem relógio: "fiz como proposto" + campo para o tempo real; sem informar, vale o tempo da prescrição (entendimento meu: a duração do treino montado, não o tempo reservado). Sem registro continua sem número. Com relógio vinculado, vale o relógio.
- Parte é servidor (vale no Deploy); a tela exige build.

**3. Imagens dos exercícios (`artifacts/exercicios-musculacao/`): NÃO colocar no aplicativo até Elton corrigir.**

## 04/12/2026 — Arrastar treino para outro dia (entra no próximo build; no PWA vale com o Deploy)

- Botão "Arrastar" no cartão, mudança para dia que já passou, "Reagendar" com as mesmas regras e "Data realizada" já preenchida com o dia do treino. A API precisa estar publicada antes.

- 14/12: pergunta de confirmação ao salvar rotina sem nenhum dia de corrida (aplicativo das lojas só com build novo).

- 15/12/2026 — Build: Resumo de evolução com escolha de período + FC nas figurinhas (mobile `WeekShareScreen`, `WeekStickers`, `weekShareData`). API (Deploy): `getPeriodShare`, FC no e-mail mensal.

## 15/12/2026 — BUILD 1.0.8 (iPhone + Android) DISPARADO por ordem de Elton
- Perfil `production`, sem envio automático às lojas, commit `b940612`. Android `608dab55-867c-4f7f-b767-4285247abef5`; iPhone `2ce7f30f-ce9e-4b77-ac6a-8dede9970a4f`. Depois do Android: script de 16 KB no `.aab`. Falta: Push + Deploy da API, envio às lojas, validação em aparelho; `EXTENDED_HISTORY_ENABLED=true` só após aprovação das lojas.

- 15/12/2026 — Caso Duane: tela de confirmação na exclusão de atividade (App.tsx, entra no próximo build, não está na 1.0.8). API/painel: exclusão só da cópia, restaurar feedbacks cancelados, reabrir exclusão (Deploy).

- 15/12/2026 11:30 — Builds 1.0.8 terminados: Android versionCode 24 (`.aab` em `GitHub\arquivos .aab\panzeri-run-1.0.8-versionCode24.aab`; verificação de 16 KB aprovada: 0 bibliotecas de 64 bits abaixo de 16 KB), iPhone build 26. Elton fez Push + Deploy da API. Nada enviado às lojas ainda.

## 15/12/2026 — Android 1.0.8 refeito (versionCode 25): Wi-Fi opcional e imagens em WebP
- O Play Console avisou que o `.aab` versionCode 24 tirava **653 aparelhos** (393 celulares, 259 tablets): a biblioteca de mapa trouxe `ACCESS_WIFI_STATE` e o Android passou a exigir Wi-Fi. Correção: config plugin `apps/mobile/plugins/withWifiOptional.js` (uses-feature `android.hardware.wifi` required=false). Conferir o manifesto do 25 (a permissão pode continuar, o recurso não pode ser obrigatório).
- O download de novas instalações subiu 40 MB (62,1 MB): 29 MB eram as figurinhas de esporte em PNG de 1254 px. Convertidas para WebP (32,3 MB → 4,4 MB, sem diferença visível). Referências em `ShareRunCards.tsx`.
- O iPhone 26 não foi afetado (continua valendo).
- 15/12/2026 12:25 — **CORREÇÃO do diagnóstico acima:** o Wi-Fi NÃO era a causa (o Mapbox já declarava `android.hardware.wifi` required=false no 24; o plugin `withWifiOptional` é inofensivo e redundante). A causa real dos 653 aparelhos é a versão exigida de OpenGL ES: o manifesto passou de `glEsVersion 0x00020000` (1.0.7) para `0x00030000` (Mapbox, usado no relevo 3D do replay), então aparelhos só com OpenGL ES 2.0 saem. Só se corrige removendo/trocando o Mapbox. Decisão de Elton pendente. Android 25 pronto: `GitHub\arquivos .aab\panzeri-run-1.0.8-versionCode25.aab` (96 MB contra 120 MB do 24; 16 KB aprovado).

- 15/12/2026 12:35 — iPhone 1.0.8 (build 26) enviado ao App Store Connect via EAS Submit (envio `525a7af1-f2db-4b2f-a72c-92ea4f269cc8`). Falta: Elton escolher a compilação, preencher "O que há de novo" e enviar para revisão. Android 1.0.8 usa o versionCode 25 (o 24 foi descartado).

- 15/12/2026 16:12 — iPhone 1.0.8 (compilação 26) em "Aguardando revisão" na Apple, com cabeçalho (5244x2950) e arte de resultado de busca (3072x2048) novos, em `identidade-visual-panzeri-run/09-app-store`. Falta: Android 1.0.8 (versionCode 25) subir e enviar na Play Console; depois da aprovação das lojas, ligar `EXTENDED_HISTORY_ENABLED=true`. Próximo build (não está na 26): confirmação ao excluir atividade e lista de treinos que voltaram (só no Android 25).

## PENDÊNCIAS ABERTAS (15/12/2026, fim do dia) — detalhe no PRONTUARIO, "Lojas 1.0.8"
1. iPhone 27 igual ao Android 25 (confirmação ao excluir + lista de treinos que voltaram) — aguardando ordem de Elton; retirar a 26 da revisão antes.
2. Android 25: subir na Play Console e enviar (sem o 24).
3. Push dos commits locais.
4. `EXTENDED_HISTORY_ENABLED=true` só após as duas aprovações.
5. Duane importa o `.fit` após as lojas; testar "Reabrir para o relógio".
6. Declarações de privacidade das lojas (arquivo de treino).
7. Classificação etária Apple (localização/encontros) e "Conformidade do app".
8. Arte: formato largo 3840x1646 e acabamento do celular (opcionais).

## Importação de histórico — próximo build + armazenamento (15/12/2026)
- Texto/telas: indicar SEMPRE o computador (navegador); passo a passo ABERTO; "não descompacte, escolha o .zip"; tela de conferência ("encontrei N treinos, enviar?") antes de enviar. (Itens de app: só no próximo build.)
- Armazenamento (API, sem build): decidir entre A monitorar / B limite por aluno / C pontos só dos últimos 24 meses / D reduzir resolução (não recomendado). Detalhes, números medidos e consumidores no PRONTUARIO ("Importação de histórico: custo de armazenamento"). Nada implementado; aguarda decisão de Elton.

- 15/12/2026 noite — Android 1.0.8 (25) APROVADO e no ar. Novo: guardar o nome que a empresa deu à atividade (Strava "Activity Name", `<name>` de GPX/TCX) e usá-lo como título do que veio antes do Panzeri Run (ordem de Elton). Depende de diagnóstico (ver PRONTUARIO, 15/12 noite).

**IMPORTANTE (Elton, 18/12): gravação do Panzeri Run com treino escolhido.** O servidor já liga a gravação ao treino escolhido e move o treino para o dia feito (vale com o Deploy da API, também para quem está no build antigo). O texto que explica por que o treino mudou de dia, na tela de resumo da gravação, só chega às lojas com o build. Pendentes: indicador "treinos feitos em dia diferente do prescrito" e contas de volume/aderência prescritos que devem usar o dia prescrito.

### 18/12/2026 — Linha "Média do período selecionado" nos gráficos (padrão TermChart)
- Depende de build para as lojas (PWA com o Deploy do web). Registrado também no PRONTUARIO.

### 21/12/2026 — Landing Page: retirar toda menção ao Strava (ordem de Elton; FEITO em 21/12 na reestruturação; falta Deploy)
- Retirar da página todas as menções ao Strava, **exceto em relato de alunas**.
- Visto na página em 21/12: nome "STRAVA" na lista de marcas e tela de integrações com "Strava — Conectado". Conferir também os demais textos, imagens e vídeos.
- Não depende de build das lojas (é a página pública; sai com o Deploy).

### 21/12/2026 — Mensagens para quem ainda não pagou (tela Semana) — FEITO no código; depende de build para as lojas
- Ordem de Elton: quem não pagou pode ver o aplicativo todo, fazer a entrevista e a rotina; só o programa de treino fica bloqueado, com mensagem clara. Interview feita e sem pagamento: "Já temos os dados para montar seu treino... falta a confirmação do pagamento". Sem entrevista e sem pagamento: "Falta o pagamento e a entrevista". Botão de gerar sem acesso: mesma mensagem de pagamento.
- Arquivo: `apps/mobile/App.tsx`. PWA sai com o Deploy do web; nas lojas só no próximo build.

- **(21/12/2026) Pergunta "Como voce conheceu o Panzeri Run?"** como primeira pergunta da entrevista (13 opcoes; `acquisition_source`). PWA recebe com o deploy web; **nas lojas so no proximo build.**

- **(22/12/2026) Texto da tela de testes fisicos** ("O Panzeri Run usa esse resultado...") em vez de "A inteligencia artificial usa...". PWA com o deploy web; **nas lojas so no proximo build.** Avisos do Telegram e e-mail dos testes sao so do servidor (deploy da API).

- **(22/12/2026) Sininho de avisos no cartao do topo** com o numero de avisos nao lidos (abre a aba Avisos). PWA com o deploy web; **nas lojas so no proximo build.** Arquivo: `apps/mobile/App.tsx`.

- **(22/12/2026, ORDEM DE ELTON) Fazer TUDO da "Parte 2" do 1.0.9 agora, deixar pronto no código, para o PWA** (exceto as imagens dos exercícios, que esperam a correção dele). Inclui: figurinhas de musculação discretas (modelo dos exemplos do Strava: logo + números pequenos, sem ocupar a tela); figurinhas do gráfico "feito x prescrito" com mais e com menos informação, em estilo de gráfico (exemplo de Elton: cabeçalho Panzeri Run + tipo do treino + km + estrutura, curva do ritmo com faixas L2/VO2máx, blocos de aquecimento/séries/desaquecimento, zona do treino); figurinhas das conquistas por período, de recorde pessoal e das atividades importadas; indicador "treinos feitos em dia diferente do prescrito" e contas pelo dia prescrito; telas da importação de histórico; cartão para musculação digitada à mão. Só no PWA com o Deploy do web (e da API onde houver servidor); nas lojas, no próximo build. Andamento no PRONTUARIO.

- **(22/12/2026) PARTE 2 DO 1.0.9 — FEITA NO CÓDIGO (PWA com o Deploy do web; Deploy da API para os itens 5; lojas só no próximo build). Nada visto em aparelho/tela.**
  1. Figurinhas discretas de musculação/fortalecimento: MINI EM LINHA, EM LISTA, EM PÍLULAS e NÚMEROS GRANDES, com a marca do Panzeri Run (`StrengthShareScreen.tsx`). Sem exercícios (importado ou digitado à mão) a tela abre por elas.
  2. Figurinhas do gráfico feito × prescrito: COMPLETO (modelo do exemplo de Elton), MÉDIO, MINI e EM BARRAS por bloco (`PaceGraphStickers.tsx`, ligadas em `ShareActivityScreen.tsx`); só aparecem quando o treino tem faixa prescrita e curva do ritmo.
  3. Conquistas por período e recorde pessoal: COM FUNDO, SEM FUNDO e MINI (`AchievementShareScreen.tsx`). Atividades importadas: usam os mesmos modelos pequenos acima.
  4. Importar histórico: passo a passo aberto, "faça o pedido pelo computador", "não descompacte o ZIP" e conferência "encontrei N arquivos, enviar?" antes do envio (`FileImportCard.tsx`).
  5. Indicador "treinos do programa feitos em dia diferente do prescrito" (campo `feitosEmOutroDia`, linha no cartão "Esta semana"); aderência de 30 dias do painel de dados do treinador agora conta pelo dia prescrito. **Exige Deploy da API.**
  6. Musculação/fortalecimento digitado à mão agora tem Compartilhar (`App.tsx`, `sessionShareFor`).
  - Continuam FORA: imagens dos exercícios (esperam a correção de Elton) e a decisão do Mapbox/OpenGL ES no Android.
  - Verificado: tsc API e mobile; 171 suítes relacionadas (só falha o `physiology-di`, antigo); teste novo do indicador. NÃO verificado: aparência real das figurinhas, o "Enviar" da conferência da importação, o indicador com dados reais.

- [24/12/2026] Figurinha "Prescrito x realizado": ritmo pedido agora aparece em treinos com vários blocos (faixa de cada bloco). Está no PWA após o deploy do web; **entra nos apps nativos só no próximo build**.

## 25/12/2026 — Conteúdos do Elton para o carrossel "Conhecimento para evoluir" (PENDENTE, só gravado)
- Elton mandou 19 links do Instagram (os 21 colados tinham 2 repetidos) para entrar na tela **Conteúdos** do painel. **Ainda NÃO cadastrados.** Ordem de Elton: "apenas grave isso".
- Para cadastrar: categoria + título + 1 link bastam; imagem só com endereço próprio do Elton (a miniatura do Instagram expira); limite de 30 ativos. Cadastro é pelo painel, um a um (não há importação em lote).
- Próximo passo proposto (aguarda ordem): (1) abrir os 19 posts, ler a legenda e montar a tabela categoria/título/subtítulo/link para Elton aprovar; (2) criar no painel a tela de colar vários links de uma vez (só admin; sem migração e sem build).
- Links:
  - https://www.instagram.com/p/Dd-_10ZkQLN/
  - https://www.instagram.com/reel/De4fyWJx4U2/
  - https://www.instagram.com/reel/Dezn0ddSoQg/
  - https://www.instagram.com/reel/DemYTZgxDuS/
  - https://www.instagram.com/reel/DemoH90RXBX/
  - https://www.instagram.com/reel/DembpWrRfWL/
  - https://www.instagram.com/reel/Dej7JKex7Nq/
  - https://www.instagram.com/reel/DehGOXiRwgs/
  - https://www.instagram.com/reel/DehBcD8RyFX/
  - https://www.instagram.com/reel/DeWo_smxWuh/
  - https://www.instagram.com/p/DWRry5EkVLv/
  - https://www.instagram.com/p/DgyWa0oEbmj/
  - https://www.instagram.com/p/DePzlbmgQtl/
  - https://www.instagram.com/reel/DeKjE3ohUza/
  - https://www.instagram.com/reel/DeFcycShmQS/
  - https://www.instagram.com/p/DeETEc5Af4V/
  - https://www.instagram.com/reel/Dd9G2kwRfr0/
  - https://www.instagram.com/p/DeBra0AEWuz/
  - https://www.instagram.com/p/DeAPvr5Acow/

## 25/12/2026 — Pop-up de abertura em ciclo (FEITO no codigo; precisa do proximo BUILD nas lojas; PWA vale com o Deploy do web)
- Um pop-up por abertura, tema em ciclo: semana -> evolucao -> proxima medalha -> funcionalidade. Contador no aparelho (sem migracao). Arquivos: `apps/mobile/home/openPopupLogic.ts`, `AppOpenPopup.tsx`, `HomeScreen.tsx`.
- Antes do build: Elton revisar os textos de `EVOLUTION_MESSAGES` e `FEATURE_MESSAGES`; ver o pop-up num aparelho real.
- Ideias nao feitas: lembrete na quinta ("faltam 2 treinos"), escolher dia/horario do treino, botao "Ver minha medalha" no pop-up.
- 26/12/2026: figurinhas de evolução da semana "Sem fundo" sem preenchimento azul-marinho (WeekStickers.tsx). Já vale no PWA; falta entrar no build das lojas.

- **26/12/2026 (ordem de Elton): toque em notificação sempre leva a algum lugar.** [App.tsx](apps/mobile/App.tsx): ação ausente ou desconhecida abre a aba Avisos; `billing_view`/`billing_reactivate` abrem a cobrança e `reassessment_open` a reavaliação (os servidores já enviavam, sem tratamento); o toque que abre o app FECHADO passa a ser lido na inicialização (`getLastNotificationResponseAsync`, limpo depois para não repetir). Só nas lojas (a web ignora o toque e usa o sino). **Precisa de build.** Origem: spec do Léo em `C:\Users\elton\.panzeri-leo\spec-claudinho-notificacao-26-12.md`. Não verificado em aparelho: se o toque com o app fechado chega depois do login sem ser sobrescrito pela tela inicial.

## Avisos do treino: voz e vibração (28/12/2026)
Antes: duas chaves soltas ("Avisos por voz" e "Vibração") só na tela Iniciar treino, sem atalho no menu. Agora: quatro opções com explicação, **Voz e vibração**, **Só voz**, **Só vibração** e **Silêncio**, na tela Iniciar treino (completa) e durante a gravação (versão compacta, só os nomes), mais o item **"Avisos do treino"** no menu (só nos aplicativos das lojas, o PWA não grava treino). Continua guardando `voice` e `vibration` no aparelho (`panzeri-run:run:settings`), então a escolha antiga da aluna vale sem migração e `tracking.ts` não mudou. Arquivos: `apps/mobile/src/run/alertMode.ts` (regra pura), `RunAlertsPicker.tsx` (seletor e tela do menu), `RunScreen.tsx` (troca das chaves), `App.tsx` (aba `runAlerts` e item do menu), teste `apps/api/test/run-alert-mode.spec.ts`. **Não verificado:** não abri o aplicativo num aparelho. O comportamento da vibração com a tela bloqueada continua dependendo do aparelho (já registrado no código). **Texto para orientar a aluna ENQUANTO o build novo não sai:** na tela Iniciar treino (ou durante o treino) desligar as chaves "Avisos por voz" e "Vibração"; a escolha fica salva. 

## Tela de escolha dos três planos (28/12/2026)
**[28/12/2026, Elton] TELA DE ESCOLHA DOS TRÊS PLANOS DA LOJA (PRONTA NO CÓDIGO, ENTRA NO PRÓXIMO BUILD DAS LOJAS, build NÃO gerado).** A tela de assinatura (`StoreSubscriptionPaywall`) agora mostra Anual, Semestral e Mensalidade quando existir no RevenueCat a oferta com identificador `planos`; sem ela, mostra o mensal de R$ 19,90 exatamente como hoje. Cada cartão mostra o valor da loja, o período, o equivalente por mês (só nos de mais de um mês), o selo "Menor valor por mês" e o teste grátis de 14 dias SÓ quando a loja confirma que a pessoa tem direito (iPhone pela elegibilidade da Apple, Android pela oferta padrão do SDK; sem confirmação não promete). Botão vira "Começar 14 dias grátis" com o aviso de cobrança automática e como cancelar. A compra usa o produto escolhido (`purchaseNativeSubscription(planId)`); o toque nos botões antigos continua comprando o mensal antigo. A mensagem pós-compra mudou de "Pagamento confirmado!" para "Assinatura iniciada!" (no teste não há pagamento). Arquivos: `apps/mobile/src/subscription/storePlanViews.ts` (lógica pura), `StoreSubscriptionPaywall.tsx`, `App.tsx`; teste `apps/api/test/store-plan-views.spec.ts` (9 testes). Typecheck mobile ok. **ANTES DE LIBERAR O BUILD:** (1) criar no RevenueCat a oferta `planos`, NÃO atual, com os 3 pacotes (anual, semestral, mensalidade) das duas lojas (o Claudinho faz com a chave); (2) Apple: enviar os 3 produtos para revisão junto com o build; (3) Google: ativar a assinatura `panzeri_run_planos`, os 3 planos e as 3 ofertas só quando o app novo estiver publicado. **Não verificado:** não abri a tela num aparelho nem comprei nada; nomes de campos do SDK (pricePerMonthString, freeTrialPhase, introPrice) vêm da documentação do RevenueCat e o tipo do SDK não está instalado aqui. **Aviso ao Léo:** arquivo `Gestão de tráfego\AVISO_CLAUDINHO_PARA_LEO_PRECOS_NAS_LOJAS_28-12.md` (preços planejados, não vigentes, divulgação só após as lojas ativarem).

**Atualização 28/12 (oferta `planos` criada no RevenueCat, item 1 do checklist feito).** Oferta `planos` (id `ofrng43e9027b2f`) com 3 pacotes, cada um com o produto da Apple e o do Google: `$rc_annual` (anual), `$rc_six_month` (semestral) e `$rc_monthly` (mensalidade). Conferido depois: `default` continua a oferta atual e `planos` está com `is_current=False`, então o aplicativo instalado e o Android 1.0.8 não mudam. O build novo lê `offerings.all['planos']` e mostra os três planos; sem ela mostra o mensal antigo. **Pronto para o build:** código da tela, produtos e oferta. **Falta só fora do código:** Apple enviar os 3 produtos para revisão junto com o build; Google ativar a assinatura `panzeri_run_planos`, os 3 planos e as 3 ofertas só depois do aplicativo novo publicado. **Não verificado:** o conteúdo dos pacotes no painel do RevenueCat (a API respondeu ok em todas as ligações).

## 28/12/2026 — BUILD 1.0.9 (iPhone + Android) DISPARADO por ordem de Elton
Perfil `production`, sem envio automático às lojas, commit `89e9af1` (`app.json` em 1.0.9, números de build sobem sozinhos no EAS). Android `1cbff2b6-4c56-4f18-bb43-cf6f359875ec`; iPhone `751c5303-ee35-44d4-a112-3a5ad1689f68`. Ferramenta: `npx --yes eas-cli@27.4.0` (conta logada nesta máquina). Antes de disparar: typecheck do mobile verde e 26 testes ligados aos planos, avisos do treino e cobrança passando; API já publicada (`d64a0e7`). Conteúdo: lista de 20 itens enviada a Elton e aceita (tela dos três planos, avisos do treino, pop-up em ciclo, sininho, toque em notificação, figurinhas, importação, entrevista com origem etc.). **Falta:** conferir que os dois terminaram; rodar o script de 16 KB no `.aab`; Elton subir o `.aab` na Play Console e escolher a compilação no App Store Connect; Apple: enviar os 3 produtos novos para revisão junto com a versão; Google: ativar `panzeri_run_planos`, os 3 planos e as 3 ofertas só com o app novo publicado; conferir declarações de privacidade; testar a tela de planos e os avisos em aparelho; Elton revisar os textos dos pop-ups. Fora do build: imagens dos exercícios (depois da correção dele) e juntar as autorizações relógio+IA.

- 28/12/2026 21:18 — Builds 1.0.9 terminados. Android versionCode **26** (`.aab` em `GitHub\arquivos .aab\panzeri-run-1.0.9-versionCode26.aab`, 96 MB) e iPhone build **27**, ambos FINISHED, perfil `production`, nada enviado às lojas. Verificação de 16 KB do `.aab`: aprovada nas bibliotecas de 64 bits (arm64-v8a e x86_64: 0 abaixo de 16 KB); as de 32 bits (armeabi-v7a e x86) têm 12 bibliotecas em 4 KB, como nas versões anteriores, e a exigência da Play vale só para 64 bits. **Próximos passos de Elton:** subir o `.aab` na Play Console; no App Store Connect escolher a compilação 27 (só existe lá depois do envio pelo EAS Submit, que depende de ordem dele), preencher "O que há de novo" e enviar para revisão **junto com os 3 produtos novos de assinatura**; ativar a assinatura `panzeri_run_planos` no Google só com o app novo publicado.

- 28/12/2026 21:40 — Lojas 1.0.9, andamento. Android versionCode 26 enviado por Elton na Play Console para a Produção, com Publicação gerenciada ATIVADA (nada chega às alunas até ele publicar em "Alterações prontas para publicação"); verificações rápidas em andamento, 0 aparelhos deixam de ser compatíveis (11.348 telefones, 6.408 tablets), 37,7 MB. iPhone 1.0.9 (compilação 27): EAS Submit agendado por ordem de Elton (envio `414e16ae-e204-4fac-b989-552d43752e44`); a versão 1.0.9 já foi criada no App Store Connect com texto promocional e "O que há de novo" preenchidos. **Falta:** esperar a compilação 27 aparecer na versão, escolhê-la, marcar os 3 produtos de assinatura novos, responder as perguntas de criptografia se vierem e adicionar para revisão; publicar o Android quando o Google aprovar; Google ativar `panzeri_run_planos` só com o app novo publicado; declarações de privacidade se as lojas pedirem; teste em aparelho.

- 28/12/2026 22:20 — Questionário de retorno: X no canto e botão "Responder mais tarde" visível (commit na main). Depende de build novo; a 1.0.9 atual não tem.

- 28/12/2026 22:30 — Planos visíveis direto em Plano e faturamento (iPhone) e cartão "Sua rotina mudou" legível. Código na main, depende de build novo.

- 28/12/2026 22:40 — LEMBRETE: ativar os preços novos no Google só junto com o lançamento da Apple (1.0.9 aprovada e lançada manualmente), e avisar o Léo na mesma hora. Quando Elton disser que a Apple aprovou, lembrá-lo de ativar o Google, registrar a data e acionar o Léo.

- 28/12/2026 23:00 — Tela de Avisos: caixinhas, selecionar todos, excluir selecionados, excluir todos, X e arrastar mais tolerante. Código na main, depende de build novo.

### Erros reportados por Elton nas figurinhas (29/12/2026, em coleta, nada corrigido ainda)
- **Erro 1, figurinha "Ritmo por km" (web, Sem fundo, Com calorias e FC, fonte Polar):** o ritmo de cada km aparece errado. Print: treino de 10,17 km em 56:41, ritmo médio 5:34/km e faixa "5:35–5:50/km" (estes batem), mas os rótulos por km mostram 1:24 a 1:34 (km 1 = 1:30, km 7 = 1:24, último trecho 0,2 = 1:28), quando deveriam ficar perto de 5:3x. Causa ainda não investigada (Elton pediu só anotar; mais prints virão).
- **Decisão 2, figurinha "Gráfico do ritmo" ("Ritmo: prescrito × realizado", faixa laranja):** Elton quer REMOVER do seletor, porque as duas figurinhas novas de gráfico (que ele vai mostrar a seguir) a substituem. Ainda não removida; confirmar quais são as duas novas antes de tirar, para não sobrar o seletor sem opção equivalente.
- **Pedido 3, as duas figurinhas novas de gráfico do ritmo (a com selo "Corrida" e quadro "Faixa-alvo do treino 5:35 a 5:50 min/km", e a com Tempo, Ritmo médio e FC média):** (a) acrescentar mais informações, como as calorias (e o que mais houver do relógio); (b) o fundo do gráfico é azul-marinho opaco e tampa a foto ou o vídeo embaixo.
- **REGRA GERAL das figurinhas (Elton, 29/12/2026):** as figurinhas existem para o aluno colar por cima de fotos e vídeos. No modo "Sem fundo" TODAS devem ser realmente transparentes: sem painel, cartão nem área de gráfico em azul-marinho opaco. Vale para todos os modelos, não só os gráficos. Fazer uma varredura modelo por modelo no modo "Sem fundo" e garantir legibilidade sobre foto por outro meio (contorno ou sombra no texto e nas linhas), não por painel opaco. Nada alterado ainda; Elton segue mandando prints.
- **Pedido 4, figurinha "Feito × Prescrito" (barra verde com bolinha, "Principal 9,50 km", "Feito 5:34 · Prescrito 5:35–5:50"):** Elton não entendeu o que ela mostra. Problemas: não diz qual lado é o mais rápido, não tem valores nas pontas da barra, "Principal" (bloco principal) não é explicado, a legenda é pequena e a distância do bloco (9,50 km) diverge do total (10,17 km) sem explicação. Melhorar: valores nas pontas, frase direta (ex.: "1 s/km mais rápido que a faixa"), legenda maior e explicação do bloco. Nada alterado ainda.

### FEITO NO CÓDIGO em 29/12/2026 (valem só em build novo; PWA/navegador também depende do deploy do web)
- **Erro 1 (Ritmo por km):** o cartão agora usa as parciais do servidor (série completa do treino, a mesma tabela de "Ver treino completo"); sem elas, usa as do percurso, mas só quando o tempo do percurso fecha com o do treino (se o GPS cobre menos de 85% do tempo, não desenha em vez de mostrar ritmo errado). Causa provável, reproduzida em teste: distância total esticada sobre pontos de GPS que cobrem pouco tempo (10,17 km sobre 15 min dava 1:30/km). Não verificado com o dado real da Polar.
- **Decisão 2:** figurinha "Gráfico do ritmo" removida do seletor.
- **Pedido 3 e regra geral:** gráfico completo, médio e mini no modo Sem fundo ficam sem painel nem caixa opacos (só bordas finas), com contorno escuro sob a curva e os números; calorias, FC média e FC máxima entram nos modelos completo e médio e uma linha no mini, respeitando a escolha Com/Sem calorias e FC. Os outros modelos (bike, esteira, lista, painel etc.) já tinham versão transparente; não encontrei painel opaco neles.
- **Pedido 4 (Feito × Prescrito em barras):** valores nas pontas da faixa, ritmo feito sob a bolinha, "← mais lento / mais rápido →", frase "N s/km mais rápido (ou mais lento) que a faixa" ou "Dentro da faixa pedida", "Bloco principal" no lugar de "Principal", distância do treino todo no cabeçalho e legenda maior.
- Textos: faixas de ritmo "5:35–5:50" viraram "5:35 a 5:50" (sem travessão).
- **Pendente de verificação visual:** ninguém olhou as figurinhas novas rodando; conferir no PWA depois do deploy do web e no TestFlight.
- **Feedback do treino que "voltou como não feito" (Elton, 28 e 29/12):** ainda sem causa confirmada. O rascunho das respostas fica gravado no aparelho e só é apagado quando o servidor aceita; se a gravação falha (sem conexão, ou erro 409 "responda se a atividade importada corresponde a este treino"), as respostas continuam marcadas e o treino aparece como não feito. Hipótese principal: a primeira gravação foi recusada ou interrompida e a mensagem passou despercebida. Proposta: aviso fixo "Suas respostas ainda não foram enviadas" quando houver rascunho sem registro no servidor. Aguardando ordem de Elton.

### VÍDEO DE BOAS-VINDAS (decisão de Elton, 30/12/2026), depende de build novo
- Elton vai criar um vídeo curto de boas-vindas (1 a 2 minutos, tom acolhedor), útil agora que há 14 dias de teste grátis.
- Plano proposto: botão "Apresentação do app" no menu (abre só quando a pessoa toca) e, possivelmente, um cartão de convite na primeira abertura de cada aparelho ou navegador ("Ver agora" ou "Depois"), nunca tocando sozinho. **Em aberto: botão com convite ou só o botão** (Elton ainda não respondeu).
- Técnico: o app não tem player de vídeo instalado (conferido em 30/12); adicionar um (expo-video) exige build novo nas lojas. Hospedar o arquivo no servidor, não dentro do app, para trocar o vídeo sem build. No PWA vale depois do deploy do web (quem já instalou pode precisar reinstalar).
- Falta: o vídeo pronto de Elton (sugestão: MP4, vertical, até uns 30 MB) e a resposta sobre o convite na primeira abertura.

- **Arrastar treino sem a tela fugir (30/12/2026):** travar a rolagem da tela principal durante o arrasto (já no PWA; entra nas lojas no próximo build). Pendente: decidir o que fazer quando a conciliação com o relógio devolve o treino ao dia da atividade.

- **Ideia (30/12/2026), SEM prioridade: retrospectiva dos percursos (estilo RunCut).** Decisão de Elton: não é prioridade, não pode deixar o Panzeri Run pesado nem gerar custo. Se um dia for feita, a versão barata é uma figurinha em imagem gerada no celular da aluna (percursos do período sobrepostos, treinos, km, tempo e elevação, fundo transparente), sem vídeo e sem servidor. Vídeo MP4 animado fica descartado por enquanto (exigiria render no servidor). O percurso aparece inteiro como hoje (nada escondido) e quem escolhe criar e compartilhar é a aluna. Dados de GPS já existem em `ActivityTimeSeriesPoint` (1.371 atividades em 30/12/2026). Não verificado: termos da Garmin e da Polar para exibir percursos em conteúdo público.

- **Relatório da semana anterior começa recolhido (30/12/2026):** tela Treinos, `ExecutionReportCard` com `collapsible`. Já no PWA; entra nas lojas no próximo build.

- **Ícone de musculação nas figurinhas (30/12/2026):** halter na figurinha "mini em lista" (antes não tinha) e na frente da palavra MUSCULAÇÃO no cartão grande (corredores: ícone de fortalecimento). Já no PWA; lojas no próximo build.
- **Figurinha "sem fundo" com retângulo branco no Instagram (30/12/2026):** o PNG sai transparente (verificado só no código). Hipótese: o Instagram pinta de branco o que é transparente quando entra pela galeria. Soluções: botão "Copiar figurinha" no PWA e, nas lojas, envio direto como adesivo do Instagram (biblioteca nova, exige build). Aguardando Elton dizer como colocou a figurinha no Instagram.

- 31/12/2026: replay do mapinha ganha as durações 45, 60, 90 e 120 segundos (além de 15 e 30), para provas longas. Feito no código (PWA); entra nos builds das lojas junto com o resto. Botões quebram de linha em celular estreito. Não testado em aparelho real.

- 31/12/2026: replay do mapinha fica 1 segundo parado no ponto de largada antes de andar (o corredor já aparece na largada e a câmera 3D começa no ponto de partida). Feito no código (PWA); entra nos builds das lojas. Não testado em aparelho real; a causa exata do corte do início não foi reproduzida.

- 31/12/2026: menu "Qual foi?" (esporte escolhido pela aluna) e botão "Confirmar atividade" no card da atividade alternativa; ícone neutro para atividade sem modalidade. Código pronto (PWA depois do deploy da API); entra nos builds das lojas. Depende da migração 20261231190000.

- 31/12/2026: botão "Confirmar treino e pular feedback" (formulário do treino) e pop-up "Seu feedback melhora seu programa". Código pronto; PWA depois do deploy da API (migração 20261231200000). Entra nos builds das lojas.

## PAINEL CONSOLIDADO (01/01/2027): o que já está pronto para o próximo build e o que falta analisar
Base: build 1.0.9 (Android versionCode 26, iPhone 27, commit 89e9af1). Tudo abaixo está na main depois dele, nada foi para as lojas. Nenhum build novo foi gerado e nenhum será sem ordem de Elton. Antes de disparar, mandar a lista item a item.

### A. PRONTO NO CÓDIGO, ENTRA NO PRÓXIMO BUILD DAS LOJAS (o PWA vale com o deploy)
1. Questionário de retorno: X no canto e botão "Responder mais tarde" visível (28/12, ad3cbf5).
2. Planos visíveis direto em Plano e faturamento (iPhone) e cartão "Sua rotina mudou" legível (28/12, 797f2e6).
3. Tela de Avisos: caixinhas, selecionar todos, excluir selecionados, excluir todos, X e arrastar mais tolerante (28/12, 6903dc7).
4. Figurinhas de ritmo: ritmo por km correto, modo Sem fundo realmente transparente, calorias e FC, Feito x Prescrito mais claro, Gráfico do ritmo removido do seletor (29/12, a3a243e).
5. Rotina aceita hora cheia (14) e o erro diz qual campo falta (30/12, 50dde6f).
6. Arrastar treino trava a rolagem da tela enquanto o dedo segura (30/12, e467cff).
7. Relatório da semana anterior começa recolhido na tela Treinos (30/12, 03fa0ee).
8. Ícone de musculação na figurinha mini em lista e na frente da palavra MUSCULAÇÃO (30/12, 6d6fab3 e 326b4e3).
9. Replay do mapa: durações 45, 60, 90 e 120 s e 1 s parado na largada (31/12, 139896e e a2f9c04).
10. Figurinha mini em pílulas sem fundo transparente de verdade (31/12, 00316ab).
11. Aluna escolhe o esporte da atividade ("Qual foi?") e confirma o card ("Confirmar atividade"); ícone neutro para atividade sem modalidade (31/12, 8f9e9b9). Exige a migração 20261231190000 no deploy da API.
12. "Confirmar treino e pular feedback" acima do card Sono, pop-up "Seu feedback melhora seu programa" e aviso no Telegram quando a aluna pula (01/01, 1a816e2). Exige a migração 20261231200000 no deploy da API. O check-in semanal continua obrigatório.

### B. DEPENDE DE DECISÃO OU DE MATERIAL DE ELTON ANTES DE ENTRAR
- Vídeo de boas-vindas e botão "Apresentação do app": falta o vídeo pronto (MP4 vertical, até uns 30 MB) e a resposta sobre o convite na primeira abertura. Exige player novo (expo-video), logo build novo.
- Envio da figurinha como adesivo direto do Instagram (biblioteca nova, exige build): aguarda Elton dizer como colocou a figurinha no Instagram.

### C. PENDENTE DE DEPLOY (não é build das lojas)
- API: migrações 20261231190000 (esporte escolhido) e 20261231200000 (feedback pulado). Rodam no start do container. Nenhuma foi testada em Postgres real (não há banco local). Aguardando autorização de Elton.
- PWA (panzeri-run-app): novo deploy depois da API para os itens 11 e 12 aparecerem no navegador. Conferir se os deploys anteriores do web (replay, pílulas) terminaram.

### D. PARA ANALISAR (nada decidido, nada alterado)
1. Feedback que "voltou como não feito": causa não confirmada. Hipótese: a primeira gravação falhou (sem conexão ou erro 409 da atividade importada) e o rascunho ficou marcado. Proposta: aviso fixo enquanto houver gravação pendente.
2. Dor em treino com feedback pulado: o campo fica vazio (desconhecido, nunca "sem dor"). Conferir se o check-in semanal cobre dor desses dias.
3. Taxa de pulo do feedback: medir no Observatório depois de algumas semanas.
4. Arrastar treino: decidir o que fazer quando a conciliação com o relógio devolve o treino ao dia da atividade.
5. Treinos curtos de 8 a 9 min contados como corridas separadas e as caminhadas do histórico de 2026 sem modalidade: só corrigir com ordem expressa de Elton.
6. Menu "Qual foi?": existe só no card da atividade alternativa, ainda não nos cards de treino vinculado. Decidir se estende.
7. Migrações e botões novos nunca foram vistos em aparelho real (só código, tipagem e testes).
8. Rascunho não ligado, não commitado: `pattern-signal.ts`, `pattern-text.ts` e `pattern-signal.spec.ts` (regra de padrões de volume). Só entra com ordem de Elton.
9. Preços novos: Elton ainda precisa avisar o Léo para mudar página de vendas e anúncios. Asaas segue congelado (sem vendas novas, só manutenção dos antigos).
10. Frase "depois vc me lembra de fazer isso" (mensagem sobre replay e figurinhas, 31/12) nunca foi esclarecida. Perguntar a Elton o que era.
