import { apiClient } from './client';
import type { PaginationMetadata, PaginationParams } from './pagination';
import type { ApiResponse } from '@/types/reserva';

/** Reportes que se envían por correo a las 22:00: el diario todas las noches, el semanal los domingos y el mensual el último día del mes. */
export type TipoReportePeriodico = 'diario' | 'semanal' | 'mensual';

export interface PeriodoComparado {
  clave: string;
  etiqueta: string;
  desde: string;
  hasta: string;
}

export interface ValorComparado {
  clave: string;
  valor: number;
  diferencia: number;
  /** null si el valor comparado es 0 o la unidad es porcentaje. */
  variacion_pct: number | null;
}

export interface IndicadorPeriodo {
  clave: string;
  nombre: string;
  unidad: 'moneda' | 'cantidad' | 'decimal' | 'porcentaje';
  /** true si subir es bueno (ingresos); false si subir es malo (egresos, cancelaciones). */
  mayor_es_mejor: boolean;
  valor: number;
  comparaciones: ValorComparado[];
}

/**
 * El reporte completo. Es el mismo JSON que se adjunta al correo; aquí solo se tipan las partes que muestra el panel
 * (el resto viaja tal cual en el archivo descargado).
 */
export interface ReportePeriodico {
  version: number;
  tipo: TipoReportePeriodico;
  titulo: string;
  desde: string;
  hasta: string;
  comparaciones: PeriodoComparado[];
  generado_en: string;
  zona_horaria: string;
  moneda: string;
  /** Conclusiones del periodo, las alertas primero. */
  hallazgos: Hallazgo[];
  indicadores: IndicadorPeriodo[];
  [extra: string]: unknown;
}

/** Una conclusion del periodo en una frase. */
export interface Hallazgo {
  tipo: 'positivo' | 'negativo' | 'alerta' | 'info';
  texto: string;
}

export interface ArchivosReporte {
  /** Nombre base sin extensión: reporte-diario-2026-11-29. */
  nombre: string;
  pdf_base64: string;
  reporte: ReportePeriodico;
}

export interface ResultadoEnvio {
  tipo: TipoReportePeriodico;
  desde: string;
  hasta: string;
  estado: 'ENVIADO' | 'ERROR' | 'OMITIDO';
  detalle?: string;
  envio_id?: number;
}

export interface EnvioReporte {
  id: number;
  tipo: TipoReportePeriodico;
  desde: string;
  hasta: string;
  origen: 'AUTOMATICO' | 'MANUAL';
  estado: 'ENVIANDO' | 'ENVIADO' | 'ERROR';
  destinatario: string;
  intentos: number;
  error?: string;
  solicitado_por?: string;
  creado_en: string;
  enviado_en?: string;
}

export interface EstadoReportes {
  habilitado: boolean;
  correo_configurado: boolean;
  destinatarios: string[];
  hora: string;
}

/** Genera el reporte que contiene a la fecha: su PDF (base64) y su JSON. Lo mismo que se adjunta al correo. */
export async function getArchivosReporte(tipo: TipoReportePeriodico, fecha?: string): Promise<ArchivosReporte> {
  const res = await apiClient.get<ApiResponse<ArchivosReporte>>('/bd/reportes/periodicos/archivos', { params: { tipo, fecha } });
  return res.data;
}

/** Envía ahora el reporte por correo (queda en el historial como manual). */
export async function enviarReporte(tipo: TipoReportePeriodico, fecha?: string): Promise<ResultadoEnvio> {
  const res = await apiClient.post<ApiResponse<ResultadoEnvio>>('/bd/reportes/periodicos/enviar', { tipo, fecha: fecha || undefined });
  return res.data;
}

export interface GetEnviosParams extends PaginationParams {
  tipo?: TipoReportePeriodico;
}

export interface EnviosPage {
  envios: EnvioReporte[];
  paginacion?: PaginationMetadata;
}

/** Historial de envíos, del más reciente al más antiguo. */
export async function getEnviosReportes(params: GetEnviosParams = {}, signal?: AbortSignal): Promise<EnviosPage> {
  const res = await apiClient.get<ApiResponse<EnviosPage>>('/bd/reportes/periodicos/envios', {
    params: { ...params, include_total: params.include_total ? 'true' : undefined },
    signal,
  });
  return { envios: res.data?.envios ?? [], paginacion: res.data?.paginacion };
}

export async function getEstadoReportes(signal?: AbortSignal): Promise<EstadoReportes> {
  const res = await apiClient.get<ApiResponse<EstadoReportes>>('/bd/reportes/periodicos/estado', { signal });
  return res.data;
}

/** Guarda un archivo en el equipo del usuario. */
export function guardarArchivo(nombre: string, datos: Blob): void {
  const url = URL.createObjectURL(datos);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Convierte el PDF en base64 en un Blob descargable. */
export function pdfDesdeBase64(base64: string): Blob {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new Blob([bytes], { type: 'application/pdf' });
}
