'use client';

import { useEffect, useState } from 'react';
import type { BloqueOcupado } from '@/lib/utils/cotizacion';

interface Resultado {
  clave: string;
  ocupados: BloqueOcupado[];
  error: boolean;
}

const VACIO: BloqueOcupado[] = [];

/** Horas ocupadas de una sucursal entre dos fechas (sin datos de clientas). */
export function useDisponibilidad(local: string, desde: string, hasta: string) {
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [intento, setIntento] = useState(0);
  const clave = local ? `${local}|${desde}|${hasta}|${intento}` : '';

  useEffect(() => {
    if (!clave) return;
    const control = new AbortController();
    const consulta = new URLSearchParams({ local, desde, hasta });
    fetch(`/api/disponibilidad?${consulta}`, { signal: control.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { ocupados: BloqueOcupado[] };
        setResultado({ clave, ocupados: json.ocupados, error: false });
      })
      .catch(() => {
        if (!control.signal.aborted) setResultado({ clave, ocupados: VACIO, error: true });
      });
    return () => control.abort();
  }, [clave, local, desde, hasta]);

  const actual = resultado?.clave === clave ? resultado : null;
  return {
    ocupados: actual?.ocupados ?? VACIO,
    error: actual?.error ?? false,
    cargando: Boolean(clave) && !actual,
    reintentar: () => setIntento((n) => n + 1),
  };
}
