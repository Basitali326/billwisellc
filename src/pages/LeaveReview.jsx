import { Link } from 'react-router-dom';
import { Mail, ShieldCheck, Star } from 'lucide-react';
import useSEO from '../hooks/useSEO.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import PageHero from '../components/layout/PageHero.jsx';
import ReviewForm from '../components/form/ReviewForm.jsx';
import { Reveal } from '../components/ui/Reveal.jsx';

const steps = [
  { icon: Star, t: 'Share your experience', d: 'Give a star rating and a few words about working with us.' },
  { icon: Mail, t: 'We receive it privately', d: 'Your review is sent to our team. Nothing appears on the site automatically.' },
  { icon: ShieldCheck, t: 'It appears after approval', d: 'Once approved, your review is shown in the client reviews on our home page.' },
];

export default function LeaveReview() {
  useSEO({ title: 'Leave a Review', path: '/leave-a-review', description: 'Worked with Billwise LLC? Share your experience. Our team checks every review before it appears on the website.' });
  return (
    <PageTransition>
      <PageHero eyebrow="Leave a Review" title="Tell us how we did." accent={['did.']} intro="Your feedback helps us improve and helps other practices know what to expect." />
      <section className="relative py-16 sm:py-24">
        <div className="container-x grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-14">
          <Reveal y={40}><ReviewForm /></Reveal>
          <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
            <Reveal delay={0.15}>
              <div className="rounded-3xl border border-mist-200 bg-white p-7 shadow-soft">
                <h2 className="text-lg font-bold">How reviews work</h2>
                <ol className="mt-6 space-y-6">
                  {steps.map((n, i) => (
                    <li key={n.t} className="relative flex gap-4">
                      {i < steps.length - 1 && <span aria-hidden className="absolute left-5 top-11 h-[calc(100%-1rem)] w-px bg-mist-200" />}
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-royal-50 text-royal-700"><n.icon className="h-5 w-5" aria-hidden /></span>
                      <div>
                        <p className="font-semibold text-navy-900">{n.t}</p>
                        <p className="mt-1 text-sm leading-relaxed text-mist-500">{n.d}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </Reveal>
            <Reveal delay={0.25}>
              <p className="px-2 text-sm text-mist-500">
                Have a billing question instead? <Link to="/submit-request" className="font-semibold text-royal-700 underline underline-offset-4">Submit a request</Link>
              </p>
            </Reveal>
          </aside>
        </div>
      </section>
    </PageTransition>
  );
}
