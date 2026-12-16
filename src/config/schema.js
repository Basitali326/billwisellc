// Shared structured-data (JSON-LD) helpers. The site-wide ProfessionalService entry itself is
// written by scripts/prerender.js; pages refer to it by ORG_ID.
import { site } from './site.js';

export const ORG_ID = `${site.url}/#organization`;
export const absUrl = (path) => `${site.url}${path === '/' ? '/' : path}`;

/** BreadcrumbList from [{ name, path }], Home first. Matches the visible breadcrumb trail. */
export const breadcrumbJsonLd = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absUrl(it.path) })),
});
