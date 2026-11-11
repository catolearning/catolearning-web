// The business details shown on the legal and contact pages. Razorpay checks
// these against your KYC when activating live payments, so they must match
// the registered business exactly. Replace every value before going live.
export const COMPANY = {
  brand: 'CatoLearning',
  legalName: 'TODO: Registered business name',
  address: 'TODO: Registered address, City, State, PIN',
  email: 'TODO: support@your-domain.com',
  phone: 'TODO: +91 00000 00000',
  // The WhatsApp Business number students can chat with: country code and number, digits only (e.g. 919876543210).
  // The site's chat button and the WhatsApp links appear once it's filled in.
  whatsapp: '916238389813',
  // Grievance officer, required by the IT Rules 2021 for Indian online businesses.
  grievanceOfficer: 'TODO: Full name',
  jurisdiction: 'TODO: City, State',
  updated: '6 November 2026',
};

// Social profiles shown as icons in the footer and on the contact page; ones still marked TODO are left out.
export const SOCIAL = {
  youtube: 'https://www.youtube.com/@CATOLearning',
  instagram: 'TODO: https://www.instagram.com/your-handle',
  telegram: 'TODO: https://t.me/your-channel',
  facebook: 'TODO: https://www.facebook.com/your-page',
};

/** A wa.me chat link to the business number, with a message typed in for the student. */
export const whatsappLink = (text?: string) =>
  `https://wa.me/${COMPANY.whatsapp.replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

// The footer's link columns. The Exams column was left out: course search
// matches titles, and most titles don't name the exam.
export const FOOTER_SECTIONS = [
  {
    title: 'Learn',
    links: [
      { href: '/course-list', label: 'All courses' },
      { href: '/my-enrollments', label: 'My learning' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/', label: 'Home' },
      { href: '/about', label: 'About us' },
      { href: '/contact', label: 'Contact us' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/terms', label: 'Terms of service' },
      { href: '/refund-policy', label: 'Refund policy' },
    ],
  },
];

// Details still marked TODO stay out of the site-wide footer.
export const isFilledIn = (value: string) => !value.startsWith('TODO');
