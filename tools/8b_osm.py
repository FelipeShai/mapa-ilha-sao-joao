"""Ruas do OSM (recorte do conjunto) em lat/lng. Unidades do dump: 1e-5 grau relativo a (-12.8, -38.4)."""
import json

def carregar(path='osm_ruas.json'):
    ws = json.load(open(path))
    out = []
    for w in ws:
        g = [(-12.8 + a / 1e5, -38.4 + b / 1e5) for a, b in w['g']]
        out.append(dict(tipo=w['h'], nome=w['n'], piso=w['s'], mao=w['o'], g=g))
    return out
