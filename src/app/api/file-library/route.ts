import { route } from '@/server/guard';

// The File Library is the one Bunny Storage zone from the env, shown like the
// Video Library's Bunny Stream library. Only its name is public to admins.
export const GET = route(async () => ({ name: process.env.BUNNY_STORAGE_ZONE || 'Bunny Storage' }), { roles: ['admin'] });
