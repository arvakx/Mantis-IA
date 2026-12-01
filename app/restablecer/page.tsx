import { AuthShell } from '@/app/auth/auth-shell';

export const dynamic = 'force-dynamic';

// Se puede abrir con o sin sesión iniciada: quien recibe el código puede estar entrando desde otro equipo.
export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = '' } = await searchParams;
  return <AuthShell mode="reset" token={token} />;
}
