export interface VideoTikTok {
  id: string;
  titulo: string;
  portada: string;
  posicion?: string;
}

/**
 * Videos de https://www.tiktok.com/@atrevida.fit. El id es el número final del enlace del video.
 * Se reproducen con el reproductor oficial de TikTok; aquí solo vive la portada.
 */
export const VIDEOS: readonly VideoTikTok[] = [
  { id: '7723686209939066113', titulo: 'Ampliamos nuestro espacio', portada: '/landing/tiktok-nuevo-espacio.webp' },
  { id: '7722519794473307398', titulo: 'Nuevos equipos y ambientes', portada: '/landing/tiktok-nuevos-equipos.webp' },
  { id: '7700807431642746130', titulo: 'Conoce las dos sucursales', portada: '/landing/entrada-neon.webp' },
  { id: '7665502164369968405', titulo: 'Así se entrena en la E-Pulse Bike', portada: '/landing/e-pulse-bike.webp', posicion: '38% center' },
  { id: '7716582612101516564', titulo: 'Tu evaluación, paso a paso', portada: '/landing/tiktok-evaluacion.webp' },
  { id: '7682090929234136340', titulo: 'Los resultados están en el proceso', portada: '/landing/radiofrecuencia-sesion.webp' },
  { id: '7686868164193455380', titulo: 'El combo perfecto para ti', portada: '/landing/vacumterapia.webp' },
];

export const urlReproductor = (id: string) =>
  `https://www.tiktok.com/player/v1/${id}?autoplay=1&rel=0&music_info=0&description=0`;
