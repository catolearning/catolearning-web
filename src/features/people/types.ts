// Educator and student types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { Permissions } from '@/shared/permissions';
import type { Id, ISODate, PersonSummary, User } from '@/shared/types';

// A profile shown on courses; educators don't sign in.
export interface Educator extends PersonSummary {
  bio?: string;
  courseCount: number;
}

export interface Student extends User {
  joinedAt: ISODate;
  enrollmentCount: number;
  /** The college they joined through its link, if any. */
  college: { _id: Id; name: string } | null;
  collegeJoinedAt: ISODate | null;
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

export type EducatorInput = Omit<Educator, '_id' | 'courseCount'>;
export type StudentInput = Omit<Student, '_id' | 'joinedAt' | 'enrollmentCount' | 'college' | 'collegeJoinedAt'> & { collegeId?: Id | null };
