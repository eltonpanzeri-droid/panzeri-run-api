# Auditoria técnica — Agente Central de Marketing Panzeri Run

**Agente responsável:** Claude Code (Sonnet 5), sessão de trabalho do repositório `panzeri-run-api`.
**Data de elaboração:** 21/12/2026.
**Escopo desta auditoria:** somente investigação e relatório. Nenhum código, configuração, infraestrutura ou campanha foi alterado, criado ou publicado nesta etapa.

**Limitação de acesso que molda todo este relatório:** esta sessão lê os repositórios de código (`panzeri-run-api` e `Aplicativo Panzeri Intelligence`) e a documentação neles. Ela **não tem acesso de leitura ao EasyPanel, ao Meta Business Suite, ao Google Analytics, ao Google Cloud Console nem a nenhum painel externo** — não consigo confirmar ao vivo se uma variável de ambiente está de fato preenchida em produção, só se o código está pronto para usá-la. Todo item marcado "estado desconhecido" tem esse motivo específico, não falta de busca.

---

## 1. Resumo executivo

O Panzeri Run **não tem hoje nenhuma integração funcional com plataforma de anúncios** (Google Ads, Meta Ads, TikTok Ads, Apple Ads). Isso é fato confirmado por busca no código, não suposição.

O que existe, de fato, é uma base de **leitura e rastreamento** mais madura do que a conversa anterior levava a crer:

- **Meta Conversions API (CAPI) está implementada e com dois pontos de disparo reais** no backend do Panzeri Run (cadastro e primeira compra) — não é só o Pixel do navegador. Estado de produção desconhecido (credenciais não estão no `.env.example`).
- **GA4 acabou de ser corrigido nesta mesma sessão** (eventos de clique não chegavam por incompatibilidade `gtag.js`/Tag Manager — ver seção 5 do `PRONTUARIO.md`, 23/11/2026). Pageview sempre funcionou; os eventos de interação, não.
- Existe um **segundo repositório, "Panzeri Intelligence"**, com conectores de código já escritos (não stubs vazios, com uma exceção) para **Google Analytics Data API** (completo) e **Instagram Graph API de leitura de conteúdo** (completo, só leitura — sem publicar nem impulsionar). O conector de **Meta Ads é um esqueleto vazio** (59 linhas, `TODO`, nunca chamou a API de verdade).
- O Panzeri Intelligence já tem uma **rota `/api/v1/feeds` desenhada explicitamente para alimentar um "futuro MCP"** (frase literal da documentação do projeto) — é a peça mais próxima de uma central de ferramentas para agentes que já existe, mas o MCP em si não foi construído.
- Existe uma rota de **chat com "Léo" já desenhada e documentada, mas desativada** por falta de `ANTHROPIC_API_KEY` em produção — é literalmente o precursor da interface conversacional que esta ordem de trabalho pede, só que apagada, não ligada.
- Nenhuma automação de **criação, pausa ou alteração de campanha** existe em nenhum dos dois repositórios, em nenhuma plataforma.

**Recomendação de uma frase:** a base de leitura (GA4, Instagram, funil interno) está mais pronta do que a de escrita (nenhuma campanha pode ser criada hoje); o trabalho de maior alavancagem antes de qualquer automação de anúncio é credenciar o que já está escrito (GA4, Meta CAPI) e decidir se o `/api/v1/feeds` do Intelligence vira a base do MCP ou se o agente central fala direto com as APIs oficiais.

---

## 2. Inventário das plataformas e integrações

