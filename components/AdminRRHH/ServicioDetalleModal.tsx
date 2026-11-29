'use client';

import { FormModal, SectionLabel } from '@/components/AdminConfig';
import type { PeriodoReporte, ServicioRanking } from '@/types/rrhh';
import { formatDuracion } from './ReportePersonalComun';
import { ServiciosPersonalTable } from './ServiciosPersonalTable';
import type { PersonaSeleccionada } from './ServiciosPersonalTable';
import panel from './RRHHPanel.module.css';

interface ServicioDetalleModalProps {
  servicio: ServicioRanking;
  periodo: PeriodoReporte;
  /** Primer día del periodo (YYYY-MM-DD). */
  desde: string;
  /** Periodo para mostrar, p. ej. "Noviembre 2026". */
  etiqueta: string;
  /** '' = todos los locales. */
  localId: string;
  localNombre: string;
  onPersona: (persona: PersonaSeleccionada) => void;
  onClose: () => void;
}

/** Todo el personal que atendió un servicio en el periodo, de quien más lo atendió a quien menos. */
export function ServicioDetalleModal({ servicio, periodo, desde, etiqueta, localId, localNombre, onPersona, onClose }: ServicioDetalleModalProps) {
  const contexto = [
    `${servicio.atenciones} ${servicio.atenciones === 1 ? 'atención' : 'atenciones'}`,
    `${formatDuracion(servicio.minutos_servicio)} de trabajo`,
    servicio.duracion_servicio_min ? `${formatDuracion(servicio.duracion_servicio_min)} c/u` : 'Sin tiempo en el catálogo',
    etiqueta,
    localNombre || 'Todos los locales',
  ].join(' · ');

  return (
    <FormModal isOpen onClose={onClose} title={servicio.servicio || 'Sin servicio'} size="xl" hideFooter>
      <div className={panel.stack}>
        <p className={panel.note}>{contexto}</p>
        <SectionLabel withLine>Quién lo atendió</SectionLabel>
        <ServiciosPersonalTable
          periodo={periodo}
          fecha={desde}
          localId={localId}
          servicio={servicio.servicio_clave}
          searchPlaceholder="Persona…"
          onRowClick={(r) => onPersona({ clave: r.persona_clave, nombre: r.nombre, cargo: r.cargo, empleado_id: r.empleado_id })}
        />
        <p className={panel.note}>
          “% de sus atenciones” es cuánto de todo el trabajo de esa persona fue este servicio. Toca una persona para ver todo lo
          que hizo en el periodo.
        </p>
      </div>
    </FormModal>
  );
}
