import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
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
    // Profile photos of Google accounts.
    remotePatterns: [{ protocol: 'https', hostname: 'lh3.googleusercontent.com' }],
  },
};

export default nextConfig;