| Plataforma | Conta configurada | Integração (API/MCP) | Permissões solicitadas | Concedidas | Credenciais | Onde ficam | Testada | Classificação |
|---|---|---|---|---|---|---|---|---|
| Meta Business Suite / Ads Manager | Desconhecido | Nenhuma | Desconhecido | Desconhecido | Nenhuma no código | — | Não | **Não iniciada** |
| Meta Marketing API (criar/gerenciar campanhas) | Desconhecido | Esqueleto vazio (`meta-ads.ts`, Intelligence) | Nenhuma (token comentado no `.env.example`) | Não | `META_ACCESS_TOKEN`/`META_AD_ACCOUNT_ID` — comentados, nunca preenchidos | `.env.example` do Intelligence (comentado) | Não (`sync()` sempre retorna 0) | **Solicitada no código, não configurada** |
| Meta Conversions API (server-side) | N/A (usa o Pixel) | **Implementada** (`apps/api/src/meta/meta-capi.service.ts`) | Token de sistema do Pixel | **Estado desconhecido** | `META_PIXEL_ID`, `META_ACCESS_TOKEN`, `META_TEST_EVENT_CODE` — **ausentes do `.env.example`**, não há como saber se estão no EasyPanel | EasyPanel (se existirem) | Estado desconhecido — código faz no-op silencioso sem as duas variáveis | **Configurada no código; estado de produção desconhecido** |
| Meta Pixel (navegador) | Sim — ID `1019622314418918` fixo no código | Script client-side | — | — | ID não é segredo, está hardcoded em `landing-page.ts` | Código-fonte | Sim, PageView dispara | **Funcional (só PageView client-side)** |
| Instagram Content Intelligence (leitura de posts/insights) | Sim — IDs reais no `.env.example` do Intelligence | **Implementada** (`src/connectors/instagram.ts`, 509 linhas) — só leitura (`GET /media`, `GET /{id}/insights`) | OAuth com renovação automática via `/health` | Estado desconhecido (depende do token estar válido em produção) | `META_INSTAGRAM_ACCESS_TOKEN` ou OAuth automático | EasyPanel do Intelligence | Há rota de diagnóstico dedicada (`/api/diagnostics/meta-discovery`), resultado do último teste desconhecido | **Configurada, teste de produção desconhecido** |
| Facebook (publicação orgânica) | — | Nenhuma | — | — | — | — | — | **Não iniciada** |
| Google Ads / Google Ads API | — | Nenhuma | — | — | — | — | — | **Não iniciada** |
| YouTube / YouTube Data API | — | Nenhuma | — | — | — | — | — | **Não iniciada** |
| TikTok / Ads Manager / Marketing API / Content Posting API | — | Nenhuma | — | — | — | — | — | **Não iniciada** |
| Apple Ads / Apple Ads API | — | Nenhuma | — | — | — | — | — | **Não iniciada** |
| App Store Connect (console) | Sim, uso manual | Nenhuma API automatizada encontrada | — | — | — | — | Builds enviados manualmente (ver `PRONTUARIO.md`) | **Não iniciada (uso só manual)** |
| App Store Connect API | — | Nenhuma | — | — | — | — | — | **Não iniciada** |
| Google Play Console | Sim, uso manual | Nenhuma API automatizada encontrada | — | — | — | — | Builds enviados manualmente | **Não iniciada (uso só manual)** |
| Google Play Developer API | — | Nenhuma | — | — | — | — | — | **Não iniciada** |
| Google Analytics 4 (propriedade) | Sim — `10046174945` (visto na tela por Elton nesta sessão, em turno anterior) | Rastreamento client-side via `gtag.js` | — | — | Measurement ID no código | `landing-page.ts` | **Sim** — corrigido e validado localmente nesta sessão (23/11/2026) | **Funcional (client-side), corrigido hoje** |
| Google Analytics Data API (leitura programática) | — | **Implementada** (`src/connectors/ga4.ts`, Intelligence, 242 linhas, usa `@google-analytics/data` oficial) | Conta de serviço Google Cloud | Estado desconhecido | `GA4_PROPERTY_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON` — **comentados/vazios no `.env.example`, marcados "(futuro)"** | EasyPanel do Intelligence, se existirem | Há rota `/api/admin/validate-ga4` e `/api/diagnostics/ga4-connection` dedicadas — resultado do último teste desconhecido | **Código pronto; aguardando credenciais** |
| Google Tag Manager | — | **Não existe** — o site usa `gtag.js` direto | — | — | — | — | — | **Não iniciada** (decisão de arquitetura, não lacuna) |
| Microsoft Clarity | Sim — ID `yibnn0x7im` fixo no código | Script próprio, não depende do `dataLayer` | — | — | ID não é segredo | `landing-page.ts` | Funciona de forma independente (gravação passiva) | **Funcional** |
| Asaas | Sim | **Implementada** — webhook + API REST | — | Sim | `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN` | EasyPanel do Panzeri Run | Sim, em produção, é o meio de cobrança real | **Funcional e testada** |
| RevenueCat (IAP Apple/Google) | Sim | Webhook + API REST | — | Sim | `REVENUECAT_WEBHOOK_SECRET`, `REVENUECAT_SECRET_API_KEY` | EasyPanel | Sim, incidente real documentado (09/11/2026, compra de teste do Google tratada como real) | **Funcional e testada** |
| Backend/BD do Panzeri Run | Sim | Interno | — | — | — | EasyPanel | Sim | **Funcional e testada** |

