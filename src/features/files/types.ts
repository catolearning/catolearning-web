// API contract for the File Library (lesson PDFs on Bunny Storage).
// src/server/serializers.ts builds these shapes; change both together.

export interface FileCollection {
  _id: string;
  name: string;
  fileCount: number;
  totalBytes: number;
  createdAt: string;
  /** Made by an educator from their panel (null: an admin). */
  createdByEducatorId?: string | null;
}

export interface LibraryFile {
  /** Also the id lessons store in `attachments[].documentId`. */
  _id: string;
  title: string;
  /** The name it was uploaded with. */
  fileName: string;
  sizeBytes: number;
  /** Order within its collection. */
  position: number;
  collectionId: string;
  collectionName: string;
  createdAt: string;
  /** How many lessons show it. In-use files can't be deleted. */
  usedIn: number;
  /** The educator who uploaded it, and its approval, like a video's. */
  uploadedById: string | null;
  approval: 'approved' | 'pending' | 'rejected';
  approvalNote: string;
}

export interface LibraryFilePatch {
  title?: string;
  collectionId?: string;
}
