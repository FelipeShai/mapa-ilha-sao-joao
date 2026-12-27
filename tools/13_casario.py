import cv2, numpy as np, json
d = json.load(open('plano3.json'))
H, W = 768, 1024
def poly(m, p): cv2.fillPoly(m, [np.array(p, np.int32)], 255)
urb = np.zeros((H, W), np.uint8)
for u in d['urbano']:
    poly(urb, u[0])
    for b in u[1:]: cv2.fillPoly(urb, [np.array(b, np.int32)], 0)
# conjunto: prédios + vizinhança imediata (gramado, calçadas) não é casario
conj = np.zeros((H, W), np.uint8)
for e in d['edificacoes']:
    for p in e['partes']: poly(conj, p)
for p in d['outros'] + d['patios'] + d['quadras'] + d['pracas']: poly(conj, p)
conj = cv2.morphologyEx(cv2.dilate(conj, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))),
                        cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
ruas = np.zeros((H, W), np.uint8)
for v in d['vias']:
    cv2.polylines(ruas, [np.array(v['pontos'], np.int32)], False, 255, int(v['largura'] + 4))
cas = urb.copy(); cas[conj > 0] = 0; cas[ruas > 0] = 0
cas = cv2.morphologyEx(cas, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
cs, _ = cv2.findContours(cas, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
d['casario'] = [[[round(float(x), 1), round(float(y), 1)] for x, y in cv2.approxPolyDP(c, 2, True).reshape(-1, 2)]
                for c in cs if cv2.contourArea(c) > 250]
print(len(d['casario']), 'manchas de casario')
d.pop('ruasPlanta', None)
json.dump(d, open('plano4.json', 'w'), ensure_ascii=False, separators=(',', ':'))
