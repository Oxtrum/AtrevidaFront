import { describe, expect, test } from 'bun:test';
import {
  ahoraEnBolivia,
  celdasDelMes,
  claveServicio,
  estadoDelDia,
  horasDelDia,
  mensajeCotizacion,
  sinSesiones,
} from './cotizacion';

const base = {
  local: 'SAN MARTIN',
  fecha: '2027-01-06', // miércoles
  ahora: { fecha: '2027-01-04', minutos: 600 },
  ocupados: [],
  capacidades: { M: 1, B: 1 },
  necesidad: { M: 60 },
};
const estado = (params, hora) => horasDelDia({ ...base, ...params }).find((h) => h.hora === hora)?.estado;

describe('horas que se pueden pedir', () => {
  const ocupados = [{ fecha: '2027-01-06', desde: '10:00:00', hasta: '11:00:00', tipo: 'M' }];

  test('bloquea lo agendado y también el inicio que no alcanza a terminar antes', () => {
    expect(estado({ ocupados }, '10:00')).toBe('ocupada');
    expect(estado({ ocupados }, '10:30')).toBe('ocupada');
    expect(estado({ ocupados }, '09:30')).toBe('ocupada');
    expect(estado({ ocupados }, '09:00')).toBe('libre');
    expect(estado({ ocupados }, '11:00')).toBe('libre');
  });
  test('con otro ambiente libre la hora sigue disponible', () => {
    expect(estado({ ocupados, capacidades: { M: 2, B: 1 } }, '10:00')).toBe('libre');
  });
  test('una camilla ocupada no bloquea la bicicleta, pero pedir ambas sí', () => {
    expect(estado({ ocupados, necesidad: { B: 30 } }, '10:00')).toBe('libre');
    expect(estado({ ocupados, necesidad: { B: 30, M: 30 } }, '10:00')).toBe('ocupada');
  });
  test('una reserva que no cae justo en la media hora ocupa los bloques que toca', () => {
    const corridos = [{ fecha: '2027-01-06', desde: '10:15', hasta: '10:50', tipo: 'M' }];
    expect(estado({ ocupados: corridos, necesidad: { M: 30 } }, '10:00')).toBe('ocupada');
    expect(estado({ ocupados: corridos, necesidad: { M: 30 } }, '10:30')).toBe('ocupada');
    expect(estado({ ocupados: corridos, necesidad: { M: 30 } }, '11:00')).toBe('libre');
  });
  test('sin capacidad conocida no inventa horarios llenos', () => {
    expect(estado({ ocupados, capacidades: { M: null, B: null } }, '10:00')).toBe('libre');
  });
  test('hoy no deja elegir horas que ya pasaron', () => {
    const ahora = { fecha: '2027-01-06', minutos: 10 * 60 + 5 };
    expect(estado({ ahora }, '10:00')).toBe('pasada');
    expect(estado({ ahora }, '10:30')).toBe('libre');
  });
  test('respeta el cierre de los sábados por sucursal', () => {
    const sabado = { ...base, fecha: '2027-01-09' };
    expect(horasDelDia(sabado).at(-1).hora).toBe('14:30');
    expect(horasDelDia({ ...sabado, local: 'PASEO ARANJUEZ' }).at(-1).hora).toBe('17:30');
  });
});

describe('días del calendario', () => {
  test('domingo cerrado, ayer pasado, día sin cupos lleno', () => {
    expect(estadoDelDia({ ...base, fecha: '2027-01-10' })).toBe('cerrado');
    expect(estadoDelDia({ ...base, fecha: '2027-01-02' })).toBe('pasado');
    const lleno = [{ fecha: '2027-01-06', desde: '08:00', hasta: '20:00', tipo: 'M' }];
    expect(estadoDelDia({ ...base, ocupados: lleno })).toBe('lleno');
    expect(estadoDelDia(base)).toBe('libre');
  });
  test('avisa cuando quedan pocos cupos', () => {
    const casi = [{ fecha: '2027-01-06', desde: '08:00', hasta: '18:00', tipo: 'M' }];
    expect(estadoDelDia({ ...base, ocupados: casi })).toBe('pocos');
  });
  test('enero de 2027 empieza en viernes', () => {
    const celdas = celdasDelMes(2027, 0);
    expect(celdas.indexOf('2027-01-01')).toBe(4);
    expect(celdas.at(-1)).toBe('2027-01-31');
  });
  test('usa la hora de Bolivia', () => {
    expect(ahoraEnBolivia(new Date('2027-01-05T02:30:00Z'))).toEqual({ fecha: '2027-01-04', minutos: 22 * 60 + 30 });
  });
});

describe('mensaje de WhatsApp', () => {
  test('lleva todo lo elegido y ningún precio', () => {
    const texto = mensajeCotizacion({
      sucursal: 'San Martín', servicios: ['Maderoterapia', 'Lipo láser'], fecha: '2027-01-09', hora: '10:30', nombre: ' Ana ', nota: '',
    });
    expect(texto).toContain('soy Ana.');
    expect(texto).toContain('• Maderoterapia\n• Lipo láser');
    expect(texto).toContain('Sucursal San Martín');
    expect(texto).toMatch(/sábado,? 9 de enero/);
    expect(texto).toContain('10:30');
    expect(texto).not.toMatch(/\bBs\b/);
  });
  test('normaliza nombres de servicios', () => {
    expect(claveServicio('Lipo láser')).toBe(claveServicio('Lipolaser'));
    expect(claveServicio('E-Pulse Bike')).toBe(claveServicio('E Pulse Bike'));
    expect(sinSesiones('Quemador de Grasa + Masaje (10 sesiones)')).toBe('Quemador de Grasa + Masaje');
    expect(sinSesiones('DMAE (1 sesión)')).toBe('DMAE');
  });
});
