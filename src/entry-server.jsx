/**
 * Server entry used only at build time by scripts/prerender.js.
 * Renders one route to an HTML string and returns the SEO tags the page set.
 */
import { Writable } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import App from './App.jsx';
import { SeoContext } from './hooks/useSEO.js';

export function render(url) {
  const seo = {};
  return new Promise((resolve, reject) => {
    let html = '';
    const sink = new Writable({
      write(chunk, _enc, cb) { html += chunk.toString(); cb(); },
      final(cb) { resolve({ html, seo }); cb(); },
    });
    const stream = renderToPipeableStream(
      <SeoContext.Provider value={seo}>
        <StaticRouter location={url}>
          <App />
        </StaticRouter>
      </SeoContext.Provider>,
      {
        // Wait for lazy-loaded pages so the full page text is in the HTML.
        onAllReady() { stream.pipe(sink); },
        onShellError: reject,
        onError(e) { reject(e); },
      },
    );
  });
}

/**
 * Content-driven routes for scripts/prerender.js: one page per service, office location and
 * published blog post (drafts are excluded from production builds; see src/content/index.js).
 */
import { services } from './config/services.js';
import { serviceDocs, locations, posts } from './content/index.js';

export function contentRoutes() {
  return [
    ...services.filter((s) => serviceDocs[s.slug]).map((s) => ({
      path: `/services/${s.slug}`, out: `services/${s.slug}.html`, page: 'src/pages/ServicePage.jsx', kind: 'service',
      words: serviceDocs[s.slug].words,
      sources: ['src/pages/ServicePage.jsx', `src/content/services/${s.slug}.md`, 'src/config/services.js'],
    })),
    ...locations.map((l) => ({
      path: l.path, out: `${l.path.slice(1)}.html`, page: 'src/pages/LocationPage.jsx', kind: 'location',
      words: l.doc.words,
      sources: ['src/pages/LocationPage.jsx', `src/content/locations/${l.id}.md`],
    })),
    // The blog list is always built, but only listed in the sitemap once a post is published.
    { path: '/blog', out: 'blog.html', page: 'src/pages/BlogIndex.jsx', kind: 'blog-index', sitemap: posts.some((p) => !p.draft),
      sources: ['src/pages/BlogIndex.jsx', 'src/content/blog'] },
    ...posts.map((p) => ({
      path: `/blog/${p.slug}`, out: `blog/${p.slug}.html`, page: 'src/pages/BlogPost.jsx', kind: 'post',
      words: p.doc.words, draft: !!p.draft, sitemap: !p.draft,
      sources: ['src/pages/BlogPost.jsx', `src/content/blog/${p.slug}.md`],
    })),
  ];
}
