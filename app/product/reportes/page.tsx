import { redirect } from 'next/navigation';
import { getMantisUser } from '@/lib/auth/session';
import { ReportSheet } from '../report-sheet';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reporte | Mantis-IA' };

const KEYS = ['report', 'days', 'months', 'location', 'assetType', 'inactive'] as const;

export default async function ReportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const k of KEYS) { const v = params[k]; if (typeof v === 'string' && v) query.set(k, v.slice(0, 160)); }
  if (!(await getMantisUser())) redirect(`/login?next=${encodeURIComponent(`/product/reportes?${query}`)}`);
  return <ReportSheet query={query.toString()} />;
}
