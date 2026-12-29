import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { Abas } from '../abas/abas';
import {
  Edificacao,
  NOMES_DE_RUA,
  buscarPorSlug,
  descrever,
  paraMapa,
  limites,
  path,
  pathComBuracos,
  plano,
  ruaProxima,
  slug,
} from '../data/dados';
import { projecao, ruaCabe, rotulosVisiveis } from './rotulos';
import { ALTURA, alturaDe, calcada, juntar, volume } from './volume';
import { aplicarSeo, pagina } from './seo';

type Vb = [number, number, number, number];

const VB_INICIAL = plano.inicial;

// A rota muda entre / e /:codigo e o Angular recria a página. Isto guarda a vista
// entre uma e outra, só no navegador (no prerender cada página começa do zero).
let ultimaVista: Vb | null = null;
/** Seleção feita tocando no mapa: a próxima página mantém o enquadramento. */
let manterVista = false;
const LIMITE = plano.viewBox;
const LARGURA_MIN = 50; // zoom máximo, em unidades da planta

/** Modelo de exibição pré-calculado, de trás pra frente (pintor) por causa do volume. */
const PREDIOS = [...plano.edificacoes]
  .sort((a, b) => a.centro[1] - b.centro[1])
  .map((e) => ({
    e,
    slug: slug(e.codigo),
    volumes: e.partes.map((p) => volume(p, alturaDe(e))),
  }));
const OUTROS = plano.outros.map((p) => volume(p, ALTURA.OUTRO));
/** Entorno: casas, galpões e ampliações dos sobrados, de trás pra frente. */
const porY = <T extends { p: [number, number][] }>(xs: T[]) =>
  [...xs].sort((a, b) => a.p.reduce((s, q) => s + q[1], 0) / a.p.length - b.p.reduce((s, q) => s + q[1], 0) / b.p.length);
const ENTORNO = {
  casas: juntar(porY(plano.casas.filter((c) => !c.grande)).map((c) => volume(c.p, ALTURA.CASA))),
  galpoes: juntar(porY(plano.casas.filter((c) => c.grande)).map((c) => volume(c.p, ALTURA.GALPAO))),
  anexos: juntar(porY(plano.anexos.map((p) => ({ p }))).map((a) => volume(a.p, ALTURA.ANEXO))),
};

@Component({
  selector: 'app-mapa-page',
  imports: [Abas],
  templateUrl: './mapa-page.html',
  styleUrl: './mapa-page.scss',
})
export class MapaPage {
  /** Parâmetro de rota (/bl-6). */
  readonly codigo = input<string>();

