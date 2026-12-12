import { describe, expect, it } from 'vitest';
import { diaSiguiente, leerDuracionEnMinutos, leerMomento, relojDespues } from './fechas';

describe('leerMomento: ISO 8601', () => {
  it('lee fecha, hora y desfase', () => {
    expect(leerMomento('2026-12-08T07:31:00+01:00')).toEqual({
      fecha: '2026-12-08',
      hora: '07:31',
      minutosAbsolutos: Date.UTC(2026, 11, 8, 6, 31) / 60_000,
    });
  });

  it('conserva el día y la hora escritos aunque el desfase cruce la medianoche', () => {
    const momento = leerMomento('2026-12-08T00:20:00+01:00');
    expect(momento?.fecha).toBe('2026-12-08');
    expect(momento?.hora).toBe('00:20');
    expect(momento?.minutosAbsolutos).toBe(Date.UTC(2026, 11, 7, 23, 20) / 60_000);
  });

  it('admite Z, desfase sin dos puntos, segundos con decimales y espacio en vez de T', () => {
    expect(leerMomento('2026-12-08T06:31:00Z')?.minutosAbsolutos).toBe(Date.UTC(2026, 11, 8, 6, 31) / 60_000);
    expect(leerMomento('2026-12-08T07:31:00+0100')?.minutosAbsolutos).toBe(Date.UTC(2026, 11, 8, 6, 31) / 60_000);
    expect(leerMomento('2026-07-08 07:31:12.345+02:00')?.hora).toBe('07:31');
    expect(leerMomento('2026-12-08T07:31')?.hora).toBe('07:31');
  });

  it('lee una fecha sin hora', () => {
    expect(leerMomento('2026-12-08')).toEqual({ fecha: '2026-12-08', hora: null, minutosAbsolutos: Date.UTC(2026, 11, 8) / 60_000 });
  });

  it('rechaza días y horas que no existen', () => {
    expect(leerMomento('2026-02-30')).toBeNull();
    expect(leerMomento('2026-13-01T10:00:00+01:00')).toBeNull();
    expect(leerMomento('2026-12-08T24:10:00+01:00')).toBeNull();
    expect(leerMomento('2026-12-08T10:61:00')).toBeNull();
    expect(leerMomento('1899-12-08')).toBeNull();
  });

  it('acepta el 29 de febrero solo en año bisiesto', () => {
    expect(leerMomento('2028-02-29')?.fecha).toBe('2028-02-29');
    expect(leerMomento('2027-02-29')).toBeNull();
  });
});

describe('leerMomento: formatos del iPhone en español e inglés', () => {
  it('lee fechas numéricas con el día primero', () => {
    expect(leerMomento('8/12/2026 7:31')).toMatchObject({ fecha: '2026-12-08', hora: '07:31' });
    expect(leerMomento('08/12/26, 07:31')).toMatchObject({ fecha: '2026-12-08', hora: '07:31' });
    expect(leerMomento('8-12-2026')).toMatchObject({ fecha: '2026-12-08', hora: null });
  });

  it('lee fechas con el nombre del mes', () => {
    expect(leerMomento('8 dic 2026, 7:31')).toMatchObject({ fecha: '2026-12-08', hora: '07:31' });
    expect(leerMomento('8 de diciembre de 2026 a las 7:31')).toMatchObject({ fecha: '2026-12-08', hora: '07:31' });
    expect(leerMomento('martes, 8 de diciembre de 2026')).toMatchObject({ fecha: '2026-12-08', hora: null });
    expect(leerMomento('3 sept 2026, 23:05')).toMatchObject({ fecha: '2026-09-03', hora: '23:05' });
  });

  it('lee el formato inglés con a. m. y p. m.', () => {
    expect(leerMomento('Dec 8, 2026 at 7:31 PM')).toMatchObject({ fecha: '2026-12-08', hora: '19:31' });
    expect(leerMomento('Dec 8, 2026 at 12:05 AM')).toMatchObject({ fecha: '2026-12-08', hora: '00:05' });
    expect(leerMomento('8 dic 2026, 7:31 p. m.')).toMatchObject({ fecha: '2026-12-08', hora: '19:31' });
  });

  it('devuelve null con texto que no es una fecha', () => {
    expect(leerMomento('')).toBeNull();
    expect(leerMomento('ayer')).toBeNull();
    expect(leerMomento('72,5')).toBeNull();
    expect(leerMomento('48:10')).toBeNull();
    expect(leerMomento('31/2/2026')).toBeNull();
    expect(leerMomento('8 dic 2026, 25:00')).toBeNull();
  });
});

describe('diaSiguiente y relojDespues', () => {
  it('pasan de mes y de año', () => {
    expect(diaSiguiente('2026-12-31')).toBe('2027-01-01');
    expect(diaSiguiente('2028-02-28')).toBe('2028-02-29');
  });

  it('suman minutos a la hora escrita', () => {
    const momento = leerMomento('2026-12-07T23:40:00+01:00');
    expect(momento && relojDespues(momento, 445)).toEqual({ fecha: '2026-12-08', hora: 7 });
  });
});

describe('leerDuracionEnMinutos', () => {
  it('lee minutos sueltos, relojes y textos con unidades', () => {
    expect(leerDuracionEnMinutos('48')).toBe(48);
    expect(leerDuracionEnMinutos('48,5')).toBe(48.5);
    expect(leerDuracionEnMinutos('48:30')).toBe(48.5);
    expect(leerDuracionEnMinutos('1:02:30')).toBe(62.5);
    expect(leerDuracionEnMinutos('1 h 5 min')).toBe(65);
    expect(leerDuracionEnMinutos('1 hora y 5 minutos')).toBe(65);
    expect(leerDuracionEnMinutos('48 min')).toBe(48);
    expect(leerDuracionEnMinutos('2 h')).toBe(120);
  });

  it('devuelve null si no se entiende', () => {
    expect(leerDuracionEnMinutos('')).toBeNull();
    expect(leerDuracionEnMinutos('un rato')).toBeNull();
    expect(leerDuracionEnMinutos('48:75')).toBeNull();
  });
});
