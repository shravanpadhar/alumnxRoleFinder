import type { Metadata } from 'next';
import Link from 'next/link';
import { ConversationDetailView } from '@/components/dashboard/ConversationDetailView';
import { LoginForm } from '@/components/dashboard/LoginForm';
import { hasDashboard } from '@/lib/session';

export const metadata: Metadata = { title: 'Conversation', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!(await hasDashboard())) return <LoginForm />;
  return <main className="dash"><p className="small mb-3"><Link className="link" href="/dashboard">Back to dashboard</Link></p><ConversationDetailView id={(await params).id} /></main>;
}