---

## 3. Matriz de capacidades operacionais

| Capacidade | Plataforma | Integração usada | Permissão necessária | Estado atual | Evidência |
|---|---|---|---|---|---|
| Criar campanha publicitária | Qualquer | Nenhuma | — | **Não implementado** | Busca por `createCampaign`/`campaigns` com método POST: nenhum resultado em nenhum dos dois repositórios |
| Criar conjunto/grupo de anúncios | Qualquer | Nenhuma | — | **Não implementado** | idem |
| Criar anúncio | Qualquer | Nenhuma | — | **Não implementado** | idem |
| Publicar campanha | Qualquer | Nenhuma | — | **Não implementado** | idem |
| Promover publicação existente | Meta/Instagram | Nenhuma (conector só lê) | `ads_management` (não solicitado) | **Não implementado** | `instagram.ts` só chama `GET /media` e `GET /insights`, nunca POST |
| Publicar conteúdo orgânico | Instagram/Facebook | Nenhuma | — | **Não implementado** | idem |
| Selecionar objetivo de campanha | — | — | — | **Não implementado** | — |
| Configurar público/segmentação | — | — | — | **Não implementado** | — |
| Configurar posicionamento | — | — | — | **Não implementado** | — |
| Configurar orçamento/duração | — | — | — | **Não implementado** | — |
| Alterar campanha existente | — | — | — | **Não implementado** | — |
| Pausar/reativar campanha | — | — | — | **Não implementado** | — |
| Consultar gastos | Meta Ads | `meta-ads.ts` (esqueleto) | `read_ads_dataset_quality` (planejado, não obtido) | **Não implementado** (`sync()` sempre retorna 0) | `src/connectors/meta-ads.ts:9-38` |
| Consultar impressões/alcance | Instagram (conteúdo orgânico) | `instagram.ts` | OAuth concedido | **Implementado para posts orgânicos; não para anúncios** | `src/connectors/instagram.ts:146` (`/insights` por mídia) |
| Consultar cliques/conversões (site) | GA4 | `gtag.js` (site) + `ga4.ts` (API, aguardando credencial) | — | **Site: sim, corrigido hoje. API programática: código pronto, credencial pendente** | `landing/script.ts`, `src/connectors/ga4.ts` |
| Consultar custo por aquisição (CAC) | — | — | — | **Não calculável hoje** — falta gasto de anúncio (nenhuma plataforma de ads conectada); receita existe (Asaas/RevenueCat) | `HISTORICO-TECNICO.md`: "Campo `adSpend` NÃO vem do Panzeri Run — vem do Meta Ads (conector futuro)" |
| Consultar instalações de app | — | Nenhuma integração de atribuição de instalação (SDK de mobile attribution) encontrada | — | **Não implementado** | Nenhum SDK tipo AppsFlyer/Adjust/Branch encontrado em nenhum dos dois repositórios |
| Consultar assinaturas | Panzeri Run / RevenueCat / Asaas | Interna | — | **Funcional** | `billing.service.ts`, `/leo/daily-summary` |
| Criar campanha de remarketing | — | — | — | **Não implementado** | — |
| Gerenciar públicos personalizados | — | — | — | **Não implementado** | — |
| Enviar imagem/vídeo a uma plataforma de ads | — | — | — | **Não implementado** | — |

---

## 4. Projetos anteriores e componentes reaproveitáveis

