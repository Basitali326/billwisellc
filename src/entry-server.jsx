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
