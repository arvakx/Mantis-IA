'use client';

import { useState, type SyntheticEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole, Mail } from 'lucide-react';
import styles from './auth.module.css';

async function send(url: string, body: Record<string, string>) {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await response.text();
  let data: { error?: string; message?: string } = {};
  try { data = text ? (JSON.parse(text) as typeof data) : {}; } catch { data = {}; }
  if (!response.ok) throw new Error(data.error || 'No fue posible completar la solicitud. Inténtalo nuevamente.');
  return data;
}

/** «Olvidé mi contraseña» (pide el correo) y «Crear contraseña nueva» (usa el código o el enlace recibido). */
export function RecoveryForm({ mode, token = '' }: { mode: 'forgot' | 'reset'; token?: string }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState('');
  const [show, setShow] = useState(false);

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
    setError('');
    if (mode === 'reset' && form.password !== form.confirm) { setError('Las dos contraseñas no coinciden.'); return; }
    setSaving(true);
    try {
      const result = mode === 'forgot' ? await send('/api/auth/forgot', { email: form.email }) : await send('/api/auth/reset', { token: form.token, password: form.password });
      setDone(mode === 'forgot' ? (result.message ?? 'Listo.') : 'Tu contraseña quedó actualizada. Ya puedes ingresar con la nueva.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible continuar.');
    } finally { setSaving(false); }
  };

  if (done) {
    return (
      <div className={styles.form}>
        <div className={styles.security}><CheckCircle2 /><span>{done}</span></div>
        <Link className={styles.submit} href="/login">{mode === 'reset' ? 'Ir a ingresar' : 'Volver a ingresar'} <ArrowRight /></Link>
      </div>
    );
  }
  return (
    <form className={styles.form} onSubmit={submit}>
      {mode === 'forgot' && <label><span>Correo electrónico</span><div className={styles.inputShell}><Mail /><input name="email" type="email" autoComplete="email" placeholder="nombre@institucion.edu.co" required /></div></label>}
      {mode === 'reset' && <>
        <label><span>Código de restablecimiento</span><div className={styles.inputShell}><KeyRound /><input name="token" defaultValue={token} placeholder="Pega el código que recibiste" required autoComplete="off" /></div><small>Llega en el enlace del correo, o te lo da tu responsable. Sirve una sola vez y vence en 1 hora.</small></label>
        <label><span>Contraseña nueva</span><div className={styles.inputShell}><LockKeyhole /><input name="password" type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="Mínimo 12 caracteres" required minLength={12} /><button type="button" onClick={() => setShow(v => !v)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{show ? <EyeOff /> : <Eye />}</button></div><small>Usa 12 caracteres o más, con mayúscula, minúscula y número.</small></label>
        <label><span>Repite la contraseña nueva</span><div className={styles.inputShell}><LockKeyhole /><input name="confirm" type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={12} /></div></label>
      </>}
      {error && <div className={styles.error} role="alert">{error}</div>}
      <button className={styles.submit} disabled={saving}>{saving ? 'Un momento…' : mode === 'forgot' ? 'Enviar instrucciones' : 'Guardar contraseña nueva'} {!saving && <ArrowRight />}</button>
      <p className={styles.switch}><Link href="/login">Volver a ingresar</Link></p>
    </form>
  );
}
