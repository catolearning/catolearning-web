import LegalPage from '@/features/legal/components/LegalPage';
import SocialLinks from '@/features/legal/components/SocialLinks';
import { COMPANY, isFilledIn, whatsappLink } from '@/features/legal/lib/company';

export default function ContactView() {
  return (
    <LegalPage title="Contact us" showUpdated={false}>
      <p>We usually reply within one working day.</p>
      <ul>
        {isFilledIn(COMPANY.whatsapp) && (
          <li>
            WhatsApp:{' '}
            <a href={whatsappLink('Hi catolearning, I have a question.')} target="_blank" rel="noopener noreferrer">
              Chat with us
            </a>
          </li>
        )}
        <li>
          Email: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
        </li>
        <li>
          Phone: <a href={`tel:${COMPANY.phone.replace(/\s/g, '')}`}>{COMPANY.phone}</a>
        </li>
        <li>Address: {COMPANY.address}</li>
      </ul>
      <h2>Follow us</h2>
      <p>Free lessons, exam updates and study tips.</p>
      <SocialLinks />
      <h2>Operated by</h2>
      <p>{COMPANY.legalName}</p>
      <h2>Grievance officer</h2>
      <p>
        {COMPANY.grievanceOfficer}, reachable at <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>. Complaints are acknowledged within 24 hours and resolved within 15
        days.
      </p>
    </LegalPage>
  );
}
