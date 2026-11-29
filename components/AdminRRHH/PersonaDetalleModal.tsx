'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { CursorPagination, DataTable, FilterBar, FormModal, SectionLabel } from '@/components/AdminConfig';
import type { Column } from '@/components/AdminConfig';
import { getAtencionesPersona } from '@/lib/api/rrhh';
import { useCursorList } from '@/lib/hooks/useCursorList';
import { useDebouncedValue } from '@/lib/hooks/useDebouncedValue';
import { useServerSort } from '@/lib/hooks/useServerSort';
import { formatDateISO } from '@/lib/utils/format';
import type { SortState } from '@/lib/utils/sortRows';
import type { AtencionPersona, PeriodoReporte } from '@/types/rrhh';
import { FILAS_POR_PAGINA, formatDuracion } from './ReportePersonalComun';
import { ServiciosPersonalTable, nombreServicio } from './ServiciosPersonalTable';
import type { PersonaSeleccionada } from './ServiciosPersonalTable';
import panel from './RRHHPanel.module.css';
import styles from './ReportePersonalPanel.module.css';

type AtencionRow = AtencionPersona & Record<string, unknown>;

/** Orden que aplica el servidor sin ordenar_por: la atención más reciente primero. */
const ORDEN_POR_FECHA: SortState = { key: 'fecha', dir: 'desc' };

interface PersonaDetalleModalProps {
  persona: PersonaSeleccionada;
  periodo: PeriodoReporte;
  /** Primer día del periodo (YYYY-MM-DD). */
  desde: string;
  /** Periodo para mostrar, p. ej. "Noviembre 2026". */
  etiqueta: string;
  /** '' = todos los locales. */
  localId: string;
  localNombre: string;
  onClose: () => void;
}

const columnas = (conLocal: boolean): Column<AtencionRow>[] => [
  {
    key: 'fecha',
    label: 'Fecha',
    firstSort: 'desc',
    render: (v, r) => (
      <span>
        {formatDateISO(v as string)}
        <span className={panel.sub}>{r.hora_inicio ? `${r.hora_inicio}${r.hora_fin ? ` – ${r.hora_fin}` : ''}` : 'Sin horario'}</span>
      </span>
    ),
  },
  { key: 'cliente_nombre', label: 'Cliente', render: (v) => <strong>{v as string}</strong> },
  { key: 'servicio', label: 'Servicio', render: (v) => nombreServicio(v as string) },
  ...(conLocal ? [{ key: 'local_nombre', label: 'Local' } as Column<AtencionRow>] : []),
  {
    key: 'minutos',
    label: 'Duración registrada',
    firstSort: 'desc',
    render: (v) => (v === null ? <span className={panel.muted}>—</span> : <span className={panel.num}>{formatDuracion(v as number)}</span>),
  },
  {
    key: 'minutos_servicio',
    label: 'Tiempo del servicio',
    sortable: false,
    render: (v) =>
      v === null ? <span className={panel.muted}>Sin tiempo en el catálogo</span> : <span className={panel.num}>{formatDuracion(v as number)}</span>,
  },
  { key: 'reserva_id', label: 'Reserva', sortable: false, render: (v) => <span className={panel.num}>#{v as number}</span> },
  { key: 'registrado_por', label: 'Registró', sortable: false },
];

/** Todo lo que hizo una persona en el periodo: cuántas veces cada servicio y la lista de sus atenciones. */
export function PersonaDetalleModal({ persona, periodo, desde, etiqueta, localId, localNombre, onClose }: PersonaDetalleModalProps) {
  const [servicio, setServicio] = useState<{ clave: string; nombre: string } | null>(null);
  const [search, setSearch] = useState('');
  const busqueda = useDebouncedValue(search.trim(), 300);
  const serverSort = useServerSort(ORDEN_POR_FECHA);

  const filtros = {
    periodo, fecha: desde, local_id: localId ? Number(localId) : undefined, persona: persona.clave,
    servicio: servicio?.clave, busqueda: busqueda || undefined, ...serverSort.params,
  };
  const { data, loading, error, load, pagination } = useCursorList(filtros, getAtencionesPersona, 'No se pudo cargar las atenciones', FILAS_POR_PAGINA);

  const contexto = [
    persona.cargo,
    persona.empleado_id === null ? 'Sin ficha de empleado' : null,
    etiqueta,
    localNombre || 'Todos los locales',
  ].filter(Boolean).join(' · ');

  return (
    <FormModal isOpen onClose={onClose} title={persona.nombre} size="xl" hideFooter>
      <div className={panel.stack}>
        <p className={panel.note}>{contexto}</p>

        <SectionLabel withLine>Servicios que realizó</SectionLabel>
        <ServiciosPersonalTable
          periodo={periodo}
          fecha={desde}
          localId={localId}
          persona={persona.clave}
          searchPlaceholder="Servicio…"
          onRowClick={(r) =>
            setServicio((actual) => (actual?.clave === r.servicio_clave ? null : { clave: r.servicio_clave, nombre: r.servicio || 'Sin servicio' }))
          }
        />
        <p className={panel.note}>Toca un servicio para ver solo esas atenciones abajo.</p>

        <SectionLabel withLine>Atenciones</SectionLabel>
        <FilterBar>
          <FilterBar.Item label="Buscar" grow>
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cliente o servicio…"
              aria-label="Buscar en las atenciones de la persona"
            />
          </FilterBar.Item>
          {servicio && (
            <FilterBar.Item label="Servicio">
              <button type="button" className={styles.filtroActivo} onClick={() => setServicio(null)} aria-label={`Quitar filtro ${servicio.nombre}`}>
                {servicio.nombre}
                <X size={14} strokeWidth={2} aria-hidden />
              </button>
            </FilterBar.Item>
          )}
        </FilterBar>
        <DataTable<AtencionRow>
          columns={columnas(!localId)}
          data={(data?.atenciones ?? []) as AtencionRow[]}
          loading={loading}
          error={error}
          onRefresh={load}
          getRowKey={(r) => r.atencion_id}
          sort={serverSort.sort}
          onSortChange={serverSort.onSortChange}
          hideSearch
          emptyMessage={busqueda || servicio ? 'Ninguna atención coincide con los filtros' : 'Sin atenciones en este periodo'}
        />
        <CursorPagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          hasNext={pagination.hasNext}
          loading={loading}
          onPrevious={pagination.previous}
          onNext={pagination.next}
        />
      </div>
    </FormModal>
  );
}
