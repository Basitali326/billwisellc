import { createContext, useContext, useEffect } from 'react';
import { site } from '../config/site.js';

/**
 * During prerendering (scripts/prerender.js) a collector object is provided here and
 * useSEO writes the page's tags into it, so they end up in the static HTML.
 * In the browser there is no collector and useSEO updates <head> after navigation.
 */
export const SeoContext = createContext(null);

export const DEFAULT_TITLE = `${site.name} | Medical Billing for Doctors & Clinics`;

/** Full title for a page: "Page | Billwise LLC", or the default title for the home page. */
export const fullTitle = (title) => (title ? `${title} | ${site.name}` : DEFAULT_TITLE);

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

/**
 * Per-page title, description, canonical, Open Graph tags and optional page JSON-LD.
 *   title    – shown as "title | Billwise LLC" (omit on the home page)
 *   seoTitle – exact full title instead, e.g. a search phrase that already names the brand or doesn't need it
 *   jsonLd   – extra structured data for this page only (e.g. FAQPage)
 *   noindex  – keep this page out of search results
 */
export default function useSEO({ title, seoTitle, description = site.description, path = '/', jsonLd, noindex = false }) {
  const full = seoTitle || fullTitle(title);
  const collector = useContext(SeoContext);
  if (collector) Object.assign(collector, { title: full, description, path, jsonLd, noindex });

  useEffect(() => {
    const url = site.url + path;
    document.title = full;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', url);
    setMeta('name', 'twitter:title', full);
    setMeta('name', 'twitter:description', description);
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
    link.href = url;
    document.head.querySelectorAll('meta[name="robots"][data-seo]').forEach((m) => m.remove());
    if (noindex) {
      const m = document.createElement('meta');
      m.name = 'robots'; m.content = 'noindex, nofollow'; m.dataset.seo = '';
      document.head.appendChild(m);
    }
    // Page-specific JSON-LD: replace whatever the previous page had.
    document.head.querySelectorAll('script[data-page-ld]').forEach((s) => s.remove());
    for (const data of [].concat(jsonLd || [])) {
      const s = document.createElement('script');
      s.type = 'application/ld+json'; s.dataset.pageLd = '';
      s.textContent = JSON.stringify(data);
      document.head.appendChild(s);
    }
  }, [full, description, path, jsonLd, noindex]);
}
