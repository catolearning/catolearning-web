import { adminAlerts } from '@/server/adminAlerts';
import { route } from '@/server/guard';

// What needs an admin's attention (low bunny.net credit, serious server warnings), for the Dashboard.
export const GET = route(() => adminAlerts(), { roles: ['admin'] });
