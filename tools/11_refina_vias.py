import cv2, numpy as np, json
from scipy.ndimage import median_filter, uniform_filter1d
S = 2
d = json.load(open('plano2.json'))
asf = cv2.imread('asfalto.png', 0) > 0
H, W = asf.shape
UN_M = d['metrosPorUnidade']

def reamostra(pts, passo):
    pts = np.array(pts, float)
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    if seg[-1] < passo: return pts
    t = np.arange(0, seg[-1], passo).tolist() + [seg[-1]]
    return np.c_[np.interp(t, seg, pts[:, 0]), np.interp(t, seg, pts[:, 1])]

def normais(p):
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    return np.c_[-t[:, 1], t[:, 0]]

def rdp(p, eps):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; ab = b - a; L = np.linalg.norm(ab) + 1e-9
    dist = np.abs(ab[0] * (p[:, 1] - a[1]) - ab[1] * (p[:, 0] - a[0])) / L
    i = int(np.argmax(dist))
    if dist[i] > eps: return np.vstack([rdp(p[:i+1], eps)[:-1], rdp(p[i:], eps)])
    return np.vstack([a, b])

novas, stats = [], []
for via in d['vias']:
    pe = via['tipo'] in ('footway', 'path', 'steps')
    if pe or via['piso'] == 'unpaved':
        novas.append(via); continue
    p = reamostra(np.array(via['pontos']) * S, 4.0)
    n = normais(p)
    larg0 = via['largura'] * S
    off = np.full(len(p), np.nan); wid = np.full(len(p), np.nan)
    ts = np.arange(-40, 41)
    for i, (q, nn) in enumerate(zip(p, n)):
        xy = np.rint(q + ts[:, None] * nn).astype(int)
        ok = (xy[:, 0] >= 0) & (xy[:, 0] < W) & (xy[:, 1] >= 0) & (xy[:, 1] < H)
        v = np.zeros(len(ts), bool); v[ok] = asf[xy[ok, 1], xy[ok, 0]]
        # corrida de asfalto mais próxima do eixo do OSM
        runs, a = [], None
        for j, x in enumerate(np.r_[v, False]):
            if x and a is None: a = j
            if not x and a is not None: runs.append((a, j - 1)); a = None
        runs = [(ts[a], ts[b]) for a, b in runs if 6 <= ts[b] - ts[a] <= 2.2 * larg0 + 10]
        if not runs: continue
        a, b = min(runs, key=lambda r: 0 if r[0] <= 0 <= r[1] else min(abs(r[0]), abs(r[1])))
        if min(abs(a), abs(b)) > 18 and not (a <= 0 <= b): continue
        off[i] = (a + b) / 2; wid[i] = b - a
    val = ~np.isnan(off)
    frac = val.mean()
    if frac >= 0.25:
        # deslocamento suave ao longo da via (sem evidência -> volta pro OSM)
        o = np.where(val, off, 0.0)
        o = median_filter(o, 15, mode='nearest'); o = uniform_filter1d(o, 31, mode='nearest')
        o = np.clip(o, -10, 10)
        largura = float(np.clip(np.percentile(wid[val], 40), larg0 * 0.6, larg0 * 1.35))
    else:
        o = np.zeros(len(p)); largura = larg0
    q = p + o[:, None] * n
    q = rdp(q, 1.2) / S
    stats.append((via['nome'] or via['tipo'], round(frac, 2), round(larg0 / S * UN_M, 1), round(largura / S * UN_M, 1)))
    novas.append(dict(via, pontos=[[round(x, 1), round(y, 1)] for x, y in q], largura=round(largura / S, 1)))

# solda junções: pontas que eram o mesmo nó no OSM voltam a coincidir
from collections import defaultdict
nos = defaultdict(list)
for i, (orig, nova) in enumerate(zip(d['vias'], novas)):
    if orig['tipo'] in ('footway', 'path', 'steps'): continue
    for k_o, k_n in ((0, 0), (-1, -1)):
        nos[tuple(np.round(orig['pontos'][k_o], 1))].append((i, k_n))
    # nó do OSM no meio de outra via (junção em T): ponta encosta no traçado novo
for chave, refs in nos.items():
    if len(refs) < 2: continue
    m = np.mean([novas[i]['pontos'][k] for i, k in refs], axis=0)
    for i, k in refs: novas[i]['pontos'][k] = [round(float(m[0]), 1), round(float(m[1]), 1)]
# junção em T: ponta de uma via perto do meio de outra -> projeta no traçado da outra
def proj(pt, poly):
    best = (1e9, pt)
    for a, b in zip(poly[:-1], poly[1:]):
        a, b = np.array(a), np.array(b); ab = b - a
        t = np.clip(np.dot(pt - a, ab) / (np.dot(ab, ab) + 1e-9), 0, 1); q = a + t * ab
        dd = np.linalg.norm(pt - q)
        if dd < best[0]: best = (dd, q)
    return best
carro = [i for i, v in enumerate(novas) if v['tipo'] not in ('footway', 'path', 'steps')]
for i in carro:
    for k in (0, -1):
        pt = np.array(novas[i]['pontos'][k])
        cands = [proj(pt, novas[j]['pontos']) for j in carro if j != i]
        if not cands: continue
        dd, q = min(cands, key=lambda c: c[0])
        if 0.3 < dd < 8: novas[i]['pontos'][k] = [round(float(q[0]), 1), round(float(q[1]), 1)]
d['vias'] = novas

# --- asfalto que sobra fora das ruas = pátio / estacionamento ---
ruas = np.zeros((H, W), np.uint8)
for v in novas:
    if v['tipo'] in ('footway', 'path', 'steps'): continue
    cv2.polylines(ruas, [(np.array(v['pontos']) * S).astype(np.int32)], False, 255, int(v['largura'] * S + 10))
resto = ((asf) & (ruas == 0)).astype(np.uint8) * 255
resto = cv2.morphologyEx(resto, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
cs, _ = cv2.findContours(resto, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
patios = []
for c in cs:
    if cv2.contourArea(c) < 2500: continue
    c = cv2.approxPolyDP(c, 3, True).reshape(-1, 2) / S
    patios.append([[round(float(x), 1), round(float(y), 1)] for x, y in c])
d['patios'] = patios
print(len(patios), 'pátios')
json.dump(d, open('plano3.json', 'w'), ensure_ascii=False, separators=(',', ':'))
