import { z } from 'zod';
import type { ConnectRequest } from '@/features/assistant/types';
import { allow, authorizeInput, checkAuthorize, deny } from '@/server/assistant/oauth';
import { parseBody, route, searchParams } from '@/server/guard';

// Claude's or ChatGPT's sign-in request, checked, for the consent page to show who is asking.
export const GET = route(async (req): Promise<ConnectRequest> => checkAuthorize(authorizeInput.parse(Object.fromEntries(searchParams(req)))), { roles: ['admin'] });

// The admin's answer. The page then goes to `url` itself: the CSP doesn't let a form lead to another site.
export const POST = route(
  async (req, { caller }) => {
    const { request, allowed } = await parseBody(req, z.object({ request: authorizeInput, allowed: z.boolean() }));
    return { url: allowed ? await allow(request, caller!.id) : deny(request) };
  },
  { roles: ['admin'] }
);
