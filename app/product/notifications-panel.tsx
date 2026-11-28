'use client';
/* Panel de avisos por correo para el responsable (dentro de «Equipo y accesos»). */
import { useEffect, useState } from 'react';
import styles from './workspace.module.css';

// Datos de la API con forma variable según la vista.
// oxlint-disable-next-line typescript/no-explicit-any
type Obj = Record<string, any>;

const kindLabel: Record<string, string> = { assignment: 'Asignación', overdue_digest: 'Resumen de vencidos' };
const statusLabel: Record<string, string> = { pending: 'En espera', sent: 'Enviado', failed: 'Falló' };
const when = (v: string | null) => (v ? new Date(v).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

async function call(url: string, init?: RequestInit): Promise<Obj> {
  const r = await fetch(url, { cache: 'no-store', ...init });
  const body = (await r.json().catch(() => ({}))) as Obj;
  if (!r.ok) throw new Error(body.error ?? 'No se pudo completar la solicitud.');
  return body;
}

export function NotificationsPanel() {
  const [box, setBox] = useState<Obj | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    call('/api/product/workspace?notifications=1')
      .then(b => { if (live) setBox(b); })
      .catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [version]);

  async function act(action: 'generate_digest' | 'send_notifications') {
    setBusy(true); setError(''); setMessage('');
    try {
      const r = await call('/api/product/workspace', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      if (action === 'generate_digest') {
        setMessage(r.created > 0 ? `Se prepararon ${r.created} resúmenes.` : r.people === 0 ? 'Nadie tiene los avisos activados.' : 'No hay resúmenes nuevos: hoy ya se prepararon, o no hay nada vencido.');
      } else if (!r.configured) {
        setMessage(`No hay servicio de correo configurado: ${r.waiting} avisos siguen en espera.`);
      } else {
        setMessage(`Enviados: ${r.sent}. Fallidos: ${r.failed}.`);
      }
      setVersion(v => v + 1);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return <section className={styles.mailPanel}>
    <h4>Avisos por correo</h4>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {!box && !error && <p>Cargando…</p>}
    {box && <>
      <p className={box.configured ? undefined : styles.warning}>
        {box.configured
          ? (box.provider === 'console' ? 'Modo de prueba: los correos se imprimen en la consola del servidor, no salen de tu computador.' : 'Servicio de correo activo.')
          : 'Todavía no hay un servicio de correo configurado. Los avisos se preparan y quedan en espera; se enviarán cuando se conecte uno.'}
      </p>
      <p>En espera: <strong>{box.counts.pending}</strong> · Enviados: <strong>{box.counts.sent}</strong> · Fallidos: <strong>{box.counts.failed}</strong></p>
      <div className={styles.inline}>
        <button type="button" disabled={busy} onClick={() => void act('generate_digest')}>Preparar resumen de vencidos de hoy</button>
        <button type="button" disabled={busy} onClick={() => void act('send_notifications')}>Enviar avisos en espera</button>
      </div>
      {message && <output className={styles.notice}>{message}</output>}
      {box.recent.length > 0 && <ul className={styles.mailList}>
        {box.recent.map((n: Obj) => <li key={n.id}>
          <strong>{kindLabel[n.kind] ?? n.kind}</strong> · {n.to_email} · {statusLabel[n.status] ?? n.status}
          <small>{when(n.created_at)} — {n.subject}{n.last_error ? ` — ${n.last_error}` : ''}</small>
        </li>)}
      </ul>}
      <small>Cada persona puede activar o desactivar sus avisos abajo a la izquierda. El resumen solo se crea si hay algo vencido y una sola vez al día.</small>
    </>}
  </section>;
}
