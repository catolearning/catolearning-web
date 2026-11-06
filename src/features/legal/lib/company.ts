// The business details shown on the legal and contact pages. Razorpay checks
// these against your KYC when activating live payments, so they must match
// the registered business exactly. Replace every value before going live.
export const COMPANY = {
  brand: 'CatoLearning',
  legalName: 'TODO: Registered business name',
  address: 'TODO: Registered address, City, State, PIN',
  email: 'TODO: support@your-domain.com',
  phone: 'TODO: +91 00000 00000',
  // Grievance officer, required by the IT Rules 2021 for Indian online businesses.
  grievanceOfficer: 'TODO: Full name',
  jurisdiction: 'TODO: City, State',
  updated: '6 November 2026',
};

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
