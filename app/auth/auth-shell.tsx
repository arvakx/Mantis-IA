import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Gauge, ShieldCheck, Wrench } from 'lucide-react';
import { AuthForm } from './auth-form';
import styles from './auth.module.css';

export function AuthShell({ mode, next }: { mode: 'login' | 'register'; next?: string }) {
  const register = mode === 'register';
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
        <div className={styles.tyxCard}>
          <Image src="/brand/tyx.png" alt="Tyx, la mantis mascota de Mantis-IA" width={340} height={304} />
          <div><strong>Tyx te acompaña</strong><span>Organiza · Registra · Comprueba</span><small>Tu asistente visual para mantener cada equipo en orden.</small></div>
        </div>
        <div className={styles.storyFoot}><CheckCircle2 /> Mantenimiento de equipos de laboratorio</div>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.mobileBrand}><Image src="/brand/simbolo-96.png" alt="" width={38} height={38} /><strong>Mantis-IA</strong></div>
        <Link href="/" className={styles.back}><ArrowLeft /> Inicio</Link>
        <div className={styles.formCard}>
          <div className={styles.formHeading}><span>{register ? 'NUEVA CUENTA' : 'BIENVENIDO DE NUEVO'}</span><h2>{register ? 'Comienza con Mantis-IA' : 'Ingresa a tu laboratorio'}</h2><p>{register ? 'Crea tu cuenta y configura el primer laboratorio de tu organización.' : 'Continúa administrando tus activos, planes y órdenes de trabajo.'}</p></div>
          <AuthForm mode={mode} next={next} />
        </div>
        <p className={styles.legal}>Al continuar aceptas utilizar Mantis-IA de forma responsable y registrar únicamente información autorizada.</p>
      </section>
    </main>
  );
}
