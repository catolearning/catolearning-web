'use client';

import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { OPTION_LETTERS } from '@/features/tests/lib/sections';
import type { AdminQuestion } from '@/features/tests/types';
import { IconEdit, IconGrip, IconTrash } from '@/shared/ui/icons';
import styles from './QuestionList.module.css';

interface QuestionListProps {
  questions: AdminQuestion[];
  /** Number of the first question, counting earlier sections. */
  startAt: number;
  /** Each question's own number, for search results that skip some. */
  numbers?: number[];
  onEdit: (question: AdminQuestion) => void;
  onDelete: (question: AdminQuestion) => void;
  /** The section's question ids in their new order. Left out, the list can't be dragged (search results). */
  onReorder?: (ids: string[]) => void;
}

function Row({ question, number, sortable, onEdit, onDelete }: { question: AdminQuestion; number: number; sortable: boolean } & Pick<QuestionListProps, 'onEdit' | 'onDelete'>) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: question._id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }} className={styles.row}>
      {sortable ? (
        <button type="button" {...attributes} {...listeners} className={styles.grip} aria-label={`Drag to reorder question ${number}`}>
          <IconGrip />
        </button>
      ) : (
        <span className={styles.grip} aria-hidden />
      )}
      <span className={styles.number}>{number}</span>
      <button type="button" className={styles.text} onClick={() => onEdit(question)}>
        {question.text || (question.imageUrl ? '(Image question)' : '')}
      </button>
      <span className={styles.answer} title="Correct option">
        {OPTION_LETTERS[question.correctIndex]}
      </span>
      <button type="button" className={styles.icon} onClick={() => onEdit(question)} aria-label={`Edit question ${number}`}>
        <IconEdit />
      </button>
      <button type="button" className={styles.icon} onClick={() => onDelete(question)} aria-label={`Delete question ${number}`}>
        <IconTrash />
      </button>
    </li>
  );
}

// One section's questions, dragged into order. Moving a question to another
// section is done from its edit drawer.
export default function QuestionList({ questions, startAt, numbers, onEdit, onDelete, onReorder }: QuestionListProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!onReorder || !over || active.id === over.id) return;
    const ids = questions.map((q) => q._id);
    onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={questions.map((q) => q._id)} strategy={verticalListSortingStrategy}>
        <ol className={styles.list}>
          {questions.map((q, i) => (
            <Row key={q._id} question={q} number={numbers?.[i] ?? startAt + i} sortable={Boolean(onReorder)} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}
