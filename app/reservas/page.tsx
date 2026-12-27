import type { Metadata } from 'next';
import { absoluteUrl, siteName } from '@/lib/seo';
import PaginaReserva from '@/components/Landing/PaginaReserva';

export const metadata: Metadata = {
  title: 'Cotiza tu cita de tratamiento estetico',
  description:
    'Elige tratamiento, sucursal, dia y hora libre en AtrevidaFit Cochabamba y envia tu cotizacion por WhatsApp. El equipo te confirma.',
  alternates: {
    canonical: '/reservas',
  },
  openGraph: {
    title: 'Cotiza tu cita de tratamiento estetico | AtrevidaFit',
    description:
      'Elige tratamiento, dia y hora libre, y envia tu cotizacion por WhatsApp al equipo de AtrevidaFit.',
    url: '/reservas',
    images: [
      {
        url: absoluteUrl('/reserva.jpg'),
        width: 1200,
        height: 800,
        alt: 'Reserva de tratamientos esteticos en AtrevidaFit',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Cotiza tu cita de tratamiento estetico | AtrevidaFit',
    description:
      'Elige tratamiento, dia y hora libre, y cotiza por WhatsApp con AtrevidaFit.',
    images: [absoluteUrl('/reserva.jpg')],
  },
};

export default function ReservasPage() {
  const reservationSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Cotiza tu cita de tratamiento estetico',
    url: absoluteUrl('/reservas'),
    isPartOf: {
      '@type': 'WebSite',
      name: siteName,
      url: absoluteUrl('/'),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(reservationSchema) }}
      />
      <PaginaReserva />
    </>
  );
}
