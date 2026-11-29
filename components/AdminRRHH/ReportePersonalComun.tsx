import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import panel from './RRHHPanel.module.css';
import styles from './ReportePersonalPanel.module.css';

/** 135 → "2 h 15 min". */
export function formatDuracion(minutos: number): string {
  if (minutos <= 0) return '—';
  const h = Math.floor(minutos / 60);
  const m = Math.round(minutos % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Filas por página en las tablas del reporte de personal, para que ninguna se alargue de más. */
export const FILAS_POR_PAGINA = 10;

export const atencionesTexto =(n: number) => `${n} ${n === 1 ? 'atención' : 'atenciones'}`;

export function Variacion({ pct, actual }: { pct: number | null; actual: number }) {
  if (pct === null) return <span className={panel.muted}>{actual > 0 ? 'Nuevo' : '—'}</span>;
  if (pct === 0) return <span className={panel.muted}>Igual</span>;
  const sube = pct > 0;
  const Icono = sube ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`${styles.variacion} ${sube ? styles.sube : styles.baja}`}>
      <Icono size={13} strokeWidth={2.2} aria-hidden />
      {sube ? '+' : ''}{pct.toLocaleString('es-BO', { maximumFractionDigits: 1 })}%
    </span>
  );
}

/**
 * Horas de trabajo según el tiempo del servicio en el catálogo. Debajo: cuánto dura cada uno (si se conoce) o
 * cuántas atenciones no suman porque su servicio no tiene tiempo cargado.
 */
export function HorasServicio({ minutos, duracion, sinDuracion }: { minutos: number; duracion?: number | null; sinDuracion: number }) {
  return (
    <span className={panel.num}>
      <strong>{formatDuracion(minutos)}</strong>
      {sinDuracion > 0 ? (
        <span className={panel.sub}>{sinDuracion} sin tiempo en el catálogo</span>
      ) : (
        duracion != null && duracion > 0 && <span className={panel.sub}>{formatDuracion(duracion)} c/u</span>
      )}
    </span>
  );
}
