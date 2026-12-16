import { Link } from 'react-router-dom';
import useSEO from '../hooks/useSEO.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import PageHero from '../components/layout/PageHero.jsx';
import ServiceList from '../components/services/ServiceList.jsx';

const inline = 'font-medium text-royal-700 underline decoration-royal-200 underline-offset-4 hover:decoration-royal-600';

export default function Services() {
  useSEO({ title: 'Medical Billing & Credentialing Services', path: '/services', description: 'Claims submission, coding support, denials, A/R follow-up, eligibility checks, payment posting, credentialing and payer enrollment for medical practices.' });
  return (
    <PageTransition>
      <PageHero eyebrow="Our Services" title="What we offer." accent={['offer.']} intro="Billing and credentialing services for doctors, hospitals and clinics. Use one or combine several." />
      <div className="container-x py-16 sm:py-24">
        <ServiceList />
        <p className="mx-auto mt-16 max-w-2xl text-center leading-relaxed text-mist-600">
          We support practices from our offices in{' '}
          <Link to="/medical-billing-oregon" className={inline}>Tigard, Oregon</Link> and{' '}
          <Link to="/medical-billing-colorado" className={inline}>Boulder, Colorado</Link>. For more on billing topics, visit our{' '}
          <Link to="/blog" className={inline}>medical billing blog</Link>.
        </p>
      </div>
    </PageTransition>
  );
}
