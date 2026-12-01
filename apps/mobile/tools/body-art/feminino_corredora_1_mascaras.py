import cv2, numpy as np, pickle
sp = r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\scratchpad'
img = cv2.imread(r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\images\1187.webp', cv2.IMREAD_UNCHANGED)
H, W = img.shape[:2]
b = img[:, :, :3].astype(np.int32)
B, G, R = b[:, :, 0], b[:, :, 1], b[:, :, 2]
lime = ((G > 118) & (G - B > 60) & (G * 10 > R * 12)).astype(np.uint8) * 255
lime = cv2.morphologyEx(lime, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))

# regioes de exclusao: logotipo (alto-esquerda), circulo decorativo (alto-direita), linha do chao
excl = np.zeros((H, W), np.uint8)
excl[0:150, 0:520] = 255
cv2.circle(excl, (1200, 160), 262, 255, -1)
excl[1150:, :] = 255
# borda brilhante do corpo + preenchimento verde
rim = (((G > 62) | (B > 105)) & (excl == 0)).astype(np.uint8) * 255
rim = cv2.bitwise_or(rim, cv2.bitwise_and(lime, cv2.bitwise_not(excl)))
rim = cv2.morphologyEx(rim, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
# preenche so buracos pequenos (rosto, dedos); vaos grandes (entre braco e tronco) continuam vazios
cs0, hier = cv2.findContours(rim, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
tmp = np.zeros_like(rim)
for k, c in enumerate(cs0):
    outer = hier[0][k][3] == -1
    if outer or cv2.contourArea(c) < 10**9:
        cv2.drawContours(tmp, [c], -1, 255, -1)
    else:
        pass
# refaz os buracos grandes: desenha de novo so os contornos externos preenchidos e subtrai os buracos grandes
big = np.zeros_like(rim)
for k, c in enumerate(cs0):
    if hier[0][k][3] != -1 and cv2.contourArea(c) >= 10**9:
        cv2.drawContours(big, [c], -1, 255, -1)
tmp[big > 0] = 0
tmp = cv2.morphologyEx(tmp, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
rim = tmp
cs, _ = cv2.findContours(rim, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
cs = sorted(cs, key=cv2.contourArea, reverse=True)
print('areas', [int(cv2.contourArea(c)) for c in cs[:4]])
filled = rim.copy()
x, y, w, h = cv2.boundingRect(cs[0]); print('bbox', x, y, w, h)
pickle.dump({'filled': filled, 'lime': lime, 'excl': excl}, open(sp + r'\runf_masks.pkl', 'wb'))
vis = img[:, :, :3].copy()
cv2.drawContours(vis, cs[:1], -1, (0, 0, 255), 3)
cv2.imwrite(sp + r'\runf_overlay.png', cv2.resize(vis, None, fx=0.6, fy=0.6))
