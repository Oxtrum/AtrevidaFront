export interface ServicioDestacado {
  id: string;
  nombre: string;
  descripcion: string;
  imagen: string;
  alt: string;
  posicion?: string;
  color: string;
}

/** Servicios con foto propia. El catálogo completo sale del backend (`useCatalogo`). Nunca llevan precio. */
export const SERVICIOS_DESTACADOS: readonly ServicioDestacado[] = [
  {
    id: 'maderoterapia',
    nombre: 'Maderoterapia',
    descripcion: 'Masaje con herramientas de madera que moldea, tonifica y ayuda a reducir la celulitis.',
    imagen: '/landing/maderoterapia.webp',
    alt: 'Especialista de Atrevida Fit preparando una sesión de maderoterapia',
    color: '#FFE600',
  },
  {
    id: 'lipolaser',
    nombre: 'Lipo láser',
    descripcion: 'Láser frío para trabajar la grasa localizada, sin cirugía.',
    imagen: '/landing/lipolaser.webp',
    alt: 'Sesión de lipo láser en el abdomen',
    color: '#14AEEF',
  },
  {
    id: 'e-pulse-bike',
    nombre: 'E-Pulse Bike',
    descripcion: 'Bicicleta con estimulación eléctrica e infrarrojo. Activa el músculo profundo sin impacto en las articulaciones.',
    imagen: '/landing/e-pulse-bike.webp',
    alt: 'Clienta entrenando dentro de la E-Pulse Bike',
    color: '#EC008C',
  },
  {
    id: 'ondas-rusas',
    nombre: 'Ondas rusas',
    descripcion: 'Electroestimulación que contrae los músculos profundos para dar firmeza y definición.',
    imagen: '/landing/ondas-rusas.webp',
    alt: 'Especialista colocando electrodos de ondas rusas',
    posicion: 'center 35%',
    color: '#F39200',
  },
  {
    id: 'vacumterapia',
    nombre: 'Vacumterapia',
    descripcion: 'Succión al vacío que activa el sistema linfático y ayuda con la retención de líquidos.',
    imagen: '/landing/vacumterapia.webp',
    alt: 'Especialista aplicando vacumterapia en el abdomen',
    posicion: 'center 40%',
    color: '#B23BAE',
  },
  {
    id: 'radiofrecuencia',
    nombre: 'Radiofrecuencia',
    descripcion: 'Calor controlado que estimula el colágeno y la elastina para una piel más firme.',
    imagen: '/landing/radiofrecuencia.webp',
    alt: 'Sesión de radiofrecuencia con vista a la ciudad de Cochabamba',
    color: '#EC008C',
  },
  {
    id: 'criolipolisis',
    nombre: 'Criolipólisis',
    descripcion: 'Frío controlado sobre la grasa localizada, sin cirugía ni reposo.',
    imagen: '/landing/criolipolisis.webp',
    alt: 'Clienta con los cabezales de criolipólisis',
    color: '#14AEEF',
  },
];
