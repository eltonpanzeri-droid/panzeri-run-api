import { Body, Controller, Get, Headers, Param, Post, Query, Redirect, Res } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { LEGAL_PATHS, LEGAL_SUMMARY } from './legal/legal-content';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TelegramService } from './billing/telegram.service';
import { FunnelService } from './funnel/funnel.service';
import { LANDING_PAGE_HTML } from './landing-page';
import { LINKS_PAGE_HTML } from './links-page';

@Controller()
export class AppController {
  constructor(
    private readonly telegram: TelegramService,
    private readonly funnel: FunnelService,
  ) {}

  // The public landing stays in the API; app authentication and billing are unchanged.
  @Get()
  landingPage(@Res() response: { type: (value: string) => { send: (value: string) => void } }) {
    response.type('html').send(LANDING_PAGE_HTML);
  }

  // Gerador de Links Panzeri (UTM) — fonte canonica dos links rastreaveis. Estava fora do ar
  // desde 16/09 (commit 617788a apagou esta rota); restaurado em 19/09 sem nenhuma alteracao.
  @Get('links')
  linksPage(@Res() response: { type: (value: string) => { send: (value: string) => void } }) {
    response.type('html').send(LINKS_PAGE_HTML);
  }

  // Nem a Play Store nem a App Store avisam o Leo quando alguem clica num link externo — esse
  // endpoint e' a unica forma de contar esses cliques antes da pessoa sair do nosso dominio.
  // So conta o CLIQUE, nunca a instalacao (isso exigiria SDK de attribution de terceiro, tipo
  // Adjust/AppsFlyer — fora de escopo pro volume atual). sessionId e' gerado na hora: cada clique
  // e' uma visita nova, sem jornada anterior pra vincular (quem clica aqui esta saindo do site).
  private static readonly STORE_URLS: Record<string, string> = {
    play: 'https://play.google.com/store/apps/details?id=com.panzerirun.app',
    apple: 'https://apps.apple.com/br/app/panzeri-run/id6805618958',
  };

  @Get('ir/:destino')
  @Redirect()
  async storeRedirect(
    @Param('destino') destino: string,
    @Query('utm_source') source?: string,
    @Query('utm_medium') medium?: string,
    @Query('utm_campaign') campaign?: string,
    @Query('utm_content') content?: string,
  ) {
    const base = AppController.STORE_URLS[destino];
    if (!base) return { url: '/', statusCode: 302 };

    const utmPairs: [string, string][] = [];
    if (source) utmPairs.push(['utm_source', source.slice(0, 300)]);
    if (medium) utmPairs.push(['utm_medium', medium.slice(0, 300)]);
    if (campaign) utmPairs.push(['utm_campaign', campaign.slice(0, 300)]);
    if (content) utmPairs.push(['utm_content', content.slice(0, 300)]);

    // leo.service.ts (originOf) le source/medium/campaign/content SEM prefixo utm_ do metadata —
    // nomes diferentes aqui fariam a origem sair sempre vazia no Intelligence.
    await this.funnel.record({
      sessionId: randomUUID(),
      event: 'store_redirect_click',
      metadata: {
        destino,
        source: source?.slice(0, 300) ?? null,
        medium: medium?.slice(0, 300) ?? null,
        campaign: campaign?.slice(0, 300) ?? null,
        content: content?.slice(0, 300) ?? null,
      },
    });

    const url = new URL(base);
    if (destino === 'play') {
      // Play Install Referrer: a Play Store entrega esse valor pro app na instalacao, se o app ler.
      const referrer = utmPairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
      if (referrer) url.searchParams.set('referrer', referrer);
    } else {
      // Apple ignora esses parametros (sem attribution nativa) — ficam so' de registro.
      utmPairs.forEach(([k, v]) => url.searchParams.set(k, v));
    }
    return { url: url.href, statusCode: 302 };
  }

