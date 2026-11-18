'use client';

import dynamic from 'next/dynamic';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import ScreenshotsField from '@/features/tickets/components/ScreenshotsField';
import TicketConversation from '@/features/tickets/components/TicketConversation';
import { useCreateTicket, useDeleteTicket, useUpdateTicket } from '@/features/tickets/queries/tickets';
import type { Ticket, TicketInput } from '@/features/tickets/types';
import { useUndoDelete } from '@/features/bin';
import { formatDateTime } from '@/shared/lib/format';
import { usePageAccess } from '@/shared/lib/pageAccess';
import { ADMIN_PAGES } from '@/shared/permissions';
import { TICKET_COLUMNS, TICKET_PRIORITIES, TICKET_TYPES, WONT_DO } from '@/shared/tickets';
import type { PersonSummary } from '@/shared/types';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import Drawer, { DrawerBody, DrawerFooter, DrawerHeader, DrawerTitle } from '@/shared/ui/Drawer';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import Select from '@/shared/ui/Select';
import Textarea from '@/shared/ui/Textarea';
import { useToast } from '@/shared/ui/Toast';
import styles from './TicketDrawer.module.css';

const RichTextEditor = dynamic(() => import('@/shared/ui/RichTextEditor'), { ssr: false, loading: () => <div className={styles.editorLoading} /> });

const PAGE_GROUPS = [...new Set(ADMIN_PAGES.map((p) => p.group))];

const blank = (defaults: Partial<TicketInput>): TicketInput => ({
  type: 'bug',
  title: '',
  description: '',
  priority: 'medium',
  status: 'backlog',
  area: '',
  steps: '',
  expected: '',
  actual: '',
  closeReason: '',
  images: [],
  assigneeId: null,
  ...defaults,
});

const inputOf = (t: Ticket): TicketInput => ({
  type: t.type,
  title: t.title,
  description: t.description,
  priority: t.priority,
  status: t.status,
  area: t.area,
  steps: t.steps,
  expected: t.expected,
  actual: t.actual,
  closeReason: t.closeReason,
  images: t.images,
  assigneeId: t.assignee?._id ?? null,
});

interface TicketDrawerProps {
  /** Null: raising a new one. */
  ticket: Ticket | null;
  people: PersonSummary[];
  /** Starting values for a new one (e.g. its column). */
  defaults?: Partial<TicketInput>;
  onClose: () => void;
}

