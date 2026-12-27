import cv2, numpy as np, json, time
exec(open('/home/claude/alinha.py').read().split("def mascara")[0])
exec(open('/home/claude/alinha2.py').read().split("f = 0.25")[0].split("setor = json.load")[1].split("\n",1)[1])  # tinta()
setor = json.load(open('codigos_setor.json'))
Gi = tinta('g300-1.png'); H, W = Gi.shape
q = 1/8
def blur(x, k, sig): return cv2.GaussianBlur(cv2.resize(x, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32), (0,0), sig)
Gq = blur(Gi, q, 1.5)
res = {}
for nome, rs in setor.items():
    t0 = time.time()
    pts = {}
    for r in rs: pts.setdefault(r['codigo'], []).append(r['ponta'])
    pares = [(np.mean(pts[k], 0), geral[k]) for k in geral if k in pts]
    M, _ = cv2.estimateAffinePartial2D(np.float32([p[0] for p in pares]), np.float32([p[1] for p in pares]))
    ang0 = np.degrees(np.arctan2(M[1, 0], M[0, 0])); s0 = np.hypot(M[0, 0], M[1, 0])
    Si = tinta(f's_{nome}-1.png')
    best = (-1,)
    for s in np.arange(s0*0.75, s0*1.25, 0.01):
        Sq = blur(Si, s*q, 1.5)
        h, w = Sq.shape
        for ang in np.arange(ang0-25, ang0+25.1, 1.0):
            R = cv2.getRotationMatrix2D((w/2, h/2), -ang, 1.0)
            c, sn = abs(R[0,0]), abs(R[0,1]); nw, nh = int(h*sn + w*c), int(h*c + w*sn)
            R[0, 2] += nw/2 - w/2; R[1, 2] += nh/2 - h/2
            T = cv2.warpAffine(Sq, R, (nw, nh))
            mk = cv2.warpAffine(np.ones_like(Sq), R, (nw, nh))
            if nh >= Gq.shape[0] or nw >= Gq.shape[1]: continue
            r = cv2.matchTemplate(Gq, T, cv2.TM_CCORR_NORMED, mask=mk)
            r[~np.isfinite(r)] = 0
            _, v, _, loc = cv2.minMaxLoc(r)
            if v > best[0]: best = (v, s, ang, loc, R)
    v, s, ang, loc, R = best
    # monta setor(px originais) -> geral(px originais)
    A = np.vstack([np.diag([s*q, s*q]) @ np.eye(2), [0, 0]]); A = np.hstack([np.vstack([np.diag([s*q, s*q]), [0,0]]), [[0],[0],[1]]])
    Rh = np.vstack([R, [0, 0, 1]]); Tr = np.array([[1, 0, loc[0]], [0, 1, loc[1]], [0, 0, 1]]); Sc = np.diag([1/q, 1/q, 1])
    Mf = (Sc @ Tr @ Rh @ A)[:2]
    print(f'{nome}: score {v:.3f} escala {s:.3f} (âncoras {s0:.3f}) ângulo {ang:.0f} (âncoras {ang0:.0f}) [{time.time()-t0:.0f}s]')
    res[nome] = Mf.tolist()
json.dump(res, open('transformadas.json', 'w'))
vis = cv2.cvtColor(255 - (Gi // 2), cv2.COLOR_GRAY2BGR)
cores = {'SOBRADO': (0,120,255), 'COPA_I': (255,60,0), 'COPA_II': (0,170,0)}
for nome, Mf in res.items():
    w = cv2.warpAffine(tinta(f's_{nome}-1.png'), np.array(Mf), (W, H))
    vis[w > 0] = cores[nome]
cv2.imwrite('overlay3.png', cv2.resize(vis, (W//3, H//3), interpolation=cv2.INTER_AREA))
