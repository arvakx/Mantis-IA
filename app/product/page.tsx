import { redirect } from 'next/navigation';
import { getMantisUser } from '@/lib/auth/session';
import { ProductWorkspace } from './operational-workspace';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ searchParams }: { searchParams: Promise<{ asset?: string }> }) {
  const user = await getMantisUser();
  const params = await searchParams;
  const destination = params.asset ? `/product?asset=${encodeURIComponent(params.asset)}` : '/product';
  if (!user) redirect(`/login?next=${encodeURIComponent(destination)}`);
  return <ProductWorkspace initialUser={{ displayName: user.displayName, email: user.email }} />;
}
