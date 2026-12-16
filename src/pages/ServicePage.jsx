import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import useSEO from '../hooks/useSEO.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import PageHero from '../components/layout/PageHero.jsx';
import Button from '../components/ui/Button.jsx';
import { RelatedServices, CtaBand } from '../components/content/ContentBlocks.jsx';
import { Markdown, FaqList, faqJsonLd, list } from '../lib/markdown.jsx';
import { services, serviceCategories } from '../config/services.js';
import { serviceDocs } from '../content/index.js';
import { ORG_ID, absUrl, breadcrumbJsonLd } from '../config/schema.js';
import NotFound from './NotFound.jsx';

/** /services/:slug — one page per service; text lives in src/content/services/<slug>.md */
export default function ServicePage() {
  const { slug } = useParams();
  const service = services.find((s) => s.slug === slug);
  const doc = serviceDocs[slug];
  if (!service || !doc) return <NotFound />;
  return <ServiceView service={service} doc={doc} />;
}

function ServiceView({ service, doc }) {
  const path = `/services/${service.slug}`;
  const category = serviceCategories.find((c) => c.id === service.category);
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Services', path: '/services' }, { name: service.title, path }];
  const jsonLd = useMemo(() => [
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: service.title,
      serviceType: service.title,
      description: doc.meta.description,
      url: absUrl(path),
      provider: { '@id': ORG_ID },
      areaServed: { '@type': 'Country', name: 'United States' },
    },
    breadcrumbJsonLd(crumbs),
    ...(doc.faqs.length ? [faqJsonLd(doc.faqs)] : []),
  ], [service.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  useSEO({ seoTitle: doc.meta.seoTitle, description: doc.meta.description, path, jsonLd });

  return (
    <PageTransition>
      <PageHero breadcrumbs={crumbs} eyebrow={category?.title || 'Our Services'} title={service.title} intro={service.summary} />
      <div className="container-x py-16 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_20rem] lg:gap-16">
          <article className="prose-content min-w-0">
            <Markdown blocks={doc.blocks} />
          </article>
          <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-3xl border border-mist-200 bg-white p-7 shadow-soft">
              <h2 className="text-lg font-bold">What’s included</h2>
              <ul className="mt-5 space-y-3">
                {service.details.map((d) => (
                  <li key={d} className="flex gap-3 text-sm text-navy-900">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-royal-50 text-royal-700"><Check className="h-3 w-3" strokeWidth={3} aria-hidden /></span>
                    {d}
                  </li>
                ))}
              </ul>
              <Button to={`/submit-request?service=${service.slug}`} className="mt-7 w-full" arrow>Request this service</Button>
            </div>
          </aside>
        </div>

        {doc.faqs.length > 0 && (
          <section className="mt-20 max-w-3xl" aria-labelledby="service-faq">
            <h2 id="service-faq" className="mb-6 text-2xl font-bold sm:text-3xl">Frequently asked questions</h2>
            <FaqList faqs={doc.faqs} />
          </section>
        )}

        <div className="mt-20">
          <CtaBand title={`Ready to talk about ${service.title}?`} />
        </div>

        <div className="mt-20">
          <RelatedServices slugs={list(doc.meta.related)} />
        </div>
      </div>
    </PageTransition>
  );
}
