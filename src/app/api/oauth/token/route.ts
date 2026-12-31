import { exchange, OAuthError } from '@/server/assistant/oauth';
import { recordRequest } from '@/server/logs';

const NO_STORE = { 'Cache-Control': 'no-store' };

// Claude or ChatGPT swapping its sign-in code, or an old refresh token, for new tokens. Not wrapped in route():
// OAuth fixes the form body and the shape of its errors.
export async function POST(req: Request) {
  const startedAt = performance.now();
  let response: Response;
  let failure: unknown;
  try {
    response = Response.json(await exchange(new URLSearchParams(await req.text())), { headers: NO_STORE });
  } catch (error) {
    failure = error;
    if (!(error instanceof OAuthError)) console.error(error);
    response =
      error instanceof OAuthError
        ? Response.json({ error: error.code, error_description: error.message }, { status: 400, headers: NO_STORE })
        : Response.json({ error: 'server_error' }, { status: 500, headers: NO_STORE });
  }
  recordRequest(req, response.status, startedAt, null, failure);
  return response;
}
