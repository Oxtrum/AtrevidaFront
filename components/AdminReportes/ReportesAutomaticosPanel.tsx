'use client';

import { useCallback, useEffect, useState } from 'react';
import { Braces, Eye, FileDown, Mail, RefreshCw } from 'lucide-react';
import {
  AdminButton, AlertBanner, ChoiceChips, CursorPagination, DataTable, FilterBar, SectionLabel, SelectorFecha, StatusBadge,
} from '@/components/AdminConfig';
import type { BadgeTone, Column } from '@/components/AdminConfig';
import { toast } from '@/components/Shared/Toast';
import { PAGE_LIMIT } from '@/lib/api/pagination';
import {
  enviarReporte, getArchivosReporte, getEnviosReportes, getEstadoReportes, guardarArchivo, pdfDesdeBase64,
  type ArchivosReporte, type EnvioReporte, type EstadoReportes, type IndicadorPeriodo, type TipoReportePeriodico,
} from '@/lib/api/reportesPeriodicos';
import { useCursorPagination } from '@/lib/hooks/useCursorPagination';
import { formatDateTime } from '@/lib/utils/formatDateTime';
import { formatDateISO, formatMoney, todayISO } from '@/lib/utils/format';
import panel from '@/components/AdminRRHH/RRHHPanel.module.css';
import styles from './ReportesAutomaticosPanel.module.css';

const TIPOS: { value: TipoReportePeriodico; label: string }[] = [
  { value: 'diario', label: 'Diario' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'mensual', label: 'Mensual' },
];

const NOMBRE_TIPO: Record<TipoReportePeriodico, string> = { diario: 'Diario', semanal: 'Semanal', mensual: 'Mensual' };

const ESTADO_ENVIO: Record<EnvioReporte['estado'], { label: string; tone: BadgeTone }> = {
  ENVIADO: { label: 'Enviado', tone: 'success' },
  ERROR: { label: 'Error', tone: 'danger' },
  ENVIANDO: { label: 'Enviando', tone: 'info' },
};

type FilaEnvio = EnvioReporte & Record<string, unknown>;

// desde y hasta son fechas sin hora (YYYY-MM-DD): se formatean sin pasar por Date, que las correria un dia.
const periodoTexto = (desde: string, hasta: string) =>
  desde === hasta ? formatDateISO(desde) : `${formatDateISO(desde)} al ${formatDateISO(hasta)}`;

function valorIndicador(ind: IndicadorPeriodo, valor: number, moneda: string): string {
  if (ind.unidad === 'moneda') return formatMoney(valor, moneda);
  if (ind.unidad === 'porcentaje') return `${valor.toLocaleString('es-BO', { maximumFractionDigits: 1 })} %`;
  if (ind.unidad === 'decimal') return valor.toLocaleString('es-BO', { maximumFractionDigits: 1 });
  return valor.toLocaleString('es-BO', { maximumFractionDigits: 0 });
}

function variacionTexto(ind: IndicadorPeriodo, i: number): { texto: string; clase?: string } {
  const c = ind.comparaciones[i];
  if (!c) return { texto: '—' };
  const bueno = c.diferencia === 0 ? undefined : (c.diferencia > 0) === ind.mayor_es_mejor;
  const clase = bueno === undefined ? undefined : bueno ? styles.mejora : styles.empeora;
  if (ind.unidad === 'porcentaje') {
    const signo = c.diferencia > 0 ? '+' : '';
    return { texto: `${signo}${c.diferencia.toLocaleString('es-BO', { maximumFractionDigits: 1 })} pts`, clase };
  }
  if (c.variacion_pct === null) return { texto: '—' };
  const signo = c.variacion_pct > 0 ? '+' : '';
  return { texto: `${signo}${c.variacion_pct.toLocaleString('es-BO', { maximumFractionDigits: 1 })} %`, clase };
}

/**
 * Reportes que se envían solos por correo (diario, semanal y mensual): ver el resumen, descargar el PDF y el JSON de
 * cualquier fecha, reenviarlo y revisar el historial de envíos.
 */
