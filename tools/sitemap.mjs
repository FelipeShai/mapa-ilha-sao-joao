// Gera public/sitemap.xml e public/robots.txt a partir do SITE_URL e dos prédios.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = readFileSync(join(raiz, 'src/app/config.ts'), 'utf8').match(/SITE_URL = '([^']+)'/)[1];
const plano = JSON.parse(readFileSync(join(raiz, 'src/app/data/plano.json'), 'utf8'));
const hoje = new Date().toISOString().slice(0, 10);

const urls = [`${site}/`, `${site}/historia/`, ...plano.edificacoes.map((e) => `${site}/${e.codigo.toLowerCase()}/`)];
const xml =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls
    .map((u, i) => `  <url><loc>${u}</loc><lastmod>${hoje}</lastmod><priority>${i ? '0.6' : '1.0'}</priority></url>`)
    .join('\n') +
  '\n</urlset>\n';
writeFileSync(join(raiz, 'public/sitemap.xml'), xml);
writeFileSync(join(raiz, 'public/robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
console.log(`sitemap.xml com ${urls.length} URLs`);
