// Study materials as the frontend receives them from the API: PDF notes sold as a product of their
// own, in sections of PDFs from the File Library. Part of the contract the backend must satisfy.

import type { ISODate, Id } from '@/shared/types';

/** A PDF in a section. `title` and `sizeBytes` come from the File Library (absent for admins when the file is gone). */
export interface MaterialItem {
  documentId: Id;
  isPreviewFree: boolean;
  title?: string;
  sizeBytes?: number;
}

/** Like a course's: modules hold submodules, which hold PDFs. */
export interface MaterialSubmodule {
  submoduleId: string;
  title: string;
  items: MaterialItem[];
}

export interface MaterialModule {
  moduleId: string;
  title: string;
  submodules: MaterialSubmodule[];
}

export interface StudyMaterial {
  _id: Id;
  title: string;
  slug: string;
  /** Rich text (sanitized HTML). */
  description: string;
  exam: string;
  thumbnail: string;
  price: number;
  /** Percent off the price. */
  discount: number;
  content: MaterialModule[];
  /** How many PDFs it has (those the caller can see listed). */
  documentCount: number;
  /** Courses whose students get it included. */
  courseIds: Id[];
  isPublished: boolean;
  createdAt: ISODate;
  /** Its last save (the sitemap's lastmod). */
  updatedAt: ISODate;
}

/** What admins send: everything but ids and counts. */
export type StudyMaterialInput = {
  title: string;
  slug?: string;
  description?: string;
  exam?: string;
  thumbnail?: string;
  price: number;
  discount?: number;
  content?: { moduleId: string; title: string; submodules: { submoduleId: string; title: string; items: { documentId: Id; isPreviewFree: boolean }[] }[] }[];
  courseIds?: Id[];
  isPublished?: boolean;
};

/** The published study materials the signed-in student has (bought, or with one of its courses). */
export interface MaterialAccess {
  materialIds: Id[];
}
