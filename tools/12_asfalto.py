import cv2, numpy as np, json
S = 2  # px do mosaico por unidade do mapa
d = json.load(open('plano2.json'))
im = cv2.imread('hi.png'); H, W = im.shape[:2]
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); h, s, v = cv2.split(hsv)
b, g, r = [c.astype(int) for c in cv2.split(im)]
verde = (g > r + 6) & (g > b + 6)
asf = (s < 48) & (v > 95) & (v < 215) & ~verde
# prior: onde pode haver rua (OSM + planta), com folga de ~6 m
prior = np.zeros((H, W), np.uint8)
for via in d['vias']:
    if via['tipo'] in ('footway', 'path', 'steps'): continue
    pts = (np.array(via['pontos']) * S).astype(np.int32)
    cv2.polylines(prior, [pts], False, 255, int(via['largura'] * S + 2 * 16))
for rp in d['ruasPlanta']:
    cv2.fillPoly(prior, [(np.array(a) * S).astype(np.int32) for a in rp], 255)
prior = cv2.dilate(prior, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
# prédios da planta não são rua
pred = np.zeros((H, W), np.uint8)
for e in d['edificacoes']:
    for p in e['partes']: cv2.fillPoly(pred, [(np.array(p) * S).astype(np.int32)], 255)
for p in d['outros']: cv2.fillPoly(pred, [(np.array(p) * S).astype(np.int32)], 255)
pred = cv2.dilate(pred, np.ones((5, 5), np.uint8))
m = (asf & (prior > 0) & (pred == 0)).astype(np.uint8) * 255
# carros/sombra de árvore: fecha buracos; tira ruído
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
m[pred > 0] = 0
n, lab, st, _ = cv2.connectedComponentsWithStats(m)
keep = np.zeros_like(m)
for i in range(1, n):
    if st[i, 4] > 1500: keep[lab == i] = 255
cv2.imwrite('asfalto.png', keep)
vis = im.copy(); vis[keep > 0] = (vis[keep > 0] * 0.35 + np.array([255, 0, 255]) * 0.65).astype(np.uint8)
cv2.imwrite('asfalto_vis.jpg', cv2.resize(vis, (1024, 768), interpolation=cv2.INTER_AREA))
