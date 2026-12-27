import json
from shapely.geometry import Polygon, LineString, MultiLineString
from shapely.ops import unary_union
d = json.load(open('/home/claude/ilha-mapa/src/app/data/plano.json'))
r1 = lambda c: [[round(x, 1), round(y, 1)] for x, y in c]
predios = unary_union([Polygon(p) for e in d['edificacoes'] for p in e['partes']] + [Polygon(p) for p in d['outros']])
cortadas = 0
# 1) via que termina dentro de prédio: corta na fachada (só pontas; rua que atravessa fica)
for v in d['vias']:
    if v['tipo'] in ('footway', 'path', 'steps'): continue
    L = LineString(v['pontos'])
    resto = L.difference(predios.buffer(v['largura'] / 2 + 0.5))
    if resto.is_empty or resto.equals(L): continue
    pedacos = list(resto.geoms) if isinstance(resto, MultiLineString) else [resto]
    maior = max(pedacos, key=lambda g: g.length)
    if all(p.length < 15 for p in pedacos if p is not maior):   # só sobra ponta curta além do prédio: a rua termina nele
        v['pontos'] = r1(maior.coords); cortadas += 1
print('vias aparadas na fachada:', cortadas)
# 2) vielas: recorta na base dos prédios
novas = []
for v in d['vielas']:
    g = LineString(v['pontos']).difference(predios.buffer(v['largura'] / 2))
    for p in (list(g.geoms) if isinstance(g, MultiLineString) else [g]):
        if not p.is_empty and p.length > 2: novas.append(dict(v, pontos=r1(p.coords)))
print('vielas:', len(d['vielas']), '->', len(novas), 'trechos')
d['vielas'] = novas
json.dump(d, open('/home/claude/ilha-mapa/src/app/data/plano.json', 'w'), ensure_ascii=False, separators=(',', ':'))
