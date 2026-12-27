# Entorno: casas, galpões e ampliações dos sobrados

1. `overture_raw.txt`: contornos de prédios da Overture Maps (release 2026-12-16.0, tema buildings),
   recortados na área do mapa e já convertidos pra unidades do mapa (×2, inteiros).
   `G` = Google Open Buildings, `M` = Microsoft, `O` = OpenStreetMap.
   `r` = retângulo `cx,cy,largura,altura,ângulo`; `p` = polígono (anéis separados por `|`).
2. `entorno.py`: separa o que já é bloco/sobrado, tira o que cai em quadra, transforma em
   ampliação a parte de casa que passa da planta do sobrado e acha os prédios avulsos do OSM.
3. `lacunas.py`: procura no satélite (`hi.png`, fev/2026) telhados que a Overture não tem.
4. `integra_entorno.py`: apara o que invade a pista e grava `casas`, `anexos`, `outros` no plano.

Créditos: © OpenStreetMap contributors (ODbL), Overture Maps Foundation, Google Open Buildings, Microsoft Building Footprints.
