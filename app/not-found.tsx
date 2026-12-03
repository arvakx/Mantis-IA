import Image from 'next/image';
import Link from 'next/link';
import styles from './not-found.module.css';

export default function NotFound() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <Image src="/brand/tyx-sin-fondo.webp" alt="Tyx, la mantis mascota de Mantis-IA" width={1237} height={1065} priority />
        <div>
          <p className={styles.eyebrow}>Error 404</p>
          <h1>No encontramos esa página.</h1>
          <p>Es posible que el enlace haya cambiado o que ya no exista. Tyx te ayuda a volver al trabajo.</p>
          <Link className={styles.button} href="/product">Ir a Mantis-IA</Link>
        </div>
      </div>
    </main>
  );
}
