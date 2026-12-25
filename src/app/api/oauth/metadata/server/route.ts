import { SCOPE, SITE_URL } from '@/server/assistant/oauth';

// Served at /.well-known/oauth-authorization-server (next.config.ts): where Claude signs an admin in.
export const dynamic = 'force-static';

export function GET() {
  return Response.json({
    issuer: SITE_URL,
    authorization_endpoint: `${SITE_URL}/admin/assistant/connect`,
    token_endpoint: `${SITE_URL}/api/oauth/token`,
    revocation_endpoint: `${SITE_URL}/api/oauth/revoke`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    // Claude asks for a refresh token only where offline_access is listed; without one it signs in again every hour.
    scopes_supported: [SCOPE, 'offline_access'],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
  });
}