### 4.1 Panzeri Intelligence (`Aplicativo Panzeri Intelligence`, repositório próprio no GitHub)
- **Objetivo original:** painel de BI interno (receita, funil, atribuição), não um agente de marketing.
- **Tecnologias:** Next.js 14, Prisma + PostgreSQL próprio, `node-cron` para job diário às 04:00, Docker.
- **Funcionalidades implementadas:** funil de aquisição (pré-clique/pós-clique), resumo comercial diário, conector GA4 (completo, sem credencial), conector Instagram (completo, leitura), conector Meta Ads (vazio), conector interno do Panzeri Run (`panzeri-run.ts`, consome `/leo/*`).
- **Estado atual:** em produção (domínio próprio `intelligence.eltonpanzeripersonal.com.br`, confirmado por histórico técnico de 11/11/2026 citando push e resposta HTTP 200).
- **Reaproveitável, independente de qualquer interface visual:**
  - O conector GA4 (`src/connectors/ga4.ts`) — só falta credencial.
  - O conector Instagram de leitura (`src/connectors/instagram.ts`) — já funcional para métricas de conteúdo orgânico.
  - O padrão de ingestão genérica `/api/v1/feeds` (linha, segmento, métrica, valor) — serve para qualquer plataforma nova sem redesenhar schema.
  - O job diário agendado (`node-cron`) e o padrão `connectorStatus` (tabela que registra `not_connected`/erro por conector) — infraestrutura de monitoramento de integrações já pronta.
  - A rota de chat `/api/chat` — desenhada, desativada, precisa só de `ANTHROPIC_API_KEY` e reativação.
- **Motivo de itens não estarem prontos:** documentado no próprio código como "aguardando credenciais", não abandono técnico.
- **Redundante/obsoleto:** nenhum encontrado — é o único painel de BI ativo.

### 4.2 Outras tentativas
Não foi encontrado nenhum outro projeto de dashboard/BI/tráfego pago nos diretórios acessíveis a esta sessão (`GitHub/panzeri-run-api`, `Aplicativo Panzeri Intelligence`, pastas de `Documentos`). Se existir algo em outra máquina, conta de nuvem ou repositório não clonado aqui, esta auditoria não tem como vê-lo — marcar como **recurso ao qual não tenho acesso**, não como "não existe".

---

## 5. Rastreamento da landing page

Domínio oficial: `eltonpanzeripersonal.com.br` (API `panzeri-run-api`, arquivo `apps/api/src/landing-page.ts`).

| Evento | Nome técnico | Onde dispara | Para onde vai | Evidência de funcionamento |
|---|---|---|---|---|
| Visualização de página | `gtag('config', ...)` automático | Carregamento da página | GA4 | Sim — nunca quebrou |
| Clique App Store | `store_apple_click` | `landing/script.ts` | GA4 (via `gtag`), funil interno (`/analytics/event`) | **Sim, corrigido e validado nesta sessão (23/11)** |
| Clique Google Play | `store_play_click` | idem | idem | idem |
| Clique CTA (topo/hero/fixo) | `header_cta_click`, `hero_cta_click`, `sticky_cta_click` | idem | idem | Sim |
| Abertura do modal de loja | `store_modal_open` | idem | GA4 | Sim |
| Play de vídeo depoimento | `testimonial_video_play` | idem | GA4 + funil interno | Sim |
| Abertura de pergunta do FAQ | `faq_open` | idem | GA4 | Sim |
| Visualização de seção (scroll) | `data-track-view` por seção (`hero_view`, `comparison_view` etc.) | `IntersectionObserver` | GA4 | Sim, mecanismo inalterado nesta correção |
| Cadastro concluído | Evento Meta CAPI `CompleteRegistration` (nome exato não visto no trecho lido) | `auth.service.ts:122` (exceto cadastro vindo do app iPhone, que é ignorado de propósito) | Meta (server-side) | Estado de produção desconhecido (credencial) |
| Primeira compra | Evento Meta CAPI `Purchase` | `billing.service.ts:1330`, só na primeira transação | Meta (server-side) | Estado de produção desconhecido |
| Clique em botão de loja (contagem redundante) | rota `/ir/:destino` | `app.controller.ts` | Funil interno do Panzeri Run | Sim, documentado (commit "Conta cliques em links que vão direto pras lojas") |

