// The About page as the frontend receives it from GET /api/about-page: part of the API contract.
import type { Id, ISODate } from '@/shared/types';

/** Up to MAX_LINKS https links on a card (LinkedIn, GitHub, a website…), labelled by their site. */
export type CardLinks = string[];

/** Someone on the team that builds and runs the platform (not a teacher: those are Educator profiles). */
export interface TeamMember {
  /** Made in the browser; keeps a person's row steady while the list is reordered. */
  id: string;
  name: string;
  role: string;
  /** Empty: initials are shown. */
  imageUrl: string;
  /** Shown in full when the card is opened; cut to a few lines on the card. */
  bio: string;
  links: CardLinks;
  /** The year they joined, e.g. "2024" (shown as "With us since 2024"), or empty. */
  since: string;
}

/** A teacher on the page: an Educator profile, picked and ordered by the admin, with links of its own. */
export interface AboutTeacher {
  _id: Id;
  name: string;
  imageUrl: string;
  bio: string;
  links: CardLinks;
  /** The year they started teaching here, or empty. */
  since: string;
}

export interface AboutPageContent {
  heading: string;
  /** One or two lines under the heading. */
  intro: string;
  /** Rich text (sanitized HTML). Empty hides the section. */
  story: string;
  /** One line, shown as a highlighted statement. Empty hides it. */
  mission: string;
  /** The founder's section, shown when a name is set. */
  founderName: string;
  /** e.g. "Founder & lead faculty". */
  founderTitle: string;
  /** Empty: initials are shown. */
  founderImage: string;
  /** Plain text; a blank line starts a new paragraph. */
  founderMessage: string;
  founderLinks: CardLinks;
  /** The picked educators that still exist, in order. */
  teachers: AboutTeacher[];
  teamHeading: string;
  team: TeamMember[];
  /** Null until an admin first saves it (the built-in wording is shown). */
  updatedAt: ISODate | null;
}

export type AboutPageInput = Omit<AboutPageContent, 'teachers' | 'updatedAt'> & {
  teachers: { educatorId: Id; links: CardLinks; since: string }[];
};

export const MAX_LINKS = 6;
