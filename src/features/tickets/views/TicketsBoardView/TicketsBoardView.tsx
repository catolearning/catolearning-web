'use client';

import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useAuth } from '@/features/auth';
import TicketCard from '@/features/tickets/components/TicketCard';
import TicketDrawer from '@/features/tickets/components/TicketDrawer';
import { areaLabel, isArchived, statusLabel } from '@/features/tickets/lib/tickets';
import { useMoveTicket, useTicketBoard } from '@/features/tickets/queries/tickets';
import type { Ticket, TicketBoard, TicketInput, TicketStatus } from '@/features/tickets/types';
import FilterBar, { optionsFrom, useListSearch, type ListFilter } from '@/shared/data-table/FilterBar';
import cx from '@/shared/lib/cx';
import { usePageAccess } from '@/shared/lib/pageAccess';
import { DONE_ON_BOARD_DAYS, TICKET_COLUMNS, TICKET_PRIORITIES, TICKET_TYPES } from '@/shared/tickets';
import Button from '@/shared/ui/Button';
import { IconPlus } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from './TicketsBoardView.module.css';

const COLUMN_PREFIX = 'column:';
const byPosition = (a: Ticket, b: Ticket) => a.position - b.position || a.createdAt.localeCompare(b.createdAt);

// The admin Tickets board: bug reports and feature requests as cards in Backlog → To do → In progress →
// In review → Done. Managers drag cards between and within columns (or change Status in the ticket);
// on phones one column shows at a time. Won't do, and Done after 30 days, move to Closed.
export default function TicketsBoardView() {
  const boardQuery = useTicketBoard();
  return <QueryState queries={[boardQuery]}>{(board) => <Board board={board} />}</QueryState>;
}

