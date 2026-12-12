// Run: npm run test:api — exercises the review API with mocked Supabase and Resend.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import submit from '../api/reviews/submit.js';
import list from '../api/reviews/index.js';
import admin from '../api/admin/reviews.js';

const SB = 'https://proj.supabase.co';
const ID = '3f2b8c1e-5d4a-4b6f-9e2d-1a2b3c4d5e6f';
let calls;
let db; // canned Supabase responses, by "METHOD table-path-prefix"

beforeEach(() => {
  process.env.SUPABASE_URL = SB;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test';
  process.env.ADMIN_PASSWORD = 'correct horse battery staple';
  process.env.RESEND_API_KEY = 're_test';
  process.env.CONTACT_FROM_EMAIL = 'Billwise Website <forms@billwisellc.com>';
  delete process.env.CONTACT_TO_EMAIL;
  db = {};
  calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    const body = opts.body ? JSON.parse(opts.body) : undefined;
    calls.push({ url, method: opts.method || 'GET', headers: opts.headers || {}, body });
    if (url.startsWith('https://api.resend.com')) return { ok: true, status: 200, text: async () => '{}' };
    const path = url.replace(`${SB}/rest/v1/`, '');
    const key = Object.keys(db).find((k) => {
      const [m, prefix] = k.split(' ');
      return m === (opts.method || 'GET') && path.startsWith(prefix);
    });
    const [status, data] = key ? db[key] : [200, []];
    return { ok: status < 300, status, text: async () => (data === null ? '' : JSON.stringify(data)) };
  };
});

let ipCounter = 0;
function run(handler, { method = 'POST', body, url = '/', headers = {} } = {}) {
  return new Promise((resolve) => {
    const req = { method, body, url, headers: { 'x-forwarded-for': `10.1.0.${++ipCounter}`, ...headers }, socket: {} };
    const res = {
      code: 200, headers: {},
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.code = c; return this; },
      json(o) { resolve({ code: this.code, body: o, headers: this.headers }); },
    };
    handler(req, res);
  });
}

const review = (over = {}) => ({
  name: 'Pat Doe', practiceName: 'Lakeside Clinic', role: 'Practice Manager', rating: 5,
  message: 'Our denials dropped and the team always answered quickly.', publishConsent: true, website: '',
  startedAt: Date.now() - 60_000, ...over,
});
const supabaseCalls = () => calls.filter((c) => c.url.startsWith(SB));
const emails = () => calls.filter((c) => c.url.startsWith('https://api.resend.com'));

/* ---------- POST /api/reviews/submit ---------- */

test('review is saved as pending in billwise_reviews and an alert email is sent', async () => {
  db['POST billwise_reviews'] = [201, null];
  const r = await run(submit, { body: review() });
  assert.equal(r.code, 200);
  assert.equal(r.body.ok, true);
  const insert = supabaseCalls().find((c) => c.method === 'POST');
  assert.equal(insert.url, `${SB}/rest/v1/billwise_reviews`);
  assert.equal(insert.headers.apikey, 'sb_secret_test');
  assert.equal(insert.body.approved, false);
  assert.deepEqual(
    { name: insert.body.name, practice_name: insert.body.practice_name, role: insert.body.role, rating: insert.body.rating },
    { name: 'Pat Doe', practice_name: 'Lakeside Clinic', role: 'Practice Manager', rating: 5 },
  );
  assert.match(insert.body.ip_hash, /^[0-9a-f]{40}$/);
  assert.equal(emails().length, 1);
  assert.deepEqual(emails()[0].body.to, ['Info@billwisellc.com']);
  assert.equal(emails()[0].body.subject, '[Review] 5/5 from Pat Doe — Lakeside Clinic');
  assert.match(emails()[0].body.text, /admin\/reviews/);
});

test('practice name and role are optional and stored as null', async () => {
  const r = await run(submit, { body: review({ practiceName: '', role: '' }) });
  assert.equal(r.code, 200);
  const insert = supabaseCalls().find((c) => c.method === 'POST');
  assert.equal(insert.body.practice_name, null);
  assert.equal(insert.body.role, null);
});

test('review validates name, rating, message length and consent', async () => {
  const r = await run(submit, { body: review({ name: '', rating: 0, message: 'Too short', publishConsent: false }) });
  assert.equal(r.code, 422);
  for (const f of ['name', 'rating', 'message', 'publishConsent']) assert.ok(r.body.fields[f], f);
  assert.equal(calls.length, 0);
});

test('review rejects ratings outside 1-5 and links in the message', async () => {
  for (const rating of [6, 2.5, 'five']) assert.equal((await run(submit, { body: review({ rating }) })).code, 422, String(rating));
  const r = await run(submit, { body: review({ message: 'Great service, see more at https://spam.example today' }) });
  assert.equal(r.code, 422);
  assert.ok(r.body.fields.message);
});

test('honeypot and too-fast submissions get a fake success and touch nothing', async () => {
  assert.equal((await run(submit, { body: review({ website: 'http://spam.example' }) })).code, 200);
  assert.equal((await run(submit, { body: review({ startedAt: Date.now() }) })).code, 200);
  assert.equal(calls.length, 0);
});

