import type { Metadata } from 'next';
import { PageFrame } from '@/components/PageFrame';
import { env } from '@/lib/env';

export const metadata: Metadata = { title: 'Privacy', description: 'What happens to your resume and messages.' };
export const dynamic = 'force-dynamic';

export default function Page() {
  const { GEMINI_TIER, RESUME_PROVIDER } = env();
  const resumeAi = RESUME_PROVIDER === 'gemini' ? 'Google Gemini on a paid plan, with Groq as a backup' : 'Groq';
  return (
    <PageFrame>
      <h1>Privacy</h1>
      <p className="mt-3">In short: your resume file is read once and not stored. Your chats are saved so you can return to them, and you can delete them at any time.</p>
      <h2>Your resume</h2>
      <ul>
        <li>The file is read in memory and discarded. The file, its text and its real name are not saved.</li>
        <li>Before any AI sees the text, code tries to remove your name, email, phone number, links, address, date of birth and ID numbers. This is best effort. It can miss something, so remove anything you don&apos;t want to share first.</li>
        <li>The remaining text goes to {resumeAi} to find your skills, and to the Alumnx Jobs portal to find matching jobs.</li>
        <li>We keep a profile: skills, target roles, years of experience, qualifications and location.</li>
        <li>If you use the resume tools for a job, your contact details stay in your browser tab. The Word file is made on your device.</li>
      </ul>
      <h2>Your messages</h2>
      <ul>
        <li>Emails, phone numbers, links and ID numbers are removed from your messages before they are saved or sent to AI.</li>
        <li>Questions, recent chat history, saved goals and your skills profile are sent to Google Gemini to write answers.{GEMINI_TIER === 'free' && " This demo uses Gemini's free tier, where Google may use content to improve its products and people may review it. Don't share private information in the chat."}</li>
        <li>If Gemini is busy, Groq is used instead.</li>
        <li>AI also estimates how satisfied people are with a chat when they give no feedback.</li>
      </ul>
      <h2>Who can see your chats</h2>
      <p>Your history is tied to a cookie in this browser. The Alumnx team and hackathon reviewers can read chats in a passcode-protected dashboard, without your name or contact details unless the automatic removal missed them.</p>
      <h2>Deleting your data</h2>
      <p>Open &quot;What I remember&quot; to delete single facts, your resume profile or everything. Deleting a chat removes its messages and feedback. Token counts and costs remain, without a link to you or the chat.</p>
      <h2>Where it is stored</h2>
      <p>Data is stored with Neon in Singapore, and the site runs on Vercel. Your network address is kept only as a scrambled code for up to a few days, to limit misuse. There are no advertising or tracking cookies.</p>
      <p>This demo is meant for people in India. It is not offered to users in the EEA, Switzerland or the UK.</p>
    </PageFrame>
  );
}
