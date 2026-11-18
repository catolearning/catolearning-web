import type { ISODate, Id, PersonSummary } from '@/shared/types';
import type { TicketPriority, TicketStatus, TicketType } from '@/shared/tickets';

export type { TicketPriority, TicketStatus, TicketType };

/** A bug report or feature request on the admin Tickets board. */
export interface Ticket {
  _id: Id;
  /** Shown as #12. */
  number: number;
  type: TicketType;
  title: string;
  /** Rich text (sanitized HTML). */
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  /** Order within its column, top first. */
  position: number;
  /** The admin page it's about (an ADMIN_PAGES key), or "". */
  area: string;
  /** Bugs only: steps to reproduce, what should happen, what happens. */
  steps: string;
  expected: string;
  actual: string;
  /** Why it was closed as Won't do. */
  closeReason: string;
  /** Screenshots: uploaded image URLs. */
  images: string[];
  commentCount: number;
  reporter: PersonSummary | null;
  assignee: PersonSummary | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  closedAt: ISODate | null;
}

export interface TicketBoard {
  tickets: Ticket[];
  /** Admins a ticket can be given to. */
  people: PersonSummary[];
}

/** What the form sends; the server sets the number, reporter, position and times. */
export type TicketInput = Pick<Ticket, 'type' | 'title' | 'description' | 'priority' | 'status' | 'area' | 'steps' | 'expected' | 'actual' | 'closeReason' | 'images'> & {
  assigneeId: Id | null;
};

export interface TicketComment {
  _id: Id;
  /** Plain text, line breaks kept. */
  body: string;
  author: PersonSummary | null;
  createdAt: ISODate;
}

/** One line of a ticket's history. */
export interface TicketEvent {
  _id: Id;
  /** created | moved | assigned | priority | type | renamed | edited */
  kind: string;
  detail: string;
  actor: PersonSummary | null;
  createdAt: ISODate;
}

/** A ticket opened in its drawer, with its conversation. */
export interface TicketDetail extends Ticket {
  comments: TicketComment[];
  events: TicketEvent[];
}
