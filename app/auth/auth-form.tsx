'use client';

import { useState, type SyntheticEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import styles from './auth.module.css';

export function AuthForm({ mode, next = '/product' }: { mode: 'login' | 'register'; next?: string }) {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const responseText = await response.text();
      let body: { error?: string } = {};
      if (responseText) {
        try {
          body = JSON.parse(responseText) as { error?: string };
        } catch {
          body = {};
        }
      }
      if (!response.ok) throw new Error(body.error || 'El servidor no pudo completar la solicitud. Inténtalo nuevamente.');
      window.location.assign(next.startsWith('/') && !next.startsWith('//') ? next : '/product');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible continuar.');
      setSaving(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      {mode === 'register' && <label><span>Nombre completo</span><div className={styles.inputShell}><UserRound /><input name="fullName" autoComplete="name" placeholder="Tu nombre y apellido" required minLength={3} /></div></label>}
      <label><span>Correo electrónico</span><div className={styles.inputShell}><Mail /><input name="email" type="email" autoComplete="email" placeholder="nombre@institucion.edu.co" required /></div></label>
      <label><span>Contraseña</span><div className={styles.inputShell}><LockKeyhole /><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder={mode === 'register' ? 'Mínimo 12 caracteres' : 'Tu contraseña'} required minLength={mode === 'register' ? 12 : undefined} /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{showPassword ? <EyeOff /> : <Eye />}</button></div>{mode === 'register' && <small>Usa 12 caracteres o más, con mayúscula, minúscula y número.</small>}{mode === 'login' && <small><Link href="/recuperar">¿Olvidaste tu contraseña?</Link></small>}</label>
      {mode === 'login' && <div className={styles.sessionNote}><ShieldCheck /><span>Sesión segura con una vigencia máxima de 7 días.</span></div>}
      {error && <div className={styles.error} role="alert">{error}</div>}
      <button className={styles.submit} disabled={saving}>{saving ? 'Protegiendo tu sesión…' : mode === 'register' ? 'Crear mi cuenta' : 'Ingresar a Mantis-IA'} {!saving && <ArrowRight />}</button>
      <div className={styles.security}><ShieldCheck /><span>Tus registros solo se comparten con los miembros de tu laboratorio.</span></div>
      <p className={styles.switch}>{mode === 'register' ? '¿Ya tienes una cuenta?' : '¿Aún no tienes una cuenta?'} <Link href={mode === 'register' ? `/login?next=${encodeURIComponent(next)}` : `/registro?next=${encodeURIComponent(next)}`}>{mode === 'register' ? 'Inicia sesión' : 'Regístrate'}</Link></p>
    </form>
  );
}

