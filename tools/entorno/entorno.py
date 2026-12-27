import json, cv2, numpy as np
from shapely.geometry import Polygon, MultiPolygon, box
from shapely.ops import unary_union
from shapely.validation import make_valid
P = json.load(open('/home/claude/ilha-mapa/src/app/data/plano.json'))
ob = json.load(open('overture.json'))
M2 = 0.742 ** 2  # m² por unidade²

def poly(rings):
    g = make_valid(Polygon(rings[0], rings[1:]))
    if isinstance(g, (MultiPolygon,)) or g.geom_type == 'GeometryCollection':
        gs = [x for x in getattr(g, 'geoms', [g]) if x.geom_type == 'Polygon']
        g = max(gs, key=lambda x: x.area) if gs else Polygon()
    return g

blocos = unary_union([Polygon(pt) for e in P['edificacoes'] if e['tipo'] == 'BLOCO' for pt in e['partes']])
sobrados = [(e['codigo'], unary_union([Polygon(pt) for pt in e['partes']])) for e in P['edificacoes'] if e['tipo'] == 'SOBRADO']
sob_u = unary_union([g for _, g in sobrados])
outros = [Polygon(o) for o in P['outros']]
quadras = unary_union([Polygon(q['p']).buffer(0) for q in P['quadras']])
quadro = box(0, 0, 1024, 768)

itens = [{'src': o['src'], 'g': poly(o['rings'])} for o in ob]
itens = [i for i in itens if i['g'].is_valid and i['g'].area > 0]
# 1) duplicatas: prioridade O > G > M; descarta quem se sobrepõe >35% a um de prioridade maior
pri = {'O': 0, 'G': 1, 'M': 2}
itens.sort(key=lambda i: (pri[i['src']], -i['g'].area))
aceitos = []
for i in itens:
    g = i['g']
    if any(g.intersection(a['g']).area > 0.35 * min(g.area, a['g'].area) for a in aceitos if a['g'].bounds[0] < g.bounds[2] and a['g'].bounds[2] > g.bounds[0] and a['g'].bounds[1] < g.bounds[3] and a['g'].bounds[3] > g.bounds[1]):
        continue
    aceitos.append(i)
print('após duplicatas', len(aceitos), 'de', len(itens))

casas, anexos, osm_outros, descartados = [], [], [], 0
for i in aceitos:
    g = i['g'].intersection(quadro)
    if g.is_empty: continue
    if g.intersection(blocos).area > 0.4 * g.area: descartados += 1; continue
    if g.intersection(quadras).area > 0.5 * g.area: descartados += 1; continue
    inter_s = g.intersection(sob_u).area
    if inter_s > 0.15 * g.area:
        resto = g.difference(sob_u.buffer(0.3))
        for parte in getattr(resto, 'geoms', [resto]):
            if parte.geom_type == 'Polygon' and parte.area * M2 >= 6 and parte.minimum_rotated_rectangle.exterior.length > 0:
                mr = parte.minimum_rotated_rectangle; xs = list(mr.exterior.coords)
                lados = sorted([np.hypot(xs[k+1][0]-xs[k][0], xs[k+1][1]-xs[k][1]) for k in range(2)])
                if lados[0] * 0.742 >= 1.8: anexos.append(parte)
        continue
    if any(g.intersection(o).area > 0.3 * min(g.area, o.area) for o in outros):
        osm_outros.append((i['src'], g)); continue
    if g.area * M2 < 8: descartados += 1; continue
    casas.append({'src': i['src'], 'g': g})
print('casas', len(casas), 'anexos de sobrado', len(anexos), 'coincidem com outros', len(osm_outros), 'descartados', descartados)
json.dump({'casas': [{'src': c['src'], 'p': [list(map(lambda v: round(v, 1), xy)) for xy in c['g'].exterior.coords[:-1]]} for c in casas],
           'anexos': [[list(map(lambda v: round(v, 1), xy)) for xy in a.exterior.coords[:-1]] for a in anexos],
           'outros_osm': [[list(map(lambda v: round(v, 1), xy)) for xy in g.exterior.coords[:-1]] for s, g in osm_outros]},
          open('entorno.json', 'w'))
