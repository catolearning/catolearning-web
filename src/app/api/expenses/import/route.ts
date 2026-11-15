import { route } from '@/server/guard';
import { importProviderExpenses } from '@/server/providerExpenses';

// "Check for new bills": adds DigitalOcean invoices and bunny.net top-ups not handled yet.
export const POST = route(() => importProviderExpenses(), { roles: ['admin'] });
