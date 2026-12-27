'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, Plus } from 'lucide-react';
import { SERVICIOS_DESTACADOS } from '@/lib/landing/servicios';
import { elegirParaCotizar } from '@/lib/landing/eventos';
import { useCatalogo } from '@/lib/hooks/useCatalogo';
import base from './base.module.css';
import styles from './Servicios.module.css';

const TOTAL = SERVICIOS_DESTACADOS.length;

/** Nombres de categoría corregidos para el público (el backend guarda "Apartología"). */
const CATEGORIA_VISIBLE: Record<string, string> = { Apartología: 'Aparatología' };

export default function Servicios() {
  const recorrido = useRef<HTMLDivElement>(null);
  const [activo, setActivo] = useState(0);
  const { categorias } = useCatalogo();

  useEffect(() => {
    const alBajar = () => {
      const el = recorrido.current;
      if (!el) return;
      const largo = el.offsetHeight - window.innerHeight;
      if (largo <= 0) return;
      const avance = Math.min(0.9999, Math.max(0, -el.getBoundingClientRect().top / largo));
      setActivo(Math.floor(avance * TOTAL));
    };
    alBajar();
    window.addEventListener('scroll', alBajar, { passive: true });
    window.addEventListener('resize', alBajar);
    return () => {
      window.removeEventListener('scroll', alBajar);
      window.removeEventListener('resize', alBajar);
    };
  }, []);

  const irA = (i: number) => {
    const el = recorrido.current;
    if (!el) return;
    const largo = el.offsetHeight - window.innerHeight;
    if (largo <= 0) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY + (largo * (i + 0.5)) / TOTAL,
      behavior: quieto ? 'auto' : 'smooth',
    });
  };

  return (
    <section className={styles.servicios} id="servicios" aria-labelledby="titulo-servicios">
      <div className={styles.intro}>
        <h2 id="titulo-servicios" className={base.titulo} data-titulo>Tecnología y manos que saben.</h2>
        <p className={base.bajada}>Cada cuerpo pide algo distinto. Estos son los tratamientos que más nos piden.</p>
      </div>

      <div
        ref={recorrido}
        className={styles.recorrido}
        style={{ '--total': TOTAL, '--color': SERVICIOS_DESTACADOS[activo].color } as React.CSSProperties}
      >
        <div className={styles.fijo}>
          <ul className={styles.lista}>
            {SERVICIOS_DESTACADOS.map((s, i) => (
              <li
                key={s.id}
                className={styles.item}
                data-activo={i === activo ? '' : undefined}
                style={{ '--propio': s.color, '--i': i } as React.CSSProperties}
              >
                <div className={styles.fotoMovil}>
                  <Image src={s.imagen} alt={s.alt} fill sizes="100vw" style={{ objectPosition: s.posicion }} />
                </div>
                <h3>
                  <button type="button" onClick={() => irA(i)} aria-current={i === activo ? 'true' : undefined}>{s.nombre}</button>
                </h3>
                <div className={styles.detalle}>
                  <div>
                    <p>{s.descripcion}</p>
                    <a href="#reservar" onClick={() => elegirParaCotizar(s.nombre)}>
                      Cotizar {s.nombre.toLowerCase().replace('e-pulse bike', 'E-Pulse Bike')} <ArrowRight size={18} />
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className={styles.marco} aria-hidden="true">
            {SERVICIOS_DESTACADOS.map((s, i) => (
              <div
                key={s.id}
                className={styles.foto}
                data-estado={i < activo ? 'antes' : i === activo ? 'activo' : 'despues'}
                style={{ zIndex: i }}
              >
                <Image src={s.imagen} alt="" fill sizes="(max-width: 900px) 1px, 50vw" style={{ objectPosition: s.posicion }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.catalogo}>
        <h3 className={styles.catalogoTitulo} data-titulo>Todo lo que hacemos</h3>
        <div className={styles.categorias}>
          {categorias.map((c) => (
            <div key={c.nombre} className={styles.categoria}>
              <h4>{CATEGORIA_VISIBLE[c.nombre] ?? c.nombre}</h4>
              <ul>
                {c.items.map((s) => (
                  <li key={s.clave}>
                    <a href="#reservar" onClick={() => elegirParaCotizar(s.nombre)} aria-label={`Cotizar ${s.nombre}`}>
                      {s.nombre}<Plus size={18} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
