import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Abas } from '../abas/abas';
import { SITE_URL } from '../config';
import { aplicarSeo } from '../mapa/seo';
import { ABERTURA, CAPITULOS, FONTES, MARCOS_TEMPO, pedacos } from './conteudo';

const TITULO = 'História da Ilha de São João | Simões Filho';
const DESCRICAO =
  'Do mangue ao trilho: como o conjunto erguido para os trabalhadores do Centro Industrial de Aratu, ' +
  'em Simões Filho (BA), virou bairro. Linha do tempo de 1860 a hoje, com todas as fontes.';

// Texto já quebrado em pedaços no carregamento do módulo: o template só percorre.
const abertura = ABERTURA.map(pedacos);
const capitulos = CAPITULOS.map((c) => ({ ...c, partes: c.paragrafos.map(pedacos) }));
const palavras = [...ABERTURA, ...CAPITULOS.flatMap((c) => c.paragrafos)].join(' ').split(/\s+/).length;

@Component({
  selector: 'app-historia-page',
  imports: [RouterLink, NgTemplateOutlet, Abas],
  templateUrl: './historia-page.html',
  styleUrl: './historia-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoriaPage {
  protected readonly abertura = abertura;
  protected readonly capitulos = capitulos;
  protected readonly fontes = FONTES;
  protected readonly marcos = MARCOS_TEMPO;
  protected readonly minutos = Math.max(1, Math.round(palavras / 200));
  protected readonly titulos = new Map(FONTES.map((f) => [f.n, `${f.titulo} (${f.onde})`]));
  /** Capítulo na tela, pra acender a linha do tempo. */
  protected readonly ativo = signal(CAPITULOS[0].id);
  /** Nota destacada depois de um clique numa referência. */
  protected readonly destaque = signal<number | null>(null);

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));

  constructor() {
    const doc = inject(DOCUMENT);
    aplicarSeo(doc, inject(Title), inject(Meta), {
      titulo: TITULO,
      descricao: DESCRICAO,
      url: `${SITE_URL}/historia/`,
      imagem: `${SITE_URL}/og/historia.png`,
      imagemAlt: 'Mapa ilustrado da Ilha de São João com o título História',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'História da Ilha de São João',
        description: DESCRICAO,
        inLanguage: 'pt-BR',
        image: `${SITE_URL}/og/historia.png`,
        url: `${SITE_URL}/historia/`,
        about: {
          '@type': 'Place',
          name: 'Ilha de São João',
          address: { '@type': 'PostalAddress', addressLocality: 'Simões Filho', addressRegion: 'BA', addressCountry: 'BR' },
        },
        citation: FONTES.map((f) => ({ '@type': 'CreativeWork', name: f.titulo, url: f.url })),
      },
    });

    if (!this.navegador) return;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const el: HTMLElement = this.host.nativeElement;
      el.ownerDocument.defaultView?.scrollTo(0, 0);
      const io = new IntersectionObserver(
        (es) => {
          for (const e of es) if (e.isIntersecting) this.ativo.set((e.target as HTMLElement).id);
        },
        // faixa no terço de cima da tela: o capítulo "ativo" é o que está sendo lido
        { rootMargin: '-25% 0px -65% 0px' },
      );
      el.querySelectorAll('section.capitulo').forEach((s) => io.observe(s));
      destroy.onDestroy(() => io.disconnect());
    });
  }

  protected numero(p: string | number): p is number {
    return typeof p === 'number';
  }

  /** Rola até o elemento sem mexer na URL (o <base href> faria "#x" voltar pra raiz). */
  protected ir(ev: Event, id: string, nota?: number): void {
    ev.preventDefault();
    const alvo = this.host.nativeElement.querySelector(`#${id}`) as HTMLElement | null;
    if (!alvo) return;
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    alvo.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: nota ? 'center' : 'start' });
    if (nota) {
      this.destaque.set(nota);
      setTimeout(() => this.destaque.set(null), 2200);
      (alvo.querySelector('a') as HTMLElement | null)?.focus({ preventScroll: true });
    }
  }
}
