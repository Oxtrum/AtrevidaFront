import base from './base.module.css';
import Cabecera from './Cabecera';
import Contacto from './Contacto';
import Movimiento from './Movimiento';
import Pie from './Pie';
import Reserva from './Reserva';

/** Página /reservas: la misma cotización de la portada, sin el resto del landing. */
export default function PaginaReserva() {
  return (
    <div className={base.raiz}>
      <Cabecera />
      <main>
        <Reserva principal />
        <Contacto />
      </main>
      <Pie />
      <Movimiento />
    </div>
  );
}
