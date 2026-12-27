import planoJson from './plano.json';

/**
 * Coordenadas em unidades do mapa, com o norte pra cima (1 unidade ≈ 0,74 m).
 * Gerado cruzando a planta do CAD, o satélite e o OpenStreetMap (ver tools/).
 */
export type Ponto = [number, number];
export type Poligono = Ponto[];

export interface Entrada {
  nome: string | null; // "A/B", "C/D" (blocos) ou null (sobrados)
  cep: string | null;
  ponto: Ponto;
}

export interface Edificacao {
  codigo: string; // BL-6, SB-21
  tipo: 'BLOCO' | 'SOBRADO';
  setor: 'COPA_I' | 'COPA_II' | 'SOBRADO';
  centro: Ponto;
  entradas: Entrada[];
  partes: Poligono[];
}

export interface Marco {
  nome: string;
  tipo: 'praca' | 'igreja' | 'comercio' | 'esporte' | 'escola' | 'farmacia';
  ponto: Ponto;
}

export interface Via {
  tipo: 'primary' | 'secondary' | 'residential' | 'unclassified' | 'service' | 'footway' | 'path' | 'steps';
  nome: string | null;
  mao: boolean; // mão única
  piso: string | null; // asphalt, unpaved...
  largura: number; // em unidades do mapa
  pontos: Ponto[];
}

export interface Plano {
  viewBox: [number, number, number, number];
  inicial: [number, number, number, number];
  metrosPorUnidade: number;
  /** [lat, lng] = georef · [x, y, 1] */
  georef: [[number, number, number], [number, number, number]];
  urbano: Poligono[][];
  /** Vãos entre prédios paralelos (vielas, pátios internos, gramados). */
  vaos: { p: Poligono; tipo: 'piso' | 'verde' }[];
  /** Vielas de pedestre entre os sobrados: longitudinais e passagens transversais. */
  vielas: { tipo: 'long' | 'trans'; largura: number; pontos: Ponto[] }[];
  /** Asfalto fora das ruas (estacionamentos), medido no satélite. */
  patios: Poligono[];
  /** Área de casas fora do conjunto (chão do entorno). */
  casario: Poligono[];
  /** Casas e galpões do entorno: Overture Maps (Google, Microsoft, OSM) + telhados medidos no satélite. */
  casas: { p: Poligono; grande: 0 | 1 }[];
  /** Ampliações dos sobrados (puxadinhos, coberturas) além da planta original. */
  anexos: Poligono[];
  /** Chão em volta das casas que ficam no meio da mata. */
  quintais: Poligono[];
  vias: Via[];
  pracas: Poligono[];
  /** Quadras e campos (contorno medido no satélite). */
  quadras: { nome: string; tipo: 'quadra' | 'campo_terra' | 'campo_areia'; p: Poligono }[];
  outros: Poligono[];
  edificacoes: Edificacao[];
  marcos: Marco[];
}

export const plano = planoJson as unknown as Plano;

/** "BL-6" -> "bl-6", usado na URL. */
export const slug = (codigo: string) => codigo.toLowerCase();

export const buscarPorSlug = (s: string | undefined) =>
  s ? plano.edificacoes.find((e) => slug(e.codigo) === s.toLowerCase()) : undefined;

export const path = (p: Ponto[], fechar = true) =>
  'M' + p.map(([x, y]) => `${x},${y}`).join('L') + (fechar ? 'Z' : '');
export const pathComBuracos = (aneis: Poligono[]) => aneis.map((a) => path(a)).join('');

export function latLng([x, y]: Ponto): [number, number] {
  const [a, b] = plano.georef;
  return [a[0] * x + a[1] * y + a[2], b[0] * x + b[1] * y + b[2]];
}

/** Inversa da georreferência: (lat, lng) -> ponto do mapa. */
export function paraMapa(lat: number, lng: number): Ponto {
  const [[a, b, c], [d, e, f]] = plano.georef;
  const det = a * e - b * d;
  const la = lat - c;
  const ln = lng - f;
  return [(e * la - b * ln) / det, (a * ln - d * la) / det];
}

const NOME_SETOR = { COPA_I: 'Copa I', COPA_II: 'Copa II', SOBRADO: null } as const;

export function descrever(e: Edificacao): string {
  const nome = `${e.tipo === 'BLOCO' ? 'Bloco' : 'Sobrado'} ${e.codigo.slice(3)}`;
  const setor = NOME_SETOR[e.setor];
  return setor ? `${nome} · ${setor}` : nome;
}

/** Retângulo que envolve as partes do prédio. */
export function limites(e: Edificacao): [number, number, number, number] {
  const pts = e.partes.flat();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function distSegmento(p: Ponto, a: Ponto, b: Ponto): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Rua com nome mais próxima do ponto (até ~60 m). */
export function ruaProxima(p: Ponto): string | null {
  let melhor: [number, string | null] = [60 / plano.metrosPorUnidade, null];
  for (const v of plano.vias) {
    if (!v.nome) continue;
    for (let i = 1; i < v.pontos.length; i++) {
      const d = distSegmento(p, v.pontos[i - 1], v.pontos[i]);
      if (d < melhor[0]) melhor = [d, v.nome];
    }
  }
  return melhor[1];
}

/** Um rótulo por nome de rua, no trecho mais comprido, escrito da esquerda pra direita. */
export const NOMES_DE_RUA = (() => {
  const porNome = new Map<string, Ponto[]>();
  const comp = (p: Ponto[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  for (const v of plano.vias) {
    if (!v.nome || ['footway', 'path', 'steps'].includes(v.tipo)) continue;
    const atual = porNome.get(v.nome);
    if (!atual || comp(v.pontos) > comp(atual)) porNome.set(v.nome, v.pontos);
  }
  /** Ponto no meio do traçado (onde o nome é centralizado). */
  const meio = (p: Ponto[]): Ponto => {
    let falta = comp(p) / 2;
    for (let i = 1; i < p.length; i++) {
      const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (L >= falta) {
        const t = falta / (L || 1);
        return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t];
      }
      falta -= L;
    }
    return p[p.length - 1];
  };
  return [...porNome.entries()].map(([nome, pts], i) => ({
    id: `rua-${i}`,
    nome,
    d: path(pts[0][0] <= pts[pts.length - 1][0] ? pts : [...pts].reverse(), false),
    comp: comp(pts),
    meio: meio(pts),
  }));
})();
