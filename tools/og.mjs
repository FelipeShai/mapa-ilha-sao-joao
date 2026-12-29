// Gera public/og/<prédio>.png (1200x630): recorte do mapa com o prédio destacado.
// É a imagem que aparece no preview do link no WhatsApp. Roda com: npm run og
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const plano = JSON.parse(readFileSync(join(raiz, 'src/app/data/plano.json'), 'utf8'));
const fontes = ['500', '700', '800'].map((w) => join(raiz, `tools/fonts/Inter-${w}.ttf`));
const saida = join(raiz, 'public/og');
mkdirSync(saida, { recursive: true });

const W = 1200, H = 630;
const P = (pts, z = true) => 'M' + pts.map(([x, y]) => `${x},${y}`).join('L') + (z ? 'Z' : '');
const PP = (aneis) => aneis.map((a) => P(a)).join('');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const ALT = { BLOCO: 4.5, SOBRADO: 2.5 };

function volume(p, h) {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; }
  const b = a < 0 ? [...p].reverse() : p;
  const up = ([x, y]) => [x, y - h];
  const paredes = [];
  for (let i = 0; i < b.length; i++) {
    const A = b[i], B = b[(i + 1) % b.length];
    const ex = B[0] - A[0], ey = B[1] - A[1], L = Math.hypot(ex, ey) || 1;
    if (-ex / L <= 0.02) continue;
    paredes.push({ d: P([A, B, up(B), up(A)]), escuro: ey / L > 0.35 });
  }
  return { telhado: P(b.map(up)), paredes, sombra: P(b.map(([x, y]) => [x + h * 0.55, y + h * 0.3])) };
}

const SETOR = { COPA_I: 'Copa I', COPA_II: 'Copa II', SOBRADO: null };
const CORES = {
  BLOCO: { t: '#dde6f3', c: '#bccadd', e: '#a9b9cf', s: '#9fb2cc' },
  SOBRADO: { t: '#f7e4d1', c: '#e8c9aa', e: '#ddb995', s: '#d4ab86' },
  SEL: { t: '#ffd166', c: '#ebb93f', e: '#d9a52e', s: '#b58a1c' },
};

