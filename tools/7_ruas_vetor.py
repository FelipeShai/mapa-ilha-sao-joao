import cv2, numpy as np, json
K = 1/3
def vetoriza(png, eps):
    m = cv2.imread(png, 0)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    cs, hier = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []   # cada item: lista de anéis (o 1º externo, os outros buracos)
    if hier is None: return out
    for i, c in enumerate(cs):
        if hier[0][i][3] != -1 or cv2.contourArea(c) < 2500: continue
        aneis = [c]
        j = hier[0][i][2]
        while j != -1:
            if cv2.contourArea(cs[j]) > 400: aneis.append(cs[j])
            j = hier[0][j][0]
        out.append([[[round(float(x) * K, 1), round(float(y) * K, 1)] for x, y in cv2.approxPolyDP(a, eps, True).reshape(-1, 2)] for a in aneis])
    return out
d = json.load(open('plano.json'))
d['ruas'] = vetoriza('mask_ruas.png', 2.5)
d['caminhos'] = vetoriza('mask_caminhos.png', 2.5)
json.dump(d, open('plano.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(d['ruas']), 'ruas,', len(d['caminhos']), 'caminhos,', len(json.dumps(d)) // 1024, 'KB')
