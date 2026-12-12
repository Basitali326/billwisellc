import { useCallback, useEffect, useState } from 'react';
import { Lock, LogOut, RefreshCw, Star, Check, EyeOff, Trash2, Loader2 } from 'lucide-react';
import useSEO from '../hooks/useSEO.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import PageHero from '../components/layout/PageHero.jsx';
import { TextField, ServerError } from '../components/form/Fields.jsx';
import Button from '../components/ui/Button.jsx';

const KEY = 'bw-admin-pw';
const store = {
  get: () => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } },
  set: (v) => { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch { /* private mode */ } },
};
const FILTERS = [
  { id: 'pending', label: 'Pending', test: (r) => !r.approved },
  { id: 'approved', label: 'Approved', test: (r) => r.approved },
  { id: 'all', label: 'All', test: () => true },
];
const fmt = (d) => new Date(d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

/** /admin/reviews — approve, hide or delete client reviews. Protected by ADMIN_PASSWORD on the server. */
export default function AdminReviews() {
  useSEO({ title: 'Review Admin', path: '/admin/reviews', description: 'Review moderation.' });
  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots'; m.content = 'noindex, nofollow';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  const [password, setPassword] = useState(store.get);
  const [input, setInput] = useState('');
  const [reviews, setReviews] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('pending');
  const [busy, setBusy] = useState('');

  const call = useCallback(async (pw, method = 'GET', body) => {
    const res = await fetch('/api/admin/reviews', {
      method,
      headers: { Authorization: `Bearer ${pw}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 401) { store.set(''); setPassword(''); setReviews(null); }
    if (!res.ok || !json.ok) throw new Error(json.error || 'Something went wrong. Please try again.');
    return json;
  }, []);

  const load = useCallback(async (pw) => {
    setLoading(true); setError('');
    try {
      const json = await call(pw);
      setReviews(json.reviews);
      store.set(pw); setPassword(pw);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [call]);

  useEffect(() => { if (password) load(password); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function act(review, action) {
    if (action === 'delete' && !window.confirm(`Delete the review from ${review.name}? This can't be undone.`)) return;
    setBusy(review.id); setError('');
    try {
      await call(password, 'POST', { action, id: review.id });
      setReviews((list) => action === 'delete'
        ? list.filter((r) => r.id !== review.id)
        : list.map((r) => (r.id === review.id ? { ...r, approved: action === 'approve' } : r)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  const logout = () => { store.set(''); setPassword(''); setReviews(null); setInput(''); };
  const shown = (reviews || []).filter(FILTERS.find((f) => f.id === filter).test);

  return (
    <PageTransition>
      <PageHero eyebrow="Admin" title="Client reviews." accent={['reviews.']} intro="Approve reviews to show them on the home page, hide approved ones, or delete them." />
      <section className="bg-mist-50 py-16 sm:py-24">
        <div className="container-x max-w-4xl">
          {!reviews ? (
            <form
              onSubmit={(e) => { e.preventDefault(); if (input) load(input); }}
              className="mx-auto max-w-md overflow-hidden rounded-[2rem] border border-mist-200 bg-white shadow-lift"
            >
              <div aria-hidden className="h-1.5 bg-gradient-to-r from-royal-700 via-royal-500 to-royal-300" />
              <div className="space-y-5 p-6 sm:p-10">
                <h2 className="text-2xl font-bold">Sign in</h2>
                <TextField name="admin-password" type="password" label="Admin password" required icon={Lock} autoComplete="current-password" value={input} onChange={(e) => setInput(e.target.value)} />
                <ServerError show={!!error} message={error} />
                <Button type="submit" disabled={loading || !input} className="w-full">
                  {loading ? (<><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking…</>) : 'Sign in'}
                </Button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-1 rounded-2xl border border-mist-200 bg-white p-1" role="tablist">
                  {FILTERS.map((f) => {
                    const n = reviews.filter(f.test).length;
                    const active = filter === f.id;
                    return (
                      <button key={f.id} type="button" role="tab" aria-selected={active} onClick={() => setFilter(f.id)}
                        className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${active ? 'bg-navy-900 text-white' : 'text-mist-500 hover:text-navy-900'}`}>
                        {f.label} <span className={active ? 'text-mist-300' : 'text-mist-400'}>({n})</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="light" onClick={() => load(password)} disabled={loading} className="flex-1 !px-5 !py-2.5 text-sm">
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden /> Refresh
                  </Button>
                  <Button type="button" variant="light" onClick={logout} className="flex-1 !px-5 !py-2.5 text-sm">
                    <LogOut className="h-4 w-4" aria-hidden /> Sign out
                  </Button>
                </div>
              </div>

              {error && <div className="mt-6"><ServerError show message={error} /></div>}

              <div className="mt-6 space-y-3">
                {!shown.length && (
                  <p className="rounded-2xl border border-mist-200 bg-white px-6 py-10 text-center text-mist-500 shadow-soft">
                    {filter === 'pending' ? 'No reviews waiting for approval.' : 'No reviews here yet.'}
                  </p>
                )}
                {shown.map((r) => (
                  <article key={r.id} className={`rounded-2xl border bg-white px-6 py-5 shadow-soft ${r.approved ? 'border-mist-200' : 'border-amber-200'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex gap-0.5" role="img" aria-label={`Rated ${r.rating} out of 5`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} aria-hidden className={`h-4 w-4 ${n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-mist-200'}`} />
                        ))}
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${r.approved ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                        {r.approved ? 'Approved, on the website' : 'Pending'}
                      </span>
                    </div>
                    <p className="mt-3 whitespace-pre-line break-words leading-relaxed text-navy-900">{r.message}</p>
                    <p className="mt-4 text-sm text-mist-500">
                      <span className="font-semibold text-navy-900">{r.name}</span>
                      {[r.role, r.practice_name].filter(Boolean).map((v) => ` · ${v}`).join('')}
                      <span className="block sm:inline"><span className="hidden sm:inline"> · </span>{fmt(r.created_at)}</span>
                    </p>
                    <div className="mt-5 flex flex-col gap-2 border-t border-mist-200 pt-4 sm:flex-row">
                      {r.approved ? (
                        <Button type="button" variant="light" disabled={busy === r.id} onClick={() => act(r, 'unapprove')} className="!px-5 !py-2.5 text-sm">
                          <EyeOff className="h-4 w-4" aria-hidden /> Hide from website
                        </Button>
                      ) : (
                        <Button type="button" disabled={busy === r.id} onClick={() => act(r, 'approve')} className="!px-5 !py-2.5 text-sm">
                          <Check className="h-4 w-4" aria-hidden /> Approve
                        </Button>
                      )}
                      <Button type="button" variant="light" disabled={busy === r.id} onClick={() => act(r, 'delete')} className="!px-5 !py-2.5 text-sm !text-red-700 hover:!ring-red-200">
                        <Trash2 className="h-4 w-4" aria-hidden /> Delete
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </PageTransition>
  );
}
