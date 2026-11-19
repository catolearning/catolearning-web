import type { MaterialItem } from '@/features/materials/types';

// Reading a study material's modules → submodules → PDFs. Used by the API (server) and the pages.

/** A study material's thumbnail: 16:9, like a test series'. */
export const MATERIAL_THUMBNAIL = { width: 1280, height: 720 } as const;

export const materialItems = (content: { submodules: { items: MaterialItem[] }[] }[]): MaterialItem[] => content.flatMap((m) => m.submodules.flatMap((s) => s.items));

/** What it costs after its own discount, rounded to the rupee. */
export const materialPrice = (m: { price: number; discount: number }) => Math.max(0, Math.round(m.price - ((m.discount || 0) * m.price) / 100));

/** Where its page is. */
export const materialPath = (m: { slug: string }) => `/study-materials/${m.slug}`;

/** Where one of its PDFs is read (the protected viewer, in its own tab). */
export const materialReaderPath = (m: { slug: string }, documentId: string) => `/study-materials/${m.slug}/read/${documentId}`;
