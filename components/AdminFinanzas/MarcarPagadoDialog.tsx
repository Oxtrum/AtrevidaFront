'use client';

import { useEffect, useState } from 'react';
import { FormField, FormModal, FormSubmitError } from '@/components/AdminConfig';
import { toast } from '@/components/Shared/Toast';
import { cambiarEstadoMovimientoFinanciero } from '@/lib/api/finanzas';
import { formatMoney } from '@/lib/utils/format';
import type { MovimientoFinanciero } from '@/types/finanzas';
import styles from './MarcarPagadoDialog.module.css';

interface MarcarPagadoDialogProps {
  isOpen: boolean;
  /** Movimiento pendiente a marcar como pagado (egreso) o cobrado (ingreso). */
  movimiento: MovimientoFinanciero | null;
  moneda: string;
  onClose: () => void;
  onDone: () => void;
}

const aNumero = (texto: string) => Number(texto.trim().replace(',', '.'));

/**
 * Confirma el pago de un movimiento pendiente pidiendo cuánto se pagó de verdad: un sueldo puede salir con
 * descuentos por faltas. Si cambia, el monto se corrige solo en este movimiento (el gasto fijo sigue igual).
 * El egreso de una planilla se ajusta desde Recursos Humanos, así que ahí el monto no se edita.
 */
export function MarcarPagadoDialog({ isOpen, movimiento, moneda, onClose, onDone }: MarcarPagadoDialogProps) {
  const [monto, setMonto] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && movimiento) {
      setMonto(String(movimiento.monto));
      setError('');
    }
  }, [isOpen, movimiento]);

  if (!movimiento) return null;

  const esEgreso = movimiento.naturaleza === 'EGRESO';
  const verbo = esEgreso ? 'pagado' : 'cobrado';
  // Planillas y compras se corrigen en su origen: el backend no acepta cambiar su monto desde aquí.
  const montoFijo = movimiento.planilla_id != null || movimiento.compra_id != null;
  const valor = aNumero(monto);
  const valido = valor > 0;
  const diferencia = valido ? Math.round((movimiento.monto - valor) * 100) / 100 : 0;

  const handleSubmit = async () => {
    if (!valido) {
      setError('El monto debe ser mayor a 0');
      return;
    }
    setSaving(true);
    setError('');
    try {
      // Solo se envía el monto si cambió: así un pago completo queda exactamente como estaba registrado.
      await cambiarEstadoMovimientoFinanciero(movimiento.id, 'PAGADO', undefined, !montoFijo && diferencia !== 0 ? valor : undefined);
      toast.success(`${movimiento.codigo} marcado como ${verbo} · ${formatMoney(montoFijo ? movimiento.monto : valor, moneda)}`);
      onDone();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el estado');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Marcar ${verbo} ${movimiento.codigo}`}
      onSubmit={handleSubmit}
      loading={saving}
      submitDisabled={!valido}
      submitLabel={`Marcar ${verbo}${valido ? ` · ${formatMoney(montoFijo ? movimiento.monto : valor, moneda)}` : ''}`}
    >
      <div className={styles.body}>
        <div className={styles.summary}>
          <span className={styles.detalle}>{movimiento.descripcion || movimiento.categoria_nombre}</span>
          <span className={styles.registrado}>
            Registrado: <strong>{formatMoney(movimiento.monto, moneda)}</strong>
          </span>
        </div>

        <FormField
          label={`Monto ${verbo}`}
          htmlFor="mp-monto"
          required
          hint={
            montoFijo
              ? movimiento.planilla_id != null
                ? 'Este egreso es de una planilla de sueldos: su monto se ajusta desde Recursos Humanos.'
                : 'Este egreso es de una compra de inventario: su monto se corrige desde la compra.'
              : `Si ${esEgreso ? 'se pagó' : 'se cobró'} menos (por ejemplo, descuentos por faltas), pon lo que salió de verdad. Solo cambia este movimiento.`
          }
        >
          <input
            id="mp-monto"
            type="text"
            inputMode="decimal"
            autoFocus
            disabled={montoFijo}
            value={montoFijo ? String(movimiento.monto) : monto}
            onChange={(e) => setMonto(e.target.value)}
            onFocus={(e) => e.target.select()}
            placeholder="0.00"
          />
        </FormField>

        {!montoFijo && valido && diferencia !== 0 && (
          <p className={`${styles.diff} ${diferencia > 0 ? styles.menos : styles.mas}`}>
            {diferencia > 0
              ? `${formatMoney(diferencia, moneda)} menos que lo registrado`
              : `${formatMoney(-diferencia, moneda)} más que lo registrado`}
          </p>
        )}

        <FormSubmitError message={error} />
      </div>
    </FormModal>
  );
}
