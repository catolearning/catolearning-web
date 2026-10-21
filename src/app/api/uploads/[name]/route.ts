import { route } from '@/server/guard';
import { readImage } from '@/server/uploads';

// Names are random and never reused, so files can be cached forever.
export const GET = route<{ name: string }>(
  async (_req, { params }) => {
    const { bytes, mime } = await readImage(params.name);
    return new Response(new Uint8Array(bytes), {
      headers: { 'Content-Type': mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
    });
  },
  { public: true }
);
