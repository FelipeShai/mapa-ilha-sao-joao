import { RenderMode, ServerRoute } from '@angular/ssr';
import { plano, slug } from './data/dados';

// Gera um HTML estático por prédio no build, cada um com título e descrição
// próprios (preview do link no WhatsApp) e o mapa já desenhado.
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'historia', renderMode: RenderMode.Prerender },
  {
    path: ':codigo',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => plano.edificacoes.map((e) => ({ codigo: slug(e.codigo) })),
  },
  { path: '**', renderMode: RenderMode.Client },
];
