// Public API of the legal feature — other code imports from '@/features/legal' only.
export type * from './types';
export { COMPANY, FOOTER_SECTIONS, SOCIAL, isFilledIn, whatsappLink } from './lib/company';
export { fetchAboutPage } from './lib/aboutPage';
export { default as SocialLinks } from './components/SocialLinks';
// The blue heading band, also used by /testimonials.
export { default as PageHero } from './components/PageHero';
