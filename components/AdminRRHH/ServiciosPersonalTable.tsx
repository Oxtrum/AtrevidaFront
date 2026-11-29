'use client';

import { useMemo, useState } from 'react';
import { CursorPagination, DataTable, FilterBar } from '@/components/AdminConfig';
import type { Column } from '@/components/AdminConfig';
import { getServiciosPersonal } from '@/lib/api/rrhh';
import { useCursorList } from '@/lib/hooks/useCursorList';
import { useDebouncedValue } from '@/lib/hooks/useDebouncedValue';
import { useServerSort } from '@/lib/hooks/useServerSort';
import { formatDateISO } from '@/lib/utils/format';
import type { SortState } from '@/lib/utils/sortRows';
import type { PeriodoReporte, ServicioPersonal } from '@/types/rrhh';
import { FILAS_POR_PAGINA, HorasServicio, Variacion, formatDuracion } from './ReportePersonalComun';
import panel from './RRHHPanel.module.css';

type ServicioRow = ServicioPersonal & Record<string, unknown>;

/** Persona elegida para ver su detalle. */
export interface PersonaSeleccionada {
  clave: string;
  nombre: string;
  cargo?: string | null;
  empleado_id: number | null;
}

/** Orden que aplica el servidor sin ordenar_por: por persona y, dentro, el servicio más realizado primero. */
const ORDEN_POR_PERSONA: SortState = { key: 'nombre', dir: 'asc' };
/** Con una sola persona el orden por defecto del servidor queda en "más realizado primero". */
const ORDEN_POR_CANTIDAD: SortState = { key: 'cantidad', dir: 'desc' };

const veces = (n: number) => `${n} ${n === 1 ? 'vez' : 'veces'}`;

export function nombreServicio(servicio: string) {
  return servicio || <span className={panel.muted}>Sin servicio</span>;
}

interface ServiciosPersonalTableProps {
  periodo: PeriodoReporte;
  /** Primer día del periodo (YYYY-MM-DD): no cambia mientras se pagina. */
  fecha: string;
  /** '' = todos los locales. */
  localId: string;
  /** Solo los servicios de esta persona (vista de detalle). */
  persona?: string;
  /** Solo las personas que realizaron este servicio (servicio_clave). */
  servicio?: string;
  /** Click en una fila. */
  onRowClick?: (fila: ServicioPersonal) => void;
  /** Texto de ayuda en el buscador. */
  searchPlaceholder?: string;
}

/**
 * Una fila por persona y servicio: cuántas veces cada persona realizó cada servicio. El servidor busca, ordena y
 * pagina (FILAS_POR_PAGINA por página); ningún servicio se junta en "otros".
 */
export function ServiciosPersonalTable({ periodo, fecha, localId, persona, servicio, onRowClick, searchPlaceholder }: ServiciosPersonalTableProps) {
  const [search, setSearch] = useState('');
  const busqueda = useDebouncedValue(search.trim(), 300);
  // Con un solo servicio se ordena de quien más lo realizó a quien menos.
  const serverSort = useServerSort(persona ? ORDEN_POR_CANTIDAD : ORDEN_POR_PERSONA, servicio ? ORDEN_POR_CANTIDAD : null);

  const filtros = {
    periodo, fecha, local_id: localId ? Number(localId) : undefined, persona, servicio, busqueda: busqueda || undefined, ...serverSort.params,
  };
  const { data, loading, error, load, pagination } = useCursorList(filtros, getServiciosPersonal, 'No se pudo cargar los servicios por personal', FILAS_POR_PAGINA);

  const columnas: Column<ServicioRow>[] = useMemo(() => {
    const cols: Column<ServicioRow>[] = [];
    if (!persona) {
      cols.push({
        key: 'nombre',
        label: 'Personal',
        render: (v, r) => (
          <span>
            <strong>{v as string}</strong>
            <span className={panel.sub}>
              {[r.cargo, r.empleado_id === null ? 'Sin ficha de empleado' : null, localId ? null : r.locales].filter(Boolean).join(' · ')}
            </span>
          </span>
        ),
      });
    }
    if (!servicio) {
      cols.push({
        key: 'servicio',
        label: 'Servicio',
        render: (v, r) => (
          <span>
            {nombreServicio(v as string)}
            {persona && !localId && r.locales && <span className={panel.sub}>{r.locales}</span>}
          </span>
        ),
      });
    }
    cols.push(
      {
        key: 'cantidad',
        label: 'Veces',
        firstSort: 'desc',
        render: (v, r) => (
          <span className={panel.num}>
            <strong>{v as number}</strong>
            <span className={panel.sub}>de {r.total_persona}</span>
          </span>
        ),
      },
      {
        key: 'participacion_pct',
        label: '% de sus atenciones',
        firstSort: 'desc',
        render: (v) => <span className={panel.num}>{v as number}%</span>,
      },
      {
        key: 'variacion_pct',
        label: 'vs. anterior',
        firstSort: 'desc',
        render: (v, r) => (
          <span title={`Antes: ${veces(r.cantidad_anterior)}`}>
            <Variacion pct={v as number | null} actual={r.cantidad} />
          </span>
        ),
      },
      { key: 'clientes_distintos', label: 'Clientes', firstSort: 'desc', render: (v) => <span className={panel.num}>{v as number}</span> },
      {
        key: 'minutos_servicio',
        label: 'Horas (según servicio)',
        firstSort: 'desc',
        render: (v, r) => <HorasServicio minutos={v as number} duracion={r.duracion_servicio_min} sinDuracion={r.sin_duracion_servicio} />,
      },
      {
        key: 'minutos_atendidos',
        label: 'Tiempo registrado',
        firstSort: 'desc',
        render: (v, r) => (
          <span className={panel.num}>
            {formatDuracion(v as number)}
            {r.duracion_promedio_min > 0 && <span className={panel.sub}>{formatDuracion(r.duracion_promedio_min)} c/u</span>}
          </span>
        ),
      },
      { key: 'ultima_atencion', label: 'Última', firstSort: 'desc', render: (v) => formatDateISO(v as string) },
    );
    return cols;
  }, [persona, servicio, localId]);

  return (
    <>
      <FilterBar>
        <FilterBar.Item label="Buscar" grow>
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={searchPlaceholder ?? 'Persona o servicio…'}
            aria-label="Buscar en servicios por personal"
          />
        </FilterBar.Item>
      </FilterBar>
      <DataTable<ServicioRow>
        columns={columnas}
        data={(data?.filas ?? []) as ServicioRow[]}
        loading={loading}
        error={error}
        onRefresh={load}
        onRowClick={onRowClick ? (r) => onRowClick(r) : undefined}
        getRowKey={(r) => `${r.persona_clave}|${r.servicio_clave}`}
        sort={serverSort.sort}
        onSortChange={serverSort.onSortChange}
        hideSearch
        emptyMessage={busqueda ? 'Nada coincide con la búsqueda' : 'Nadie registró atenciones en este periodo'}
      />
      <CursorPagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        hasNext={pagination.hasNext}
        loading={loading}
        onPrevious={pagination.previous}
        onNext={pagination.next}
      />
    </>
  );
}
