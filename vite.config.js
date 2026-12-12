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

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), localApi(env)],
    base: process.env.PREVIEW_BUILD ? './' : '/',
    build: { target: 'es2019', cssCodeSplit: true },
  };
});
