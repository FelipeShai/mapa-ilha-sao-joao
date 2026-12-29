import { Routes } from '@angular/router';
import { MapaPage } from './mapa/mapa-page';
import { HistoriaPage } from './historia/historia-page';

export const routes: Routes = [
  { path: '', component: MapaPage },
  { path: 'historia', component: HistoriaPage },
  // /bl-6, /sb-21: link direto pra mandar no WhatsApp
  { path: ':codigo', component: MapaPage },
];
