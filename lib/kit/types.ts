import type { AtsScore, Requirement } from './score';

export type BlockRole = 'name' | 'contact' | 'heading' | 'entry' | 'bullet' | 'text';
/** Line numbers are zero-based and inclusive. */
export interface Block { role: BlockRole; from: number; to: number; text: string }
export interface Edit { block: number; after: string; reason: string }
export interface KitJob { title: string; company: string; url: string | null }
export interface KitReview {
  job: KitJob;
  jdText: string;
  blocks: Block[];
  requirements: Requirement[];
  yearsExperience: number | null;
  requiredYears: number | null;
  score: AtsScore;
  edits: Edit[];
  /** False when no model was available: the score is ready, but there are no suggestions. */
  reviewed: boolean;
  shortDescription: boolean;
}
export interface Outreach { linkedin: string; emailSubject: string; emailBody: string; fromTemplate: boolean }
