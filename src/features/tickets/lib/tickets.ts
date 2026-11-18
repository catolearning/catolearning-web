import { ADMIN_PAGES } from '@/shared/permissions';
import { DONE_ON_BOARD_DAYS, TICKET_COLUMNS, TICKET_PRIORITIES, TICKET_TYPES, WONT_DO } from '@/shared/tickets';
import type { Ticket } from '@/features/tickets/types';

export const typeLabel = (type: string) => TICKET_TYPES.find((t) => t.value === type)?.label ?? type;
export const priorityLabel = (priority: string) => TICKET_PRIORITIES.find((p) => p.value === priority)?.label ?? priority;
export const statusLabel = (status: string) => (status === WONT_DO.value ? WONT_DO.label : (TICKET_COLUMNS.find((c) => c.value === status)?.label ?? status));
export const areaLabel = (area: string) => ADMIN_PAGES.find((p) => p.key === area)?.label ?? '';

const DAY = 86_400_000;

/** Off the board: Won't do, and Done for longer than DONE_ON_BOARD_DAYS. Those show under Closed. */
export const isArchived = (t: Ticket, now = Date.now()) =>
  t.status === WONT_DO.value || (t.status === 'done' && t.closedAt != null && now - new Date(t.closedAt).getTime() > DONE_ON_BOARD_DAYS * DAY);
