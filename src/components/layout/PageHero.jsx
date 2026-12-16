import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { SplitText, ease } from '../ui/Reveal.jsx';

/** Visible breadcrumb trail; pass the same items to breadcrumbJsonLd() for the structured data. */
function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-mist-300">
        {items.map((it, i) => {
          const last = i === items.length - 1;
          return (
            <li key={it.path} className="flex items-center gap-1.5">
              {last ? (
                <span aria-current="page" className="text-white">{it.name}</span>
              ) : (
                <>
                  <Link to={it.path} className="underline-offset-4 hover:text-white hover:underline">{it.name}</Link>
                  <ChevronRight className="h-3.5 w-3.5 text-mist-400" aria-hidden />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Dark gradient header used by inner pages. `breadcrumbs`: [{ name, path }], Home first. */
export default function PageHero({ eyebrow, title, accent = [], intro, breadcrumbs, children }) {
  return (
    <section className="relative overflow-hidden bg-navy-950 pb-20 pt-36 text-white sm:pb-24 sm:pt-44">
      <div aria-hidden className="absolute inset-0 grid-bg-dark mask-fade" />
      <div aria-hidden className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-royal-600/30 blur-[120px] animate-drift" />
      <div aria-hidden className="absolute -right-32 top-10 h-[28rem] w-[28rem] rounded-full bg-royal-400/20 blur-[120px] animate-drift-slow" />
      <div className="container-x relative">
        {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
        <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="eyebrow-dark">
          <span className="h-1.5 w-1.5 rounded-full bg-royal-300" />
          {eyebrow}
        </motion.span>
        <h1 className="mt-6 max-w-4xl text-balance text-4xl font-bold leading-[1.05] text-white sm:text-5xl lg:text-6xl">
          <SplitText text={title} accent={accent} animateOnMount delay={0.1} className="[&_.accent]:text-royal-300" />
        </h1>
        {intro && (
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.45 }} className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-mist-300">
            {intro}
          </motion.p>
        )}
        {children}
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-royal-400/50 to-transparent" />
    </section>
  );
}
