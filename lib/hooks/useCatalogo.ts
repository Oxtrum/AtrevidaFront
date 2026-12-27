'use client';

import { useEffect, useMemo, useState } from 'react';
import { SERVICIOS_ADMIN_DISPONIBLES, getServiciosAdminPorSucursal } from '@/types/reserva';
import { tiempoAMinutos } from '@/lib/constants/reservationForm';
import { claveServicio, sinSesiones, type TipoEspacio } from '@/lib/utils/cotizacion';

export interface ServicioCatalogo {
  clave: string;
  nombre: string;
  categoria: string;
  minutos: number;
  tipo: TipoEspacio;
}

interface FilaServicio {
  nombre: string;
  categoria: string;
  tiempo?: string;
  tipo_espacio_requerido?: string;
  tipoEspacio?: string;
  activo?: boolean;
  requiere_evaluacion?: boolean;
}

const MINUTOS_POR_DEFECTO = 60;

function unir(filas: { nombre: string; categoria: string; tiempo?: string; bici: boolean }[]): ServicioCatalogo[] {
  const vistos = new Map<string, ServicioCatalogo>();
  for (const fila of filas) {
    const nombre = sinSesiones(fila.nombre);
    const clave = claveServicio(nombre);
    if (!clave || vistos.has(clave)) continue;
    vistos.set(clave, {
      clave,
      nombre,
      categoria: fila.categoria,
      minutos: tiempoAMinutos(fila.tiempo) || MINUTOS_POR_DEFECTO,
      tipo: fila.bici ? 'B' : 'M',
    });
  }
  return [...vistos.values()];
}

const respaldo = (local: string) =>
  unir((local ? getServiciosAdminPorSucursal(local) : SERVICIOS_ADMIN_DISPONIBLES).map((s) => ({
    nombre: s.label,
    categoria: s.categoria,
    tiempo: s.duracion,
    bici: s.categoria === 'Bicicleta',
  })));

async function pedir(local: string, soloNuevos: boolean, signal: AbortSignal): Promise<FilaServicio[]> {
  const consulta = new URLSearchParams();
  if (local) consulta.set('local', local);
  if (soloNuevos) consulta.set('paciente_nuevo', 'true');
  const res = await fetch(`/api/bd/servicios?${consulta}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { data?: { servicios?: FilaServicio[] } };
  return (json.data?.servicios ?? []).filter((s) => s.activo !== false);
}

/**
 * Catálogo público, sin precios. Muestra lo mismo que el formulario anterior: lo marcado como visible para pacientes
 * nuevos más lo que requiere evaluación. Si el backend no responde usa el catálogo estático.
 */
export function useCatalogo(local = '') {
  const [remoto, setRemoto] = useState<{ local: string; servicios: ServicioCatalogo[] } | null>(null);

  useEffect(() => {
    const control = new AbortController();
    Promise.all([pedir(local, true, control.signal), pedir(local, false, control.signal)])
      .then(([nuevos, todos]) => {
        const filas = [...nuevos, ...todos.filter((s) => s.requiere_evaluacion)].map((s) => ({
          nombre: s.nombre,
          categoria: s.categoria,
          tiempo: s.tiempo,
          bici: (s.tipo_espacio_requerido ?? s.tipoEspacio ?? '').toLowerCase().startsWith('b'),
        }));
        const servicios = unir(filas);
        setRemoto({ local, servicios: servicios.length ? servicios : respaldo(local) });
      })
      .catch(() => {
        if (!control.signal.aborted) setRemoto({ local, servicios: respaldo(local) });
      });
    return () => control.abort();
  }, [local]);

  const servicios = useMemo(
    () => (remoto?.local === local ? remoto.servicios : respaldo(local)),
    [remoto, local],
  );
  const categorias = useMemo(() => {
    const grupos = new Map<string, ServicioCatalogo[]>();
    for (const s of servicios) grupos.set(s.categoria, [...(grupos.get(s.categoria) ?? []), s]);
    return [...grupos].map(([nombre, items]) => ({ nombre, items }));
  }, [servicios]);

  return { servicios, categorias, listo: remoto?.local === local };
}
