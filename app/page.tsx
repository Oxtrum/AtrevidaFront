import base from "@/components/Landing/base.module.css";
import Cabecera from "@/components/Landing/Cabecera";
import Contacto from "@/components/Landing/Contacto";
import Franjas from "@/components/Landing/Franjas";
import Movimiento from "@/components/Landing/Movimiento";
import Nosotras from "@/components/Landing/Nosotras";
import Pie from "@/components/Landing/Pie";
import Portada from "@/components/Landing/Portada";
import Reserva from "@/components/Landing/Reserva";
import Servicios from "@/components/Landing/Servicios";
import Videos from "@/components/Landing/Videos";
import { REDES } from "@/lib/landing/sitio";
import { absoluteUrl, siteName } from "@/lib/seo";

export default function Home() {
  const localBusinessSchema = {
    "@context": "https://schema.org",
    "@type": "HealthAndBeautyBusiness",
    name: siteName,
    url: absoluteUrl("/"),
    image: absoluteUrl("/reserva.jpg"),
    logo: absoluteUrl("/Logo.PNG"),
    telephone: "77411855",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Cochabamba",
      addressCountry: "BO",
    },
    areaServed: "Cochabamba, Bolivia",
    sameAs: [REDES.instagram.url, REDES.tiktok.url],
    makesOffer: [
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "Tratamientos corporales y faciales",
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
      />
      <div className={base.raiz}>
        <Cabecera />
        <main>
          <Portada />
          <Servicios />
          <Nosotras />
          <Videos />
          <Franjas />
          <Reserva />
          <Contacto />
        </main>
        <Pie />
        <Movimiento />
      </div>
    </>
  );
}
