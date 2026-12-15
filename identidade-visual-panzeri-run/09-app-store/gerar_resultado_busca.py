# Imagem de "resultado de busca" da App Store: logo OFICIAL, verde unico #B1F700 e TELA REAL do app.
# A tela vem de uma captura real, recortada abaixo do cabecalho (foto/nome/e-mail do aluno ficam de fora).
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
AQUI = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(AQUI, '..', '00-logo-oficial', 'panzeri-run-logo-oficial.webp')
TELA = os.path.join(AQUI, 'tela-treinos-recortada.png')
LIME, NAVY, BRANCO = (0xB1, 0xF7, 0x00), (0x06, 0x12, 0x2B), (0xFD, 0xFD, 0xFD)
BI, RG = r'C:\Windows\Fonts\arialbi.ttf', r'C:\Windows\Fonts\arial.ttf'
W, H = 3072, 2048

def fonte(path, texto, largura):
    s = 40
    while ImageFont.truetype(path, s).getlength(texto) < largura: s += 2
    return ImageFont.truetype(path, s)

def fundo():
    bg = Image.new('RGB', (W, H), NAVY); g = Image.new('RGB', (W, H), NAVY); d = ImageDraw.Draw(g)
    d.ellipse((-400, 900, 800, 2500), fill=(10, 52, 110)); d.ellipse((2300, -700, 3600, 600), fill=(10, 52, 110))
    d.ellipse((1500, 1200, 3400, 2700), fill=(8, 60, 120))
    bg = Image.blend(bg, g.filter(ImageFilter.GaussianBlur(300)), 0.9).convert('RGBA')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    d.polygon([(0, 0), (300, 0), (0, 620)], fill=LIME + (255,))
    d.polygon([(W, 1000), (W, 2048), (2760, 2048)], fill=LIME + (255,))
    return Image.alpha_composite(bg, ov)

def relogio(d, x, y, s):
    w = max(8, s // 14)
    d.rounded_rectangle((x + s*0.18, y + s*0.12, x + s*0.82, y + s*0.88), radius=s*0.2, outline=LIME, width=w)
    d.rectangle((x + s*0.32, y, x + s*0.68, y + s*0.12), fill=LIME); d.rectangle((x + s*0.32, y + s*0.88, x + s*0.68, y + s), fill=LIME)
    for i, hh in enumerate((0.16, 0.26, 0.38)):
        bx = x + s*(0.32 + i*0.14); d.rectangle((bx, y + s*(0.68 - hh), bx + s*0.09, y + s*0.68), fill=LIME)

def corredor(d, x, y, s, cor):
    w = max(10, s // 9); L = lambda *p: d.line(p, fill=cor, width=w, joint='curve')
    d.ellipse((x + s*0.55, y, x + s*0.55 + s*0.2, y + s*0.2), fill=cor)
    L(x + s*0.50, y + s*0.30, x + s*0.38, y + s*0.58); L(x + s*0.38, y + s*0.58, x + s*0.60, y + s*0.74, x + s*0.52, y + s*1.0)
    L(x + s*0.38, y + s*0.58, x + s*0.20, y + s*0.78, x + s*0.0, y + s*0.74)
    L(x + s*0.50, y + s*0.32, x + s*0.78, y + s*0.38, x + s*0.92, y + s*0.28); L(x + s*0.50, y + s*0.32, x + s*0.28, y + s*0.46, x + s*0.18, y + s*0.36)

def gerar(saida):
    bg = fundo(); d = ImageDraw.Draw(bg)
    logo = Image.open(LOGO).convert('RGBA'); logo = logo.crop(logo.getbbox())
    lw = 560; lh = int(logo.height * lw / logo.width); bg.alpha_composite(logo.resize((lw, lh), Image.LANCZOS), (240, 70))
    f = fonte(BI, 'Sua melhor preparação', 1480)
    d.text((240, 590), 'Sua melhor preparação', font=f, fill=BRANCO)
    d.text((240, 765), 'acontece ', font=f, fill=BRANCO)
    d.text((240 + d.textlength('acontece ', font=f), 765), 'aqui.', font=f, fill=LIME)
    d.rounded_rectangle((250, 960, 760, 990), radius=15, fill=LIME)
    relogio(d, 250, 1085, 240)
    fp = fonte(RG, 'isso aos dados do seu relógio', 1130)
    for i, t in enumerate(('Você nos conta como foi seu', 'treino e rotina, nós somamos', 'isso aos dados do seu relógio', 'para criar o seu programa', 'da semana.')):
        d.text((560, 1030 + i*86), t, font=fp, fill=BRANCO)
    d.rounded_rectangle((140, 1520, 1700, 1800), radius=100, fill=LIME)
    corredor(d, 250, 1580, 150, NAVY); d.line([(450, 1570), (450, 1750)], fill=NAVY, width=3)
    fb = fonte(BI, 'e feitos para a sua evolução.', 1060)
    d.text((520, 1555), 'Treinos personalizados', font=fb, fill=NAVY); d.text((520, 1655), 'e feitos para a sua evolução.', font=fb, fill=NAVY)
    # celular com a tela real
    tela = Image.open(TELA).convert('RGB'); pad = 96; bez = 34; sw = 1072
    sh = int(tela.height * sw / tela.width) + pad
    cor_topo = tela.getpixel((5, 2)); screen = Image.new('RGB', (sw, sh), cor_topo)
    screen.paste(tela.resize((sw, sh - pad), Image.LANCZOS), (0, pad))
    pw, ph = sw + 2*bez, sh + 2*bez; px, py = 1770, (H - ph)//2
    sombra = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sombra).rounded_rectangle((px+10, py+40, px+pw+10, py+ph+40), radius=170, fill=(0, 0, 0, 200))
    bg = Image.alpha_composite(bg, sombra.filter(ImageFilter.GaussianBlur(40))); d = ImageDraw.Draw(bg)
    d.rounded_rectangle((px, py, px+pw, py+ph), radius=170, fill=(24, 26, 32), outline=(175, 180, 190), width=6)
    m = Image.new('L', (sw, sh), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, sw, sh), radius=136, fill=255)
    bg.paste(screen, (px + bez, py + bez), m)
    d.rounded_rectangle((px + pw//2 - 130, py + bez + 22, px + pw//2 + 130, py + bez + 76), radius=27, fill=(8, 8, 10))
    bg.convert('RGB').save(saida, optimize=True)

if __name__ == '__main__':
    gerar(os.path.join(AQUI, 'resultado-busca-3072x2048.png')); print('ok')
