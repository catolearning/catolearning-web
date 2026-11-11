import type { Bundle, BundleInput } from '@/features/courses/types';
import type { BinReceipt } from '@/features/bin';
import { http } from '@/api/http';

/** `courseId`: only bundles that include it. */
export const listBundles = (courseId?: string) => http.get<Bundle[]>('/bundles', { courseId });

/** By id or slug; null when it isn't on sale. */
export const getBundle = (idOrSlug: string) => http.get<Bundle | null>(`/bundles/${encodeURIComponent(idOrSlug)}`);

export const createBundle = (input: BundleInput) => http.post<Bundle>('/bundles', input);

export const updateBundle = (id: string, input: Partial<BundleInput>) => http.patch<Bundle>(`/bundles/${id}`, input);

export const deleteBundle = (id: string) => http.delete<BinReceipt>(`/bundles/${id}`);
