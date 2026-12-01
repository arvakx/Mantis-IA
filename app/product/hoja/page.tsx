import { redirect } from 'next/navigation';
import { getMantisUser } from '@/lib/auth/session';
import { LifeSheet } from '../life-sheet';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Hoja de vida del equipo | Mantis-IA' };

export default async function LifeSheetPage({ searchParams }: { searchParams: Promise<{ asset?: string }> }) {
  const { asset = '' } = await searchParams;
  if (!(await getMantisUser())) redirect(`/login?next=${encodeURIComponent(`/product/hoja?asset=${asset}`)}`);
  return <LifeSheet assetId={asset} />;
}
