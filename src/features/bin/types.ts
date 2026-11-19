// API contract for the admin Bin. src/server/serializers.ts and
// src/server/bin.ts build these shapes; change both together.

export type BinKind = 'course' | 'mockTest' | 'mockSection' | 'mockQuestion' | 'video' | 'videoCollection' | 'file' | 'fileCollection' | 'educator' | 'testimonial' | 'coupon' | 'campaign' | 'bundle' | 'testSeries' | 'liveTest' | 'liveSeries' | 'studyMaterial' | 'expense' | 'college' | 'ticket';

/** What a delete that went to the Bin returns, for its Undo button. */
export interface BinReceipt {
  binItemId: string;
  label: string;
  kind: BinKind;
}

export interface BinEntry {
  _id: string;
  kind: BinKind;
  label: string;
  /** e.g. "150 questions, 3 attempts". */
  detail: string;
  deletedAt: string;
  deletedByName: string | null;
  /** When it's deleted for good. */
  purgeAt: string;
}
