'use client';

import { useCallback } from 'react';
import { useRestoreBinItem } from '@/features/bin/queries/bin';
import type { BinReceipt } from '@/features/bin/types';
import { useToast } from '@/shared/ui/Toast';

const isReceipt = (value: unknown): value is BinReceipt =>
  Boolean(value && typeof value === 'object' && typeof (value as BinReceipt).binItemId === 'string');

/**
 * After a delete that went to the Bin: "Moved to the Bin" with an Undo
 * button that restores it at once. Pass the delete's response; anything that
 * isn't a Bin receipt gets the plain `fallback` toast.
 */
export function useUndoDelete() {
  const toast = useToast();
  const restore = useRestoreBinItem();
  return useCallback(
    (result: unknown, fallback = 'Deleted') => {
      if (!isReceipt(result)) return toast.success(fallback);
      toast.success(`"${result.label}" moved to the Bin`, {
        action: {
          label: 'Undo',
          // A promise, not mutate() callbacks: the page that deleted may have unmounted by now.
          onClick: () =>
            restore.mutateAsync(result.binItemId).then(
              () => toast.success(`"${result.label}" restored`),
              (error: Error) => toast.error(error.message),
            ),
        },
      });
    },
    [restore, toast],
  );
}
