import { MCP_URL, SCOPE, SITE_URL } from '@/server/assistant/oauth';

// Served at /.well-known/oauth-protected-resource (next.config.ts): tells Claude who signs people in to /api/mcp.
export const dynamic = 'force-static';

export function GET() {
  return Response.json({ resource: MCP_URL, authorization_servers: [SITE_URL], scopes_supported: [SCOPE], bearer_methods_supported: ['header'] });
}
