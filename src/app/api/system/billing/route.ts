import { serverBilling } from '@/server/digitalocean';
import { route } from '@/server/guard';

// The droplet's plan and DigitalOcean's bill, for the admin Server page.
export const GET = route(() => serverBilling(), { roles: ['admin'] });
