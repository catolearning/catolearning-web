'use client';

import { createContext, useContext } from 'react';
import type { Access } from '@/shared/permissions';

// What the signed-in admin may do on the page they're on: 'manage' for full admins and for staff
// whose role manages it, 'view' for a view-only role. The admin panel sets it; lists and forms read
// it to hide Add, Edit and Delete. The server enforces the same rule on every request.
const PageAccessContext = createContext<Access>('manage');

export const PageAccessProvider = PageAccessContext.Provider;

export const usePageAccess = () => useContext(PageAccessContext);
