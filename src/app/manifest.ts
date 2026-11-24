import type { MetadataRoute } from 'next';

// "Add to home screen" on Android (and installing from Chrome): the name and icon students see on
// their phone, opening the site full-screen like an app. Icons are cut from the logo (the white C on blue,
// public/assets/brand) with rounded corners; the maskable one is full-bleed blue with the C inside the circle Android crops to.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'catolearning',
    short_name: 'catolearning',
    description: 'Video courses, mock tests and study materials for competitive exams like UGC NET, Kerala SET and PSC.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0062cd',
    icons: [
      { src: '/assets/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/assets/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/assets/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
