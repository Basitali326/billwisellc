import { useMemo } from 'react';
import { MapPin, Phone, Mail } from 'lucide-react';
import useSEO from '../hooks/useSEO.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import PageHero from '../components/layout/PageHero.jsx';
import Button from '../components/ui/Button.jsx';
import { RelatedServices, CtaBand } from '../components/content/ContentBlocks.jsx';
import { Markdown, FaqList, faqJsonLd, list } from '../lib/markdown.jsx';
import { site } from '../config/site.js';
import { breadcrumbJsonLd } from '../config/schema.js';
import { locations } from '../content/index.js';
import NotFound from './NotFound.jsx';

/** /medical-billing-<state> — one page per real office; text lives in src/content/locations/<id>.md */
export default function LocationPage({ id }) {
  const loc = locations.find((l) => l.id === id);
  const office = loc && site.locations.find((o) => o.region === loc.region);
  if (!loc || !office) return <NotFound />;
  return <LocationView loc={loc} office={office} />;
}

function LocationView({ loc, office }) {
  const crumbs = [{ name: 'Home', path: '/' }, { name: loc.title, path: loc.path }];
  const jsonLd = useMemo(() => [breadcrumbJsonLd(crumbs), ...(loc.doc.faqs.length ? [faqJsonLd(loc.doc.faqs)] : [])], [loc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useSEO({ seoTitle: loc.seoTitle, description: loc.description, path: loc.path, jsonLd });

  return (
    <PageTransition>
      <PageHero breadcrumbs={crumbs} eyebrow={`${office.city}, ${office.region} Office`} title={loc.title} intro={loc.intro} />
      <div className="container-x py-16 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_20rem] lg:gap-16">
          <article className="prose-content min-w-0">
            <Markdown blocks={loc.doc.blocks} />
          </article>
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-3xl border border-mist-200 bg-white p-7 shadow-soft">
              <h2 className="text-lg font-bold">{office.label}</h2>
              <ul className="mt-5 space-y-4 text-sm">
                <li>
                  <a href={office.mapHref} target="_blank" rel="noopener noreferrer" className="group flex gap-3 text-navy-900 hover:text-royal-700">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-royal-600" aria-hidden />
                    <address className="not-italic">{office.street}<br />{office.city}, {office.region} {office.postalCode}</address>
                  </a>
                </li>
                <li>
                  <a href={site.phoneHref} className="flex gap-3 text-navy-900 hover:text-royal-700"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-royal-600" aria-hidden />{site.phone}</a>
                </li>
                <li>
                  <a href={`mailto:${site.email}`} className="flex gap-3 break-all text-navy-900 hover:text-royal-700"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-royal-600" aria-hidden />{site.email}</a>
                </li>
              </ul>
              <Button to="/services" variant="light" className="mt-7 w-full" arrow>View all services</Button>
            </div>
          </aside>
        </div>

        {loc.doc.faqs.length > 0 && (
          <section className="mt-20 max-w-3xl" aria-labelledby="location-faq">
            <h2 id="location-faq" className="mb-6 text-2xl font-bold sm:text-3xl">Frequently asked questions</h2>
            <FaqList faqs={loc.doc.faqs} />
          </section>
        )}

        <div className="mt-20">
          <RelatedServices slugs={list(loc.related)} title="Services we provide" />
        </div>

        <div className="mt-20">
          <CtaBand title={`Medical billing help in ${loc.state}`} />
        </div>
      </div>
    </PageTransition>
  );
}
