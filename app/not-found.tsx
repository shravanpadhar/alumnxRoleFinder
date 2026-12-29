import Link from 'next/link';
import { PageFrame } from '@/components/PageFrame';

export default function NotFound() {
  return <PageFrame><h1>This page doesn&apos;t exist</h1><p className="mt-3">The link may be old or mistyped.</p><Link className="btn mt-5" href="/">Go to chat</Link></PageFrame>;
}
