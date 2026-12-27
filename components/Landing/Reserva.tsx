'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, MapPin, Search } from 'lucide-react';
import { WhatsappIcon } from '@/components/icons/WhatsappIcon';
import { alElegirParaCotizar } from '@/lib/landing/eventos';
import { SUCURSALES_PUBLICAS } from '@/lib/landing/sitio';
import { useCatalogo } from '@/lib/hooks/useCatalogo';
import { useDisponibilidad } from '@/lib/hooks/useDisponibilidad';
import { useLocales } from '@/lib/hooks/useLocales';
import { capacidadDeLocal } from '@/lib/utils/hoursAvailability';
import { buildBusinessWhatsappUrl } from '@/lib/utils/whatsapp';
import {
  aFecha,
  ahoraEnBolivia,
  celdasDelMes,
  claveServicio,
  estadoDelDia,
  fechaLarga,
  horasDelDia,
  mensajeCotizacion,
  type Ahora,
  type EstadoDia,
  type Necesidad,
} from '@/lib/utils/cotizacion';
import EstrellaCanvas from './EstrellaCanvas';
import base from './base.module.css';
import styles from './Reserva.module.css';

const EVALUACION = 'Una evaluación, no sé qué tratamiento elegir';
const MINUTOS_EVALUACION = 60;
const MESES_ADELANTE = 12;
const ALTO_CABECERA = 88;
/** Igual que la transición de `.panel`. */
const DURACION_PANEL = 620;
const DIAS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const FALTA = ['Elige la sucursal', 'Elige un servicio', 'Elige el día', 'Elige la hora', 'Escribe tu nombre'];
const DIA_TEXTO: Record<EstadoDia, string> = {
  libre: 'disponible',
  pocos: 'quedan pocas horas',
  lleno: 'sin horas libres',
  cerrado: 'cerrado',
  pasado: 'ya pasó',
};

interface PasoProps {
  numero: number;
  titulo: string;
  resumen: string;
  listo: boolean;
  abierto: boolean;
  alAbrir: () => void;
  children: React.ReactNode;
}

function Paso({ numero, titulo, resumen, listo, abierto, alAbrir, children }: PasoProps) {
  return (
    <li className={styles.paso} data-abierto={abierto ? '' : undefined} data-listo={listo ? '' : undefined}>
      <h3>
        <button type="button" id={`paso-${numero}`} aria-expanded={abierto} aria-controls={`panel-${numero}`} onClick={alAbrir}>
          <span className={styles.marca} aria-hidden="true">{listo && <Check size={16} strokeWidth={3} />}</span>
          <span className={styles.pregunta}>{titulo}</span>
          {!abierto && resumen && <span className={styles.resumen}>{resumen}</span>}
        </button>
      </h3>
      <div id={`panel-${numero}`} className={styles.panel} role="region" aria-labelledby={`paso-${numero}`} inert={!abierto}>
        <div className={styles.panelInterior}>
          <div className={styles.contenido}>{children}</div>
        </div>
      </div>
    </li>
  );
}

interface ReservaProps {
  /** En /reservas esta sección es el título de la página. */
  principal?: boolean;
}

/**
 * Arma una cotización y la abre en WhatsApp. No crea ninguna reserva: la clienta envía el mensaje y el equipo confirma.
 * Cada paso completado encaja una pieza de la estrella.
 */
