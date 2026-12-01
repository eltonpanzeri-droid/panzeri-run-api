import cv2, numpy as np
sp = r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\scratchpad'
img = cv2.imread(r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\images\1178.webp', cv2.IMREAD_UNCHANGED)
print(img.shape)
b = img[:, :, :3].astype(np.int32)
B, G, R = b[:, :, 0], b[:, :, 1], b[:, :, 2]
for name, (x, y) in {'fundo': (300, 700), 'fundo2': (1000, 1100), 'circulo': (1080, 150), 'corpo_torso': (700, 330), 'corpo_perna': (560, 900), 'lima': (560, 700), 'braco': (430, 330), 'borda_chao': (600, 1195)}.items():
    bb, gg, rr = [int(v) for v in b[y, x]]
    print(name, (rr, gg, bb))
lime = ((G > 170) & (R > 100) & (B < 170) & (G - B > 70)).astype(np.uint8) * 255
lime = cv2.morphologyEx(lime, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, ce = cv2.connectedComponentsWithStats(lime, connectivity=8)
rows = []
for i in range(1, n):
    x, y, w, h, a = st[i]
    if a < 250: continue
    rows.append((i, int(ce[i][0]), int(ce[i][1]), int(a), w, h))
for r in sorted(rows, key=lambda r: (r[1], r[2])): print(r)
