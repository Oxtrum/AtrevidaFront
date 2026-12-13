'use client';

import { useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import { DiaSemana, ReservaDetalle, getTipoColor2, getTipoLabel } from '@/types/reserva';
import { extraerNombreServicio, esHoraDisponible } from '@/lib/utils/calendarHelpers';
import { separarSlotsContinuacion } from '@/lib/utils/calendarSlots';
import styles from './CalendarAdmin.module.css';
import { SlotBadges } from './SlotBadges';

interface TimeSlotAdminProps {
  dia: DiaSemana;
  slots: ReservaDetalle[] | undefined;
  hora: string;
  fecha: Date;
  onClick?: () => void;
  onReservaClick?: (reserva: ReservaDetalle) => void;
  /**
   * Ids de reservas que en esta fila son *continuación* de una fila anterior
   * (una reserva de 1 h ocupa dos filas de 30 min y llega duplicada con el mismo
   * id). Siguen ocupando el slot; simplemente no repiten la tarjeta.
   */
  idsContinuacion?: Set<number>;
  esPasado?: boolean;
}

/**
 * Cuántas tarjetas se muestran antes de agrupar el resto en "+N más".
 * Con 9 mesas una fila puede tener hasta 9 reservas (iniciales + continuaciones);
 * se muestran LIMITE_VISIBLE - 1 y un botón para expandir la celda.
 */
const LIMITE_VISIBLE = 6;

const normalizarTipo = (tipoRaw?: string) => ((tipoRaw?.toLowerCase() || 'm').includes('b') ? 'b' : 'm');

/**
 * TimeSlotAdmin - Celda del calendario de gestión.
 * Cada reserva es un chip compacto (nombre + servicio, truncados con "…").
 * La información completa está en el tooltip y en el detalle que se abre al
 * hacer clic. Si la fila tiene muchas reservas, se agrupan en "+N más".
 */
export default function TimeSlotAdmin({
  slots,
  fecha,
  onClick,
  onReservaClick,
  idsContinuacion,
  esPasado = false,
}: TimeSlotAdminProps) {
  const [expandido, setExpandido] = useState(false);

  const slotsOcupados = slots?.filter(s => s.cliente && s.cliente.trim() !== '') || [];
  const slotsLibres = slots?.filter(s => !s.cliente || s.cliente.trim() === '') || [];

  // Separar la primera aparición de sus continuaciones. La ocupación y los
  // badges siguen usando todos los slots, incluidos los de continuación.
  const { iniciales: slotsConTarjeta, continuaciones: slotsContinuacion } =
    separarSlotsContinuacion(slotsOcupados, idsContinuacion);

  // Clickeable SOLO si hay slots libres disponibles y no es pasado
  const esClickeable = !esPasado && esHoraDisponible(fecha) && slotsLibres.length > 0;
  const hayDisponibilidad = slotsLibres.length > 0 && !esPasado;

  const handleClick = () => {
    if (esClickeable && onClick) {
      onClick();
    }
  };

  // Mesas primero, bicicletas después (mismo orden que antes al agrupar por tipo)
  const iniciales = [...slotsConTarjeta].sort(
    (a, b) => (normalizarTipo(a.tipo) === 'm' ? 0 : 1) - (normalizarTipo(b.tipo) === 'm' ? 0 : 1)
  );

  // Calcular slots libres por tipo
  const mesasLibres = slotsLibres.filter(
    s => !s.tipo || s.tipo.toLowerCase().includes('mesa') || s.tipo === 'm'
  ).length;
  const bicicletasLibres = slotsLibres.filter(
    s => s.tipo?.toLowerCase().includes('bicicleta') || s.tipo === 'b'
  ).length;

  const propsClick = (slot: ReservaDetalle, etiqueta: string) => {
    const clickable = onReservaClick && slot.id != null;
    if (!clickable) return {};
    const abrir = (e: MouseEvent | KeyboardEvent) => {
      e.stopPropagation();
      onReservaClick!(slot);
    };
    return {
      onClick: abrir,
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          abrir(e);
        }
      },
      role: 'button' as const,
      tabIndex: 0,
      'aria-label': etiqueta,
    };
  };

  const chips = [
    ...iniciales.map((slot, idx) => {
      const tipo = normalizarTipo(slot.tipo);
      const colors = getTipoColor2(tipo);
      const servicio = extraerNombreServicio(slot.servicio);
      const rango = slot.reserva_hora_desde && slot.reserva_hora_hasta
        ? `${slot.reserva_hora_desde} – ${slot.reserva_hora_hasta}`
        : '';
      const detalle = [slot.cliente, servicio, getTipoLabel(tipo), rango].filter(Boolean).join('\n');
      return (
        <div
          key={`ini-${slot.id ?? idx}`}
          className={styles.chip}
          style={{ background: colors.bg, borderColor: colors.border, '--chip-accent': colors.accent } as CSSProperties}
          title={detalle}
          {...propsClick(slot, `Ver detalle: ${detalle.replace(/\n/g, ', ')}`)}
        >
          <span className={styles.chipNombre} style={{ color: colors.accent }}>
            {slot.cliente}
          </span>
          {servicio && <span className={styles.chipServicio}>{servicio}</span>}
        </div>
      );
    }),
    ...slotsContinuacion.map((slot, idx) => {
      const tipo = normalizarTipo(slot.tipo);
      const colors = getTipoColor2(tipo);
      // `hora_hasta` es el fin del bloque de 30 minutos, no el fin total de
      // la reserva; usamos exclusivamente el campo real.
      const horaFinReal = slot.reserva_hora_hasta || '';
      const textoContinuacion = horaFinReal ? `Continúa hasta ${horaFinReal}` : 'Continúa en este bloque';
      const detalle = [slot.cliente || 'Reserva en curso', extraerNombreServicio(slot.servicio), textoContinuacion]
        .filter(Boolean)
        .join('\n');
      return (
        <div
          key={`cont-${slot.id ?? idx}`}
          className={`${styles.chip} ${styles.chipContinuacion}`}
          style={{ borderColor: colors.border, '--chip-accent': colors.accent } as CSSProperties}
          title={detalle}
          {...propsClick(slot, `Ver detalle: ${detalle.replace(/\n/g, ', ')}`)}
        >
          <span className={styles.chipNombre}>{slot.cliente || 'Reserva en curso'}</span>
          {horaFinReal && <span className={styles.chipHasta}>→{horaFinReal}</span>}
        </div>
      );
    }),
  ];

  const hayExceso = chips.length > LIMITE_VISIBLE;
  const chipsVisibles = hayExceso && !expandido ? chips.slice(0, LIMITE_VISIBLE - 1) : chips;
  const ocultos = chips.length - chipsVisibles.length;

  const toggleExpandido = (e: MouseEvent) => {
    e.stopPropagation();
    setExpandido(v => !v);
  };

  return (
    <div
      className={`
        ${styles.timeSlot}
        ${hayDisponibilidad ? styles.timeSlotLibre : styles.timeSlotReservado}
        ${esPasado ? styles.timeSlotPasado : ''}
      `}
      data-continuation-count={slotsContinuacion.length || undefined}
      onClick={handleClick}
      role={esClickeable ? 'button' : undefined}
      tabIndex={esClickeable ? 0 : undefined}
      title={esClickeable ? 'Hacer clic para crear reserva' : slotsOcupados.length > 0 ? 'Reservas (no hay disponibilidad)' : ''}
    >
      <div className={styles.timeSlotContent}>
        {/* La rama sigue dependiendo de `slotsOcupados` (ocupación real), no
            del número de tarjetas iniciales. */}
        {slotsOcupados.length > 0 ? (
          <div className={styles.reservationList}>
            <div className={styles.chipList}>
              {chipsVisibles}
              {hayExceso && (
                <button
                  type="button"
                  className={styles.chipMas}
                  onClick={toggleExpandido}
                  aria-expanded={expandido}
                >
                  {expandido ? 'Ver menos' : `+${ocultos} más`}
                </button>
              )}
            </div>
            {hayDisponibilidad && (
              <SlotBadges mesas={mesasLibres} bicicletas={bicicletasLibres} slots={slots} />
            )}
          </div>
        ) : hayDisponibilidad ? (
          // Solo disponibles, mostrar "+"
          <div className={styles.freeSlotWithBadges}>
            <div className={styles.freeSlot}>
              <span className={styles.freeIcon}>+</span>
            </div>
            <SlotBadges mesas={mesasLibres} bicicletas={bicicletasLibres} />
          </div>
        ) : esPasado ? (
          <div className={styles.passedSlot}>
            <span className={styles.passedIcon}>—</span>
          </div>
        ) : (
          // Completamente ocupado (pero no es pasado)
          <div className={styles.freeSlotWithBadges}>
            <SlotBadges mesas={mesasLibres} bicicletas={bicicletasLibres} slots={slots} />
          </div>
        )}
      </div>
    </div>
  );
}
