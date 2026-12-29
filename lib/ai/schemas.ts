// lib/ai/schemas.ts
import { z } from 'zod';

export const RouteSchema = z.object({
  intent: z.enum(['kb', 'job_search', 'resume_request', 'job_followup', 'small_talk', 'off_topic']),
  category: z.enum(['programs', 'cohorts', 'jobs', 'career', 'about', 'other']),
  question: z.string(),
  keywords: z.array(z.string()),
  location: z.string().nullable(),
  language: z.string(),
  remember: z.string().nullable(),
});

export const AnswerSchema = z.object({
  text: z.string(),
  status: z.enum(['answered', 'partial', 'not_in_kb']),
  sources: z.array(z.string()),
});

export const ProfileSchema = z.object({
  headline: z.string(),
  skills: z.array(z.string()),
  targetTitles: z.array(z.string()),
  yearsExperience: z.number().nullable(),
  qualifications: z.array(z.string()),
  preferredLocations: z.array(z.string()),
  country: z.string().nullable(),
});

export const JobReviewSchema = z.object({
  reviews: z.array(z.object({
    index: z.number(),
    fit: z.enum(['strong', 'possible', 'poor']),
    reason: z.string(),
  })),
});

export const SentimentSchema = z.object({
  label: z.enum(['happy', 'neutral', 'not_happy']),
  confidence: z.number(),
  reason: z.string(),
});

export const SummarySchema = z.object({ summary: z.string() });

// Application Kit
export const LayoutSchema = z.object({
  blocks: z.array(z.object({
    role: z.enum(['name', 'contact', 'heading', 'entry', 'bullet', 'text']),
    fromLine: z.number(),
    toLine: z.number(),
  })),
});

export const AtsReviewSchema = z.object({
  requirements: z.array(z.object({ term: z.string(), level: z.enum(['must', 'nice']) })),
  edits: z.array(z.object({ block: z.number(), after: z.string(), reason: z.string() })),
});

export const OutreachSchema = z.object({ linkedin: z.string(), emailSubject: z.string(), emailBody: z.string() });