export default function Reserva({ principal = false }: ReservaProps) {
  const [ahora, setAhora] = useState<Ahora | null>(null);
  const [paso, setPaso] = useState(0);
  const [local, setLocal] = useState('');
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [mes, setMes] = useState<{ anio: number; mes: number } | null>(null);
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [nombre, setNombre] = useState('');
  const [nota, setNota] = useState('');
  const [enviado, setEnviado] = useState(false);
  const seccionRef = useRef<HTMLElement>(null);
  const acomodo = useRef(0);

  const { categorias, servicios, listo } = useCatalogo(local);
  // El catálogo general dice qué ambiente usa un servicio aunque la sucursal elegida no lo liste.
  const { servicios: todos } = useCatalogo();
  const { locales, loading: cargandoLocales, error: errorLocales, fetchLocales } = useLocales();

  // La hora se lee en el navegador: en el servidor daría un calendario distinto al hidratar.
  useEffect(() => {
    const leer = () => setAhora(ahoraEnBolivia());
    leer();
    const reloj = window.setInterval(leer, 60_000);
    return () => window.clearInterval(reloj);
  }, []);

  const agregar = useCallback((nombreServicio: string) => {
    setElegidos((previos) =>
      previos.some((p) => claveServicio(p) === claveServicio(nombreServicio)) ? previos : [...previos, nombreServicio]);
  }, []);

  useEffect(() => alElegirParaCotizar(agregar), [agregar]);
  useEffect(() => () => window.clearTimeout(acomodo.current), []);

  // El botón flotante de WhatsApp taparía el de esta sección.
  useEffect(() => {
    const el = seccionRef.current;
    if (!el) return;
    const raiz = document.documentElement;
    const observador = new IntersectionObserver(([e]) => raiz.toggleAttribute('data-reservando', e.isIntersecting), { rootMargin: '-25% 0px' });
    observador.observe(el);
    return () => {
      observador.disconnect();
      raiz.removeAttribute('data-reservando');
    };
  }, []);

  const mesVisible = useMemo(() => {
    if (mes) return mes;
    const [anio, m] = (ahora?.fecha ?? '2027-01-01').split('-').map(Number);
    return { anio, mes: m - 1 };
  }, [mes, ahora]);
  const celdas = useMemo(() => celdasDelMes(mesVisible.anio, mesVisible.mes), [mesVisible]);
  const dias = celdas.filter((c): c is string => c !== null);

  const agendaMes = useDisponibilidad(local, dias[0], dias[dias.length - 1]);
  // El día elegido puede ser de otro mes que el que se está mirando.
  const agendaDia = useDisponibilidad(fecha ? local : '', fecha, fecha);

  const capacidades = useMemo(() => {
    const datos = locales.find((l) => l.nombre.trim().toUpperCase() === local);
    return { M: capacidadDeLocal(datos, 'M'), B: capacidadDeLocal(datos, 'B') };
  }, [locales, local]);

  const necesidad = useMemo(() => {
    const total: Necesidad = {};
    for (const elegido of elegidos) {
      const clave = claveServicio(elegido);
      const s = servicios.find((x) => x.clave === clave) ?? todos.find((x) => x.clave === clave);
      const tipo = s?.tipo ?? 'M';
      total[tipo] = Math.max(total[tipo] ?? 0, s?.minutos ?? MINUTOS_EVALUACION);
    }
    return total;
  }, [elegidos, servicios, todos]);
  const ausentes = local && listo
    ? elegidos.filter((e) => e !== EVALUACION && !servicios.some((s) => s.clave === claveServicio(e)))
    : [];

  const cargando = cargandoLocales || agendaMes.cargando;
  const comunes = ahora ? { local, ahora, capacidades, necesidad } : null;
  const cargandoDia = cargandoLocales || agendaDia.cargando;
  // Mientras carga no hay horas: con la agenda vacía todas parecerían libres.
  const horas = comunes && fecha && !cargandoDia ? horasDelDia({ ...comunes, fecha, ocupados: agendaDia.ocupados }) : [];
  // Si cambia la sucursal o el servicio, la hora elegida puede dejar de estar libre.
  const horaValida = horas.some((h) => h.hora === hora && h.estado === 'libre') ? hora : '';
  const sucursal = SUCURSALES_PUBLICAS.find((s) => s.id === local);

  const listos = [Boolean(local), elegidos.length > 0, Boolean(fecha), Boolean(horaValida), nombre.trim().length > 1];
  const clavePiezas = listos.join();
  const puestas = useMemo(() => clavePiezas.split(',').map((v) => v === 'true'), [clavePiezas]);
  const falta = listos.indexOf(false);
  const completo = falta === -1;

  const mensaje = mensajeCotizacion({ sucursal: sucursal?.nombre, servicios: elegidos, fecha, hora: horaValida, nombre, nota });
  const enlace = buildBusinessWhatsappUrl(mensaje) ?? '#';

  const reintentar = (agenda: () => void) => {
    agenda();
    if (errorLocales) void fetchLocales();
  };
  const abrir = (i: number) => {
    setPaso(i);
    const cabeza = document.getElementById(`paso-${i + 1}`);
    cabeza?.focus({ preventScroll: true });
    // Al terminar de abrirse, si el paso no entra en pantalla se acomoda debajo de la cabecera.
    window.clearTimeout(acomodo.current);
    acomodo.current = window.setTimeout(() => {
      const panel = document.getElementById(`panel-${i + 1}`);
      if (!cabeza || !panel) return;
      const arriba = cabeza.getBoundingClientRect().top;
      if (arriba >= ALTO_CABECERA && panel.getBoundingClientRect().bottom <= window.innerHeight) return;
      const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: window.scrollY + arriba - ALTO_CABECERA, behavior: reducido ? 'auto' : 'smooth' });
    }, DURACION_PANEL);
  };
  const cambiar = <T,>(guardar: (v: T) => void, siguiente?: number) => (valor: T) => {
    guardar(valor);
    setEnviado(false);
    if (siguiente !== undefined) abrir(siguiente);
  };
  const alternar = (nombreServicio: string) => {
    setEnviado(false);
    const clave = claveServicio(nombreServicio);
    setElegidos((previos) =>
      previos.some((p) => claveServicio(p) === clave) ? previos.filter((p) => claveServicio(p) !== clave) : [...previos, nombreServicio]);
  };
  const estaElegido = (nombreServicio: string) => elegidos.some((p) => claveServicio(p) === claveServicio(nombreServicio));

  const filtro = claveServicio(busqueda);
  const visibles = categorias
    .map((c) => ({ ...c, items: c.items.filter((s) => !filtro || s.clave.includes(filtro)) }))
    .filter((c) => c.items.length);

  const mesNumero = mesVisible.anio * 12 + mesVisible.mes;
  const mesHoy = ahora ? Number(ahora.fecha.slice(0, 4)) * 12 + Number(ahora.fecha.slice(5, 7)) - 1 : mesNumero;
  const moverMes = (delta: number) => {
    const n = mesNumero + delta;
    setMes({ anio: Math.floor(n / 12), mes: n % 12 });
  };
  const nombreMes = new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric' }).format(new Date(mesVisible.anio, mesVisible.mes, 1));

  const turnos = [
    { nombre: 'Mañana', horas: horas.filter((h) => h.hora < '12:00') },
    { nombre: 'Tarde', horas: horas.filter((h) => h.hora >= '12:00') },
  ].filter((t) => t.horas.length);

  const Titulo = principal ? 'h1' : 'h2';

  return (
    <section ref={seccionRef} className={styles.reserva} id="reservar" aria-labelledby="titulo-reserva" data-principal={principal ? '' : undefined}>
      <div className={styles.cuerpo}>
        <div>
          <div className={styles.intro}>
            <Titulo id="titulo-reserva" className={base.titulo} data-titulo>Arma tu cita, pieza por pieza.</Titulo>
            <p className={base.bajada}>
              Elige qué quieres y para cuándo. Al final se abre WhatsApp con tu mensaje listo y el equipo te confirma.
            </p>
          </div>
        <ol className={styles.pasos}>
          <Paso numero={1} titulo="¿En qué sucursal?" resumen={sucursal?.nombre ?? ''} listo={listos[0]} abierto={paso === 0} alAbrir={() => setPaso(0)}>
            <div className={styles.sucursales}>
              {SUCURSALES_PUBLICAS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={styles.sucursal}
                  aria-pressed={local === s.id}
                  onClick={() => cambiar(setLocal, elegidos.length ? 2 : 1)(s.id)}
                >
                  <MapPin size={20} aria-hidden="true" />
                  <strong>{s.nombre}</strong>
                  <span>{s.direccion}</span>
                </button>
              ))}
            </div>
          </Paso>

          <Paso numero={2} titulo="¿Qué quieres cotizar?" resumen={elegidos.join(', ')} listo={listos[1]} abierto={paso === 1} alAbrir={() => setPaso(1)}>
            <button type="button" className={styles.opcion} aria-pressed={estaElegido(EVALUACION)} onClick={() => alternar(EVALUACION)}>
              No sé cuál elegir, quiero una evaluación
            </button>
            {ausentes.length > 0 && (
              <p className={styles.aviso} role="status">
                {ausentes.join(', ')}: no figura en {sucursal?.nombre}. Puedes cotizarlo igual o cambiar de sucursal.
                {ausentes.map((a) => <button key={a} type="button" onClick={() => alternar(a)}>Quitar {a}</button>)}
              </p>
            )}
            <label className={styles.buscar}>
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">Buscar un servicio</span>
              <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar un servicio" />
            </label>
            <div className={styles.servicios} data-lenis-prevent>
              {visibles.map((c) => (
                <fieldset key={c.nombre}>
                  <legend>{c.nombre === 'Apartología' ? 'Aparatología' : c.nombre}</legend>
                  {c.items.map((s) => (
                    <button key={s.clave} type="button" className={styles.opcion} aria-pressed={estaElegido(s.nombre)} onClick={() => alternar(s.nombre)}>
                      {s.nombre}
                    </button>
                  ))}
                </fieldset>
              ))}
              {!visibles.length && <p className={styles.nota}>No encontramos ese servicio. Pide una evaluación y te orientamos.</p>}
            </div>
            <button type="button" className={base.boton} disabled={!elegidos.length} onClick={() => abrir(listos[0] ? 2 : 0)}>
              {elegidos.length ? `Seguir con ${elegidos.length} ${elegidos.length === 1 ? 'elegido' : 'elegidos'}` : 'Elige al menos uno'}
            </button>
          </Paso>

          <Paso numero={3} titulo="¿Qué día?" resumen={fecha && fechaLarga(fecha)} listo={listos[2]} abierto={paso === 2} alAbrir={() => setPaso(2)}>
            {!local || !elegidos.length ? (
              <p className={styles.nota}>Elige primero {local ? 'un servicio' : 'la sucursal'} para ver los días con horas libres.</p>
            ) : (
              <>
                {ausentes.length > 0 && (
                  <p className={styles.aviso} role="status">
                    {ausentes.join(', ')}: no figura en {sucursal?.nombre}.
                    <button type="button" onClick={() => abrir(0)}>Cambiar sucursal</button>
                  </p>
                )}
                <div className={styles.mes}>
                  <button type="button" aria-label="Mes anterior" disabled={mesNumero <= mesHoy} onClick={() => moverMes(-1)}><ChevronLeft size={22} /></button>
                  <strong aria-live="polite">{nombreMes}</strong>
                  <button type="button" aria-label="Mes siguiente" disabled={mesNumero >= mesHoy + MESES_ADELANTE} onClick={() => moverMes(1)}><ChevronRight size={22} /></button>
                </div>
                <div className={styles.calendario} aria-busy={cargando}>
                  {DIAS.map((d) => <span key={d} className={styles.diaNombre} aria-hidden="true">{d}</span>)}
                  {celdas.map((iso, i) => {
                    if (!iso || !comunes) return <span key={iso ?? `hueco-${i}`} />;
                    const estado = estadoDelDia({ ...comunes, fecha: iso, ocupados: agendaMes.ocupados });
                    const libre = estado === 'libre' || estado === 'pocos';
                    return (
                      <button
                        key={iso}
                        type="button"
                        className={styles.dia}
                        data-estado={cargando && libre ? 'cargando' : estado}
                        disabled={!libre || cargando}
                        aria-pressed={fecha === iso}
                        aria-label={`${fechaLarga(iso)}, ${DIA_TEXTO[estado]}`}
                        onClick={() => cambiar(setFecha, 3)(iso)}
                      >
                        {aFecha(iso).getDate()}
                      </button>
                    );
                  })}
                </div>
                <ul className={styles.leyenda}>
                  <li data-tipo="pocos">Quedan pocas horas</li>
                  <li data-tipo="lleno">Sin horas libres</li>
                </ul>
                {(agendaMes.error || errorLocales) && (
                  <p className={styles.aviso} role="status">
                    No pudimos consultar la agenda. Puedes elegir igual y te confirmamos por WhatsApp.
                    <button type="button" onClick={() => reintentar(agendaMes.reintentar)}>Reintentar</button>
                  </p>
                )}
              </>
            )}
          </Paso>

          <Paso numero={4} titulo="¿A qué hora?" resumen={horaValida} listo={listos[3]} abierto={paso === 3} alAbrir={() => setPaso(3)}>
            {!fecha ? (
              <p className={styles.nota}>Elige primero un día.</p>
            ) : cargandoDia ? (
              <p className={styles.nota} role="status">Consultando la agenda…</p>
            ) : (
              <>
                {turnos.map((t) => (
                  <fieldset key={t.nombre} className={styles.turno}>
                    <legend>{t.nombre}</legend>
                    <div>
                      {t.horas.map((h) => (
                        <button
                          key={h.hora}
                          type="button"
                          className={styles.hora}
                          disabled={h.estado !== 'libre'}
                          aria-pressed={horaValida === h.hora}
                          aria-label={h.estado === 'libre' ? h.hora : `${h.hora}, ${h.estado === 'ocupada' ? 'ocupada' : 'ya pasó'}`}
                          onClick={() => cambiar(setHora, 4)(h.hora)}
                        >
                          {h.hora}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                ))}
                {!horas.some((h) => h.estado === 'libre') && (
                  <p className={styles.aviso} role="status">
                    Ese día ya no tiene horas libres para lo que elegiste.
                    <button type="button" onClick={() => abrir(2)}>Elegir otro día</button>
                  </p>
                )}
                {horas.some((h) => h.estado === 'ocupada') && <p className={styles.nota}>Las horas tachadas ya están ocupadas.</p>}
                {(agendaDia.error || errorLocales) && (
                  <p className={styles.aviso} role="status">
                    No pudimos consultar la agenda. Puedes elegir igual y te confirmamos por WhatsApp.
                    <button type="button" onClick={() => reintentar(agendaDia.reintentar)}>Reintentar</button>
                  </p>
                )}
              </>
            )}
          </Paso>

          <Paso numero={5} titulo="¿Cómo te llamas?" resumen={nombre.trim()} listo={listos[4]} abierto={paso === 4} alAbrir={() => setPaso(4)}>
            <label className={styles.campo}>
              <span>Tu nombre</span>
              <input type="text" autoComplete="given-name" maxLength={60} value={nombre} onChange={(e) => cambiar(setNombre)(e.target.value)} />
            </label>
            <label className={styles.campo}>
              <span>Algo que debamos saber (opcional)</span>
              <textarea rows={3} maxLength={400} value={nota} onChange={(e) => cambiar(setNota)(e.target.value)} />
            </label>
          </Paso>
        </ol>
        </div>

        <div className={styles.lado}>
          <div className={styles.ficha}>
            <EstrellaCanvas modo="reserva" puestas={puestas} className={styles.canvas} />
            <div className={styles.chat}>
              <p className={styles.burbuja}>{mensaje}</p>
            </div>
            {completo ? (
              <a href={enlace} target="_blank" rel="noopener noreferrer" className={`${base.boton} ${styles.enviar}`} onClick={() => setEnviado(true)}>
                <WhatsappIcon size={22} /> Enviar por WhatsApp
              </a>
            ) : (
              <button type="button" className={`${base.botonLinea} ${styles.enviar}`} onClick={() => abrir(falta)}>
                {FALTA[falta]}
              </button>
            )}
            <p className={styles.pie} role="status">
              {enviado
                ? 'Abrimos WhatsApp con tu mensaje. Envíalo y espera la confirmación del equipo.'
                : 'Tu cita queda lista cuando el equipo te confirme por WhatsApp.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
