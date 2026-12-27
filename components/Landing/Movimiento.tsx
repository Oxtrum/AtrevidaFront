'use client';

import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/**
 * Scroll suave y entradas de texto del sitio público. El HTML se lee completo sin esto.
 * Se marca con `data-titulo` lo que entra por líneas y con `data-sube` lo que sube en grupo.
 */
export default function Movimiento() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.registerPlugin(ScrollTrigger, SplitText);

    const lenis = new Lenis({ anchors: true, lerp: 0.11 });
    lenis.on('scroll', ScrollTrigger.update);
    const cuadro = (tiempo: number) => lenis.raf(tiempo * 1000);
    gsap.ticker.add(cuadro);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-titulo]').forEach((titulo) => {
        SplitText.create(titulo, {
          type: 'lines',
          mask: 'lines',
          autoSplit: true,
          onSplit: (s) => {
            // La máscara recorta tildes y descendentes: se le da aire sin mover el texto.
            gsap.set(s.masks, { paddingBlock: '0.12em', marginBlock: '-0.12em' });
            return gsap.from(s.lines, {
              yPercent: 125,
              duration: 1.15,
              stagger: 0.09,
              ease: 'expo.out',
              scrollTrigger: { trigger: titulo, start: 'top 88%', once: true },
            });
          },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-sube]').forEach((grupo) => {
        gsap.from(grupo.children, {
          y: 34,
          autoAlpha: 0,
          duration: 0.95,
          stagger: 0.08,
          ease: 'power3.out',
          scrollTrigger: { trigger: grupo, start: 'top 86%', once: true },
        });
      });
    });
    ScrollTrigger.sort();
    ScrollTrigger.refresh();

    // El catálogo llega después y los pasos de la reserva se abren: si cambia el alto hay que medir otra vez.
    let espera = 0;
    let alto = document.body.offsetHeight;
    const tamano = new ResizeObserver(() => {
      window.clearTimeout(espera);
      espera = window.setTimeout(() => {
        if (document.body.offsetHeight === alto) return;
        ScrollTrigger.refresh();
        alto = document.body.offsetHeight;
      }, 200);
    });
    tamano.observe(document.body);

    return () => {
      window.clearTimeout(espera);
      tamano.disconnect();
      ctx.revert();
      gsap.ticker.remove(cuadro);
      lenis.destroy();
    };
  }, []);

  return null;
}
