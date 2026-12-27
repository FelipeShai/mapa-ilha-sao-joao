import { Edificacao, Poligono, Ponto, path } from '../data/dados';

/**
 * Volume 2,5D em projeção oblíqua: o telhado sobe (y - h) e as paredes que
 * "olham" pra quem vê (normal apontando pra baixo na tela) aparecem.
 * Alturas reduzidas (não reais) pra o telhado não esconder a rua e a viela ao norte; em unidades do mapa (~0,74 m).
 */
export const ALTURA = { BLOCO: 4.5, SOBRADO: 2.5, OUTRO: 2, CASA: 1.6, GALPAO: 2.2, ANEXO: 1.8 } as const;

/** Luz vindo do noroeste: sombra cai pro sudeste. */
const SOMBRA = { dx: 0.55, dy: 0.3 };

export interface Volume {
  telhado: string;
  paredes: { d: string; tom: 'claro' | 'escuro' }[];
  sombra: string;
}

function areaAssinada(p: Poligono): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

const sobe = ([x, y]: Ponto, h: number): Ponto => [x, y - h];

export function volume(p: Poligono, h: number): Volume {
  // garante sentido horário na tela (y pra baixo) pra normal "pra fora" ser consistente
  const base = areaAssinada(p) < 0 ? [...p].reverse() : p;
  const paredes: Volume['paredes'] = [];
  for (let i = 0; i < base.length; i++) {
    const a = base[i];
    const b = base[(i + 1) % base.length];
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const L = Math.hypot(ex, ey) || 1;
    // sentido horário na tela (y pra baixo): normal pra fora = (ey, -ex)
    const nx = ey / L;
    const ny = -ex / L;
    if (ny <= 0.02) continue; // parede de trás: escondida pelo telhado
    paredes.push({
      d: path([a, b, sobe(b, h), sobe(a, h)]),
      tom: nx > 0.35 ? 'escuro' : 'claro',
    });
  }
  const sombra = path(base.map(([x, y]) => [x + h * SOMBRA.dx, y + h * SOMBRA.dy] as Ponto));
  return { telhado: path(base.map((q) => sobe(q, h))), paredes, sombra };
}

export const alturaDe = (e: Edificacao) => ALTURA[e.tipo];

/** Muitos volumes num caminho só por camada (centenas de casas viram 4 <path>). */
export function juntar(vs: Volume[]): { sombra: string; claro: string; escuro: string; telhado: string } {
  const pega = (tom: 'claro' | 'escuro') => vs.flatMap((v) => v.paredes.filter((w) => w.tom === tom).map((w) => w.d)).join('');
  return { sombra: vs.map((v) => v.sombra).join(''), claro: pega('claro'), escuro: pega('escuro'), telhado: vs.map((v) => v.telhado).join('') };
}

/** Ponto do rótulo: centro do telhado, não do chão. */
export const centroTelhado = (e: Edificacao): Ponto => [e.centro[0], e.centro[1] - alturaDe(e)];

/** Calçada em volta do prédio: o retângulo da base expandido m unidades pra todo lado. */
export function calcada(p: Poligono, m: number): string {
  const c: Ponto = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  return path(
    p.map(([x, y]) => {
      const dx = x - c[0];
      const dy = y - c[1];
      const L = Math.hypot(dx, dy) || 1;
      // canto do retângulo: empurra na diagonal o bastante pra afastar m de cada lado
      return [x + (dx / L) * m * Math.SQRT2, y + (dy / L) * m * Math.SQRT2] as Ponto;
    }),
  );
}
