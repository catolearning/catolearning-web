// The Tickets board's vocabulary, shared by the server (validation) and the board (columns, labels).

export const TICKET_TYPES = [
  { value: 'bug', label: 'Bug' },
  { value: 'feature', label: 'Feature' },
] as const;
export type TicketType = (typeof TICKET_TYPES)[number]['value'];

export const TICKET_PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number]['value'];

/** The board's columns, left to right. */
export const TICKET_COLUMNS = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'in_review', label: 'In review' },
  { value: 'done', label: 'Done' },
] as const;
/** Closed without doing it (with a reason); off the board, under the Closed filter. */
export const WONT_DO = { value: 'wont_do', label: 'Won’t do' } as const;

export type TicketStatus = (typeof TICKET_COLUMNS)[number]['value'] | typeof WONT_DO.value;
export const TICKET_STATUSES = [...TICKET_COLUMNS.map((c) => c.value), WONT_DO.value] as TicketStatus[];

export const isClosedStatus = (status: string) => status === 'done' || status === WONT_DO.value;

/** Done tickets stay on the board this long, then show only under the Closed filter. */
export const DONE_ON_BOARD_DAYS = 30;
