import cv2, numpy as np, re
g = cv2.imread('g300-1.png', 0); H, W = g.shape
c = cv2.imread('g300-1.png').astype(int)
red = ((c[...,2]-c[...,1]) > 60) & ((c[...,2]-c[...,0]) > 40)
tinta = (g < 235).astype(np.uint8) * 255; tinta[red] = 0
S = 300/72
for x0,y0,x1,y1 in re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)"', open('bbox.html').read()):
    cv2.rectangle(tinta, (int(float(x0)*S)-4, int(float(y0)*S)-4), (int(float(x1)*S)+4, int(float(y1)*S)+4), 0, -1)
tinta[:70] = tinta[-70:] = 0; tinta[:, :70] = tinta[:, -70:] = 0
_, bw = cv2.threshold(g, 60, 255, cv2.THRESH_BINARY_INV)
pred = cv2.morphologyEx(cv2.dilate(bw, np.ones((3,3),np.uint8)), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)), iterations=2)
pred = cv2.dilate(pred, np.ones((15, 15), np.uint8))
def kline(L, ang):
    k = np.zeros((L, L), np.uint8); t = np.radians(ang); r = L / 2
    cv2.line(k, (int(r - np.cos(t)*r), int(r - np.sin(t)*r)), (int(r + np.cos(t)*r), int(r + np.sin(t)*r)), 1, 1)
    return k
def entre(m, L):
    out = np.zeros_like(m)
    for a in range(0, 180, 10): out |= cv2.morphologyEx(m, cv2.MORPH_CLOSE, kline(L, a))
    return out
fino = tinta.copy(); fino[pred > 0] = 0
# meio-fio = linha dupla (~6px): o vão entre as duas linhas some com um fechamento curto
meio = cv2.bitwise_and(entre(fino, 11), cv2.bitwise_not(fino))
meio = cv2.morphologyEx(meio, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(meio)
curb = np.zeros_like(meio)
for i in range(1, n):
    if st[i, 4] > 150: curb[lab == i] = 255     # só traços compridos
curb = cv2.dilate(curb, np.ones((5, 5), np.uint8))
cv2.imwrite('curb.png', cv2.resize(curb, (W//3, H//3)))
# avenida = vão entre meios-fios
av = entre(curb, 100); av[pred > 0] = 0
dc = cv2.distanceTransform(cv2.bitwise_not(curb), cv2.DIST_L2, 5)
av[dc > 46] = 0
av[cv2.dilate(fino, np.ones((3,3),np.uint8)) > 0] = 255 * (curb[cv2.dilate(fino, np.ones((3,3),np.uint8)) > 0] > 0)
av = cv2.morphologyEx(av, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
n, lab, st, _ = cv2.connectedComponentsWithStats(av)
ruas = np.zeros_like(av)
for i in range(1, n):
    if st[i, 4] > 8000: ruas[lab == i] = 255
# caminhos = vãos estreitos entre linhas simples (fora das avenidas)
cam = entre(tinta, 44); cam[pred > 0] = 0; cam[ruas > 0] = 0
cam = cv2.morphologyEx(cam, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
n, lab, st, _ = cv2.connectedComponentsWithStats(cam)
cams = np.zeros_like(cam)
for i in range(1, n):
    if st[i, 4] > 4000: cams[lab == i] = 255
vis = cv2.cvtColor(g, cv2.COLOR_GRAY2BGR)
vis[ruas > 0] = (vis[ruas > 0] * 0.3 + np.array([40, 40, 230]) * 0.7).astype(np.uint8)
vis[cams > 0] = (vis[cams > 0] * 0.3 + np.array([230, 150, 40]) * 0.7).astype(np.uint8)
cv2.imwrite('ruas4.png', cv2.resize(vis, (W//3, H//3), interpolation=cv2.INTER_AREA))
cv2.imwrite('mask_ruas.png', ruas); cv2.imwrite('mask_caminhos.png', cams)
