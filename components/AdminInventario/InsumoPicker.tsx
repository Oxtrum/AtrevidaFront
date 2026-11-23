'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Search } from 'lucide-react';
import { getInventarioItemsPagina } from '@/lib/api/inventario';
import { useDebouncedValue } from '@/lib/hooks/useDebouncedValue';
import type { GetInventarioItemsParams, InventarioItem } from '@/types/inventario';
import selectStyles from '@/components/Custom/CustomSelectAdmin.module.css';
import styles from './InsumoPicker.module.css';

/** Filas por página: suficientes para llenar el panel y dejar scroll, sin pedir de más a la Lambda. */
const PAGE_SIZE = 30;
/** Distancia (px) al final de la lista a partir de la cual se pide la página siguiente. */
const UMBRAL_SCROLL = 64;
const ALTO_PANEL = 320;

const cantidadLabel = (valor: number) => new Intl.NumberFormat('es-BO', { maximumFractionDigits: 3 }).format(valor);

interface Coords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'top' | 'bottom';
}

interface InsumoPickerProps {
  /** Filtros fijos de la consulta (local, activo, por_local…). La búsqueda la agrega el propio selector. */
  filtros: GetInventarioItemsParams;
  onSelect: (item: InventarioItem) => void;
  /** Ítems ya elegidos: no se ofrecen de nuevo. */
  excludeIds?: number[];
  /** Texto del ítem elegido (en editores de líneas); sin él se muestra el placeholder. */
  selectedLabel?: string;
  selectedSubtitle?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Texto del disparador mientras está deshabilitado. */
  disabledHint?: string;
  /** Muestra la columna de stock del local consultado. */
  showStock?: boolean;
  compact?: boolean;
  hasError?: boolean;
  id?: string;
  ariaLabel?: string;
}

/**
 * Selector de insumos con buscador y scroll infinito. Al abrir lista todos los insumos en orden alfabético
 * (orden del servidor) y pide la página siguiente solo al llegar al final, así nunca trae el catálogo entero.
 * Escribir filtra en el servidor por nombre o código.
 */
