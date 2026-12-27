'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { HECHO_POR } from '@/lib/landing/sitio';
import styles from './CreditoSlash.module.css';

const CAPAS = 9;

/** Crédito de Slash. El isotipo es una pila de capas en CSS 3D que gira con el cursor. */
export default function CreditoSlash() {
  const ref = useRef<HTMLAnchorElement>(null);

  const inclinar = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 110}deg`);
    el.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -50}deg`);
  };
  const soltar = () => {
    ref.current?.style.removeProperty('--ry');
    ref.current?.style.removeProperty('--rx');
  };

  return (
    <a
      ref={ref}
      className={styles.credito}
      href={HECHO_POR.url}
      target="_blank"
      rel="noopener"
      onPointerMove={inclinar}
      onPointerLeave={soltar}
    >
      <span>Sitio hecho por</span>
      <span className={styles.escena} aria-hidden="true">
        <span className={styles.solido}>
          {Array.from({ length: CAPAS }, (_, i) => (
            <svg key={i} viewBox="0 0 347 281" style={{ '--z': i - (CAPAS - 1) / 2 } as React.CSSProperties} data-frente={i === CAPAS - 1 ? '' : undefined}>
              <g transform="translate(-32 -11)" strokeWidth="64" strokeLinecap="round">
                <line x1="64" y1="233" x2="117" y2="133" stroke="#59cdf9" />
                <line x1="154" y1="260" x2="262" y2="43" stroke="#ff4148" />
                <line x1="299" y1="161" x2="347" y2="72" stroke="#59cdf9" />
              </g>
            </svg>
          ))}
        </span>
      </span>
      <Image className={styles.logo} src="/slash-logo.svg" alt={HECHO_POR.nombre} width={140} height={32} unoptimized />
      <span className={styles.texto}>{HECHO_POR.texto}</span>
    </a>
  );
}
