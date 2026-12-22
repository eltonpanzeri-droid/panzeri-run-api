# AUDITORIA MARKETING PANZERI RUN — CLAUDE (Claudinho)

- **Agente responsável:** Claude (Claude Code, modelo Sonnet 5.5), engenheiro do Panzeri Run.
- **Data:** 21/12/2026.
- **Natureza:** somente leitura. Nada foi alterado no código existente, na infraestrutura ou em contas; nenhuma permissão nova foi pedida; nenhuma campanha criada; nenhum painel de plataforma foi aberto. Nenhum segredo aparece aqui: só nome de variável, local e finalidade.
- **Como ler as marcações:** **[FATO]** conferido agora em arquivo/código. **[DOC]** está documentado (PRONTUARIO, conversas), mas não conferi na plataforma. **[HIP]** hipótese. **[DESC]** desconhecido. **[SEM ACESSO]** recurso que eu não tenho como ver daqui.

---

## 1. Resumo executivo

1. **Hoje o Panzeri Run NÃO consegue criar, alterar, pausar nem consultar campanhas pagas em nenhuma plataforma.** Não existe código de escrita ou leitura de anúncios em nenhum repositório. O único conector de anúncios que já foi escrito (Meta Ads, no projeto Panzeri Intelligence) é um esqueleto com "TODO" e status "aguardando credenciais" **[FATO]**.
2. **O que funciona de verdade (por código):**
   - Rastreamento da landing: GA4 (`gtag.js`), Meta Pixel e Microsoft Clarity **[FATO no código; funcionamento em produção DOC]**.
   - Funil próprio (`FunnelEvent`) com `journeyId`, UTMs, `fbclid`, `gclid` **[FATO]**.
   - Meta Conversions API pelo servidor, só 2 eventos: `CompleteRegistration` e `Purchase` **[FATO no código]**.
   - Cobrança pelo Asaas e assinaturas das lojas pelo RevenueCat, com consulta direta à Apple **[FATO no código]**.
   - Endpoints de leitura `/leo/*` para um agente externo **[FATO]**.
3. **O maior buraco para a meta do agente é a atribuição de instalação e compra nas lojas.** Desde 23/11/2026 a landing leva só às lojas (acesso pela web foi removido). Não há SDK de atribuição (AppsFlyer, Adjust, Branch etc.), nem Install Referrer, nem Apple AdServices no aplicativo **[FATO]**. O UTM morre no clique da loja: quem instala e assina pela loja chega ao banco sem origem. Portanto CAC por campanha/anúncio/plataforma hoje **não é calculável com dado real** para o canal das lojas.
4. **Já existe uma "central de ferramentas" embrionária:** a API do Panzeri Run (NestJS, no EasyPanel) com autenticação por token interno nos endpoints `/leo/*` (somente leitura), mais o projeto separado **Panzeri Intelligence** (Next.js + PostgreSQL próprios, no EasyPanel), que já tem coletores de GA4 e Instagram e um receptor `POST /api/v1/feeds`. **Nenhum servidor MCP existe** em nenhum dos dois **[FATO]**.
5. **Nenhuma conta de anúncios (Meta, Google, TikTok, Apple) tem integração por API testada.** Existência das contas, permissões concedidas e tokens de anúncios: **[DESC / SEM ACESSO]**. A única evidência: em 22/09/2026 o token Meta que Elton tinha era "só para Instagram", sem permissão de anúncios **[DOC]**.
6. **Não existe nenhum controle financeiro para anúncios** (limite, aprovação, pausa emergencial, registro de ações de anúncios), porque ainda não existe operação de anúncios **[FATO]**.
7. **Dois agentes externos já fizeram trabalho de marketing/tráfego** (conversas "Léo agente de tráfego" no Claude e "Ted Gestor de Tráfego" no Codex). Eu li a primeira; o conteúdo da segunda **não consegui ler** (arquivo recompactado) **[SEM ACESSO]**.

---

## 2. Inventário das plataformas e integrações

Legenda de estado: Funcional e testada / Configurada, mas não testada / Parcialmente funcional / Aguardando aprovação / Solicitada, mas não configurada / Não iniciada / Descontinuada / Estado desconhecido.

