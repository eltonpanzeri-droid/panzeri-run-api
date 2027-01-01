import { CHECKOUT_URL, PLANS, TRIAL_DAYS, WEB_PRICE } from './landing/data';
import { styles } from './landing/styles';
import { script } from './landing/script';

// Landing reestruturada em 25/12/2026: a pagina ataca a incerteza do corredor (treinar certo, se machucar,
// evoluir, entender o cronograma) intercalando duvida -> prova social -> funcionalidade, em vez de so' listar
// recursos. Relatos em public/landing2 com telefones e e-mail borrados. Strava nao e' citado no texto da pagina
// (ordem de Elton); so' aparece dentro de relato de aluna. Botoes de loja (selos) so' aparecem no preco e no
// final da pagina: no meio, o CTA e' o botao fixo com o preco, que abre o seletor de loja.
const config = JSON.stringify({ checkoutUrl: CHECKOUT_URL }).replace(/</g, '\\u003c');

// Selos OFICIAIS em portugues (Apple Marketing Tools e pagina de selos do Google Play), sem nenhuma alteracao; nao redesenhar nem trocar por icones proprios.
const storeButtons = () => `<div class="store-actions">
  <a class="store-badge store-play" href="https://play.google.com/store/apps/details?id=com.panzerirun.app" data-store="play" data-track="store_play_click" target="_blank" rel="noopener" aria-label="Baixar Panzeri Run na Google Play"><img src="/landing2-assets/selo-google-play.png" alt="Disponível no Google Play" width="646" height="250"></a>
  <a class="store-badge store-apple" href="https://apps.apple.com/br/app/panzeri-run/id6805618958" data-store="apple" data-track="store_apple_click" target="_blank" rel="noopener" aria-label="Baixar Panzeri Run na App Store"><img src="/landing2-assets/selo-app-store.svg" alt="Baixe na App Store" width="120" height="40"></a>
</div>`;

const priceLine = `<small class="cta-price">${TRIAL_DAYS} dias grátis, depois ${WEB_PRICE} por mês (ou menos, no semestral e no anual). Cancele quando quiser, inclusive durante o teste.</small>`;
// CTA no meio da página: só o botão fixo que abre o seletor de loja (sem selos ali no meio).
const cta = (phrase: string) => `<div class="cta"><p class="cta-phrase">${phrase}</p><a class="button" href="#assinar" data-scroll-cta data-track="section_cta_click">Começar agora · ${TRIAL_DAYS} dias grátis</a>${priceLine}</div>`;
// CTA final: aqui sim, com os selos das lojas (é o fim da página).
const ctaFinal = (phrase: string) => `<div class="cta"><p class="cta-phrase">${phrase}</p>${storeButtons()}${priceLine}</div>`;

const priceCard = (plan: (typeof PLANS)[number]) => {
  const monthlyValue = ('monthly' in plan ? plan.monthly : plan.price).replace('R$', '').trim();
  const totalLine = 'monthly' in plan && plan.monthly
    ? `<p class="price-total">${plan.price} a cada ${plan.period}</p><p class="price-savings">Economize ${plan.savingsPercent}% vs. o mensal</p>`
    : `<p class="price-total">Cobrado todo mês</p>`;
  return `<article class="price-card${'featured' in plan && plan.featured ? ' price-card-featured' : ''}">
    ${'badge' in plan && plan.badge ? `<span class="plan-badge">${plan.badge}</span>` : ''}
    <span class="plan-label">${plan.label.toUpperCase()}</span>
    <div class="price"><small>R$</small><strong>${monthlyValue}</strong><span>/mês</span></div>
    ${totalLine}
    <small class="plan-trial">${TRIAL_DAYS} dias grátis antes da 1ª cobrança</small>
  </article>`;
};

const chat = (file: string, alt: string, caption: string) =>
  `<figure class="card card-chat"><img src="/landing2-assets/relato-${file}.jpg" alt="${alt}" loading="lazy"><figcaption>${caption}</figcaption></figure>`;

const video = (file: string, caption: string) =>
  `<figure class="card card-video"><video controls preload="none" playsinline data-name="relato-${file}.mp4" poster="/landing2-assets/relato-${file}-capa.jpg"><source src="/landing2-media/relato-${file}.mp4" type="video/mp4"></video><figcaption>${caption}</figcaption></figure>`;

