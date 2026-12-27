const EVENTO = 'atrevida:cotizar';

/** Manda un servicio a la sección de reserva de la misma página. */
export function elegirParaCotizar(nombre: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENTO, { detail: nombre }));
}

export function alElegirParaCotizar(accion: (nombre: string) => void) {
  const oir = (e: Event) => accion((e as CustomEvent<string>).detail);
  window.addEventListener(EVENTO, oir);
  return () => window.removeEventListener(EVENTO, oir);
}
