import type { Category, Label, StoredMessage, UsageTree } from './types';

export interface ConversationRow {
  id: string;
  firstQuestion: string;
  category: Category | null;
  label: Label | null;
  source: 'human' | 'ai' | 'pending';
  tokens: number;
  costUsd: number;
  updatedAt: string;
}
export interface ConversationPage { rows: ConversationRow[]; nextCursor: string | null }
export interface Summary {
  from: string;
  to: string;
  totals: { conversations: number; questions: number; tokens: number; costUsd: number };
  categories: { category: Category; count: number }[];
  sentiment: { human: Record<Label, number>; ai: Record<Label, number>; pending: number };
  days: { day: string; tokens: number; costUsd: number }[];
  stages: { stage: string; calls: number; tokens: number; costUsd: number }[];
  notFound: { count: number; answered: number; examples: string[] };
  table: ConversationPage;
}
export interface ConversationDetail {
  id: string;
  title: string;
  messages: StoredMessage[];
  usage: UsageTree;
  humanLabel: Label | null;
  aiLabel: Label | null;
  aiConfidence: number | null;
  aiReason: string | null;
}
