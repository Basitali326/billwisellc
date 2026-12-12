/**
 * Admin API for moderating reviews. Every request needs the header
 *   Authorization: Bearer <ADMIN_PASSWORD>
 *
 * GET  /api/admin/reviews                                         → all reviews, newest first
 * POST /api/admin/reviews  { action: "approve" | "unapprove" | "delete", id }
 */
import crypto from 'node:crypto';
import { rest, supabaseConfigured, clientIp, jsonBody, REVIEWS_TABLE } from '../_lib/supabase.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const FAIL_MAX = 10;
const failures = new Map(); // best-effort, per-instance brute-force guard

const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();

function authorized(req) {
  const expected = process.env.ADMIN_PASSWORD || '';
  const given = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return !!expected && !!given && crypto.timingSafeEqual(hash(given), hash(expected));
}

function recentFailures(ip) {
  const now = Date.now();
  const list = (failures.get(ip) || []).filter((t) => now - t < FAIL_WINDOW_MS);
  failures.set(ip, list);
  return list;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }
  if (!process.env.ADMIN_PASSWORD) {
    console.error('[admin/reviews] Missing ADMIN_PASSWORD environment variable.');
    return res.status(503).json({ ok: false, error: 'Admin is not set up yet: ADMIN_PASSWORD is missing.' });
  }

  const ip = clientIp(req);
  const fails = recentFailures(ip);
  if (fails.length >= FAIL_MAX) return res.status(429).json({ ok: false, error: 'Too many wrong passwords. Please wait 15 minutes.' });
  if (!authorized(req)) {
    fails.push(Date.now());
    return res.status(401).json({ ok: false, error: 'Wrong password.' });
  }
  failures.delete(ip);

  if (!supabaseConfigured()) return res.status(503).json({ ok: false, error: 'Supabase is not set up yet: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.' });

  try {
    if (req.method === 'GET') {
      const rows = (await rest('GET', `${REVIEWS_TABLE}?select=id,created_at,name,practice_name,role,rating,message,approved&order=created_at.desc&limit=500`)) || [];
      return res.status(200).json({ ok: true, reviews: rows });
    }

    const body = jsonBody(req) || {};
    const id = String(body.id || '');
    if (!UUID.test(id)) return res.status(400).json({ ok: false, error: 'Invalid review id.' });

    let changed;
    if (body.action === 'approve' || body.action === 'unapprove') {
      changed = await rest('PATCH', `${REVIEWS_TABLE}?id=eq.${id}`, { approved: body.action === 'approve' }, { Prefer: 'return=representation' });
    } else if (body.action === 'delete') {
      changed = await rest('DELETE', `${REVIEWS_TABLE}?id=eq.${id}`, undefined, { Prefer: 'return=representation' });
    } else {
      return res.status(400).json({ ok: false, error: 'Unknown action.' });
    }
    if (!changed?.length) return res.status(404).json({ ok: false, error: 'Review not found. It may already have been deleted.' });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[admin/reviews] Supabase error', e.message);
    return res.status(502).json({ ok: false, error: 'Database error. Check that the SQL has been run in Supabase and the keys are correct.' });
  }
}
