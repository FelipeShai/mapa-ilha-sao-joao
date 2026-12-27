import cv2, numpy as np, json
S = 2
d = json.load(open('plano6.json'))
im = cv2.imread('hi.png'); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
h, s, v = cv2.split(hsv); b, g, r = [c.astype(int) for c in cv2.split(im)]
telhado = ((((h < 20) | (h > 168)) & (s > 60) & (v > 70)) | ((s < 60) & (v < 105))) & ~((g > r + 4) & (g > b + 4))
T = cv2.GaussianBlur(telhado.astype(np.float32), (0, 0), 2)

grupos = {'SB 1-19': lambda n: n <= 19, 'SB 20-47': lambda n: n >= 20}
def transf(pts, c, ang, dx, dy):
    a = np.radians(ang); R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
    return (np.array(pts) - c) @ R.T + c + [dx, dy]
for nome, f in grupos.items():
    es = [e for e in d['edificacoes'] if e['tipo'] == 'SOBRADO' and f(int(e['codigo'][3:]))]
    c = np.mean([e['centro'] for e in es], 0)
    def score(ang, dx, dy):
        m_in = np.zeros(T.shape, np.uint8)
        for e in es:
            for p in e['partes']: cv2.fillPoly(m_in, [(transf(p, c, ang, dx, dy) * S).astype(np.int32)], 1)
        return T[m_in > 0].mean()
    best = (score(0, 0, 0), 0, 0, 0); base = best[0]
    for ang in np.arange(-2, 2.01, 0.5):
        for dx in np.arange(-6, 6.1, 1):
            for dy in np.arange(-6, 6.1, 1):
                sc = score(ang, dx, dy)
                if sc > best[0]: best = (sc, ang, dx, dy)
    # refina em passo fino em volta do melhor
    _, a0, x0, y0 = best
    for ang in np.arange(a0 - .4, a0 + .41, .2):
        for dx in np.arange(x0 - .8, x0 + .81, .4):
            for dy in np.arange(y0 - .8, y0 + .81, .4):
                sc = score(ang, dx, dy)
                if sc > best[0]: best = (sc, ang, dx, dy)
    sc, ang, dx, dy = best
    print(f'{nome}: telhado dentro {base:.3f} -> {sc:.3f} | rot {ang:.1f}°, desloc ({dx:.1f}, {dy:.1f}) un = ({dx*d["metrosPorUnidade"]:.1f}, {dy*d["metrosPorUnidade"]:.1f}) m')
    # aplica em prédios, entradas e vielas/vãos que pertencem ao grupo
    R = lambda pts: [[round(float(x), 1), round(float(y), 1)] for x, y in transf(pts, c, ang, dx, dy)]
    cods = {e['codigo'] for e in es}
    for e in d['edificacoes']:
        if e['codigo'] in cods:
            e['partes'] = [R(p) for p in e['partes']]
            e['centro'] = R([e['centro']])[0]
            for en in e['entradas']: en['ponto'] = R([en['ponto']])[0]
    # vãos e vielas: move os que ficam dentro da área do grupo
    hull = cv2.convexHull(np.array([q for e in es for p in e['partes'] for q in p], np.float32))
    dentro = lambda pts: cv2.pointPolygonTest(hull, tuple(map(float, np.mean(pts, 0))), True) > -6
    for vv in d['vaos']:
        if dentro(vv['p']): vv['p'] = R(vv['p'])
    for vv in d['vielas']:
        if dentro(vv['pontos']): vv['pontos'] = R(vv['pontos'])
json.dump(d, open('plano7.json', 'w'), ensure_ascii=False, separators=(',', ':'))
