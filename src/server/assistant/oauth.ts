import 'server-only';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { staffAccessOf } from '@/server/auth';
import { prisma } from '@/server/db';
import type { Caller } from '@/server/guard';

// Signing Claude or ChatGPT in as an admin (OAuth 2.1: authorization code + PKCE, public client). The
// app names itself by its Client ID Metadata Document's address, and only the CLIENTS below are accepted, each with its own fixed callback, so there's no open client registration. The token it gets opens
// /api/mcp only: reading and proposing. No other route accepts it.

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const MCP_URL = `${SITE_URL}/api/mcp`;
export const SCOPE = 'admin';

const CODE_MS = 5 * 60_000;
const ACCESS_MS = 60 * 60_000;
// A connection unused this long has to be made again.
const REFRESH_MS = 60 * 24 * 60 * 60_000;
// If the reply with new tokens is lost, the app may send the old refresh token once more.
const REFRESH_GRACE_MS = 60_000;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');
const ago = (ms: number) => new Date(Date.now() - ms);
const ahead = (ms: number) => new Date(Date.now() + ms);

const CLAUDE_CODE_CLIENT = 'https://claude.ai/oauth/claude-code-client-metadata';
const LOCAL_CALLBACK = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/callback$/;

// The apps that may ask to connect. Each company publishes its app's callback at the client id's own
// address (OpenAI: developers.openai.com/plugins/build/auth), and an app may only return to its own.
const CLIENTS = [
  { name: 'Claude Code', company: 'Anthropic', isLocal: true, isClient: (id: string) => id === CLAUDE_CODE_CLIENT, returnsTo: (uri: string) => LOCAL_CALLBACK.test(uri) },
  {
    name: 'Claude',
    company: 'Anthropic',
    isLocal: false,
    isClient: (id: string) => id !== CLAUDE_CODE_CLIENT && /^https:\/\/claude\.ai\/oauth\/[A-Za-z0-9_/-]+$/.test(id),
    returnsTo: (uri: string) => uri === 'https://claude.ai/api/mcp/auth_callback',
  },
  // This stable pair is what ChatGPT uses with sign-ins that return `iss`, as ours does.
  {
    name: 'ChatGPT',
    company: 'OpenAI',
    isLocal: false,
    isClient: (id: string) => id === 'https://chatgpt.com/oauth/client.json',
    returnsTo: (uri: string) => uri === 'https://chatgpt.com/connector_platform_oauth_redirect',
  },
];

const clientOf = (clientId: string) => CLIENTS.find((c) => c.isClient(clientId));
export const clientName = (clientId: string) => clientOf(clientId)?.name ?? 'Unknown app';

export const authorizeInput = z.object({
  response_type: z.literal('code', 'The app sent a sign-in request this site doesn’t support'),
  client_id: z.string().max(300),
  redirect_uri: z.string().max(300),
  code_challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'The sign-in request is missing its security code'),
  code_challenge_method: z.literal('S256', 'The sign-in request is missing its security code'),
  state: z.string().max(2000).optional(),
  scope: z.string().max(500).optional(),
  resource: z.string().max(300).optional(),
});
type AuthorizeRequest = z.infer<typeof authorizeInput>;

const isOurResource = (resource: string | null | undefined) => !resource || resource.replace(/\/$/, '') === MCP_URL;

/** Checks a sign-in request before anything is shown or sent back: never redirect to an unknown address. */
export function checkAuthorize(request: AuthorizeRequest) {
  const client = clientOf(request.client_id);
  if (!client?.returnsTo(request.redirect_uri)) throw new ApiError(400, 'Only Claude and ChatGPT can be connected, and this request isn’t from either');
  if (!isOurResource(request.resource)) throw new ApiError(400, 'This request is for a different site');
  return { client: client.name, company: client.company, isLocal: client.isLocal, returnsTo: new URL(request.redirect_uri).host };
}

const backToApp = (request: AuthorizeRequest, params: Record<string, string>) => {
  const url = new URL(request.redirect_uri);
  for (const [key, value] of Object.entries({ ...params, iss: SITE_URL, ...(request.state && { state: request.state }) })) url.searchParams.set(key, value);
  return url.toString();
};

/** The admin allowed it: where to send the browser, with a single-use code. */
export async function allow(request: AuthorizeRequest, userId: string) {
  checkAuthorize(request);
  const code = newToken();
  await prisma.assistantAuthCode.deleteMany({ where: { expiresAt: { lt: ago(24 * 60 * 60_000) } } });
  await prisma.assistantAuthCode.create({
    data: { codeHash: hash(code), userId, clientId: request.client_id, redirectUri: request.redirect_uri, codeChallenge: request.code_challenge, expiresAt: ahead(CODE_MS) },
  });
  return backToApp(request, { code });
}

export function deny(request: AuthorizeRequest) {
  checkAuthorize(request);
  return backToApp(request, { error: 'access_denied' });
}

// ---- Tokens -------------------------------------------------------------------------------------

/** An error in the shape OAuth clients read ({ error, error_description }). */
export class OAuthError extends Error {
  constructor(
    readonly code: 'invalid_request' | 'invalid_grant' | 'invalid_target' | 'unsupported_grant_type',
    message: string
  ) {
    super(message);
  }
}

