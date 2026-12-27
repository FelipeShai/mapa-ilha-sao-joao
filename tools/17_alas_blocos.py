import cv2, numpy as np, json
S = 2
d = json.load(open('/home/claude/ilha-mapa/src/app/data/plano.json'))
UN = d['metrosPorUnidade']
g = cv2.cvtColor(cv2.imread('hi.png'), cv2.COLOR_BGR2GRAY).astype(np.float32)
g = cv2.GaussianBlur(g, (0, 0), 1.2)
H, W = g.shape
def amostra(pt):
    x, y = pt * S
    return cv2.getRectSubPix(g, (1, 1), (float(x), float(y)))[0, 0]
rel = []; fr = []; pend = []
for e in d['edificacoes']:
    if e['tipo'] != 'BLOCO': continue
    novas = []
    for p in e['partes']:
        p = np.array(p, float)
        a, b = p[1] - p[0], p[2] - p[1]
        if np.linalg.norm(a) < np.linalg.norm(b): a, b = b, a
        u = a / np.linalg.norm(a); v = np.array([-u[1], u[0]]); c = p.mean(0)
        if v[1] > 0: v = -v                                  # v sempre pro norte: frações comparáveis
        L, Wd = np.linalg.norm(a), np.linalg.norm(b)
        ts = np.arange(-Wd / 2, Wd / 2 + 1e-6, 0.5)
        ss = np.linspace(-L * 0.38, L * 0.38, 60)
        prof = np.array([np.median([amostra(c + v * t + u * s) for s in ss]) for t in ts])
        prof = np.convolve(prof, np.ones(3) / 3, mode='same')
        # corredor: faixa clara perto do meio
        meio = np.abs(ts) < Wd * 0.3
        telhado = np.median(prof[~meio]) if (~meio).any() else prof.min()
        pico = prof[meio].max(); tp = ts[meio][np.argmax(prof[meio])]
        lim = telhado + (pico - telhado) * 0.5
        i = int(np.where(ts == tp)[0][0]); i0, i1 = i, i
        while i0 > 0 and prof[i0 - 1] > lim: i0 -= 1
        while i1 < len(ts) - 1 and prof[i1 + 1] > lim: i1 += 1
        t0, t1 = ts[i0] - 0.25, ts[i1] + 0.25
        larg = (t1 - t0) * UN
        contraste = pico - telhado
        ok = 1.5 <= larg <= 9 and contraste > 18 and t0 > -Wd * 0.35 and t1 < Wd * 0.35
        rel.append((e['codigo'], round(larg, 1), round(float(contraste)), ok))
        if ok and e['setor'] == 'COPA_I': fr.append((t0 / Wd, t1 / Wd))
        if not ok:
            pend.append((e, c, u, v, L, Wd)); novas.append(None); continue
        def faixa(ta, tb):
            return [(c - u * L / 2 + v * ta), (c + u * L / 2 + v * ta), (c + u * L / 2 + v * tb), (c - u * L / 2 + v * tb)]
        novas += [faixa(-Wd / 2, t0), faixa(t1, Wd / 2)]
        if False: pass
        continue
    e['_novas'] = novas
# Copa I sem contraste: mesmo projeto -> divisão mediana dos outros blocos
f0, f1 = np.median([f[0] for f in fr]), np.median([f[1] for f in fr])
print('Copa I: corredor entre', round(f0, 3), 'e', round(f1, 3), 'da largura')
for e in d['edificacoes']:
    if '_novas' not in e: continue
    out = []
    pi = 0
    for q, orig in zip(e['_novas'], e['partes'] if len(e['_novas']) == len(e['partes']) else [None] * len(e['_novas'])):
        out.append(q)
    e['partes'] = []
    for q in e.pop('_novas'):
        if q is None: continue
        e['partes'].append(q)
for e, c, u, v, L, Wd in pend:
    if e['setor'] != 'COPA_I':
        e['partes'].append([list(c - u*L/2 - v*Wd/2), list(c + u*L/2 - v*Wd/2), list(c + u*L/2 + v*Wd/2), list(c - u*L/2 + v*Wd/2)])
        continue
    t0, t1 = f0 * Wd, f1 * Wd
    for ta, tb in ((-Wd / 2, t0), (t1, Wd / 2)):
        e['partes'].append([list(c - u*L/2 + v*ta), list(c + u*L/2 + v*ta), list(c + u*L/2 + v*tb), list(c - u*L/2 + v*tb)])
for e in d['edificacoes']:
    e['partes'] = [[[round(float(x), 1), round(float(y), 1)] for x, y in q] for q in e['partes']]
for r in rel: print(r)
json.dump(d, open('plano8.json', 'w'), ensure_ascii=False, separators=(',', ':'))
ov = cv2.imread('hi.png')
for e in d['edificacoes']:
    if e['tipo'] != 'BLOCO': continue
    for q in e['partes']: cv2.polylines(ov, [(np.array(q) * S).astype(np.int32)], True, (0, 255, 255), 2)
    for en in e['entradas']: cv2.circle(ov, tuple((np.array(en['ponto']) * S).astype(int)), 5, (0, 0, 255), -1)
cv2.imwrite('alas_c1.jpg', ov[180:560, 560:1460]); cv2.imwrite('alas_c2.jpg', ov[700:1200, 380:1000])
