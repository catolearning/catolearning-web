import { revokeToken } from '@/server/assistant/oauth';
import { recordRequest } from '@/server/logs';

// Claude was disconnected on its side. Always 200, whether or not the token was known (RFC 7009).
export async function POST(req: Request) {
  const startedAt = performance.now();
  const token = new URLSearchParams(await req.text()).get('token');
  if (token) await revokeToken(token);
  recordRequest(req, 200, startedAt, null);
  return new Response(null, { status: 200 });
}