**Não encontrado:** pixel ou evento do TikTok, conversão do Google Ads, qualquer coisa do "Renascer" ou de outro produto misturada nesta landing — o nome `eltonpanzeripersonal.com.br` e o conteúdo são exclusivamente do Panzeri Run.

**Inconsistência real encontrada e corrigida nesta sessão:** até 23/11/2026, todo evento customizado listado acima (exceto o pageview) era descartado silenciosamente — ver `PRONTUARIO.md`, entrada de 23/11/2026 (noite), causa raiz documentada em detalhe.

**Pendência conhecida, fora de escopo desta auditoria:** a opção "acessar pela versão web" foi removida da landing em 23/11/2026 por pedido de Elton — todo tráfego da landing hoje só pode ir para as duas lojas, o que simplifica (mas também limita) a atribuição de conversão citada na seção 7.

---

## 6. Atribuição comercial e conversões

| Elo da cadeia | Hoje é possível relacionar? | Como |
|---|---|---|
| Plataforma de publicidade → campanha → anúncio | Não | Nenhuma plataforma de ads conectada |
| Clique → visita à landing | Parcial | UTM capturado em `sessionStorage` (`panzeri_attribution`), mas só sobrevive dentro do mesmo navegador/sessão |
| Visita → cadastro | Sim | `journeyId` persistente (`localStorage`), eventos `landing_view`/`landing_cta_click` no funil interno |
| Cadastro → instalação do app | Não | Sem SDK de atribuição mobile (nenhum AppsFlyer/Adjust/Branch encontrado); clique em botão de loja é contado, instalação real não |
| Instalação → primeira assinatura | Parcial | `first_plan_generated` é o gate real de "virou aluno" (documentado em memória), mas não há elo técnico entre "a pessoa que clicou X" e "a pessoa que instalou e abriu o app pela primeira vez" sem um SDK de atribuição |
| Primeira assinatura → renovação/cancelamento | Sim | Asaas + RevenueCat alimentam o backend do Panzeri Run |
| Receita → canal de origem | Não, de forma confiável | Sem gasto de anúncio nem instalação atribuída, não há como fechar o ciclo campanha→receita |

**Indicadores calculáveis hoje com dados reais:**
- Receita total, receita por provedor (Asaas/RevenueCat), número de matrículas, taxa de conversão cadastro→checkout→pagamento (dentro do site), retenção/churn (se calculado a partir de `SubscriptionStatus` — não verificado nesta auditoria, fora do escopo de arquivos lidos).

**Indicadores que dependem de dado que ainda não existe:**
- CAC por plataforma/campanha/anúncio, ROAS, LTV vs. CAC, prazo de recuperação do CAC — **todos dependem de gasto de anúncio, que não é capturado em lugar nenhum hoje.**

**Atribuição de instalação mobile (pergunta explícita da ordem):** não encontrada nenhuma integração com mecanismo de atribuição de instalação da Apple (SKAdNetwork/AdServices) nem do Android (Install Referrer é só parcialmente usado — a rota `/ir/play` do Panzeri Run já embute o parâmetro `referrer` da Play Store no redirecionamento, mas não há leitura desse referrer de volta no app após a instalação, não confirmada nesta auditoria).

---

## 7. Infraestrutura existente

