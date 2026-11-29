// Tipos de Recursos Humanos: empleados, adelantos y planillas de sueldo.
import type { MetodoPago } from './inventario';

export type EstadoPlanilla = 'PENDIENTE' | 'PAGADO' | 'ANULADO';
export type TipoPlanilla = 'SUELDO';

export interface Empleado {
  id: number;
  nombre: string;
  apellido: string;
  ci?: string | null;
  cargo?: string | null;
  telefono?: string | null;
  local_id?: number | null;
  local_nombre?: string | null;
  usuario_id?: number | null;
  sueldo_base: number;
  /** null = usa el día por defecto de Parámetros. */
  dia_pago?: number | null;
  dia_pago_efectivo: number;
  aplica_aportes: boolean;
  metodo_pago?: MetodoPago | null;
  fecha_ingreso: string;
  fecha_baja?: string | null;
  activo: boolean;
  notas?: string | null;
  /** URL de lectura temporal (caduca ~1 h); ausente si no tiene foto. */
  foto_url?: string | null;
  adelantos_pendientes: number;
}

export interface EmpleadoInput {
  nombre: string;
  apellido: string;
  ci: string | null;
  cargo: string | null;
  telefono: string | null;
  local_id: number | null;
  sueldo_base: number;
  dia_pago: number | null;
  aplica_aportes: boolean;
  metodo_pago: MetodoPago | null;
  fecha_ingreso: string;
  fecha_baja: string | null;
  activo: boolean;
  notas: string | null;
}

export interface Adelanto {
  id: number;
  empleado_id: number;
  empleado_nombre: string;
  fecha: string;
  monto: number;
  motivo?: string | null;
  planilla_id?: number | null;
  anulado: boolean;
}

export interface AdelantoInput {
  empleado_id: number;
  fecha: string;
  monto: number;
  motivo: string | null;
}

export interface TipoBono {
  id: number;
  nombre: string;
  descripcion?: string | null;
  activo: boolean;
}

export interface TipoBonoInput {
  nombre: string;
  descripcion: string | null;
  activo?: boolean;
}

/** Una línea de bono de la planilla: de qué tipo es, cuánto y por qué. */
export interface PlanillaBono {
  id: number;
  tipo_bono_id: number;
  tipo_nombre: string;
  monto: number;
  nota?: string | null;
}

export interface BonoInput {
  tipo_bono_id: number;
  monto: number;
  nota: string | null;
}

export interface Planilla {
  id: number;
  empleado_id: number;
  empleado_nombre: string;
  cargo?: string | null;
  local_id?: number | null;
  local_nombre?: string | null;
  tipo: TipoPlanilla;
  /** Primer día del mes (YYYY-MM-DD). */
  periodo: string;
  fecha_pago: string;
  sueldo_base: number;
  /** Suma de las líneas de bonos_detalle. */
  bonos: number;
  bonos_detalle: PlanillaBono[];
  dias_falta: number;
  descuento_faltas: number;
  total_ganado: number;
  aporte_laboral: number;
  adelantos: number;
  otros_descuentos: number;
  neto_pagar: number;
  aporte_patronal: number;
  /** Lo que sale de la caja de la empresa: total ganado + aporte patronal. */
  costo_empresa: number;
  estado: EstadoPlanilla;
  motivo_anulacion?: string | null;
  notas?: string | null;
  movimiento_codigo?: string | null;
}

export interface PlanillaResumen {
  periodo: string;
  empleados: number;
  total_ganado: number;
  aporte_laboral: number;
  adelantos: number;
  descuentos: number;
  neto_pagar: number;
  aporte_patronal: number;
  costo_empresa: number;
  pagado: number;
  pendiente: number;
}

export interface PlanillasResponse {
  planillas: Planilla[];
  resumen: PlanillaResumen;
}

export interface PlanillaEdicion {
  /** Reemplaza todas las líneas de bono. */
  bonos_detalle?: BonoInput[];
  dias_falta?: number;
  otros_descuentos?: number;
  notas?: string | null;
}

export interface GetPlanillasParams {
  /** Mes YYYY-MM. */
  periodo?: string;
  empleado_id?: number;
  local_id?: number;
  estado?: EstadoPlanilla;
  tipo?: TipoPlanilla;
}

// ── Reportes de personal (atenciones) ──

export type PeriodoReporte = 'semanal' | 'quincenal' | 'mensual';

