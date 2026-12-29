import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Seletor Mapa | História, igual nas duas páginas. */
@Component({
  selector: 'app-abas',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="abas" aria-label="Seções do site">
      <a routerLink="/" [class.ativa]="ativa() === 'mapa'" [attr.aria-current]="ativa() === 'mapa' ? 'page' : null">
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5zM9 4v13M15 6.5v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        </svg>
        Mapa
      </a>
      <a routerLink="/historia" [class.ativa]="ativa() === 'historia'" [attr.aria-current]="ativa() === 'historia' ? 'page' : null">
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5zM12 6v13.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        </svg>
        História
      </a>
    </nav>
  `,
  styles: `
    :host {
      display: inline-block;
      -webkit-tap-highlight-color: transparent;
    }
    .abas {
      display: inline-flex;
      gap: 2px;
      padding: 3px;
      border-radius: 999px;
      background: rgb(15 76 92 / 9%);
      font-family: 'Inter Variable', system-ui, sans-serif;
    }
    a {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.36rem 0.8rem;
      border-radius: 999px;
      font-size: 0.86rem;
      font-weight: 600;
      line-height: 1;
      text-decoration: none;
      color: #4b5563;
      transition: background 0.15s, color 0.15s, box-shadow 0.15s;
    }
    a:hover:not(.ativa) {
      color: #0f4c5c;
      background: rgb(15 76 92 / 8%);
    }
    a.ativa {
      color: #0f4c5c;
      background: #fff;
      box-shadow: 0 1px 3px rgb(0 0 0 / 14%), 0 0 0 0.5px rgb(0 0 0 / 6%);
    }
    a:focus-visible {
      outline: 2px solid #ffd166;
      outline-offset: 1px;
    }
    @media (prefers-color-scheme: dark) {
      .abas {
        background: rgb(255 255 255 / 7%);
      }
      a {
        color: #a3abb6;
      }
      a:hover:not(.ativa) {
        color: #e8ebef;
        background: rgb(255 255 255 / 6%);
      }
      a.ativa {
        color: #7cc4d4;
        background: #2b323b;
        box-shadow: 0 1px 3px rgb(0 0 0 / 40%);
      }
    }
  `,
})
export class Abas {
  readonly ativa = input.required<'mapa' | 'historia'>();
}