| # | Plataforma | Estado | Evidência e observações |
|---|---|---|---|
| 1 | **Meta Business Suite** | Estado desconhecido | Nenhuma referência em código. Conta existe pelo menos para Página/Instagram (Intelligence usa `META_FACEBOOK_PAGE_ID`) **[DOC]**. |
| 2 | **Meta Ads Manager / conta de anúncios** | Solicitada, mas não configurada | Intelligence: `connectors/meta-ads.ts` é esqueleto ("AGUARDANDO CREDENCIAIS", TODO) e espera `META_AD_ACCOUNT_ID` + `META_ACCESS_TOKEN` **[FATO]**. Se existe conta de anúncios com histórico: **[DESC]**. |
| 3 | **Facebook** | Estado desconhecido | Só aparece como Página ligada ao Instagram **[DOC]**. |
| 4 | **Instagram (conteúdo orgânico, leitura)** | Parcialmente funcional | Intelligence tem coletor completo (mídia, Reels, Stories, insights) e fluxo OAuth próprio **[FATO no código]**. Em 19–22/09 o painel mostrava "Não autorizado" no OAuth e o token de longa duração expira em ~60 dias; usava `META_INSTAGRAM_ACCESS_TOKEN` como alternativa **[DOC]**. Estado atual: **[DESC]**. |
| 5 | **Meta Marketing API** | Não iniciada (para anúncios) | Nenhuma chamada a `/insights`, `/campaigns`, `/adsets`, `/ads` em nenhum código **[FATO]**. |
| 6 | **MCP oficial da Meta para anúncios** | Não iniciada | Nenhuma configuração MCP em Claude Code, Claude Desktop (arquivo inexistente) ou Codex (só `node_repl`) **[FATO]**. |
| 7 | **Meta Pixel (navegador)** | Configurada (código); funcionamento DOC | Landing inicializa `fbq('init', …)` e dispara `PageView` **[FATO]**. App web tem `mobile/src/meta.ts`, mas **não é mais chamado** desde o incidente de 16/09 **[DOC, PRONTUARIO ~l.4287]**. |
| 8 | **Meta Conversions API (CAPI)** | Configurada, não comprovadamente testada | `MetaCapiService`; variáveis `META_PIXEL_ID`, `META_ACCESS_TOKEN`, `META_TEST_EVENT_CODE`. Elton informou em 17/09 que configurou as variáveis no EasyPanel **[DOC]**. **Não achei registro de validação em "Eventos de teste" nem de resultado real** **[DESC]**. Falhas só viram `warn` em log (não há alerta) **[FATO]**. |
| 9 | **Google Ads / Google Ads API** | Não iniciada | Zero referências em código, env, docs de implementação **[FATO]**. Aparece só como "Planejado" na tela do Intelligence **[DOC]**. Existe captura de `gclid` (UTM/gclid na landing e no cadastro) **[FATO]**. Não há conversão de Google Ads instalada na landing **[FATO]**. |
| 10 | **YouTube / YouTube Data API** | Não iniciada | Nenhuma referência. Depoimentos em vídeo na landing são arquivos próprios (`.mp4`), não YouTube **[FATO]**. |
| 11 | **TikTok / Ads Manager / Marketing API / Content Posting API** | Não iniciada | Nenhuma integração. Citado só como conector futuro na especificação do Léo (17/09) **[DOC]**. Sem TikTok Pixel nem Events API na landing **[FATO]**. |
| 12 | **Apple Ads / Apple Ads API** | Não iniciada | Nenhuma referência. Sem AdServices/atribuição da Apple no app **[FATO]**. |
| 13 | **App Store Connect (site)** | Estado desconhecido (conta existe) | Usada para publicar e revisar o app **[DOC]**. |
| 14 | **App Store Connect API** | Não iniciada (análises) | Existe **outra** chave Apple: **App Store Server API "In-App Purchase"** (`apple-store-status.ts`) só para confirmar vigência de assinatura. Variáveis `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_PRIVATE_KEY`, `APPLE_BUNDLE_ID` **[FATO no código]**. Não usa a API de relatórios (downloads, impressões, páginas de produto) **[FATO]**. |
| 15 | **Google Play Console / Developer API** | Estado desconhecido (conta existe) | Nenhum cliente da Google Play Developer API no código **[FATO]** (só link da loja). Estatísticas de downloads/visitantes aparecem apenas como contrato futuro do Intelligence (`platforms.ts`) **[FATO]**. |
| 16 | **Google Analytics 4** | Funcional (coleta); leitura via API só no Intelligence | Propriedade com ID de medição público `G-ZJXHZVSDL8` na landing e no app web **[FATO]**. Eventos da landing foram corrigidos em 23/11 (`gtag('event')`; antes `dataLayer.push` era ignorado) **[FATO/DOC]**. Intelligence tem coletor da GA4 Data API com conta de serviço (`GA4_PROPERTY_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON`); em 21/09 dependia de Elton criar a conta de serviço **[DOC]**. Se isso foi feito: **[DESC]**. |
| 17 | **Google Analytics Data API** | Parcialmente funcional (código pronto; ativação DESC) | `Intelligence/src/connectors/ga4.ts` usa `BetaAnalyticsDataClient` **[FATO]**. |
| 18 | **Google Tag Manager** | Não usado | A landing usa `gtag.js` direto, sem GTM; foi a causa do erro de eventos em 23/11 **[FATO]**. Nenhum contêiner GTM no repositório **[FATO]**. |
| 19 | **Microsoft Clarity** | Configurada | Script na landing (projeto `yibnn0x7im`) **[FATO]**. Os eventos de loja foram corrigidos para GA4; se o Clarity precisa do mesmo ajuste foi pergunta de Elton em 23/11 **[DOC]**, sem resposta registrada que eu tenha achado **[DESC]**. Não há integração por API com o Clarity **[FATO]**. |
| 20 | **Asaas** | Funcional (produção) | Webhook `POST /billing/asaas/webhook`, cobrança, cupons próprios, sincronização diária **[FATO]**. Segredos: `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`. **Regra: só Elton age no Asaas (financeiro).** |
| 21 | **RevenueCat (lojas)** | Funcional (produção) | Webhook `POST /billing/revenuecat/webhook`; segredos `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_SECRET`; pacote `react-native-purchases` no app **[FATO]**. Sem repasse de atributos de campanha ao RevenueCat **[FATO]**. |
| 22 | **Backend e banco do Panzeri Run** | Funcional (produção) | NestJS + Prisma + PostgreSQL no EasyPanel; `FunnelEvent`, `BillingEvent`, `User.acquisitionAttribution`, `firstPaidAt` **[FATO]**. |
| 23 | **Panzeri Intelligence (projeto separado)** | Estado desconhecido | Repositório `Aplicativo-Panzeri-Intelligence`; último commit 11/11/2026; implantado no EasyPanel em 18/09 **[DOC]**. Se está no ar hoje e quais coletores rodam: **[DESC]**. |
| 24 | **Telegram (avisos ao treinador)** | Funcional | `TelegramService`; `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` **[FATO]**. Bom canal de aprovação humana já existente. |
| 25 | **Resend (e-mail)** | Funcional | `RESEND_API_KEY`; domínio verificado **[DOC]**. |
| 26 | **Cloudflare R2 (backup)** | Funcional | `backup.service.ts`, cron, chaves `R2_*`, `BACKUP_ENCRYPTION_KEY` **[FATO]**. |
| 27 | **Anthropic API** | Funcional | `ANTHROPIC_API_KEY`; custo por chamada gravado no módulo `ai-cost` **[FATO]**. |
| 28 | **Strava** | Não usado para nada (decisão) | Regra de Elton. Não entra no marketing. |
| 29 | **Renascer / outro produto** | Nenhum vestígio | Busca por "Renascer" no repositório: 0 ocorrências **[FATO]**. Ver seção 5. |

