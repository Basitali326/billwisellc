import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

import fs from 'node:fs';
import path from 'node:path';

/**
 * Dev-only middleware so `npm run dev` serves the /api functions with the same
 * handlers Vercel runs in production: /api/x → api/x.js or api/x/index.js.
 * Reads secrets from .env (never bundled). Files under api/_lib are not routes.
 */
function localApi(env) {
  const root = path.resolve('api');
  const resolve = (pathname) => {
    const rel = pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
    if (!/^[a-z0-9/-]*$/i.test(rel) || rel.split('/').some((p) => p.startsWith('_'))) return null;
    const candidates = [path.join(root, `${rel}.js`), path.join(root, rel, 'index.js')];
    return candidates.find((f) => f.startsWith(root) && fs.existsSync(f)) || null;
  };
  return {
    name: 'local-api',
    configureServer(server) {
      Object.assign(process.env, env);
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        if (!url.pathname.startsWith('/api/')) return next();
        const file = resolve(url.pathname);
        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (obj) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
        if (!file) return res.status(404).json({ ok: false, error: 'Not found.' });
        let raw = '';
        req.on('data', (c) => (raw += c));
        req.on('end', async () => {
          try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = null; }
          req.query = Object.fromEntries(url.searchParams);
          try {
            const { default: handler } = await server.ssrLoadModule(file);
            await handler(req, res);
          } catch (e) {
            console.error('[local-api]', e);
            if (!res.headersSent) res.status(500).json({ ok: false, error: 'Local API error. See the terminal.' });
          }
        });
      });
    },
  };
}

/**
 * `npm run preview` serves dist/ the way vercel.json does in production:
 * /admin/* → app.html (client-only shell), unknown pages → 404.html with a 404 status.
 */
function previewRouting() {
  return {
    name: 'preview-routing',
    configurePreviewServer(server) {
      const dist = path.resolve('dist');
      server.middlewares.use((req, res, next) => {
        const { pathname } = new URL(req.url, 'http://localhost');
        if (/^\/admin(\/|$)/.test(pathname)) { req.url = '/app.html'; return next(); }
        const clean = pathname.replace(/\/+$/, '') || '/index';
        // Like Vercel's cleanUrls: /services → services.html (even though a services/ folder exists too).
        if (fs.existsSync(path.join(dist, `${clean}.html`))) { req.url = `${clean}.html`; return next(); }
        const exists = fs.existsSync(path.join(dist, pathname)) && fs.statSync(path.join(dist, pathname)).isFile();
        if (!exists && !pathname.startsWith('/api/')) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          return res.end(fs.readFileSync(path.join(dist, '404.html')));
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode, isSsrBuild }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), localApi(env), previewRouting()],
    base: process.env.PREVIEW_BUILD ? './' : '/',
    // The browser build writes a manifest so scripts/prerender.js can preload each page's JS.
    build: { target: 'es2019', cssCodeSplit: true, manifest: !isSsrBuild },
  };
});
