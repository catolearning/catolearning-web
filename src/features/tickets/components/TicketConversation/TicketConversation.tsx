'use client';

import Image from 'next/image';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { useAuth } from '@/features/auth';
import { useAddComment, useDeleteComment, useTicket } from '@/features/tickets/queries/tickets';
import type { TicketComment, TicketEvent } from '@/features/tickets/types';
import { formatDateTime } from '@/shared/lib/format';
import Button from '@/shared/ui/Button';
import Textarea from '@/shared/ui/Textarea';
import { useToast } from '@/shared/ui/Toast';
import styles from './TicketConversation.module.css';

// How each history line reads after the person's name.
const EVENT_TEXT: Record<string, (detail: string) => string> = {
  created: (d) => `raised it in ${d}`,
  moved: (d) => `moved it: ${d}`,
  assigned: (d) => `assigned it ${d}`,
  priority: (d) => `changed the priority: ${d}`,
  type: (d) => `changed the type: ${d}`,
  renamed: (d) => `renamed it “${d}”`,
  edited: (d) => `edited the ${d}`,
};

type Entry = { kind: 'comment'; at: string; comment: TicketComment } | { kind: 'event'; at: string; event: TicketEvent };

// A ticket's comments and history in one timeline, oldest first, with a box to comment. Everyone who can
// open the board may comment (view-only staff too); people take back only their own comments.
export default function TicketConversation({ ticketId }: { ticketId: string }) {
  const { user, permissions } = useAuth();
  const toast = useToast();
  const ticketQuery = useTicket(ticketId);
  const add = useAddComment();
  const remove = useDeleteComment();
  const [body, setBody] = useState('');

  const entries: Entry[] = ticketQuery.data
    ? [
        ...ticketQuery.data.comments.map((comment): Entry => ({ kind: 'comment', at: comment.createdAt, comment })),
        ...ticketQuery.data.events.map((event): Entry => ({ kind: 'event', at: event.createdAt, event })),
      ].sort((a, b) => a.at.localeCompare(b.at))
    : [];

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!body.trim()) return;
    add.mutate({ ticketId, body }, { onSuccess: () => setBody(''), onError: (error) => toast.error(error.message) });
  };
  // Ctrl/⌘+Enter posts; it shouldn't also save the ticket's form around it.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.key.toLowerCase() === 's')) {
      e.preventDefault();
      e.stopPropagation();
      submit();
    }
  };

  return (
    <section className={styles.section} aria-labelledby="conversation-heading">
      <h3 id="conversation-heading" className={styles.heading}>
        {`Comments and history${ticketQuery.data?.comments.length ? ` (${ticketQuery.data.comments.length} comments)` : ''}`}
      </h3>
      {ticketQuery.isPending && <p className={styles.muted}>Loading…</p>}
      <ol className={styles.timeline}>
        {entries.map((entry) =>
          entry.kind === 'event' ? (
            <li key={entry.event._id} className={styles.event}>
              <span className={styles.dot} aria-hidden="true" />
              <span>
                <strong>{entry.event.actor?.name || 'A former admin'}</strong> {(EVENT_TEXT[entry.event.kind] ?? ((d: string) => d))(entry.event.detail)}
                <span className={styles.when}>{` · ${formatDateTime(entry.at)}`}</span>
              </span>
            </li>
          ) : (
            <li key={entry.comment._id} className={styles.comment}>
              <Image src={entry.comment.author?.imageUrl ?? '/assets/profile_img.png'} alt="" width={28} height={28} className={styles.avatar} />
              <div className={styles.bubble}>
                <p className={styles.byline}>
                  <strong>{entry.comment.author?.name || 'A former admin'}</strong>
                  <span className={styles.when}>{formatDateTime(entry.at)}</span>
                  {(entry.comment.author?._id === user?._id || permissions === null) && (
                    <button
                      type="button"
                      className={styles.delete}
                      onClick={() => remove.mutate({ ticketId, commentId: entry.comment._id }, { onError: (error) => toast.error(error.message) })}
                    >
                      Delete
                    </button>
                  )}
                </p>
                <p className={styles.body}>{entry.comment.body}</p>
              </div>
            </li>
          )
        )}
      </ol>
      {/* Not a nested <form>: the ticket's own form surrounds it. */}
      <div className={styles.compose}>
        <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={onKeyDown} maxLength={5000} placeholder="Write a comment…" aria-label="Comment" />
        <div className={styles.composeFoot}>
          <span className={styles.muted}>Ctrl/⌘+Enter to post</span>
          <Button size="sm" onClick={() => submit()} disabled={add.isPending || !body.trim()}>
            {add.isPending ? 'Posting…' : 'Comment'}
          </Button>
        </div>
      </div>
    </section>
  );
}