const screen = (file: string, alt: string, caption: string) =>
  `<figure class="card card-screen"><img src="/landing2-assets/tela-${file}.jpg" alt="${alt}" loading="lazy"><figcaption>${caption}</figcaption></figure>`;

const rail = (label: string, items: string[]) =>
  `<div class="rail-wrap"><div class="rail" tabindex="0" role="region" aria-label="${label}">${items.join('')}</div><small class="rail-hint">Deslize para o lado para ver mais →</small></div>`;

const heading = (eyebrow: string, title: string, text: string) =>
  `<div class="heading"><span class="eyebrow">${eyebrow}</span><h2>${title}</h2><p>${text}</p></div>`;

export const LANDING_PAGE_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
<script type="text/javascript">
    (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "yibnn0x7im");
</script>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-ZJXHZVSDL8"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-ZJXHZVSDL8');
</script>
<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','1019622314418918');fbq('track','PageView');</script><noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=1019622314418918&ev=PageView&noscript=1"/></noscript>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Há um lugar para você na corrida. Programa de treino individualizado, mesmo começando do zero e sem relógio, com a metodologia Elton Panzeri.">
<meta name="theme-color" content="#06122B">
<link rel="icon" href="/landing-assets/panzeri-run-logo.png">
<link rel="canonical" href="https://eltonpanzeripersonal.com.br/">
<meta property="og:type" content="website">
<meta property="og:title" content="Panzeri Run: há um lugar para você na corrida">
<meta property="og:description" content="Comece de onde está. O Panzeri Run monta seu programa de treino e acompanha como você se sente a cada semana.">
<meta property="og:url" content="https://eltonpanzeripersonal.com.br/">
<meta property="og:locale" content="pt_BR">
<meta name="twitter:card" content="summary">
<title>Panzeri Run: Há um lugar para você na corrida</title>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication","name":"Panzeri Run","applicationCategory":"HealthApplication","description":"Programa de treino de corrida individualizado."}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${styles}</style>
</head>
<body>
  <a class="skip" href="#conteudo">Ir para o conteúdo</a>
  <header class="topbar">
    <a class="brand" href="#inicio" aria-label="Panzeri Run, início"><img src="/landing-assets/panzeri-run-nome.png" alt="Panzeri Run" width="168"></a>
    <nav aria-label="Navegação principal">
      <a href="#sem-relogio">Dispositivos e integrações</a>
      <a href="#como-funciona">Como funciona</a>
      <a href="#historias">Histórias</a>
      <a href="#inspirar">Relatos</a>
      <a href="#metodo">Metodologia</a>
      <a href="#tour">Demonstração</a>
      <a href="#assinar">Preço</a>
    </nav>
    <a class="button button-small" href="#assinar" data-scroll-cta data-track="header_cta_click">${TRIAL_DAYS} dias grátis</a>
  </header>

  <main id="conteudo">
    <section class="hero dark" id="inicio" data-track-view="hero_view">
      <div class="hero-copy">
        <span class="eyebrow">A SUA MELHOR PREPARAÇÃO</span>
        <h1>A segurança que você procurava para os seus treinos.</h1>
        <p class="lead">Chega de dúvidas se está fazendo algo errado, se como está treinando vai mesmo levar aos melhores resultados. Não treine mais com medo de se machucar ou de não saber como progredir a carga de treinamento. Deixe alguém com conhecimento real decidir o seu treino e planejar sua programação, semana a semana, a partir do que você realmente consegue fazer: analisando principalmente os dados do seu treino e o que você nos conta sobre como está a sua evolução.</p>
        <a class="scroll-cue" href="#duvida-1" data-hero-scroll data-track="hero_scroll_click"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v15m0 0-6-6m6 6 6-6"/></svg>Veja como isso funciona.</a>
      </div>
      <div class="hero-photo"><div class="phone-frame"><img src="/landing2-assets/hero-app.jpg" alt="Tela inicial do Panzeri Run mostrando o treino do dia e a semana do aluno" width="808" height="1600"></div></div>
    </section>

    <section class="dark" id="duvida-1" data-track-view="doubt_evolution_view">
      ${heading('SERÁ QUE ISSO ESTÁ ME LEVANDO A ALGUM LUGAR?', 'Chega de treinar sem saber se está evoluindo.', 'Antes do primeiro treino, uma entrevista aprofundada: sua experiência, sua rotina, os dias que você tem, suas dores e o que você deseja viver. O Panzeri Run escreve seu programa a partir disso: pace, distância e duração de cada parte, o volume da sessão e o volume da semana. Toda semana, você vê onde estava e onde chegou.')}
      ${rail('Relatos de quem via a própria evolução', [
        video('100m-ate-10km', '“Não conseguia correr nem 100 metros e hoje eu fiz 10 km.”'),
        video('dia1-um-dia', 'Do “Dia 1” ao “Um dia”: a evolução vista por quem correu.'),
        chat('quase-desisti', 'Conversa em que a aluna conta que estava desistindo da corrida e que agora está conseguindo', '“Eu já estava desistindo da corrida.”'),
        video('wanderson', 'Wanderson: “Treinar é diferente de correr!”'),
      ])}
      ${cta('Seu primeiro passo cabe na sua rotina.')}
    </section>

    <section class="light" id="como-funciona" data-track-view="flow_view">
      ${heading('COMO FUNCIONA', 'Um ciclo que se ajusta a você, toda semana.', 'Não é uma fórmula igual pra todo mundo: é o que a sua semana mostrou.')}
      <ol class="steps">
        <li><b>1</b><div><h3>Entrevista</h3><p>Sua experiência com a corrida, lesões e dores que já teve, os dias e horários que você realmente tem, se usa relógio ou só o celular, a prova que você mira e seu ciclo menstrual, quando for o caso. Nada disso fica guardado. Tudo entra no seu programa.</p></div></li>
        <li><b>2</b><div><h3>Programa de treino</h3><p>Sua semana nasce dessas respostas. Corrida, musculação e fortalecimento, no espaço que você realmente tem, nos dias que você realmente pode treinar, no ritmo do seu momento agora, como primeiro passo de um ciclo que vai se ajustando toda semana, a partir do que você mesma vai mostrando pra gente.</p></div></li>
        <li><b>3</b><div><h3>Você treina e conta</h3><p>Corrida, musculação ou fortalecimento, do jeito que o programa pediu. Depois, você conta como foi: como se sentiu, o que doeu, o que foi fácil, o que custou mais do que devia. Esse relato não é só um registro: dá início à próxima etapa do ciclo.</p></div></li>
        <li><b>4</b><div><h3>Analisamos</h3><p>Cruzamos o que você sentiu, suas dores, seu sono e o que realmente conseguiu entregar com os dados de ritmo e frequência cardíaca, se você usa relógio.</p></div></li>
        <li><b>5</b><div><h3>Próxima semana</h3><p>Avançar, manter ou reduzir, olhando o conjunto da sua semana, não um treino isolado. O ciclo continua: você entra, conta, treina, relata, a gente ajusta, de novo e de novo, sempre o programa seguindo você, nunca o contrário.</p></div></li>
      </ol>
      ${video('orientacao-semana', 'Elton pediu uma semana mais leve pro Réveillon, contou o motivo, e o Panzeri Run ajustou o programa.')}
      <p class="section-note">Você quer ser desafiada a evoluir com segurança, não aprisionada por um programa que não entende sua vida. A rotina muda sem avisar, e às vezes o treino precisa mudar de dia com ela. No Panzeri Run, mover ou desvincular um treino dentro da semana não é só uma função prática: muda também como o seu corpo responde àquele treino, e o programa leva esse efeito em conta já na prescrição da semana seguinte.</p>
      ${video('mover-treino-semana', 'Veja como mover ou desvincular um treino dentro da semana, sem perder o fio da sua evolução.')}
      ${cta('Tenha um programa de treino que escuta você.')}
    </section>

    <section class="light" id="evolucao" data-track-view="progression_view">
      ${heading('SER RECONHECIDA', 'Sua evolução aparece.', 'Melhores marcas, conquistas, volume e trajetória. A evolução não é uma linha reta: os três cortes da nossa marca são isso, avançar, oscilar e voltar mais alto.')}
      ${rail('Telas de evolução', [
        screen('marcas', 'Tela com as melhores marcas em 5 km, 10 km, meia maratona e maratona', 'Suas melhores marcas.'),
        screen('conquistas', 'Tela de conquistas e trajetória', 'Conquistas e trajetória.'),
        screen('volume', 'Gráfico do volume semanal de treino', 'Seu volume ao longo das semanas.'),
      ])}
      ${rail('Alunas mostrando a evolução', [
        video('duane-10km', 'Duane: 10 km com ritmo abaixo de 6:00 por km.'),
        video('duda-9km', 'Duda: “A brincadeira tá ficando séria.”'),
        chat('thairine-evolucao', 'Thairine contando que a evolução está surreal', 'Thairine: “A evolução é surreal.”'),
      ])}
      <p class="disclaimer">Cada pessoa evolui no seu ritmo. Os relatos são experiências individuais e não garantem o mesmo resultado.</p>
      ${cta('Veja a sua evolução ganhar forma.')}
    </section>

    <section class="dark" id="objetivo" data-track-view="goal_view">
      ${heading('SERÁ QUE EU CONSIGO?', 'Tem gente que também duvidava e conseguiu.', 'Uma meta de prova pode ser terminar, pode ser bater um tempo. Essas alunas chegaram lá, treinando com o Panzeri Run.')}
      ${rail('Vídeos de quem alcançou a meta', [
        video('lucelane-21km', 'Lucelane agradece os primeiros 21 km.'),
        video('thairine-24km', 'Thairine no final dos 24 km.'),
        chat('meia-2h27', 'Conversa em que a aluna conta que fez os 21 km em 2h27', '“Fiz os 21km em 2h27.”'),
        chat('primeiros-21km', 'Aluna feliz com os primeiros 21 km já pensando nos 42 km', 'Depois dos 21 km, já pensando nos 42.'),
      ])}
      ${cta('O próximo objetivo pode ser o seu.')}
    </section>

    <section class="dark" id="sem-relogio" data-track-view="product_view">
      ${heading('NÃO PRECISA DE RELÓGIO', 'Seu celular marca o treino e avisa o ritmo.', 'Toque em <b>Iniciar treino</b> e o Panzeri Run passa a registrar seu percurso pelo GPS: a distância percorrida, o pace e a velocidade, em tempo real. Quando o treino pede uma faixa de ritmo para aquele trecho, o aplicativo compara continuamente o que você está correndo agora com o que foi prescrito. Se você sair da faixa por alguns segundos seguidos, ele avisa em voz alta, sem precisar olhar pro celular: <b>“Reduza o ritmo”</b> ou <b>“Acelere o ritmo”</b> e também vibra. Assim você treina na intensidade certa olhando pro caminho, não pra tela.')}
      <div class="voice" aria-label="Avisos por voz durante o treino"><span>🔊 “Reduza o ritmo.”</span><span>🔊 “Acelere o ritmo.”</span></div>
      ${rail('Alunos falando sobre gravar o treino', [
        video('gravar-treino', 'Aluna conta o que achou de gravar o treino pelo Panzeri Run.'),
        video('aluno-gravar', 'Aluno fala sobre marcar o treino com o Panzeri Run.'),
      ])}
      <div class="split">
        <div class="box">
          <h3>Já tem relógio? Conecte o seu.</h3>
          <ul class="brands"><li>Apple Watch · Apple Saúde</li><li>Garmin</li><li>Polar</li><li>COROS</li><li>Samsung</li><li>Zepp · Amazfit</li><li>Wahoo</li><li>Health Connect</li></ul>
          <small>Os dados coletados dependem do que cada marca permite e da sua autorização.</small>
          <figure class="card-screen phone"><div class="phone-frame"><img src="/landing2-assets/app-integracoes-real.png" alt="Tela do Panzeri Run mostrando a conexão com relógios, com o COROS já conectado" loading="lazy"></div></figure>
        </div>
        <div class="box">
          <h3>Já treinava? Traga sua história.</h3>
          <p>Você pode importar os treinos que registrou em outros aplicativos. Você não perde nada do que já viveu: aquela evolução continua com você, e vira mais informação pra entendermos do que você é capaz.</p>
        </div>
        ${video('aviso-relogio', 'O aviso de programa novo chegando no relógio.')}
      </div>
      ${cta('Grave seu próximo treino com o celular que você já tem.')}
    </section>

    <section class="light" id="duvida-4" data-track-view="doubt_gratitude_view">
      ${heading('TÁ INDO NO RITMO CERTO?', 'Cada semana, um pouco melhor que a anterior.', 'Assim que você abre o aplicativo, vê sua semana inteira: o que fazer hoje, o que você já treinou, a medalha que já conquistou. Deixamos o planejamento sempre visível, do início ao fim da semana, para que você nunca precise adivinhar o próximo passo nem duvidar do que está por vir.')}
      <figure class="card-screen phone"><div class="phone-frame"><img src="/landing2-assets/tela-semana.jpg" alt="Tela inicial com a semana, o treino do dia e a medalha conquistada" loading="lazy"></div><figcaption>Seu dia e sua semana logo na abertura.</figcaption></figure>
      ${rail('O que dizem sobre as atualizações', [
        chat('thais-melhor', 'Thais comparando o Panzeri Run com outros que já usou', 'Thais: “Esse foi o melhor.”'),
        chat('luiza-atualizacao', 'Luiza elogiando as atualizações constantes', 'Luiza: “Cada dia que entro uma atualização nova.”'),
      ])}
      ${cta('Sinta sua evolução, toda semana.')}
    </section>

    <section class="dark" id="duvida-5" data-track-view="doubt_understand_view">
      ${heading('NÃO SABE SE VAI CONSEGUIR SEGUIR?', 'O aplicativo explica cada parte do treino para você.', 'A dúvida de saber se vai conseguir entender o próprio treino vem da falta de clareza, não da capacidade física. Por isso cada tela do Panzeri Run explica o que você precisa fazer e por quê.')}
      <div class="box intensity-box">
        <h3>Como sabemos qual é a sua melhor intensidade?</h3>
        <p>Não é um chute. A entrevista já conta sua experiência e seu objetivo. Se você já fez um teste, ergoespirometria, Cooper, 5 km, lactato, é só informar o resultado. Se nunca fez, o Panzeri Run prescreve um teste de 3 km, validado pela ciência, só pra descobrir suas zonas de treino. Esse resultado se junta à entrevista e ao que você vai conseguindo entregar nos treinos, semana a semana, pra prescrever a zona certa pra cada objetivo do seu treino.</p>
        <div class="screen-pair">
          <figure class="card-screen phone"><div class="phone-frame"><img src="/landing2-assets/app-teste-fisico.png" alt="Tela do Panzeri Run com o teste de 3 km e a opção de informar resultado de outro teste" loading="lazy"></div><figcaption>Já fez um teste? Conta pra gente. Não fez? A gente prescreve um.</figcaption></figure>
          <figure class="card-screen phone"><div class="phone-frame"><img src="/landing2-assets/app-como-ler-zonas.png" alt="Tela do Panzeri Run explicando como ler as zonas de treino, com transparência sobre seus limites" loading="lazy"></div><figcaption>Suas zonas, com transparência sobre os limites de cada número.</figcaption></figure>
        </div>
      </div>
      <figure class="card-screen phone"><div class="phone-frame"><img src="/landing2-assets/app-zonas-individualizadas.png" alt="Tela do Panzeri Run mostrando as zonas de treino ajustadas, com o motivo da mudança explicado" loading="lazy"></div><figcaption>O treino muda para o que você consegue agora, sem afastar você da corrida.</figcaption></figure>
      ${cta('Treine sabendo exatamente o porquê de cada treino.')}
    </section>

    <section class="light" id="historias" data-track-view="stories_view">
      ${heading('PERTENCER', 'A linha de largada também é sua.', 'Primeira prova, primeira medalha, sua primeira grande conquista. O programa de treino é ajustado à prova que você escolher.')}
      <figure class="banner"><img src="/landing2-assets/hero-elton.jpg" alt="Elton Panzeri correndo e comemorando na Maratona do Rio" loading="lazy"><figcaption>Elton Panzeri também é corredor, também é maratonista.</figcaption></figure>
      <figure class="banner"><img src="/landing2-assets/cards-pertencer.jpg" alt="Grupo de corredores comemorando com medalhas depois de uma prova" loading="lazy"></figure>
      <figure class="card-screen phone"><div class="phone-frame"><img src="/landing2-assets/app-prova-alvo.png" alt="Tela do Panzeri Run com as metas de prova, mostrando uma maratona em andamento e uma prova já concluída" loading="lazy"></div><figcaption>Cada prova sua, registrada: a que já passou e a que está vindo.</figcaption></figure>
      ${rail('Vídeos de conquistas em provas', [
        video('pampulha', 'Thalita: sua primeira grande conquista internacional.'),
        video('paula-audio', 'Paula agradece a conquista dos primeiros 5 km.'),
        video('lucelane-10km', 'Lucelane com a medalha dos 10 km.'),
        video('primeiros-24km', 'A alegria de correr 24 km pela primeira vez.'),
        video('completando-24km', 'Completando os 24 km.'),
        video('mais-um-5km', 'Mais uma prova de 5 km para a conta.'),
      ])}
      ${rail('Mensagens sobre provas', [
        chat('paula-5km-foto', 'Publicação de Paula correndo os primeiros 5 km', 'Paula nos primeiros 5 km.'),
        chat('paula-5km-texto', 'Texto de Paula sobre vencer a si mesma nos primeiros 5 km', '“Foi sobre vencer a mim mesma.”'),
        chat('tiago-5km', 'Resultado de prova de 5 km de Tiago, segundo na categoria', 'Tiago: 2º na categoria nos 5 km.'),
        chat('roberta', 'Duas corredoras depois de 20 km, com elogio ao Panzeri Run', 'Roberta: 20 km em boa companhia.'),
      ])}
      <blockquote class="big">“Hoje foi muito mais do que correr 5 km. Foi sobre vencer a mim mesma. Sempre tive medo de me desafiar, de não conseguir e de me decepcionar. Mas hoje foi diferente. Senti uma adrenalina que me fez seguir em frente, encarar minhas limitações, silenciar um pouco as cobranças e acreditar que eu era capaz. Pela primeira vez, corri os 5 km. Hoje não foi sobre pace, tempo ou performance. Foi sobre coragem, superação e a alegria de provar para mim mesma que eu consigo.”<cite>Paula, aluna do Panzeri Run</cite></blockquote>
      ${cta('Escolha a sua próxima prova.')}
    </section>

    <section class="method dark-2" id="metodo" data-track-view="comparison_view">
      <div class="method-image"><img src="/landing2-assets/metodologia-elton-floripa.jpg" alt="Elton Panzeri comemorando na Maratona de Floripa" loading="lazy"></div>
      <div>
        <span class="eyebrow">METODOLOGIA PANZERI</span>
        <h2>A ciência do esporte aplicada à sua vida.</h2>
        <p>A metodologia de Elton Panzeri, baseada na ciência, somada à capacidade de análise da inteligência artificial para montar o programa de cada corredor. Já com rotina de performance e dúvida se ainda dá pra melhorar? Essa é a nossa capacidade analítica de alta precisão, com o que há de mais avançado na literatura científica do esporte como pano de fundo.</p>
        <p>A inteligência artificial hoje está ao alcance de qualquer pessoa, assim como a ciência do esporte sempre esteve. A diferença nunca foi o acesso ao conhecimento, e sim quem ensina esse olhar. No Panzeri Run, a metodologia de Elton orienta essa análise, dentro de um sistema pensado pra isso. Ela é aplicada aos seus dados de treino. Não um chat qualquer, onde seus dados viram só mais uma conversa solta.</p>
        <ul class="creds"><li>Educação Física pela UFMG</li><li>Pós-graduação em Terapia Cognitivo-Comportamental e Neurociência do Comportamento</li><li>Psicologia Positiva e Coaching</li></ul>
        <p class="technical-responsible"><b>Responsável técnico:</b> Elton Panzeri, profissional de Educação Física, CREF 014965-G/MG.</p>
      </div>
    </section>

    <section class="dark" id="inspirar">
      ${heading('SER EXEMPLO', 'Sua conquista puxa outras pessoas.', 'Cada marca sua vira uma medalha guardada no seu perfil: a sua evolução, visível, sempre que você quiser ver. Cada treino e cada prova viram uma figurinha pronta pra compartilhar, se você quiser. Quem vê descobre que também pode.')}
      <blockquote class="big">“Eu não tenho palavras ainda pra falar sobre isso. A Silvinha de 15 anos reviveu hoje, que delícia de corrida… Que venha 2027!!! Eu arrasei pra caraí, tá? Puta assessoria de corrida!”<cite>Sílvia, aluna do Panzeri Run</cite></blockquote>
      ${rail('Alunas compartilhando o Panzeri Run', [
        chat('nanda', 'Publicação de Nanda compartilhando a figurinha do treino e dizendo que está adorando', 'Nanda: “Adorando o app.”'),
        video('luiza-elogio', 'Luiza: “Cada dia que entro o app tá melhor.”'),
        chat('thais-5-estrelas', 'Thais dizendo que vai avaliar com 5 estrelas', 'Thais: “5 estrelas.”'),
      ])}
      ${cta('Quer sentir essa emoção também?')}
    </section>

    <section class="light">
      <div class="box intensity-box">
        <h3>Medo de se machucar?</h3>
        <p>Se sentir dor, você conta pra gente. Fazemos perguntas e ajustamos o programa de acordo com o que você consegue fazer. Também orientamos como seguir treinando para melhorar essa dor e quando for necessário buscar uma avaliação mais específica e personalizada. O programa respeita sua individualidade e os dados reais do seu treino, evoluindo com segurança. Mesmo assim, todo programa de treino pode gerar alguma dor, e o Panzeri Run está preparado para isso: a metodologia certa para ajudar você a treinar da melhor forma possível, incluindo exercícios de fortalecimento específicos para cada caso.</p>
        <figure class="card-screen phone"><div class="phone-frame"><img src="/landing2-assets/app-relatar-dor.png" alt="Tela do Panzeri Run perguntando onde dói, depois de um treino" loading="lazy"></div><figcaption>Você conta onde dói, porque a gente quer cuidar de você.</figcaption></figure>
        ${rail('O que dizem sobre o acompanhamento', [
          chat('humanizada', 'Aluna elogiando a consultoria muito humanizada', '“Sua consultoria muito humanizada.”'),
          chat('silvia-programa', 'Sílvia contando que registrou o ciclo menstrual e que o programa é top demais', 'Sílvia: “O programa é top demais.”'),
        ])}
      </div>
    </section>

    <section class="dark" id="tour">
      ${heading('VEJA POR DENTRO', 'Cinco minutos pra conhecer o aplicativo inteiro.', 'Gravamos a tela do Panzeri Run passando pelas principais telas do aplicativo, sem pressa. Dá pra pausar, voltar e ver com calma cada parte antes de decidir.')}
      <figure class="card-screen phone"><div class="phone-frame"><video controls preload="none" playsinline poster="/landing2-assets/relato-tour-app-capa.jpg"><source src="/landing2-media/relato-tour-app.mp4" type="video/mp4"></video></div><figcaption>Um tour completo pelo aplicativo, direto da tela do celular.</figcaption></figure>
    </section>

    <section class="pricing light" id="assinar" data-track-view="pricing_view">
      <div class="pricing-intro">
        <span class="eyebrow">ESCOLHA SEU PLANO</span>
        <h2>${TRIAL_DAYS} dias grátis em qualquer plano.</h2>
        <p>É o dobro do prazo que a lei garante (7 dias) pra você desistir de uma compra online sem pagar nada. Enquanto isso, você usa o Panzeri Run de verdade: treina, recebe o programa ajustado à sua semana e só decide depois de sentir a diferença. Cancele quando quiser, inclusive dentro dos ${TRIAL_DAYS} dias, sem custo.</p>
        <ul class="includes"><li>O Panzeri Run prescreve seu treino: pace, distância e duração de cada parte, volume da sessão e da semana</li><li>Nova semana ajustada ao que você treinou e contou</li><li>Gravação do treino pelo celular, com aviso de ritmo</li><li>Corrida, musculação e fortalecimento</li><li>Integração com relógios e importação do seu histórico</li><li>Evolução, marcas, conquistas e figurinhas para compartilhar</li></ul>
      </div>
      <div class="price-cards">
        ${PLANS.map(priceCard).join('')}
      </div>
      <div class="pricing-cta">
        ${storeButtons()}
        <small class="cta-price">Depois dos ${TRIAL_DAYS} dias grátis, a cobrança começa no plano escolhido. Cancele quando quiser, nas assinaturas da sua conta Google ou Apple.</small>
      </div>
    </section>

    <section class="faq light">
      ${heading('PERGUNTAS FREQUENTES', 'Antes de começar.', '')}
      <div class="faq-list">
        <details><summary>Preciso ter relógio?</summary><p>Não. Você pode gravar o treino pelo próprio Panzeri Run no celular, com o GPS ligado. Se tiver relógio, pode conectar.</p></details>
        <details><summary>Serve para quem nunca correu?</summary><p>Sim, a partir de 18 anos. O programa de treino considera sua experiência, rotina e objetivo.</p></details>
        <details><summary>Tem musculação e fortalecimento?</summary><p>Sim. Eles entram no seu programa de treino de acordo com a sua rotina.</p></details>
        <details><summary>Posso trazer meus treinos antigos?</summary><p>Sim. A gente até recomenda. Os treinos antigos de outros aplicativos são analisados pra compor seu histórico e entender melhor como você está.</p></details>
        <details><summary>Se eu sentir dor, o que acontece?</summary><p>Você conta pra gente. A gente faz perguntas, ajusta o programa de acordo com o que você consegue fazer e orienta como seguir treinando pra melhorar essa dor. Também orientamos quando for necessário buscar uma avaliação mais específica e personalizada.</p></details>
        <details><summary>Posso treinar para diferentes distâncias?</summary><p>Sim. Desde os primeiros quilômetros até 5 km, 10 km, meia maratona, maratona e até ultramaratona, conforme suas condições.</p></details>
        <details><summary>Quanto custa e como cancelo?</summary><p>Mensal ${PLANS[0].price}, semestral ${PLANS[1].price} (${PLANS[1].monthly}/mês) ou anual ${PLANS[2].price} (${PLANS[2].monthly}/mês). Todo plano tem ${TRIAL_DAYS} dias grátis antes da primeira cobrança. Você pode cancelar quando quiser, inclusive durante o teste; se assinou pela loja, é nas assinaturas da sua conta Google ou Apple.</p></details>
      </div>
    </section>

    <section class="final dark">
      <span class="eyebrow">HÁ UM LUGAR PARA VOCÊ</span>
      <h2>Comece hoje.</h2>
      ${ctaFinal('Baixe o Panzeri Run e assine.')}
    </section>
  </main>

  <div class="sticky-cta"><a class="button button-wide" href="#assinar" data-scroll-cta data-track="sticky_cta_click">Começar agora · ${TRIAL_DAYS} dias grátis</a></div>

  <div class="store-modal" id="store-modal" hidden>
    <div class="store-modal-backdrop" data-modal-close></div>
    <div class="store-modal-card" role="dialog" aria-modal="true" aria-labelledby="store-modal-title">
      <button type="button" class="store-modal-close" data-modal-close aria-label="Fechar">✕</button>
      <h3 id="store-modal-title">Baixe o Panzeri Run</h3>
      <p>Escolha a loja do seu celular.</p>
      ${storeButtons()}
    </div>
  </div>

  <footer class="footer"><a class="brand" href="#inicio"><img src="/landing-assets/panzeri-run-nome.png" alt="Panzeri Run" width="168"></a><p>Metodologia, ciência e tecnologia a serviço da sua corrida.</p><div><span>Termos e privacidade disponíveis no fluxo de assinatura</span><a href="https://www.instagram.com/eltonpanzeripersonal/">Instagram</a></div></footer>
  <script id="landing-config" type="application/json">${config}</script>
  <script>${script}</script>
</body>
</html>`;
