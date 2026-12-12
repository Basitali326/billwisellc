import { useEffect, useState } from 'react';
import { Star, MessageSquareQuote } from 'lucide-react';
import SectionHeading from '../ui/SectionHeading.jsx';
import { Reveal } from '../ui/Reveal.jsx';
import Button from '../ui/Button.jsx';

/**
 * "What Our Clients Say": approved reviews from /api/reviews, laid out like the FAQ.
 * Always shown. With no approved reviews (or if they can't be loaded) it shows an
 * invitation card instead. Never shows placeholder reviews.
 */
export default function Reviews() {
  const [reviews, setReviews] = useState(null); // null = still loading

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/reviews', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setReviews(Array.isArray(json?.reviews) ? json.reviews : []))
      .catch((e) => { if (e.name !== 'AbortError') setReviews([]); });
    return () => ctrl.abort();
  }, []);

  return (
    <section className="bg-white py-24 sm:py-32">
      <div className="container-x grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading align="left" eyebrow="Client Reviews" title="What Our Clients Say." accent={['Clients', 'Say.']} intro="Feedback from the practices and clinics we work with." />
        </div>

        {/* Reserve space while loading so the page doesn't jump. */}
        {reviews === null ? (
          <div aria-hidden className="min-h-[16rem]" />
        ) : reviews.length ? (
          <div>
            <div className="space-y-3">
              {reviews.map((r, i) => (
                <Reveal key={`${r.name}-${r.date}`} delay={Math.min(i, 6) * 0.05}>
                  <figure className="rounded-2xl border border-mist-200 bg-white px-6 py-5 shadow-soft">
                    <div className="flex gap-0.5" role="img" aria-label={`Rated ${r.rating} out of 5`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} aria-hidden className={`h-4 w-4 ${n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-mist-200'}`} />
                      ))}
                    </div>
                    <blockquote className="mt-3 whitespace-pre-line break-words leading-relaxed text-mist-500">“{r.message}”</blockquote>
                    <figcaption className="mt-4">
                      <span className="font-display font-semibold text-navy-900">{r.name}</span>
                      {(r.role || r.practiceName) && (
                        <span className="block text-sm text-mist-500 sm:inline"><span className="hidden sm:inline"> · </span>{[r.role, r.practiceName].filter(Boolean).join(', ')}</span>
                      )}
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
            <Reveal delay={0.1} className="mt-8"><Button to="/leave-a-review" variant="light" arrow>Leave a Review</Button></Reveal>
          </div>
        ) : (
          <Reveal>
            <div className="rounded-2xl border border-mist-200 bg-white px-6 py-10 text-center shadow-soft sm:px-12 sm:py-14">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-royal-50 text-royal-700">
                <MessageSquareQuote className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-6 text-2xl font-bold">Worked with us?</h3>
              <p className="mx-auto mt-3 max-w-md leading-relaxed text-mist-500">
                Share your experience with Billwise LLC. Your review helps other practices choose the right billing partner.
              </p>
              <Button to="/leave-a-review" arrow className="mt-8">Leave a Review</Button>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}
