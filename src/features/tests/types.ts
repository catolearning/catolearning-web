import type { ISODate, Id, PersonSummary } from '@/shared/types';

// API contract for mock tests (UGC NET practice). src/server/serializers.ts
// builds these shapes; change both together.

export interface TestSection {
  id: string;
  title: string;
  marksPerQuestion: number;
  /** Marks taken off per wrong answer (0 for UGC NET). */
  negativeMarks: number;
}

export interface MockTestSummary {
  _id: string;
  slug: string;
  title: string;
  description: string;
  instructions: string;
  durationMinutes: number;
  sections: (TestSection & { questionCount: number })[];
  questionCount: number;
  totalMarks: number;
  isPublished: boolean;
  createdAt: string;
  /** Its last save (the sitemap's lastmod). */
  updatedAt: string;
  /** The course offered on the result screen, and a coupon to link with it. */
  courseId: string | null;
  couponCode: string | null;
  /** The exam it prepares for; the list page groups by it ('' = none). */
  exam: string;
  /** Admins only: how many attempts students have made (in progress or submitted). */
  attemptCount?: number;
  /** Admins and the test's educator: who wrote it (null: an admin). */
  educator?: { _id: Id; name: string } | null;
  /** An educator's submission: 'submitted' waits for an admin, 'returned' came back with `note`. */
  review?: { status: 'none' | 'submitted' | 'returned'; note: string; at: ISODate | null };
  /** Set on an educator's proposed changes to a published test: the test they change. */
  revisionOf?: { _id: Id; title: string } | null;
  /** Set on a published test whose educator has proposed changes (a working copy). */
  revision?: { _id: Id; status: 'none' | 'submitted' | 'returned' } | null;
}

