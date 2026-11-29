'use client';

import { useEffect, useState } from 'react';
import { FechaHechoField, FormField, FormGrid, FormModal, FormSubmitError, LocalSelect } from '@/components/AdminConfig';
import { toast } from '@/components/Shared/Toast';
import { ajustarSaldoCliente } from '@/lib/api/cuenta';
import { useLocales } from '@/lib/hooks/useLocales';
import { ETIQUETA_DISPONIBLE, parseMonto } from '@/lib/utils/cuenta';
import { formatMoney } from '@/lib/utils/format';
import { idLocalInicial } from '@/lib/utils/localCaja';

interface AjusteSaldoModalProps {
  isOpen: boolean;
  clienteId: number;
  nombre: string;
  /** Saldo disponible actual, si se conoce. */
  disponible?: number;
  onClose: () => void;
  onAjustado: () => void;
}

const MOTIVO_SUGERIDO = 'Saldo registrado antes del sistema';
const MAX_MOTIVO = 300;

/**
 * Ajuste de saldo: para clientes que ya tenían saldo a favor antes de que existiera la cuenta. Suma al saldo
 * disponible igual que una recarga, pero NO es un ingreso: no entra en caja, ventas ni reportes, porque ese dinero ya
 * se contó cuando el cliente lo entregó. Para dinero que entra hoy se usa "Recargar saldo".
 */
export function AjusteSaldoModal({ isOpen, clienteId, nombre, disponible, onClose, onAjustado }: AjusteSaldoModalProps) {
  const { locales } = useLocales();
  const [monto, setMonto] = useState('');
  const [motivo, setMotivo] = useState(MOTIVO_SUGERIDO);
  const [fecha, setFecha] = useState('');
  const [localId, setLocalId] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMonto('');
    setMotivo(MOTIVO_SUGERIDO);
    setFecha('');
    setErrors({});
  }, [isOpen]);

  // El local es el de la caja (o el del usuario); solo se pregunta si no hay manera de saberlo.
  const localConocido = locales.length > 0 && idLocalInicial(locales) !== '';
  useEffect(() => {
    if (!isOpen || locales.length === 0) return;
    setLocalId(idLocalInicial(locales));
  }, [isOpen, locales]);

  const local = locales.find((l) => String(l.id) === localId);
  const importe = parseMonto(monto);

  const ajustar = async () => {
    const e: Record<string, string> = {};
    if (importe === null || importe <= 0) e.monto = 'Ingresa un monto mayor a 0';
    if (!motivo.trim()) e.motivo = 'El motivo es obligatorio';
    if (!local) e.local = 'Elige el local';
    setErrors(e);
    if (Object.keys(e).length || importe === null || !local) return;

    setGuardando(true);
    try {
      await ajustarSaldoCliente(clienteId, {
        local_id: local.id,
        local_nombre: local.nombre,
        monto: importe,
        motivo: motivo.trim(),
        fecha_hecho: fecha || undefined,
      });
      toast.success(`Saldo ajustado: ${formatMoney(importe)}`);
      onAjustado();
      onClose();
    } catch (err) {
      setErrors({ submit: err instanceof Error ? err.message : 'No se pudo ajustar el saldo' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Ajustar saldo de ${nombre}`}
      submitLabel={importe && importe > 0 ? `Sumar ${formatMoney(importe)} al saldo` : 'Ajustar saldo'}
      loading={guardando}
      onSubmit={ajustar}
    >
      <FormGrid>
        <p style={{ gridColumn: '1 / -1', margin: 0, color: 'var(--admin-text-muted)', fontSize: 'var(--admin-fs-sm)', lineHeight: 1.5 }}>
          Para saldo que el cliente ya tenía antes de usar el sistema. Se suma al saldo disponible, pero <strong>no se registra como ingreso</strong>:
          no aparece en caja, ventas ni reportes. Si el cliente entrega dinero hoy, usa «Recargar saldo».
          {disponible !== undefined && <> {ETIQUETA_DISPONIBLE} actual: <strong>{formatMoney(disponible)}</strong>.</>}
        </p>

        <FormField label="Saldo que ya tenía" htmlFor="ajuste-monto" required error={errors.monto}>
          <input
            id="ajuste-monto"
            type="text"
            inputMode="decimal"
            value={monto}
            onChange={(e) => { setMonto(e.target.value); setErrors({}); }}
            placeholder="0.00"
            autoFocus
          />
        </FormField>
        <FechaHechoField id="ajuste-fecha" value={fecha} onChange={setFecha} label="Fecha del saldo" />

        <FormField label="Motivo" htmlFor="ajuste-motivo" required error={errors.motivo} wide>
          <input
            id="ajuste-motivo"
            type="text"
            maxLength={MAX_MOTIVO}
            value={motivo}
            onChange={(e) => { setMotivo(e.target.value); setErrors({}); }}
          />
        </FormField>

        {!localConocido && (
          <FormField label="Local" labelId="ajuste-local" required error={errors.local} wide>
            <LocalSelect value={localId} onChange={setLocalId} id="ajuste-local" hasError={!!errors.local} />
          </FormField>
        )}
      </FormGrid>
      <FormSubmitError message={errors.submit} />
    </FormModal>
  );
}
