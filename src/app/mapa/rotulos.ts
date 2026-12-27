import { Edificacao, Ponto, plano } from '../data/dados';
import { centroTelhado } from './volume';

/** Projeção mapa -> tela (px), equivalente ao preserveAspectRatio="xMidYMid meet". */
export interface Projecao {
  k: number; // px de tela por unidade do mapa
  ox: number;
  oy: number;
  w: number; // tamanho da tela
  h: number;
}

export function projecao(vb: [number, number, number, number], w: number, h: number): Projecao {
  const [x, y, vw, vh] = vb;
  const k = Math.min(w / vw, h / vh);
  return { k, ox: (w - vw * k) / 2 - x * k, oy: (h - vh * k) / 2 - y * k, w, h };
}

export const naTela = (p: Projecao, [x, y]: Ponto): Ponto => [x * p.k + p.ox, y * p.k + p.oy];

export type TipoRotulo = 'bloco' | 'sobrado' | 'setor' | 'marco' | 'entrada';

export interface Rotulo {
  id: string;
  texto: string;
  tipo: TipoRotulo;
  sub?: string; // marco: praca | igreja | comercio
  x: number; // centro, em px de tela
  y: number;
  sel?: boolean;
}

interface Candidato {
  id: string;
  texto: string;
  tipo: TipoRotulo;
  sub?: string;
  ponto: Ponto;
  /** comprimento e espessura do prédio em unidades do mapa (rótulo só aparece se couber). */
  comp?: number;
  esp?: number;
  prioridade: number;
}

// ---------- candidatos (fixos, calculados uma vez) ----------

function tamanho(e: Edificacao): [number, number] {
  // comprimento e espessura do prédio inteiro (todas as alas), no eixo da primeira parte
  const p = e.partes[0];
  let u: Ponto = [p[1][0] - p[0][0], p[1][1] - p[0][1]];
  const w: Ponto = [p[2][0] - p[1][0], p[2][1] - p[1][1]];
  if (Math.hypot(...u) < Math.hypot(...w)) u = w;
  const L = Math.hypot(...u);
  const ux = u[0] / L;
  const uy = u[1] / L;
  const pts = e.partes.flat();
  const al = pts.map(([x, y]) => x * ux + y * uy);
  const tr = pts.map(([x, y]) => -x * uy + y * ux);
  return [Math.max(...al) - Math.min(...al), Math.max(...tr) - Math.min(...tr)];
}

const PREDIOS: Candidato[] = plano.edificacoes.map((e) => {
  const [comp, esp] = tamanho(e);
  return {
    id: e.codigo,
    texto: e.codigo,
    tipo: e.tipo === 'BLOCO' ? 'bloco' : 'sobrado',
    ponto: centroTelhado(e),
    comp,
    esp,
    prioridade: e.tipo === 'BLOCO' ? 3 : 2,
  };
});

const MARCOS: Candidato[] = [
  ...plano.marcos.map((m) => ({ nome: m.nome, tipo: m.tipo as string, ponto: m.ponto })),
  // quadras e campos: nome no centro
  ...plano.quadras.map((q) => ({
    nome: q.nome,
    tipo: 'esporte',
    ponto: [q.p.reduce((s, c) => s + c[0], 0) / q.p.length, q.p.reduce((s, c) => s + c[1], 0) / q.p.length] as Ponto,
  })),
].map((m) => ({ id: 'm:' + m.nome, texto: m.nome, tipo: 'marco' as const, sub: m.tipo, ponto: m.ponto, prioridade: 4 }));

