'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { FechaHechoField, FormField, FormGrid, FormModal, FormSubmitError, LocalSelect, TipoPagoSelector } from '@/components/AdminConfig';
import { CustomSelect } from '@/components/Custom/CustomSelectAdmin';
import { toast } from '@/components/Shared/Toast';
import { cobrarCliente, crearCargosLote } from '@/lib/api/cuenta';
import { crearPagoDB } from '@/lib/api/pagos';
import { getServiciosDB } from '@/lib/api/servicios';
import { useLocales } from '@/lib/hooks/useLocales';
import { planearCobro } from '@/lib/utils/cobro';
import { cargosDesdeDetalle } from '@/lib/utils/cuentaCaja';
import { ETIQUETA_DISPONIBLE, parseMonto } from '@/lib/utils/cuenta';
import { formatMoney } from '@/lib/utils/format';
import { idLocalInicial } from '@/lib/utils/localCaja';
import { parsePrecioPago, prepararDetallePago, subtotalDetallePago, type DetallePagoDraft } from '@/lib/utils/paymentDraft';
import type { TipoPago } from '@/lib/utils/tipoPago';
import styles from './CobrarServiciosModal.module.css';

interface CobrarServiciosModalProps {
  isOpen: boolean;
  clienteId: number;
  nombre: string;
  /** NIT del cliente; viaja con el pago igual que en caja. */
  nit?: string;
  /** Saldo disponible del cliente, si se conoce. */
  disponible?: number;
  onClose: () => void;
  /** Se llama al terminar (también si el cobro falló pero los servicios quedaron a cuenta) para recargar la ficha. */
  onCobrado: () => void;
}

/** Línea del cobro mientras se edita: precio y cantidad como texto para poder escribirlos. */
interface Linea {
  clave: number;
  servicio_id: number | null;
  servicio: string;
  precio: string;
  cantidad: string;
}

interface OpcionServicio {
  value: string;
  nombre: string;
  /** null = precio variable: se escribe al cobrar. */
  precio: number | null;
  etiqueta: string;
}

const precioDe = (v: unknown): number | null => {
  const n = Number(v);
  return v === null || v === undefined || v === '' || !Number.isFinite(n) ? null : n;
};

const cantidadDe = (texto: string): number | null => {
  const n = Number(texto);
  return Number.isInteger(n) && n >= 1 ? n : null;
};

const aDraft = (l: Linea): DetallePagoDraft => {
  const cantidad = cantidadDe(l.cantidad) ?? 0;
  return {
    servicio_id: l.servicio_id,
    servicio: l.servicio,
    precio_unitario: l.precio,
    cantidad,
    subtotal: subtotalDetallePago(cantidad, l.precio),
  };
};

/**
 * Cobro de servicios ya realizados, desde la ficha del cliente: lo mismo que la caja, con el cliente ya elegido.
 * Se eligen los servicios (o un concepto libre), se ajusta precio, cantidad y descuento, y se cobra con un método de
 * pago. Si el cliente tiene saldo disponible puede usarlo; el resto se paga con el método. La fecha permite pasar
 * servicios de días anteriores sin falsear el día. Los paquetes se siguen vendiendo desde la caja.
 */
