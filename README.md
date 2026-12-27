# Mapa da Ilha de São João

Mapa 2D da Ilha de São João, desenhado a partir da planta (CAD) do conjunto e cruzado com satélite e OpenStreetMap. Norte pra cima. Angular 22 com prerender, SVG puro, sem backend.

## Rodar local

```bash
npm install
npx ng serve
```

Abre http://localhost:4200. Link direto pra um prédio: http://localhost:4200/bl-6, http://localhost:4200/sb-21.

## O que tem

- Prédios em 2,5D (telhado + paredes + sombra), paleta neutra com o tipo em destaque
- Ruas brancas com contorno (principais em amarelo), casario como textura fora do conjunto
- Rótulos em HTML com colisão e nível de detalhe por zoom; fonte Inter oficial em `public/fonts` (com `cv08`: "I" maiúsculo com serifa)
- "Você está aqui" (GPS), duplo clique/toque pra aproximar, inércia no arrasto
- Imagem de preview por prédio pro WhatsApp (`public/og/*.png`, gerada por `npm run og`)

- Arrastar, zoom com a roda do mouse, pinça no celular e botões + / − / ver tudo
- Clique num prédio: destaca, mostra as entradas (A/B, C/D) e os CEPs conhecidos
- Busca por código ("bl 6", "SB21", "BL-6")
- Enviar no WhatsApp e copiar link
- Build gera um HTML por prédio (65 páginas) com título e descrição próprios pro preview do WhatsApp

## Dados: `src/app/data/plano.json`

Coordenadas em unidades do mapa (1 unidade ≈ 0,74 m, norte pra cima). `georef` converte pra lat/lng (usado no "Como chegar"). Cada edificação tem `codigo`, `tipo`, `setor`, `entradas` (com `cep`) e `partes` (polígonos).
**Só 3 CEPs vieram preenchidos na planta** (BL-4 A/B, BL-6 C/D, BL-8 C/D). Os outros dá pra completar direto no JSON.

### De onde veio

`tools/` tem os scripts (Python + OpenCV) que geraram o JSON a partir dos 4 PDFs:

1. Rasteriza a planta geral e acha os prédios e a rua principal por morfologia
2. Lê os rótulos da planta geral (pdftotext -bbox) e as setas vermelhas
3. Nos PDFs por setor, liga cada código (SB-21, BL-6 A/B...) à ponta da seta dele
4. Alinha cada setor à planta geral (busca de escala/rotação + correlação), score 0,93 a 0,97
5. Corta as faixas de prédio entre os códigos e gera o `plano.json`
6. Ruas da planta: meio-fio de linha dupla vira rua; vão estreito entre linhas simples vira viela
7. Georreferência: a planta é encaixada numa imagem de satélite (Esri World Imagery) por busca de escala/rotação sobre uma máscara de telhados
8. Ruas reais: traçado do OpenStreetMap (`tools/osm_ruas.json`, nomes, tipo, mão única, piso) com largura por tipo de via
9. Área construída x mata: segmentação de verde no satélite
11. Vãos entre prédios: retângulos entre prédios paralelos (geometria da planta), classificados como piso ou gramado pelo satélite (`14_vaos.py`); calçada de ~1,5 m em volta de cada prédio
12. Vielas dos sobrados: corredor longitudinal no eixo de cada vão entre fileiras (estendido até a rua) e passagem transversal no corte entre dois sobrados da mesma fileira (`15_vielas.py`); ajuste fino da posição de cada grupo de sobrados contra os telhados do satélite (`16_ajuste_sobrados.py`)
14. Sobreposição: rua que termina em prédio para na fachada; vielas recortadas na base dos prédios (`18_corrige_sobreposicao.py`)
13. Blocos do Copa I em duas alas: corredor central medido no satélite (`17_alas_blocos.py`); Copa II é prédio único (sem corredor aberto)
10. Ruas refinadas: mosaico de satélite 2x (~0,37 m/px), asfalto detectado só perto do traçado do OSM/planta (`12_asfalto.py`); o eixo de cada rua do OSM é deslocado pro centro do asfalto real e a largura é medida no asfalto (`11_refina_vias.py`); junções soldadas; asfalto que sobra vira pátio/estacionamento

Dados do OpenStreetMap © colaboradores do OpenStreetMap (ODbL). Se publicar, coloque essa atribuição no site.

Foram feitos pra rodar uma vez: os caminhos estão fixos e um importa o outro. Serve como referência se precisar regerar.

## Preview do link (og:image)

`npm run og` gera `public/og/<prédio>.png` e `public/og/ilha.png` (roda sozinho antes do `npm run build`).
Defina o domínio em `src/app/config.ts` (`SITE_URL`): o WhatsApp só mostra a imagem com endereço absoluto.

## Build e deploy

```bash
npx ng build
```

Sai em `dist/frontend/browser`. Sobe essa pasta no Cloudflare Pages, GitHub Pages ou Netlify.
