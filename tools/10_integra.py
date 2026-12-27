import cv2, numpy as np, json, sys
sys.path.insert(0, '.')
from geo import ll2px, px2ll
from osm import carregar
d = json.load(open('plano.json'))
M = np.load('plan2sat.npy')                       # planta -> satélite (px, norte pra cima)
UN_M = 0.742                                      # metros por unidade (= 1 px da imagem)
r1 = lambda v: round(float(v), 1)
def tp(pts): return [[r1(x), r1(y)] for x, y in (np.array(pts, float) @ M[:, :2].T + M[:, 2])]
def tpt(p): return tp([p])[0]

# --- geometria da planta, levada pro norte-pra-cima ---
out = dict(metrosPorUnidade=UN_M)
out['ruasPlanta'] = [[tp(a) for a in r] for r in d['ruas']]
out['caminhos'] = [[tp(a) for a in r] for r in d['caminhos']]
out['outros'] = [tp(p) for p in d['outros']]
out['edificacoes'] = [dict(e, centro=tpt(e['centro']), partes=[tp(p) for p in e['partes']],
                           entradas=[dict(en, ponto=tpt(en['ponto'])) for en in e['entradas']]) for e in d['edificacoes']]
out['marcos'] = [dict(m, ponto=tpt(m['ponto'])) for m in d['marcos'] if m['tipo'] != 'praca']

# --- georreferência px -> lat/lng (afim, erro ~0 nessa escala) ---
g = np.array([[x, y] for x in range(0, 1025, 128) for y in range(0, 769, 128)], float)
LL = np.array([px2ll(*p) for p in g]); A = np.hstack([g, np.ones((len(g), 1))])
coef, *_ = np.linalg.lstsq(A, LL, rcond=None)
out['georef'] = [[float(f'{c:.10g}') for c in row] for row in coef.T.tolist()]   # [lat,lng] = G @ [x,y,1]

# --- vias do OSM ---
LARG = {'primary': 10, 'secondary': 9, 'residential': 7, 'unclassified': 6, 'service': 4.5, 'footway': 2, 'path': 1.8, 'steps': 2}
out['vias'] = [dict(tipo=w['tipo'], nome=w['nome'] or None, mao=w['mao'] == 'yes', piso=w['piso'] or None,
                    largura=r1(LARG[w['tipo']] / UN_M), pontos=[[r1(x), r1(y)] for x, y in (ll2px(a, b) for a, b in w['g'])])
               for w in carregar() if w['tipo'] in LARG]
out['pracas'] = [[[r1(x), r1(y)] for x, y in (ll2px(a, b) for a, b in w['g'])] for w in carregar() if w['tipo'] == 'park']
out['quadras'] = [[[r1(x), r1(y)] for x, y in (ll2px(a, b) for a, b in w['g'])] for w in carregar() if w['tipo'] == 'pitch']
praca = [w for w in carregar() if w['tipo'] == 'park' and w['nome']][0]
c = np.mean([ll2px(a, b) for a, b in praca['g']], 0)
out['marcos'].append(dict(nome='Praça', tipo='praca', ponto=[r1(c[0]), r1(c[1])]))

# --- área construída (satélite: tudo que não é mata) ---
im = cv2.imread('conj.jpg').astype(int)
b, gg, r = im[..., 0], im[..., 1], im[..., 2]
mata = ((gg > r + 8) & (gg > b + 8)).astype(np.uint8) * 255
mata = cv2.morphologyEx(mata, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
mata = cv2.morphologyEx(mata, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
urb = cv2.bitwise_not(mata)
urb = cv2.morphologyEx(urb, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
urb = cv2.morphologyEx(urb, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
# o chão do conjunto (da planta) também conta como área construída
for ch in d['chao']:
    cv2.fillPoly(urb, [np.array(tp(ch), np.int32)], 255)
cs, hier = cv2.findContours(urb, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
urbano = []
for i, cc in enumerate(cs):
    if hier[0][i][3] != -1 or cv2.contourArea(cc) < 1500: continue
    aneis = [cc] + [cs[j] for j in range(len(cs)) if hier[0][j][3] == i and cv2.contourArea(cs[j]) > 600]
    urbano.append([[[r1(x), r1(y)] for x, y in cv2.approxPolyDP(a, 2.5, True).reshape(-1, 2)] for a in aneis])
out['urbano'] = urbano

out['viewBox'] = [0, 0, 1024, 768]
out['inicial'] = [150, 20, 760, 720]    # enquadramento inicial: o conjunto
json.dump(out, open('plano2.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out['vias']), 'vias;', len(urbano), 'áreas urbanas;', len(json.dumps(out)) // 1024, 'KB')
