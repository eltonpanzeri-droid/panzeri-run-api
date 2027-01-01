// Landing reestruturada em 21/12/2026. Marca oficial: um so' verde (#B1F700) e azul-marinho (#06122B). Celular primeiro, sem rolagem lateral da pagina (so' dentro dos carrosseis).
export const styles = `
:root{--navy:#06122B;--navy-2:#0C1D42;--blue:#132A54;--green:#B1F700;--paper:#F4F6FA;--muted:#55627a;--line:#dde3ee}
*{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:80px;-webkit-text-size-adjust:100%}
body{margin:0;padding-bottom:76px;font-family:Manrope,system-ui,sans-serif;line-height:1.55;color:var(--navy);background:var(--navy);overflow-x:hidden}
main{overflow-x:clip}
img,video{display:block;max-width:100%}
a{color:inherit;text-decoration:none}
button{font:inherit}
h1,h2,h3{line-height:1.08;letter-spacing:-.035em;margin:.3em 0;overflow-wrap:break-word}
h1{font-size:clamp(2.5rem,5.6vw,4.4rem)}
h2{font-size:clamp(2rem,5.5vw,3.6rem)}
h1 em{font-style:normal;color:var(--green)}
.skip{position:absolute;left:-999px}.skip:focus{left:16px;top:16px;background:#fff;padding:10px;z-index:200}
.topbar{position:fixed;z-index:50;top:0;left:0;right:0;height:68px;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 clamp(16px,5vw,72px);color:#fff;background:rgba(6,18,43,.92);backdrop-filter:blur(14px)}
.topbar .brand img{width:150px;height:auto}
.topbar nav{display:flex;gap:18px;font-size:.82rem;color:#c5cfe0;white-space:nowrap}
section{padding:80px clamp(20px,6vw,96px)}
section>*{max-width:1120px;margin-left:auto;margin-right:auto;min-width:0}
.dark{background:var(--navy);color:#fff}
.dark-2{background:var(--navy-2);color:#fff}
.light{background:var(--paper);color:var(--navy)}
.eyebrow{display:block;font-size:.74rem;font-weight:800;letter-spacing:.15em;color:var(--blue)}
.dark .eyebrow,.dark-2 .eyebrow{color:var(--green)}
.heading p{max-width:760px;font-size:1.08rem;color:var(--muted)}
.dark .heading p{color:#c5cfe0}.dark .heading b{color:#fff}
.section-note{max-width:760px;margin:40px auto 24px;font-size:1.05rem;color:var(--muted)}
.dark .section-note,.dark-2 .section-note{color:#c5cfe0}
.hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:48px;align-items:center;padding-top:116px}
.hero>*{margin:0}
.lead{font-size:1.2rem;color:#d3dbea}
blockquote{margin:24px 0;padding-left:18px;border-left:3px solid var(--green);font-size:1.15rem;font-weight:700}
blockquote cite{display:block;margin-top:8px;font-style:normal;font-weight:500;font-size:.82rem;opacity:.75}
blockquote.big{font-size:clamp(1.2rem,2.6vw,1.7rem);margin:32px auto}
.hero-photo img{width:100%;height:auto;border-radius:28px}
.button{display:inline-flex;justify-content:center;align-items:center;background:var(--green);color:var(--navy);font-weight:800;border-radius:999px;padding:15px 24px}
.button-small{padding:10px 18px;font-size:.84rem}
.button-wide{width:100%;max-width:440px}
.cta{margin-top:48px;text-align:center}
.hero .cta{margin-top:26px;text-align:left}
.cta-phrase{margin:0 0 14px;font-size:1.2rem;font-weight:800}
.cta-price{display:block;margin-top:12px;text-align:center;font-size:.78rem;opacity:.75}
.hero .cta-price{text-align:left}
.store-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.hero .store-actions{justify-content:flex-start}
.ios .store-apple{order:-1}
.store-actions{align-items:center}
.store-badge{display:block;line-height:0}
.store-badge img{width:auto}
.store-apple img{height:56px}
.store-play img{height:73px;margin:-8.5px 0}
.rail-wrap{margin-top:34px}
.rail{display:flex;gap:16px;align-items:flex-start;overflow-x:auto;overscroll-behavior-inline:contain;scroll-snap-type:inline mandatory;padding-bottom:12px;scrollbar-color:var(--green) transparent}
.rail-hint{display:block;font-size:.74rem;opacity:.6}
.card{flex:0 0 min(270px,76%);margin:0;scroll-snap-align:start;min-width:0}
.card img,.card video{width:100%;border-radius:20px;border:1px solid var(--line)}
.card-chat img{height:auto}
.card-video video{aspect-ratio:9/16;object-fit:contain;background:#000}
.card-screen{flex-basis:min(380px,84%)}
.card-screen img{height:auto;background:#fff}
.card figcaption{padding:10px 4px 0;font-weight:700;font-size:.9rem}
.phone-frame{position:relative;background:#0a0a0c;border:1px solid rgba(255,255,255,.14);border-radius:34px;padding:12px 10px 20px;box-shadow:0 18px 40px rgba(0,0,0,.45)}
.phone-frame::before{content:"";position:absolute;top:0;left:50%;transform:translateX(-50%);width:84px;height:18px;background:#0a0a0c;border-radius:0 0 12px 12px;z-index:1}
.phone-frame::after{content:"";position:absolute;bottom:7px;left:50%;transform:translateX(-50%);width:84px;height:4px;border-radius:2px;background:rgba(255,255,255,.28)}
.phone-frame img,.phone-frame video{border-radius:20px;border:none;display:block;width:100%}
.card-screen.phone .phone-frame{max-width:260px;margin:0 auto}
figure.card-screen.phone{margin:34px 0 0;text-align:center}
.screen-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px;margin-top:34px}
.screen-pair figure.card-screen.phone{margin:0}
figure.card-screen.phone figcaption{padding:12px 4px 0;font-weight:700;font-size:.9rem;max-width:400px;margin:0 auto}
.dark figure.card-screen.phone figcaption,.dark-2 figure.card-screen.phone figcaption{color:#c5cfe0}
.scroll-cue{display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:34px;font-size:.82rem;color:#c5cfe0;opacity:.85}
.scroll-cue svg{animation:scrollbounce 1.6s ease-in-out infinite}
@keyframes scrollbounce{0%,100%{transform:translateY(0)}50%{transform:translateY(7px)}}
.voice{display:flex;flex-wrap:wrap;gap:12px;margin-top:24px}
.voice span{background:var(--green);color:var(--navy);font-weight:800;border-radius:999px;padding:12px 20px}
.split{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:40px;align-items:start}
.split .card{justify-self:center;width:100%;max-width:240px}
.box{border:1px solid rgba(255,255,255,.14);border-radius:22px;padding:24px;background:var(--navy-2)}
.intensity-box{margin-top:40px;max-width:820px}
.intensity-box .screen-pair{margin-top:28px}
.box h3{margin-top:0}
.box p,.box small{color:#c5cfe0}
.brands{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0}
.brands li{border:1px solid rgba(255,255,255,.2);border-radius:999px;padding:7px 12px;font-size:.82rem;font-weight:700}
.banner{margin-top:30px}
.banner img{width:100%;max-height:440px;object-fit:cover;object-position:center 30%;border-radius:28px}
.banner figcaption{margin-top:10px;font-weight:700;color:var(--muted)}
.steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;list-style:none;padding:0;margin-top:40px}
.steps li{border:1px solid rgba(255,255,255,.14);border-radius:20px;padding:20px}
.steps b{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--green);color:var(--navy)}
.steps h3{font-size:1.1rem;margin:14px 0 6px}
.steps p{margin:0;font-size:.9rem;color:#c5cfe0}
.light .steps li{border-color:var(--line)}
.light .steps p{color:var(--muted)}
.disclaimer{font-size:.8rem;opacity:.7;text-align:center;margin-top:28px}
.method{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:48px;align-items:center}
.method>*{margin:0}
.method p,.creds{color:#c5cfe0}
.method-image img{width:100%;max-height:600px;object-fit:cover;border-radius:28px}
.method-image-pair{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.method-image-pair img{max-height:320px;object-position:top}
.technical-responsible{margin-top:20px;padding:14px 18px;border-left:3px solid var(--green);background:rgba(177,247,0,.07);border-radius:0 12px 12px 0;font-size:.92rem;color:#c5cfe0}
.technical-responsible b{color:#fff}
.pricing-intro{max-width:720px;margin:0 auto 36px;text-align:center}
.pricing-intro .includes{max-width:560px;margin:24px auto 0;text-align:left}
.includes{list-style:none;padding:0}
.includes li{padding:11px 0;border-bottom:1px solid var(--line)}
.includes li:before{content:'✓';font-weight:900;color:var(--blue);margin-right:10px}
.price-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;align-items:stretch;margin:0 0 36px}
.price-card{position:relative;background:var(--navy);color:#fff;border-radius:28px;padding:34px 22px;text-align:center;display:flex;flex-direction:column}
.price-card-featured{border:2px solid var(--green)}
.plan-badge{position:absolute;top:-13px;left:50%;transform:translateX(-50%);background:var(--green);color:var(--navy);font-size:.68rem;font-weight:900;letter-spacing:.04em;padding:5px 14px;border-radius:999px;white-space:nowrap}
.plan-label{font-size:.72rem;font-weight:800;letter-spacing:.14em;color:var(--green)}
.price{display:flex;align-items:baseline;justify-content:center;gap:4px;margin:12px 0 4px}
.price strong{font-size:2.6rem;line-height:1;letter-spacing:-.04em}
.price-total{font-size:.82rem;opacity:.78;margin:0 0 4px}
.price-savings{font-size:.78rem;font-weight:800;color:var(--green);margin:0 0 14px}
.plan-trial{display:block;margin-top:auto;padding-top:14px;font-size:.78rem;opacity:.85}
.pricing-cta{text-align:center}
.faq-list{max-width:900px}
.faq details{border-top:1px solid var(--line);padding:20px 0}
.faq summary{cursor:pointer;font-weight:800}
.faq details p{color:var(--muted)}
.final{text-align:center}
.footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px;padding:32px clamp(20px,6vw,96px);background:#030A1A;color:#8f9bb3;font-size:.78rem}
.footer img{width:150px;height:auto}
.footer div{display:flex;flex-wrap:wrap;gap:16px}
.sticky-cta{position:fixed;z-index:60;left:0;right:0;bottom:0;display:flex;justify-content:center;padding:10px 16px calc(10px + env(safe-area-inset-bottom));background:rgba(6,18,43,.96);border-top:1px solid rgba(255,255,255,.14)}
.store-modal{position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;padding:20px}
.store-modal[hidden]{display:none}
.store-modal-backdrop{position:absolute;inset:0;background:rgba(3,10,26,.78)}
.store-modal-card{position:relative;width:100%;max-width:380px;padding:34px 24px;border-radius:24px;background:var(--navy-2);color:#fff;border:1px solid rgba(255,255,255,.14);text-align:center}
.store-modal-close{position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:transparent;color:#fff;cursor:pointer}
body.modal-open{overflow:hidden}
@media(max-width:900px){
.topbar nav{display:none}
.hero,.method,.split,.screen-pair{grid-template-columns:minmax(0,1fr)}
.price-cards{grid-template-columns:minmax(0,1fr)}
.price-card-featured{order:-1}
.method-image-pair{grid-template-columns:1fr 1fr}
.method-image-pair img{max-height:220px;object-position:top}
.steps{grid-template-columns:minmax(0,1fr)}
.steps li{display:flex;gap:14px}.steps b{flex:0 0 34px}.steps h3{margin-top:4px}
.hero-photo{max-width:480px;width:100%;margin:0 auto}
.footer{flex-direction:column;text-align:center}
}
@media(max-width:620px){
section{padding:60px 20px}
.hero{padding-top:96px;gap:30px}
.topbar .button-small{display:none}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;
