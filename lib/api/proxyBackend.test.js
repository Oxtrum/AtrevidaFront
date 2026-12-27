import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { GET as disponibilidad } from '@/app/api/disponibilidad/route';

const fetchOriginal = globalThis.fetch;
let llamadas = [];
let respuesta = { status: 200, body: {} };

beforeEach(() => {
  llamadas = [];
  respuesta = { status: 200, body: {} };
  globalThis.fetch = async (url, init = {}) => {
    llamadas.push({ url: new URL(url), metodo: init.method ?? 'GET', auth: new Headers(init.headers).get('Authorization') });
    return Response.json(respuesta.body, { status: respuesta.status });
  };
});
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

describe('horas ocupadas del calendario público', () => {
  const pedir = (consulta) => disponibilidad(new NextRequest(`http://sitio.test/api/disponibilidad?${consulta}`));
  const rango = 'local=SAN+MARTIN&desde=2026-05-01&hasta=2026-05-31';

  test('usa el endpoint público del backend, nunca el listado de reservas', async () => {
    await pedir(rango);
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].url.pathname).toBe('/bd/disponibilidad');
    expect(Object.fromEntries(llamadas[0].url.searchParams)).toEqual({
      local: 'SAN MARTIN',
      fecha_desde: '2026-05-01',
      fecha_hasta: '2026-05-31',
    });
  });

  test('entrega solo fecha, horas y tipo aunque el backend mandara algo más', async () => {
    const fila = { fecha: '2026-05-23', hora_desde: '15:00', hora_hasta: '16:00', cliente: 'Maria', numero_telefono: '70011223' };
    respuesta.body = { data: { ocupados: [{ ...fila, tipo: 'M' }, { ...fila, tipo: 'B' }] } };
    const res = await pedir(rango);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ocupados: [
        { fecha: '2026-05-23', desde: '15:00', hasta: '16:00', tipo: 'M' },
        { fecha: '2026-05-23', desde: '15:00', hasta: '16:00', tipo: 'B' },
      ],
    });
  });

  test('avisa el fallo en vez de mostrar todo libre', async () => {
    respuesta.status = 401;
    expect((await pedir(rango)).status).toBe(502);
  });

  test('rechaza rangos inválidos sin llamar al backend', async () => {
    expect((await pedir('local=SAN+MARTIN&desde=2026-05-31&hasta=2026-05-01')).status).toBe(400);
    expect((await pedir('local=SAN+MARTIN&desde=2026-01-01&hasta=2026-12-31')).status).toBe(400);
    expect(llamadas).toHaveLength(0);
  });
});

const raiz = join(import.meta.dir, '../../app/api');
const proxies = [
  ...readdirSync(join(raiz, 'bd'), { recursive: true }).map((ruta) => join(raiz, 'bd', String(ruta))),
  join(raiz, 'reservas/route.ts'),
].filter((ruta) => ruta.endsWith('route.ts'));

describe('proxies hacia el backend', () => {
  for (const ruta of proxies) {
    const nombre = ruta.slice(raiz.length).replaceAll('\\', '/');
    test(`${nombre} reenvía el token de quien llama y no inventa uno`, async () => {
      const modulo = await import(ruta);
      for (const metodo of ['GET', 'POST', 'PATCH', 'DELETE'].filter((m) => modulo[m])) {
        // La reserva pública se envía sin sesión: el backend la valida con Turnstile.
        if (metodo === 'POST' && nombre.endsWith('reservas/route.ts')) continue;
        for (const auth of ['Bearer abc', null]) {
          llamadas = [];
          const res = await modulo[metodo](
            new NextRequest('http://sitio.test/api?local=X&fecha_desde=2026-05-01&fecha_hasta=2026-05-02', {
              method: metodo,
              headers: auth ? { Authorization: auth } : {},
              ...(metodo !== 'GET' && metodo !== 'DELETE' && { body: '{}' }),
            }),
            { params: Promise.resolve({ id: '1' }) },
          );
          expect(res.status).toBe(200);
          expect(llamadas.map((l) => [l.metodo, l.auth])).toEqual([[metodo, auth]]);
        }
      }
    });
  }
});
