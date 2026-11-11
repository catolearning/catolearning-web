import { route } from '@/server/guard';
import { sendCheckoutReminder } from '@/server/messaging';

// Sends one unfinished checkout's reminder now (opted-in students only).
export const POST = route<{ id: string }>(
  async (_req, { params }) => {
    await sendCheckoutReminder(params.id);
  },
  { roles: ['admin'] }
);
