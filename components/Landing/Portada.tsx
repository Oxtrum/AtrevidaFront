'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ArrowRight } from 'lucide-react';
import EstrellaCanvas from './EstrellaCanvas';
import { Estrella } from './Logo';
import base from './base.module.css';
import styles from './Portada.module.css';

/** Portada: la estrella armada. Al bajar se separa y entre las piezas aparece cómo trabaja Atrevida. */
export default function Portada() {
  const ref = useRef<HTMLElement>(null);
  const separacion = useRef(0);

  // El botón flotante de WhatsApp taparía los de la portada: aparece al pasarla.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const raiz = document.documentElement;
    const observador = new IntersectionObserver(([e]) => raiz.toggleAttribute('data-en-portada', e.isIntersecting));
    observador.observe(el);
    return () => {
      observador.disconnect();
      raiz.removeAttribute('data-en-portada');
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.registerPlugin(ScrollTrigger, SplitText);
    const ctx = gsap.context(() => {
      SplitText.create(`.${styles.titulo}`, {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: (s) => {
          gsap.set(s.masks, { paddingBlock: '0.14em', marginBlock: '-0.14em' });
          return gsap.from(s.lines, { yPercent: 130, duration: 1.3, stagger: 0.12, ease: 'expo.out', delay: 0.35 });
        },
      });
      gsap.from(`.${styles.entra}`, { y: 26, autoAlpha: 0, duration: 1, stagger: 0.1, ease: 'power3.out', delay: 0.85 });

      const linea = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom bottom', scrub: true },
      });
      linea
        .to(separacion, { current: 1, duration: 0.42 }, 0.04)
        .to(`.${styles.copia}`, { yPercent: -28, autoAlpha: 0, duration: 0.2 }, 0.03);
      const palabras = SplitText.create(`.${styles.manifiesto} p`, { type: 'words' });
      linea
        .fromTo(`.${styles.manifiesto}`, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.08 }, 0.27)
        .fromTo(palabras.words, { opacity: 0.12 }, { opacity: 1, duration: 0.08, stagger: 0.021 }, 0.32)
        .to({}, { duration: 0.06 });
    }, ref);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={ref} className={styles.portada} id="inicio">
      <div className={styles.fijo}>
        <div className={styles.halos} aria-hidden="true" />
        <Estrella className={styles.respaldo} />
        <EstrellaCanvas modo="hero" separacion={separacion} className={styles.canvas} />
        <div className={styles.copia}>
          <h1 className={styles.titulo}><span>Más que un spa,</span> <span>una transformación.</span></h1>
          <div className={styles.lado}>
            <p className={styles.entra}>
              Tratamientos corporales y faciales en Cochabamba, con tecnología no invasiva y un plan hecho para ti.
            </p>
            <div className={`${styles.acciones} ${styles.entra}`}>
              <a href="#reservar" className={base.boton}>Cotizar mi cita <ArrowRight size={18} /></a>
              <a href="#servicios" className={base.botonLinea}>Ver servicios</a>
            </div>
          </div>
        </div>
        <div className={styles.manifiesto}>
          <p>No vendemos sesiones sueltas. Evaluamos tu objetivo, elegimos el tratamiento adecuado y te acompañamos en cada paso.</p>
        </div>
      </div>
    </section>
  );
}
