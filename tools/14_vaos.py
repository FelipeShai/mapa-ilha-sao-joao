import cv2, numpy as np, json
S = 2
d = json.load(open('plano4.json'))
UN = d['metrosPorUnidade']
im = cv2.imread('hi.png'); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
h, s, v = cv2.split(hsv); b, g, r = [c.astype(int) for c in cv2.split(im)]
VERDE = (g > r + 4) & (g > b + 4)
PISO = (s < 50) & (v > 95) & ~VERDE
TELHA = (((h < 20) | (h > 168)) & (s > 60)) | ((s < 50) & (v <= 95))   # telha ou telhado escuro

def ret(p):
    p = np.array(p, float)
    a, b_ = p[1] - p[0], p[2] - p[1]
    if np.linalg.norm(a) < np.linalg.norm(b_): a, b_ = b_, a
    u = a / np.linalg.norm(a); vv = np.array([-u[1], u[0]])
    c = p.mean(0)
    return dict(c=c, u=u, v=vv, L=np.linalg.norm(a), W=np.linalg.norm(b_), p=p)

partes = []
for e in d['edificacoes']:
    for p in e['partes']: partes.append(dict(ret(p), cod=e['codigo'], tipo=e['tipo']))
for p in d['outros']: partes.append(dict(ret(p), cod=None, tipo='OUTRO'))

vaos = []
for i, A in enumerate(partes):
    for j, B in enumerate(partes):
        if j <= i: continue
        if abs(np.dot(A['u'], B['u'])) < 0.985: continue          # paralelos (~10°)
        u, vv = A['u'], A['v']
        dc = B['c'] - A['c']
        n = np.dot(dc, vv)                                         # distância entre eixos
        gap = abs(n) - A['W'] / 2 - B['W'] / 2
        if not (0.8 < gap < 24): continue
        # sobreposição ao longo do eixo
        a0, a1 = -A['L'] / 2, A['L'] / 2
        bc = np.dot(dc, u); b0, b1 = bc - B['L'] / 2, bc + B['L'] / 2
        o0, o1 = max(a0, b0), min(a1, b1)
        if o1 - o0 < 0.5 * min(A['L'], B['L']): continue
        sg = np.sign(n)
        f0 = A['W'] / 2; f1 = abs(n) - B['W'] / 2                  # faces que se olham
        quad = [A['c'] + u * o0 + vv * sg * f0, A['c'] + u * o1 + vv * sg * f0,
                A['c'] + u * o1 + vv * sg * f1, A['c'] + u * o0 + vv * sg * f1]
        # nada no meio (outro prédio cortando o vão)
        meio = A['c'] + u * (o0 + o1) / 2 + vv * sg * (f0 + f1) / 2
        if any(k not in (i, j) and cv2.pointPolygonTest(P['p'].astype(np.float32), tuple(map(float, meio)), False) >= 0 for k, P in enumerate(partes)):
            continue
        vaos.append(dict(q=np.array(quad), gap=gap, i=i, j=j))
# o mesmo par pode aparecer duplicado por ordem; e vãos muito sobrepostos: fica o mais estreito
print(len(vaos), 'vãos')
# classifica pelo satélite (encolhe 1 m pra não pegar beiral)
mask = np.zeros(im.shape[:2], np.uint8)
out = []
for k, V in enumerate(vaos):
    q = V['q']; c = q.mean(0)
    qs = c + (q - c) * np.array([0.92, 0.92])
    mask[:] = 0; cv2.fillPoly(mask, [(qs * S).astype(np.int32)], 1)
    m = mask > 0; n = m.sum()
    if n < 30: continue
    fv, fp, ft = VERDE[m].mean(), PISO[m].mean(), TELHA[m].mean()
    tipo = 'verde' if fv > 0.55 else 'piso'
    out.append(dict(p=[[round(float(x), 1), round(float(y), 1)] for x, y in q], tipo=tipo, larg=round(V['gap'] * UN, 1)))
from collections import Counter
print(Counter(o['tipo'] for o in out), 'larguras (m):', sorted(o['larg'] for o in out)[::6])
json.dump(out, open('vaos.json', 'w'))
ov = im.copy()
cor = {'piso': (255, 0, 255), 'verde': (0, 220, 0), 'quintal': (0, 140, 255)}
for o in out: cv2.polylines(ov, [(np.array(o['p']) * S).astype(np.int32)], True, cor[o['tipo']], 2)
cv2.imwrite('vaos_sob.jpg', ov[560:1100, 1000:1700]); cv2.imwrite('vaos_c2.jpg', ov[700:1200, 380:1000]); cv2.imwrite('vaos_c1.jpg', ov[100:500, 600:1400])

d['vaos'] = [dict(p=o['p'], tipo=o['tipo']) for o in out]
d.pop('caminhos', None)
json.dump(d, open('plano5.json', 'w'), ensure_ascii=False, separators=(',', ':'))
