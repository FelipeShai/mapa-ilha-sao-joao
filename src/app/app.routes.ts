import { Routes } from '@angular/router';
import { MapaPage } from './mapa/mapa-page';

export const routes: Routes = [
  { path: '', component: MapaPage },
  // /bl-6, /sb-21: link direto pra mandar no WhatsApp
  { path: ':codigo', component: MapaPage },
];
