import cv2, numpy as np, pickle
sp = r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\scratchpad'
img = cv2.imread(r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\images\1186.webp', cv2.IMREAD_UNCHANGED)
bgr = img[:, :, :3]
b32 = bgr.astype(np.int32)
Bc, Gc, Rc = b32[:, :, 0], b32[:, :, 1], b32[:, :, 2]
lime = ((Gc > 170) & (Rc > 110) & (Bc < 150) & (Gc - Bc > 80)).astype(np.uint8) * 255
lime = cv2.morphologyEx(lime, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
limeD = cv2.dilate(lime, np.ones((13, 13), np.uint8))  # brilho em volta do verde

body = ((Rc > 22) | (lime > 0)).astype(np.uint8) * 255
roi = np.zeros_like(body); roi[120:945, 395:745] = 255; roi[120:945, 790:1135] = 255
body = cv2.bitwise_and(body, roi)
body = cv2.morphologyEx(body, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
body = cv2.morphologyEx(body, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
# corta o brilho do chao nos pes e mantem vaos grandes (entre as pernas) vazios
strict = (Rc > 40).astype(np.uint8) * 255
body[880:, :] = cv2.bitwise_and(body[880:, :], strict[880:, :])
body = cv2.morphologyEx(body, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
cs, hier = cv2.findContours(body, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
outers = sorted([k for k in range(len(cs)) if hier[0][k][3] == -1], key=lambda k: cv2.contourArea(cs[k]), reverse=True)[:2]
filled = np.zeros_like(body)
for k in outers: cv2.drawContours(filled, [cs[k]], -1, 255, -1)
for k in range(len(cs)):
    if hier[0][k][3] != -1 and cv2.contourArea(cs[k]) >= 10**9:
        cv2.drawContours(filled, [cs[k]], -1, 0, -1)
pickle.dump({'filled': filled, 'lime': lime}, open(sp + r'\bf_masks.pkl', 'wb'))

lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
L = lab[:, :, 0]
enh = cv2.createCLAHE(clipLimit=6.0, tileGridSize=(8, 8)).apply(L)
inner = cv2.erode(filled, np.ones((9, 9), np.uint8))   # tira o contorno brilhante
# platos mais claros que a vizinhanca (musculo) -> threshold adaptativo grande
blur = cv2.GaussianBlur(enh, (0, 0), 14)
diff = enh.astype(np.int32) - blur.astype(np.int32)
plateau = ((diff > 3) & (inner > 0) & (limeD == 0)).astype(np.uint8) * 255
plateau = cv2.morphologyEx(plateau, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
plateau = cv2.morphologyEx(plateau, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
cv2.imwrite(sp + r'\bf_plateau.png', plateau)
n, labels, stats, cent = cv2.connectedComponentsWithStats(plateau, connectivity=8)
vis = cv2.cvtColor(enh, cv2.COLOR_GRAY2BGR)
rng = np.random.RandomState(3)
items = []
for i in range(1, n):
    x, y, w, h, a = stats[i]
    if a < 700: continue
    color = [int(v) for v in rng.randint(60, 255, 3)]
    vis[labels == i] = (0.45 * vis[labels == i] + 0.55 * np.array(color)).astype(np.uint8)
    cv2.putText(vis, str(i), (int(cent[i][0]) - 8, int(cent[i][1]) + 4), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0), 2)
    cv2.putText(vis, str(i), (int(cent[i][0]) - 8, int(cent[i][1]) + 4), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)
    items.append((i, int(cent[i][0]), int(cent[i][1]), int(a), int(w), int(h)))
for it in items: print(it)
cv2.imwrite(sp + r'\bf_seg_front.png', cv2.resize(vis[120:945, 395:745], None, fx=1.3, fy=1.3))
cv2.imwrite(sp + r'\bf_seg_back.png', cv2.resize(vis[120:945, 790:1135], None, fx=1.3, fy=1.3))