export function ReportesAutomaticosPanel() {
  const [tipo, setTipo] = useState<TipoReportePeriodico>('diario');
  const [fecha, setFecha] = useState(todayISO());
  const [archivos, setArchivos] = useState<ArchivosReporte | null>(null);
  const [generando, setGenerando] = useState<'' | 'ver' | 'pdf' | 'json'>('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoReportes | null>(null);

  const [envios, setEnvios] = useState<EnvioReporte[]>([]);
  const [cargandoEnvios, setCargandoEnvios] = useState(true);
  const [errorEnvios, setErrorEnvios] = useState<string | null>(null);
  const paginacion = useCursorPagination('envios');
  const { cursor, requestRevision, shouldIncludeTotal, setMetadata, resetAfterMutation } = paginacion;

  useEffect(() => {
    const controller = new AbortController();
    getEstadoReportes(controller.signal).then(setEstado).catch(() => { if (!controller.signal.aborted) setEstado(null); });
    return () => controller.abort();
  }, []);

  const cargarEnvios = useCallback(async () => {
    void requestRevision;
    setCargandoEnvios(true);
    try {
      const res = await getEnviosReportes({ limit: PAGE_LIMIT, cursor, include_total: shouldIncludeTotal() });
      setEnvios(res.envios);
      setMetadata(res.paginacion);
      setErrorEnvios(null);
    } catch (err) {
      setErrorEnvios(err instanceof Error ? err.message : 'No se pudo cargar el historial');
    } finally {
      setCargandoEnvios(false);
    }
  }, [cursor, requestRevision, shouldIncludeTotal, setMetadata]);

  useEffect(() => {
    void cargarEnvios();
  }, [cargarEnvios]);

  // El resumen mostrado corresponde a un tipo y una fecha: si cambian, se descarta.
  useEffect(() => {
    setArchivos(null);
    setError(null);
  }, [tipo, fecha]);

  /** Genera (o reutiliza) los archivos del tipo y fecha elegidos. */
  const obtener = async (accion: 'ver' | 'pdf' | 'json'): Promise<ArchivosReporte | null> => {
    if (archivos) return archivos;
    setGenerando(accion);
    setError(null);
    try {
      const a = await getArchivosReporte(tipo, fecha);
      setArchivos(a);
      return a;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar el reporte');
      return null;
    } finally {
      setGenerando('');
    }
  };

  const descargarPDF = async () => {
    const a = await obtener('pdf');
    if (a) guardarArchivo(`${a.nombre}.pdf`, pdfDesdeBase64(a.pdf_base64));
  };

  const descargarJSON = async () => {
    const a = await obtener('json');
    if (a) guardarArchivo(`${a.nombre}.json`, new Blob([JSON.stringify(a.reporte, null, 2)], { type: 'application/json' }));
  };

  const enviar = async () => {
    setEnviando(true);
    try {
      const res = await enviarReporte(tipo, fecha);
      if (res.estado === 'ENVIADO') toast.success('Reporte enviado por correo');
      else toast.error(res.detalle ? `No se pudo enviar: ${res.detalle}` : 'No se pudo enviar el reporte');
      resetAfterMutation();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo enviar el reporte');
    } finally {
      setEnviando(false);
    }
  };

  const columnas: Column<FilaEnvio>[] = [
    {
      key: 'creado_en',
      label: 'Fecha',
      render: (_v, row) => <span className={styles.num}>{formatDateTime(row.enviado_en ?? row.creado_en)}</span>,
    },
    {
      key: 'tipo',
      label: 'Reporte',
      render: (_v, row) => (
        <span className={styles.celda}>
          <span>{NOMBRE_TIPO[row.tipo] ?? row.tipo}</span>
          <span className={styles.detalle}>{periodoTexto(row.desde, row.hasta)}</span>
        </span>
      ),
    },
    {
      key: 'origen',
      label: 'Origen',
      render: (_v, row) => (
        <span className={styles.celda}>
          <span>{row.origen === 'AUTOMATICO' ? 'Automático (22:00)' : 'Manual'}</span>
          {row.solicitado_por && <span className={styles.detalle}>{row.solicitado_por}</span>}
        </span>
      ),
    },
    {
      key: 'estado',
      label: 'Estado',
      render: (_v, row) => {
        const e = ESTADO_ENVIO[row.estado] ?? { label: row.estado, tone: 'neutral' as BadgeTone };
        return (
          <span className={styles.celda}>
            <StatusBadge tone={e.tone} title={row.error}>{e.label}</StatusBadge>
            {row.error && <span className={styles.error} title={row.error}>{row.error}</span>}
          </span>
        );
      },
    },
    { key: 'destinatario', label: 'Enviado a', render: (_v, row) => row.destinatario || '—' },
    { key: 'intentos', label: 'Intentos', render: (_v, row) => <span className={styles.num}>{row.intentos}</span> },
  ];

  const moneda = archivos?.reporte.moneda || 'Bs';

  return (
    <div className={panel.stack}>
      {estado && !estado.correo_configurado && (
        <AlertBanner tone="warning" title="Falta configurar el correo">
          El servidor no tiene la cuenta de Gmail (SMTP_USER y SMTP_APP_PASSWORD). Puedes descargar los reportes, pero no se envían.
        </AlertBanner>
      )}
      {estado && estado.correo_configurado && !estado.habilitado && (
        <AlertBanner tone="info" title="El envío automático está apagado">
          Los reportes no salen solos a las {estado.hora}. Se activa con REPORTES_HABILITADO=true en el servidor. Desde aquí puedes enviarlos igual.
        </AlertBanner>
      )}
      {estado && estado.correo_configurado && estado.habilitado && (
        <p className={styles.estado}>
          Se envían solos a <strong>{estado.destinatarios.join(', ') || 'nadie (falta REPORTES_DESTINO)'}</strong> a las {estado.hora}: el diario todas las
          noches, el semanal los domingos y el mensual el último día del mes. Cada correo trae el PDF y el JSON.
        </p>
      )}

      <FilterBar>
        <FilterBar.Item label="Reporte">
          <ChoiceChips options={TIPOS} value={tipo} onChange={setTipo} ariaLabel="Tipo de reporte" variant="toggle" />
        </FilterBar.Item>
        <FilterBar.Item label={tipo === 'diario' ? 'Día' : tipo === 'semanal' ? 'Cualquier día de la semana' : 'Cualquier día del mes'} grow>
          <SelectorFecha value={fecha} onChange={(iso) => setFecha(iso)} unidad="dia" max={todayISO()} conHoy />
        </FilterBar.Item>
        <FilterBar.Item label="Acciones">
          <div className={styles.acciones}>
            <AdminButton size="sm" variant="secondary" onClick={() => void obtener('ver')} disabled={!!generando}
              icon={generando === 'ver' ? <RefreshCw size={15} strokeWidth={2} /> : <Eye size={15} strokeWidth={2} />}>
              {generando === 'ver' ? 'Generando…' : 'Ver resumen'}
            </AdminButton>
            <AdminButton size="sm" variant="secondary" onClick={() => void descargarPDF()} disabled={!!generando}
              icon={generando === 'pdf' ? <RefreshCw size={15} strokeWidth={2} /> : <FileDown size={15} strokeWidth={2} />}>
              PDF
            </AdminButton>
            <AdminButton size="sm" variant="secondary" onClick={() => void descargarJSON()} disabled={!!generando}
              icon={generando === 'json' ? <RefreshCw size={15} strokeWidth={2} /> : <Braces size={15} strokeWidth={2} />}>
              JSON
            </AdminButton>
            <AdminButton size="sm" onClick={() => void enviar()} disabled={enviando || estado?.correo_configurado === false}
              icon={<Mail size={15} strokeWidth={2} />}>
              {enviando ? 'Enviando…' : 'Enviar por correo'}
            </AdminButton>
          </div>
        </FilterBar.Item>
      </FilterBar>

      {error && <AlertBanner tone="danger">{error}</AlertBanner>}

      {archivos && (
        <section className={styles.resumen} aria-labelledby="resumen-reporte">
          <h3 id="resumen-reporte" className={styles.titulo}>{archivos.reporte.titulo}</h3>
          <p className={styles.comparado}>
            Comparado con: {archivos.reporte.comparaciones.map((c) => c.etiqueta).join(' y ')}.
          </p>
          {archivos.reporte.hallazgos?.length > 0 && (
            <ul className={styles.hallazgos}>
              {archivos.reporte.hallazgos.map((h, i) => (
                <li key={i} className={styles[`hallazgo_${h.tipo}`]}>{h.texto}</li>
              ))}
            </ul>
          )}
          <div className={styles.tablaWrap}>
            <table className={styles.tabla}>
              <thead>
                <tr>
                  <th>Indicador</th>
                  <th>Actual</th>
                  {archivos.reporte.comparaciones.map((c) => (
                    <th key={c.clave} colSpan={2}>{c.etiqueta}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {archivos.reporte.indicadores.map((ind) => (
                  <tr key={ind.clave}>
                    <td>{ind.nombre}</td>
                    <td className={styles.numFuerte}>{valorIndicador(ind, ind.valor, moneda)}</td>
                    {ind.comparaciones.map((c, i) => {
                      const v = variacionTexto(ind, i);
                      return [
                        <td key={`${c.clave}-v`} className={styles.num}>{valorIndicador(ind, c.valor, moneda)}</td>,
                        <td key={`${c.clave}-p`} className={`${styles.num} ${v.clase ?? ''}`}>{v.texto}</td>,
                      ];
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.nota}>El PDF trae además el estado de resultados, la mezcla de ingresos, los egresos por categoría, la proyección o el punto de equilibrio, la tendencia, el rendimiento de cada persona, los servicios y cada local.</p>
        </section>
      )}

      <SectionLabel withLine>Historial de envíos</SectionLabel>
      <DataTable<FilaEnvio>
        columns={columnas}
        data={envios as FilaEnvio[]}
        loading={cargandoEnvios}
        error={errorEnvios}
        onRefresh={() => void cargarEnvios()}
        getRowKey={(r) => r.id}
        emptyMessage="Todavía no se envió ningún reporte"
        pageSize={0}
        sortable={false}
        hideSearch
      />
      {(paginacion.page > 1 || paginacion.hasNext) && (
        <CursorPagination
          page={paginacion.page}
          totalPages={paginacion.totalPages}
          hasNext={paginacion.hasNext}
          loading={cargandoEnvios}
          onPrevious={paginacion.previous}
          onNext={paginacion.next}
        />
      )}
    </div>
  );
}