Perguntas 1–14 do pedido, por plataforma de anúncios (Meta, Google, TikTok, Apple Ads): conta ativa **[DESC]**; API/MCP **[não existe]**; permissões solicitadas/concedidas **[DESC]**, exceto Meta Ads, onde o único registro é "token só de Instagram" (22/09); credenciais de anúncios **[não encontradas no código ou na lista de segredos]**; leitura/escrita **[nenhuma implementada]**; teste **[nunca]**; dependem de Elton: criar/aprovar contas, tokens, métodos de pagamento.

---

## 3. Matriz de capacidades operacionais

Estado: ✅ existe e foi conferido no código · 🟡 parcial · ❌ não existe · ❓ depende de conta que não pude verificar.

| Capacidade | Plataforma | Estado hoje | Permissões necessárias (documentação oficial, não confirmadas em nossas contas) | Evidência |
|---|---|---|---|---|
| Criar campanhas | Meta / Google / TikTok / Apple | ❌ | Meta: `ads_management`; Google Ads: developer token + OAuth; TikTok: aprovação de app Marketing API; Apple Ads: API credentials | Nenhum código |
| Criar conjuntos/grupos e anúncios | idem | ❌ | idem | idem |
| Publicar campanhas | idem | ❌ | idem | idem |
| Promover publicação existente (boost) | Meta/Instagram | ❌ | `ads_management` + acesso à Página/Instagram | idem |
| Publicar conteúdo orgânico | Instagram/Facebook/TikTok/YouTube | ❌ | `instagram_content_publish` etc.; TikTok Content Posting (exige auditoria do app) | Intelligence só **lê** o Instagram |
| Selecionar objetivos | todas | ❌ | — | — |
| Públicos, segmentação, posicionamentos, orçamento, duração | todas | ❌ | — | — |
| Alterar / pausar / reativar campanhas | todas | ❌ | — | — |
| Consultar gasto, impressões, alcance, cliques, conversões, custo por aquisição | Meta/Google/TikTok/Apple | ❌ (só esqueleto Meta) | `ads_read` etc. | `meta-ads.ts` sem implementação |
| Consultar instalações do app | App Store Connect / Play | ❌ | ASC API (Analytics) / Play Developer API (Reporting) | Só contrato futuro em `platforms.ts` |
| Consultar assinaturas | Asaas + RevenueCat + banco | ✅ | Tokens internos | `BillingEvent`, `/leo/commercial-events`, `/coach/data/business/*` |
| Consultar visitas à landing, cliques CTA/loja | GA4 + banco | 🟡 | GA4: leitor; banco: token interno | `/leo/landing-summary`; GA4 só pelo Intelligence |
| Remarketing / públicos personalizados | Meta/Google/TikTok | ❌ | — | `_fbp`/`_fbc` e e-mail em hash já alimentam CAPI, mas não há lista/público |
| Enviar imagens e vídeos às plataformas | todas | ❌ | — | — |
| Enviar conversão à plataforma (retorno ao algoritmo) | Meta | 🟡 | CAPI | `CompleteRegistration`, `Purchase` (só 1ª compra) |
| Enviar conversão ao Google Ads / TikTok | — | ❌ | — | — |

**Diferença entre "possível na documentação" e "disponível em nossas contas":** tudo acima é verdade só na documentação oficial; para as nossas contas não há nenhuma confirmação (nem tentativa) **[DESC]**.

---

## 4. Projetos anteriores e componentes reaproveitáveis