export function InsumoPicker({
  filtros,
  onSelect,
  excludeIds = [],
  selectedLabel,
  selectedSubtitle,
  placeholder = 'Seleccionar insumo…',
  disabled = false,
  disabledHint,
  showStock = false,
  compact = false,
  hasError = false,
  id,
  ariaLabel = 'Seleccionar insumo',
}: InsumoPickerProps) {
  const autoId = useId();
  const listboxId = `${id ?? autoId}-listbox`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const busqueda = useDebouncedValue(query.trim(), 300);
  const [items, setItems] = useState<InventarioItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [portalTarget, setPortalTarget] = useState<Element | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<AbortController | null>(null);

  // Clave estable de los filtros: el padre suele pasar un objeto literal nuevo en cada render.
  const filtrosKey = JSON.stringify(filtros);
  const excluidos = new Set(excludeIds);
  const visibles = items.filter((item) => !excluidos.has(item.id));
  const hasMore = nextCursor !== null;

  const pedirPagina = useCallback(async (cursor: string | undefined) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError('');
    try {
      const base = JSON.parse(filtrosKey) as GetInventarioItemsParams;
      const pagina = await getInventarioItemsPagina({ ...base, q: busqueda || undefined, limit: PAGE_SIZE, cursor }, controller.signal);
      if (controller.signal.aborted) return;
      setItems((actuales) => (cursor ? [...actuales, ...pagina.items] : pagina.items));
      setNextCursor(pagina.paginacion?.has_more ? pagina.paginacion.next_cursor ?? null : null);
    } catch {
      if (controller.signal.aborted) return;
      // Se conserva el cursor para que "Reintentar" siga desde la misma página.
      setError('No se pudieron cargar los insumos.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [filtrosKey, busqueda]);

  // Al abrir, o al cambiar la búsqueda o los filtros, se vuelve a la primera página.
  useEffect(() => {
    if (!open) return;
    // Se limpia lo anterior para no poder elegir un resultado de la búsqueda previa mientras llega la nueva.
    setItems([]);
    setNextCursor(null);
    setActiveIndex(0);
    if (dropdownRef.current) dropdownRef.current.scrollTop = 0;
    void pedirPagina(undefined);
  }, [open, pedirPagina]);

  // Al cerrar se cancela lo pendiente y se descarta lo cargado: la próxima apertura muestra stock actualizado.
  useEffect(() => {
    if (open) return;
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(false);
    setItems([]);
    setNextCursor(null);
    setQuery('');
    setError('');
  }, [open]);

  useEffect(() => () => requestRef.current?.abort(), []);

  const cargarMas = useCallback(() => {
    // Tras un error no se reintenta solo (evita un bucle de peticiones): lo hace el botón "Reintentar".
    if (loading || error || !nextCursor) return;
    void pedirPagina(nextCursor);
  }, [loading, error, nextCursor, pedirPagina]);

  // Si la página no alcanza a llenar el panel (o casi todo estaba excluido), no habría scroll que dispare la
  // siguiente: se pide sola hasta que haya scroll o se acabe el listado.
  useEffect(() => {
    if (!open || loading || !hasMore) return;
    const panel = dropdownRef.current;
    if (!panel) return;
    if (panel.scrollHeight - panel.clientHeight <= UMBRAL_SCROLL) cargarMas();
  }, [open, loading, hasMore, visibles.length, portalTarget, cargarMas]);

  const handleScroll = () => {
    const panel = dropdownRef.current;
    if (!panel) return;
    if (panel.scrollHeight - panel.scrollTop - panel.clientHeight <= UMBRAL_SCROLL) cargarMas();
  };

  // Posición fija bajo (o sobre) el disparador; se portaliza para escapar del overflow del modal.
  useEffect(() => {
    if (!open) return;
    const actualizar = (event?: Event) => {
      if (event && dropdownRef.current && event.target instanceof Node && dropdownRef.current.contains(event.target)) return;
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const gap = 6;
      const margen = 12;
      const abajo = window.innerHeight - r.bottom - gap - margen;
      const arriba = r.top - gap - margen;
      const abrirArriba = abajo < ALTO_PANEL && arriba > abajo;
      setCoords({
        top: abrirArriba ? undefined : r.bottom + gap,
        bottom: abrirArriba ? window.innerHeight - r.top + gap : undefined,
        left: r.left,
        width: Math.max(r.width, 260),
        maxHeight: Math.max(160, Math.min(ALTO_PANEL, abrirArriba ? arriba : abajo)),
        placement: abrirArriba ? 'top' : 'bottom',
      });
      setPortalTarget(el.closest('[data-admin="true"]') ?? document.body);
    };
    actualizar();
    window.addEventListener('scroll', actualizar, true);
    window.addEventListener('resize', actualizar);
    return () => {
      window.removeEventListener('scroll', actualizar, true);
      window.removeEventListener('resize', actualizar);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || dropdownRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open]);

  // Mantiene visible la opción resaltada al moverse con el teclado.
  useEffect(() => {
    if (!open) return;
    dropdownRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  const cerrar = (devolverFoco = false) => {
    setOpen(false);
    if (devolverFoco) triggerRef.current?.focus();
  };

  const elegir = (item: InventarioItem) => {
    onSelect(item);
    cerrar(true);
  };

  const onSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const siguiente = Math.min(activeIndex + 1, Math.max(visibles.length - 1, 0));
      setActiveIndex(siguiente);
      if (siguiente >= visibles.length - 3) cargarMas();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = visibles[activeIndex];
      if (item) elegir(item);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cerrar(true);
    } else if (event.key === 'Tab') {
      cerrar();
    }
  };

  const subtitulo = (item: InventarioItem) =>
    [item.codigo, item.local_nombre, showStock ? item.categoria_nombre : item.unidad_medida].filter(Boolean).join(' · ');

  const sinResultados = !loading && !error && visibles.length === 0 && !hasMore;

  const dropdown = open && coords && portalTarget
    ? createPortal(
      <div
        ref={dropdownRef}
        className={`${selectStyles.selectDropdown} ${styles.dropdown}`}
        data-placement={coords.placement}
        onScroll={handleScroll}
        style={{
          position: 'fixed',
          top: coords.top ?? 'auto',
          bottom: coords.bottom ?? 'auto',
          left: coords.left,
          width: coords.width,
          maxHeight: coords.maxHeight,
          right: 'auto',
        }}
      >
        <div className={selectStyles.selectSearch}>
          <Search size={15} strokeWidth={1.8} aria-hidden="true" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
            onKeyDown={onSearchKeyDown}
            placeholder="Buscar por nombre o código…"
            aria-label="Buscar insumo"
            aria-controls={listboxId}
            aria-activedescendant={visibles[activeIndex] ? `${listboxId}-${visibles[activeIndex].id}` : undefined}
            autoComplete="off"
            autoFocus
          />
        </div>

        {showStock && visibles.length > 0 && (
          <div className={styles.header} aria-hidden="true">
            <span>Insumo</span>
            <span>Stock</span>
          </div>
        )}

        <div id={listboxId} role="listbox" aria-label={ariaLabel}>
          {visibles.map((item, index) => (
            <div
              key={`${item.id}-${item.local_id ?? ''}`}
              id={`${listboxId}-${item.id}`}
              role="option"
              aria-selected={index === activeIndex}
              data-active={index === activeIndex ? 'true' : undefined}
              className={`${selectStyles.selectOption} ${styles.option} ${index === activeIndex ? selectStyles.selectOptionHighlight : ''}`}
              onMouseEnter={() => setActiveIndex(index)}
              onMouseDown={(event) => { event.preventDefault(); elegir(item); }}
            >
              <span className={selectStyles.selectOptionText}>
                <span>{item.nombre}</span>
                <span className={selectStyles.selectOptionSubtitle}>{subtitulo(item)}</span>
              </span>
              {showStock && (
                <strong className={`${styles.stock} ${item.stock_actual <= 0 ? styles.stockEmpty : ''}`}>
                  {cantidadLabel(item.stock_actual)} {item.unidad_medida}
                </strong>
              )}
            </div>
          ))}
        </div>

        {loading && (
          <div className={styles.status} role="status">
            <Loader2 size={14} className={styles.spin} aria-hidden="true" />
            {items.length === 0 ? 'Cargando insumos…' : 'Cargando más…'}
          </div>
        )}
        {error && (
          <div className={styles.status} role="alert">
            {error}{' '}
            <button type="button" className={styles.retry} onMouseDown={(event) => { event.preventDefault(); void pedirPagina(items.length ? nextCursor ?? undefined : undefined); }}>
              Reintentar
            </button>
          </div>
        )}
        {sinResultados && (
          <div className={selectStyles.selectEmpty}>
            {busqueda ? `Sin insumos que coincidan con “${busqueda}”` : 'No hay insumos disponibles'}
          </div>
        )}
      </div>,
      portalTarget,
    )
    : null;

  const textoTrigger = disabled && disabledHint ? disabledHint : selectedLabel || placeholder;

  return (
    <div
      ref={rootRef}
      className={`${selectStyles.customSelect} ${hasError ? selectStyles.inputError : ''} ${open ? selectStyles.customSelectOpen : ''} ${disabled ? styles.disabled : ''}`}
    >
      <div
        ref={triggerRef}
        id={id}
        className={`${selectStyles.customSelectTrigger} ${compact ? selectStyles.customSelectCompact : ''}`}
        tabIndex={disabled ? -1 : 0}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        aria-invalid={hasError || undefined}
        onMouseDown={(event) => {
          if (disabled) return;
          event.preventDefault();
          setOpen((actual) => !actual);
        }}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className={styles.triggerText}>
          <span className={selectedLabel && !disabled ? selectStyles.customSelectValue : selectStyles.customSelectPlaceholder}>
            {textoTrigger}
          </span>
          {selectedLabel && selectedSubtitle && !disabled && (
            <span className={selectStyles.selectOptionSubtitle}>{selectedSubtitle}</span>
          )}
        </span>
        <span className={`${selectStyles.customSelectArrow} ${open ? selectStyles.customSelectArrowOpen : ''}`}>
          <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
            <path d="M5 6L0 0H10L5 6Z" fill="currentColor" />
          </svg>
        </span>
      </div>
      {dropdown}
    </div>
  );
}
