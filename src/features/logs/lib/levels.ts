import type { LogLevel } from '@/features/logs/types';
import type { BadgeTone } from '@/shared/ui/Badge';

// Levels always show as a word, not just a colour.
export const LEVEL_LABEL: Record<LogLevel, string> = { info: 'Info', warn: 'Warning', error: 'Error' };
export const LEVEL_TONE: Record<LogLevel, BadgeTone> = { info: 'neutral', warn: 'warning', error: 'danger' };
