/**
 * Las cinco piezas de la estrella de Atrevida, trazadas sobre `public/estrella.png` (lienzo de 1200 × 1200).
 * De aquí salen el logo en SVG y la estrella en 3D, así nunca se ven distintas.
 */
export type Punto = readonly [number, number];

export interface PiezaEstrella {
  id: 'amarilla' | 'morada' | 'celeste' | 'rosada' | 'naranja';
  color: string;
  puntos: readonly Punto[];
}

export const PIEZAS: readonly PiezaEstrella[] = [
  { id: 'amarilla', color: '#FFE200', puntos: [[631, 299], [707, 488], [857, 495], [921, 531], [676, 532], [634, 403], [547, 640], [429, 564], [514, 573]] },
  { id: 'morada', color: '#8A2387', puntos: [[630, 466], [657, 571], [948, 570], [779, 711], [818, 856], [803, 928], [727, 695], [837, 614], [583, 605]] },
  { id: 'celeste', color: '#009FE3', puntos: [[631, 630], [773, 632], [697, 681], [762, 951], [589, 843], [463, 925], [390, 934], [589, 789], [699, 869]] },
  { id: 'rosada', color: '#EC008C', puntos: [[621, 679], [663, 815], [589, 763], [352, 907], [402, 709], [286, 613], [255, 547], [453, 692], [410, 821]] },
  { id: 'naranja', color: '#F39200', puntos: [[584, 288], [543, 310], [474, 488], [257, 502], [487, 680], [467, 753], [563, 688], [358, 540], [492, 539]] },
];

export const CENTRO: Punto = [602, 640];
/** Unidades del trazo que equivalen a 1 en la escena 3D. */
export const ESCALA = 350;