function Board({ board }: { board: TicketBoard }) {
  const { user } = useAuth();
  const toast = useToast();
  const canManage = usePageAccess() === 'manage';
  const move = useMoveTicket();
  const [view, setView] = useState<'board' | 'closed'>('board');
  const [phoneColumn, setPhoneColumn] = useState<TicketStatus>('backlog');
  const [open, setOpen] = useState<{ ticket: Ticket | null; defaults?: Partial<TicketInput> } | null>(null);
  const [dragging, setDragging] = useState<Ticket | null>(null);
  const [overColumn, setOverColumn] = useState<TicketStatus | null>(null);
  // For the 30-day cutoff, when the board opened is close enough.
  const [now] = useState(() => Date.now());
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const filters: ListFilter<Ticket>[] = [
    { id: 'type', label: 'Bugs and features', options: TICKET_TYPES.map((t) => ({ value: t.value, label: `${t.label}s` })), test: (t, v) => t.type === v },
    { id: 'priority', label: 'Any priority', options: TICKET_PRIORITIES.map((p) => ({ value: p.value, label: p.label })), test: (t, v) => t.priority === v },
    {
      id: 'assignee',
      label: 'Anyone',
      options: [{ value: 'none', label: 'Not assigned' }, ...board.people.map((p) => ({ value: p._id, label: p.name || 'Unnamed admin' }))],
      test: (t, v) => (v === 'none' ? !t.assignee : t.assignee?._id === v),
    },
    { id: 'area', label: 'Any page', options: optionsFrom(board.tickets, (t) => (t.area ? { value: t.area, label: areaLabel(t.area) } : null)), test: (t, v) => t.area === v },
    {
      id: 'mine',
      label: 'Everyone’s',
      options: [
        { value: 'assigned', label: 'Assigned to me' },
        { value: 'raised', label: 'Raised by me' },
      ],
      test: (t, v) => (v === 'assigned' ? t.assignee?._id === user?._id : t.reporter?._id === user?._id),
    },
  ];
  const list = useListSearch(board.tickets, {
    searchKeys: ['title', 'description', 'steps', 'expected', 'actual', 'closeReason'],
    searchText: (t) => `#${t.number} ${areaLabel(t.area)} ${t.assignee?.name ?? ''} ${t.reporter?.name ?? ''}`,
    filters,
  });

  const shown = list.filtered.filter((t) => !isArchived(t, now));
  const closed = list.filtered.filter((t) => isArchived(t, now)).sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''));
  const columnOf = (status: TicketStatus) => shown.filter((t) => t.status === status).sort(byPosition);
  // Places are counted in the whole column, so a drop lands right even while filters hide some cards.
  const fullColumn = (status: TicketStatus) => board.tickets.filter((t) => t.status === status && !isArchived(t, now)).sort(byPosition);
  const statusOfTarget = (id: string): TicketStatus | null =>
    id.startsWith(COLUMN_PREFIX) ? (id.slice(COLUMN_PREFIX.length) as TicketStatus) : (board.tickets.find((t) => t._id === id)?.status ?? null);

  const onDragStart = ({ active }: DragStartEvent) => setDragging(board.tickets.find((t) => t._id === active.id) ?? null);
  const onDragOver = ({ over }: DragOverEvent) => setOverColumn(over ? statusOfTarget(String(over.id)) : null);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    setOverColumn(null);
    const ticket = board.tickets.find((t) => t._id === active.id);
    const status = over ? statusOfTarget(String(over.id)) : null;
    if (!ticket || !status || !over) return;
    const column = fullColumn(status);
    const overId = String(over.id);
    // On a card: its place (taken from it); on the column itself: the bottom.
    let index = overId.startsWith(COLUMN_PREFIX) ? column.filter((t) => t._id !== ticket._id).length : column.findIndex((t) => t._id === overId);
    if (index < 0) index = column.length;
    if (status === ticket.status && column[index]?._id === ticket._id) return;
    move.mutate({ id: ticket._id, status, index }, { onError: (error) => toast.error(error.message) });
  };

  return (
    <div className={styles.page}>
      <FilterBar
        state={list}
        placeholder="Search tickets, #number or people…"
        actions={
          canManage && (
            <Button size="sm" onClick={() => setOpen({ ticket: null })}>
              <IconPlus className={styles.icon} /> New ticket
            </Button>
          )
        }
      />

      <div className={styles.views} role="tablist" aria-label="Show">
        <button type="button" role="tab" aria-selected={view === 'board'} className={cx(styles.viewTab, view === 'board' && styles.active)} onClick={() => setView('board')}>
          {`Board (${shown.length})`}
        </button>
        <button type="button" role="tab" aria-selected={view === 'closed'} className={cx(styles.viewTab, view === 'closed' && styles.active)} onClick={() => setView('closed')}>
          {`Closed (${closed.length})`}
        </button>
      </div>

      {view === 'board' ? (
        <>
          {/* Phones: one column at a time. */}
          <div className={styles.phoneTabs} role="tablist" aria-label="Column">
            {TICKET_COLUMNS.map((c) => (
              <button
                key={c.value}
                type="button"
                role="tab"
                aria-selected={phoneColumn === c.value}
                className={cx(styles.phoneTab, phoneColumn === c.value && styles.active)}
                onClick={() => setPhoneColumn(c.value)}
              >
                {`${c.label} ${columnOf(c.value).length}`}
              </button>
            ))}
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => (setDragging(null), setOverColumn(null))}>
            <div className={styles.board}>
              {TICKET_COLUMNS.map((c) => (
                <Column
                  key={c.value}
                  status={c.value}
                  label={c.label}
                  tickets={columnOf(c.value)}
                  highlighted={overColumn === c.value && dragging?.status !== c.value}
                  phoneHidden={phoneColumn !== c.value}
                  canManage={canManage}
                  onOpen={(ticket) => setOpen({ ticket })}
                  onAdd={() => setOpen({ ticket: null, defaults: { status: c.value } })}
                />
              ))}
            </div>
            <DragOverlay>{dragging && <div className={styles.overlay}>{`#${dragging.number} ${dragging.title}`}</div>}</DragOverlay>
          </DndContext>
          <p className={styles.note}>{`Done tickets move to Closed ${DONE_ON_BOARD_DAYS} days after they’re done.${canManage ? ' Drag a card to move it, or change its Status inside.' : ''}`}</p>
        </>
      ) : (
        <DndContext>
          <SortableContext items={closed.map((t) => t._id)}>
            {closed.length ? (
              <ul className={styles.closed}>
                {closed.map((t) => (
                  <TicketCard key={t._id} ticket={t} draggable={false} note={`${statusLabel(t.status)}${t.closeReason ? `: ${t.closeReason}` : ''}`} onOpen={() => setOpen({ ticket: t })} />
                ))}
              </ul>
            ) : (
              <p className={styles.note}>No closed tickets match.</p>
            )}
          </SortableContext>
        </DndContext>
      )}

      {open && (
        <TicketDrawer
          key={open.ticket?._id ?? 'new'}
          ticket={open.ticket && (board.tickets.find((t) => t._id === open.ticket!._id) ?? open.ticket)}
          people={board.people}
          defaults={open.defaults}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

interface ColumnProps {
  status: TicketStatus;
  label: string;
  tickets: Ticket[];
  highlighted: boolean;
  phoneHidden: boolean;
  canManage: boolean;
  onOpen: (ticket: Ticket) => void;
  onAdd: () => void;
}

function Column({ status, label, tickets, highlighted, phoneHidden, canManage, onOpen, onAdd }: ColumnProps) {
  const { setNodeRef } = useDroppable({ id: `${COLUMN_PREFIX}${status}`, disabled: !canManage });
  const headingId = `column-${status}`;
  return (
    <section ref={setNodeRef} className={cx(styles.column, highlighted && styles.highlighted, phoneHidden && styles.phoneHidden)} aria-labelledby={headingId}>
      <header className={styles.columnHead}>
        <h2 id={headingId} className={styles.columnTitle}>
          {label}
        </h2>
        <span className={styles.count}>{tickets.length}</span>
        {canManage && (
          <button type="button" className={styles.add} onClick={onAdd} aria-label={`New ticket in ${label}`} title={`New ticket in ${label}`}>
            <IconPlus className={styles.icon} />
          </button>
        )}
      </header>
      <SortableContext items={tickets.map((t) => t._id)} strategy={verticalListSortingStrategy}>
        <ul className={styles.cards}>
          {tickets.map((t) => (
            <TicketCard key={t._id} ticket={t} draggable={canManage} onOpen={() => onOpen(t)} />
          ))}
          {!tickets.length && <li className={styles.empty}>{canManage ? 'Drop a card here' : 'Nothing here'}</li>}
        </ul>
      </SortableContext>
    </section>
  );
}