// Lados dos blocos (A/B à esquerda, C/D à direita): uma etiqueta perto de cada ponta,
// sobre o telhado, no eixo comprido do bloco. Qual ponta é A/B vem das entradas da planta.
function lados(e: Edificacao): Candidato[] {
  const ab = e.entradas.find((en) => en.nome === 'A/B');
  const cd = e.entradas.find((en) => en.nome === 'C/D');
  if (!ab || !cd) return [];
  const p = e.partes[0];
  let u: Ponto = [p[1][0] - p[0][0], p[1][1] - p[0][1]];
  const w: Ponto = [p[2][0] - p[1][0], p[2][1] - p[1][1]];
  if (Math.hypot(...u) < Math.hypot(...w)) u = w;
  const L = Math.hypot(...u);
  const [ux, uy] = [u[0] / L, u[1] / L];
  const pts = e.partes.flat();
  const al = pts.map(([x, y]) => x * ux + y * uy);
  const tr = pts.map(([x, y]) => -x * uy + y * ux);
  const [a0, a1] = [Math.min(...al), Math.max(...al)];
  const t = (Math.min(...tr) + Math.max(...tr)) / 2;
  const noEixo = (a: number): Ponto => [a * ux - t * uy, a * uy + t * ux];
  // desloca pro telhado, igual ao rótulo do código
  const base = noEixo((a0 + a1) / 2);
  const tel = centroTelhado(e);
  const sobe = (q: Ponto): Ponto => [q[0] + tel[0] - base[0], q[1] + tel[1] - base[1]];
  const recuo = (a1 - a0) * 0.12;
  const pontas = [sobe(noEixo(a0 + recuo)), sobe(noEixo(a1 - recuo))];
  const d = (q: Ponto, r: Ponto) => Math.hypot(q[0] - r[0], q[1] - r[1]);
  const abPrimeiro = d(pontas[0], ab.ponto) + d(pontas[1], cd.ponto) <= d(pontas[1], ab.ponto) + d(pontas[0], cd.ponto);
  const [pAB, pCD] = abPrimeiro ? pontas : [pontas[1], pontas[0]];
  return [
    { id: `e:${e.codigo}:A/B`, texto: 'A/B', tipo: 'entrada', sub: 'lado', ponto: pAB, prioridade: 1 },
    { id: `e:${e.codigo}:C/D`, texto: 'C/D', tipo: 'entrada', sub: 'lado', ponto: pCD, prioridade: 1 },
  ];
}
const LADOS: Candidato[] = plano.edificacoes.filter((e) => e.tipo === 'BLOCO').flatMap(lados);

/** Zoom a partir do qual os pontos de comércio aparecem. */
export const K_COMERCIO = 1.6;

/** Zoom a partir do qual os lados A/B e C/D de todos os blocos aparecem. */
export const K_LADOS = 1;

const SETORES: Candidato[] = (['COPA_I', 'COPA_II', 'SOBRADO'] as const).map((s) => {
  const es = plano.edificacoes.filter((e) => e.setor === s);
  const cx = es.reduce((t, e) => t + e.centro[0], 0) / es.length;
  const cy = es.reduce((t, e) => t + e.centro[1], 0) / es.length;
  return {
    id: 's:' + s,
    texto: { COPA_I: 'Copa I', COPA_II: 'Copa II', SOBRADO: 'Sobrados' }[s],
    tipo: 'setor' as const,
    ponto: [cx, cy] as Ponto,
    prioridade: 5,
  };
});

// ---------- métricas aproximadas do texto (Inter 12px / 600) ----------

const LARG_CHAR = { bloco: 7.4, sobrado: 7.4, marco: 6.9, setor: 9.2, entrada: 6.4 };
const ALT = { bloco: 22, sobrado: 22, marco: 22, setor: 22, entrada: 18 };
const PAD = { bloco: 32, sobrado: 32, marco: 34, setor: 8, entrada: 12 };

function caixa(c: { texto: string; tipo: TipoRotulo }, x: number, y: number) {
  const w = c.texto.length * LARG_CHAR[c.tipo] + PAD[c.tipo];
  const h = ALT[c.tipo];
  // marco: o rótulo fica ao lado do pino
  const dx = c.tipo === 'marco' ? w / 2 - 11 : 0;
  return { x0: x - w / 2 + dx, y0: y - h / 2, x1: x + w / 2 + dx, y1: y + h / 2 };
}

