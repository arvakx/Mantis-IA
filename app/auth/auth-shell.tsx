import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Gauge, ShieldCheck, Wrench } from 'lucide-react';
import { AuthForm } from './auth-form';
import { RecoveryForm } from './recovery-form';
import styles from './auth.module.css';

const HEADINGS = {
  login: { tag: 'BIENVENIDO DE NUEVO', title: 'Ingresa a tu laboratorio', text: 'Continúa administrando tus activos, planes y órdenes de trabajo.' },
  register: { tag: 'NUEVA CUENTA', title: 'Comienza con Mantis-IA', text: 'Crea tu cuenta y configura el primer laboratorio de tu organización.' },
  forgot: { tag: 'RECUPERAR ACCESO', title: '¿Olvidaste tu contraseña?', text: 'Escribe tu correo y te enviaremos las instrucciones. Si no te llegan, tu responsable puede darte un código.' },
  reset: { tag: 'NUEVA CONTRASEÑA', title: 'Crea una contraseña nueva', text: 'Elige una contraseña segura. Al guardarla se cerrarán las demás sesiones de tu cuenta.' },
} as const;

export function AuthShell({ mode, next, token }: { mode: 'login' | 'register' | 'forgot' | 'reset'; next?: string; token?: string }) {
  const heading = HEADINGS[mode];
  return (
    <main className={styles.page}>
      <section className={styles.storyPanel}>
        <div className={styles.gridGlow} />
        <Link className={styles.brand} href="/"><Image src="/brand/simbolo-96.png" alt="" width={54} height={54} priority /><div><strong>Mantis-IA</strong><span>Gestión de mantenimiento</span></div></Link>
        <div className={styles.storyCopy}>
          <p className={styles.eyebrow}>Organiza · Registra · Comprueba</p>
          <h1>Menos búsqueda.<span>Más control.</span></h1>
          <p>Mantenimiento de activos con información clara y trazable. Centraliza los equipos de tu laboratorio, anticipa vencimientos y conserva quién hizo qué, cuándo y con qué evidencia.</p>
          <ul><li><Gauge /><span><strong>Prioridades claras</strong> por uso o calendario.</span></li><li><Wrench /><span><strong>Órdenes trazables</strong> desde el plan hasta el cierre.</span></li><li><ShieldCheck /><span><strong>Datos separados</strong> por organización y laboratorio.</span></li></ul>
        </div>
        <div className={styles.tyxBlock}>
          <Image src="/brand/tyx-sin-fondo.webp" alt="Tyx, la mantis mascota de Mantis-IA" width={1199} height={1059} />
          <div><strong>Tyx te acompaña</strong><span>Organiza · Registra · Comprueba</span><small>Tu asistente visual para mantener cada equipo en orden.</small></div>
        </div>
        <div className={styles.storyFoot}><CheckCircle2 /> Mantenimiento de equipos de laboratorio</div>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.mobileBrand}><Image src="/brand/simbolo-96.png" alt="" width={38} height={38} /><strong>Mantis-IA</strong></div>
        <Link href="/" className={styles.back}><ArrowLeft /> Inicio</Link>
        <div className={styles.formCard}>
          <div className={styles.formHeading}><span>{heading.tag}</span><h2>{heading.title}</h2><p>{heading.text}</p></div>
          {mode === 'forgot' || mode === 'reset' ? <RecoveryForm mode={mode} token={token} /> : <AuthForm mode={mode} next={next} />}
        </div>
        <p className={styles.legal}>Al continuar aceptas utilizar Mantis-IA de forma responsable y registrar únicamente información autorizada.</p>
      </section>
    </main>
  );
}
