# Gera o cabecalho da pagina do Panzeri Run na App Store.
# Usa o ARQUIVO OFICIAL da logo (nunca redesenhar) e o unico verde da marca (#B1F700).
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
AQUI = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(AQUI, '..', '00-logo-oficial', 'panzeri-run-logo-oficial.webp')
LIME, NAVY, BRANCO = (0xB1, 0xF7, 0x00), (0x06, 0x12, 0x2B), (0xFD, 0xFD, 0xFD)
FONTE = r'C:\Windows\Fonts\arialbi.ttf'  # negrito + italico

def gerar(W, H, saida):
    S = W / 1672.0
    bg = Image.new('RGB', (W, H), NAVY)
    # brilhos azuis suaves nos cantos (so azul; nenhum segundo tom de verde)
    glow = Image.new('RGB', (W, H), NAVY); d = ImageDraw.Draw(glow)
    d.ellipse((-0.15*W, 0.55*H, 0.25*W, 1.25*H), fill=(10, 52, 110))
    d.ellipse((0.80*W, -0.30*H, 1.20*W, 0.35*H), fill=(10, 52, 110))
    d.ellipse((0.85*W, 0.70*H, 1.25*W, 1.30*H), fill=(8, 60, 120))
    glow = glow.filter(ImageFilter.GaussianBlur(int(160*S)))
    bg = Image.blend(bg, glow, 0.9).convert('RGBA')
    # faixas diagonais verde-limao (mesma inclinacao do sistema grafico)
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    d.polygon([(0, 0), (0.095*W, 0), (0, 0.44*H)], fill=LIME + (255,))
    d.polygon([(W, 0.20*H), (W, 0.60*H), (0.915*W, 0.62*H)], fill=LIME + (255,))
    for pts, a in (([(0.19*W, 0.03*H), (0.115*W, 0.38*H), (0.05*W, 0.80*H)], 140),
                   ([(0.97*W, 0.66*H), (0.93*W, 0.80*H), (0.89*W, 1.0*H)], 110)):
        d.line(pts, fill=LIME + (a,), width=max(2, int(3*S)))
    bg = Image.alpha_composite(bg, ov)
    # logo oficial, recortada pela area visivel, sem alterar proporcao
    logo = Image.open(LOGO).convert('RGBA'); logo = logo.crop(logo.getbbox())
    lw = int(0.40*W); lh = int(logo.height * lw / logo.width)
    if lh > 0.40*H: lh = int(0.40*H); lw = int(logo.width * lh / logo.height)
    logo = logo.resize((lw, lh), Image.LANCZOS)
    bg.alpha_composite(logo, ((W - lw)//2, int(0.105*H)))
    # frase
    d = ImageDraw.Draw(bg)
    f = ImageFont.truetype(FONTE, int(92*S))
    t1, t2 = 'Sua melhor preparação', 'é aqui.'
    y1 = int(0.555*H)
    d.text((W/2, y1), t1, font=f, fill=BRANCO, anchor='mt')
    y2 = y1 + int(118*S)
    d.text((W/2, y2), t2, font=f, fill=LIME, anchor='mt')
    w2 = d.textlength(t2, font=f); x0 = W/2 - w2/2 - 30*S; x1 = W/2 + w2/2 + 60*S
    yb = y2 + int(122*S)
    d.line([(x0, yb + 8*S), ((x0+x1)/2, yb - 4*S), (x1, yb)], fill=LIME, width=max(3, int(9*S)), joint='curve')
    bg.convert('RGB').save(saida, optimize=True)

if __name__ == '__main__':
    gerar(3840, 2160, os.path.join(AQUI, 'cabecalho-app-store-3840x2160.png'))
    gerar(1672, 941, os.path.join(AQUI, 'cabecalho-app-store-1672x941.png'))
    print('ok')
