import cv2, numpy as np, pickle, json
sp = r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\scratchpad'
img = cv2.imread(r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\images\1186.webp', cv2.IMREAD_UNCHANGED)
m = pickle.load(open(sp + r'\bf_masks.pkl', 'rb'))
s = pickle.load(open(sp + r'\bf_seg.pkl', 'rb'))
filled, lime, labels = m['filled'], m['lime'], s['labels']
H, W = filled.shape

# vistas: centro x e caixa do corpo na imagem original
views = {'front': {'cx': 565.5, 'x0': 395, 'x1': 745}, 'back': {'cx': 945.0, 'x0': 790, 'x1': 1135}}
SCALE = 0.63
TOP = 12.0
TOPPX = 129.0

def to_fig(pt, cx):
    return (100.0 + (pt[0] - cx) * SCALE, TOP + (pt[1] - TOPPX) * SCALE)

def smooth(mask, sigma=1.6, opening=0, hull=False):
    m0 = ((mask > 0).astype(np.uint8)) * 255
    if opening:
        m0 = cv2.morphologyEx(m0, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (opening, opening)))
    if hull:
        cs0, _ = cv2.findContours(m0, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        if cs0:
            c0 = max(cs0, key=cv2.contourArea)
            m0 = np.zeros_like(m0); cv2.fillPoly(m0, [cv2.convexHull(c0)], 255)
    f = cv2.GaussianBlur(m0, (0, 0), sigma)
    return (f > 127).astype(np.uint8) * 255

def bezier_path(mask, cx, eps):
    cs, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cs: return None
    c = max(cs, key=cv2.contourArea)
    ap = cv2.approxPolyDP(c, eps, True)[:, 0, :].astype(np.float64)
    if len(ap) < 4: return None
    p = np.array([to_fig(q, cx) for q in ap])
    n = len(p)
    out = ['M %.1f %.1f' % (p[0][0], p[0][1])]
    for i in range(n):
        p0, p1, p2, p3 = p[(i - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]
        c1 = p1 + (p2 - p0) / 6.0
        c2 = p2 - (p3 - p1) / 6.0
        out.append('C %.1f %.1f %.1f %.1f %.1f %.1f' % (c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]))
    out.append('Z')
    return ' '.join(out)

def band(mask, y0, y1):
    r = np.zeros_like(mask); r[y0:y1, :] = 255
    return cv2.bitwise_and(mask, r)

n_l, lab_l, st_l, ce_l = cv2.connectedComponentsWithStats(lime, connectivity=8)
def lime_at(x, y, tol=14):
    best = None
    for i in range(1, n_l):
        if st_l[i][4] < 300: continue
        d = abs(ce_l[i][0] - x) + abs(ce_l[i][1] - y)
        if d < tol and (best is None or d < best[0]): best = (d, i)
    return (lab_l == best[1]).astype(np.uint8) * 255 if best else None
def seg(i): return (labels == i).astype(np.uint8) * 255

result = {}
for view, v in views.items():
    cx = v['cx']
    roi = np.zeros((H, W), np.uint8); roi[:, v['x0']:v['x1']] = 255
    # corpo inteiro (nao so' a borda): o preenchimento escuro do corpo tem vermelho acima do fundo
    Rch = img[:, :, 2].astype(np.int32)
    body2 = ((Rch > 8) | (lime > 0)).astype(np.uint8) * 255
    body2 = cv2.bitwise_and(body2, roi)
    body2 = cv2.morphologyEx(body2, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    body2 = cv2.morphologyEx(body2, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    body2[880:, :] = cv2.bitwise_and(body2[880:, :], ((Rch[880:, :] > 40).astype(np.uint8) * 255))
    csb, _ = cv2.findContours(body2, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    base_m = np.zeros_like(body2)
    if csb: cv2.drawContours(base_m, [max(csb, key=cv2.contourArea)], -1, 255, -1)
    # brilho do chao embaixo dos pes engorda a silhueta: nas linhas dos pes exige o azul mais forte do corpo
    strict = (img[:, :, 2].astype(np.int32) > 33).astype(np.uint8) * 255
    feet = np.zeros_like(base_m); feet[868:, :] = 255
    base_m = np.where(feet > 0, cv2.bitwise_and(base_m, strict), base_m).astype(np.uint8)
    # costas: o topo do vao entre as coxas vinha serrilhado (sombra sob os gluteos); fecha a regiao ate onde as pernas realmente se separam (y=568), o vao comeca ali
    if view == 'back':
        base_m[515:568, int(cx) - 48:int(cx) + 48] = 255
    outline_mask = smooth(base_m, 3.6, 9)
    result[view] = {'outline': bezier_path(outline_mask, cx, 2.6), 'regions': []}

def add(view, rid, label, group, mask_d, mask_e, eps=1.2, sigma=1.6, opening=0, hull=False):
    cx = views[view]['cx']
    d = bezier_path(smooth(mask_d, sigma, opening, hull), cx, eps) if mask_d is not None else None
    e = bezier_path(smooth(mask_e, sigma, opening, hull), cx, eps) if mask_e is not None else None
    if d is None and e is None:
        print('FALTOU', view, rid); return
    result[view]['regions'].append({'id': rid, 'label': label, 'group': group, 'd': d, 'e': e})

# mascara de cada lado: 'd' = lado direito da vista (x > centro), 'e' = esquerdo
def pair_lime(cxL, cxR, y):
    return lime_at(cxR, y), lime_at(cxL, y)

# ---- FRENTE (musculos acesos) ----
d, e = pair_lime(490, 642, 297); add('front', 'deltoide', 'Deltoide', 'ombros', d, e)
d, e = pair_lime(533, 601, 313); add('front', 'peitoral', 'Peitoral maior', 'peito', d, e)
d, e = pair_lime(482, 649, 361); add('front', 'biceps', 'Bíceps braquial', 'biceps', d, e)
d, e = pair_lime(551, 584, 378); add('front', 'reto_abdominal_1', 'Reto abdominal', 'core', d, e)
d, e = pair_lime(551, 584, 404); add('front', 'reto_abdominal_2', 'Reto abdominal', 'core', d, e)
d, e = pair_lime(552, 583, 430); add('front', 'reto_abdominal_3', 'Reto abdominal', 'core', d, e)
d, e = pair_lime(552, 583, 457); add('front', 'reto_abdominal_4', 'Reto abdominal', 'core', d, e)
d, e = pair_lime(522, 611, 458); add('front', 'obliquos', 'Oblíquos', 'core', d, e)
# ---- FRENTE (apagados) ----
add('front', 'reto_femoral', 'Reto femoral', 'quadriceps', seg(65), seg(66), eps=1.8, sigma=3.0, opening=7)
add('front', 'vasto_lateral', 'Vasto lateral', 'quadriceps', seg(71), None, eps=1.8, sigma=3.0, opening=5, hull=True)
add('front', 'vasto_medial', 'Vasto medial', 'quadriceps', seg(110), seg(112), eps=1.8, sigma=3.0, opening=7, hull=True)
add('front', 'tibial_anterior', 'Tibial anterior e panturrilha', 'panturrilha', seg(119), seg(121), eps=2.0, sigma=3.5, opening=9, hull=True)
# ---- COSTAS (acesos) ----
d, e = pair_lime(868, 1021, 298); add('back', 'deltoide_posterior', 'Deltoide posterior', 'ombros', d, e)
d, e = pair_lime(907, 984, 347); add('back', 'latissimo', 'Latíssimo do dorso', 'costas', d, e)
d, e = pair_lime(861, 1029, 361); add('back', 'triceps', 'Tríceps braquial', 'triceps', d, e)
# ---- COSTAS (apagados) ----
add('back', 'gluteo_maximo', 'Glúteo máximo', 'gluteos', seg(57), seg(56), eps=1.8, sigma=3.0, opening=9, hull=True)
add('back', 'isquiotibiais', 'Isquiotibiais', 'posterior', seg(83), seg(82), eps=1.8, sigma=3.0, opening=9, hull=True)
add('back', 'gastrocnemio', 'Gastrocnêmio', 'panturrilha', seg(124), seg(123), eps=2.0, sigma=3.5, opening=11, hull=True)

json.dump(result, open(sp + r'\bf_trace.json', 'w'))
for view in result:
    print(view, 'outline', 'ok' if result[view]['outline'] else 'FALTOU', len(result[view]['regions']), 'regioes')
    print('  tamanho outline', len(result[view]['outline']))
