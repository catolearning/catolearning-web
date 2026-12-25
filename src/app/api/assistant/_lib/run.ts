import { ApiError } from '@/api/errors';
import { runAsAdmin } from '@/server/assistant/context';
import { mask, SHORTENED } from '@/server/assistant/mask';
import { SITE_URL } from '@/server/assistant/oauth';
import type { Caller } from '@/server/guard';
import { assertStaffAccess } from '@/server/permissions';
import { CATALOG, hidePlayerLinks, type Action, type Data, type Load, type Params } from './catalog';

// Runs the panel's own route handlers as an admin, for the Claude assistant.

export function actionNamed(name: string): Action {
  const action = CATALOG.get(name);
  if (!action) throw new ApiError(400, `There's no action called "${name}". Use find_actions to see what there is`);
  return action;
}

const pathOf = (action: Action, params: Params) =>
  action.path.replace(/:(\w+)/g, (_, key: string) => {
    const value = params[key];
    if (!value || !/^[\w-]+$/.test(value)) throw new ApiError(400, `${action.name} needs params.${key}`);
    return value;
  });

/** Throws when the admin's role doesn't cover the action. */
export function assertMay(caller: Caller, action: Action) {
  if (caller.permissions) assertStaffAccess(caller.permissions, action.method, action.path.replace(/:\w+/g, 'x'));
}
export const may = (caller: Caller, action: Action) => {
  try {
    assertMay(caller, action);
    return true;
  } catch {
    return false;
  }
};

interface Call {
  params?: Params;
  query?: Params;
  body?: Data | null;
  /** The approved proposal it's part of. */
  changeId?: string;
}

export async function callRoute(caller: Caller, action: Action, { params = {}, query = {}, body, changeId }: Call): Promise<{ status: number; data: unknown }> {
  assertMay(caller, action);
  const url = new URL(pathOf(action, params), SITE_URL);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  if (action.name === 'get_mock_test_questions') url.searchParams.set('full', '1');
  const headers: Record<string, string> = { 'user-agent': 'Claude assistant' };
  if (body) headers['content-type'] = 'application/json';
  const req = new Request(url, { method: action.method, headers, ...(body && { body: JSON.stringify(body) }) });
  const res = await runAsAdmin({ caller, changeId: changeId ?? null }, () => action.handler(req, { params: Promise.resolve(params) }));
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

const messageOf = (data: unknown) => (data as { message?: string } | null)?.message ?? 'It failed';

/** A failed call as its message; null when it worked. An import that refused its rows answers 200 with `errors`. */
export function failureOf({ status, data }: { status: number; data: unknown }): string | null {
  if (status >= 400) return messageOf(data);
  const errors = (data as { errors?: { message: string }[] } | null)?.errors;
  return Array.isArray(errors) && errors.length && errors[0]?.message ? errors.map((e) => e.message).join('. ') : null;
}

/** Reads as this admin, unmasked: only for our own checks and the admin's approval page. */
export const loader =
  (caller: Caller): Load =>
  async (name, params, query) => {
    const reply = await callRoute(caller, actionNamed(name), { params, query });
    if (reply.status === 404) return null;
    if (reply.status >= 400) throw new ApiError(reply.status, messageOf(reply.data));
    return reply.data;
  };

// ---- Reading for Claude -------------------------------------------------------------------------

// About 25,000 tokens, the most Claude takes from one tool.
const MAX_CHARS = 80_000;
const LONG_TEXT = 300;

function shorten(value: unknown, max: number): unknown {
  if (typeof value === 'string') return value.length > max ? `${value.slice(0, max)}… ${SHORTENED}` : value;
  if (Array.isArray(value)) return value.map((item) => shorten(item, max));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shorten(item, max)]));
}

/** What Claude gets from a read: always a page of a list, personal details hidden, never too long. */
export async function readFor(caller: Caller, name: string, { params = {}, query = {}, page, size }: { params?: Params; query?: Params; page: number; size: number }) {
  const action = actionNamed(name);
  if (action.method !== 'GET') throw new ApiError(400, `${name} changes something: use propose_change`);
  const unknown = Object.keys(query).filter((key) => !action.query?.[key]);
  if (unknown.length) throw new ApiError(400, `${name} doesn't take ${unknown.join(', ')}. It takes: ${Object.keys(action.query ?? {}).join(', ') || 'no query'}`);
  const paging: Params = action.paged ? { [action.paged]: String(page), size: String(size) } : {};
  const reply = await callRoute(caller, action, { params, query: { ...query, ...paging } });
  if (reply.status >= 400) throw new ApiError(reply.status, messageOf(reply.data));

  let data = mask(hidePlayerLinks(reply.data), action.plain) as unknown;
  // A log's address can carry what someone searched for or a link's token: only its path is sent.
  if (name === 'list_logs') (data as { items: { url: string }[] }).items.forEach((row) => (row.url = row.url.split('?')[0]));

  const list = Array.isArray(data) ? data : action.rows ? ((data as Data)[action.rows] as unknown[]) : null;
  if (!list) {
    if (JSON.stringify(data).length > MAX_CHARS) data = shorten(data, 1000);
    const text = JSON.stringify(data);
    if (text.length > MAX_CHARS * 2) throw new ApiError(413, 'That’s too long to read here. Ask the admin to open it in the panel');
    return { data };
  }

  const total = action.paged ? Number((data as Data).total ?? list.length) : list.length;
  const first = (page - 1) * size;
  let rows = action.paged ? list : list.slice(first, first + size);
  // Questions are read to be checked or edited, so they stay whole; other lists show long text cut short.
  if (action.rows !== 'questions') rows = rows.map((row) => shorten(row, LONG_TEXT));
  const wanted = rows.length;
  while (rows.length > 1 && JSON.stringify(rows).length > MAX_CHARS) rows = rows.slice(0, Math.ceil(rows.length / 2));
  const rest = Array.isArray(data) ? {} : Object.fromEntries(Object.entries(data as Data).filter(([key]) => key !== action.rows && key !== 'total' && key !== 'all'));
  return {
    ...rest,
    total,
    page,
    size,
    ...(rows.length < wanted && { note: `Only the first ${rows.length} rows of this page fit: ask for size ${Math.max(1, rows.length)}` }),
    rows,
  };
}
