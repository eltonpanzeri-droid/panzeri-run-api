import cv2, numpy as np, pickle
sp = r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\scratchpad'
img = cv2.imread(r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\images\1186.webp', cv2.IMREAD_UNCHANGED)
bgr = img[:, :, :3]
m = pickle.load(open(sp + r'\bf_masks.pkl', 'rb'))
filled, lime = m['filled'], m['lime']
L = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)[:, :, 0]
enh = cv2.createCLAHE(clipLimit=5.0, tileGridSize=(8, 8)).apply(L)
sm = cv2.bilateralFilter(enh, 7, 25, 5)
edges = cv2.Canny(sm, 18, 45)
inner = cv2.erode(filled, np.ones((11, 11), np.uint8))
limeD = cv2.dilate(lime, np.ones((11, 11), np.uint8))
edges = cv2.dilate(edges, np.ones((3, 3), np.uint8))
free = ((edges == 0) & (inner > 0) & (limeD == 0)).astype(np.uint8) * 255
free = cv2.morphologyEx(free, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
cv2.imwrite(sp + r'\bf_free.png', free)
n, labels, stats, cent = cv2.connectedComponentsWithStats(free, connectivity=4)
vis = cv2.cvtColor(enh, cv2.COLOR_GRAY2BGR)
rng = np.random.RandomState(7)
items = []
for i in range(1, n):
    x, y, w, h, a = stats[i]
    if a < 500: continue
    col = np.array([int(v) for v in rng.randint(70, 255, 3)])
    vis[labels == i] = (0.4 * vis[labels == i] + 0.6 * col).astype(np.uint8)
    cx, cy = int(cent[i][0]), int(cent[i][1])
    cv2.putText(vis, str(i), (cx - 8, cy + 4), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0), 2)
    cv2.putText(vis, str(i), (cx - 8, cy + 4), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)
    items.append((i, cx, cy, int(a), int(w), int(h)))
print(len(items))
for it in items: print(it)
pickle.dump({'labels': labels, 'items': items}, open(sp + r'\bf_seg.pkl', 'wb'))
cv2.imwrite(sp + r'\bf_seg2_front.png', cv2.resize(vis[120:945, 395:745], None, fx=1.3, fy=1.3))
cv2.imwrite(sp + r'\bf_seg2_back.png', cv2.resize(vis[120:945, 790:1135], None, fx=1.3, fy=1.3))
