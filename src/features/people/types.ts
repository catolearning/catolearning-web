// Educator and student types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { Permissions } from '@/shared/permissions';
import type { Id, ISODate, PersonSummary, User } from '@/shared/types';

// A profile shown on courses. An admin can let one Google account sign in to the educator panel as it.
export interface Educator extends PersonSummary {
  bio?: string;
  courseCount: number;
  /** The account that signs in as this educator; null when nobody does. */
  account: { email: string; hasSignedIn: boolean } | null;
  /** What they may do in the Video and File Libraries from their panel. */
  abilities: { canCreateCollections: boolean; canUpload: boolean; canEditOwnUploads: boolean; uploadsNeedApproval: boolean };
}

export interface Student extends User {
  joinedAt: ISODate;
  enrollmentCount: number;
  /** The college they joined through its link, if any. */
  college: { _id: Id; name: string } | null;
  collegeJoinedAt: ISODate | null;
  /** The main number (from checkout, used for WhatsApp), saved like +919847012345. */
  phone: string | null;
  /** More numbers an admin added, e.g. a parent's. */
  otherPhones: { number: string; label: string }[];
}

/** A college whose students are grouped together (they join through /join/<code>). */
export interface College {
  _id: Id;
  name: string;
  place: string;
  /** The join code in its link. */
  code: string;
  /** Off: its link stops adding students. */
  isOpen: boolean;
  studentCount: number;
  createdAt: ISODate;
}

export type CollegeInput = Pick<College, 'name' | 'place' | 'code' | 'isOpen'>;

/** What adding students to a college did (`name` is the college's). */
export interface CollegeStudentsAdded {
  name: string;
  /** Put in it from no college. */
  added: number;
  /** Moved from another college. */
  moved: number;
  /** New student accounts made from emails. */
  created: number;
  alreadyIn: number;
  skipped: { email: string; reason: string }[];
}

/** Students to add: accounts picked from the list, and people by email. */
export interface CollegeStudentsInput {
  studentIds: string[];
  people: { name: string; email: string }[];
}

/** What a join link shows before signing in. */
export interface CollegeInvite {
  name: string;
  place: string;
  isOpen: boolean;
}

// Someone who can open the admin panel.
export interface Admin extends User {
  joinedAt: ISODate;
  /** Listed in ADMIN_EMAILS on the server, so it can only be removed there. */
  fromServerConfig: boolean;
  isYou: boolean;
  /** Added by email but hasn't signed in with Google yet. */
  hasSignedIn: boolean;
  /** A limited admin's role; null for a full admin. */
  staffRole: { _id: Id; name: string } | null;
}

/** A staff role: which admin pages its people may view or manage. */
export interface StaffRole {
  _id: Id;
  name: string;
  description: string;
  permissions: Permissions;
  /** How many people have it. */
  memberCount: number;
}

export type StaffRoleInput = Pick<StaffRole, 'name' | 'description' | 'permissions'>;

/** `signInEmail`: '' removes sign-in access; left out keeps it as it is. */
/** `signInEmail`: '' removes sign-in access; left out keeps it. `abilities`: their library switches. */
export type EducatorInput = Omit<Educator, '_id' | 'courseCount' | 'account' | 'abilities'> & { signInEmail?: string; abilities?: Partial<Educator['abilities']> };
export type StudentInput = Omit<Student, '_id' | 'joinedAt' | 'enrollmentCount' | 'college' | 'collegeJoinedAt' | 'phone' | 'otherPhones'> & {
  collegeId?: Id | null;
  /** As typed; empty clears it. */
  phone?: string;
  /** One per line, each optionally "Who: number". */
  otherPhones?: string;
};

/** Staff & roles → Enrollment emails: one row per admin. */
export interface EnrollmentAlert {
  _id: Id;
  name: string;
  email: string;
  imageUrl: string;
  /** off, each enrollment at once, or a summary around 8 pm India time. */
  mode: 'off' | 'instant' | 'daily';
  /** Only these courses (a bundle counts through its courses); empty: every purchase. */
  courseIds: Id[];
}
export type EnrollmentAlerts = EnrollmentAlert[];