### 4.1 Panzeri Intelligence (projeto separado)
| Item | Informação |
|---|---|
| Local | `C:\Users\elton\OneDrive\Documentos\Aplicativo Panzeri Intelligence` · remoto `github.com/eltonpanzeri-droid/Aplicativo-Panzeri-Intelligence` **[FATO]** |
| Objetivo | Business Intelligence do Panzeri Run (CAC, funil, briefing matinal, alertas, agente "Léo") **[DOC]** |
| Tecnologia | Next.js 14, Prisma/PostgreSQL próprio, node-cron, SDK GA4 **[FATO]** |
| Implementado | Páginas de funil, jornada, landing, pré/pós-clique, alunos, alertas, briefing, conteúdo (Reels/Stories), "Saúde dos dados" **[FATO]** |
| Integrações | Panzeri Run (`/leo/*`, só leitura), GA4 (código pronto), Instagram (OAuth + insights), Meta Ads (**esqueleto**) **[FATO]** |
| Rotinas | Diária 04:00 e Stories 14:00 (BRT) via node-cron chamando endpoints protegidos por `INTERNAL_JOB_SECRET` **[FATO]** |
| Endpoints de leitura | `GET /api/v1/questions`, `/questions/:id`, `/platforms`, `/feeds`; `POST /api/v1/feeds` (receptor de extratos agregados); autenticação por `NEX_READ_TOKEN` e `INTELLIGENCE_ADMIN_TOKEN` **[FATO]** |
| Modelos de dados | 15 modelos (ConnectorStatus, DailySummary, Alert, ContentItem, ContentMetricSnapshot, LeoMemory, ChatMessage, Ga4TrafficRow, JobLog…) **[FATO]** |
| Estado | Último commit 11/11/2026. Em produção hoje? **[DESC]** (`HISTORICO-TECNICO.md` alerta: "reconciliação com produção pendente; não calcular retorno por campanha com estes agregados") |
| Problemas conhecidos | Receita mistura Asaas com outros caminhos; funil confundia pessoa/jornada/sessão (corrigido em NEX-004); token do Instagram expira em ~60 dias; chat com IA do Léo desativado na V1 **[DOC]** |
| Motivo de abandono | Não documentado como "abandono". Elton relata complexidade sem a experiência desejada **[ordem atual]** |
| **Reaproveitável sem a interface** | Conector GA4 (`ga4.ts`), coletor Instagram (`instagram.ts`), fluxo OAuth/renovação do token (`instagram-token.ts`), contrato de extratos por plataforma (`platforms.ts`), motor de métricas e alertas (`engines/*`), receptor `/api/v1/feeds`, cliente `/leo/*` (`connectors/panzeri-run.ts`) |
| Redundante/obsoleto | Páginas e componentes React; conector Meta Ads vazio; "Chat com Léo" desativado |

### 4.2 Camada `/leo/*` dentro da API do Panzeri Run (FATO)
- Controller `leo.controller.ts`: `GET /leo/daily-summary`, `/leo/attribution`, `/leo/journey-events`, `/leo/commercial-events`, `/leo/landing-summary`. Autenticação: `Authorization: Bearer <PANZERI_RUN_INTERNAL_TOKEN>`. Somente leitura **[FATO]**.
- `/leo/journey-events` expõe o **nome** do aluno (exceção decidida em 22/09) **[DOC memória]**. Relevante para privacidade se o agente central consumir.
- Reaproveitável integralmente.

### 4.3 Painel do treinador no Panzeri Run
- `GET /coach/data/growth/attribution`, `/coach/data/business/summary`, `/business/evolution`, `/customer/summary`, funil (`/coach/funnel-report`, `/coach/funnel/people`) **[FATO]**.
- **MRR é estimativa:** `pagantes × R$ 19,90` (`PRICE_PER_STUDENT_CENTS = 1990`), não receita recebida; ignora cupom de desconto e assinatura de loja com preço diferente **[FATO]**.
- Atribuição agrupa só por `source` (conta cadastros), sem campanha/anúncio nem receita **[FATO]**.