function freshTokens() {
  const access = newToken();
  const refresh = newToken();
  return {
    row: { accessHash: hash(access), accessExpiresAt: ahead(ACCESS_MS), refreshHash: hash(refresh), refreshExpiresAt: ahead(REFRESH_MS), rotatedAt: new Date() },
    reply: { access_token: access, token_type: 'Bearer', expires_in: ACCESS_MS / 1000, refresh_token: refresh, scope: SCOPE },
  };
}

const revoke = (id: string) => prisma.assistantConnection.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });

export async function exchange(form: URLSearchParams) {
  const get = (name: string) => form.get(name) ?? '';
  if (!isOurResource(form.get('resource'))) throw new OAuthError('invalid_target', 'Tokens are only issued for this site’s connector');
  if (get('grant_type') === 'authorization_code') return exchangeCode(get);
  if (get('grant_type') === 'refresh_token') return refreshTokens(get);
  throw new OAuthError('unsupported_grant_type', 'Use authorization_code or refresh_token');
}

async function exchangeCode(get: (name: string) => string) {
  if (!get('code') || !get('code_verifier')) throw new OAuthError('invalid_request', 'code and code_verifier are required');
  const codeHash = hash(get('code'));
  const row = await prisma.assistantAuthCode.findUnique({ where: { codeHash } });
  if (!row) throw new OAuthError('invalid_grant', 'Unknown code');
  // A code sent twice may have been stolen: what it gave access to ends.
  if (row.usedAt) {
    if (row.connectionId) await revoke(row.connectionId);
    throw new OAuthError('invalid_grant', 'This code was already used');
  }
  const challenge = Buffer.from(createHash('sha256').update(get('code_verifier')).digest('base64url'));
  const expected = Buffer.from(row.codeChallenge);
  if (
    row.expiresAt < new Date() ||
    row.clientId !== get('client_id') ||
    row.redirectUri !== get('redirect_uri') ||
    challenge.length !== expected.length ||
    !timingSafeEqual(challenge, expected)
  )
    throw new OAuthError('invalid_grant', 'This code is not valid for this request');
  const tokens = freshTokens();
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.assistantAuthCode.updateMany({ where: { codeHash, usedAt: null }, data: { usedAt: new Date() } });
    if (!claimed.count) throw new OAuthError('invalid_grant', 'This code was already used');
    const connection = await tx.assistantConnection.create({ data: { userId: row.userId, clientId: row.clientId, ...tokens.row } });
    await tx.assistantAuthCode.update({ where: { codeHash }, data: { connectionId: connection.id } });
  });
  return tokens.reply;
}

async function refreshTokens(get: (name: string) => string) {
  if (!get('refresh_token')) throw new OAuthError('invalid_request', 'refresh_token is required');
  const sent = hash(get('refresh_token'));
  const row = await prisma.assistantConnection.findFirst({ where: { OR: [{ refreshHash: sent }, { prevRefreshHash: sent }] } });
  if (!row || row.revokedAt || row.refreshExpiresAt < new Date() || row.clientId !== get('client_id')) throw new OAuthError('invalid_grant', 'Connect again');
  if (row.refreshHash !== sent && row.rotatedAt < ago(REFRESH_GRACE_MS)) {
    await revoke(row.id);
    throw new OAuthError('invalid_grant', 'This refresh token was already used');
  }
  if (!(await adminCaller(row.userId))) throw new OAuthError('invalid_grant', 'This account is no longer an admin');
  const tokens = freshTokens();
  // Only if nobody rotated it meanwhile.
  const saved = await prisma.assistantConnection.updateMany({ where: { id: row.id, refreshHash: row.refreshHash, revokedAt: null }, data: { ...tokens.row, prevRefreshHash: sent } });
  if (!saved.count) throw new OAuthError('invalid_grant', 'Try again');
  return tokens.reply;
}

/** The app disconnecting itself: either of its tokens ends the connection. */
export async function revokeToken(token: string) {
  const sent = hash(token);
  await prisma.assistantConnection.updateMany({ where: { OR: [{ accessHash: sent }, { refreshHash: sent }], revokedAt: null }, data: { revokedAt: new Date() } });
}

// ---- Who a token is -----------------------------------------------------------------------------

/** The admin as they are now, read fresh so a removed admin or a changed role counts at once; null when not an admin. */
export async function adminCaller(userId: string): Promise<Caller | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, staffRoleId: true, email: true } });
  if (user?.role !== 'admin') return null;
  const { permissions } = await staffAccessOf(user);
  return { id: user.id, role: 'admin', permissions, educatorId: null };
}

/** The admin behind a request to /api/mcp, or null (the route answers 401, which starts the app's sign-in). */
export async function callerFromToken(req: Request): Promise<Caller | null> {
  const token = /^Bearer ([A-Za-z0-9_-]{20,200})$/i.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) return null;
  const row = await prisma.assistantConnection.findUnique({ where: { accessHash: hash(token) } });
  if (!row || row.revokedAt || row.accessExpiresAt < new Date()) return null;
  const caller = await adminCaller(row.userId);
  if (caller && (!row.lastUsedAt || row.lastUsedAt < ago(60_000))) await prisma.assistantConnection.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return caller;
}
