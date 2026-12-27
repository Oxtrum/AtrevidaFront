import { NextRequest, NextResponse } from 'next/server';
import type { BloqueOcupado } from '@/lib/utils/cotizacion';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8080';
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DIAS = 62;

interface FilaOcupada {
  fecha: string;
  hora_desde: string;
  hora_hasta: string;
  tipo: string;
}

/**
 * Horas ocupadas de una sucursal para el calendario público.
 * Usa el endpoint público del backend, que solo devuelve fecha, horas y tipo de ambiente de lo agendado. Los listados
 * de reservas (`/bd/reservas`) piden token porque llevan nombre y teléfono: no usarlos aquí.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const local = searchParams.get('local')?.trim() ?? '';
  const desde = searchParams.get('desde') ?? '';
  const hasta = searchParams.get('hasta') ?? '';
  const dias = (Date.parse(hasta) - Date.parse(desde)) / 86_400_000;

  if (!local || !FECHA.test(desde) || !FECHA.test(hasta) || !(dias >= 0 && dias <= MAX_DIAS)) {
    return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 });
  }

  const consulta = new URLSearchParams({ local, fecha_desde: desde, fecha_hasta: hasta });
  try {
    const res = await fetch(`${BACKEND_URL}/bd/disponibilidad?${consulta}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { data?: { ocupados?: FilaOcupada[] } };
    const ocupados: BloqueOcupado[] = (json.data?.ocupados ?? []).map((r) => ({
      fecha: r.fecha,
      desde: r.hora_desde,
      hasta: r.hora_hasta,
      tipo: r.tipo === 'B' ? 'B' : 'M',
    }));
    return NextResponse.json({ ocupados }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'No se pudo consultar la agenda' }, { status: 502 });
  }
}
