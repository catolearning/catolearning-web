// Basic types shared by every feature. The rest of the API contract lives
// in each feature's types.ts; together they're what the backend must return.

export type Id = string;
export type ISODate = string;

// Educators sign in to their own panel (/educator) as one Educator profile.
export const ROLES = ['student', 'admin', 'educator'] as const;
export type Role = (typeof ROLES)[number];

// Lightweight reference to a person, embedded in rows that point at one
// (a course's educator, an enrollment's student…).
export interface PersonSummary {
  _id: Id;
  name: string;
  imageUrl: string;
}

export interface User extends PersonSummary {
  email: string;
}

export interface Session {
  user: User;
  role: Role;
}