export interface PersonalAtenciones {
  posicion: number;
  /** "e<id>" o "n<nombre>"; se pasa como `persona` a los reportes de servicios y atenciones. */
  persona_clave: string;
  /** null = se escribió un nombre que no está en Empleados. */
  empleado_id: number | null;
  nombre: string;
  cargo?: string | null;
  /** Locales donde atendió en el periodo, separados por coma. */
  locales: string;
  atenciones: number;
  participacion_pct: number;
  atenciones_anterior: number;
  /** null = no atendió en el periodo anterior. */
  variacion_pct: number | null;
  dias_trabajados: number;
  promedio_por_dia: number;
  clientes_distintos: number;
  /** Solo suma las atenciones con hora de inicio y fin. */
  minutos_atendidos: number;
  duracion_promedio_min: number;
  servicio_top: string;
  servicio_top_cantidad: number;
  /** Vacío = realizó un solo servicio (el más y el menos serían el mismo). */
  servicio_menos: string;
  servicio_menos_cantidad: number;
  servicios_distintos: number;
  /** Minutos de trabajo según el tiempo de cada servicio en el catálogo. */
  minutos_servicio: number;
  /** Atenciones cuyo servicio no tiene tiempo en el catálogo: no suman a minutos_servicio. */
  sin_duracion_servicio: number;
  ultima_atencion: string;
}

export interface ResumenAtencionesRRHH {
  atenciones: number;
  atenciones_anterior: number;
  variacion_pct: number | null;
  personal: number;
  dias_con_atencion: number;
  promedio_diario: number;
  promedio_por_persona: number;
  clientes_distintos: number;
  minutos_atendidos: number;
  duracion_promedio_min: number;
  sin_horario: number;
  /** Minutos de trabajo según el tiempo de cada servicio en el catálogo. */
  minutos_servicio: number;
  sin_duracion_servicio: number;
}

export interface RegistradorAtenciones {
  usuario: string;
  registros: number;
  participacion_pct: number;
}

/** Métricas de un ámbito: todos los locales (general) o uno solo. */
export interface ReporteAtencionesBloque {
  local_id: number | null;
  local_nombre: string;
  resumen: ResumenAtencionesRRHH;
  ranking: PersonalAtenciones[];
  /** Solo trae los días con atenciones. */
  serie: { fecha: string; atenciones: number }[];
  registradores: RegistradorAtenciones[];
}

export interface ReporteAtencionesRRHH {
  periodo: PeriodoReporte;
  desde: string;
  hasta: string;
  desde_anterior: string;
  hasta_anterior: string;
  general: ReporteAtencionesBloque;
  locales: ReporteAtencionesBloque[];
}

/** Un servicio que realizó una persona en el periodo y cuántas veces (una fila por persona y servicio). */
export interface ServicioPersonal {
  persona_clave: string;
  empleado_id: number | null;
  nombre: string;
  cargo?: string | null;
  locales: string;
  /** "s:<servicio>" sin mayúsculas ni tildes, o "x" si la reserva no tenía servicio. */
  servicio_clave: string;
  /** Vacío = la reserva no tenía servicio. */
  servicio: string;
  cantidad: number;
  /** Atenciones de la persona en el periodo, de todos sus servicios. */
  total_persona: number;
  /** % de las atenciones de la persona que fueron este servicio. */
  participacion_pct: number;
  cantidad_anterior: number;
  /** null = no lo realizó en el periodo anterior. */
  variacion_pct: number | null;
  clientes_distintos: number;
  minutos_atendidos: number;
  duracion_promedio_min: number;
  /** Veces × tiempo del servicio en el catálogo. */
  minutos_servicio: number;
  /** Tiempo del servicio en el catálogo; null si no tiene. */
  duracion_servicio_min: number | null;
  sin_duracion_servicio: number;
  ultima_atencion: string;
}

/** Un servicio atendido en el periodo, con quién lo atendió más y quién menos. */
export interface ServicioRanking {
  servicio_clave: string;
  /** Vacío = la reserva no tenía servicio. */
  servicio: string;
  /** Tiempo del servicio en el catálogo; null si no tiene. */
  duracion_servicio_min: number | null;
  atenciones: number;
  /** % de todas las atenciones del periodo. */
  participacion_pct: number;
  atenciones_anterior: number;
  variacion_pct: number | null;
  /** Minutos de trabajo según el tiempo del servicio en el catálogo. */
  minutos_servicio: number;
  sin_duracion_servicio: number;
  personas: number;
  clientes_distintos: number;
  top_persona_clave: string;
  top_empleado_id: number | null;
  top_nombre: string;
  top_cargo?: string | null;
  top_cantidad: number;
  /** % de las atenciones del servicio que hizo quien más lo atendió. */
  top_participacion_pct: number;
  /** null = lo atendió una sola persona. */
  menos_persona_clave: string | null;
  menos_empleado_id: number | null;
  menos_nombre: string | null;
  menos_cargo?: string | null;
  menos_cantidad: number | null;
  ultima_atencion: string;
}

/** Una atención de la persona con su reserva, cliente y servicio. */
export interface AtencionPersona {
  atencion_id: number;
  reserva_id: number;
  fecha: string;
  hora_inicio: string | null;
  hora_fin: string | null;
  minutos: number | null;
  /** Tiempo del servicio en el catálogo; null si no tiene. */
  minutos_servicio: number | null;
  cliente_id: number | null;
  cliente_nombre: string;
  servicio: string;
  servicio_clave: string;
  local_id: number | null;
  local_nombre: string;
  registrado_por: string;
}
