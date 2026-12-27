import type { Metadata } from 'next';
import { absoluteUrl } from '@/lib/seo';
import PaginaReserva from '@/components/Landing/PaginaReserva';

export const metadata: Metadata = {
  title: 'Crear reserva de tratamiento estetico',
  description:
    'Arma tu cotizacion en AtrevidaFit: tratamiento, sucursal, dia y hora libre. Se envia por WhatsApp y el equipo te confirma.',
  alternates: {
    canonical: '/reservas/crear',
  },
  openGraph: {
    title: 'Crear reserva de tratamiento estetico | AtrevidaFit',
    description:
      'Solicita tu cita en AtrevidaFit Cochabamba y recibe confirmacion del equipo.',
    url: '/reservas/crear',
    images: [
      {
        url: absoluteUrl('/reserva.jpg'),
        width: 1200,
        height: 800,
        alt: 'Formulario de reservas AtrevidaFit',
      },
    ],
  },
};

export default function CrearReservaPage() {
  return <PaginaReserva />;
}
