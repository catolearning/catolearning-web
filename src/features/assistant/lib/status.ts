import type { AssistantStatus } from '@/features/assistant/types';
import type { BadgeTone } from '@/shared/ui/Badge';

export const STATUS: Record<AssistantStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: 'Claude is still writing it', tone: 'neutral' },
  pending: { label: 'Waiting for you', tone: 'warning' },
  running: { label: 'Running', tone: 'info' },
  done: { label: 'Done', tone: 'success' },
  failed: { label: 'Stopped', tone: 'danger' },
  rejected: { label: 'Rejected', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
};
