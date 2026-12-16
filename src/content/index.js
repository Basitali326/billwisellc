/**
 * Loads the Markdown content files at build time.
 *
 *   src/content/services/<slug>.md   – one per service in src/config/services.js
 *   src/content/locations/<id>.md    – office location pages
 *   src/content/blog/<slug>.md       – blog articles; add a file to publish a new post
 *
 * Blog posts with "draft: true" in their front matter are shown by `npm run dev` (with a Draft
 * badge) but left out of the production build, the sitemap and the blog list. To preview drafts
 * in a production build, run: VITE_SHOW_DRAFTS=1 npm run build
 */
import { parseDoc, list } from '../lib/markdown.jsx';

export const SHOW_DRAFTS = import.meta.env.DEV || import.meta.env.VITE_SHOW_DRAFTS === '1';

const load = (files) =>
  Object.fromEntries(Object.entries(files).map(([file, raw]) => [file.split('/').pop().replace(/\.md$/, ''), parseDoc(raw)]));

const serviceFiles = import.meta.glob('./services/*.md', { query: '?raw', import: 'default', eager: true });
const locationFiles = import.meta.glob('./locations/*.md', { query: '?raw', import: 'default', eager: true });
const blogFiles = import.meta.glob('./blog/*.md', { query: '?raw', import: 'default', eager: true });

/** slug → { meta: { seoTitle, description, related }, blocks, faqs } */
export const serviceDocs = load(serviceFiles);

/** id → { meta: { path, state, office, seoTitle, title, description }, blocks } */
export const locationDocs = load(locationFiles);
export const locations = Object.entries(locationDocs).map(([id, doc]) => ({ id, ...doc.meta, doc }));

/** Published posts (plus drafts in dev), newest first. */
export const posts = Object.entries(load(blogFiles))
  .map(([slug, doc]) => ({ slug, ...doc.meta, services: list(doc.meta.services), doc }))
  .filter((p) => SHOW_DRAFTS || !p.draft)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)));

export const getPost = (slug) => posts.find((p) => p.slug === slug);
