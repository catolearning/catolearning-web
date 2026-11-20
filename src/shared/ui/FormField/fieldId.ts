'use client';

import { createContext, useContext } from 'react';

// FormField hands its generated id to the control inside it, so the <label>
// is tied to the input without every caller passing ids around.
export const FieldIdContext = createContext<string | undefined>(undefined);

export const useFieldId = (id?: string) => {
  const contextId = useContext(FieldIdContext);
  return id ?? contextId;
};

// The hint and error under a field, for the control's aria-describedby, and whether it's invalid.
export const FieldStateContext = createContext<{ describedBy?: string; invalid: boolean }>({ invalid: false });

/** aria-describedby / aria-invalid for a control inside a FormField; a control's own props win. */
export function useFieldAria(props: { 'aria-describedby'?: string; 'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling' }) {
  const state = useContext(FieldStateContext);
  return {
    'aria-describedby': props['aria-describedby'] ?? state.describedBy,
    'aria-invalid': props['aria-invalid'] ?? (state.invalid || undefined),
  };
}