test('per-IP daily limit blocks a 4th review', async () => {
  db['GET billwise_reviews?select=id&ip_hash'] = [200, [{ id: 1 }, { id: 2 }, { id: 3 }]];
  const r = await run(submit, { body: review() });
  assert.equal(r.code, 429);
  assert.ok(!supabaseCalls().some((c) => c.method === 'POST'));
});

test('a duplicate message is not stored twice', async () => {
  db['GET billwise_reviews?select=id&message'] = [200, [{ id: ID }]];
  const r = await run(submit, { body: review() });
  assert.equal(r.code, 200);
  assert.ok(!supabaseCalls().some((c) => c.method === 'POST'));
  assert.equal(emails().length, 0);
});

test('review is still saved when the alert email fails', async () => {
  delete process.env.RESEND_API_KEY;
  const r = await run(submit, { body: review() });
  assert.equal(r.code, 200);
  assert.ok(supabaseCalls().some((c) => c.method === 'POST'));
});

test('missing Supabase config returns 503 without storing anything', async () => {
  delete process.env.SUPABASE_URL;
  const r = await run(submit, { body: review() });
  assert.equal(r.code, 503);
  assert.equal(calls.length, 0);
});

test('Supabase failure returns 502', async () => {
  db['POST billwise_reviews'] = [500, { message: 'boom' }];
  const r = await run(submit, { body: review() });
  assert.equal(r.code, 502);
  assert.equal(emails().length, 0);
});

/* ---------- GET /api/reviews ---------- */

test('public list asks only for approved reviews and hides private fields', async () => {
  db['GET billwise_reviews'] = [200, [{ name: 'Pat Doe', practice_name: null, role: 'Physician', rating: 4, message: 'Great team to work with on billing.', created_at: '2026-12-01T10:00:00Z' }]];
  const r = await run(list, { method: 'GET' });
  assert.equal(r.code, 200);
  const q = supabaseCalls()[0].url;
  assert.match(q, /approved=eq\.true/);
  assert.ok(!/ip_hash|[,=]id[,&]/.test(q), q);
  assert.deepEqual(r.body.reviews[0], { name: 'Pat Doe', practiceName: '', role: 'Physician', rating: 4, message: 'Great team to work with on billing.', date: '2026-12-01T10:00:00Z' });
  assert.match(r.headers['Cache-Control'], /s-maxage=60/);
});

test('public list is empty (not an error) before Supabase is configured', async () => {
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await run(list, { method: 'GET' });
  assert.equal(r.code, 200);
  assert.deepEqual(r.body.reviews, []);
});

/* ---------- /api/admin/reviews ---------- */

const auth = (pw = 'correct horse battery staple') => ({ authorization: `Bearer ${pw}` });

test('admin rejects a missing or wrong password', async () => {
  assert.equal((await run(admin, { method: 'GET' })).code, 401);
  assert.equal((await run(admin, { method: 'GET', headers: auth('wrong') })).code, 401);
  assert.equal(calls.length, 0);
});

test('admin is disabled when ADMIN_PASSWORD is not set', async () => {
  delete process.env.ADMIN_PASSWORD;
  assert.equal((await run(admin, { method: 'GET', headers: auth('') })).code, 503);
});

test('admin locks out an IP after 10 wrong passwords', async () => {
  const headers = { 'x-forwarded-for': '10.9.9.9', ...auth('nope') };
  for (let i = 0; i < 10; i++) assert.equal((await run(admin, { method: 'GET', headers })).code, 401);
  assert.equal((await run(admin, { method: 'GET', headers: { ...headers, ...auth() } })).code, 429);
});

test('admin lists all reviews, pending and approved', async () => {
  db['GET billwise_reviews'] = [200, [{ id: ID, approved: false }, { id: ID, approved: true }]];
  const r = await run(admin, { method: 'GET', headers: auth() });
  assert.equal(r.code, 200);
  assert.equal(r.body.reviews.length, 2);
  assert.ok(!/approved=eq/.test(supabaseCalls()[0].url));
});

test('admin approves, hides and deletes by id', async () => {
  db[`PATCH billwise_reviews?id=eq.${ID}`] = [200, [{ id: ID }]];
  db[`DELETE billwise_reviews?id=eq.${ID}`] = [200, [{ id: ID }]];
  assert.equal((await run(admin, { headers: auth(), body: { action: 'approve', id: ID } })).code, 200);
  assert.deepEqual(supabaseCalls().at(-1).body, { approved: true });
  assert.equal((await run(admin, { headers: auth(), body: { action: 'unapprove', id: ID } })).code, 200);
  assert.deepEqual(supabaseCalls().at(-1).body, { approved: false });
  assert.equal((await run(admin, { headers: auth(), body: { action: 'delete', id: ID } })).code, 200);
  assert.equal(supabaseCalls().at(-1).method, 'DELETE');
});

test('admin rejects bad ids and unknown actions, and 404s a missing review', async () => {
  assert.equal((await run(admin, { headers: auth(), body: { action: 'approve', id: '1 or 1=1' } })).code, 400);
  assert.equal((await run(admin, { headers: auth(), body: { action: 'publish', id: ID } })).code, 400);
  db[`PATCH billwise_reviews?id=eq.${ID}`] = [200, []];
  assert.equal((await run(admin, { headers: auth(), body: { action: 'approve', id: ID } })).code, 404);
});
