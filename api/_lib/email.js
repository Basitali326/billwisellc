/**
 * Email helpers shared by the /api functions. SERVER ONLY.
 * Sends through Resend using RESEND_API_KEY, CONTACT_FROM_EMAIL and CONTACT_TO_EMAIL.
 * Files in api/_lib are not exposed as routes by Vercel.
 */
export const esc = (v = '') =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const row = (k, v) =>
  `<tr><td style="padding:10px 14px;background:#F7F9FC;color:#475370;font:600 13px Arial;width:190px;border-bottom:1px solid #E2E7F0">${k}</td><td style="padding:10px 14px;color:#0A1638;font:14px Arial;border-bottom:1px solid #E2E7F0">${esc(v)}</td></tr>`;
export const table = (rows) => `<table style="width:100%;border-collapse:collapse">${rows.map(([k, v]) => row(k, v)).join('')}</table>`;
export const heading = (t) => `<div style="padding:18px 24px 8px;font:700 13px Arial;letter-spacing:.06em;text-transform:uppercase;color:#0A66D6">${t}</div>`;
export const block = (label, text) => `<div style="padding:20px 24px"><div style="font:600 13px Arial;color:#475370;margin-bottom:8px">${label}</div>
<div style="font:14px/1.6 Arial;color:#0A1638;white-space:pre-wrap;background:#F7F9FC;border:1px solid #E2E7F0;border-radius:10px;padding:14px">${esc(text)}</div></div>`;
export const wrap = (title, meta, body, footer) => `<div style="background:#EFF2F8;padding:24px"><div style="max-width:640px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #E2E7F0">
<div style="background:#0A1638;padding:20px 24px;color:#fff;font:700 18px Arial">${title}</div>
<div style="padding:20px 24px;font:14px Arial;color:#323C55">${meta}</div>${body}
<div style="padding:0 24px 20px;font:12px Arial;color:#94A0B8">${footer}</div></div></div>`;
export const plain = (rows) => rows.map(([k, v]) => `${k}: ${v}`).join('\n');

export const emailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.CONTACT_FROM_EMAIL);

/**
 * Sends one email to CONTACT_TO_EMAIL (default Info@billwisellc.com).
 * Returns { ok: true } or { ok: false, status?, error }; never throws.
 */
export async function sendEmail({ subject, html, text, replyTo, attachments, idempotencyKey }) {
  const { RESEND_API_KEY, CONTACT_TO_EMAIL = 'Info@billwisellc.com', CONTACT_FROM_EMAIL } = process.env;
  if (!RESEND_API_KEY || !CONTACT_FROM_EMAIL) return { ok: false, error: 'not_configured' };
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: CONTACT_FROM_EMAIL,
        to: CONTACT_TO_EMAIL.split(',').map((s) => s.trim()).filter(Boolean),
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject: String(subject).replace(/[\r\n]+/g, ' ').slice(0, 200),
        html,
        text,
        ...(attachments ? { attachments } : {}),
      }),
    });
    if (!r.ok) return { ok: false, status: r.status, error: await r.text().catch(() => '') };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}
