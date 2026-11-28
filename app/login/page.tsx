import { redirect } from 'next/navigation';
import { AuthShell } from '@/app/auth/auth-shell';
import { getMantisUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getMantisUser();
  const { next = '/product' } = await searchParams;
  if (user) redirect(next.startsWith('/') && !next.startsWith('//') ? next : '/product');
  return <AuthShell mode="login" next={next} />;
}
