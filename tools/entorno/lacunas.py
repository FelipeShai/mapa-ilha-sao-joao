import json, cv2, numpy as np
P = json.load(open('/home/claude/ilha-mapa/src/app/data/plano.json'))
E = json.load(open('entorno.json'))
S = 2
im = cv2.imread('hi.png'); H, W = im.shape[:2]
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); h, s, v = cv2.split(hsv)
b, g, r = [c.astype(int) for c in cv2.split(im)]
verde = (g > r + 2) & (g > b + 2) & (v < 200)
telha = ((h < 20) | (h > 168)) & (s > 60) & (v > 80)
claro = (v > 175) & (s < 50)
cinza = (s < 55) & (v > 48) & (v <= 175)
roof = ((telha | claro | cinza) & ~verde).astype(np.uint8) * 255
ex = np.zeros((H, W), np.uint8)
fill = lambda pts, esp=0: (cv2.fillPoly(ex, [(np.array(pts) * S).astype(np.int32)], 255), esp and cv2.polylines(ex, [(np.array(pts) * S).astype(np.int32)], True, 255, esp))
for e in P['edificacoes']:
    for pt in e['partes']: fill(pt, 6)
for c in E['casas']: fill(c['p'], 3)
for a in E['anexos']: fill(a, 3)
for o in P['outros']: fill(o, 4)
for q in P['quadras']: fill(q['p'], 4)
for pt in P.get('patios', []): fill(pt)
for via in P['vias']:
    larg = max(4, int(via.get('largura', 6) * S))
    cv2.polylines(ex, [(np.array(via['pontos']) * S).astype(np.int32)], False, 255, larg)
for vi in P['vielas']:
    cv2.polylines(ex, [(np.array(vi['pontos']) * S).astype(np.int32)], False, 255, max(3, int(vi.get('largura', 2) * S)))
# só dentro das zonas de casario
zona = np.zeros((H, W), np.uint8)
for c in P['casario']:
    pts = c if isinstance(c[0][0], (int, float)) else c[0]
    cv2.fillPoly(zona, [(np.array(pts) * S).astype(np.int32)], 255)
cand = cv2.bitwise_and(roof, cv2.bitwise_not(ex)); cand = cv2.bitwise_and(cand, zona)
cand = cv2.morphologyEx(cand, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
cand = cv2.morphologyEx(cand, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(cand)
novas = []
for k in range(1, n):
    area_m2 = st[k, 4] / S / S * 0.742 ** 2
    if area_m2 < 22 or area_m2 > 400: continue
    m = (lab == k).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    rect = cv2.minAreaRect(cs[0])
    (cx, cy), (w, hh), ang = rect
    if min(w, hh) / S * 0.742 < 3: continue
    solidez = st[k, 4] / (w * hh + 1e-6)
    if solidez < 0.6: continue
    pts = cv2.boxPoints(rect) / S
    novas.append([[round(float(x), 1), round(float(y), 1)] for x, y in pts])
print('casas do satélite', len(novas), '| zona casario', int((zona > 0).sum() / 4 * 0.742**2), 'm²')
E['casas_sat'] = novas
json.dump(E, open('entorno.json', 'w'))
ov = im.copy()
for c in E['casas']: cv2.polylines(ov, [(np.array(c['p']) * S).astype(np.int32)], True, (0, 255, 255), 2)
for a in E['anexos']: cv2.polylines(ov, [(np.array(a) * S).astype(np.int32)], True, (255, 0, 255), 2)
for c in novas: cv2.polylines(ov, [(np.array(c) * S).astype(np.int32)], True, (0, 0, 255), 2)
cv2.imwrite('lac_full.jpg', cv2.resize(ov, (1600, 1200)))
cv2.imwrite('lac_a.jpg', ov[150:750, 450:1150]); cv2.imwrite('lac_b.jpg', ov[700:1350, 300:1000])
