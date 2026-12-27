import { ArrowUpRight } from 'lucide-react';
import { WhatsappIcon } from '@/components/icons/WhatsappIcon';
import { REDES, SUCURSALES_PUBLICAS, TELEFONO_VISIBLE } from '@/lib/landing/sitio';
import { buildBusinessWhatsappUrl } from '@/lib/utils/whatsapp';
import { InstagramIcon, TikTokIcon } from './Logo';
import base from './base.module.css';
import styles from './Contacto.module.css';

const CANALES = [
  { nombre: 'WhatsApp', valor: TELEFONO_VISIBLE, url: buildBusinessWhatsappUrl('Hola Atrevida Fit, quisiera más información.') ?? '#', Icono: WhatsappIcon },
  { nombre: 'Instagram', valor: REDES.instagram.usuario, url: REDES.instagram.url, Icono: InstagramIcon },
  { nombre: 'TikTok', valor: REDES.tiktok.usuario, url: REDES.tiktok.url, Icono: TikTokIcon },
];

export default function Contacto() {
  return (
    <section className={`${base.seccion} ${styles.contacto}`} id="contacto">
      <h2 className={base.titulo} data-titulo>Dos puntos en Cochabamba.</h2>
      <div className={styles.sucursales} data-sube>
        {SUCURSALES_PUBLICAS.map((s) => (
          <a key={s.id} href={s.mapa} target="_blank" rel="noopener noreferrer" className={styles.sucursal}>
            <h3>{s.nombre}</h3>
            <ArrowUpRight className={styles.flecha} aria-hidden="true" />
            <p>{s.direccion}</p>
            <dl>
              <div><dt>Lunes a viernes</dt><dd>8:00 a 20:00</dd></div>
              <div><dt>Sábado</dt><dd>{s.sabado}</dd></div>
            </dl>
            <span className={styles.ruta}>Cómo llegar</span>
          </a>
        ))}
      </div>
      <ul className={styles.canales}>
        {CANALES.map(({ nombre, valor, url, Icono }) => (
          <li key={nombre}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <Icono className={styles.icono} /><span>{nombre}</span><strong>{valor}</strong>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
