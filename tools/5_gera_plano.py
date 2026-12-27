import cv2, numpy as np, json, re
setor = json.load(open('codigos_setor.json'))
T = {k: np.array(v) for k, v in json.load(open('transformadas.json')).items()}
ext = json.load(open('extraido.json'))
K = 1/3   # px de 300dpi -> unidades do mapa (fica ~1170 x 830)
def tr(M, p): return (M[:, :2] @ np.array(p) + M[:, 2])

# --- pontos de cada código, na planta geral ---
cod = {}
for nome in ['SOBRADO', 'COPA_I', 'COPA_II']:
    for r in setor[nome]:
        c = r['codigo']
        if nome == 'COPA_II' and c.startswith('SB') and c in cod: continue   # SB-44..47 já vieram do SOBRADO
        e = cod.setdefault(c, dict(codigo=c, tipo='SOBRADO' if c.startswith('SB') else 'BLOCO',
                                   setor={'COPA_I': 'COPA_I', 'COPA_II': 'COPA_II'}.get(nome, 'SOBRADO') if c.startswith('BL') else 'SOBRADO',
                                   entradas=[]))
        e['entradas'].append(dict(nome=r['entrada'], cep=r['cep'], p=tr(T[nome], r['ponta']).tolist()))
for e in cod.values():
    e['p'] = np.mean([x['p'] for x in e['entradas']], 0)

# --- prédios da planta geral, com Copa I mais separado ---
predios = [np.array(p, np.float32) for p in ext['predios']]
def rect(p):
    (cx, cy), (w, h), a = cv2.minAreaRect(p)
    if w < h: w, h, a = h, w, a + 90
    t = np.radians(a); u = np.array([np.cos(t), np.sin(t)]); v = np.array([-u[1], u[0]])
    return np.array([cx, cy]), u, v, w, h

livres = []
usados = set()
R = [rect(p) for p in predios]
# cada código vai pro prédio mais próximo (distância fora do retângulo; setas de escada ficam no vão)
def fora(e, r):
    c, u, v, w, h = r; d = e['p'] - c
    return np.hypot(max(abs(d @ u) - w/2, 0), max(abs(d @ v) - h/2, 0))
dono = {}
for e in cod.values():
    ds = [fora(e, r) for r in R]
    i = int(np.argmin(ds))
    if ds[i] < 70: dono.setdefault(i, []).append(e)
for i, p in enumerate(predios):
    if i not in dono:
        livres.append(p); continue
    c, u, v, w, h = R[i]
    dentro = sorted(((float((e['p'] - c) @ u), e) for e in dono[i]), key=lambda x: x[0])
    cortes = [-w/2] + [(dentro[k][0] + dentro[k+1][0]) / 2 for k in range(len(dentro)-1)] + [w/2]
    for k, (_, e) in enumerate(dentro):
        a = cortes[k] + (4 if k > 0 else 0); b = cortes[k+1] - (4 if k < len(dentro)-1 else 0)
        e.setdefault('partes', []).append([c + a*u - h/2*v, c + b*u - h/2*v, c + b*u + h/2*v, c + a*u + h/2*v])
        usados.add(e['codigo'])

faltando = sorted(set(cod) - usados, key=lambda s: (s[:2], int(s[3:])))
print('códigos sem prédio:', faltando)

def r1(x): return round(float(x) * K, 1)
def pts(poly): return [[r1(x), r1(y)] for x, y in poly]

edificacoes = []
for e in sorted(cod.values(), key=lambda e: (e['tipo'], int(e['codigo'][3:]))):
    if 'partes' not in e: continue
    edificacoes.append(dict(codigo=e['codigo'], tipo=e['tipo'], setor=e['setor'],
                            centro=[r1(e['p'][0]), r1(e['p'][1])],
                            entradas=[dict(nome=x['nome'], cep=x['cep'], ponto=[r1(x['p'][0]), r1(x['p'][1])]) for x in e['entradas']],
                            partes=[pts(pp) for pp in e['partes']]))

# --- chão, rua principal, marcos ---
H, W = 2480, 3509
mask = np.zeros((H, W), np.uint8)
for p in predios: cv2.fillPoly(mask, [p.astype(np.int32)], 255)
chao = cv2.morphologyEx(cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (90, 90))),
                        cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (160, 160)))
cc, _ = cv2.findContours(chao, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
ruas = sorted(ext['ruas'], key=lambda r: -cv2.contourArea(np.array(r, np.int32)))
lab = {r['t']: r['pos'] for r in ext['rotulos'] if 'pos' in r}
marcos = [dict(nome='Praça', tipo='praca', ponto=[r1(lab['PRAÇA'][0]), r1(lab['PRAÇA'][1] + 40)]),
          dict(nome='Igreja Católica', tipo='igreja', ponto=[r1(lab['IGREJA'][0]), r1(lab['IGREJA'][1] + 15)]),
          dict(nome='Boteco da Neide', tipo='comercio', ponto=[r1(lab['BOTECO'][0]), r1(lab['BOTECO'][1] + 15)])]

allp = np.vstack(predios + [np.array(ruas[0], np.float32)])
x0, y0 = allp.min(0) - 120; x1, y1 = allp.max(0) + 120
plano = dict(
    viewBox=[r1(x0), r1(y0), r1(x1 - x0), r1(y1 - y0)],
    chao=[pts(cv2.approxPolyDP(c, 6, True).reshape(-1, 2)) for c in cc],
    ruas=[pts(cv2.approxPolyDP(np.array(ruas[0], np.int32), 2, True).reshape(-1, 2))],
    outros=[pts(p) for p in livres],
    edificacoes=edificacoes,
    marcos=marcos,
)
json.dump(plano, open('plano.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(edificacoes), 'edificações,', len(livres), 'prédios sem código,', len(json.dumps(plano)) // 1024, 'KB')
