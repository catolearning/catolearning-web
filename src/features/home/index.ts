// Public API of the home feature — other code imports from '@/features/home' only.
export type * from './types';
// The admin dashboard's editor for the home hero's announcement line.
export { default as AnnouncementEditor } from './components/AnnouncementEditor';
// The admin dashboard's picker for the home page's free YouTube lessons.
export { default as HomeVideosEditor } from './components/HomeVideosEditor';
// The real site's screen recordings and their on-screen player, also shown on the About page.
export { clip } from './lib/clips';
export { default as LoopVideo } from './components/PlatformFlow/LoopVideo';
// /testimonials reads them on the server.
export { fetchTestimonials } from './lib/fetchTestimonials';
