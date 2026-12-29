import { Meta, Title } from '@angular/platform-browser';
import { Edificacao, descrever, latLng, plano, slug } from '../data/dados';
import { SITE_URL } from '../config';

const SITE = 'Mapa da Ilha de São João';
const LOCAL = 'Ilha de São João, Simões Filho - BA';

/** Centro do conjunto, pro geo do JSON-LD. */
const CENTRO = (() => {
  const es = plano.edificacoes;
  const x = es.reduce((s, e) => s + e.centro[0], 0) / es.length;
  const y = es.reduce((s, e) => s + e.centro[1], 0) / es.length;
  return latLng([x, y]);
})();

const geo = ([lat, lng]: [number, number]) => ({
  '@type': 'GeoCoordinates',
  latitude: +lat.toFixed(6),
  longitude: +lng.toFixed(6),
});

const ENDERECO = {
  '@type': 'PostalAddress',
  addressLocality: 'Simões Filho',
  addressRegion: 'BA',
  addressCountry: 'BR',
};

export interface Pagina {
  titulo: string;
  descricao: string;
  url: string;
  imagem: string;
  imagemAlt: string;
  jsonLd: object;
}

export function pagina(e: Edificacao | undefined, rua: string | null): Pagina {
  if (!e) {
    const url = `${SITE_URL}/`;
    return {
      titulo: SITE,
      descricao:
        'Mapa interativo da Ilha de São João, em Simões Filho (BA): blocos do Copa I e Copa II, ' +
        'sobrados, ruas, escolas, farmácias, quadras e pontos de referência. Busque pelo código do prédio.',
      url,
      imagem: `${SITE_URL}/og/ilha.png`,
      imagemAlt: 'Mapa ilustrado da Ilha de São João com blocos, sobrados e ruas',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebSite', name: SITE, url, inLanguage: 'pt-BR' },
          {
            '@type': 'Place',
            name: 'Ilha de São João',
            description: 'Conjunto habitacional em Simões Filho, Bahia.',
            address: ENDERECO,
            geo: geo(CENTRO),
            hasMap: url,
          },
        ],
      },
    };
  }

  // com barra no fim: é a URL que o GitHub Pages serve de fato (sem ela, 301)
  const url = `${SITE_URL}/${slug(e.codigo)}/`;
  const quem = descrever(e).replace(' · ', ' do ');
  const onde = rua ? `, na ${rua}` : '';
  return {
    titulo: `${e.codigo} | Ilha de São João`,
    descricao: `${e.codigo}: ${quem}${onde}. Veja onde fica no mapa da ${LOCAL}.`,
    url,
    imagem: `${SITE_URL}/og/${slug(e.codigo)}.png`,
    imagemAlt: `Localização do ${e.codigo} destacada no mapa da Ilha de São João`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Place',
      name: `${e.codigo}, Ilha de São João`,
      description: `${quem}${onde}.`,
      address: { ...ENDERECO, ...(rua ? { streetAddress: rua } : {}) },
      geo: geo(latLng(e.centro)),
      hasMap: url,
      containedInPlace: { '@type': 'Place', name: 'Ilha de São João', address: ENDERECO },
    },
  };
}

/** Aplica título, descrição, Open Graph, Twitter, canonical e JSON-LD. Roda também no prerender. */
export function aplicarSeo(doc: Document, title: Title, meta: Meta, p: Pagina): void {
  title.setTitle(p.titulo);
  const tags: Record<string, string> = {
    description: p.descricao,
    'twitter:card': 'summary_large_image',
    'twitter:title': p.titulo,
    'twitter:description': p.descricao,
    'twitter:image': p.imagem,
    'twitter:image:alt': p.imagemAlt,
  };
  for (const [name, content] of Object.entries(tags)) meta.updateTag({ name, content });

  const og: Record<string, string> = {
    'og:type': 'website',
    'og:site_name': SITE,
    'og:locale': 'pt_BR',
    'og:title': p.titulo,
    'og:description': p.descricao,
    'og:url': p.url,
    'og:image': p.imagem,
    'og:image:secure_url': p.imagem,
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': p.imagemAlt,
  };
  for (const [property, content] of Object.entries(og)) meta.updateTag({ property, content });

  let canonical = doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = doc.createElement('link');
    canonical.rel = 'canonical';
    doc.head.appendChild(canonical);
  }
  canonical.href = p.url;

  let ld = doc.head.querySelector<HTMLScriptElement>('script#jsonld');
  if (!ld) {
    ld = doc.createElement('script');
    ld.id = 'jsonld';
    ld.type = 'application/ld+json';
    doc.head.appendChild(ld);
  }
  ld.textContent = JSON.stringify(p.jsonLd);
}