| Item | Estado | Evidência |
|---|---|---|
| Servidor/hospedagem | EasyPanel (confirmado por memória e `.env.example`: URLs `*.easypanel.host`) | `POLAR_REDIRECT_URI`, `WAHOO_REDIRECT_URI` apontam para `agenteselton-panzeri-run-api.hbljgk.easypanel.host` |
| Repositórios GitHub | Dois: `eltonpanzeri-droid/panzeri-run-api` e `eltonpanzeri-droid/Aplicativo-Panzeri-Intelligence` | `git remote -v` em ambos |
| Backend | NestJS (`panzeri-run-api`), Next.js (`Panzeri Intelligence`) | `package.json` de cada |
| Bancos de dados | Dois PostgreSQL separados (um por projeto, "o Intelligence nunca escreve no Panzeri Run" — regra documentada) | `SOLICITACAO_CLAUDINHO.md` |
| Automação/agendador | `node-cron` (job diário 04h no Intelligence); crons internos do Panzeri Run (sync de pagamento, backup) | `package.json` do Intelligence, memória |
| Webhooks | Asaas, RevenueCat, Resend, Strava, Zepp, Garmin | `.env.example` do Panzeri Run |
| Fila de processamento | `PROVIDER_HUB_WORKER_ENABLED` (Zepp) — fila de eventos de provedor de relógio, não de marketing | `.env.example` |
| Gerenciamento de segredos | Variáveis de ambiente no EasyPanel, nunca em código (regra explícita em `.env.example` e CLAUDE.md) | — |
| Backup | Cloudflare R2, criptografado AES-256-GCM, retenção 14 dias | `.env.example`, memória |
| Monitoramento | Avisos via Telegram (bot próprio) para erros/eventos de negócio | `.env.example`, uso extenso em `billing.service.ts` etc. |
| Ambiente de teste vs. produção | Asaas tem `ASAAS_SANDBOX`; não há ambiente de teste separado para GA4/Meta | `.env.example` |
| Custos recorrentes conhecidos | Não verificável nesta auditoria (sem acesso a faturas/painéis) | **Recurso ao qual não tenho acesso** |

**Estrutura que já funciona como embrião de central de ferramentas:** o `/api/v1/*` do Panzeri Intelligence (`feeds`, `platforms`, `questions`) — autenticado por `NEX_READ_TOKEN` (leitura) e `INTELLIGENCE_ADMIN_TOKEN` (escrita/admin), com a frase explícita no próprio projeto: *"Esses contratos também podem ser consumidos por um futuro MCP."* Isso é plano documentado, não implementação — o servidor MCP em si não existe.

---

## 8. Comunicação com agentes externos

| Agente | Acesso hoje | Como |
|---|---|---|
| Claude Code (esta sessão) | Leitura/escrita de arquivo local + `git`/`bash` nos dois repositórios clonados na máquina de Elton; GitHub Desktop para push (manual, Elton clica) | Acesso de sistema de arquivos, não API |
| Claude Desktop/outros agentes Claude | Mesma máquina, mesmo acesso de arquivo, se configurados | Não testado nesta auditoria |
| ChatGPT | Nenhum acesso direto a este repositório (confirmado por memória: Elton recusou explicitamente dar acesso ao GitHub pro ChatGPT em sessão anterior) | Troca de arquivos/ordens via pasta-ponte local ("Ponte Dra Elaine x Agente Leo") |
| "Léo" (persona de chat dentro do Panzeri Intelligence) | **Desativado** — rota existe, retorna 503 | `src/app/api/chat/route.ts` |
| Qualquer MCP server expondo o Panzeri Run ou o Intelligence | **Não existe** | Busca por `@modelcontextprotocol`/`mcp-server` no `package.json` de ambos os projetos: nenhum resultado |

**Não presumir:** nenhum agente, incluindo este, tem hoje uma ferramenta que "crie uma campanha" ou "publique um anúncio" em qualquer plataforma — essa capacidade não existe em nenhum lugar do código auditado, só na documentação de intenção (`SOLICITACAO_CLAUDINHO.md`, comentários "futuro conector", "aguardando credenciais").

**Registro de ações executadas por agente:** não encontrado nenhum log dedicado a "o que um agente de IA fez" — os logs existentes (Telegram, `connectorStatus`) são de eventos de negócio/integração, não de auditoria de ações de agente.

**Controle de permissão por agente:** não existe granularidade por agente — os tokens existentes (`NEX_READ_TOKEN`, `INTELLIGENCE_ADMIN_TOKEN`, `PANZERI_RUN_INTERNAL_TOKEN`, `CLAUDE_TOOLING_API_KEY`) são por *serviço*, não por *agente de IA específico*.

---

## 9. Biblioteca de materiais comerciais

