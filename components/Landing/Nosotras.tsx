'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import base from './base.module.css';
import styles from './Nosotras.module.css';

const VALORES = [
  { titulo: 'Equipo certificado', texto: 'En formación constante para ofrecerte lo mejor en cada sesión.' },
  { titulo: 'Equipos de última generación', texto: 'Importados y con certificación médica.' },
  { titulo: 'Un lugar seguro', texto: 'Atención confidencial, sin apuros y con seguimiento de tu proceso.' },
];

const CIFRAS = [
  { valor: '7000+', texto: 'clientas atendidas' },
  { valor: '4+', texto: 'años de experiencia' },
  { valor: '2', texto: 'sucursales en Cochabamba' },
];

export default function Nosotras() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const disparo = { trigger: `.${styles.foto}`, start: 'top bottom', end: 'bottom top', scrub: true };
      gsap.fromTo(`.${styles.foto} img`, { yPercent: -9, scale: 1.2 }, { yPercent: 9, scale: 1.2, ease: 'none', scrollTrigger: disparo });
      gsap.fromTo(
        `.${styles.foto}`,
        { clipPath: 'inset(16% 14% 16% 14% round 32px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 32px)', ease: 'none', scrollTrigger: { trigger: `.${styles.foto}`, start: 'top 92%', end: 'top 25%', scrub: true } },
      );
    }, ref);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={ref} className={`${base.seccion} ${styles.nosotras}`} id="nosotras">
      <div className={styles.foto}>
        <Image
          src="/landing/entrada-neon.webp"
          alt="Entrada de Atrevida Fit con la estrella de neón"
          fill
          sizes="(max-width: 900px) 100vw, 45vw"
        />
      </div>
      <div className={styles.texto}>
        <h2 className={styles.titulo} data-titulo>Entras por un tratamiento. Te quedas por el equipo.</h2>
        <dl className={styles.valores} data-sube>
          {VALORES.map((v) => (
            <div key={v.titulo}>
              <dt>{v.titulo}</dt>
              <dd>{v.texto}</dd>
            </div>
          ))}
        </dl>
      </div>
      <ul className={styles.cifras} data-sube>
        {CIFRAS.map((c) => (
          <li key={c.texto}><strong>{c.valor}</strong><span>{c.texto}</span></li>
        ))}
      </ul>
    </section>
  );
}
