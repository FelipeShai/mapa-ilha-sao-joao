import cv2, numpy as np, json, time
d = json.load(open('plano.json'))
roof = cv2.imread('roof.png', 0)
satm = cv2.GaussianBlur((roof > 0).astype(np.float32), (0, 0), 4)
# planta rasterizada em unidades da planta (x2 pra ter detalhe)
vx, vy, vw, vh = d['viewBox']; Q = 2
pm = np.zeros((int(vh*Q), int(vw*Q)), np.uint8)
for e in d['edificacoes']:
    for p in e['partes']:
        cv2.fillPoly(pm, [((np.array(p) - [vx, vy]) * Q).astype(np.int32)], 255)
best = (-1,)
t0 = time.time()
for s in np.arange(0.5, 1.4, 0.02):
    k = s / Q
    P = cv2.resize(pm, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    h, w = P.shape
    for ang in range(0, 360, 2):
        Rm = cv2.getRotationMatrix2D((w/2, h/2), ang, 1.0)
        c, sn = abs(Rm[0,0]), abs(Rm[0,1]); nw, nh = int(h*sn + w*c), int(h*c + w*sn)
        Rm[0,2] += nw/2 - w/2; Rm[1,2] += nh/2 - h/2
        if nw >= 1024 or nh >= 768: continue
        T = cv2.GaussianBlur(cv2.warpAffine(P, Rm, (nw, nh)), (0, 0), 4)
        r = cv2.matchTemplate(satm, T, cv2.TM_CCOEFF_NORMED)
        _, v, _, loc = cv2.minMaxLoc(r)
        if v > best[0]: best = (v, s, ang, loc, Rm, k)
v, s, ang, loc, Rm, k = best
print(f'score {v:.3f} escala {s:.2f} px/unid ângulo {ang} [{time.time()-t0:.0f}s]')
# planta(unid) -> satélite(px)
A = np.array([[k*Q, 0, -vx*k*Q], [0, k*Q, -vy*k*Q], [0, 0, 1]])
Rh = np.vstack([Rm, [0, 0, 1]]); Tr = np.array([[1, 0, loc[0]], [0, 1, loc[1]], [0, 0, 1]])
M = (Tr @ Rh @ A)[:2]
np.save('plan2sat.npy', M)
