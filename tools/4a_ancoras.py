import cv2, numpy as np, json, re
S = 300/72
setor = json.load(open('codigos_setor.json'))
# --- marcadores da planta geral (setas vermelhas dos rótulos) ---
im = cv2.imread('g300-1.png').astype(int)
m = (((im[...,2]-im[...,1]) > 60) & ((im[...,2]-im[...,0]) > 40)).astype(np.uint8)*255
n, lab, st, cen = cv2.connectedComponentsWithStats(cv2.dilate(m, np.ones((3,3),np.uint8)))
marks = [cen[i] for i in range(1, n) if st[i, 4] > 15]
words = re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]+)<', open('bbox.html').read())
geral = {}
for i, (x0, y0, x1, y1, t) in enumerate(words):
    if t in ('BLOCO', 'SOBRADO'):
        num = words[i+1][4]
        c = np.array([(float(x0)+float(x1))/2*S, (float(y0)+float(y1))/2*S])
        mk = min(marks, key=lambda p: np.linalg.norm(p - c))
        geral[('BL-' if t == 'BLOCO' else 'SB-') + num] = mk
print('âncoras na geral:', sorted(geral))

def mascara(png):
    g = cv2.imread(png, 0)
    _, bw = cv2.threshold(g, 60, 255, cv2.THRESH_BINARY_INV)
    s = cv2.morphologyEx(cv2.dilate(bw, np.ones((3,3),np.uint8)), cv2.MORPH_CLOSE,
                         cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)), iterations=2)
    s = cv2.morphologyEx(s, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))
    # some com texto e moldura: só blobs com tamanho de prédio
    cs, _ = cv2.findContours(s, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    out = np.zeros_like(s)
    H, W = s.shape
    for c in cs:
        x, y, w, h = cv2.boundingRect(c)
        r = cv2.minAreaRect(c)
        if min(r[1]) >= 25 and cv2.contourArea(c) > 2000 and w < W*.6 and h < H*.6:
            cv2.drawContours(out, [c], -1, 255, -1)
    return out

G = mascara('g300-1.png')
res = {}
for nome, rs in setor.items():
    pts = {}
    for r in rs:
        pts.setdefault(r['codigo'], []).append(r['ponta'])
    pares = [(np.mean(pts[k], 0), geral[k]) for k in geral if k in pts]
    src = np.float32([p[0] for p in pares]); dst = np.float32([p[1] for p in pares])
    M, _ = cv2.estimateAffinePartial2D(src, dst)
    Sm = mascara(f's_{nome}-1.png')
    # refina alinhando as máscaras dos prédios (escala 1/4 pra ser rápido)
    f = 0.25
    a = cv2.GaussianBlur(cv2.resize(G, None, fx=f, fy=f), (0, 0), 3).astype(np.float32) / 255
    b = cv2.GaussianBlur(cv2.resize(Sm, None, fx=f, fy=f), (0, 0), 3).astype(np.float32) / 255
    M0 = M.copy(); M0[:, 2] *= f
    Mw = cv2.warpAffine(b, M0, (a.shape[1], a.shape[0]))
    iou0 = (np.minimum(a, Mw).sum() / max(np.maximum(a, Mw).sum(), 1))
    # ECC só nos prédios que o setor cobre
    regiao = (cv2.dilate((Mw > .2).astype(np.uint8), np.ones((25, 25), np.uint8)))
    try:
        _, W2 = cv2.findTransformECC(b, a * regiao, M0.astype(np.float32), cv2.MOTION_AFFINE,
                                     (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5)
    except cv2.error as e:
        print(nome, 'ECC falhou', e); W2 = M0.astype(np.float32)
    Mw2 = cv2.warpAffine(b, W2, (a.shape[1], a.shape[0]))
    iou1 = (np.minimum(a*regiao, Mw2).sum() / max(np.maximum(a*regiao, Mw2).sum(), 1))
    Mf = W2.astype(float).copy(); Mf[:, 2] /= f
    erro = [float(np.linalg.norm(Mf[:, :2] @ s + Mf[:, 2] - d)) for s, d in zip(src, dst)]
    print(f'{nome}: {len(pares)} âncoras, IoU {iou0:.2f} -> {iou1:.2f}, erro nas âncoras (px) {np.round(erro,1)}')
    res[nome] = Mf.tolist()
json.dump(res, open('transformadas.json', 'w'))

vis = cv2.cvtColor((G//3).astype(np.uint8), cv2.COLOR_GRAY2BGR)
cores = {'SOBRADO': (0,140,255), 'COPA_I': (255,80,0), 'COPA_II': (0,200,0)}
for nome, Mf in res.items():
    Sm = mascara(f's_{nome}-1.png')
    w = cv2.warpAffine(Sm, np.array(Mf), (G.shape[1], G.shape[0]))
    vis[w > 0] = (vis[w > 0] * .4 + np.array(cores[nome]) * .6).astype(np.uint8)
cv2.imwrite('overlay.png', cv2.resize(vis, (G.shape[1]//3, G.shape[0]//3)))