// Raise a ticket, or open one to read and change it. Saves on Ctrl/⌘+S and asks before throwing away
// typed changes. View-only staff see it read only.
export default function TicketDrawer({ ticket, people, defaults = {}, onClose }: TicketDrawerProps) {
  const toast = useToast();
  const canManage = usePageAccess() === 'manage';
  const create = useCreateTicket();
  const update = useUpdateTicket();
  const remove = useDeleteTicket();
  const undoDelete = useUndoDelete();
  const [initial] = useState(() => (ticket ? inputOf(ticket) : blank(defaults)));
  const [form, setForm] = useState(initial);
  const [confirm, setConfirm] = useState<'close' | 'delete' | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const saving = create.isPending || update.isPending;
  const set = (patch: Partial<TicketInput>) => setForm((f) => ({ ...f, ...patch }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    const done = {
      onSuccess: (saved: Ticket) => (toast.success(ticket ? `Ticket #${saved.number} saved` : `Ticket #${saved.number} raised`), onClose()),
      onError: (error: Error) => toast.error(error.message),
    };
    if (ticket) update.mutate({ id: ticket._id, input: form }, done);
    else create.mutate(form, done);
  };
  const requestClose = () => (dirty ? setConfirm('close') : onClose());
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      (e.currentTarget as HTMLFormElement).requestSubmit();
    }
  };

  return (
    <Drawer as="form" size="lg" onSubmit={submit} onKeyDown={onKeyDown} onClose={requestClose} closeOnEscape={!confirm}>
      <DrawerHeader onClose={requestClose}>
        <DrawerTitle>{ticket ? `#${ticket.number} ${ticket.title}` : 'Raise a ticket'}</DrawerTitle>
        {ticket && (
          <p className={styles.meta}>
            {`Raised by ${ticket.reporter?.name || 'a former admin'} · ${formatDateTime(ticket.createdAt)}`}
            {ticket.updatedAt !== ticket.createdAt && ` · updated ${formatDateTime(ticket.updatedAt)}`}
            {ticket.closedAt && ` · closed ${formatDateTime(ticket.closedAt)}`}
          </p>
        )}
      </DrawerHeader>

      <DrawerBody className={styles.body}>
        <fieldset disabled={!canManage} className={styles.fields}>
          <div className={styles.types} role="radiogroup" aria-label="Type">
            {TICKET_TYPES.map((t) => (
              <label key={t.value} className={styles.typeOption}>
                <input type="radio" name="type" value={t.value} checked={form.type === t.value} onChange={() => set({ type: t.value })} />
                <span>{t.value === 'bug' ? '🐞 Bug: something is broken' : '✨ Feature: something new or better'}</span>
              </label>
            ))}
          </div>

          <FormField label="Title">
            <Input value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} required autoFocus={!ticket} placeholder={form.type === 'bug' ? 'e.g. Coupon preview shows the old price' : 'e.g. Let students download a receipt again'} />
          </FormField>

          <div className={styles.row}>
            <FormField label="Priority">
              <Select value={form.priority} onChange={(e) => set({ priority: e.target.value as TicketInput['priority'] })}>
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Status">
              <Select value={form.status} onChange={(e) => set({ status: e.target.value as TicketInput['status'] })}>
                {[...TICKET_COLUMNS, WONT_DO].map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          {form.status === WONT_DO.value && (
            <FormField label="Why it won’t be done" hint="e.g. “Duplicate of #4” or “Works as intended”.">
              <Input value={form.closeReason} onChange={(e) => set({ closeReason: e.target.value })} maxLength={500} />
            </FormField>
          )}

          <div className={styles.row}>
            <FormField label="Page it’s about">
              <Select value={form.area} onChange={(e) => set({ area: e.target.value })}>
                <option value="">Not one page</option>
                {PAGE_GROUPS.map((group) => (
                  <optgroup key={group} label={group}>
                    {ADMIN_PAGES.filter((p) => p.group === group).map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </FormField>
            <FormField label="Assigned to">
              <Select value={form.assigneeId ?? ''} onChange={(e) => set({ assigneeId: e.target.value || null })}>
                <option value="">Nobody yet</option>
                {people.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name || 'Unnamed admin'}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <FormField label="Description">
            {canManage ? (
              <RichTextEditor value={form.description} onChange={(description) => set({ description })} />
            ) : (
              // Sanitized on the server when saved.
              <div className={styles.readOnly} dangerouslySetInnerHTML={{ __html: form.description || '<p>No description.</p>' }} />
            )}
          </FormField>

          {form.type === 'bug' && (
            <>
              <FormField label="Steps to make it happen" hint="One per line: where you were and what you clicked.">
                <Textarea rows={4} value={form.steps} onChange={(e) => set({ steps: e.target.value })} maxLength={5000} />
              </FormField>
              <div className={styles.row}>
                <FormField label="What should happen">
                  <Textarea rows={3} value={form.expected} onChange={(e) => set({ expected: e.target.value })} maxLength={2000} />
                </FormField>
                <FormField label="What happens instead">
                  <Textarea rows={3} value={form.actual} onChange={(e) => set({ actual: e.target.value })} maxLength={2000} />
                </FormField>
              </div>
            </>
          )}

          <FormField label="Screenshots">
            <ScreenshotsField value={form.images} onChange={(update) => setForm((f) => ({ ...f, images: update(f.images) }))} disabled={!canManage} />
          </FormField>
        </fieldset>

        {ticket && <TicketConversation ticketId={ticket._id} />}
      </DrawerBody>

      <DrawerFooter>
        {ticket && canManage && (
          <Button variant="ghost" className={styles.delete} onClick={() => setConfirm('delete')}>
            Delete
          </Button>
        )}
        <Button variant="secondary" onClick={requestClose}>
          {canManage ? 'Cancel' : 'Close'}
        </Button>
        {canManage && (
          <Button type="submit" disabled={saving || !form.title.trim() || (ticket != null && !dirty)}>
            {saving ? 'Saving…' : ticket ? 'Save' : 'Raise ticket'}
          </Button>
        )}
      </DrawerFooter>

      {confirm === 'close' && (
        <ConfirmDialog
          title="Discard your changes?"
          message="What you typed in this ticket will be lost."
          confirmLabel="Discard"
          onCancel={() => setConfirm(null)}
          onConfirm={onClose}
        />
      )}
      {confirm === 'delete' && ticket && (
        <ConfirmDialog
          title="Delete this ticket?"
          message="It moves to the Bin, where you can restore it for 7 days."
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            remove.mutate(ticket._id, { onSuccess: (receipt) => (undoDelete(receipt, 'Ticket deleted'), onClose()), onError: (error) => toast.error(error.message) });
          }}
        />
      )}
    </Drawer>
  );
}