  // Imagens da landing nova (redesign 03/11) — mesmo padrão de allowlist fixa do landing-assets
  // abaixo, mas servidas de public/landing2 (fotos reais, telas do app, depoimentos tratados).
  private static readonly LANDING2_IMAGES = new Set([
    'hero-elton.jpg',
    'hero-app.jpg',
    'relato-tiago-meia.jpg',
    'conquista-com-app.jpg',
    'metodologia-elton-floripa.jpg',
    'app-inicio.jpg',
    'app-treino.jpg',
    'app-zonas-individualizadas.png',
    'app-relatar-dor.png',
    'app-prova-alvo.png',
    'app-integracoes-real.png',
    'app-como-ler-zonas.png',
    'app-teste-fisico.png',
    'app-historico.jpg',
    'app-evolucao.jpg',
    'app-volume.jpg',
    'app-integracoes.jpg',
    'app-ritmo.jpg',
    'cards-pertencer.jpg',
    'cards-confiar.jpg',
    'cards-inspirar.jpg',
    'testemunho-01-mao.jpg',
    'testemunho-02-consultoria-humanizada.jpg',
    'testemunho-03-comparacao-apps-1.jpg',
    'testemunho-04-comparacao-apps-2.jpg',
    'testemunho-05-comparacao-apps-3.jpg',
    'testemunho-06-resultado-prova.jpg',
    'testemunho-07-medalha-puerto-iguazu.jpg',
    'testemunho-08-avaliacao-thais.jpg',
    'testemunho-09-atualizacao-luiza.jpg',
    'mockup-evolucao-visao-geral.jpg',
    'mockup-evolucao-grafico.jpg',
    'mockup-integracoes.jpg',
    'mockup-capacidade-aerobia.jpg',
    'mockup-informar-teste.jpg',
    'mockup-treinos-semana.jpg',
    'mockup-treino-completo.jpg',
    'hero-aluna.jpg',
    'selo-google-play.png',
    'selo-app-store.svg',
    'relato-humanizada.jpg',
    'relato-luiza-atualizacao.jpg',
    'relato-silvia-programa.jpg',
    'relato-thairine-evolucao.jpg',
    'relato-paula-5km-texto.jpg',
    'relato-paula-5km-foto.jpg',
    'relato-primeiros-21km.jpg',
    'relato-quase-desisti.jpg',
    'relato-tiago-5km.jpg',
    'relato-meia-2h27.jpg',
    'relato-duane-pace5.jpg',
    'relato-nanda.jpg',
    'relato-roberta.jpg',
    'relato-thais-5-estrelas.jpg',
    'relato-thais-melhor.jpg',
    'tela-semana.jpg',
    'tela-programa.jpg',
    'tela-treino.jpg',
    'tela-marcas.jpg',
    'tela-conquistas.jpg',
    'tela-volume.jpg',
    'relato-paula-audio-capa.jpg',
    'relato-aviso-relogio-capa.jpg',
    'relato-primeiros-24km-capa.jpg',
    'relato-aluno-gravar-capa.jpg',
    'relato-duane-10km-capa.jpg',
    'relato-lucelane-10km-capa.jpg',
    'relato-100m-ate-10km-capa.jpg',
    'relato-dia1-um-dia-capa.jpg',
    'relato-mais-um-5km-capa.jpg',
    'relato-lucelane-21km-capa.jpg',
    'relato-thairine-24km-capa.jpg',
    'relato-wanderson-capa.jpg',
    'relato-completando-24km-capa.jpg',
    'relato-gravar-treino-capa.jpg',
    'relato-duda-9km-capa.jpg',
    'relato-luiza-elogio-capa.jpg',
    'relato-pampulha-capa.jpg',
    'relato-tour-app-capa.jpg',
    'relato-orientacao-semana-capa.jpg',
    'relato-mover-treino-semana-capa.jpg',
  ]);

