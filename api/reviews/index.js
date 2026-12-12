/**
 * GET /api/reviews — public list of APPROVED reviews only.
 * Pending reviews and private fields (id, IP hash) are never returned.
 * Cached at the edge for 60 s, so a newly approved review shows within about a minute.
 */
import { rest, supabaseConfigured, REVIEWS_TABLE } from '../_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false });
  }
  if (!supabaseConfigured()) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, reviews: [] });
  }
  try {
    const rows = (await rest('GET', `${REVIEWS_TABLE}?select=name,practice_name,role,rating,message,created_at&approved=eq.true&order=created_at.desc&limit=100`)) || [];
    const reviews = rows.map((r) => ({
      name: r.name, practiceName: r.practice_name || '', role: r.role || '', rating: r.rating, message: r.message, date: r.created_at,
    }));
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    return res.status(200).json({ ok: true, reviews });
  } catch (e) {
    console.error('[reviews] Supabase error', e.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ ok: false, reviews: [] });
  }
}
