'use client';

import { useState } from 'react';
import Image from 'next/image';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Button from '@/shared/ui/Button';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { IconGrip } from '@/shared/ui/icons';
import { usePageAccess } from '@/shared/lib/pageAccess';
import cx from '@/shared/lib/cx';
import styles from './OrderButton.module.css';

export interface OrderItem {
  id: string;
  title: string;
  imageUrl?: string;
  /** A short status beside the title (Draft, Published…). */
  note?: string;
}

interface OrderButtonProps {
  /** Every item, in the current order. */
  items: OrderItem[];
  /** Saves every id in the new order. */
  onSave: (ids: string[]) => Promise<unknown>;
  /** Plural, lowercase: "courses". */
  noun: string;
  /** Where the order shows, said in the window. */
  hint: string;
}

function Row({ item, index, count, onMove }: { item: OrderItem; index: number; count: number; onMove: (to: number) => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <li ref={setNodeRef} className={cx(styles.row, isDragging && styles.dragging)} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button type="button" ref={setActivatorNodeRef} className={styles.grip} aria-label={`Drag ${item.title}`} {...attributes} {...listeners}>
        <IconGrip />
      </button>
      <span className={styles.number}>{index + 1}</span>
      {item.imageUrl ? <Image src={item.imageUrl} alt="" width={64} height={36} className={styles.thumb} /> : <span className={styles.thumb} />}
      <span className={styles.text}>
        <span className={styles.title}>{item.title}</span>
        {item.note && <span className={styles.note}>{item.note}</span>}
      </span>
      <span className={styles.moves}>
        <button type="button" className={styles.move} disabled={index === 0} onClick={() => onMove(0)} aria-label={`Move ${item.title} to the top`} title="Move to top">
          ⤒
        </button>
        <button
          type="button"
          className={styles.move}
          disabled={index === count - 1}
          onClick={() => onMove(count - 1)}
          aria-label={`Move ${item.title} to the bottom`}
          title="Move to bottom"
        >
          ⤓
        </button>
      </span>
    </li>
  );
}

// "Change order" beside a list's New button: a window listing every item, dragged into place (or sent
// to the top or bottom), saved at once. Used where the order is what the public sees (courses, series),
// so it's arranged here rather than by dragging the searched, filtered and paged table.
export default function OrderButton({ items, onSave, noun, hint }: OrderButtonProps) {
  const canChange = usePageAccess() === 'manage';
  const [order, setOrder] = useState<OrderItem[] | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  if (!canChange || items.length < 2) return null;
  const changed = order != null && order.some((item, i) => item.id !== items[i]?.id);
  const close = () => setOrder(null);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!order || !over || active.id === over.id) return;
    const ids = order.map((i) => i.id);
    setOrder(arrayMove(order, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };

  const save = async () => {
    if (!order) return;
    setSaving(true);
    try {
      await onSave(order.map((i) => i.id));
      toast.success('Order saved');
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the order");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button variant="secondary" onClick={() => setOrder(items)}>
        Change order
      </Button>
      {order && (
        <Modal onClose={close} className={styles.modal} closeOnEscape={!changed}>
          <ModalHeader title={`Order of ${noun}`} onClose={close} />
          <p className={styles.hint}>{hint} Drag a row by its handle, or send it to the top or bottom.</p>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={order.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <ol className={styles.list}>
                {order.map((item, index) => (
                  <Row key={item.id} item={item} index={index} count={order.length} onMove={(to) => setOrder(arrayMove(order, index, to))} />
                ))}
              </ol>
            </SortableContext>
          </DndContext>
          <div className={styles.footer}>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button onClick={save} disabled={!changed || saving}>
              {saving ? 'Saving…' : 'Save order'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
