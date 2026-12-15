import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import useSEO from '../hooks/useSEO.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import PageHero from '../components/layout/PageHero.jsx';
import ContactCards from '../components/ContactCards.jsx';
import ContactForm from '../components/form/ContactForm.jsx';
import { Reveal } from '../components/ui/Reveal.jsx';
import { site } from '../config/site.js';

export default function Contact() {
  useSEO({ title: 'Contact Us', path: '/contact', description: `Contact Billwise LLC: email ${site.email}, call ${site.phone}, or request a call back. Offices in Tigard, OR and Boulder, CO.` });
  return (
    <PageTransition>
      <PageHero eyebrow="Contact Us" title="Let’s talk." accent={['talk.']} intro="Reach us directly, or leave your details and we’ll get in touch." />
      <section className="relative py-16 sm:py-24">
        <div className="container-x grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <ContactCards />
            <Link to="/leave-a-review" className="group mt-5 flex items-center gap-4 rounded-3xl border border-mist-200 bg-white p-5 shadow-soft transition-all hover:border-royal-200 hover:shadow-lift">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-500"><Star className="h-5 w-5 fill-amber-400" aria-hidden /></span>
              <span>
                <span className="block font-semibold text-navy-900 group-hover:text-royal-700">Leave a review</span>
                <span className="block text-sm text-mist-500">Already a client? Tell us how we did.</span>
              </span>
            </Link>
          </aside>
          <Reveal delay={0.1}><ContactForm /></Reveal>
        </div>
      </section>
    </PageTransition>
  );
}
