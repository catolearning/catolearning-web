/** A field's value as kept: shown when short; a long text, list or object is only "changed". */
export type ActivityValue = string | number | boolean | null;

export interface ActivityChange {
  field: string;
  /** Left out: the field had no known earlier value (a new thing, or its first save since tracking began). */
  from?: ActivityValue;
  /** Left out: too long to show. */
  to?: ActivityValue;
}

/** One change in the admin panel (several saves in a row to the same thing count as one). */
export interface ActivityEntry {
  _id: string;
  /** The latest save. */
  createdAt: string;
  /** The first save of the run. */
  startedAt: string;
  user: { _id: string; name: string | null; email: string | null; image: string | null };
  /** created | updated | deleted | restored | imported | reordered | … */
  action: string;
  /** What kind of thing ("course", "question"). */
  target: string;
  targetId: string | null;
  /** Its title at the time ('' when unknown). */
  label: string;
  /** The admin page it belongs to (an ADMIN_PAGES key, "staff", or ''). */
  page: string;
  /** Proposed by the AI assistant and approved by this person. */
  viaAssistant: boolean;
  changes: ActivityChange[];
}

export interface ActivityPerson {
  _id: string;
  name: string;
}

export interface ActivityPage {
  items: ActivityEntry[];
  /** How many changes match the filters, over all pages. */
  total: number;
  /** Everyone with activity in the range, for the person filter. */
  people: ActivityPerson[];
}

export type ActivityRange = '24h' | '7d' | '30d' | '365d';

export interface ActivityFilters {
  search: string;
  userId: string;
  page: string;
  action: string;
  range: ActivityRange;
}

/** Someone in the admin panel now. */
export interface PresenceEntry {
  userId: string;
  name: string;
  image: string | null;
  path: string;
  /** Typed into a form on that page in the last minute or so. */
  editing: boolean;
  seenAt: string;
  isYou: boolean;
}
