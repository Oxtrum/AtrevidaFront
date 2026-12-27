import { PIEZAS } from '@/lib/landing/estrella';

/** Estrella de Atrevida en SVG, con el mismo trazo que la versión 3D. */
export function Estrella({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="240 275 725 690" aria-hidden="true">
      {PIEZAS.map((p) => (
        <polygon key={p.id} points={p.puntos.map((n) => n.join(',')).join(' ')} fill={p.color} />
      ))}
    </svg>
  );
}

export function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5.2" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.68c.27 0 .53.04.77.12V9.68a5.76 5.76 0 0 0-.77-.05A5.68 5.68 0 1 0 15.54 15.3V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.29 4.29 0 0 1-3.24-1.48Z" />
    </svg>
  );
}
