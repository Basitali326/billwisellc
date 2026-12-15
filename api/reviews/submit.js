/**
 * POST /api/reviews/submit — a client submits a review.
 * Reviews are NEVER published automatically: they are saved in Supabase with
 * approved = false and only appear on the site after approval on /admin/reviews.
 * An email alert goes to CONTACT_TO_EMAIL (Info@billwisellc.com) for each new review.
 *
 * Spam protection: honeypot field, minimum fill time, per-instance rate limit,
 * a per-IP daily limit stored in the database (works across serverless instances),
 * shared validation (lengths, no links) and duplicate detection.
 */
import { validateReview } from '../../shared/validation.js';
import { rest, supabaseConfigured, ipHash, clientIp, jsonBody, REVIEWS_TABLE } from '../_lib/supabase.js';
import { esc, table, block, wrap, plain, sendEmail } from '../_lib/email.js';

const MIN_FILL_MS = 3000;
const MAX_PER_IP_PER_DAY = 3;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 5;
const hits = new Map(); // best-effort, per-instance

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  return list.length > RATE_MAX;
}

const UNAVAILABLE = 'Reviews are temporarily unavailable. Please try again later, or email Info@billwisellc.com.';

function buildAlert(d) {
  const stars = '★'.repeat(d.rating) + '☆'.repeat(5 - d.rating);
  const rows = [
    ['Name', d.name], ['Practice', d.practiceName || 'Not specified'], ['Role', d.role || 'Not specified'],
    ['Rating', `${stars} (${d.rating} of 5)`],
  ];
  const html = wrap(
    'New Review Waiting for Approval — Billwise LLC Website',
    `Rating: <b style="color:#B45309">${stars}</b> · Status: <b>Pending approval</b>`,
    table(rows) + block('Review', d.message),
    `The reviewer agreed that their name and review may be published. It is NOT on the website until you approve it at ${esc('https://www.billwisellc.com/admin/reviews')}.`,
  );
  const text = `New review waiting for approval (Billwise LLC website)\n\n${plain(rows)}\n\nReview:\n${d.message}\n\nApprove or delete it at https://www.billwisellc.com/admin/reviews`;
  const subject = `[Review] ${d.rating}/5 from ${d.name}${d.practiceName ? ` — ${d.practiceName}` : ''}`;
  return { html, text, subject };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }
  const body = jsonBody(req);
  if (!body) return res.status(400).json({ ok: false, error: 'Invalid request.' });

  // Bots get a silent fake success so they don't adapt; nothing is stored.
  const elapsed = Number(body.startedAt) ? Date.now() - Number(body.startedAt) : 0;
  if (body.website || elapsed < MIN_FILL_MS) return res.status(200).json({ ok: true });

  if (rateLimited(clientIp(req))) return res.status(429).json({ ok: false, error: 'Too many reviews from this connection. Please try again later.' });

  const { valid, errors, clean } = validateReview(body);
  if (!valid) return res.status(422).json({ ok: false, error: 'Please correct the highlighted fields.', fields: errors });

  if (!supabaseConfigured()) {
    console.error('[reviews/submit] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.');
    return res.status(503).json({ ok: false, error: UNAVAILABLE });
  }

  try {
    const ip = ipHash(req);
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const recent = await rest('GET', `${REVIEWS_TABLE}?select=id&ip_hash=eq.${ip}&created_at=gte.${encodeURIComponent(since)}&limit=${MAX_PER_IP_PER_DAY + 1}`);
    if (recent?.length >= MAX_PER_IP_PER_DAY) {
      return res.status(429).json({ ok: false, error: 'You’ve already sent a few reviews today. Please try again tomorrow.' });
    }
    const dup = await rest('GET', `${REVIEWS_TABLE}?select=id&message=eq.${encodeURIComponent(clean.message)}&limit=1`);
    if (dup?.length) return res.status(200).json({ ok: true }); // already have it (e.g. a double-click retry)

    await rest('POST', REVIEWS_TABLE, {
      name: clean.name,
      practice_name: clean.practiceName || null,
      role: clean.role || null,
      rating: clean.rating,
      message: clean.message,
      approved: false,
      ip_hash: ip,
    }, { Prefer: 'return=minimal' });
  } catch (e) {
    console.error('[reviews/submit] Supabase error', e.message);
    return res.status(502).json({ ok: false, error: 'We couldn’t save your review right now. Please try again, or email Info@billwisellc.com.' });
  }

  // Email alert. The review is already saved, so a failure here is only logged.
  const sent = await sendEmail(buildAlert(clean));
  if (!sent.ok) console.error('[reviews/submit] Alert email not sent', sent.status ?? '', sent.error);

  return res.status(200).json({ ok: true });
}
