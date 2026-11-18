import type { ISODate, Id } from '@/shared/types';

// Marketing types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

export type CouponKind = 'percent' | 'flat';

/** campaign: made by an admin. referral: a student's code for friends. reward: a referrer's personal thank-you coupon. */
export type CouponType = 'campaign' | 'referral' | 'reward';

export interface Coupon {
  _id: Id;
  /** Uppercase; students can type it in any case. */
  code: string;
  kind: CouponKind;
  /** Percent off, or rupees off, after the course's own discount. */
  value: number;
  /** Courses it works for; empty means every course. */
  courseIds: Id[];
  /** Paid uses allowed across everyone; null is unlimited. */
  maxUses: number | null;
  perUserOnce: boolean;
  startsAt: ISODate | null;
  expiresAt: ISODate | null;
  isActive: boolean;
  /** Where the admin gives it out, for their own reference. */
  label: string;
  createdAt: ISODate;
  /** Paid payments that used it, and what they brought in. */
  uses: number;
  revenue: number;
  type: CouponType;
  /** The referrer (referral codes) or the student it belongs to (rewards). */
  student: { _id: string; name: string; email: string } | null;
}

export type CouponInput = Pick<Coupon, 'code' | 'kind' | 'value' | 'courseIds' | 'maxUses' | 'perUserOnce' | 'startsAt' | 'expiresAt' | 'isActive' | 'label'>;

/** What a coupon does to one course's price, for the checkout page. */
export interface CouponPreview {
  code: string;
  listPrice: number;
  amount: number;
  saved: number;
}

/** One traffic source (and campaign) in the marketing report. */
export interface SourceRow {
  source: string;
  medium: string | null;
  campaign: string | null;
  signups: number;
  purchases: number;
  revenue: number;
}

export interface CouponRow {
  code: string;
  purchases: number;
  revenue: number;
  /** What students saved with it. */
  discountGiven: number;
}

export interface MarketingReport {
  /** Start of the period, or null for all time. */
  from: ISODate | null;
  totals: { signups: number; purchases: number; revenue: number };
  sources: SourceRow[];
  coupons: CouponRow[];
}

/** The signed-in student's referral code and what it has earned. */
export interface MyReferral {
  code: string;
  /** Percent off a friend's first course. */
  friendDiscount: number;
  /** Percent off the referrer's next course, per friend who buys. */
  rewardPercent: number;
  /** Friends who bought with the code. */
  referredCount: number;
  rewards: { code: string; expiresAt: ISODate | null; used: boolean; isActive: boolean }[];
}

/** The signed-in student's contact preferences. */
export interface ContactPrefs {
  /** "+919876543210", or null. */
  phone: string | null;
  /** Wants reminders and new-course updates by email and WhatsApp. Receipts are sent regardless. */
  marketingOptIn: boolean;
  /** Show the once-only "WhatsApp updates?" card: they've bought something and haven't answered. */
  askWhatsApp: boolean;
  /** Their number, or the one they paid with, to fill in. */
  suggestedPhone: string | null;
}

/** What a student changes about their contact preferences. */
export interface ContactInput {
  phone?: string | null;
  marketingOptIn?: boolean;
  /** The after-purchase card was answered (yes or no thanks), so it isn't shown again. */
  whatsappAnswered?: true;
}

/** Which message channels have their keys (and WhatsApp templates) set on the server. */
export interface MessageChannels {
  email: boolean;
  whatsappReminder: boolean;
  whatsappAnnouncement: boolean;
}

/** A student who started paying for a course and didn't finish (their latest unpaid try). */
export interface FollowUp {
  /** The latest unpaid payment's id. */
  _id: Id;
  student: { _id: Id; name: string; email: string; phone: string | null; marketingOptIn: boolean };
  /** The course or bundle they were buying; `path` is its public page. */
  product: { kind: 'course' | 'bundle' | 'testSeries' | 'liveSeries'; _id: Id; title: string; path: string };
  amount: number;
  couponCode: string | null;
  status: 'pending' | 'failed';
  /** Unpaid tries at this course (or bundle) in the period. */
  attempts: number;
  createdAt: ISODate;
  reminderSentAt: ISODate | null;
}

export interface FollowUpList {
  channels: MessageChannels;
  followUps: FollowUp[];
}

