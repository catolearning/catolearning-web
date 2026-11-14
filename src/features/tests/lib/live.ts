'use client';

import { useEffect, useState } from 'react';
import type { LiveTest } from '@/features/tests/types';

/** Where a live test stands: before its start, open for entry, running with entry closed, or over. */
export type LiveState = 'scheduled' | 'open' | 'running' | 'ended';

export function liveStateOf(live: Pick<LiveTest, 'startsAt' | 'entryClosesAt' | 'endsAt'>, now: number): LiveState {
  if (now < Date.parse(live.startsAt)) return 'scheduled';
  if (now <= Date.parse(live.entryClosesAt)) return 'open';
  if (now < Date.parse(live.endsAt)) return 'running';
  return 'ended';
}

export const LIVE_STATE_LABEL: Record<LiveState, string> = { scheduled: 'Upcoming', open: 'Live now', running: 'In progress', ended: 'Results out' };

/** The time until `to`, e.g. "2d 4h", "3h 12m", "12:05" (under an hour). */
export function countdown(to: string | number, now: number) {
  const ms = Math.max(0, (typeof to === 'string' ? Date.parse(to) : to) - now);
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** The current time, ticking every `everyMs` (a real clock for real start times, never a fake deadline). */
export function useNow(everyMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}