export function CobrarServiciosModal({ isOpen, clienteId, nombre, nit, disponible = 0, onClose, onCobrado }: CobrarServiciosModalProps) {
  const { locales } = useLocales();
  const [localId, setLocalId] = useState('');
  const [localSugerido, setLocalSugerido] = useState(false);
  const [cambiandoLocal, setCambiandoLocal] = useState(false);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [siguienteClave, setSiguienteClave] = useState(1);
  const [otroConcepto, setOtroConcepto] = useState('');
  const [otroMonto, setOtroMonto] = useState('');
  const [descuento, setDescuento] = useState('');
  const [fecha, setFecha] = useState('');
  const [usarSaldo, setUsarSaldo] = useState(true);
  const [tipoPago, setTipoPago] = useState<TipoPago>('efectivo');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  // Catálogo leído y el local al que corresponde: si no coincide con el actual, está cargando.
  const [leido, setLeido] = useState<{ localId: string; opciones: OpcionServicio[] }>({ localId: '', opciones: [] });

  const local = locales.find((l) => String(l.id) === localId);

  useEffect(() => {
    if (!isOpen) return;
    setLineas([]);
    setOtroConcepto('');
    setOtroMonto('');
    setDescuento('');
    setFecha('');
    setUsarSaldo(true);
    setTipoPago('efectivo');
    setCambiandoLocal(false);
    setError('');
  }, [isOpen]);

  // Local: el del usuario si está limitado a uno, el último que usó la caja o el único que existe.
  useEffect(() => {
    if (!isOpen || localId || locales.length === 0) return;
    const inicial = idLocalInicial(locales);
    setLocalId(inicial);
    setLocalSugerido(inicial !== '');
  }, [isOpen, localId, locales]);

  useEffect(() => {
    if (!isOpen || !local) return;
    let cancelado = false;
    getServiciosDB({ local: local.nombre })
      .then((res) => {
        if (cancelado) return;
        const opciones = (res.data?.servicios ?? []).filter((s) => s.activo !== false).map((s) => {
          const precio = s.costo_variable === true ? null : precioDe(s.costo);
          return {
            value: String(s.id),
            nombre: s.nombre,
            precio,
            etiqueta: precio !== null ? `${s.nombre} — ${formatMoney(precio)}` : `${s.nombre} — precio variable`,
          };
        });
        setLeido({ localId: String(local.id), opciones });
      })
      .catch(() => { if (!cancelado) setLeido({ localId: String(local.id), opciones: [] }); });
    return () => { cancelado = true; };
  }, [isOpen, local]);

  const opciones = useMemo(() => (leido.localId === localId ? leido.opciones : []), [leido, localId]);
  const cargandoCatalogo = !!local && leido.localId !== localId;

  const agregarServicio = (valor: string) => {
    const opcion = opciones.find((o) => o.value === valor);
    if (!opcion) return;
    setError('');
    setLineas((previas) => {
      const existente = previas.find((l) => l.servicio_id === Number(valor));
      if (existente) {
        return previas.map((l) => (l === existente ? { ...l, cantidad: String((cantidadDe(l.cantidad) ?? 0) + 1) } : l));
      }
      return [...previas, {
        clave: siguienteClave,
        servicio_id: Number(valor),
        servicio: opcion.nombre,
        precio: opcion.precio !== null ? String(opcion.precio) : '',
        cantidad: '1',
      }];
    });
    setSiguienteClave((n) => n + 1);
  };

  const agregarOtro = () => {
    const concepto = otroConcepto.trim();
    const monto = parseMonto(otroMonto);
    if (!concepto) {
      setError('Escribe el concepto del cobro');
      return;
    }
    if (monto === null || monto <= 0) {
      setError('Ingresa un monto mayor a 0');
      return;
    }
    setError('');
    setLineas((previas) => [...previas, { clave: siguienteClave, servicio_id: null, servicio: concepto, precio: String(monto), cantidad: '1' }]);
    setSiguienteClave((n) => n + 1);
    setOtroConcepto('');
    setOtroMonto('');
  };

  const cambiarLinea = (clave: number, cambio: Partial<Linea>) => {
    setError('');
    setLineas((previas) => previas.map((l) => (l.clave === clave ? { ...l, ...cambio } : l)));
  };

  const quitarLinea = (clave: number) => setLineas((previas) => previas.filter((l) => l.clave !== clave));

  const subtotales = lineas.map((l) => aDraft(l).subtotal);
  const lineasValidas = subtotales.every((s) => s !== null);
  const subtotal = Math.round(subtotales.reduce<number>((suma, s) => suma + (s ?? 0), 0) * 100) / 100;
  const descuentoNum = descuento.trim() === '' ? 0 : parseMonto(descuento);
  const descuentoValido = descuentoNum !== null && descuentoNum <= subtotal;
  const total = Math.round(Math.max(0, subtotal - (descuentoValido ? descuentoNum : 0)) * 100) / 100;

  const conSaldo = usarSaldo && disponible > 0;
  const plan = planearCobro(total, disponible, conSaldo, 0);

  const cobrar = async () => {
    if (!local) {
      setError('Elige el local donde se recibe el cobro');
      return;
    }
    if (lineas.length === 0) {
      setError('Agrega al menos un servicio o concepto');
      return;
    }
    const preparado = prepararDetallePago(lineas.map(aDraft));
    if (preparado.errorIndex !== null) {
      const linea = lineas[preparado.errorIndex];
      setError(parsePrecioPago(linea.precio) === null
        ? `Ingresa un precio válido para "${linea.servicio}"`
        : `Revisa la cantidad de "${linea.servicio}"`);
      return;
    }
    if (!descuentoValido || descuentoNum === null) {
      setError('El descuento no puede ser mayor al subtotal');
      return;
    }

    setGuardando(true);
    setError('');
    try {
      if (plan.usaSaldo > 0) {
        // Con saldo, el cobro pasa por la cuenta: los servicios se vuelven cargos y se pagan juntos.
        const cargos = cargosDesdeDetalle(preparado.detalle, { descuento: descuentoNum, localId: local.id, esPaquete: () => false })
          .map((cargo) => ({ ...cargo, fecha_hecho: fecha || undefined }));
        const ids = await crearCargosLote(clienteId, cargos);
        try {
          await cobrarCliente(clienteId, {
            local_id: local.id,
            local_nombre: local.nombre,
            cargo_ids: ids,
            usar_saldo: true,
            tipo_pago: plan.requiereMetodo ? tipoPago : undefined,
            fecha_hecho: fecha || undefined,
          });
        } catch (err) {
          // Los cargos ya existen: quedaron a cuenta y se pueden cobrar con el botón Cobrar de la ficha.
          const motivo = err instanceof Error ? err.message : 'error desconocido';
          toast.error(`Quedó a cuenta, pero el cobro falló: ${motivo}. Cóbralo con "Cobrar" en la ficha.`);
          onCobrado();
          onClose();
          return;
        }
      } else {
        // Sin saldo es una venta como en caja, con su detalle de servicios, a nombre del cliente.
        await crearPagoDB({
          local_id: local.id,
          local_nombre: local.nombre,
          cliente_id: clienteId,
          cliente_nit: (nit ?? '').trim(),
          cliente_nombre: nombre,
          descuento: descuentoNum,
          estado: 'PAGADO',
          tipo_pago: tipoPago,
          activo: true,
          fecha_hecho: fecha || undefined,
          detalle: preparado.detalle,
        });
      }
      toast.success('Cobro registrado');
      onCobrado();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el cobro');
    } finally {
      setGuardando(false);
    }
  };

  const etiquetaBoton = plan.requiereMetodo
    ? `Cobrar ${formatMoney(plan.nuevoPago)}`
    : total > 0 ? 'Cobrar con saldo disponible' : 'Cobrar';

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cobrar servicios a ${nombre}`}
      submitLabel={etiquetaBoton}
      submitDisabled={lineas.length === 0 || !lineasValidas}
      loading={guardando}
      onSubmit={cobrar}
      size="lg"
    >
      <div className={styles.cuerpo}>
        <section aria-labelledby="cobrar-servicios-titulo">
          <h3 id="cobrar-servicios-titulo" className={styles.titulo}>Qué se cobra</h3>
          <FormGrid>
            {(!localSugerido || cambiandoLocal) && (
              <FormField label="Local" labelId="cobrar-servicios-local-label" required wide>
                <LocalSelect value={localId} onChange={(id) => { setLocalId(id); setLineas([]); }} id="cobrar-servicios-local" />
              </FormField>
            )}
            <FormField label="Agregar servicio" labelId="cobrar-servicios-servicio" wide>
              <CustomSelect
                value=""
                onChange={agregarServicio}
                options={opciones.map((o) => ({ value: o.value, label: o.etiqueta }))}
                placeholder={cargandoCatalogo ? 'Cargando…' : local ? 'Buscar servicio' : 'Elige primero el local'}
              />
            </FormField>
          </FormGrid>

          <div className={styles.otro}>
            <input
              type="text"
              aria-label="Otro concepto"
              className={styles.control}
              maxLength={300}
              value={otroConcepto}
              onChange={(e) => setOtroConcepto(e.target.value)}
              placeholder="Otro concepto (opcional)"
            />
            <input
              type="text"
              inputMode="decimal"
              aria-label="Monto del otro concepto"
              className={`${styles.control} ${styles.numero}`}
              value={otroMonto}
              onChange={(e) => setOtroMonto(e.target.value)}
              placeholder="0.00"
            />
            <button type="button" className={styles.agregar} onClick={agregarOtro} aria-label="Agregar otro concepto" title="Agregar">
              <Plus size={18} strokeWidth={2} />
            </button>
          </div>

          {lineas.length === 0 ? (
            <p className={styles.vacio}>Aún no hay nada para cobrar. Elige un servicio de la lista.</p>
          ) : (
            <ul className={styles.lineas}>
              {lineas.map((l, i) => (
                <li key={l.clave} className={styles.linea}>
                  <span className={styles.concepto} title={l.servicio}>{l.servicio}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`Cantidad de ${l.servicio}`}
                    className={`${styles.control} ${styles.numero}`}
                    value={l.cantidad}
                    onChange={(e) => cambiarLinea(l.clave, { cantidad: e.target.value })}
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`Precio de ${l.servicio}`}
                    className={`${styles.control} ${styles.numero}`}
                    value={l.precio}
                    onChange={(e) => cambiarLinea(l.clave, { precio: e.target.value })}
                    placeholder="Precio"
                  />
                  <span className={styles.subtotal}>{subtotales[i] !== null ? formatMoney(subtotales[i]) : '—'}</span>
                  <button type="button" className={styles.quitar} onClick={() => quitarLinea(l.clave)} aria-label={`Quitar ${l.servicio}`} title="Quitar">
                    <Trash2 size={16} strokeWidth={1.8} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <FormGrid>
          <FechaHechoField id="cobrar-servicios-fecha" value={fecha} onChange={setFecha} label="Fecha del servicio" />
          <FormField label="Descuento" htmlFor="cobrar-servicios-descuento" error={descuentoValido ? undefined : 'No puede ser mayor al subtotal'}>
            <input
              id="cobrar-servicios-descuento"
              type="text"
              inputMode="decimal"
              value={descuento}
              onChange={(e) => { setDescuento(e.target.value); setError(''); }}
              placeholder="0.00"
            />
          </FormField>
        </FormGrid>

        <section className={styles.resumen} aria-label="Resumen del cobro">
          <div className={styles.resumenLinea}>
            <span>Subtotal</span>
            <strong>{formatMoney(subtotal)}</strong>
          </div>
          {descuentoValido && (descuentoNum ?? 0) > 0 && (
            <div className={styles.resumenLinea}>
              <span>Descuento</span>
              <strong>− {formatMoney(descuentoNum)}</strong>
            </div>
          )}
          <div className={styles.resumenLinea}>
            <span>Total</span>
            <strong>{formatMoney(total)}</strong>
          </div>
          {disponible > 0 && (
            <div className={styles.resumenLinea}>
              <span>{ETIQUETA_DISPONIBLE} del cliente</span>
              <strong>{formatMoney(disponible)}</strong>
            </div>
          )}
          {disponible > 0 && total > 0 && (
            <label className={styles.casilla}>
              <input type="checkbox" checked={usarSaldo} onChange={(e) => setUsarSaldo(e.target.checked)} />
              <span>Usar saldo disponible</span>
            </label>
          )}
          {plan.usaSaldo > 0 && (
            <div className={styles.resumenLinea}>
              <span>Se descontarán del saldo del cliente</span>
              <strong>{formatMoney(plan.usaSaldo)}</strong>
            </div>
          )}
          <div className={`${styles.resumenLinea} ${styles.resumenFinal}`}>
            <span>El cliente paga ahora</span>
            <strong>{formatMoney(plan.nuevoPago)}</strong>
          </div>
        </section>

        {plan.requiereMetodo && (
          <FormField label="Método de pago" labelId="cobrar-servicios-metodo">
            <TipoPagoSelector value={tipoPago} onChange={setTipoPago} />
          </FormField>
        )}

        {localSugerido && !cambiandoLocal && local && (
          <p className={styles.localAviso}>
            Se registra en {local.nombre}.{' '}
            <button type="button" className={styles.enlace} onClick={() => setCambiandoLocal(true)}>Cambiar</button>
          </p>
        )}

        <FormSubmitError message={error} />
      </div>
    </FormModal>
  );
}
