import type { PersonSummary } from '@/shared/types';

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
  /** The course offered on the result screen, and a coupon to link with it. */
  courseId: string | null;
  couponCode: string | null;
  /** Admins only: how many attempts students have made (in progress or submitted). */
  attemptCount?: number;
}

/** A question as an admin edits it. */
export interface AdminQuestion {
  _id: string;
  sectionId: string;
  position: number;
  text: string;
  imageUrl?: string;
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
}

export interface QuestionInput {
  sectionId: string;
  text: string;
  imageUrl?: string;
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
