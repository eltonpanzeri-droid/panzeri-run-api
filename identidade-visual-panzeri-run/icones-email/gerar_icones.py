# Icones dos e-mails (15/12/2026): glifo verde-limao #B1F700 sobre circulo azul-marinho #06122B, PNG 96x96 (exibidos a 32 px). Nao e' a logo: sao icones de apoio.
# Uso: python gerar_icones.py <pasta_de_saida>
import math, sys
from PIL import Image, ImageDraw

LIME = (177, 247, 0, 255)
NAVY = (6, 18, 43, 255)
S = 8            # supersampling
N = 96 * S
W = 6.5 * S      # espessura padrao do traco (em unidades de 100x100 -> pixels)

def px(v): return v * N / 100.0

def new():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([0, 0, N - 1, N - 1], fill=NAVY)
    return im, d

def line(d, pts, w=W):
    p = [(px(x), px(y)) for x, y in pts]
    d.line(p, fill=LIME, width=int(w), joint='curve')
    for x, y in (p[0], p[-1]):
        d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=LIME)

def disc(d, cx, cy, r): d.ellipse([px(cx - r), px(cy - r), px(cx + r), px(cy + r)], fill=LIME)
def ring(d, cx, cy, r, w=W): d.ellipse([px(cx - r), px(cy - r), px(cx + r), px(cy + r)], outline=LIME, width=int(w))
def poly(d, pts): d.polygon([(px(x), px(y)) for x, y in pts], fill=LIME)
def rrect(d, box, r, fill=None, outline=None, w=W): d.rounded_rectangle([px(box[0]), px(box[1]), px(box[2]), px(box[3])], radius=px(r), fill=fill, outline=outline, width=int(w))

def save(im, folder, name):
    im.resize((96, 96), Image.LANCZOS).save(f'{folder}/icon-{name}.png', optimize=True)

def run(folder):
    im, d = new()
    disc(d, 61, 25, 7)
    line(d, [(56, 36), (46, 55)])                    # tronco
    line(d, [(55, 40), (68, 48), (77, 41)])          # braco da frente
    line(d, [(55, 40), (42, 45), (34, 56)])          # braco de tras
    line(d, [(46, 55), (60, 67), (58, 82)])          # perna da frente
    line(d, [(46, 55), (36, 69), (20, 72)])          # perna de tras
    save(im, folder, 'run')

def clock(folder):
    im, d = new()
    ring(d, 50, 50, 26)
    line(d, [(50, 50), (50, 33)]); line(d, [(50, 50), (62, 56)])
    line(d, [(44, 19), (56, 19)], 5 * S)
    save(im, folder, 'clock')

def check(folder):
    im, d = new()
    ring(d, 50, 50, 28)
    line(d, [(38, 51), (47, 60), (63, 41)], 7 * S)
    save(im, folder, 'check')

def flame(folder):
    im, d = new()
    poly(d, [(50, 18), (64, 38), (70, 55), (64, 72), (50, 80), (36, 72), (30, 55), (38, 40), (44, 46)])
    d.ellipse([px(42), px(55), px(58), px(75)], fill=NAVY)
    save(im, folder, 'flame')

def route(folder):
    im, d = new()
    poly(d, [(50, 82), (33, 52), (36, 36), (50, 24), (64, 36), (67, 52)])
    disc(d, 50, 44, 8); d.ellipse([px(43), px(37), px(57), px(51)], fill=NAVY)
    save(im, folder, 'route')

def gauge(folder):
    im, d = new()
    d.arc([px(22), px(30), px(78), px(86)], 180, 360, fill=LIME, width=int(W))
    line(d, [(50, 58), (63, 43)])
    disc(d, 50, 58, 5)
    line(d, [(26, 62), (74, 62)], 5 * S)
    save(im, folder, 'gauge')

def dumbbell(folder):
    im, d = new()
    line(d, [(32, 50), (68, 50)])
    rrect(d, (22, 36, 32, 64), 3, fill=LIME); rrect(d, (68, 36, 78, 64), 3, fill=LIME)
    rrect(d, (15, 42, 22, 58), 2, fill=LIME); rrect(d, (78, 42, 85, 58), 2, fill=LIME)
    save(im, folder, 'dumbbell')

def medal(folder):
    im, d = new()
    poly(d, [(36, 18), (46, 18), (54, 42), (44, 42)]); poly(d, [(64, 18), (54, 18), (46, 42), (56, 42)])
    disc(d, 50, 60, 19); d.ellipse([px(42), px(52), px(58), px(68)], fill=NAVY)
    save(im, folder, 'medal')

def calendar(folder):
    im, d = new()
    rrect(d, (25, 28, 75, 78), 6, outline=LIME)
    d.rectangle([px(25), px(28), px(75), px(41)], fill=LIME)
    line(d, [(38, 20), (38, 33)], 5 * S); line(d, [(62, 20), (62, 33)], 5 * S)
    for x in (37, 50, 63):
        for y in (52, 65): disc(d, x, y, 3.2)
    save(im, folder, 'calendar')

def heart(folder):
    im, d = new()
    disc(d, 39, 42, 13); disc(d, 61, 42, 13)
    poly(d, [(27, 48), (73, 48), (50, 76)])
    line(d, [(18, 56), (30, 56), (35, 47), (42, 63), (48, 52), (53, 56), (82, 56)], 3.5 * S)
    d.line([(px(18), px(56)), (px(30), px(56))], fill=NAVY, width=int(3.5 * S))
    save(im, folder, 'heart')

def flag(folder):
    im, d = new()
    line(d, [(34, 20), (34, 82)])
    poly(d, [(34, 22), (72, 30), (34, 50)])
    save(im, folder, 'flag')

if __name__ == '__main__':
    out = sys.argv[1]
    for f in (run, clock, check, flame, route, gauge, dumbbell, medal, calendar, flag, heart): f(out)
