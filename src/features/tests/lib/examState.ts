import type { AttemptSave } from '@/features/tests/types';

// The five question states of the NTA exam screen, which UGC NET candidates know.
export type PaletteStatus = 'notVisited' | 'notAnswered' | 'answered' | 'marked' | 'answeredMarked';

export const PALETTE_LABELS: Record<PaletteStatus, string> = {
  notVisited: 'Not Visited',
  notAnswered: 'Not Answered',
  answered: 'Answered',
  marked: 'Marked for Review',
  answeredMarked: 'Answered & Marked for Review (will be considered for evaluation)',
};

/** How the instructions page explains each symbol. */
export const PALETTE_MEANINGS: Record<PaletteStatus, string> = {
  notVisited: 'You have not visited the question yet.',
  notAnswered: 'You have not answered the question.',
  answered: 'You have answered the question.',
  marked: 'You have NOT answered the question, but have marked the question for review.',
  answeredMarked: 'The question(s) "Answered and Marked for Review" will be considered for evaluation.',
};

export const STATUS_ORDER: PaletteStatus[] = ['notVisited', 'notAnswered', 'answered', 'marked', 'answeredMarked'];

export function paletteStatus(id: string, save: AttemptSave, visited: Set<string>): PaletteStatus {
  const answered = save.answers[id] !== undefined;
  const marked = save.marked.includes(id);
  if (answered && marked) return 'answeredMarked';
  if (marked) return 'marked';
  if (answered) return 'answered';
  return visited.has(id) ? 'notAnswered' : 'notVisited';
}

// Answers are kept in the browser the moment they're picked, so a dropped
// connection or a reload never loses one; the server copy catches up.
const memoryKey = (attemptId: string) => `mockTest:${attemptId}`;

interface Memory extends AttemptSave {
  visited: string[];
  current: number;
}

export function readMemory(attemptId: string): Partial<Memory> | null {
  try {
    const raw = localStorage.getItem(memoryKey(attemptId));
    return raw ? (JSON.parse(raw) as Partial<Memory>) : null;
  } catch {
    return null;
  }
}

export function writeMemory(attemptId: string, memory: Memory) {
  try {
    localStorage.setItem(memoryKey(attemptId), JSON.stringify(memory));
  } catch {
    // Private mode or a full disk: the server copy still has the answers.
  }
}

export function clearMemory(attemptId: string) {
  try {
    localStorage.removeItem(memoryKey(attemptId));
  } catch {
    // Nothing to clean up.
  }
}

/** Seconds → "02:59:41", the exam clock's format. */
export function formatCountdown(totalSeconds: number) {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(secs / 3600))}:${pad(Math.floor((secs % 3600) / 60))}:${pad(secs % 60)}`;
}

/** Seconds → "1h 5m" / "12m 30s", for time taken. */
export function formatTimeTaken(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return h ? `${h}h ${m}m` : `${m}m ${s}s`;
}
