'use client';

import Image from 'next/image';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Ticket } from '@/features/tickets/types';
import { areaLabel, priorityLabel, typeLabel } from '@/features/tickets/lib/tickets';
import cx from '@/shared/lib/cx';
import styles from './TicketCard.module.css';

interface TicketCardProps {
  ticket: Ticket;
  onOpen: () => void;
  /** Off for view-only staff. */
  draggable: boolean;
  /** A line above it, e.g. how a closed ticket ended. */
  note?: string;
}

// One card on the board: the whole card opens the ticket, and (for managers) drags it between columns.
// The coloured left edge is its priority.
export default function TicketCard({ ticket, onOpen, draggable, note }: TicketCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: ticket._id, disabled: !draggable });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx(styles.card, styles[ticket.priority], isDragging && styles.dragging)}
    >
      <button type="button" className={styles.open} onClick={onOpen} {...(draggable ? { ...attributes, ...listeners } : {})} aria-roledescription={draggable ? 'Draggable ticket' : undefined}>
        {note && <span className={styles.note}>{note}</span>}
        <span className={styles.top}>
          <span className={cx(styles.type, styles[ticket.type])}>{ticket.type === 'bug' ? `🐞 ${typeLabel(ticket.type)}` : `✨ ${typeLabel(ticket.type)}`}</span>
          <span className={styles.number}>{`#${ticket.number}`}</span>
        </span>
        <span className={styles.title}>{ticket.title}</span>
        <span className={styles.foot}>
          <span className={styles.priority}>{priorityLabel(ticket.priority)}</span>
          {ticket.area && <span className={styles.area}>{areaLabel(ticket.area)}</span>}
          {ticket.commentCount > 0 && (
            <span className={styles.comments} aria-label={`${ticket.commentCount} comments`}>
              {`💬 ${ticket.commentCount}`}
            </span>
          )}
          {ticket.images.length > 0 && (
            <span className={styles.comments} aria-label={`${ticket.images.length} screenshots`}>
              {`🖼 ${ticket.images.length}`}
            </span>
          )}
          {ticket.assignee && <Image src={ticket.assignee.imageUrl} alt={`Assigned to ${ticket.assignee.name}`} title={ticket.assignee.name} width={22} height={22} className={styles.avatar} />}
        </span>
      </button>
    </li>
  );
}
