import cv2, numpy as np, json
exec(open('/home/claude/alinha.py').read().split("def mascara")[0])  # define `geral` (âncoras na planta geral)
setor = json.load(open('codigos_setor.json'))

def tinta(png):
    g = cv2.imread(png, 0)
    _, bw = cv2.threshold(g, 200, 255, cv2.THRESH_BINARY_INV)
    c = cv2.imread(png).astype(int)
    bw[((c[...,2]-c[...,1]) > 60) & ((c[...,2]-c[...,0]) > 40)] = 0   # tira setas/rótulos vermelhos
    return bw

f = 0.25
def prep(x, sig):
    return cv2.GaussianBlur(cv2.resize(x, None, fx=f, fy=f, interpolation=cv2.INTER_AREA), (0,0), sig).astype(np.float32) / 255
def esc(M, k):  # transforma afim em coords escaladas por k
    M = np.array(M, float).copy(); M[:, 2] *= k; return M

Gi = tinta('g300-1.png')
res = {}
for nome, rs in setor.items():
    pts = {}
    for r in rs: pts.setdefault(r['codigo'], []).append(r['ponta'])
    pares = [(np.mean(pts[k], 0), geral[k]) for k in geral if k in pts]
    src = np.float32([p[0] for p in pares]); dst = np.float32([p[1] for p in pares])
    M, _ = cv2.estimateAffinePartial2D(src, dst)            # setor -> geral (âncoras)
    Si0 = tinta(f's_{nome}-1.png')
    k = float(np.sqrt(abs(np.linalg.det(M[:, :2]))))       # escala setor -> geral (fixa)
    Si = cv2.resize(Si0, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    Ms = M.copy(); Ms[:, :2] /= k                             # agora só rotação + translação
    Wq = esc(cv2.invertAffineTransform(Ms), f).astype(np.float32)
    cob = cv2.warpAffine(np.full(Si.shape, 255, np.uint8), Ms, (Gi.shape[1], Gi.shape[0]))
    cob = cv2.erode(cv2.resize(cob, None, fx=f, fy=f), np.ones((9, 9), np.uint8))
    cc = 0
    for sig in (10, 5, 2.5):
        a, b = prep(Gi, sig), prep(Si, sig)
        try:
            cc, Wq = cv2.findTransformECC(a * (cob > 0), b, Wq, cv2.MOTION_EUCLIDEAN,
                                          (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 400, 1e-7), None, 1)
        except cv2.error as e:
            print(nome, 'ECC falhou em sig', sig, str(e).splitlines()[-1][:200], a.shape, b.shape, cob.shape); break
    Mf = cv2.invertAffineTransform(esc(Wq, 1/f))
    Mf[:, :2] *= k                                            # volta a aceitar coords do setor original
    erro_ancoras = [float(np.linalg.norm(Mf[:, :2] @ s + Mf[:, 2] - d)) for s, d in zip(src, dst)]
    sx = np.linalg.norm(Mf[:, 0]); sy = np.linalg.norm(Mf[:, 1])
    print(f'{nome}: corr {cc:.3f}, escala {sx:.3f}/{sy:.3f}, dist. âncora->ponto refinado {np.round(erro_ancoras,0)}')
    res[nome] = Mf.tolist()
json.dump(res, open('transformadas.json', 'w'))

vis = cv2.cvtColor(255 - (Gi // 2), cv2.COLOR_GRAY2BGR)
cores = {'SOBRADO': (0,120,255), 'COPA_I': (255,60,0), 'COPA_II': (0,170,0)}
for nome, Mf in res.items():
    w = cv2.warpAffine(tinta(f's_{nome}-1.png'), np.array(Mf), (Gi.shape[1], Gi.shape[0]))
    vis[w > 0] = cores[nome]
cv2.imwrite('overlay2.png', cv2.resize(vis, (Gi.shape[1]//3, Gi.shape[0]//3), interpolation=cv2.INTER_AREA))