  @Get('landing2-assets/:filename')
  landing2Asset(@Param('filename') filename: string, @Res() response: any) {
    if (!AppController.LANDING2_IMAGES.has(filename)) return response.status(404).send('Arquivo não encontrado');
    const filePath = join(process.cwd(), 'public', 'landing2', filename);
    if (!existsSync(filePath)) return response.status(404).send('Arquivo não encontrado');
    response.setHeader('Content-Type', filename.endsWith('.svg') ? 'image/svg+xml' : filename.endsWith('.png') ? 'image/png' : 'image/jpeg');
    response.setHeader('Cache-Control', 'public, max-age=3600');
    return createReadStream(filePath).pipe(response);
  }

  // Vídeos de depoimento da landing nova — mesmo esquema de range-request do media/:filename
  // abaixo, servidos de public/landing2/videos.
  private static readonly LANDING2_VIDEOS = new Set([
    'depoimento-video-01.mp4',
    'depoimento-video-02.mp4',
    'depoimento-video-03.mp4',
    'depoimento-video-04.mp4',
    'depoimento-video-05.mp4',
    'depoimento-video-06.mp4',
    'depoimento-video-07.mp4',
    'relato-paula-audio.mp4',
    'relato-aviso-relogio.mp4',
    'relato-primeiros-24km.mp4',
    'relato-aluno-gravar.mp4',
    'relato-duane-10km.mp4',
    'relato-lucelane-10km.mp4',
    'relato-100m-ate-10km.mp4',
    'relato-dia1-um-dia.mp4',
    'relato-mais-um-5km.mp4',
    'relato-lucelane-21km.mp4',
    'relato-thairine-24km.mp4',
    'relato-wanderson.mp4',
    'relato-completando-24km.mp4',
    'relato-gravar-treino.mp4',
    'relato-duda-9km.mp4',
    'relato-luiza-elogio.mp4',
    'relato-pampulha.mp4',
    'relato-tour-app.mp4',
    'relato-orientacao-semana.mp4',
    'relato-mover-treino-semana.mp4',
  ]);

  @Get('landing2-media/:filename')
  landing2Media(
    @Param('filename') filename: string,
    @Headers('range') range: string | undefined,
    @Res() response: any,
  ) {
    if (!AppController.LANDING2_VIDEOS.has(filename)) return response.status(404).send('Arquivo não encontrado');
    const filePath = join(process.cwd(), 'public', 'landing2', 'videos', filename);
    if (!existsSync(filePath)) return response.status(404).send('Arquivo não encontrado');
    const fileSize = statSync(filePath).size;
    response.setHeader('Accept-Ranges', 'bytes');
    response.setHeader('Content-Type', 'video/mp4');
    response.setHeader('Cache-Control', 'public, max-age=604800, immutable');

    if (!range) {
      response.setHeader('Content-Length', fileSize);
      return createReadStream(filePath).pipe(response);
    }
    const [startText, endText] = range.replace('bytes=', '').split('-');
    const start = Number(startText);
    const end = endText ? Number(endText) : Math.min(start + 1024 * 1024 - 1, fileSize - 1);
    if (!Number.isFinite(start) || start < 0 || end >= fileSize || start > end) {
      response.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
      return response.end();
    }
    response.status(206);
    response.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    response.setHeader('Content-Length', end - start + 1);
    return createReadStream(filePath, { start, end }).pipe(response);
  }

  @Get('landing-assets/:filename')
  landingAsset(@Param('filename') filename: string, @Res() response: any) {
    // Fixed public asset set: never expose arbitrary files or originals outside this folder.
    if (
      filename !== 'elton.jpeg' &&
      filename !== 'panzeri-run-logo.png' &&
      filename !== 'panzeri-run-logo-oficial-480.png' &&
      !/^icon-(run|clock|check|flame|route|gauge|dumbbell|medal|calendar|flag|heart)\.png$/.test(filename) &&
      filename !== 'panzeri-run-nome.png' &&
      filename !== 'panzeri-run-brand-300.png' &&
      !/^result-(0[1-9]|1[0-9]|2[01])\.jpeg$/.test(filename)
    ) {
      return response.status(404).send('Arquivo não encontrado');
    }
    const filePath = join(process.cwd(), 'public', 'landing', 'results', filename);
    if (!existsSync(filePath)) return response.status(404).send('Arquivo não encontrado');
    response.setHeader('Content-Type', filename.endsWith('.png') ? 'image/png' : 'image/jpeg');
    response.setHeader('Cache-Control', 'public, max-age=3600');
    return createReadStream(filePath).pipe(response);
  }

