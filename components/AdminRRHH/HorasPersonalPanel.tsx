'use client';

import { DataTable } from '@/components/AdminConfig';
import type { Column } from '@/components/AdminConfig';
import { ChartPanel, RankedBars } from '@/components/AdminCharts';
import type { PersonalAtenciones } from '@/types/rrhh';
import { FILAS_POR_PAGINA, HorasServicio, formatDuracion } from './ReportePersonalComun';
import type { PersonaSeleccionada } from './ServiciosPersonalTable';
import panel from './RRHHPanel.module.css';

type PersonalRow = PersonalAtenciones & Record<string, unknown>;

const veces = (n: number) => `${n} ${n === 1 ? 'vez' : 'veces'}`;

interface HorasPersonalPanelProps {
  /** Ranking completo del bloque (general o del local elegido). */
  ranking: PersonalAtenciones[];
  loading: boolean;
  /** '' = todos los locales. */
  localId: string;
  localNombre: string;
  empty: string | null;
  onRefresh: () => void;
  onPersona: (persona: PersonaSeleccionada) => void;
}

/**
 * Por personal: cuántas horas trabajó cada persona en atenciones (con el tiempo que el catálogo le da a cada servicio)
 * y qué servicio hace más y cuál menos.
 */
export function HorasPersonalPanel({ ranking, loading, localId, localNombre, empty, onRefresh, onPersona }: HorasPersonalPanelProps) {
  const columnas: Column<PersonalRow>[] = [
    {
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
    },
    {
      key: 'minutos_servicio',
      label: 'Horas en atenciones',
      searchable: false,
      firstSort: 'desc',
      render: (v, r) => <HorasServicio minutos={v as number} sinDuracion={r.sin_duracion_servicio} />,
    },
    { key: 'atenciones', label: 'Atenciones', searchable: false, firstSort: 'desc', render: (v) => <span className={panel.num}>{v as number}</span> },
    {
      key: 'dias_trabajados',
      label: 'Horas por día',
      searchable: false,
      sortable: false,
      render: (v, r) => (
        <span className={panel.num}>
          {formatDuracion((v as number) > 0 ? r.minutos_servicio / (v as number) : 0)}
          <span className={panel.sub}>{v as number} {(v as number) === 1 ? 'día' : 'días'}</span>
        </span>
      ),
    },
    {
      key: 'servicio_top',
      label: 'Servicio que más hace',
      render: (v, r) =>
        v ? (
          <span>
            <strong>{v as string}</strong>
            <span className={panel.sub}>{veces(r.servicio_top_cantidad)}</span>
          </span>
        ) : (
          <span className={panel.muted}>—</span>
        ),
    },
    {
      key: 'servicio_menos',
      label: 'Servicio que menos hace',
      render: (v, r) =>
        v ? (
          <span>
            {v as string}
            <span className={panel.sub}>{veces(r.servicio_menos_cantidad)}</span>
          </span>
        ) : (
          <span className={panel.muted}>{r.servicios_distintos === 1 ? 'Solo hace uno' : '—'}</span>
        ),
    },
    {
      key: 'servicios_distintos',
      label: 'Servicios distintos',
      searchable: false,
      firstSort: 'desc',
      render: (v) => <span className={panel.num}>{v as number}</span>,
    },
  ];

  return (
    <div className={panel.stack}>
      <ChartPanel
        title="Horas en atenciones por persona"
        note={`Veces que hizo cada servicio × el tiempo de ese servicio en el catálogo${localId ? `, en ${localNombre || 'este local'}` : ', en todos los locales'}.`}
        loading={loading}
        empty={empty}
      >
        <RankedBars
          items={ranking.map((p) => ({
            key: p.persona_clave,
            label: p.nombre,
            value: p.minutos_servicio,
            hint: [`${p.atenciones} ${p.atenciones === 1 ? 'atención' : 'atenciones'}`, p.servicio_top ? `más: ${p.servicio_top}` : null]
              .filter(Boolean)
              .join(' · '),
          }))}
          format={formatDuracion}
          tone="egreso"
          showShare
        />
      </ChartPanel>

      <DataTable<PersonalRow>
        columns={columnas}
        data={ranking as PersonalRow[]}
        loading={loading}
        onRefresh={onRefresh}
        onRowClick={(r) => onPersona({ clave: r.persona_clave, nombre: r.nombre, cargo: r.cargo, empleado_id: r.empleado_id })}
        getRowKey={(r) => r.persona_clave}
        pageSize={FILAS_POR_PAGINA}
        defaultSort={{ key: 'minutos_servicio', dir: 'desc' }}
        searchPlaceholder="Buscar persona o servicio…"
        emptyMessage="Nadie registró atenciones en este periodo"
      />
      <p className={panel.note}>
        Las horas salen del tiempo que cada servicio tiene en Configuración → Servicios (si un servicio tiene tiempos distintos
        por local, se usa el del local donde se atendió). No es la hora de inicio y fin registrada. Una atención cuyo servicio
        no tiene tiempo en el catálogo no suma horas y se avisa debajo. Toca una persona para ver todos sus servicios.
      </p>
    </div>
  );
}