  protected readonly plano = plano;
  protected readonly predios = PREDIOS;
  protected readonly urbano = plano.urbano.map(pathComBuracos);
  protected readonly vaos = plano.vaos.map((v) => ({ d: path(v.p), tipo: v.tipo }));
  protected readonly vielas = plano.vielas.map((v) => ({ d: path(v.pontos, false), largura: v.largura }));
  /** Calçada de ~1,5 m em volta de cada prédio do conjunto. */
  protected readonly calcadas = [...plano.edificacoes.flatMap((e) => e.partes), ...plano.outros].map((p) => calcada(p, 2));
  protected readonly patios = plano.patios.map((p) => path(p));
  protected readonly pracas = plano.pracas.map((p) => path(p));
  /** Quadra/campo: piso + linha de contorno interna + linha do meio. */
  protected readonly quadras = plano.quadras.map((q) => {
    const p = q.p;
    const c: [number, number] = [p.reduce((s, v) => s + v[0], 0) / 4, p.reduce((s, v) => s + v[1], 0) / 4];
    const dentro = p.map(([x, y]) => [c[0] + (x - c[0]) * 0.86, c[1] + (y - c[1]) * 0.86] as [number, number]);
    // linha do meio: liga os pontos médios dos lados maiores
    const L01 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
    const L12 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]);
    const [a, b, cc, dd] = L01 > L12 ? [dentro[0], dentro[1], dentro[2], dentro[3]] : [dentro[1], dentro[2], dentro[3], dentro[0]];
    const m1 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m2 = [(cc[0] + dd[0]) / 2, (cc[1] + dd[1]) / 2];
    return { tipo: q.tipo, piso: path(p), linhas: path(dentro) + `M${m1[0]},${m1[1]}L${m2[0]},${m2[1]}` };
  });
  protected readonly outros = OUTROS;
  protected readonly entorno = ENTORNO;
  protected readonly camadasEntorno = [
    { classe: 'casa', v: ENTORNO.casas },
    { classe: 'galpao', v: ENTORNO.galpoes },
    { classe: 'anexo', v: ENTORNO.anexos },
  ];
  protected readonly casario = [...plano.casario, ...plano.quintais].map((p) => path(p));
  /** Vias de carro (com contorno) e de pedestre (tracejadas). */
  protected readonly vias = plano.vias
    .filter((v) => !['footway', 'path', 'steps'].includes(v.tipo))
    .map((v) => ({
      d: path(v.pontos, false),
      largura: v.largura,
      classe: v.piso === 'unpaved' ? 'terra' : v.tipo === 'primary' || v.tipo === 'secondary' ? 'principal' : v.tipo === 'service' ? 'servico' : 'local',
      faixa: ['primary', 'secondary', 'residential'].includes(v.tipo) && !v.mao && v.piso !== 'unpaved' && v.largura > 11,
    }))
    // principais por cima nas junções
    .sort((a, b) => (a.classe === 'principal' ? 1 : 0) - (b.classe === 'principal' ? 1 : 0));
  protected readonly pedestres = plano.vias
    .filter((v) => ['footway', 'path', 'steps'].includes(v.tipo))
    .map((v) => ({ d: path(v.pontos, false), largura: v.largura }));
  protected readonly nomesDeRua = NOMES_DE_RUA;
  protected readonly codigos = PREDIOS.map((p) => p.e.codigo).sort((a, b) =>
    a.localeCompare(b, 'pt-BR', { numeric: true }),
  );

  protected readonly vb = signal<Vb>([...(ultimaVista ?? VB_INICIAL)]);
  protected readonly vbAttr = computed(() => this.vb().join(' '));
  /** Tamanho da área do mapa em px. No SSR assume ~1200x800. */
  private readonly tela = signal({ w: 1200, h: 800 });
  /** Mapa -> tela. Tudo que é texto é posicionado por aqui, em px de verdade. */
  protected readonly proj = computed(() => projecao(this.vb(), this.tela().w, this.tela().h));
  /** px de tela -> unidades do mapa (pra coisas que ficam dentro do SVG). */
  /**
   * Durante o gesto, espessuras e fontes compensadas ficam congeladas e só
   * são recalculadas quando o mapa para (evita re-render de centenas de paths por frame).
   */
  protected readonly px = signal(1 / projecao(VB_INICIAL, 1200, 800).k);
  private tPx: ReturnType<typeof setTimeout> | undefined;
  private navegador = false;
  protected readonly rotulos = computed(() => rotulosVisiveis(this.proj(), this.selecionada()));
  protected readonly ruasVisiveis = computed(() => {
    const p = this.proj();
    return this.nomesDeRua.filter((r) => ruaCabe(r, p));
  });

  /** Posição do GPS no mapa (raio = precisão, em unidades do mapa). */
  protected readonly gps = signal<{ x: number; y: number; r: number } | null>(null);
  protected readonly aviso = signal<string | null>(null);
  private vigia: number | null = null;
  private centrouNoGps = false;

  protected readonly busca = signal('');
  protected readonly erroBusca = signal(false);

  protected readonly selecionada = computed(() => buscarPorSlug(this.codigo()));
  protected readonly descricao = computed(() => {
    const e = this.selecionada();
    return e ? descrever(e) : '';
  });
  protected readonly rua = computed(() => {
    const e = this.selecionada();
    return e ? ruaProxima(e.centro) : null;
  });

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private readonly router = inject(Router);
  private readonly ponteiros = new Map<number, { x: number; y: number }>();
  private arrastou = false;
  private animacao = 0;

  constructor() {
    const title = inject(Title);
    const meta = inject(Meta);

    // Roda também no prerender: cada /bl-x sai com título, descrição e prévia próprios.
    const doc = inject(DOCUMENT);
    effect(() => aplicarSeo(doc, title, meta, pagina(this.selecionada(), this.rua())));

    effect(() => {
      const v = 1 / this.proj().k;
      untracked(() => {
        clearTimeout(this.tPx);
        if (!this.navegador) this.px.set(v);
        else this.tPx = setTimeout(() => this.px.set(v), 120);
      });
    });

    effect(() => {
      const v = this.vb();
      if (this.navegador) ultimaVista = v;
    });

    // Prédio na URL: centraliza com zoom. No SSR já sai enquadrado.
    effect(() => {
      const e = this.selecionada();
      untracked(() => {
        // link direto ou busca: leva até o prédio. Toque no mapa: fica onde estava.
        if (manterVista) manterVista = false;
        else if (e) this.irPara(this.enquadrar(e));
      });
    });

    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      this.navegador = true;
      const el = this.svg().nativeElement;
      const ro = new ResizeObserver(() => this.tela.set({ w: el.clientWidth || 1200, h: el.clientHeight || 800 }));
      ro.observe(el);
      destroy.onDestroy(() => ro.disconnect());
      destroy.onDestroy(() => cancelAnimationFrame(this.animacao));
      destroy.onDestroy(() => this.vigia !== null && navigator.geolocation.clearWatch(this.vigia));
    });
  }

  // ---------- interação ----------

  private vel = { x: 0, y: 0, t: 0 };
  private ultimoToque = { t: 0, x: 0, y: 0 };

  protected onPointerDown(ev: PointerEvent): void {
    (ev.currentTarget as Element).setPointerCapture(ev.pointerId);
    this.ponteiros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    this.arrastou = false;
    this.vel = { x: 0, y: 0, t: performance.now() };
    cancelAnimationFrame(this.animacao);
  }

  protected onPointerMove(ev: PointerEvent): void {
    const antes = this.ponteiros.get(ev.pointerId);
    if (!antes) return;
    const agora = { x: ev.clientX, y: ev.clientY };

    if (this.ponteiros.size === 1) {
      const dx = agora.x - antes.x;
      const dy = agora.y - antes.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) this.arrastou = true;
      const k = this.unidadesPorPixel();
      const [x, y, w, h] = this.vb();
      this.vb.set(this.limitar([x - dx * k, y - dy * k, w, h]));
      // velocidade (px/ms) suavizada, pra inércia ao soltar
      const t = performance.now();
      const dt = Math.max(t - this.vel.t, 1);
      this.vel = { x: this.vel.x * 0.6 + (dx / dt) * 0.4, y: this.vel.y * 0.6 + (dy / dt) * 0.4, t };
    } else if (this.ponteiros.size === 2) {
      // pinça: zoom pela razão das distâncias, em torno do ponto médio
      const [a, b] = [...this.ponteiros.entries()];
      const outro = a[0] === ev.pointerId ? b[1] : a[1];
      const d0 = Math.hypot(antes.x - outro.x, antes.y - outro.y);
      const d1 = Math.hypot(agora.x - outro.x, agora.y - outro.y);
      if (d0 > 0) this.zoomEm((agora.x + outro.x) / 2, (agora.y + outro.y) / 2, d0 / d1);
      this.arrastou = true;
    }
    this.ponteiros.set(ev.pointerId, agora);
  }

  protected onPointerUp(ev: PointerEvent): void {
    const eraToque = this.ponteiros.size === 1;
    this.ponteiros.delete(ev.pointerId);
    if (ev.type !== 'pointerup' || !eraToque) return;

    if (this.arrastou) {
      // inércia: só se o dedo ainda estava em movimento ao soltar
      if (performance.now() - this.vel.t < 60) this.deslizar(this.vel.x, this.vel.y);
      return;
    }
    // duplo toque/clique: aproxima no ponto
    const agora = performance.now();
    const t = this.ultimoToque;
    if (agora - t.t < 300 && Math.hypot(ev.clientX - t.x, ev.clientY - t.y) < 25) {
      this.ultimoToque = { t: 0, x: 0, y: 0 };
      this.irPara(this.alvoZoom(ev.clientX, ev.clientY, 0.5));
      return;
    }
    this.ultimoToque = { t: agora, x: ev.clientX, y: ev.clientY };
    // Com pointer capture o click cai no <svg>, então a seleção é decidida aqui.
    const alvo = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('a.predio');
    const s = alvo?.getAttribute('href');
    if (s) {
      // tocar no prédio que já está selecionado não muda a rota, então nem marca
      manterVista = s !== this.codigo();
      void this.router.navigate(['/', s]);
    }
  }

  private deslizar(vx: number, vy: number): void {
    cancelAnimationFrame(this.animacao);
    let t0 = performance.now();
    const passo = (t: number) => {
      const dt = t - t0;
      t0 = t;
      const k = this.unidadesPorPixel();
      const [x, y, w, h] = this.vb();
      this.vb.set(this.limitar([x - vx * dt * k, y - vy * dt * k, w, h]));
      const atrito = Math.exp(-dt / 320);
      vx *= atrito;
      vy *= atrito;
      if (Math.hypot(vx, vy) > 0.02) this.animacao = requestAnimationFrame(passo);
    };
    this.animacao = requestAnimationFrame(passo);
  }

  protected onWheel(ev: WheelEvent): void {
    ev.preventDefault();
    this.zoomEm(ev.clientX, ev.clientY, Math.exp(ev.deltaY * 0.0015));
  }

  /**
   * O href existe pra funcionar sem JS e pra buscadores; com JS quem navega é
   * o pointerup. Aqui só sobra o teclado (Enter no link, detail === 0).
   */
  protected clicar(ev: MouseEvent, s: string): void {
    ev.preventDefault();
    if (ev.detail === 0) {
      // tocar no prédio que já está selecionado não muda a rota, então nem marca
      manterVista = s !== this.codigo();
      void this.router.navigate(['/', s]);
    }
  }

  protected zoomBotao(fator: number): void {
    const r = this.svg().nativeElement.getBoundingClientRect();
    this.irPara(this.alvoZoom(r.left + r.width / 2, r.top + r.height / 2, fator));
  }

  /** "Você está aqui": liga o GPS e centraliza na primeira leitura. */
  protected localizar(): void {
    if (!('geolocation' in navigator)) return this.avisar('Seu navegador não informa a localização.');
    const g = this.gps();
    if (g) return this.irPara(this.enquadrarPonto([g.x, g.y]));
    this.centrouNoGps = false;
    this.avisar('Procurando sua localização…');
    this.vigia = navigator.geolocation.watchPosition(
      (pos) => {
        const [x, y] = paraMapa(pos.coords.latitude, pos.coords.longitude);
        const r = pos.coords.accuracy / plano.metrosPorUnidade;
        const [X, Y, W, H] = LIMITE;
        const dentro = x > X && y > Y && x < X + W && y < Y + H;
        if (!dentro) {
          this.gps.set(null);
          this.avisar('Você está fora da área do mapa.');
          return;
        }
        this.gps.set({ x, y, r });
        if (!this.centrouNoGps) {
          this.centrouNoGps = true;
          this.aviso.set(null);
          this.irPara(this.enquadrarPonto([x, y]));
        }
      },
      (err) =>
        this.avisar(err.code === err.PERMISSION_DENIED ? 'Permita o acesso à localização pra usar isso.' : 'Não consegui pegar sua localização.'),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  }

  private avisar(msg: string): void {
    this.aviso.set(msg);
    setTimeout(() => this.aviso() === msg && this.aviso.set(null), 3500);
  }

  private enquadrarPonto([x, y]: [number, number]): Vb {
    const w = 300;
    const h = w * (VB_INICIAL[3] / VB_INICIAL[2]);
    return [x - w / 2, y - h / 2, w, h];
  }

  protected verTudo(): void {
    this.irPara([...VB_INICIAL]);
  }

  protected buscar(event: Event): void {
    event.preventDefault();
    const termo = this.busca().toUpperCase().replace(/\s+/g, '').replace(/^(BL|SB)-?(\d+).*$/, '$1-$2');
    const e = plano.edificacoes.find((x) => x.codigo === termo);
    this.erroBusca.set(!e);
    if (e) void this.router.navigate(['/', slug(e.codigo)]);
  }

  protected fechar(): void {
    void this.router.navigate(['/']);
  }







  // ---------- geometria da viewBox ----------

  private unidadesPorPixel(): number {
    const el = this.svg().nativeElement;
    const [, , w, h] = this.vb();
    // preserveAspectRatio="meet": vale a maior das duas razões
    return Math.max(w / el.clientWidth, h / el.clientHeight);
  }

  private paraPlanta(cx: number, cy: number): [number, number] {
    const el = this.svg().nativeElement;
    const ctm = el.getScreenCTM();
    if (!ctm) return [this.vb()[0], this.vb()[1]];
    const p = new DOMPoint(cx, cy).matrixTransform(ctm.inverse());
    return [p.x, p.y];
  }

  private alvoZoom(cx: number, cy: number, fator: number): Vb {
    const [px, py] = this.paraPlanta(cx, cy);
    const [x, y, w, h] = this.vb();
    const f = Math.min(Math.max(fator, LARGURA_MIN / w), LIMITE[2] / w);
    return this.limitar([px - (px - x) * f, py - (py - y) * f, w * f, h * f]);
  }

  private zoomEm(cx: number, cy: number, fator: number): void {
    this.vb.set(this.alvoZoom(cx, cy, fator));
  }

  /** Não deixa o mapa sumir da tela. */
  private limitar([x, y, w, h]: Vb): Vb {
    const [X, Y, W, H] = LIMITE;
    const cx = Math.min(Math.max(x + w / 2, X), X + W);
    const cy = Math.min(Math.max(y + h / 2, Y), Y + H);
    return [cx - w / 2, cy - h / 2, w, h];
  }

  private enquadrar(e: Edificacao): Vb {
    const [x0, y0, x1, y1] = limites(e);
    const w = Math.max((x1 - x0) * 3, (y1 - y0) * 3, 260);
    const h = w * (VB_INICIAL[3] / VB_INICIAL[2]);
    const cx = (x0 + x1) / 2;
    // desloca pra cima: o cartão cobre a parte de baixo da tela
    const cy = (y0 + y1) / 2 + h * 0.12;
    return [cx - w / 2, cy - h / 2, w, h];
  }

  private irPara(alvo: Vb): void {
    if (typeof requestAnimationFrame === 'undefined') {
      this.vb.set(alvo);
      return;
    }
    cancelAnimationFrame(this.animacao);
    const inicio = this.vb();
    const t0 = performance.now();
    const passo = (t: number) => {
      const k = Math.min((t - t0) / 350, 1);
      const s = 1 - Math.pow(1 - k, 3);
      this.vb.set(inicio.map((v, i) => v + (alvo[i] - v) * s) as Vb);
      if (k < 1) this.animacao = requestAnimationFrame(passo);
    };
    this.animacao = requestAnimationFrame(passo);
  }


}