function svg(alvo) {
  let vx, vy, vw, vh;
  if (alvo) {
    const xs = alvo.partes.flat().map((p) => p[0]), ys = alvo.partes.flat().map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    vw = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 4.2 + 120;
    vh = vw * (H / W);
    // prédio um pouco à direita: o cartão fica à esquerda
    vx = cx - vw * 0.62; vy = cy - vh / 2;
  } else {
    const [ix, iy, iw, ih] = plano.inicial;
    vw = iw * 1.15; vh = vw * (H / W); vx = ix + iw / 2 - vw * 0.58; vy = iy + ih / 2 - vh / 2;
  }
  const k = W / vw, px = (n) => n / k;
  const o = [];
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${vx} ${vy} ${vw} ${vh}">`);
  o.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#cfe2c0"/>`);
  for (const u of plano.urbano) o.push(`<path d="${PP(u)}" fill="#f1ede6" fill-rule="evenodd"/>`);
  for (const c of [...plano.casario, ...plano.quintais]) o.push(`<path d="${P(c)}" fill="#ece6dc"/>`);
  for (const v of plano.vaos) o.push(`<path d="${P(v.p)}" fill="${v.tipo === 'verde' ? '#d5e7c5' : '#e9e4da'}"/>`);
  for (const p of plano.patios) o.push(`<path d="${P(p)}" fill="#e5e2dc"/>`);
  for (const v of plano.vielas) o.push(`<path d="${P(v.pontos, false)}" fill="none" stroke="#d5cbb9" stroke-width="${v.largura + px(2)}" stroke-linecap="square"/>`);
  for (const v of plano.vielas) o.push(`<path d="${P(v.pontos, false)}" fill="none" stroke="#faf7f1" stroke-width="${v.largura}" stroke-linecap="square"/>`);
  for (const p of plano.pracas) o.push(`<path d="${P(p)}" fill="#c5e1b0"/>`);
  const corQ = { quadra: '#9fc9b6', campo_terra: '#dca98a', campo_areia: '#ead3ad' };
  for (const q of plano.quadras) o.push(`<path d="${P(q.p)}" fill="${corQ[q.tipo]}"/>`);
  const carro = plano.vias.filter((v) => !['footway', 'path', 'steps'].includes(v.tipo));
  const cor = (v) => (v.piso === 'unpaved' ? ['#d6c39b', '#efe3c6'] : ['primary', 'secondary'].includes(v.tipo) ? ['#e3c36e', '#fde9a8'] : ['#d2cbbd', '#ffffff']);
  for (const v of carro) o.push(`<path d="${P(v.pontos, false)}" fill="none" stroke="${cor(v)[0]}" stroke-width="${v.largura + px(3)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const v of carro) o.push(`<path d="${P(v.pontos, false)}" fill="none" stroke="${cor(v)[1]}" stroke-width="${v.largura}" stroke-linecap="round" stroke-linejoin="round"/>`);
  // entorno: casas, galpões, ampliações dos sobrados e prédios avulsos
  const ENT = [
    [plano.casas.filter((c) => !c.grande).map((c) => c.p), 1.6, { t: '#e4ddd1', c: '#d6ccbc', e: '#cbc0ae', s: '#c9bfae' }],
    [plano.casas.filter((c) => c.grande).map((c) => c.p), 2.2, { t: '#e2e4e6', c: '#cfd3d8', e: '#c2c7cd', s: '#c3c7cc' }],
    [plano.anexos, 1.8, { t: '#f1dcc8', c: '#e5c7aa', e: '#dbb998', s: '#d9b899' }],
    [plano.outros, 2, { t: '#ebe7df', c: '#d9d3c8', e: '#d0c9bc', s: '#cfc8bb' }],
  ];
  for (const [ps, h] of ENT) for (const p of ps) o.push(`<path d="${volume(p, h).sombra}" fill="rgba(70,55,35,.14)"/>`);
  for (const [ps, h, c] of ENT) for (const p of ps) {
    const v = volume(p, h);
    for (const w of v.paredes) o.push(`<path d="${w.d}" fill="${w.escuro ? c.e : c.c}" stroke="${c.s}" stroke-width="${px(0.8)}"/>`);
    o.push(`<path d="${v.telhado}" fill="${c.t}" stroke="${c.s}" stroke-width="${px(0.8)}"/>`);
  }
  const vols = [...plano.edificacoes].sort((a, b) => a.centro[1] - b.centro[1])
    .map((e) => ({ e, vs: e.partes.map((p) => volume(p, ALT[e.tipo])) }));
  for (const { vs } of vols) for (const v of vs) o.push(`<path d="${v.sombra}" fill="rgba(70,55,35,.16)"/>`);
  for (const { e, vs } of vols) {
    const c = e === alvo ? CORES.SEL : CORES[e.tipo];
    for (const v of vs) {
      for (const w of v.paredes) o.push(`<path d="${w.d}" fill="${w.escuro ? c.e : c.c}" stroke="${c.s}" stroke-width="${px(1)}"/>`);
      o.push(`<path d="${v.telhado}" fill="${c.t}" stroke="${c.s}" stroke-width="${px(e === alvo ? 2.5 : 1)}"/>`);
    }
  }
  if (!alvo) { o.push('</svg>'); return { mapa: o.join(''), overlay: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="48" y="${H - 208}" width="640" height="160" rx="24" fill="#fff" fill-opacity=".96"/><text x="84" y="${H - 125}" font-family="Inter" font-weight="800" font-size="54" fill="#1f2a37">Ilha de São João</text><text x="84" y="${H - 80}" font-family="Inter" font-weight="500" font-size="28" fill="#4b5563">Mapa dos blocos, sobrados e ruas</text></svg>` }; }
  // pino sobre o prédio
  const [tx, ty] = [alvo.centro[0], alvo.centro[1] - ALT[alvo.tipo]];
  o.push(`<g transform="translate(${tx} ${ty}) scale(${px(1)})"><path d="M0,-6 C-14,-6 -22,-18 -22,-30 a22,22 0 1 1 44,0 C22,-18 14,-6 0,-6 Z" transform="translate(0 -4)" fill="#1f2a37"/><circle cx="0" cy="-34" r="8" fill="#ffd166"/></g>`);
  o.push('</svg>');
  // cartão por cima (em px de verdade)
  const setor = SETOR[alvo.setor];
  const nome = `${alvo.tipo === 'BLOCO' ? 'Bloco' : 'Sobrado'} ${alvo.codigo.slice(3)}${setor ? ' · ' + setor : ''}`;
  const cep = alvo.entradas.find((e) => e.cep)?.cep;
  const linha2 = `${nome}${cep ? ' · CEP ' + cep : ''}`;
  const largura = Math.max(560, linha2.length * 15.6 + 84);
  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect x="48" y="${H - 248}" width="${largura}" height="200" rx="24" fill="#fff" fill-opacity=".96"/>
    <text x="84" y="${H - 160}" font-family="Inter" font-weight="800" font-size="72" fill="#1f2a37">${esc(alvo.codigo)}</text>
    <text x="84" y="${H - 118}" font-family="Inter" font-weight="500" font-size="30" fill="#4b5563">${esc(linha2)}</text>
    <text x="84" y="${H - 78}" font-family="Inter" font-weight="700" font-size="24" fill="#0f4c5c">Ilha de São João · Simões Filho - BA</text>
  </svg>`;
  return { mapa: o.join(''), overlay };
}

function grava(nome, { mapa, overlay }) {
  const tudo = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}">
    <image width="${W}" height="${H}" href="data:image/svg+xml;base64,${Buffer.from(mapa).toString('base64')}"/>
    ${overlay.replace(/^<svg[^>]*>|<\/svg>$/g, '')}
  </svg>`;
  writeFileSync(join(saida, nome), new Resvg(tudo, opts).render().asPng());
}

const opts = { font: { fontFiles: fontes, loadSystemFonts: false, defaultFontFamily: 'Inter' }, fitTo: { mode: 'width', value: W } };
for (const e of plano.edificacoes) grava(`${e.codigo.toLowerCase()}.png`, svg(e));
grava('ilha.png', svg(null));
// História: capa sem o cartão (fundo da abertura da página) e prévia de link com título próprio
const geral = svg(null);
grava('historia-capa.png', { mapa: geral.mapa, overlay: '<svg></svg>' });
grava('historia.png', {
  mapa: geral.mapa,
  overlay: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="48" y="${H - 228}" width="720" height="180" rx="24" fill="#fff" fill-opacity=".96"/><text x="84" y="${H - 164}" font-family="Inter" font-weight="700" font-size="26" fill="#0f4c5c">HISTÓRIA</text><text x="84" y="${H - 108}" font-family="Inter" font-weight="800" font-size="50" fill="#1f2a37">Ilha de São João</text><text x="84" y="${H - 70}" font-family="Inter" font-weight="500" font-size="26" fill="#4b5563">Do mangue ao trilho, 1981 a hoje</text></svg>`,
});
console.log(`${plano.edificacoes.length} imagens em public/og/`);
