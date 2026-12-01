import { redirect } from 'next/navigation';
import { AuthShell } from '@/app/auth/auth-shell';
import { getMantisUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function ForgotPage() {
  if (await getMantisUser()) redirect('/product');
  return <AuthShell mode="forgot" />;
}
