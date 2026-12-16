/**
 * Build step 3 of 3 (see "build" in package.json): prerender every public page to static HTML.
 *
 *   1. vite build                     → dist/ (browser app + manifest)
 *   2. vite build --ssr ...           → dist-ssr/entry-server.js
 *   3. node scripts/prerender.js      → dist/<page>.html, dist/404.html, dist/app.html, dist/sitemap.xml
 *
 * Each page gets its own title, description, canonical URL, Open Graph tags and JSON-LD in the HTML,
 * so search engines and link previews see them without running JavaScript. React then attaches to
 * that HTML in the browser (hydrateRoot in src/main.jsx). /admin is NOT prerendered: it is served
 * from dist/app.html (an empty, noindex shell) through the rewrite in vercel.json.
 *
 * The build fails if a page's title is over 60 characters, its description over 155, either is
 * duplicated, or a page doesn't have exactly one <h1>.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { site } from '../src/config/site.js';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SSR_DIR = path.join(ROOT, 'dist-ssr');

/** Fixed public pages. `sources` decide the sitemap <lastmod> (latest git change among them). */
const ROUTES = [
  { path: '/', out: 'index.html', page: 'src/pages/Home.jsx', sources: ['src/pages/Home.jsx', 'src/components/home', 'src/config/faqs.js', 'src/config/services.js'] },
  { path: '/about', out: 'about.html', page: 'src/pages/About.jsx', sources: ['src/pages/About.jsx', 'src/config/team.js'] },
  { path: '/services', out: 'services.html', page: 'src/pages/Services.jsx', sources: ['src/pages/Services.jsx', 'src/components/services', 'src/config/services.js'] },
  { path: '/contact', out: 'contact.html', page: 'src/pages/Contact.jsx', sources: ['src/pages/Contact.jsx', 'src/components/ContactCards.jsx', 'src/components/form/ContactForm.jsx'] },
  { path: '/submit-request', out: 'submit-request.html', page: 'src/pages/SubmitRequest.jsx', sources: ['src/pages/SubmitRequest.jsx', 'src/components/form/RequestForm.jsx'] },
  { path: '/leave-a-review', out: 'leave-a-review.html', page: 'src/pages/LeaveReview.jsx', sources: ['src/pages/LeaveReview.jsx', 'src/components/form/ReviewForm.jsx'] },
  { path: '/privacy-policy', out: 'privacy-policy.html', page: 'src/pages/Privacy.jsx', sources: ['src/pages/Privacy.jsx'] },
  { path: '/terms-and-conditions', out: 'terms-and-conditions.html', page: 'src/pages/Terms.jsx', sources: ['src/pages/Terms.jsx'] },
];
// Rendered through the router's catch-all route; served by Vercel with a 404 status.
const NOT_FOUND = { path: '/__prerender-404', out: '404.html', page: 'src/pages/NotFound.jsx' };

const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ldScript = (data, attr = '') => `<script type="application/ld+json"${attr}>${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

const ORG_ID = `${site.url}/#organization`;
const telephone = site.phoneHref.replace(/^tel:/, '').replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '+1-$1-$2-$3');
const siteJsonLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    '@id': ORG_ID,
    name: site.name,
    url: `${site.url}/`,
    logo: `${site.url}/icon-512.png`,
    image: `${site.url}/og-image.png`,
    description: site.description,
    email: site.email,
    telephone,
    address: site.locations.map((l) => ({
      '@type': 'PostalAddress', streetAddress: l.street, addressLocality: l.city, addressRegion: l.region, postalCode: l.postalCode, addressCountry: l.country,
    })),
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone, email: site.email },
    sameAs: (site.social || []).map((s) => s.href),
  },
  { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${site.url}/#website`, name: site.name, url: `${site.url}/`, publisher: { '@id': ORG_ID } },
];

/** <link rel="modulepreload"> for a lazily loaded page's JS, so the browser fetches it in parallel. */
function preloads(manifest, page) {
  const seen = new Set();
  const entryImports = new Set(manifest['index.html']?.imports || []);
  const walk = (key) => {
    const chunk = manifest[key];
    if (!chunk || seen.has(key) || key === 'index.html' || entryImports.has(key)) return;
    seen.add(key);
    (chunk.imports || []).forEach(walk);
  };
  walk(page);
  return [...seen].map((k) => `<link rel="modulepreload" crossorigin href="/${manifest[k].file}" />`);
}

