import cv2, numpy as np, pickle
sp = r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\scratchpad'
out_ts = r'C:\Users\elton\OneDrive\Documentos\GitHub\panzeri-run-api\apps\mobile\src\run\runnerArtFemale.ts'
m = pickle.load(open(sp + r'\runf_masks.pkl', 'rb'))
filled, lime, excl = m['filled'], m['lime'], m['excl']

VW, VH = 220.0, 300.0
X0, Y0, BW, BH = 103.0, 58.0, 884.0, 1092.0
S = min(200.0 / BW, 280.0 / BH)
OX = (VW - BW * S) / 2.0
OY = (VH - BH * S) / 2.0

def to_fig(pt):
    return (OX + (pt[0] - X0) * S, OY + (pt[1] - Y0) * S)

def smooth(mask, sigma=1.6, opening=0):
    m0 = ((mask > 0).astype(np.uint8)) * 255
    if opening:
        m0 = cv2.morphologyEx(m0, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (opening, opening)))
    f = cv2.GaussianBlur(m0, (0, 0), sigma)
    return (f > 127).astype(np.uint8) * 255

def bezier_path(mask, eps):
    cs, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cs: return None
    c = max(cs, key=cv2.contourArea)
    ap = cv2.approxPolyDP(c, eps, True)[:, 0, :].astype(np.float64)
    if len(ap) < 4: return None
    p = np.array([to_fig(q) for q in ap])
    n = len(p)
    out = ['M %.1f %.1f' % (p[0][0], p[0][1])]
    for i in range(n):
        p0, p1, p2, p3 = p[(i - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]
        c1 = p1 + (p2 - p0) / 6.0
        c2 = p2 - (p3 - p1) / 6.0
        out.append('C %.1f %.1f %.1f %.1f %.1f %.1f' % (c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]))
    out.append('Z')
    return ' '.join(out)

def bezier_compound(mask, eps, min_area=1500):
    # contorno externo + buracos grandes como subcaminhos (preenchimento evenodd)
    cs, _ = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    parts = []
    big = max((cv2.contourArea(c) for c in cs), default=0)
    for c in sorted(cs, key=cv2.contourArea, reverse=True):
        if cv2.contourArea(c) < max(min_area, 0.2 * big): continue
        ap = cv2.approxPolyDP(c, eps, True)[:, 0, :].astype(np.float64)
        if len(ap) < 4: continue
        p = np.array([to_fig(q) for q in ap]); n = len(p)
        out = ['M %.1f %.1f' % (p[0][0], p[0][1])]
        for i in range(n):
            p0, p1, p2, p3 = p[(i - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]
            c1 = p1 + (p2 - p0) / 6.0; c2 = p2 - (p3 - p1) / 6.0
            out.append('C %.1f %.1f %.1f %.1f %.1f %.1f' % (c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]))
        out.append('Z'); parts.append(' '.join(out))
    return ' '.join(parts)

outline = bezier_compound(smooth(filled, 3.0, 9), 2.4)

# musculos acesos (verde-limao): fora do logotipo, do circulo e dos logotipos pequenos dos tenis
n, lab, st, ce = cv2.connectedComponentsWithStats(lime, connectivity=8)
regions = []
for i in range(1, n):
    x, y, w, h, a = st[i]
    cx, cy = ce[i]
    if a < 400: continue
    if excl[int(cy), int(cx)] > 0: continue
    if cy > 920: continue  # logotipos dos tenis
    mask = (lab == i).astype(np.uint8) * 255
    # fecha buracos e cobre a borda mais escura do degrade de cada musculo
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    csm, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    mask = np.zeros_like(mask); cv2.drawContours(mask, csm, -1, 255, -1)
    mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    d = bezier_path(smooth(mask, 2.6), 1.8)
    if d: regions.append((int(cx), int(cy), d))
regions.sort(key=lambda r: (r[0], r[1]))
print('regioes', len(regions))

lines = []
lines.append("// GERADO (01/12/2026) pela vetorizacao da ilustracao do corredor, criada por Elton para o Panzeri Run (apps/mobile/tools/body-art/). NAO editar a mao.")
lines.append("// Contorno do corredor e musculos acesos em curvas de Bezier cubicas. Espaco de coordenadas proprio: %d x %d." % (int(VW), int(VH)))
lines.append("export const RUNNER_ART_FEMALE = {")
lines.append("  width: %d," % int(VW))
lines.append("  height: %d," % int(VH))
lines.append("  outline: '%s'," % outline)
lines.append("  regions: [")
for _, _, d in regions:
    lines.append("    '%s'," % d)
lines.append("  ],")
lines.append("};")
open(out_ts, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print('ok', sum(len(l) for l in lines))
