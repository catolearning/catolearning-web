import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { Caller } from '@/server/guard';

// The Claude assistant uses the panel's own API routes, run in-process as a particular admin: their
// checks, cache clearing, emails and Activity then work exactly as for a click in the panel. Only
// server code can set this; no header or token on a request to those routes ever does.

export interface AssistantRun {
  caller: Caller;
  /** The approved proposal being carried out; null while only reading. */
  changeId: string | null;
}

const storage = new AsyncLocalStorage<AssistantRun>();

export const assistantRun = () => storage.getStore();
export const runAsAdmin = <T>(run: AssistantRun, work: () => Promise<T>) => storage.run(run, work);
