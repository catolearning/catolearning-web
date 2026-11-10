import type { TestSection } from '@/features/tests/types';

/** A new section in the UGC NET pattern: 2 marks a question, no negative marking. */
export const newSection = (title: string): TestSection => ({ id: crypto.randomUUID(), title, marksPerQuestion: 2, negativeMarks: 0 });

export const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
