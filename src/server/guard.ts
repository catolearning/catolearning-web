import 'server-only';
import { z } from 'zod';
import { ApiError } from '@/api/errors';
import { Prisma } from '@/generated/prisma/client';
import type { Role } from '@/shared/types';
import { auth } from './auth';

export interface Caller {
  id: string;
  role: Role;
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
}

export async function getCaller(): Promise<Caller | null> {
  const session = await auth();
  return session?.user ? { id: session.user.id, role: session.user.role } : null;
}

// Every route handler goes through this: resolve the caller (401/403),
// run the handler, serialize its result as JSON (undefined -> 204) and turn
// thrown errors into { message } responses the frontend's http client reads.
export function route<P = Record<string, never>>(
  handler: (req: Request, ctx: RouteContext<P>) => Promise<unknown>,
  options: RouteOptions = {}
) {
  return async (req: Request, { params }: { params: Promise<unknown> }) => {
    try {
      const caller = await getCaller();
      if (!caller && !options.public) throw new ApiError(401, 'Not signed in');
      if (caller && options.roles && !options.roles.includes(caller.role)) throw new ApiError(403, 'Forbidden');
      const result = await handler(req, { params: (await params) as P, caller });
      return result === undefined ? new Response(null, { status: 204 }) : Response.json(result);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

function errorResponse(error: unknown) {
  if (error instanceof ApiError) return Response.json({ message: error.message }, { status: error.status });
  if (error instanceof z.ZodError) return Response.json({ message: z.prettifyError(error) }, { status: 400 });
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

// Instructors may only touch their own records; admins may touch any.
export function assertOwner(caller: Caller | null, educatorId: string) {
  if (!caller) throw new ApiError(401, 'Not signed in');
  if (caller.role !== 'admin' && caller.id !== educatorId) throw new ApiError(403, 'Forbidden');
}

export const isOwner = (caller: Caller | null, educatorId: string) => Boolean(caller && (caller.role === 'admin' || caller.id === educatorId));

// Scopes a list query: admins may filter by any educator, instructors
// always get their own.
export const scopedEducatorId = (caller: Caller, requested: string | null) => (caller.role === 'admin' ? requested || undefined : caller.id);
