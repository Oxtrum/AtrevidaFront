'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AdminAccessButton from '@/components/AdminAccessButton/AdminAccessButton';
import { REDES } from '@/lib/landing/sitio';
import { Estrella, InstagramIcon, TikTokIcon } from './Logo';
import base from './base.module.css';
import styles from './Cabecera.module.css';

const ENLACES = [
  { texto: 'Servicios', ancla: 'servicios' },
  { texto: 'Nosotras', ancla: 'nosotras' },
  { texto: 'Videos', ancla: 'videos' },
  { texto: 'Sucursales', ancla: 'contacto' },
];

export default function Cabecera() {
  const pathname = usePathname();
  const enInicio = pathname === '/';
  const [abierto, setAbierto] = useState(false);
  const [oculta, setOculta] = useState(false);
  const [solida, setSolida] = useState(false);
  const botonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let previo = window.scrollY;
    const alBajar = () => {
      const y = window.scrollY;
      setSolida(y > 40);
      if (Math.abs(y - previo) > 4) setOculta(y > previo && y > 220);
      previo = y;
    };
    alBajar();
    window.addEventListener('scroll', alBajar, { passive: true });
    return () => window.removeEventListener('scroll', alBajar);
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const boton = botonRef.current;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      boton?.focus();
    };
    document.documentElement.style.overflow = 'hidden';
    window.addEventListener('keydown', alTeclear);
    return () => {
      document.documentElement.style.overflow = '';
      window.removeEventListener('keydown', alTeclear);
    };
  }, [abierto]);

  const href = (ancla: string) => (enInicio ? `#${ancla}` : `/#${ancla}`);
  const cerrar = () => setAbierto(false);

  return (
    <>
      <header
        className={styles.cabecera}
        data-oculta={oculta && !abierto ? '' : undefined}
        data-solida={solida && !abierto ? '' : undefined}
      >
        <Link href="/" className={styles.marca} aria-label="Atrevida Fit, inicio" onClick={cerrar}>
          <Estrella className={styles.estrella} />
          <span>ATREVIDA<i>Fit</i></span>
        </Link>
        <nav className={styles.nav} aria-label="Principal">
          {ENLACES.map((e) => <a key={e.ancla} href={href(e.ancla)}>{e.texto}</a>)}
          <AdminAccessButton variant="desktop" />
        </nav>
        <a href={enInicio || pathname.startsWith('/reservas') ? '#reservar' : '/reservas#reservar'} className={`${base.boton} ${styles.cotizar}`} onClick={cerrar}>
          Cotizar
        </a>
        <button
          ref={botonRef}
          type="button"
          className={styles.menuBoton}
          aria-expanded={abierto}
          aria-controls="menu-movil"
          aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
          onClick={() => setAbierto((v) => !v)}
        >
          <span /><span />
        </button>
      </header>
      <div id="menu-movil" className={styles.menu} data-abierto={abierto ? '' : undefined} inert={!abierto}>
        <nav aria-label="Menú">
          {ENLACES.map((e, i) => (
            <a key={e.ancla} href={href(e.ancla)} onClick={cerrar} style={{ '--i': i } as React.CSSProperties}>{e.texto}</a>
          ))}
        </nav>
        <div className={styles.menuPie}>
          <a href={REDES.instagram.url} target="_blank" rel="noopener noreferrer"><InstagramIcon />{REDES.instagram.usuario}</a>
          <a href={REDES.tiktok.url} target="_blank" rel="noopener noreferrer"><TikTokIcon />{REDES.tiktok.usuario}</a>
          <AdminAccessButton variant="mobile" onNavigate={cerrar} />
        </div>
      </div>
    </>
  );
}