/** A question as an admin edits it. */
export interface AdminQuestion {
  _id: string;
  sectionId: string;
  position: number;
  text: string;
  imageUrl?: string;
  /** Where the image sits; between the question and its options when not set. */
  imagePosition?: ImagePosition;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AdminMockTest extends MockTestSummary {
  questions: AdminQuestion[];
}

export interface MockTestInput {
  title: string;
  description?: string;
  instructions?: string;
  durationMinutes: number;
  sections?: TestSection[];
  isPublished?: boolean;
  courseId?: string | null;
  couponCode?: string | null;
  exam?: string;
  /** The educator who may edit it from their panel (admins only; null: nobody). */
  educatorId?: string | null;
}

/** A test's place in a series. A free preview can be taken by anyone signed in, before buying. */
export interface SeriesItem {
  testId: string;
  isPreviewFree: boolean;
  /** The test itself, filled in by the API (absent when it was deleted, or for the public when unpublished). */
  test?: MockTestSummary;
}

export interface SeriesSubsection {
  subsectionId: string;
  title: string;
  items: SeriesItem[];
}

/** E.g. "Previous year papers", with sub-sections "2024", "2023". */
export interface SeriesSection {
  sectionId: string;
  title: string;
  subsections: SeriesSubsection[];
}

/** Mock tests sold together like a course: sections, sub-sections, tests. */
export interface TestSeries {
  _id: string;
  title: string;
  slug: string;
  /** Sanitized HTML, like a course description. */
  description: string;
  exam: string;
  thumbnail: string;
  price: number;
  discount: number;
  content: SeriesSection[];
  /** Every test in it, in order, once each (the public sees only published ones). */
  tests: MockTestSummary[];
  /** Courses whose students get the whole series. */
  courseIds: string[];
  isPublished: boolean;
  createdAt: string;
  /** Its last save (the sitemap's lastmod). */
  updatedAt: string;
}

/** What admins send: the content without the tests filled in. */
export type SeriesContentInput = { sectionId: string; title: string; subsections: { subsectionId: string; title: string; items: { testId: string; isPreviewFree: boolean }[] }[] }[];

export type TestSeriesInput = Pick<TestSeries, 'title' | 'price'> &
  Partial<Pick<TestSeries, 'slug' | 'description' | 'exam' | 'thumbnail' | 'discount' | 'courseIds' | 'isPublished'>> & { content?: SeriesContentInput };

/** The series the signed-in student has (bought, or with a course), and the locked tests those open. */
export interface MockTestAccess {
  testIds: string[];
  seriesIds: string[];
  /** Live test series the student has (bought, or with a course). */
  liveSeriesIds: string[];
}

export interface QuestionInput {
  sectionId: string;
  text: string;
  imageUrl?: string;
  /** Where the image sits; between the question and its options when not set. */
  imagePosition?: ImagePosition;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface ImportResult {
  imported: number;
  /** Row numbers are 1-based and count the header row. */
  errors: { row: number; message: string }[];
}

/** A question during an attempt: no answer, no explanation. */
export interface ExamQuestion {
  _id: string;
  sectionId: string;
  text: string;
  imageUrl?: string;
  /** Where the image sits; between the question and its options when not set. */
  imagePosition?: ImagePosition;
  options: string[];
}

/** After submit: the answer and explanation, plus what the student chose. */
export interface ReviewQuestion extends ExamQuestion {
  correctIndex: number;
  explanation: string;
  chosenIndex: number | null;
}

export type Answers = Record<string, number>;

export interface SectionScore {
  sectionId: string;
  score: number;
  correct: number;
  wrong: number;
  unattempted: number;
}

export interface AttemptSummary {
  _id: string;
  testId: string;
  startedAt: string;
  deadline: string;
  submittedAt: string | null;
  score: number | null;
  totalMarks: number;
  correct: number | null;
  wrong: number | null;
  unattempted: number | null;
  /** Seconds between start and submit. */
  timeTakenSeconds: number | null;
  /** Per section, once submitted (empty while open). */
  sectionScores: SectionScore[];
  /** Set for an attempt in a live mock test. */
  liveTestId: string | null;
}

export interface OpenAttempt extends AttemptSummary {
  status: 'open';
  test: MockTestSummary;
  questions: ExamQuestion[];
  answers: Answers;
  marked: string[];
  /** Server clock when this was sent, so the countdown ignores a wrong device clock. */
  serverNow: string;
}

export interface SubmittedAttempt extends AttemptSummary {
  status: 'submitted';
  test: MockTestSummary;
  questions: ReviewQuestion[];
  sectionScores: SectionScore[];
  /** Only for a student's first attempt, which is the one that's ranked. */
  rank: number | null;
  percentile: number | null;
  rankedCount: number;
  isRanked: boolean;
  /** How everyone's first attempts went, for "How you compare"; null until someone is ranked. */
  comparison: TestComparison | null;
  /**
   * A live test's attempt before the live test ends: when its rank, the rank list and "How you
   * compare" open (rank fields are null and comparison is null until then). The score and answers
   * show at once.
   */
  rankAt: string | null;
}

/** Averages and the top scorer, over each student's first submitted attempt at a test. */
export interface TestComparison {
  students: number;
  averageScore: number;
  topScore: number;
  averageTimeSeconds: number;
  sections: { sectionId: string; averageScore: number; topScore: number; averageAccuracy: number }[];
}

export type AttemptDetail = OpenAttempt | SubmittedAttempt;

export interface AttemptSave {
  answers: Answers;
  marked: string[];
}

export interface LeaderboardEntry {
  rank: number;
  student: PersonSummary;
  score: number;
  timeTakenSeconds: number;
}

export interface Leaderboard {
  top: LeaderboardEntry[];
  me: (LeaderboardEntry & { percentile: number }) | null;
  rankedCount: number;
  totalMarks: number;
}

/** One attempt as admins see it on a test's Attempts page. */
export interface AdminAttempt {
  _id: string;
  student: { _id: string; name: string; email: string; imageUrl: string };
  /** 1 for the student's first try at this test, 2 for the next... */
  attemptNumber: number;
  /** `time_up`: submitted by the clock running out, not by the student. */
  status: 'in_progress' | 'submitted' | 'time_up';
  startedAt: string;
  submittedAt: string | null;
  deadline: string;
  score: number | null;
  totalMarks: number;
  correct: number | null;
  wrong: number | null;
  unattempted: number | null;
  /** Saved answers so far (in progress) or in total. */
  answeredCount: number;
  questionCount: number;
  timeTakenSeconds: number | null;
  /** Leaderboard rank; only first attempts are ranked. */
  rank: number | null;
}

/** A question the student last answered wrong, for "My mistakes" (from submitted attempts only). */
export interface Mistake {
  question: ReviewQuestion;
  test: { _id: string; title: string; slug: string };
  sectionTitle: string;
  /** When the attempt with that wrong answer was submitted. */
  answeredAt: string;
}

/** A mock test held live: everyone starts at `startsAt`; entry closes at `entryClosesAt`; all finish and results open at `endsAt`. */
export interface LiveTest {
  _id: string;
  title: string;
  startsAt: string;
  entryClosesAt: string;
  endsAt: string;
  entryMinutes: number;
  /** Free for any signed-in student, or only for its live series' buyers (a one-off: those who can take the test). */
  isFree: boolean;
  isPublished: boolean;
  /** The live test series it's part of, and its place there by start time ("Live test 3 of 10"). */
  series: { _id: string; title: string; slug: string; /** A free live series (price 0): open to everyone signed in. */ isFree: boolean } | null;
  number: { index: number; total: number } | null;
  test: Pick<MockTestSummary, '_id' | 'title' | 'slug' | 'questionCount' | 'totalMarks' | 'durationMinutes' | 'sections' | 'instructions'>;
  /** Admins only. */
  registeredCount?: number;
  attemptCount?: number;
}

export type LiveTestInput = Pick<LiveTest, 'title' | 'startsAt' | 'entryMinutes' | 'isFree' | 'isPublished'> & { testId: string; liveSeriesId?: string | null };

/** Several live tests of a live series scheduled at once, one every `everyDays` days from `firstStartsAt`. */
export interface LiveTestBulkInput {
  liveSeriesId: string;
  testIds: string[];
  firstStartsAt: string;
  everyDays: number;
  titlePrefix: string;
  firstNumber?: number;
  entryMinutes?: number;
  isFree?: boolean;
  isPublished?: boolean;
}

/** A series' overall live rank: everyone's live scores across its ended live tests, added up. */
export interface SeriesLiveRank {
  top: SeriesLiveEntry[];
  me: SeriesLiveEntry | null;
  rankedCount: number;
  /** How many of the series' live tests have ended (and count), and their marks added up. */
  endedCount: number;
  totalMarks: number;
}

export interface SeriesLiveEntry {
  rank: number;
  student: PersonSummary;
  score: number;
  testsTaken: number;
}

/**
 * A live test series: a product of its own (price, page, buyers), made of live tests held at set
 * times. Buyers (and students of its courses) join its live tests that aren't free, get the overall
 * live rank, and can retake each paper as practice once it has ended.
 */
export interface LiveSeries {
  _id: string;
  title: string;
  slug: string;
  /** Sanitized HTML. */
  description: string;
  exam: string;
  thumbnail: string;
  price: number;
  discount: number;
  courseIds: string[];
  isPublished: boolean;
  createdAt: string;
  /** Its last save (the sitemap's lastmod). */
  updatedAt: string;
  /** Its live tests in start order (the public sees published ones). */
  lives: LiveTest[];
  /** Admins only: paid buyers. */
  buyerCount?: number;
}

export type LiveSeriesInput = Pick<LiveSeries, 'title' | 'description' | 'exam' | 'thumbnail' | 'price' | 'discount' | 'courseIds' | 'isPublished'> & { slug?: string };

/** Where a question's image goes: above its text, between the text and the options, or below the options. */
export type ImagePosition = 'aboveText' | 'belowText' | 'belowOptions';

/** How students do on an educator's test, counts only (no names). */
export interface TestStats {
  /** Submitted attempts, and how many students made them. */
  attempts: number;
  students: number;
  totalMarks: number;
  average: number | null;
  top: number | null;
  /** How many attempts scored in each tenth of the total marks (0–10%, … 90–100%). */
  spread: number[];
  /** The questions most get wrong (answered by at least 3), to check for unclear wording. */
  mostMissed: { questionId: Id; text: string; wrongPercent: number; tried: number }[];
}