export type MessageKind = 'receipt' | 'checkout_reminder' | 'announcement' | 'live_reminder' | 'admin_alert' | 'enrollment_alert' | 'enrollment_digest';

export interface OutboundMessage {
  _id: Id;
  channel: 'email' | 'whatsapp';
  kind: MessageKind;
  /** skipped: the student had no phone number. */
  status: 'sent' | 'failed' | 'skipped';
  to: string;
  error: string | null;
  /** Emails sent since their content was saved; open one with GET /marketing/messages/[id]. */
  subject: string | null;
  student: { _id: Id; name: string } | null;
  /** The course or bundle it was about. */
  courseTitle: string | null;
  createdAt: ISODate;
}

export interface MessagesOverview {
  channels: MessageChannels;
  /** Students who asked for updates, and how many of them gave a phone number. */
  optedIn: number;
  optedInWithPhone: number;
  /** The latest 200. */
  messages: OutboundMessage[];
}

export interface AnnouncementInput {
  courseId: Id;
  couponCode: string | null;
  email: boolean;
  whatsapp: boolean;
}

/** What a campaign brought in, over its whole life. */
export interface CampaignStats {
  /** Visits that arrived by its link (once per browser tab session). */
  visits: number;
  /** Accounts made after arriving by its link. */
  signups: number;
  /** Paid courses bought after arriving by its link, or with its coupon while it ran. */
  sales: number;
  revenue: number;
  /** Ad spend typed in for it. */
  spend: number;
}

export interface Campaign {
  _id: Id;
  name: string;
  /** utm_campaign in its links. */
  slug: string;
  /** utm_source / utm_medium of its links. */
  source: string;
  medium: string;
  /** Where its link opens: "/", "/course/<slug>"… */
  landingPath: string;
  startsAt: ISODate | null;
  endsAt: ISODate | null;
  /** Planned budget in rupees, for reference. */
  budget: number | null;
  notes: string;
  couponId: Id | null;
  /** The linked coupon's code, for its links. */
  couponCode: string | null;
  createdAt: ISODate;
  stats: CampaignStats;
}

export type CampaignInput = Pick<Campaign, 'name' | 'source' | 'medium' | 'landingPath' | 'startsAt' | 'endsAt' | 'budget' | 'notes' | 'couponId'> & {
  /** Made from the name when left out. */
  slug?: string;
};

export interface CampaignSpend {
  _id: Id;
  /** The day it was spent, YYYY-MM-DD. */
  day: string;
  amount: number;
  note: string;
}

export interface CampaignSpendInput {
  day: string;
  amount: number;
  note: string;
}

/** One campaign with its spend entries, and visits, sign-ups and sales per day. */
export interface CampaignDetail extends Campaign {
  spends: CampaignSpend[];
  days: { day: string; visits: number; signups: number; sales: number; revenue: number; spend: number }[];
}

/** Something that can be bought (and priced with a coupon): one id of the three kinds. */
export type ProductRef = { courseId: string } | { bundleId: string } | { testSeriesId: string } | { liveSeriesId: string };
export type ProductKind = 'course' | 'bundle' | 'testSeries' | 'liveSeries';

// ---- Email templates -------------------------------------------------------------

/** The emails the site sends. */
export type TemplateKind = 'receipt' | 'checkout_reminder' | 'announcement' | 'live_reminder' | 'enrollment_alert' | 'enrollment_digest';

/** The parts of an email an admin can word. `{{name}}`-style placeholders are filled in per student. */
export interface TemplateFields {
  subject: string;
  /** The grey preview line inboxes show after the subject. */
  preheader: string;
  heading: string;
  /** Paragraphs separated by a blank line. */
  body: string;
  buttonLabel: string;
}

export interface TemplateVariable {
  key: string;
  label: string;
  /** What the preview fills in. */
  sample: string;
}

export interface MessageTemplate {
  kind: TemplateKind;
  label: string;
  /** When it's sent and to whom. */
  sentWhen: string;
  /** Marketing emails go only to opted-in students and carry an unsubscribe link. */
  isMarketing: boolean;
  variables: TemplateVariable[];
  fields: TemplateFields;
  defaults: TemplateFields;
  /** Null while it uses the default wording. */
  updatedAt: ISODate | null;
}

export interface RenderedEmail {
  subject: string;
  html: string;
}
