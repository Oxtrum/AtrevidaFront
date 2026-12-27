'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PIEZAS } from '@/lib/landing/estrella';
import styles from './Franjas.module.css';

/** Franjas diagonales con los cinco colores de la estrella: cruzan la pantalla antes de la reserva. */
export default function Franjas() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>(`.${styles.franja}`).forEach((f, i) => {
        gsap.fromTo(
          f,
          { xPercent: i % 2 ? 105 : -105 },
          { xPercent: 0, ease: 'none', scrollTrigger: { trigger: ref.current, start: `top ${98 - i * 5}%`, end: `top ${46 - i * 6}%`, scrub: 0.5 } },
        );
      });
    }, ref);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={ref} className={styles.franjas} aria-hidden="true">
      <div className={styles.giro}>
        {PIEZAS.map((p) => <div key={p.id} className={styles.franja} style={{ background: p.color }} />)}
      </div>
    </div>
  );
}
