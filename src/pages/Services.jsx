import useSEO from '../hooks/useSEO.js';
import PageTransition from '../components/layout/PageTransition.jsx';
import PageHero from '../components/layout/PageHero.jsx';
import ServiceList from '../components/services/ServiceList.jsx';

export default function Services() {
  useSEO({ title: 'Medical Billing & Credentialing Services', path: '/services', description: 'Claims submission, coding support, denials, A/R follow-up, eligibility checks, payment posting, credentialing and payer enrollment for medical practices.' });
  return (
    <PageTransition>
      <PageHero eyebrow="Our Services" title="What we offer." accent={['offer.']} intro="Billing and credentialing services for doctors, hospitals and clinics. Use one or combine several." />
      <div className="container-x py-16 sm:py-24">
        <ServiceList />
      </div>
    </PageTransition>
  );
}
