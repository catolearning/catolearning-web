import { checkBunnyBalanceSoon } from './adminAlerts';
import { importProviderExpensesSoon } from './providerExpenses';
import 'server-only';
import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { Prisma } from '@/generated/prisma/client';
import type { Permissions } from '@/shared/permissions';
import type { Role } from '@/shared/types';
import { isAuditable, recordActivity } from './activity';
import { assistantRun } from './assistant/context';
import { assertStaffAccess } from './permissions';
import { auth } from './auth';
import { purgeBinSoon } from './bin';
import { recordRequest } from './logs';
import { sendEnrollmentDigestsSoon, sendLiveRemindersSoon, sendRemindersSoon } from './messaging';
import { forgetMockTestCaches } from './mockTestCache';
import { forgetPublicCaches } from './publicCache';
import { cachedCaller, forgetCallers, rememberCaller } from './sessionCache';

export interface Caller {
  id: string;
  role: Role;
  /** A staff role's pages; null for full admins and students. */
  permissions: Permissions | null;
  /** For educators: the Educator profile they act as (everything they touch must be its). */
  educatorId: string | null;
  /** An admin viewing the site as a student (VIEW_AS_COOKIE): who they really are, and the student (null: any student). */
  viewingAs?: { adminId: string; studentId: string | null };
}

interface RouteContext<P> {
  params: P;
  caller: Caller | null;
}

interface RouteOptions {
  /** Roles allowed to call the route. Omitted: any signed-in user. */
  roles?: Role[];
  /** Callable signed out; `caller` is null then. */
  public?: boolean;
  /** The admin as themselves even while viewing as a student (the view-as route, to read and end it). */
  asSelf?: boolean;
}

/**
 * Set by an admin's "View as student" (/api/view-as): "student" to see the site as any signed-in
 * student, or "student:<id>" (full admins only) to see it as that student. While it's set, every
 * request is answered as that student would get it, and nothing can be changed.
 */
export const VIEW_AS_COOKIE = 'cl_view_as';

// Auth.js's session cookie: __Secure- prefixed over HTTPS, plain on localhost.
const SESSION_COOKIES = ['__Secure-authjs.session-token', 'authjs.session-token'];

async function signedInCaller(): Promise<Caller | null> {
  const jar = await cookies();
  const token = SESSION_COOKIES.map((name) => jar.get(name)?.value).find(Boolean);
  const known = token ? cachedCaller(token) : undefined;
  if (known) return known;
  const session = await auth();
  const caller = session?.user
    ? { id: session.user.id, role: session.user.role, permissions: session.user.permissions ?? null, educatorId: session.user.educatorId ?? null }
    : null;
  if (token && caller) rememberCaller(token, caller);
  return caller;
}

/** Who the request is answered for: the signed-in user, or the student an admin is viewing as. */
export async function getCaller({ asSelf = false } = {}): Promise<Caller | null> {
  // Our own server code running a route for an admin (the Claude assistant): no cookies involved.
  const run = assistantRun();
  if (run) return run.caller;
  const caller = await signedInCaller();
  if (!caller || asSelf || caller.role !== 'admin') return caller;
  const view = (await cookies()).get(VIEW_AS_COOKIE)?.value;
  if (!view) return caller;
  const student = (id: string, studentId: string | null): Caller => ({ id, role: 'student', permissions: null, educatorId: null, viewingAs: { adminId: caller.id, studentId } });
  if (view === 'student') return student(caller.id, null);
  // A particular student's account: full admins only.
  const studentId = view.startsWith('student:') ? view.slice('student:'.length) : '';
  return studentId && !caller.permissions ? student(studentId, studentId) : caller;
}

