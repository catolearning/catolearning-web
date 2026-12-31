/** draft: the assistant is still adding to it. expired: nobody decided within a day. */
export type AssistantStatus = 'draft' | 'pending' | 'running' | 'done' | 'failed' | 'rejected' | 'expired';

export interface AssistantChangeSummary {
  _id: string;
  summary: string;
  status: AssistantStatus;
  stepCount: number;
  createdAt: string;
  expiresAt: string;
  decidedAt: string | null;
}

/** One field a step sets. `from` is null for something new. */
export interface AssistantField {
  label: string;
  from: string | null;
  to: string;
}

export interface AssistantQuestion {
  section: string;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  /** The assistant solved it: the paper gave no answer. */
  workedOut: boolean;
  /** Needs a diagram added by hand in the test editor. */
  needsFigure: boolean;
}

export interface AssistantStep {
  title: string;
  /** What it's done to ("UGC NET Economics"), when it already exists. */
  label: string | null;
  isDelete: boolean;
  /** What to notice before approving: publishing, prices, access, messages, deletions. */
  warnings: string[];
  fields: AssistantField[];
  /** For a delete or an action with no fields: what the thing is now. */
  details: AssistantField[];
  questions: AssistantQuestion[];
  result: { ok: boolean; message: string; link: string | null } | null;
}

export interface AssistantChange extends AssistantChangeSummary {
  steps: AssistantStep[];
}

export interface AssistantConnection {
  _id: string;
  client: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface AssistantOverview {
  changes: AssistantChangeSummary[];
  connections: AssistantConnection[];
  /** The address to add in Claude or ChatGPT. */
  connectorUrl: string;
}

/** Who is asking to connect, for the consent page. */
export interface ConnectRequest {
  client: string;
  returnsTo: string;
  /** Who gets what the app reads. */
  company: string;
  /** An app on this computer, not a website. */
  isLocal: boolean;
}
