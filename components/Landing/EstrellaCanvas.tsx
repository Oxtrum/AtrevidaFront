'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import type { EscenaEstrella, ModoEscena } from '@/lib/landing/escenaEstrella';

interface EstrellaCanvasProps {
  modo: ModoEscena;
  className?: string;
  /** Modo reserva: qué pasos ya están completos. */
  puestas?: readonly boolean[];
  /** Modo hero: 0 a 1, lo escribe el scroll. */
  separacion?: React.RefObject<number>;
}

const LARGO_CLIC = 6;

/** Monta la escena 3D (Three.js se descarga aparte) y la pausa cuando no está a la vista. */
export default function EstrellaCanvas({ modo, className, puestas, separacion }: EstrellaCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const escenaRef = useRef<EscenaEstrella | null>(null);
  const puestasRef = useRef(puestas);

  useEffect(() => {
    puestasRef.current = puestas;
    if (puestas) escenaRef.current?.colocar(puestas);
  }, [puestas]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cancelado = false;
    let visible = true;
    let escena: EscenaEstrella | null = null;

    import('@/lib/landing/escenaEstrella')
      .then(({ EscenaEstrella: Escena }) => {
        if (cancelado) return;
        escena = new Escena({ canvas, modo, reducido });
        escenaRef.current = escena;
        if (puestasRef.current) escena.colocar(puestasRef.current);
        canvas.dataset.listo = 'si';
      })
      // Sin WebGL queda la estrella plana del logo que está detrás.
      .catch(() => { canvas.dataset.listo = 'no'; });

    const cuadro = (_t: number, delta: number) => {
      if (!escena || !visible) return;
      if (separacion) escena.separacion = separacion.current;
      escena.cuadro(delta / 1000);
    };
    gsap.ticker.add(cuadro);

    const observador = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    observador.observe(canvas);
    const tamano = new ResizeObserver(() => escena?.ajustar());
    tamano.observe(canvas);

    let arrastre: { x: number; recorrido: number } | null = null;
    const alMover = (e: PointerEvent) => {
      if (!escena || !visible) return;
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 2 - 1;
      const y = 1 - ((e.clientY - r.top) / r.height) * 2;
      const dentro = Math.abs(x) <= 1 && Math.abs(y) <= 1;
      escena.mover(x, y, dentro && (e.pointerType === 'mouse' || Boolean(arrastre)));
      if (!arrastre) return;
      const dx = e.clientX - arrastre.x;
      arrastre.x = e.clientX;
      arrastre.recorrido += Math.abs(dx);
      escena.arrastrar(dx * 0.008);
    };
    const alBajar = (e: PointerEvent) => { arrastre = { x: e.clientX, recorrido: 0 }; };
    const alSoltar = (e: PointerEvent) => {
      if (!arrastre) return;
      if (e.type === 'pointerup' && arrastre.recorrido < LARGO_CLIC && !reducido) escena?.pulso(modo === 'hero' ? 1 : 0.5);
      arrastre = null;
      escena?.soltar();
      if (e.pointerType !== 'mouse') escena?.mover(0, 0, false);
    };
    window.addEventListener('pointermove', alMover, { passive: true });
    canvas.addEventListener('pointerdown', alBajar);
    window.addEventListener('pointerup', alSoltar);
    window.addEventListener('pointercancel', alSoltar);

    return () => {
      cancelado = true;
      gsap.ticker.remove(cuadro);
      observador.disconnect();
      tamano.disconnect();
      window.removeEventListener('pointermove', alMover);
      canvas.removeEventListener('pointerdown', alBajar);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alSoltar);
      escena?.liberar();
      escenaRef.current = null;
    };
  }, [modo, separacion]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
