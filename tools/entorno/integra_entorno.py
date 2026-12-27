import json, numpy as np
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from shapely.validation import make_valid
P = json.load(open('/home/claude/ilha-mapa/src/app/data/plano.json'))
E = json.load(open('entorno.json'))
M2 = 0.742 ** 2
# casas do satélite: tira formas compridas (ônibus, caminhões no pátio)
sat = []
for c in E['casas_sat']:
    g = Polygon(c); mr = list(g.minimum_rotated_rectangle.exterior.coords)
    a, b = sorted(np.hypot(mr[k+1][0]-mr[k][0], mr[k+1][1]-mr[k][1]) for k in range(2))
    if b / a <= 3: sat.append(g)
print('satélite após filtro', len(sat), 'de', len(E['casas_sat']))
# ruas: largura da pista (sem calçada) pra aparar o que invade
ruas = unary_union([LineString(v['pontos']).buffer(max(2.5, v.get('largura', 6) / 2 * 0.85)) for v in P['vias'] if v['tipo'] not in ('footway', 'path', 'steps')])
def apara(g):
    g = make_valid(g)
    if g.geom_type != 'Polygon':
        gs = [x for x in getattr(g, 'geoms', []) if x.geom_type == 'Polygon']
        if not gs: return None
        g = max(gs, key=lambda x: x.area)
    h = g.difference(ruas)
    if h.geom_type != 'Polygon':
        hs = [x for x in getattr(h, 'geoms', []) if x.geom_type == 'Polygon']
        h = max(hs, key=lambda x: x.area) if hs else None
    return h if h is not None and h.area > 0.7 * g.area else (g if g.intersection(ruas).area < 0.1 * g.area else None)
casas, invadiam, removidas = [], 0, 0
for c in [Polygon(c['p']) for c in E['casas']] + sat:
    a = apara(c)
    if a is None: removidas += 1; continue
    if a.area < c.area * 0.999: invadiam += 1
    pts = [[round(x, 1), round(y, 1)] for x, y in a.simplify(0.25).exterior.coords[:-1]]
    casas.append({'p': pts, 'grande': 1 if a.area * M2 > 180 else 0})
anexos = []
for a in E['anexos']:
    g = apara(Polygon(a))
    if g is not None: anexos.append([[round(x, 1), round(y, 1)] for x, y in g.simplify(0.25).exterior.coords[:-1]])
outros = [o for o in E['outros_osm'] if Polygon(o).area * M2 >= 20]
print('casas', len(casas), '(grandes', sum(c['grande'] for c in casas), ') | aparadas na rua', invadiam, '| removidas (no meio da rua)', removidas, '| anexos', len(anexos), '| outros', len(outros))
P['casas'] = casas; P['anexos'] = anexos; P['outros'] = outros
# igreja: marco no centro do contorno real
ig = next(m for m in P['marcos'] if m['tipo'] == 'igreja')
from shapely.geometry import Point
alvo = max((o for o in outros if Polygon(o).distance(Point(ig['ponto'])) < 30), key=lambda o: Polygon(o).area)
c = Polygon(alvo).centroid; ig['ponto'] = [round(c.x, 1), round(c.y, 1)]
print('igreja ->', ig['ponto'], round(Polygon(alvo).area * M2), 'm²')
json.dump(P, open('plano9.json', 'w'), ensure_ascii=False, separators=(',', ':'))
