import { route } from '@/server/guard';
import { listTemplates } from '@/server/emailTemplates';

// Every email the site sends, with the wording in use, its defaults and its placeholders.
export const GET = route(() => listTemplates(), { roles: ['admin'] });