| Material | Local | Formato | Observação |
|---|---|---|---|
| Logo oficial / identidade visual | Skill `marca-panzeri-run` (Claude) + arquivo original citado em memória (14/12/2026) | — | Há regra explícita: usar o arquivo original, não recriar |
| Fotos reais de alunos (depoimentos) | `apps/api/public/landing2/*.jpg` | JPEG, comprimidos | Tratados (nomes/telefones borrados), usados na landing |
| Vídeos de depoimento | `apps/api/public/landing2/videos/*.mp4` | MP4, comprimidos via ffmpeg | 7 vídeos, todos já distribuídos na landing |
| Mockups de tela do app | `apps/api/public/landing2/mockup-*.jpg` | JPEG | Capturas reais do app, não ilustração |
| Textos comerciais / copy da landing | `apps/api/src/landing-page.ts` | Template string TS | Única fonte de verdade do texto ao vivo |
| Preço | `apps/api/src/landing/data.ts` (`WEB_PRICE`, `CHECKOUT_URL`) | — | — |
| Pasta-ponte com ChatGPT | `GitHub/Ponte Dra Elaine x Agente Leo` | Markdown + imagens | Usada para trocar ordens e artefatos sem dar acesso ao repositório |
| Histórico de campanhas de anúncio | **Não encontrado** | — | Nenhum histórico de campanha paga foi localizado em nenhum dos dois repositórios |

**Fonte oficial centralizada:** não existe hoje uma pasta/serviço único "fonte da verdade" para todos os materiais — estão espalhados entre o repositório do Panzeri Run (imagens/vídeos/textos ao vivo) e a pasta-ponte local (materiais em trânsito/tratamento).

---

## 10. Segurança e autonomia financeira

| Mecanismo | Existe? | Evidência |
|---|---|---|
| Limite de orçamento de campanha | Não (não há campanha) | — |
| Controle de gasto por plataforma | Não | — |
| Aprovação antes de publicar | Sim, como **prática operacional geral do Claude Code** (nunca commit/push/deploy automático, nunca ação financeira direta) — não é um mecanismo de marketing específico | CLAUDE.md |
| Aprovação antes de subir orçamento | Não aplicável ainda | — |
| Pausa de emergência | Não aplicável ainda | — |
| Registro de alterações | Parcial — `PRONTUARIO.md` registra mudanças de código; não existe registro de ações de campanha (porque não existem campanhas) | — |
| Auditoria de ações | Parcial, só no nível de código/commit (git) | — |
| Prevenção de campanha duplicada | Não aplicável ainda | — |
| Controle de acesso | Tokens por serviço (ver seção 8), não por campanha/orçamento | — |
| Proteção de credenciais | Sim como prática — nunca em código, só em variável de ambiente no EasyPanel; uma decisão aceita de risco já existe (Garmin, 08/11/2026: segredos ficaram expostos num ponto, Elton decidiu não trocar, risco aceito e registrado) | memória |
| Revogação de permissões | Existe para integrações de relógio (ex: desconexão Strava com revogação) — não existe equivalente para ads, porque não há nenhuma conectada | código de `strava`/`garmin` |

**Nenhuma credencial, chave, token ou segredo é citado por valor neste relatório** — só existência, propósito e localização (variável de ambiente, nome do arquivo), conforme pedido.

---

## 11. Custos e dependências

| Categoria | Conhecido nesta auditoria? | Detalhe |
|---|---|---|
| Hospedagem (EasyPanel) | Não verificável sem acesso ao painel | **Recurso ao qual não tenho acesso** |
| APIs pagas já em uso | Parcial | Anthropic (geração de treino, custo por token — já otimizado, ver memória "Custo/cache da geração"), Resend (e-mail), Asaas (taxa por transação, modelo padrão da plataforma) |
| Serviços externos | Parcial | Cloudflare R2 (backup), RevenueCat (taxa sobre receita de IAP, modelo padrão) |
| Modelos de IA | Sim | Anthropic (`ANTHROPIC_API_KEY`) é a única IA em uso ativo hoje; `ANTHROPIC_API_KEY` do Intelligence está comentada/não ativada |
| Automações | Sem custo adicional identificado além do já listado | — |
| Investimento em publicidade | **Desconhecido** — não há registro de gasto de anúncio em nenhum dos dois bancos de dados auditados | — |

