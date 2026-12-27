/**
 * Lógica de la cotización pública: qué días y horas se pueden pedir y qué mensaje se arma para WhatsApp.
 * Aquí nada crea reservas: la clienta envía el mensaje y el equipo confirma a mano.
 */
import {
  HORAS,
  HORAS_INICIO,
  SLOT_MIN,
  getBusinessClosingTime,
  isSlotOutsideBusinessHours,
  timeToMinutes,
} from '@/lib/constants/reservationForm';
import { normalizarHoraSlot } from './hoursAvailability';

export type TipoEspacio = 'M' | 'B';

/** Bloque ya agendado. No lleva datos de la clienta (ver `app/api/disponibilidad`). */
export interface BloqueOcupado {
  fecha: string;
  desde: string;
  hasta: string;
  tipo: TipoEspacio;
}

/** Minutos que se necesitan de cada tipo de ambiente. */
export type Necesidad = Partial<Record<TipoEspacio, number>>;
/** Ambientes que tiene la sucursal. `null` si no se sabe: en ese caso no se bloquea nada. */
export type Capacidades = Record<TipoEspacio, number | null>;

export type EstadoHora = 'libre' | 'ocupada' | 'pasada';
export type EstadoDia = 'libre' | 'pocos' | 'lleno' | 'cerrado' | 'pasado';

export interface HoraCotizable {
  hora: string;
  estado: EstadoHora;
}

export interface Ahora {
  fecha: string;
  minutos: number;
}

const POCOS_CUPOS = 4;

/** Fecha y hora de Bolivia, aunque el teléfono esté en otra zona horaria. */
export function ahoraEnBolivia(instante: Date = new Date()): Ahora {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instante);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return {
    fecha: `${valor('year')}-${valor('month')}-${valor('day')}`,
    minutos: Number(valor('hour')) * 60 + Number(valor('minute')),
  };
}

export const aFecha = (iso: string) => new Date(`${iso}T00:00:00`);

interface ParametrosDia {
  local: string;
  fecha: string;
  ahora: Ahora;
  ocupados: readonly BloqueOcupado[];
  capacidades: Capacidades;
  necesidad: Necesidad;
}

/** Horas de inicio del día. Las que están fuera de atención no aparecen. */
export function horasDelDia({ local, fecha, ahora, ocupados, capacidades, necesidad }: ParametrosDia): HoraCotizable[] {
  const dia = aFecha(fecha);
  const cierre = getBusinessClosingTime(local, dia);
  if (!cierre) return [];

  const enUso: Record<TipoEspacio, number[]> = { M: HORAS.map(() => 0), B: HORAS.map(() => 0) };
  for (const bloque of ocupados) {
    if (bloque.fecha !== fecha) continue;
    const desde = timeToMinutes(normalizarHoraSlot(bloque.desde));
    // Sin hora de fin la reserva ocupa al menos el bloque en el que empieza.
    const hasta = Math.max(timeToMinutes(normalizarHoraSlot(bloque.hasta)), desde + 1);
    HORAS.forEach((hora, i) => {
      const inicio = timeToMinutes(hora);
      if (inicio < hasta && inicio + SLOT_MIN > desde) enUso[bloque.tipo][i] += 1;
    });
  }

  const cabe = (inicio: number) =>
    (Object.entries(necesidad) as [TipoEspacio, number][]).every(([tipo, minutos]) => {
      const capacidad = capacidades[tipo];
      if (capacidad === null) return true;
      const bloques = Math.max(1, Math.ceil(minutos / SLOT_MIN));
      for (let i = inicio; i < inicio + bloques && i < HORAS.length; i++) {
        if (timeToMinutes(HORAS[i]) >= timeToMinutes(cierre)) break;
        if (enUso[tipo][i] >= capacidad) return false;
      }
      return true;
    });

  return HORAS_INICIO.filter((hora) => !isSlotOutsideBusinessHours(local, dia, hora)).map((hora) => {
    const paso = fecha < ahora.fecha || (fecha === ahora.fecha && timeToMinutes(hora) <= ahora.minutos);
    if (paso) return { hora, estado: 'pasada' };
    return { hora, estado: cabe(HORAS.indexOf(hora)) ? 'libre' : 'ocupada' };
  });
}

export function estadoDelDia(params: ParametrosDia): EstadoDia {
  if (params.fecha < params.ahora.fecha) return 'pasado';
  if (aFecha(params.fecha).getDay() === 0) return 'cerrado';
  const horas = horasDelDia(params);
  const libres = horas.filter((h) => h.estado === 'libre').length;
  if (libres === 0) return horas.some((h) => h.estado === 'ocupada') ? 'lleno' : 'pasado';
  return libres <= POCOS_CUPOS ? 'pocos' : 'libre';
}

/** Celdas de un mes con la semana empezando en lunes. `null` son los huecos antes del día 1. */
export function celdasDelMes(anio: number, mes: number): (string | null)[] {
  const huecos = (new Date(anio, mes, 1).getDay() + 6) % 7;
  const dias = new Date(anio, mes + 1, 0).getDate();
  const iso = (d: number) => `${anio}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return [...Array<null>(huecos).fill(null), ...Array.from({ length: dias }, (_, i) => iso(i + 1))];
}

export const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat('es-BO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(aFecha(iso));

export interface Cotizacion {
  sucursal: string;
  servicios: readonly string[];
  fecha: string;
  hora: string;
  nombre: string;
  nota?: string;
}

/** Mensaje de WhatsApp. Lo que falta se omite, así sirve también para la vista previa. */
export function mensajeCotizacion(c: Partial<Cotizacion>): string {
  const lineas = [c.nombre?.trim() ? `Hola Atrevida Fit, soy ${c.nombre.trim()}. Quiero cotizar:` : 'Hola Atrevida Fit, quiero cotizar:'];
  if (c.servicios?.length) lineas.push('', ...c.servicios.map((s) => `• ${s}`));
  const datos = [
    c.sucursal && `📍 Sucursal ${c.sucursal}`,
    c.fecha && `📅 ${fechaLarga(c.fecha)}`,
    c.hora && `🕐 ${c.hora}`,
  ].filter((l): l is string => Boolean(l));
  if (datos.length) lineas.push('', ...datos);
  if (c.nota?.trim()) lineas.push('', c.nota.trim());
  if (c.fecha && c.hora) lineas.push('', '¿Me confirman si está disponible?');
  return lineas.join('\n');
}

/** Clave para comparar nombres de servicios escritos distinto ("Lipo láser" y "Lipolaser"). */
export const claveServicio = (nombre: string) =>
  nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Quita "(3 sesiones)" del nombre: la cantidad de sesiones se conversa por WhatsApp. */
export const sinSesiones = (nombre: string) =>
  nombre.replace(/\s*[([]?\s*\d+\s*sesi[oó]n(es)?\s*[)\]]?/gi, '').trim();