### 4.4 Documentos de estratégia
- `Desktop\Panzeri Fitness\Marketing Panzeri Run\SISTEMA_MARKETING_PANZERI_RUN_V1.md` e `V2.md` (11/09/2026): posicionamento, funil, metas, "35 ativos, 12 testadores; aquisição quase toda por Instagram do Elton e indicação" **[FATO, li V2 parcialmente]**.
- `Desktop\Panzeri Fitness\Marketing Elton Panzeri` (outra marca/produto; não aberto) e `Desktop\Estrutura Elton Panzeri\09 Marketing - Dra Laine` (outro negócio; não aberto) **[SEM LEITURA]**.
- **Pasta antiga** `Documentos\Aplicativo Panzeri Run\LEO\` (`GROWTH_INTELLIGENCE.md`, `CENTRAL_OPERACIONAL_GROWTH.md`, `README.md`, `catalogo`, `contratos`, `dados`, `fixtures`, `tests`, 16–17/09): é um **projeto anterior do Léo** (runner de ingestão com contratos e quarentena). **Não li o conteúdo** porque a regra de Elton diz que a pasta antiga não é fonte; basta saber que existe. Se o ChatGPT quiser, Elton precisa autorizar a leitura **[SEM LEITURA]**.

### 4.5 Conversas de trabalho anteriores (Claude)
- **"Léo agente de tráfego"** (set–nov/2026): construiu o Intelligence, a camada `/leo`, a landing nova (03–08/11) e a correção de eventos GA4 (23/11).
- **Codex "Ted Gestor de Tráfego"** (11/11–21/12): trabalho de relatório de desempenho de landing/lojas; **conteúdo ilegível para mim** (arquivo recompactado) **[SEM ACESSO]**.
- **"Dotim"**: não encontrei nenhuma referência em código, documentos ou memórias **[DESC]**.

---

## 5. Rastreamento da landing page

**URLs oficiais [FATO/DOC]:** landing e PWA em `panzerirun.eltonpanzeripersonal.com.br` (servida pela própria API); rota `/links`; Intelligence em subdomínio `intelligence.…` (domínio completo não conferido). Domínio `…eltonpanzeripersonal.com.br` é também o do site pessoal; há outra página antiga ("landing 544", HostGator) sem relação **[DOC]**.

| Componente | Estado | Observação |
|---|---|---|
| GA4 | ✅ `G-ZJXHZVSDL8` (landing e app web) | Mesmo ID na landing e no app web **[FATO]** |
| Google Tag Manager | ❌ não usado | `gtag.js` direto |
| Microsoft Clarity | ✅ projeto `yibnn0x7im` | Só na landing |
| Meta Pixel (navegador) | ✅ na landing (`PageView`) | ID `1019622314418918`; no app web **inativo** |
| Meta CAPI | 🟡 servidor | 2 eventos |
| TikTok Pixel / Events API | ❌ | |
| Google Ads Conversion Tracking | ❌ | |
| UTMs, `fbclid`, `gclid`, `referrer` | ✅ | Guardados em `sessionStorage` na landing e no cadastro |
| `_fbp`/`_fbc` | 🟡 | Repassados da landing ao app web por parâmetro; chegam ao CAPI só quando o cadastro acontece pelo app web **(ver risco abaixo)** |
| Identificador de campanha/anúncio | 🟡 | Só `utm_campaign`/`utm_content`; IDs de campanha/anúncio da plataforma dependem de modelo de UTM nos anúncios **[DESC]** |

### Eventos (nome técnico → onde dispara → destino)
| Evento | Disparo | Destino | Evidência de funcionamento |
|---|---|---|---|
| `page_view`/`PageView` | landing | GA4, Meta Pixel, Clarity | Código **[FATO]**; produção **[DOC]** |
| `landing_view` | `landing/script.ts` | GA4 + `FunnelEvent` (leo) | Código |
| `landing_cta_click`, `how_it_works_cta_click`, `final_cta_click`, `mobile_sticky_cta_click` | botões | GA4 + `FunnelEvent` | Código |
| `header_cta_click`, `sticky_cta_click` | `data-track` | GA4 | Código |
| `store_apple_click`, `store_play_click` | selos das lojas | GA4 | Corrigido 23/11 (antes ignorado); **validação no GA4 não registrada** **[DESC]** |
| `store_modal_open`, `faq_open`, `testimonial_video_play`, `checkout_start` | landing | GA4 | Código |
| **Rolagem** | — | — | **Não há evento de scroll** (só GA4 "enhanced measurement" se ligado na propriedade) **[DESC]** |
| `app_opened`, `signup_form_viewed`, `signup_started`, `signup_completed`, `journey_linked`, `payment_started`, `payment_completed`, `interview_completed`, `routine_configured`, `first_plan_generated` | app (web) | `FunnelEvent` (banco) | Código + testes **[FATO]** |
| `CompleteRegistration` | servidor (`auth.service`) | Meta CAPI | **Não enviado quando o cadastro vem do app iPhone** (decisão 1ª versão da App Store) **[FATO]** |
| `Purchase` | servidor (Asaas confirmado) | Meta CAPI | Só 1ª compra; **só pelo Asaas** **[FATO]** |
| Renovação, cancelamento | `BillingEvent` (banco) | — | Não vão a nenhuma plataforma |

**Problemas e inconsistências [FATO]:**
1. **Compras pelas lojas (RevenueCat) não geram `Purchase` na Meta** — só o webhook do Asaas chama o CAPI. Como a landing agora só leva às lojas, a Meta quase não receberá `Purchase`.
2. **Funil interno perdido após a mudança de 23/11:** os eventos `signup_*`/`payment_*` nascem no app **web**; quem instala pelas lojas passa por outro app (nativo) onde essa cadeia/atribuição **não existe** com a mesma força. Verificar antes de confiar em funil por canal **[HIP]**.
3. **Sem retorno de conversão para Google/TikTok.**
4. **Pixel no navegador do app web desativado** desde 16/09 (decisão a confirmar).
5. **CAPI:** token enviado na URL (`?access_token=`) e versão `v20.0` da Graph API (antiga) **[FATO]**; falha só gera log.
6. **Renascer:** nenhum vestígio no repositório. Mas os IDs GA4/Pixel/Clarity acima **precisam ser conferidos por Elton nas contas** para garantir que pertencem ao Panzeri Run **[DESC]**.
7. **Duplicidade de eventos GA4** (landing + `/leo`): não há duplicidade lógica (destinos diferentes), mas GA4 e `FunnelEvent` contam diferente (bots, bloqueadores). Não comparei números reais **[DESC]**.

---

## 6. Atribuição comercial e conversões

Cadeia desejada → o que existe:

| Elo | Existe? | Onde / como |
|---|---|---|
| Plataforma de anúncio | 🟡 | `utm_source` (se o anúncio usar UTM) |
| Campanha / anúncio | 🟡 | `utm_campaign` / `utm_content`; sem ID de plataforma |
| Clique | 🟡 | `fbclid`/`gclid` guardados; custo do clique não é importado |
| Visita à landing | ✅ | `FunnelEvent landing_view` (+ GA4) |
| Cadastro | ✅ (se pelo app web) | `User.acquisitionAttribution` (first-touch) |
| **Instalação do app** | ❌ | Sem Install Referrer, sem AdServices/SKAdNetwork, sem SDK de atribuição **[FATO]** |
| 1ª assinatura paga | ✅ | `BillingEvent` + `firstPaidAt`; Asaas e RevenueCat |
| Renovação / cancelamento | ✅ | `BillingEvent` |
| Receita efetivamente recebida | 🟡 | Asaas: valor real do pagamento. RevenueCat: valor depende do webhook/preço da loja **[DESC]** |

**Dados históricos:** os 65 alunos anteriores a 16/09 têm `acquisitionAttribution = null`, irrecuperável **[DOC]**.

**Indicadores calculáveis com dado real hoje:**
| Indicador | Situação |
|---|---|
| Taxa de conversão landing → cadastro (web) | ✅ calculável |
| Receita Asaas e primeiras compras Asaas | ✅ |
| Retenção/churn | ✅ calculável (histórico em `BillingEvent`) — não verifiquei o grau de completude |
| MRR | 🟡 apenas **estimado** (R$ 19,90 × pagantes) |
| CAC por plataforma/campanha/anúncio | ❌ falta gasto importado e atribuição de instalação |
| ROAS | ❌ idem |
| LTV, prazo de recuperação do CAC | ❌ dependem de CAC e de série de renovações longa; hoje só estimativa |

Integrações de atribuição móvel (SDK, SKAdNetwork, Install Referrer): **nenhuma** **[FATO]**. Sem elas, a única ponte possível hoje seria: UTM → página de loja personalizada (Custom Product Page / Play listing com parâmetro de referrer) → … o que exige trabalho novo.

---

## 7. Infraestrutura existente

| Item | Estado | Evidência |
|---|---|---|
| Hospedagem | EasyPanel (Docker), deploy manual por clique | `EASY_PANEL.md`, memória [FATO/DOC] |
| Serviços | API `panzeri-run-api` + PostgreSQL; projeto `panzeri-intelligence` (app + banco) — estado atual **[DESC]** |
| Repositórios | `panzeri-run-api` (monorepo: api, admin, mobile, wearos), `Aplicativo-Panzeri-Intelligence`; GitHub Desktop (commit/push por Elton) |
| Agendadores | ~24 `@Cron` na API (cobrança, e-mails, backups, notificações etc.); `node-cron` no Intelligence **[FATO]** |
| Webhooks | Asaas, RevenueCat, Garmin, Polar, Strava, Wahoo **[FATO]** |
| Filas | Fila de geração de IA própria na API (sem broker externo) **[DOC]** |
| Autenticação interna | Bearer `PANZERI_RUN_INTERNAL_TOKEN` (`/leo/*`); JWT para alunos/treinador |
| Segredos | Variáveis de ambiente no EasyPanel; lista de **nomes** em `INVENTARIO_DE_SEGREDOS.md` (nunca valores) **[FATO]** |
| Logs | Logs do container no EasyPanel; avisos ao treinador por Telegram; tabela `ai-cost` |
| Monitoramento | `GET /health`; sem Sentry/Datadog/uptime externo **[FATO]**. Alertas só por Telegram/e-mail |
| Backup | Cópias cifradas do banco para Cloudflare R2, cron e revisão mensal **[FATO/DOC]**; backup do notebook (runbook) |
| Ambientes | **Só produção real.** Não há staging; regra: nunca rodar API local contra `DATABASE_URL` real **[DOC]** |
| Servidores MCP | **Nenhum** **[FATO]** (Codex tem só `node_repl`; Claude Code/Desktop nenhum) |

Custos recorrentes conhecidos: ver seção 11. **Já existe algo que pode ser "central de ferramentas":** a própria API do Panzeri Run (já autenticada, com módulos e crons) ou o Intelligence (já tem receptor `/api/v1/feeds`) — decisão de arquitetura fica com o ChatGPT/Elton.

---

## 8. Comunicação com agentes externos

| Pergunta | Resposta |
|---|---|
| Ferramentas já expostas | Só endpoints HTTP de **leitura** do Panzeri Run (`/leo/*`) e do Intelligence (`/api/v1/*`) **[FATO]** |
| Protocolo | HTTP/JSON com Bearer; **nenhum MCP** |
| Autenticação | Token compartilhado (`PANZERI_RUN_INTERNAL_TOKEN`; `NEX_READ_TOKEN`; `INTELLIGENCE_ADMIN_TOKEN`). **Um token único por sistema, sem identidade por agente** |
| Acesso remoto | Sim (domínios públicos no EasyPanel); sem restrição de IP documentada |
| Leitura e escrita | Leitura no Panzeri Run; escrita só no Intelligence (`POST /feeds`, jobs). **Nenhuma ferramenta de escrita em plataformas de anúncios** |
| Documentação para uso externo | `RUNBOOKS/2026-09-19-FUNDACAO-LONGITUDINAL.md` (contrato `/leo`), `SOLICITACAO_CLAUDINHO.md`, `VISUALIZAR-2.0.md` **[FATO]** |
| Aprovação humana | Não existe mecanismo formal; hoje a aprovação é a conversa com Elton + commit/push/deploy manuais |
| Permissão por agente | **Não existe** |
| Registro das ações executadas | Só `JobLog` no Intelligence e logs de container. **Não há trilha de auditoria por agente** |
| Claude Code / Desktop / ChatGPT / Codex / "Dotim" | Nenhum possui hoje ferramenta de anúncios. Claude Code e Codex editam código na máquina do Elton. Capacidade de ChatGPT/Dotim para chamar nossos endpoints: **[DESC, não testado]** |

---

## 9. Biblioteca de materiais comerciais

| Material | Local | Formato/Observação |
|---|---|---|
| Logo oficial e regras | `GitHub\panzeri-run-api\identidade-visual-panzeri-run\00-logo-oficial\LOGO_OFICIAL.md` + `panzeri-run-logo-oficial.webp` | **Fonte oficial da marca** **[FATO]**; skill `marca-panzeri-run` em `~\.claude\skills` |
| Identidade visual completa | `identidade-visual-panzeri-run\` (00–08: guia, logos, ícones, sistema gráfico, templates sociais, web assets, tokens) | Pasta no repositório |
| Imagens/vídeos da landing | `apps/api/public/landing2` (68 JPG, 1 PNG, 1 SVG, pasta `videos` com 17 vídeos) e `public/landing`; 72 MB no total | Servidos pela API |
| Telas reais do app | `identidade-visual-panzeri-run\app-*` e `landing2\tela-*` | |
| Provas sociais/depoimentos | `landing2\relato-*`, vídeos de depoimento; pasta `Documentos\Feedback Panzeri Run` (vídeos MP4 e prints de alunos, **fora do GitHub**) | Risco: uso de nome, rosto e voz sem autorização escrita **assumido por Elton em 21/12** **[DOC]** |
| Textos comerciais | `landing/data.ts`, `landing-page.ts`, `PLANO_LANDING_PAGE_2026-12-21.md`, `SISTEMA_MARKETING_PANZERI_RUN_V1/V2.md` | |
| Preço | R$ 19,90 na landing (`landing/data.ts`) e `PRICE_PER_STUDENT_CENTS=1990`; cupons próprios (`coupon-*.ts`) | |
| Links oficiais | `panzerirun.eltonpanzeripersonal.com.br`; loja Android `com.panzerirun.app`; iOS (Apple) | `app.controller.ts` rota `/links` |
| Materiais de divulgação | `GitHub\panzeri-run-api\Materiais de divulgação` (2 arquivos), `GitHub\Ponte Dra Elaine x Agente Leo` (imagens da landing de 03/11) | |
| Vídeos/Reels/edições | `C:\Users\elton\EDIT IA PRO` (projetos de vídeo; não inventariados) | **[SEM LEITURA]** |
| Criativos e histórico de campanhas anteriores | **Não encontrei nenhum** | **[DESC]**; Elton precisa confirmar se houve campanhas pagas |
| **Fonte única centralizada** | **Não existe.** Os materiais estão espalhados em GitHub, Desktop, Documentos, EDIT IA PRO e OneDrive | |

---

## 10. Segurança e autonomia financeira

| Controle | Existe? |
|---|---|
| Limite de orçamento / gasto por campanha / por plataforma | ❌ |
| Aprovação antes de publicar / antes de aumentar orçamento | ❌ (só a regra operacional: financeiro é de Elton) |
| Pausa emergencial | ❌ |
| Registro de alterações e auditoria de ações de anúncios | ❌ |
| Prevenção de campanhas duplicadas | ❌ |
| Controle de acesso | 🟡 token único por sistema; sem identidade por agente |
| Proteção de credenciais | ✅ variáveis de ambiente; inventário só com nomes; regra de nunca registrar valor |
| Revogação de permissões | 🟡 procedimento por troca de variável; `INVENTARIO_DE_SEGREDOS.md` descreve a consequência |

Pontos de atenção **[FATO]**:
- Segredos da Garmin foram expostos em conversa (08/11) e Elton **optou por não trocar** (risco aceito).
- A pasta antiga `Documentos\Aplicativo Panzeri Run` contém arquivo `.p8` (chave de servidor da Apple). Não abri o arquivo. Antes de apagar/migrar a pasta, guardar em local seguro.
- `Documentos\chave.docx` existe; **não abri** (nome sugere credencial).
- Regras do CLAUDE.md: nunca digitar senha/chave; nunca executar ação financeira (cobrança/reembolso/transferência).

**Recomendação de limite duro (preliminar):** qualquer ferramenta de escrita de anúncios deve ter teto diário/mensal no servidor (não no prompt), ação "criar sempre pausada", aprovação humana para ativar/aumentar, e trilha de auditoria.

---

## 11. Custos e dependências

| Tipo | Item | Valor conhecido |
|---|---|---|
| Modelos de IA | Prescrição semanal | Medição de 01/11: **US$ 0,43** numa geração real (aluna Duane) **[DOC]**; o painel "Custo por prescrição" registra custo real por chamada (`ai-cost`) **[FATO]** |
| Hospedagem | EasyPanel (servidor), PostgreSQL | **[DESC]** (não está registrado no repositório) |
| Domínio | `eltonpanzeripersonal.com.br` | **[DESC]** |
| Backup | Cloudflare R2 | **[DESC]** (provavelmente baixo) |
| E-mail | Resend | **[DESC]** |
| Assinatura de lojas | Apple Developer; Google Play; RevenueCat | **[DESC]** (RevenueCat cobra % da receita acima de um piso: conferir plano) |
| APIs de anúncios | Meta/Google/TikTok/Apple Ads | **Sem custo de uso da API em si**; custo é a verba de mídia |
| Verba de anúncios | Histórico | **[DESC]**; nenhum registro de investimento anterior |
| Automações | node-cron / `@Cron` próprios | Sem custo extra |

**Reaproveitamento que evita contratar serviço novo:** API do Panzeri Run (host, auth, cron), Telegram (aprovação/alerta), Resend (relatório matinal por e-mail), `/leo/*` e `BillingEvent` (receita real), conector GA4 e coletor Instagram do Intelligence, R2 para guardar relatórios.

---

## 12. Pendências e bloqueios

Dependem de Elton (acesso às contas, que eu não tenho):
1. Conferir quais contas existem e em nome de quem: Meta Business Manager (conta de anúncios, Página, Instagram, domínio verificado), Google Ads, TikTok Ads, Apple Ads, App Store Connect, Play Console.
2. Confirmar se o CAPI foi validado em "Eventos de teste" da Meta e se os IDs (GA4, Pixel, Clarity) são do Panzeri Run.
3. Confirmar se o Intelligence está no ar e se GA4/Instagram estão conectados.
4. Autorizar leitura da pasta antiga `LEO\` e da conversa Codex "Ted", se quiser que sejam analisadas.
5. Decidir o modelo de atribuição para o canal das lojas (hoje inexistente).
6. Decisão pendente: voltar a enviar `CompleteRegistration` do app iPhone para a Meta (hoje bloqueado de propósito) e o desenho de privacidade/consentimento (texto jurídico ainda em revisão).

Bloqueios técnicos:
- Sem SDK de atribuição de instalação.
- Compras das lojas não alimentam a Meta.
- Sem ambiente de testes/staging.
- Sem controle financeiro e sem trilha de auditoria por agente.
- Aprovações de plataforma (Meta App Review para `ads_management`, developer token do Google Ads, TikTok Marketing API, Content Posting API) têm prazos e exigências próprias: **[DOC oficial, não verificado agora]**.

---

## 13. Evidências técnicas (arquivos conferidos)

- Controle e dados: `apps/api/src/leo/leo.controller.ts`, `leo.service.ts`; `apps/api/src/funnel/*`; `apps/api/prisma/schema.prisma` (`FunnelEvent`, `BillingEvent`, `User.acquisitionAttribution`, `firstPaidAt`).
- Meta: `apps/api/src/meta/meta-capi.service.ts`; chamadas em `auth/auth.service.ts` (cadastro) e `billing/billing.service.ts` (~l.1330, compra); `apps/mobile/src/meta.ts`.
- Landing: `apps/api/src/landing-page.ts`, `landing/script.ts`, `landing/data.ts`; `apps/mobile/src/ga4.ts`.
- Cobrança: `billing/billing.controller.ts` (webhooks), `billing.service.ts`, `apple-store-status.ts`, `coupon-*.ts`.
- Métricas: `coach/coach.controller.ts` (`/coach/data/*`), `coach/subscription-groups.util.ts` (`PRICE_PER_STUDENT_CENTS`).
- Segredos (nomes): `INVENTARIO_DE_SEGREDOS.md`; `Aplicativo Panzeri Intelligence/.env.example`.
- Intelligence: `src/connectors/{ga4,instagram,meta-ads,panzeri-run}.ts`, `src/lib/{scheduler,platforms}.ts`, `src/middleware.ts`, `prisma/schema.prisma`, `HISTORICO-TECNICO.md`, `VISUALIZAR-2.0.md`, `SOLICITACAO_CLAUDINHO.md`.
- Configuração de agentes: `~\.claude.json` (nenhum MCP), `~\.codex\config.toml` (só `node_repl`), ausência de `claude_desktop_config.json`.
- Histórico: PRONTUARIO.md (atribuição 16/09, CAPI, GA4 23/11, incidente de espelho 16/09), conversas "Léo agente de tráfego" e a desta sessão.
- Estratégia: `Desktop\Panzeri Fitness\Marketing Panzeri Run\SISTEMA_MARKETING_PANZERI_RUN_V2.md`.

**Não acessei (SEM ACESSO):** painéis de Meta, Google, TikTok, Apple, Play, GA4, Clarity, Asaas, RevenueCat e EasyPanel; variáveis reais do servidor; produção; conteúdo da conversa Codex "Ted"; pasta `LEO\` antiga; `chave.docx`; arquivo `.p8`.

---

## 14. Recomendações preliminares

1. **Não começar por "criar campanhas".** O primeiro elo que falta é **medir**: sem atribuição de instalação, o agente otimizaria no escuro. Ordem sugerida: (a) atribuição de instalação/compra nas lojas; (b) leitura de gasto e resultados por API; (c) só depois escrita.
2. **Começar pela leitura (risco baixo, valor alto):** Meta Marketing API (`ads_read`), Google Ads API (leitura), GA4 Data API (já existe código), App Store Connect Analytics, Play Reporting. Isso responde "desempenho de ontem" e "otimize" sem risco financeiro.
3. **Escrita somente com cinto de segurança no servidor:** campanhas criadas sempre **pausadas**; teto diário e mensal por plataforma; aprovação humana (Telegram, um toque) para ativar ou aumentar orçamento; registro de cada chamada; botão de pausa geral.
4. **Uma única "central de ferramentas" independente de fornecedor de IA:** um servidor MCP (ou API HTTP com especificação OpenAPI) que fale com todas as plataformas, com identidade e permissão por agente. Decidir se mora na API do Panzeri Run (reaproveita auth, cron, Telegram) ou no Intelligence (reaproveita conectores GA4/Instagram) — eu inclinaria para **módulo isolado separado do banco de alunos**, para não misturar dado de saúde com credenciais de anúncio.
5. **Corrigir o que já deveria funcionar, antes de qualquer campanha:** (a) enviar `Purchase` à Meta também para compras vindas do RevenueCat; (b) validar o CAPI em "Eventos de teste"; (c) decidir sobre o cadastro do iPhone; (d) conferir IDs de GA4/Pixel/Clarity; (e) evento de rolagem se Elton quiser.
6. **Descartar:** reconstruir telas do Intelligence; conector Meta Ads vazio; chat do Léo; MRR estimado como indicador de decisão.
7. **Separar privacidade:** `/leo/journey-events` expõe nome de aluno; um agente de marketing deve receber só agregados (e `acquisitionAttribution`), nunca dado de saúde/treino. Política de privacidade menciona CAPI "exatamente como é"; novos envios a plataformas exigem revisão jurídica (revisão do advogado ainda pendente).
8. **Pergunta para Elton antes do desenho final:** já houve verba paga alguma vez, em qual plataforma, com qual orçamento mensal máximo que ele aceita delegar?
