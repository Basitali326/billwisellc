/**
 * Tiny Markdown reader for the content files in src/content (no dependencies, no raw HTML).
 *
 * Supported:
 *   ---                     front matter at the top: "key: value" lines
 *   ## Heading / ### Sub    headings (the page's single H1 comes from the layout, never from the file)
 *   paragraphs              lines separated by a blank line
 *   - item / 1. item        bullet and numbered lists
 *   **bold** and [text](/link)   inline formatting; links starting with "/" stay inside the site
 *
 * A section headed "## Frequently asked questions" is pulled out as FAQs: each "### Question"
 * followed by its answer paragraph(s). Pages render those separately and use them for FAQPage data.
 */
import { Fragment } from 'react';
import { Link } from 'react-router-dom';

const FAQ_HEADING = /^frequently asked questions$/i;

export function parseFrontMatter(raw) {
  const text = raw.replace(/\r\n?/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i < 1) continue;
    const key = line.slice(0, i).trim();
    let value = line.slice(i + 1).trim();
    if (/^"(.*)"$/.test(value)) value = value.slice(1, -1);
    else if (/^(true|false)$/.test(value)) value = value === 'true';
    meta[key] = value;
  }
  return { meta, body: text.slice(m[0].length) };
}

/** Comma-separated front matter value → trimmed array. */
export const list = (v) => (typeof v === 'string' && v ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);

function parseBlocks(body) {
  const blocks = [];
  const lines = body.split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = line.match(/^(#{2,3})\s+(.*)$/);
    if (h) { blocks.push({ type: h[1].length === 2 ? 'h2' : 'h3', text: h[2].trim() }); i++; continue; }
    if (/^- /.test(line) || /^\d+\.\s/.test(line)) {
      const ordered = /^\d+\.\s/.test(line);
      const items = [];
      while (i < lines.length && (ordered ? /^\d+\.\s/ : /^- /).test(lines[i])) {
        items.push(lines[i].replace(ordered ? /^\d+\.\s+/ : /^- /, '').trim());
        i++;
      }
      blocks.push({ type: ordered ? 'ol' : 'ul', items });
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^#{2,3}\s/.test(lines[i]) && !/^- /.test(lines[i]) && !/^\d+\.\s/.test(lines[i])) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: 'p', text: para.join(' ') });
  }
  return blocks;
}

/** Split off the FAQ section: returns { blocks, faqs: [{ q, a }] } with `a` as plain text. */
function extractFaqs(blocks) {
  const start = blocks.findIndex((b) => b.type === 'h2' && FAQ_HEADING.test(b.text));
  if (start === -1) return { blocks, faqs: [] };
  let end = blocks.findIndex((b, i) => i > start && b.type === 'h2');
  if (end === -1) end = blocks.length;
  const faqs = [];
  for (const b of blocks.slice(start + 1, end)) {
    if (b.type === 'h3') faqs.push({ q: b.text, a: [] });
    else if (faqs.length && b.type === 'p') faqs[faqs.length - 1].a.push(b.text);
  }
  return {
    blocks: [...blocks.slice(0, start), ...blocks.slice(end)],
    faqs: faqs.map((f) => ({ q: f.q, a: f.a.join(' ') })),
  };
}

/** Parse a content file into { meta, blocks, faqs, words }. */
export function parseDoc(raw) {
  const { meta, body } = parseFrontMatter(raw);
  const { blocks, faqs } = extractFaqs(parseBlocks(body));
  const words = body.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
  return { meta, blocks, faqs, words };
}

/** Plain text of inline Markdown (for JSON-LD and descriptions). */
export const plainText = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

/** Inline Markdown → React nodes. */
export function Inline({ text }) {
  const out = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) out.push(<strong key={k++}>{m[1]}</strong>);
    else if (m[3].startsWith('/')) out.push(<Link key={k++} to={m[3]}>{m[2]}</Link>);
    else out.push(<a key={k++} href={m[3]} rel="noopener noreferrer" target="_blank">{m[2]}</a>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

const slugify = (s) => plainText(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** Render parsed blocks. Wrap in `.prose-content` for styling. */
export function Markdown({ blocks }) {
  return (
    <>
      {blocks.map((b, i) => {
        if (b.type === 'h2') return <h2 key={i} id={slugify(b.text)}><Inline text={b.text} /></h2>;
        if (b.type === 'h3') return <h3 key={i}><Inline text={b.text} /></h3>;
        if (b.type === 'ul' || b.type === 'ol') {
          const L = b.type;
          return <L key={i}>{b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}</L>;
        }
        return <p key={i}><Inline text={b.text} /></p>;
      })}
    </>
  );
}

/** Visible FAQ list (always expanded, so it matches the FAQPage data exactly). */
export function FaqList({ faqs }) {
  return (
    <dl className="space-y-3">
      {faqs.map((f) => (
        <Fragment key={f.q}>
          <div className="rounded-2xl border border-mist-200 bg-white px-6 py-5 shadow-soft">
            <dt className="font-display text-lg font-semibold text-navy-900"><Inline text={f.q} /></dt>
            <dd className="mt-2 leading-relaxed text-mist-600"><Inline text={f.a} /></dd>
          </div>
        </Fragment>
      ))}
    </dl>
  );
}

export const faqJsonLd = (faqs) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: plainText(f.q), acceptedAnswer: { '@type': 'Answer', text: plainText(f.a) } })),
});
