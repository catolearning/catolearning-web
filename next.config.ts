import type { NextConfig } from 'next';

// Third parties the browser talks to: Razorpay Checkout (script, iframe, its API),
// Bunny Stream (player iframe, TUS uploads, thumbnails on the library CDN),
// YouTube lesson and home-page embeds and Google profile photos, and, only after
// a visitor accepts the cookie banner, Google Analytics/Ads and the Meta Pixel
// (src/shared/lib/analytics.ts; hosts from Google's and Meta's CSP guides).
// Next's own inline bootstrapping scripts need 'unsafe-inline' without a nonce setup.
const google = {
  script: 'https://*.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com',
  img: 'https://*.google-analytics.com https://*.googletagmanager.com https://googleads.g.doubleclick.net https://www.google.com https://www.google.co.in',
  connect:
    'https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://www.google.com',
  frame: 'https://td.doubleclick.net https://www.googletagmanager.com',
};
const meta = { script: 'https://connect.facebook.net', img: 'https://www.facebook.com', connect: 'https://www.facebook.com https://connect.facebook.net' };
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com ${google.script} ${meta.script}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.b-cdn.net https://*.razorpay.com ${google.img} ${meta.img}`,
  "font-src 'self' data:",
  `connect-src 'self' https://*.razorpay.com https://video.bunnycdn.com ${google.connect} ${meta.connect}`,
  `frame-src https://*.razorpay.com https://iframe.mediadelivery.net https://player.mediadelivery.net https://www.youtube.com https://www.youtube-nocookie.com ${google.frame}`,
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // payment is delegated to Razorpay's iframe (cards/UPI). Fullscreen stays at its default so the Bunny player iframe can use it.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")' },
];

const nextConfig: NextConfig = {
  // The security test runs its own server alongside `npm run dev`, so it builds into its own folder.
  ...(process.env.NEXT_DIST_DIR && { distDir: process.env.NEXT_DIST_DIR }),
  output: 'standalone',
  reactStrictMode: true,
  // Reuses compiled modules across builds (.next/cache, kept between deploys
  // by the workflow), so a small change rebuilds faster.
  experimental: { turbopackFileSystemCacheForBuild: true },
  poweredByHeader: false,
  // nginx gzips responses on the way out (deploy/nginx), so the app's one CPU doesn't spend time on it.
  compress: false,
  // Production only: the dev server needs eval and plain http.
  async headers() {
    return process.env.NODE_ENV === 'production' ? [{ source: '/:path*', headers: securityHeaders }] : [];
  },
  // Where Claude looks up how to sign in to the admin connector (/api/mcp, src/server/assistant).
  async rewrites() {
    return [
      { source: '/.well-known/oauth-protected-resource/:path*', destination: '/api/oauth/metadata/resource' },
      { source: '/.well-known/oauth-authorization-server', destination: '/api/oauth/metadata/server' },
    ];
  },
  // Lets the dev server accept requests from other devices on the LAN
  // (e.g. testing the mobile view on a real phone via http://<your-ip>:3000)
  // instead of Next's default same-origin-only dev mode. Add your machine's
  // current LAN IP here if it's not already listed — it can change between
  // networks (Wi-Fi vs. wired, VPN, etc).
  allowedDevOrigins: ['192.168.1.6', '172.18.242.80'],
  images: {
    // Nearly every icon/logo/course-thumbnail asset in this project is a
    // local SVG. Next's image optimizer refuses to process SVGs by default
    // (they can carry scripts); the CSP below sandboxes them so next/image
    // can serve these safely without an opt-out per icon.
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    // Resized images are kept a week before being checked again (Next's default is 4 hours).
    // Uploads get a new random name when replaced, so a long cache never shows a stale one.
    minimumCacheTTL: 7 * 24 * 60 * 60,
    // 75 is the default; 60 for the flat college logos.
    qualities: [60, 75],
    // Profile photos of Google accounts.
    remotePatterns: [
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      // Thumbnails of the home page's YouTube videos.
      { protocol: 'https', hostname: 'i.ytimg.com', pathname: '/vi/**' },
    ],
  },
};

export default nextConfig;