/** Nível em que os setores dão lugar aos códigos. */
export const K_SETORES = 0.85;

/**
 * Decide quais rótulos aparecem: nível de detalhe pelo zoom, só o que cabe
 * dentro do próprio prédio, e sem sobreposição (ganha a maior prioridade).
 */
export function rotulosVisiveis(p: Projecao, selecionado: Edificacao | undefined): Rotulo[] {
  const cand: Candidato[] = [];
  if (selecionado) {
    cand.push({ ...PREDIOS.find((c) => c.id === selecionado.codigo)!, prioridade: 10 });
    for (const en of selecionado.entradas) {
      if (en.nome)
        cand.push({ id: `e:${selecionado.codigo}:${en.nome}`, texto: en.nome, tipo: 'entrada', sub: 'pino', ponto: en.ponto, prioridade: 9 });
    }
  }
  // comércio só com zoom: na visão geral ficam os marcos de referência
  cand.push(...MARCOS.filter((m) => m.sub !== 'comercio' || p.k >= K_COMERCIO));
  if (p.k < K_SETORES) cand.push(...SETORES);
  for (const c of PREDIOS) {
    if (c.id === selecionado?.codigo) continue;
    const largura = c.texto.length * LARG_CHAR[c.tipo] + PAD[c.tipo];
    // o chip tem que caber no comprimento do prédio e o prédio não pode ser um risco
    if (c.comp! * p.k >= largura * 0.92 && c.esp! * p.k >= 16) cand.push(c);
  }
  if (p.k >= K_LADOS) cand.push(...LADOS.filter((c) => !c.id.startsWith(`e:${selecionado?.codigo}:`)));
  cand.sort((a, b) => b.prioridade - a.prioridade);

  const ocupado: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const out: Rotulo[] = [];
  const M = 40; // margem fora da tela
  for (const c of cand) {
    const [x, y] = naTela(p, c.ponto);
    if (x < -M || y < -M || x > p.w + M || y > p.h + M) continue;
    const b = caixa(c, x, y);
    const folga = 3;
    if (ocupado.some((o) => b.x0 < o.x1 + folga && b.x1 > o.x0 - folga && b.y0 < o.y1 + folga && b.y1 > o.y0 - folga)) {
      continue;
    }
    ocupado.push(b);
    out.push({ id: c.id, texto: c.texto, tipo: c.tipo, sub: c.sub, x, y, sel: c.prioridade === 10 });
  }
  // lado sozinho confunde: cada bloco mostra A/B e C/D juntos, ou nenhum
  const lado = (r: Rotulo) => r.id.lastIndexOf(':') > 1 && r.tipo === 'entrada' && r.sub === 'lado';
  const bloco = (r: Rotulo) => r.id.slice(0, r.id.lastIndexOf(':'));
  const n = new Map<string, number>();
  for (const r of out) if (lado(r)) n.set(bloco(r), (n.get(bloco(r)) ?? 0) + 1);
  return out.filter((r) => !lado(r) || n.get(bloco(r)) === 2);
}

// ---------- nomes de rua ----------

export interface NomeRua {
  id: string;
  nome: string;
  d: string;
  comp: number; // comprimento do traçado em unidades do mapa
  meio: Ponto; // onde o nome fica centralizado
}

/**
 * Some quando o traçado é curto demais pro nome, ou quando o meio do traçado
 * (onde o nome é centralizado) está tão perto da borda que o texto sairia cortado.
 */
export function ruaCabe(r: NomeRua, p: Projecao): boolean {
  const largura = r.nome.length * 6.6;
  if (r.comp * p.k <= largura + 40) return false;
  const [x, y] = naTela(p, r.meio);
  const m = largura / 2 + 8;
  return x > m && x < p.w - m && y > 14 && y < p.h - 14;
}
