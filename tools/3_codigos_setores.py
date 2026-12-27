import cv2, numpy as np, re, json
S = 300/72

def palavras(html):
    w = re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]+)<', open(html).read())
    return [dict(x0=float(a)*S, y0=float(b)*S, x1=float(c)*S, y1=float(d)*S, t=t) for a,b,c,d,t in w]

def linhas(ws):
    ws = sorted(ws, key=lambda w: (round(w['y0']/8), w['x0']))
    out = []
    for w in ws:
        if out and abs(out[-1]['y0']-w['y0']) < 8 and 0 <= w['x0']-out[-1]['x1'] < 30:
            o = out[-1]; o['t'] += ' ' + w['t']; o['x1'] = w['x1']; o['y1'] = max(o['y1'], w['y1'])
        else:
            out.append(dict(w))
    return out

def rotulos(html):
    ls = linhas(palavras(html))
    res = []
    for l in ls:
        m = re.match(r'^(BL|SB)\s*-\s*(\d+)\s*([A-D]/[A-D])?$', l['t'].replace(' ', ' ').strip())
        if not m: continue
        cod = f'{m[1]}-{int(m[2])}'
        if m[3] and m[1] == 'SB': cod = f'BL-{int(m[2])}'   # "SB-17C/D" é erro de digitação na planta
        cep = None
        for c in ls:
            if c['t'].startswith('CEP') and 0 < c['y0']-l['y0'] < 60 and abs(c['x0']-l['x0']) < 40:
                n = re.search(r'(\d{5}-\d{3})', c['t']); cep = n[1] if n else None
                l = dict(l, x1=max(l['x1'], c['x1']), y1=c['y1'])
        res.append(dict(codigo=cod, entrada=m[3], cep=cep, box=(l['x0'], l['y0'], l['x1'], l['y1'])))
    return res

def vermelhos(png):
    im = cv2.imread(png).astype(int)
    m = (((im[...,2]-im[...,1]) > 60) & ((im[...,2]-im[...,0]) > 40)).astype(np.uint8)*255
    m = cv2.dilate(m, np.ones((3,3),np.uint8))
    n, lab = cv2.connectedComponents(m)
    comps = []
    for i in range(1, n):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 20: continue
        pts = np.stack([xs, ys], 1).astype(np.float32)
        hull = cv2.convexHull(pts).reshape(-1, 2)
        dm = ((hull[:,None]-hull[None])**2).sum(-1)
        a, b = np.unravel_index(dm.argmax(), dm.shape)
        comps.append(dict(e=[hull[a].tolist(), hull[b].tolist()], c=pts.mean(0).tolist(), n=len(xs)))
    return comps

def dist_box(p, b):
    dx = max(b[0]-p[0], 0, p[0]-b[2]); dy = max(b[1]-p[1], 0, p[1]-b[3]); return (dx*dx+dy*dy)**.5

def resolver(html, png):
    rs, cs = rotulos(html), vermelhos(png)
    from scipy.optimize import linear_sum_assignment
    # cada seta serve um rótulo só (setas que passam perto de outro rótulo confundiam)
    D = np.array([[min(dist_box(e, r['box']) for e in c['e']) for c in cs] for r in rs])
    ri, ci = linear_sum_assignment(D)
    for i, j in zip(ri, ci):
        r, c = rs[i], cs[j]
        ei = int(np.argmin([dist_box(e, r['box']) for e in c['e']]))
        r['ponta'] = c['e'][1-ei]; r['d_rotulo'] = round(float(D[i, j]), 1)
    return rs

out = {}
for n in ['SOBRADO', 'COPA_I', 'COPA_II']:
    rs = resolver(f'bbox_{n}.html', f's_{n}-1.png')
    out[n] = rs
    longe = [r['codigo']+(r['entrada'] or '') for r in rs if r['d_rotulo'] > 40]
    print(n, len(rs), 'rótulos; longe da seta:', longe)
json.dump(out, open('codigos_setor.json', 'w'), indent=1)