  @Get('media/:filename')
  landingMedia(
    @Param('filename') filename: string,
    @Headers('range') range: string | undefined,
    @Res() response: any,
  ) {
    const allowed: Record<string, string> = {
      'tela-treinos.mp4': 'tela-treinos.mp4',
      'evolucao-rotina.mp4': 'evolucao-rotina.mp4',
      'relatar-dor.mp4': 'relatar-dor.mp4',
    };
    const asset = allowed[filename];
    if (!asset) return response.status(404).send('Arquivo não encontrado');

    const filePath = join(process.cwd(), 'public', 'landing', asset);
    const fileSize = statSync(filePath).size;
    response.setHeader('Accept-Ranges', 'bytes');
    response.setHeader('Content-Type', 'video/mp4');
    response.setHeader('Cache-Control', 'public, max-age=604800, immutable');

    if (!range) {
      response.setHeader('Content-Length', fileSize);
      return createReadStream(filePath).pipe(response);
    }

    const [startText, endText] = range.replace('bytes=', '').split('-');
    const start = Number(startText);
    const end = endText ? Number(endText) : Math.min(start + 1024 * 1024 - 1, fileSize - 1);
    if (!Number.isFinite(start) || start < 0 || end >= fileSize || start > end) {
      response.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
      return response.end();
    }
    response.status(206);
    response.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    response.setHeader('Content-Length', end - start + 1);
    return createReadStream(filePath, { start, end }).pipe(response);
  }

  // Sem isso, uma tela travada no app do aluno (ex: durante a entrevista, o momento mais critico
  // pra conversao) simplesmente some sem ninguem saber — nem o treinador fica sabendo que
  // aconteceu, e muito menos em qual tela/erro exato. Ja custou pelo menos uma venda perdida.
  @Post('client-errors')
  async reportClientError(@Body() body: { message?: string; componentStack?: string; userEmail?: string }) {
    const message = String(body.message ?? 'Erro sem mensagem').slice(0, 500);
    const componentStack = String(body.componentStack ?? '').slice(0, 1000);
    const userEmail = body.userEmail ? String(body.userEmail).slice(0, 200) : 'nao identificado (aluno pode nao estar logado ainda)';
    await this.telegram.notifyCoach(
      `⚠️ O app do aluno travou (tela de erro exibida)\n\nAluno: ${userEmail}\nErro: ${message}\n\nOnde:\n${componentStack || 'sem detalhe de componente'}`,
    );
    return { received: true };
  }

  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'panzeri-run-api',
      version: '2026.07.03-r7',
      planEngine: 'rules-v6',
    };
  }

  // 05/10/2026: duas versoes diferentes de Termos/Politica conviviam (estas e /termos-de-uso, /politica-privacidade).
  // Agora ha uma fonte unica (legal/legal-content.ts); as URLs antigas /legal/* so redirecionam para as canonicas.
  @Get('legal/terms')
  @Redirect(LEGAL_PATHS.terms, 301)
  terms() {
    return;
  }

  @Get('legal/privacy')
  @Redirect(LEGAL_PATHS.privacy, 301)
  privacy() {
    return;
  }

  // Resumo da tela "Privacidade e dados" do app: mesmas frases dos documentos publicos.
  @Get('legal/summary')
  legalSummary() {
    return LEGAL_SUMMARY;
  }
}