function headFor(seo, extra = []) {
  const url = `${site.url}${seo.path === '/' ? '/' : seo.path}`;
  const image = `${site.url}/og-image.png`;
  return [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${esc(seo.description)}" />`,
    seo.noindex ? '<meta name="robots" content="noindex, nofollow" data-seo />' : `<link rel="canonical" href="${esc(url)}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${esc(site.name)}" />`,
    '<meta property="og:locale" content="en_US" />',
    `<meta property="og:title" content="${esc(seo.title)}" />`,
    `<meta property="og:description" content="${esc(seo.description)}" />`,
    ...(seo.noindex ? [] : [`<meta property="og:url" content="${esc(url)}" />`]),
    `<meta property="og:image" content="${image}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${esc(`${site.name}: ${site.tagline}`)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(seo.title)}" />`,
    `<meta name="twitter:description" content="${esc(seo.description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    ...siteJsonLd.map((d) => ldScript(d)),
    ...[].concat(seo.jsonLd || []).map((d) => ldScript(d, ' data-page-ld')),
    ...extra,
  ].join('\n    ');
}

/** Latest git commit date (YYYY-MM-DD) touching any of `sources`; today if they have uncommitted changes or git is unavailable. */
function lastmod(sources) {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const dirty = execFileSync('git', ['status', '--porcelain', '--', ...sources], { encoding: 'utf8' }).trim();
    if (dirty) return today;
    const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...sources], { encoding: 'utf8' }).trim();
    return date || today;
  } catch {
    return today;
  }
}

const problems = [];
const check = (cond, msg) => { if (!cond) problems.push(msg); };

const template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8').replace(/\s*<!-- Per-page title[^>]*-->/, '');
const manifest = JSON.parse(fs.readFileSync(path.join(DIST, '.vite', 'manifest.json'), 'utf8'));
const { render, contentRoutes } = await import(pathToFileURL(path.join(SSR_DIR, 'entry-server.js')).href);
// Service, location and blog pages come from the content files (src/content); see contentRoutes().
const ALL_ROUTES = [...ROUTES, ...contentRoutes()];
// Expected length of the written content, by page type (reported, not enforced).
const WORD_RANGES = { service: [600, 900], location: [500, 700], post: [900, 1200] };
const wordNotes = [];

const seen = { title: new Map(), description: new Map() };
for (const route of [...ALL_ROUTES, NOT_FOUND]) {
  const { html, seo } = await render(route.path);
  seo.path = route === NOT_FOUND ? '/404' : route.path;
  const label = route === NOT_FOUND ? '404 page' : route.path;

  check(seo.title, `${label}: no title (does the page call useSEO?)`);
  check(seo.title.length <= 60, `${label}: title is ${seo.title.length} characters (max 60): "${seo.title}"`);
  check(seo.description.length <= 155, `${label}: description is ${seo.description.length} characters (max 155)`);
  const h1s = (html.match(/<h1[\s>]/g) || []).length;
  check(h1s === 1, `${label}: has ${h1s} <h1> elements (expected exactly 1)`);
  if (!seo.noindex) {
    for (const k of ['title', 'description']) {
      check(!seen[k].has(seo[k]), `${label}: same ${k} as ${seen[k].get(seo[k])}`);
      seen[k].set(seo[k], label);
    }
  }

  const range = WORD_RANGES[route.kind];
  if (range && (route.words < range[0] || route.words > range[1])) wordNotes.push(`${route.path}: ${route.words} words (aim for ${range[0]}–${range[1]})`);

  const page = template
    .replace('<!--app-head-->', headFor(seo, route.page === 'src/pages/Home.jsx' ? [] : preloads(manifest, route.page)))
    .replace('<!--app-html-->', html);
  fs.mkdirSync(path.dirname(path.join(DIST, route.out)), { recursive: true });
  fs.writeFileSync(path.join(DIST, route.out), page);
  console.log(`  prerendered ${route.out.padEnd(48)} ${String(route.words ?? '').padStart(5)}  ${seo.title}${route.draft ? '  [DRAFT]' : ''}`);
}

// Empty shell for client-only routes (/admin/*). Never indexed.
fs.writeFileSync(
  path.join(DIST, 'app.html'),
  template
    .replace('<!--app-head-->', `<title>${esc(site.name)}</title>\n    <meta name="robots" content="noindex, nofollow" />`)
    .replace('<!--app-html-->', ''),
);

// Sitemap: public pages only (no /admin, no /api, no 404).
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${ALL_ROUTES.filter((r) => r.sitemap !== false).map((r) => `  <url><loc>${site.url}${r.path === '/' ? '/' : r.path}</loc><lastmod>${lastmod(r.sources)}</lastmod></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemap);

// The manifest and the server bundle were only needed for this step.
fs.rmSync(path.join(DIST, '.vite'), { recursive: true, force: true });
fs.rmSync(SSR_DIR, { recursive: true, force: true });

if (problems.length) {
  console.error(`\nSEO checks failed:\n  - ${problems.join('\n  - ')}\n`);
  process.exit(1);
}
if (wordNotes.length) console.log(`\n  Content length notes:\n    - ${wordNotes.join('\n    - ')}\n`);
console.log(`  wrote app.html (admin shell) and sitemap.xml (${ALL_ROUTES.filter((r) => r.sitemap !== false).length} pages)`);
