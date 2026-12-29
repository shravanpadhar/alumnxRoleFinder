export type Stage = 'routing' | 'reading_kb' | 'reading_resume' | 'searching_jobs' | 'ranking_jobs' | 'checking';
export type AnswerStatus = 'answered' | 'partial' | 'not_in_kb' | 'fallback';
export type Category = 'programs' | 'cohorts' | 'jobs' | 'career' | 'about' | 'other';
export type Label = 'happy' | 'neutral' | 'not_happy';

export type TurnEvent =
  | { type: 'accepted'; conversationId: string; userMessageId: string }
  | { type: 'stage'; stage: Stage }
  /** Application Kit only. Sent to the uploading browser and never stored or logged. */
  | { type: 'resume_lines'; resume: PrivateResume }
  | { type: 'message'; message: AssistantMessage }
  | { type: 'error'; code: string; message: string; retryAfter?: number };

export interface PrivateResume {
  lines: string[];
  removed: { line: number; original: string }[];
}

export interface AssistantMessage {
  id: string;
  kind: 'text' | 'jobs' | 'error';
  content: string;
  status: AnswerStatus | null;
  sources: { id: string; title: string }[];
  jobs?: RankedJob[];
  usage: { inputTokens: number; outputTokens: number; costUsd: number };
  createdAt: string;
}

export interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  kind: 'text' | 'resume' | 'jobs' | 'error';
  content: string;
  clientId: string | null;
  replyTo: string | null;
  status: AnswerStatus | null;
  sources: { id: string; title: string }[];
  jobs?: RankedJob[];
  feedback: Label | null;
  createdAt: string;
}

export interface ConversationItem { id: string; title: string; preview: string; updatedAt: string }

export interface Job {
  url: string;
  title: string;
  company: string;
  location: string | null;
  tags: string[];
  description: string;
  postedAt: string | null;
  foundBy: ('resume' | 'keyword')[];
}

export interface Profile {
  headline: string;
  skills: string[];
  targetTitles: string[];
  yearsExperience: number | null;
  qualifications: string[];
  preferredLocations: string[];
  country: string | null;
}

export interface RankedJob extends Job {
  score: number;
  matched: string[];
  missing: string[];
  notes: string[];
  reason: string;
}

export interface UsageRow {
  stage: string;
  model: string;
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  ok: boolean;
}
export interface UsageTotals { inputTokens: number; outputTokens: number; costUsd: number }
export interface UsageTree {
  totals: UsageTotals;
  queries: { turnId: string; question: string; stages: UsageRow[]; totals: UsageTotals }[];
  /** Work that belongs to the chat but not to one question, such as sentiment. */
  background: UsageRow[];
}
