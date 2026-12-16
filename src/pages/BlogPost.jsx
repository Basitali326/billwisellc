import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import useSEO from '../hooks/useSEO.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import PageHero from '../components/layout/PageHero.jsx';
import { RelatedServices, CtaBand } from '../components/content/ContentBlocks.jsx';
import { Markdown } from '../lib/markdown.jsx';
import { site } from '../config/site.js';
import { ORG_ID, absUrl, breadcrumbJsonLd } from '../config/schema.js';
import { getPost } from '../content/index.js';
import { formatDate, readingTime } from './BlogIndex.jsx';
import NotFound from './NotFound.jsx';

/** /blog/:slug — one article from src/content/blog/<slug>.md */
export default function BlogPost() {
  const { slug } = useParams();
  const post = getPost(slug);
  if (!post) return <NotFound />;
  return <PostView post={post} />;
}

function PostView({ post }) {
  const path = `/blog/${post.slug}`;
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Blog', path: '/blog' }, { name: post.title, path }];
  const jsonLd = useMemo(() => [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description: post.description,
      datePublished: post.date,
      dateModified: post.updated || post.date,
      author: { '@type': 'Organization', name: site.name, url: `${site.url}/` },
      publisher: { '@id': ORG_ID },
      mainEntityOfPage: absUrl(path),
      image: `${site.url}/og-image.png`,
    },
    breadcrumbJsonLd(crumbs),
  ], [post.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  useSEO({ seoTitle: post.seoTitle, title: post.title, description: post.description, path, jsonLd, noindex: !!post.draft });

  return (
    <PageTransition>
      <PageHero breadcrumbs={crumbs} eyebrow="Blog" title={post.title} intro={post.description}>
        <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-mist-300">
          <span>By {site.name}</span>
          <span aria-hidden>·</span>
          <time dateTime={post.date}>{formatDate(post.date)}</time>
          <span aria-hidden>·</span>
          <span>{readingTime(post.doc.words)}</span>
          {post.draft && <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-semibold text-amber-200">Draft: not published</span>}
        </p>
      </PageHero>
      <div className="container-x py-16 sm:py-24">
        <article className="prose-content mx-auto max-w-3xl">
          <Markdown blocks={post.doc.blocks} />
        </article>

        {post.services.length > 0 && (
          <aside className="mx-auto mt-16 max-w-5xl rounded-3xl bg-mist-50 p-6 sm:p-10" aria-label="Related services">
            <RelatedServices slugs={post.services} title="Related services" />
          </aside>
        )}

        <div className="mx-auto mt-16 max-w-5xl">
          <CtaBand title="Want a second pair of eyes on your billing?" />
        </div>
      </div>
    </PageTransition>
  );
}
