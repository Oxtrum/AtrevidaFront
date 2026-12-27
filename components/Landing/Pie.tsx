import Link from 'next/link';
import CreditoSlash from './CreditoSlash';
import { Estrella } from './Logo';
import styles from './Pie.module.css';

export default function Pie() {
  return (
    <footer className={styles.pie}>
      <p className={styles.firma} aria-label="Atrevida Fit">
        <Estrella className={styles.estrella} />
        <span aria-hidden="true">ATREVIDA<i>Fit</i></span>
      </p>
      <div className={styles.legal}>
        <span>© {new Date().getFullYear()} Atrevida Fit. Tecnología y salud.</span>
        <Link href="/#inicio">Volver arriba</Link>
      </div>
      <CreditoSlash />
    </footer>
  );
}
