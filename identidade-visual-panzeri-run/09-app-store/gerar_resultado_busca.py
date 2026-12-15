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

def coefs(saida, entrada):
    """Coeficientes do PIL: mapeia pontos da imagem de saida para a de entrada (resolve 8 equacoes)."""
    A, B = [], []
    for (x, y), (u, v) in zip(saida, entrada):
        A += [[x, y, 1, 0, 0, 0, -u*x, -u*y], [0, 0, 0, x, y, 1, -v*x, -v*y]]; B += [u, v]
    n = 8
    for i in range(n):
        piv = max(range(i, n), key=lambda r: abs(A[r][i])); A[i], A[piv] = A[piv], A[i]; B[i], B[piv] = B[piv], B[i]
        for r in range(n):
            if r != i:
                f = A[r][i] / A[i][i]; A[r] = [A[r][c] - f*A[i][c] for c in range(n)]; B[r] -= f*B[i]
    return [B[i] / A[i][i] for i in range(n)]

def fundo():
    bg = Image.new('RGB', (W, H), NAVY); g = Image.new('RGB', (W, H), NAVY); d = ImageDraw.Draw(g)
    d.ellipse((-400, 900, 800, 2500), fill=(10, 52, 110)); d.ellipse((2300, -700, 3600, 600), fill=(10, 52, 110))
    d.ellipse((1500, 1200, 3400, 2700), fill=(8, 60, 120))
    bg = Image.blend(bg, g.filter(ImageFilter.GaussianBlur(300)), 0.9).convert('RGBA')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    d.polygon([(0, 0), (300, 0), (0, 620)], fill=LIME + (255,))
    d.polygon([(W, 780), (W, 2048), (2620, 2048)], fill=LIME + (255,))
    d.line([(3040, 260), (3010, 520), (2900, 1500), (2700, 2048)], fill=LIME + (150,), width=6, joint='curve')
    d.line([(1900, 2048), (2250, 1960), (2330, 1990)], fill=LIME + (0,), width=1)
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
    f = fonte(BI, 'Sua melhor preparação', 1450)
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
    # celular inclinado, com espessura, seguindo as faixas (referencia enviada por Elton)
    tela = Image.open(TELA).convert('RGB'); pad = 90; bez = 32; sw = 1000
    sh = int(tela.height * sw / tela.width) + pad
    screen = Image.new('RGB', (sw, sh), tela.getpixel((5, 2)))
    screen.paste(tela.resize((sw, sh - pad), Image.LANCZOS), (0, pad))
    pw, ph = sw + 2*bez, sh + 2*bez; M = 60; R = 160
    lado = Image.new('RGBA', (pw + 2*M, ph + 2*M), (0, 0, 0, 0))
    for k in range(26, 0, -1):  # espessura lateral (metal) para a direita e para baixo
        t = 90 + int(70 * (26 - k) / 26)
        ImageDraw.Draw(lado).rounded_rectangle((M + k*0.9, M + k*0.5, M + pw + k*0.9, M + ph + k*0.5), radius=R, fill=(t, t + 4, t + 12, 255))
    dl = ImageDraw.Draw(lado)
    dl.rounded_rectangle((M, M, M + pw, M + ph), radius=R, fill=(22, 24, 30, 255), outline=(190, 195, 205, 255), width=7)
    m = Image.new('L', (sw, sh), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, sw, sh), radius=R - bez, fill=255)
    lado.paste(screen, (M + bez, M + bez), m)
    dl.rounded_rectangle((M + pw//2 - 120, M + bez + 20, M + pw//2 + 120, M + bez + 70), radius=25, fill=(8, 8, 10, 255))
    # perspectiva: lado direito mais perto, como na referencia (texto sobe para a direita, bordas inclinadas)
    src = [(M, M), (M + pw, M), (M + pw, M + ph), (M, M + ph)]
    dst = [(1990, 210), (2900, 90), (2610, 1990), (1790, 1830)]
    lado = lado.transform((W, H), Image.PERSPECTIVE, coefs(dst, src), Image.BICUBIC)
    sombra = Image.new('RGBA', (W, H), (0, 0, 0, 0)); al = lado.split()[3].point(lambda v: 190 if v else 0)
    sombra.paste((0, 0, 0, 255), (25, 45), al)
    bg = Image.alpha_composite(bg, sombra.filter(ImageFilter.GaussianBlur(45)))
    bg.alpha_composite(lado)
    bg.convert('RGB').save(saida, optimize=True)

if __name__ == '__main__':
    gerar(os.path.join(AQUI, 'resultado-busca-3072x2048.png')); print('ok')
