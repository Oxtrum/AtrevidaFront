'use client';

import { useMemo, useState } from 'react';
import { CursorPagination, DataTable, FilterBar } from '@/components/AdminConfig';
import type { Column } from '@/components/AdminConfig';
import { getRankingServicios } from '@/lib/api/rrhh';
import { useCursorList } from '@/lib/hooks/useCursorList';
import { useDebouncedValue } from '@/lib/hooks/useDebouncedValue';
import { useServerSort } from '@/lib/hooks/useServerSort';
import type { SortState } from '@/lib/utils/sortRows';
import type { PeriodoReporte, ServicioRanking } from '@/types/rrhh';
import { FILAS_POR_PAGINA, HorasServicio, Variacion } from './ReportePersonalComun';
import { nombreServicio } from './ServiciosPersonalTable';
import panel from './RRHHPanel.module.css';

type ServicioRow = ServicioRanking & Record<string, unknown>;

/** Orden que aplica el servidor sin ordenar_por: el servicio más atendido primero. */
const ORDEN_POR_ATENCIONES: SortState = { key: 'atenciones', dir: 'desc' };

const veces = (n: number) => `${n} ${n === 1 ? 'vez' : 'veces'}`;

interface RankingServiciosTableProps {
  periodo: PeriodoReporte;
  /** Primer día del periodo (YYYY-MM-DD). */
  fecha: string;
  /** '' = todos los locales. */
  localId: string;
  onRowClick: (fila: ServicioRanking) => void;
}

/**
 * Por servicio: una fila por servicio con sus horas según el catálogo y quién lo atiende más y menos. El servidor
 * busca, ordena y pagina (FILAS_POR_PAGINA por página); ningún servicio se junta en "otros".
 */
export function RankingServiciosTable({ periodo, fecha, localId, onRowClick }: RankingServiciosTableProps) {
  const [search, setSearch] = useState('');
  const busqueda = useDebouncedValue(search.trim(), 300);
  const serverSort = useServerSort(ORDEN_POR_ATENCIONES);

  const filtros = { periodo, fecha, local_id: localId ? Number(localId) : undefined, busqueda: busqueda || undefined, ...serverSort.params };
  const { data, loading, error, load, pagination } = useCursorList(filtros, getRankingServicios, 'No se pudo cargar los servicios', FILAS_POR_PAGINA);

  const columnas: Column<ServicioRow>[] = useMemo(
    () => [
      { key: 'servicio', label: 'Servicio', render: (v) => <strong>{nombreServicio(v as string)}</strong> },
      {
        key: 'atenciones',
        label: 'Veces',
        firstSort: 'desc',
        render: (v, r) => (
          <span className={panel.num}>
            <strong>{v as number}</strong>
            <span className={panel.sub}>{r.participacion_pct}% del total</span>
          </span>
        ),
      },
      {
        key: 'minutos_servicio',
        label: 'Horas',
        firstSort: 'desc',
        render: (v, r) => <HorasServicio minutos={v as number} duracion={r.duracion_servicio_min} sinDuracion={r.sin_duracion_servicio} />,
      },
      {
        key: 'top_nombre',
        label: 'Quién más lo atiende',
        render: (v, r) => (
          <span>
            <strong>{v as string}</strong>
            <span className={panel.sub}>
              {veces(r.top_cantidad)} · {r.top_participacion_pct}%
            </span>
          </span>
        ),
      },
      {
        key: 'menos_nombre',
        label: 'Quién menos lo atiende',
        sortable: false,
        render: (v, r) =>
          v ? (
            <span>
              {v as string}
              <span className={panel.sub}>{veces(r.menos_cantidad ?? 0)}</span>
            </span>
          ) : (
            <span className={panel.muted}>Solo una persona</span>
          ),
      },
      { key: 'personas', label: 'Personas', firstSort: 'desc', render: (v) => <span className={panel.num}>{v as number}</span> },
      { key: 'clientes_distintos', label: 'Clientes', firstSort: 'desc', render: (v) => <span className={panel.num}>{v as number}</span> },
      {
        key: 'variacion_pct',
        label: 'vs. anterior',
        firstSort: 'desc',
        render: (v, r) => (
          <span title={`Antes: ${veces(r.atenciones_anterior)}`}>
            <Variacion pct={v as number | null} actual={r.atenciones} />
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <FilterBar>
        <FilterBar.Item label="Buscar" grow>
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Servicio…"
            aria-label="Buscar servicio"
          />
        </FilterBar.Item>
      </FilterBar>
      <DataTable<ServicioRow>
        columns={columnas}
        data={(data?.filas ?? []) as ServicioRow[]}
        loading={loading}
        error={error}
        onRefresh={load}
        onRowClick={(r) => onRowClick(r)}
        getRowKey={(r) => r.servicio_clave}
        sort={serverSort.sort}
        onSortChange={serverSort.onSortChange}
        hideSearch
        emptyMessage={busqueda ? 'Ningún servicio coincide con la búsqueda' : 'No hay atenciones en este periodo'}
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