**Oportunidade de reaproveitamento mais clara:** o conector GA4 do Intelligence já paga (em tempo de desenvolvimento) o custo de integração — falta só credenciar. Ativar a chave do Google Cloud custa a configuração de uma conta de serviço, não desenvolvimento novo.

---

## 12. Pendências e bloqueios

1. **Confirmar em produção** (só Elton consegue, via EasyPanel): `META_PIXEL_ID`/`META_ACCESS_TOKEN`/`META_TEST_EVENT_CODE` para o CAPI do Panzeri Run; `GA4_PROPERTY_ID`/`GOOGLE_SERVICE_ACCOUNT_JSON` para o conector GA4 do Intelligence; `META_INSTAGRAM_ACCESS_TOKEN` válido para o Instagram.
2. **Decidir arquitetura:** o `/api/v1/feeds` do Intelligence vira a base do "futuro MCP" citado na própria documentação, ou o agente central fala direto com as APIs oficiais (Meta Marketing API, Google Ads API etc.) sem passar pelo Intelligence?
3. **Nenhuma integração de ads existe para nenhuma plataforma** — toda a seção "criar/pausar/alterar campanha" é trabalho novo, não ativação de algo pronto.
4. **Sem atribuição de instalação mobile** — CAC e ROAS reais não são calculáveis até isso existir.
5. **Rota de chat "Léo" desativada** — reativação é pré-requisito óbvio se a interface conversacional for construída dentro do Intelligence em vez de direto no Claude/ChatGPT.
6. **Custos de publicidade não rastreados** em nenhum banco de dados auditado.

---

## 13. Evidências técnicas (arquivos citados)

- `apps/api/src/meta/meta-capi.service.ts` — Meta CAPI, implementação completa.
- `apps/api/src/auth/auth.service.ts:122` — disparo de `CompleteRegistration`.
- `apps/api/src/billing/billing.service.ts:1330` — disparo de `Purchase`.
- `apps/api/src/landing-page.ts` — Pixel, Clarity, GA4 (tags de cabeçalho).
- `apps/api/src/landing/script.ts` — todos os eventos de interação da landing.
- `apps/api/src/funnel/`, `apps/api/src/leo/` — funil interno e API de leitura para o Intelligence.
- `apps/api/.env.example` — inventário completo de toda credencial configurável do Panzeri Run.
- `Aplicativo Panzeri Intelligence/.env.example` — idem, incluindo blocos comentados "(futuro)".
- `Aplicativo Panzeri Intelligence/src/connectors/ga4.ts`, `instagram.ts`, `meta-ads.ts`, `panzeri-run.ts`.
- `Aplicativo Panzeri Intelligence/src/app/api/chat/route.ts` — chat desativado.
- `Aplicativo Panzeri Intelligence/VISUALIZAR-2.0.md` — documentação do `/api/v1/feeds` e menção ao "futuro MCP".
- `Aplicativo Panzeri Intelligence/SOLICITACAO_CLAUDINHO.md` — contrato formal entre os dois sistemas.
- `PRONTUARIO.md` (panzeri-run-api), entrada de 23/11/2026 — incidente e correção do GA4.

---

## 14. Recomendações preliminares

Estas são hipóteses de engenheiro, não ordem de implementação — cabe ao ChatGPT consolidar a arquitetura definitiva, conforme pedido.

1. **Credenciar antes de construir.** GA4 Data API e Meta CAPI já têm código pronto; ativá-los é configuração, não desenvolvimento. É o menor esforço com maior ganho de visibilidade imediata.
2. **Decidir o destino do `/api/v1/feeds`** antes de desenhar o MCP — construir em cima dele ou ao lado dele muda toda a arquitetura de dados.
3. **Tratar "criar/gerenciar campanha" como trabalho 100% novo**, com escopo e custo próprios — não há nenhum atalho herdado de tentativa anterior.
4. **Resolver atribuição de instalação mobile é pré-requisito para qualquer CAC/ROAS real** — sem isso, qualquer número de retorno de campanha será estimativa, não fato.
5. **Reavaliar a rota de chat "Léo" desativada** antes de desenhar uma interface conversacional do zero — pode já ser 80% do caminho.
