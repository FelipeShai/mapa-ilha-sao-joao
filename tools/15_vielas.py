import cv2, numpy as np, json
d = json.load(open('plano5.json'))
UN = d['metrosPorUnidade']
LONG, TRANS = 2.6 / UN, 2.0 / UN          # largura das vielas (m -> unidades)

def ret(p):
    p = np.array(p, float)
    a, b = p[1] - p[0], p[2] - p[1]
    if np.linalg.norm(a) < np.linalg.norm(b): a, b = b, a
    u = a / np.linalg.norm(a); v = np.array([-u[1], u[0]])
    return dict(c=p.mean(0), u=u, v=v, L=np.linalg.norm(a), W=np.linalg.norm(b))

sob = [dict(ret(p), cod=e['codigo']) for e in d['edificacoes'] if e['tipo'] == 'SOBRADO' for p in e['partes']]
carro = [np.array(v['pontos']) for v in d['vias'] if v['tipo'] not in ('footway', 'path', 'steps')]

def proj_seg(pt, a, b):
    ab = b - a; t = np.clip(np.dot(pt - a, ab) / (np.dot(ab, ab) + 1e-9), 0, 1); return a + t * ab

def rua_mais_perto(pt, direcao, alcance):
    """Primeira rua cruzada andando de pt na direção dada (até alcance)."""
    best = None
    for poly in carro:
        for a, b in zip(poly[:-1], poly[1:]):
            # interseção raio x segmento
            r = direcao; s = b - a; den = r[0] * s[1] - r[1] * s[0]
            if abs(den) < 1e-9: continue
            w = a - pt; t = (w[0] * s[1] - w[1] * s[0]) / den; k = (w[0] * r[1] - w[1] * r[0]) / den
            if 0 <= k <= 1 and 0 < t <= alcance and (best is None or t < best): best = t
    return best

vielas = []
# 1) longitudinais: eixo de cada vão entre duas fileiras de sobrado
for vao in d['vaos']:
    q = np.array(vao['p'])
    c = q.mean(0)
    # só vãos cujos dois lados são sobrado
    lados = [min(sob, key=lambda s: np.linalg.norm(s['c'] - (c + o))) for o in ((q[0] - q[3]) * 0.6, (q[3] - q[0]) * 0.6)]
    if any(np.linalg.norm(l['c'] - c) > 40 for l in lados): continue
    a, b = (q[0] + q[3]) / 2, (q[1] + q[2]) / 2          # meio dos lados curtos
    u = (b - a) / np.linalg.norm(b - a)
    pts = [a, b]
    # estende cada ponta até a rua mais próxima (até ~25 m), senão um pouco além do prédio
    for k, (p0, dirr) in enumerate(((a, -u), (b, u))):
        t = rua_mais_perto(p0, dirr, 25 / UN)
        pts[k] = p0 + dirr * (t if t is not None else 4 / UN)
    vielas.append(dict(tipo='long', largura=round(LONG, 2), pontos=[[round(float(x), 1), round(float(y), 1)] for x, y in pts]))

# 2) transversais: no corte entre dois sobrados da mesma fileira
for i, A in enumerate(sob):
    for j, B in enumerate(sob):
        if j <= i or abs(np.dot(A['u'], B['u'])) < 0.995: continue
        dc = B['c'] - A['c']
        if abs(np.dot(dc, A['v'])) > 1.5: continue                      # mesma fileira
        folga = abs(np.dot(dc, A['u'])) - A['L'] / 2 - B['L'] / 2
        if not (0 < folga < 4): continue                                # encostados
        meio = A['c'] + A['u'] * np.sign(np.dot(dc, A['u'])) * (A['L'] / 2 + folga / 2)
        alc = A['W'] / 2 + 8 / UN                                       # atravessa a fileira até as vielas
        pts = [meio - A['v'] * alc, meio + A['v'] * alc]
        vielas.append(dict(tipo='trans', largura=round(TRANS, 2), pontos=[[round(float(x), 1), round(float(y), 1)] for x, y in pts]))

from collections import Counter
print(Counter(v['tipo'] for v in vielas))
d['vielas'] = vielas
json.dump(d, open('plano6.json', 'w'), ensure_ascii=False, separators=(',', ':'))
