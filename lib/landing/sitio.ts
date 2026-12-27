/** Datos públicos del negocio que usa el landing. Cambiar aquí redes, direcciones o el crédito del pie. */

export const REDES = {
  instagram: { usuario: '@atrevidafit.official', url: 'https://www.instagram.com/atrevidafit.official/' },
  tiktok: { usuario: '@atrevida.fit', url: 'https://www.tiktok.com/@atrevida.fit' },
} as const;

export const TELEFONO_VISIBLE = '774 11855';

export interface SucursalPublica {
  /** Nombre tal como lo guarda el backend (`/bd/locales`). */
  id: string;
  nombre: string;
  direccion: string;
  mapa: string;
  sabado: string;
}

export const SUCURSALES_PUBLICAS: readonly SucursalPublica[] = [
  {
    id: 'PASEO ARANJUEZ',
    nombre: 'Paseo Aranjuez',
    direccion: 'Torre 2, quinto piso, of. 510',
    mapa: 'https://maps.app.goo.gl/pjDPbgt2dLWVXuGB7',
    sabado: '8:00 a 18:00',
  },
  {
    id: 'SAN MARTIN',
    nombre: 'San Martín',
    direccion: 'Entre Bolívar casi Heroínas #123, edificio Raquel, quinto piso, of. 5A',
    mapa: 'https://maps.app.goo.gl/UT8oWTiKcKgCojs46',
    sabado: '8:00 a 15:00',
  },
];

/** Crédito del pie: quién hizo el sitio. */
export const HECHO_POR = {
  nombre: 'Slash',
  url: 'https://www.instagram.com/slash.bo/',
  texto: 'Software, webs y apps a la medida de tu visión',
} as const;
