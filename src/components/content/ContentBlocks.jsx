import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { getIcon } from '../../lib/icons.js';
import { services } from '../../config/services.js';
import { site } from '../../config/site.js';
import Button from '../ui/Button.jsx';

/** Cards linking to service pages, by slug. */
export function RelatedServices({ slugs, title = 'Related services', headingLevel = 'h2' }) {
  const list = slugs.map((s) => services.find((x) => x.slug === s)).filter(Boolean);
  if (!list.length) return null;
  const H = headingLevel;
  return (
    <div>
      <H className="text-xl font-bold sm:text-2xl">{title}</H>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((s) => {
          const Icon = getIcon(s.icon);
          return (
            <li key={s.slug}>
              <Link to={`/services/${s.slug}`} className="group flex h-full items-start gap-4 rounded-2xl border border-mist-200 bg-white p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-royal-200 hover:shadow-lift">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-royal-50 text-royal-700 transition-colors group-hover:bg-royal-600 group-hover:text-white"><Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden /></span>
                <span className="flex-1">
                  <span className="flex items-center gap-1 font-semibold text-navy-900">{s.title} <ArrowUpRight className="h-4 w-4 shrink-0 text-mist-400 transition-colors group-hover:text-royal-600" aria-hidden /></span>
                  <span className="mt-1 block text-sm leading-relaxed text-mist-500">{s.summary}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Closing call to action to /submit-request. */
export function CtaBand({ title = 'Talk to us about your billing', text }) {
  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-navy-900 px-6 py-12 text-center text-white sm:px-12">
      <div aria-hidden className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-royal-500/30 blur-3xl" />
      <h2 className="relative text-2xl font-bold text-white sm:text-3xl">{title}</h2>
      <p className="relative mx-auto mt-3 max-w-xl leading-relaxed text-mist-300">
        {text || 'Tell us about your practice and what you need help with. Our team will review it and follow up.'}
      </p>
      <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Button to="/submit-request" arrow>Submit a Request</Button>
        <Button href={site.phoneHref} variant="ghostDark">Call {site.phone}</Button>
      </div>
    </div>
  );
}
