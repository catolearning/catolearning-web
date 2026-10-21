'use client';

import { createContext, useContext } from 'react';

// FormField hands its generated id to the control inside it, so the <label>
// is tied to the input without every caller passing ids around.
export const FieldIdContext = createContext<string | undefined>(undefined);

export const useFieldId = (id?: string) => {
  const contextId = useContext(FieldIdContext);
  return id ?? contextId;
};
