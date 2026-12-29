import type { Metadata } from 'next';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { LoginForm } from '@/components/dashboard/LoginForm';
import { hasDashboard } from '@/lib/session';

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false } };

export default async function Page() {
  return (await hasDashboard()) ? <DashboardShell /> : <LoginForm />;
}
