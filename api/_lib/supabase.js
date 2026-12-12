/**
 * Minimal Supabase Database REST client for the /api functions. SERVER ONLY.
 * Uses SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from the environment. The
 * service-role key bypasses Row Level Security, so it must never reach the browser.
 */
import crypto from 'node:crypto';

export const REVIEWS_TABLE = 'billwise_reviews';

function config() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return url && key ? { url, key } : null;
}
export const supabaseConfigured = () => !!config();

/** Database REST call. `path` is relative to /rest/v1/, e.g. "billwise_reviews?approved=eq.true". */
export async function rest(method, path, body, extraHeaders = {}) {
  const c = config();
  if (!c) throw Object.assign(new Error('Supabase is not configured'), { code: 'not_configured' });
  const headers = { apikey: c.key, 'Content-Type': 'application/json', Accept: 'application/json', ...extraHeaders };
  // Legacy service_role keys are JWTs and also go in Authorization; new sb_secret_ keys only need `apikey`.
  if (/^eyJ/.test(c.key)) headers.Authorization = `Bearer ${c.key}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`${c.url}/rest/v1/${path}`, {
      method, headers, signal: ctrl.signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await r.text();
    if (!r.ok) throw Object.assign(new Error(`Supabase ${method} ${path.split('?')[0]} → ${r.status} ${text.slice(0, 300)}`), { status: r.status, body: text });
    return text ? JSON.parse(text) : null;
  } finally {
    clearTimeout(timer);
  }
}

export const clientIp = (req) =>
  String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();

/** One-way hash of the visitor's IP, used only to rate-limit review submissions. */
export function ipHash(req) {
  const salt = (process.env.SUPABASE_SERVICE_ROLE_KEY || 'billwise').slice(-24);
  return crypto.createHash('sha256').update(`${salt}|${clientIp(req)}`).digest('hex').slice(0, 40);
}

/** Parsed JSON body: Vercel parses it for us; the local dev server does too. */
export const jsonBody = (req) => (req.body && typeof req.body === 'object' ? req.body : null);

/** Query-string value, whether or not the runtime filled in req.query. */
export const queryParam = (req, name) =>
  req.query?.[name] ?? new URL(req.url || '/', 'http://x').searchParams.get(name);
