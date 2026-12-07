import { redirect } from 'next/navigation';
import { getMantisUser } from '@/lib/auth/session';
import { LabelSheet } from '../label-sheet';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Etiquetas de equipos | Mantis-IA' };

const KEYS = ['asset', 'location', 'assetType', 'onlyCalibration', 'size'] as const;

export default async function LabelsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const k of KEYS) { const v = params[k]; if (typeof v === 'string' && v) query.set(k, v.slice(0, 160)); }
  if (!(await getMantisUser())) redirect(`/login?next=${encodeURIComponent(`/product/etiquetas?${query}`)}`);
  return <LabelSheet query={query.toString()} />;
}
