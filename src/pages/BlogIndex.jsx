import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import useSEO from '../hooks/useSEO.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import PageHero from '../components/layout/PageHero.jsx';
import { CtaBand } from '../components/content/ContentBlocks.jsx';
import { posts } from '../content/index.js';

export const formatDate = (d) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export const readingTime = (words) => `${Math.max(1, Math.round(words / 220))} min read`;

/** /blog — list of articles from src/content/blog/*.md */
export default function BlogIndex() {
  useSEO({
    title: 'Medical Billing Blog',
    path: '/blog',
    description: 'Practical articles from Billwise LLC on medical billing, claim denials, credentialing and A/R follow-up for doctors, hospitals and clinics.',
    noindex: posts.length === 0, // keep an empty blog out of search results until the first article is published
  });
  return (
    <PageTransition>
      <PageHero eyebrow="Blog" title="Medical billing, explained." accent={['explained.']} intro="Practical notes on claims, denials, credentialing and follow-up for practices and their billing teams." />
      <div className="container-x py-16 sm:py-24">
        {posts.length ? (
          <ul className="grid gap-5 md:grid-cols-2">
            {posts.map((p) => (
              <li key={p.slug}>
                <article className="flex h-full flex-col rounded-3xl border border-mist-200 bg-white p-7 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-royal-200 hover:shadow-lift">
                  <p className="flex flex-wrap items-center gap-2 text-sm text-mist-500">
                    <time dateTime={p.date}>{formatDate(p.date)}</time>
                    <span aria-hidden>·</span> {readingTime(p.doc.words)}
                    {p.draft && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">Draft</span>}
                  </p>
                  <h2 className="mt-3 text-xl font-bold leading-snug">
                    <Link to={`/blog/${p.slug}`} className="hover:text-royal-700">{p.title}</Link>
                  </h2>
                  <p className="mt-3 flex-1 leading-relaxed text-mist-600">{p.description}</p>
                  <Link to={`/blog/${p.slug}`} className="group mt-6 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-royal-700">
                    Read the article<span className="sr-only">: {p.title}</span> <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mx-auto max-w-xl rounded-3xl border border-mist-200 bg-white px-6 py-12 text-center text-mist-600 shadow-soft">
            New articles are on the way. In the meantime, see our <Link to="/services" className="font-semibold text-royal-700 underline underline-offset-4">medical billing services</Link>.
          </p>
        )}
        <div className="mt-20"><CtaBand /></div>
      </div>
    </PageTransition>
  );
}
