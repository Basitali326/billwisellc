/**
 * POST /api/submit — Vercel serverless function.
 * Handles two forms: the Contact page (formType 'contact': brief contact details) and
 * Submit a Request (formType 'request', the default: billing details). Validates, applies
 * spam checks, and emails the submission to Billwise LLC via Resend.
 * Secrets come from environment variables only; nothing here reaches the browser.
 */
import { validateSubmission, validateContact, validateAttachment, ATTACHMENT } from '../shared/validation.js';
import { esc, table, heading, block, wrap, plain, emailConfigured, sendEmail } from './_lib/email.js';
import { serviceTitles } from '../src/config/services.js';

const MIN_FILL_MS = 3000; // humans take longer than 3 s to complete this form
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const hits = new Map(); // best-effort, per-instance rate limit
const recentIds = new Map(); // de-duplicates retries of the same submission

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  return list.length > RATE_MAX;
}

/** Contact page: who to call back and how. */
function buildContactEmail(d, refId) {
  const rows = [
    ['Full name', d.fullName], ['Organization', d.company], ['Email', d.email], ['Phone', d.phone],
    ['Preferred contact', d.contactMethod], ['Best time to reach', d.bestTime],
  ];
  const html = wrap(
    'New Contact — Billwise LLC Website',
    `Please contact by <b>${esc(d.contactMethod)}</b> (${esc(d.bestTime)}) · Reference: <b>${esc(refId)}</b>`,
    table(rows) + (d.message ? block('Message', d.message) : ''),
    `Sent from the Contact page. Reply directly to this email to respond to ${esc(d.fullName)}.`,
  );
  const text = `New contact from the Billwise LLC website (ref ${refId})\n\n${plain(rows)}${d.message ? `\n\nMessage:\n${d.message}` : ''}`;
  const subject = `[Contact] ${d.fullName}${d.company !== 'Not specified' ? ` — ${d.company}` : ''}`;
  return { html, text, subject };
}

/** Submit a Request page: practice profile, the billing issue, then contact details. */
function buildRequestEmail(d, refId) {
  const urgencyColor = { High: '#C2410C', Medium: '#B45309', Low: '#047857' }[d.urgency];
  const practice = [
    ['Organization type', d.organizationType], ['Specialty', d.specialty], ['Number of providers', d.providerCount],
    ['Monthly claim volume', d.claimVolume], ['Billing / EHR software', d.software], ['Main payers', d.payers],
  ];
  const request = [['Service type', d.serviceType], ['Urgency', d.urgency], ['Subject', d.subject]];
  const contact = [
    ['Full name', d.fullName], ['Company / business', d.company], ['Email', d.email], ['Phone', d.phone], ['Preferred contact', d.contactMethod],
  ];
  const html = wrap(
    'New Billing Request — Billwise LLC Website',
    `Urgency: <b style="color:${urgencyColor}">${esc(d.urgency)}</b> · Reference: <b>${esc(refId)}</b>`,
    heading('Practice profile') + table(practice) + heading('Billing request') + table(request)
      + block('Detailed description', d.description) + heading('Contact details') + table(contact),
    `The sender confirmed this request contains no patient health information (PHI). Reply directly to this email to respond to ${esc(d.fullName)}.`,
  );
  const text = `New billing request from the Billwise LLC website (ref ${refId})

PRACTICE PROFILE
${plain(practice)}

BILLING REQUEST
${plain(request)}

${d.description}

CONTACT DETAILS
${plain(contact)}`;
  const subject = `[${d.urgency}] ${d.subject} — ${d.company}`;
  return { html, text, subject };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const body = req.body;
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, error: 'Invalid request.' });

  // Spam protection: honeypot + minimum fill time. Bots get a silent fake success
  // so they don't adapt; no email is sent.
  const elapsed = Number(body.startedAt) ? Date.now() - Number(body.startedAt) : 0;
  if (body.website || elapsed < MIN_FILL_MS) return res.status(200).json({ ok: true, id: 'BW-' + Date.now().toString(36).toUpperCase() });

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  if (rateLimited(ip)) return res.status(429).json({ ok: false, error: 'Too many submissions. Please wait a few minutes, or email Info@billwisellc.com.' });

  const isContact = body.formType === 'contact';
  const { valid, errors, clean } = isContact
    ? validateContact(body)
    : validateSubmission(body, [...serviceTitles, 'Other / Not sure']);
  if (!valid) return res.status(422).json({ ok: false, error: 'Please correct the highlighted fields.', fields: errors });

  // Optional attachment, re-validated server-side (type, size, real base64).
  let attachments;
  if (body.attachment && !isContact) {
    const a = body.attachment;
    const buf = typeof a.content === 'string' ? Buffer.from(a.content, 'base64') : null;
    const err = !buf || !buf.length ? 'Attachment could not be read.' : validateAttachment({ type: a.type, size: buf.length });
    if (err) return res.status(422).json({ ok: false, error: err, fields: { attachment: err } });
    const ext = ATTACHMENT.types[a.type];
    const base = String(a.name || 'attachment').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_').slice(0, 60) || 'attachment';
    attachments = [{ filename: `${base}.${ext}`, content: a.content }];
  }

  if (!emailConfigured()) {
    console.error('[submit] Missing RESEND_API_KEY or CONTACT_FROM_EMAIL environment variable.');
    return res.status(503).json({ ok: false, error: 'Our form is temporarily unavailable. Please email Info@billwisellc.com or call +1 503-360-9994.' });
  }

  // Idempotency: the same client submission id is only delivered once.
  const clientId = typeof body.submissionId === 'string' ? body.submissionId.slice(0, 64) : '';
  if (clientId && recentIds.has(clientId)) return res.status(200).json({ ok: true, id: recentIds.get(clientId) });

  const refId = 'BW-' + Date.now().toString(36).toUpperCase().slice(-6) + Math.random().toString(36).slice(2, 5).toUpperCase();
  const { html, text, subject } = (isContact ? buildContactEmail : buildRequestEmail)(clean, refId);
  const sent = await sendEmail({ subject, html, text, replyTo: clean.email, attachments, idempotencyKey: clientId || undefined });
  if (!sent.ok) {
    console.error('[submit] Resend error', sent.status ?? '', sent.error);
    return res.status(502).json({ ok: false, error: 'We could not send your request right now. Please try again, or email Info@billwisellc.com.' });
  }

  if (clientId) {
    recentIds.set(clientId, refId);
    if (recentIds.size > 500) recentIds.delete(recentIds.keys().next().value);
  }
  return res.status(200).json({ ok: true, id: refId });
}
