import useSEO from '../hooks/useSEO.js';
import { faqs } from '../config/faqs.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import Hero from '../components/home/Hero.jsx';
import IntroVideo from '../components/home/IntroVideo.jsx';
import Marquee from '../components/home/Marquee.jsx';
import Intro from '../components/home/Intro.jsx';
import ServicesOverview from '../components/home/ServicesOverview.jsx';
import WhyChoose from '../components/home/WhyChoose.jsx';
import Process from '../components/home/Process.jsx';
import Reviews from '../components/home/Reviews.jsx';
import FAQ from '../components/home/FAQ.jsx';
import FinalCTA from '../components/home/FinalCTA.jsx';

// FAQPage structured data: only on this page, because this is where the FAQs are shown.
const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
};

export default function Home() {
  useSEO({
    path: '/',
    description: 'Billwise LLC handles medical billing for doctors, hospitals and clinics: claims, coding support, denials, A/R follow-up, payment posting and credentialing.',
    jsonLd: faqJsonLd,
  });
  return (
    <PageTransition>
      <Hero />
      <IntroVideo />
      <Marquee />
      <Intro />
      <ServicesOverview />
      <WhyChoose />
      <Process />
      <Reviews />
      <FAQ />
      <FinalCTA />
    </PageTransition>
  );
}
