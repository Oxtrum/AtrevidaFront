'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, Play, X } from 'lucide-react';
import { REDES } from '@/lib/landing/sitio';
import { VIDEOS, urlReproductor, type VideoTikTok } from '@/lib/landing/videos';
import { InstagramIcon, TikTokIcon } from './Logo';
import base from './base.module.css';
import styles from './Videos.module.css';

export default function Videos() {
  const ref = useRef<HTMLElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const [video, setVideo] = useState<VideoTikTok | null>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(ref);
    // Con ancho y mouse la fila avanza con el scroll; en el teléfono se desliza con el dedo.
    mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
      const fila = ref.current!.querySelector<HTMLElement>(`.${styles.fila}`)!;
      const largo = () => Math.max(0, fila.scrollWidth - window.innerWidth);
      const avance = gsap.to(fila, {
        x: () => -largo(),
        ease: 'none',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top top',
          end: () => `+=${largo()}`,
          pin: true,
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
      gsap.utils.toArray<HTMLElement>(`.${styles.tarjeta}`).forEach((t) => {
        gsap.fromTo(
          t,
          { rotateY: -26, z: -120 },
          {
            rotateY: 26,
            z: -120,
            ease: 'none',
            scrollTrigger: { trigger: t, containerAnimation: avance, start: 'left right', end: 'right left', scrub: true },
          },
        );
      });
    });
    return () => mm.revert();
  }, []);

  useEffect(() => {
    const d = dialogo.current;
    if (video && d && !d.open) d.showModal();
  }, [video]);

  const cerrar = () => dialogo.current?.close();

  return (
    <section ref={ref} className={styles.videos} id="videos">
      <div className={styles.encabezado}>
        <h2 className={base.titulo} data-titulo>Míranos en acción.</h2>
        <div className={styles.redes}>
          <a href={REDES.tiktok.url} target="_blank" rel="noopener noreferrer" className={base.botonLinea}>
            <TikTokIcon className={styles.icono} />{REDES.tiktok.usuario}
          </a>
          <a href={REDES.instagram.url} target="_blank" rel="noopener noreferrer" className={base.botonLinea}>
            <InstagramIcon className={styles.icono} />{REDES.instagram.usuario}
          </a>
        </div>
      </div>
      <div className={styles.fila}>
        {VIDEOS.map((v) => (
          <button key={v.id} type="button" className={styles.tarjeta} onClick={() => setVideo(v)}>
            <Image src={v.portada} alt="" fill sizes="(max-width: 900px) 70vw, 24vw" style={{ objectPosition: v.posicion }} />
            <span className={styles.play} aria-hidden="true"><Play size={22} fill="currentColor" /></span>
            <span className={styles.nombre}><span className="sr-only">Ver video: </span>{v.titulo}</span>
          </button>
        ))}
        <a href={REDES.tiktok.url} target="_blank" rel="noopener noreferrer" className={`${styles.tarjeta} ${styles.mas}`}>
          <TikTokIcon />
          <span className={styles.nombre}>Ver todos en TikTok <ArrowUpRight size={24} aria-hidden="true" /></span>
        </a>
      </div>

      <dialog
        ref={dialogo}
        className={styles.dialogo}
        aria-label={video?.titulo}
        data-lenis-prevent
        onClose={() => setVideo(null)}
        onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}
      >
        {video && (
          <div className={styles.reproductor}>
            <iframe
              src={urlReproductor(video.id)}
              title={video.titulo}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}
        <button type="button" className={styles.cerrar} onClick={cerrar} aria-label="Cerrar video"><X size={22} /></button>
      </dialog>
    </section>
  );
}