// Every route handler goes through this: resolve the caller (401/403),
// run the handler, serialize its result as JSON (undefined -> 204; a
// Response is sent as is) and turn thrown errors into { message } responses
// the frontend's http client reads.
export function route<P = Record<string, never>>(
  handler: (req: Request, ctx: RouteContext<P>) => Promise<unknown>,
  options: RouteOptions = {}
) {
  return async (req: Request, { params }: { params: Promise<unknown> }) => {
    const startedAt = performance.now();
    let caller: Caller | null = null;
    let response: Response;
    let failure: unknown;
    // An admin's change: a copy of what they sent, read only if it succeeds, for the Activity page.
    let sentBody: Promise<unknown> | null = null;
    try {
      caller = await getCaller({ asSelf: options.asSelf });
      if (!caller && !options.public) throw new ApiError(401, 'Not signed in');
      // Viewing as a student only looks: nothing is bought, answered, saved or changed.
      if (caller?.viewingAs && req.method !== 'GET' && req.method !== 'HEAD') throw new ApiError(403, 'Viewing as a student is read-only. Exit the student view to make changes.');
      if (caller && options.roles && !options.roles.includes(caller.role)) throw new ApiError(403, 'Forbidden');
      // An educator account with no profile linked (an admin removed it) can't act as anyone.
      if (caller?.role === 'educator' && options.roles?.includes('educator') && !caller.educatorId) throw new ApiError(403, 'This account isn’t linked to an educator profile');
      // A limited admin: the page this call belongs to must be theirs (view for reading, manage for changes).
      if (caller?.permissions && options.roles?.includes('admin')) assertStaffAccess(caller.permissions, req.method, new URL(req.url).pathname);
      // Educators' changes are recorded too, so admins can see what an educator changed.
      if ((caller?.role === 'admin' || caller?.role === 'educator') && isAuditable(req)) {
        // Only JSON bodies are copied (never an upload's bytes).
        sentBody = req.headers.get('content-type')?.includes('application/json') ? req.clone().json() : Promise.resolve(null);
        sentBody.catch(() => null);
      }
      const result = await handler(req, { params: (await params) as P, caller });
      response =
        result instanceof Response
          ? result
          : result === undefined
            ? new Response(null, { status: 204 })
            : options.public && req.method === 'GET'
              ? withEtag(req, result)
              : Response.json(result);
    } catch (error) {
      failure = error;
      response = errorResponse(error);
    }
    // An admin changed something (a test, its questions, attempts, a user's role, a restore from the Bin):
    // drop what's cached in memory so everyone sees it at once. Admin writes are rare, so this costs little.
    // An educator's change (their profile on course pages) shows at once too.
    if ((caller?.role === 'admin' || caller?.role === 'educator') && req.method !== 'GET' && response.ok) {
      forgetMockTestCaches();
      forgetPublicCaches();
      forgetCallers();
    }
    // Who changed what, for the admin Activity page.
    if (caller && sentBody && response.ok) recordActivity(caller.id, req, sentBody, response.clone());
    // Every API request ends up in the admin Logs page.
    // An admin viewing as a student is logged as themselves.
    recordRequest(req, response.status, startedAt, caller?.viewingAs?.adminId ?? caller?.id ?? null, failure);
    // Bin entries older than BIN_DAYS are purged, at most hourly.
    purgeBinSoon();
    // Opted-in students with a checkout left unpaid get one reminder, checked at most every 10 minutes.
    sendRemindersSoon();
    // Students who tapped "Remind me" hear from us in the hour before a live mock test.
    sendLiveRemindersSoon();
    // Admins on "Daily summary" get the day's enrollments after 8 pm India time.
    sendEnrollmentDigestsSoon();
    importProviderExpensesSoon();
    checkBunnyBalanceSoon();
    return response;
  };
}

// Public reads (the catalogue lists, a course page) carry an ETag, so a browser that already has the
// same reply gets an empty 304 instead of the whole list again. `private, no-cache`: the browser asks
// every time (an edit shows at once) and nothing in between may keep a copy. nginx's gzip turns the
// tag weak (W/"…"), so that prefix is ignored when comparing.
function withEtag(req: Request, result: unknown): Response {
  const body = JSON.stringify(result);
  const etag = `"${createHash('sha1').update(body).digest('base64url')}"`;
  const headers = { ETag: etag, 'Cache-Control': 'private, no-cache' };
  const known = req.headers.get('if-none-match');
  if (known && known.split(',').some((tag) => tag.trim().replace(/^W\//, '') === etag)) return new Response(null, { status: 304, headers });
  return new Response(body, { headers: { ...headers, 'Content-Type': 'application/json' } });
}

// Shown to admins in a toast: our own rules (custom issues) are full
// sentences already; built-in ones get the field name in front.
const validationMessage = (error: z.ZodError) =>
  error.issues.map((issue) => (issue.code === 'custom' || !issue.path.length ? issue.message : `${issue.path.join('.')}: ${issue.message}`)).join('. ');

function errorResponse(error: unknown) {
  if (error instanceof ApiError) return Response.json({ message: error.message }, { status: error.status });
  if (error instanceof z.ZodError) return Response.json({ message: validationMessage(error) }, { status: 400 });
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') return Response.json({ message: 'Not found' }, { status: 404 });
    if (error.code === 'P2002') return Response.json({ message: 'Already exists' }, { status: 409 });
    if (error.code === 'P2003') return Response.json({ message: 'Still referenced by other records' }, { status: 409 });
  }
  console.error(error);
  return Response.json({ message: 'Internal server error' }, { status: 500 });
}

export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const body = await req.json().catch(() => {
    throw new ApiError(400, 'Invalid JSON body');
  });
  return schema.parse(body);
}

export const searchParams = (req: Request) => new URL(req.url).searchParams;
