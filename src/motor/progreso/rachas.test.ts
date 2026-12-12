import { describe, expect, it } from 'vitest';
import { sumarDias } from './fechas';
import { diasConRegistroDe, rachaDeRegistro, rachaDeSemanas, semanasDeSesiones, type SemanaDeSesiones } from './rachas';
import type { DiaRegistrado } from './tipos';

// Viernes 11 de diciembre de 2026.
const HOY = '2026-12-11';
const hace = (dias: number): string => sumarDias(HOY, -dias);
const dias = (...atras: number[]): string[] => atras.map(hace);

describe('racha de registro', () => {
  it('sin registros no hay racha', () => {
    expect(rachaDeRegistro([], HOY)).toEqual({ actual: 0, desde: null, perdonados: 0, pendiente: false, mejor: 0 });
  });

  it('cuenta los días seguidos hasta hoy', () => {
    expect(rachaDeRegistro(dias(3, 2, 1, 0), HOY)).toEqual({ actual: 4, desde: hace(3), perdonados: 0, pendiente: false, mejor: 4 });
  });

  it('si hoy aún no hay registro, la racha sigue viva hasta ayer', () => {
    expect(rachaDeRegistro(dias(3, 2, 1), HOY)).toEqual({ actual: 3, desde: hace(3), perdonados: 0, pendiente: true, mejor: 3 });
  });

  it('un día en blanco aislado no rompe la racha, pero no suma', () => {
    // Falta hace 2 días.
    expect(rachaDeRegistro(dias(5, 4, 3, 1, 0), HOY)).toEqual({ actual: 5, desde: hace(5), perdonados: 1, pendiente: false, mejor: 5 });
  });

  it('dos días en blanco seguidos sí la cierran', () => {
    // Faltan hace 3 y hace 2.
    expect(rachaDeRegistro(dias(6, 5, 4, 1, 0), HOY)).toEqual({ actual: 2, desde: hace(1), perdonados: 0, pendiente: false, mejor: 3 });
  });

  it('solo se perdona un día en blanco cada siete', () => {
    // Faltan hace 2 y hace 5: tres días entre uno y otro.
    const r = rachaDeRegistro(dias(8, 7, 6, 4, 3, 1, 0), HOY);
    expect(r).toEqual({ actual: 2, desde: hace(1), perdonados: 0, pendiente: false, mejor: 5 });
  });

  it('con siete días entre uno y otro se perdonan los dos', () => {
    // Faltan hace 2 y hace 9.
    const r = rachaDeRegistro(dias(11, 10, 8, 7, 6, 5, 4, 3, 1, 0), HOY);
    expect(r).toEqual({ actual: 10, desde: hace(11), perdonados: 2, pendiente: false, mejor: 10 });
  });

  it('ayer en blanco y hoy todavía sin registro: sigue viva a la espera de hoy', () => {
    expect(rachaDeRegistro(dias(4, 3, 2), HOY)).toEqual({ actual: 3, desde: hace(4), perdonados: 0, pendiente: true, mejor: 3 });
  });

  it('ayer y anteayer en blanco: la racha se ha cerrado, sin más', () => {
    expect(rachaDeRegistro(dias(5, 4, 3), HOY)).toEqual({ actual: 0, desde: null, perdonados: 0, pendiente: false, mejor: 3 });
  });

  it('ayer en blanco con un perdón reciente ya gastado: cerrada', () => {
    // Faltó hace 4 (perdonado); ayer vuelve a faltar, solo tres días después.
    expect(rachaDeRegistro(dias(6, 5, 3, 2), HOY)).toMatchObject({ actual: 0, mejor: 4 });
  });

  it('las fechas repetidas, desordenadas o futuras no cambian nada', () => {
    const r = rachaDeRegistro([hace(0), hace(2), hace(1), hace(1), sumarDias(HOY, 1)], HOY);
    expect(r).toEqual({ actual: 3, desde: hace(2), perdonados: 0, pendiente: false, mejor: 3 });
  });

  it('guarda la mejor marca aunque la racha actual sea corta', () => {
    const r = rachaDeRegistro([...dias(30, 29, 28, 27, 26, 25), ...dias(1, 0)], HOY);
    expect(r.actual).toBe(2);
    expect(r.mejor).toBe(6);
  });

  it('rechaza fechas que no existen', () => {
    expect(() => rachaDeRegistro(['2026-02-30'], HOY)).toThrow(RangeError);
  });
});

describe('días con registro', () => {
  const dia = (fecha: string, cambios: Partial<DiaRegistrado> = {}): DiaRegistrado => ({
    fecha,
    objetivo: null,
    comidasPrevistas: 0,
    comidas: [],
    aguaMl: 0,
    aguaObjetivoMl: null,
    sesion: { prevista: false, hecha: false },
    ...cambios,
  });

  it('cuenta una comida, agua, una sesión hecha o decir que hoy no se sigue el plan', () => {
    const lista = [
      dia(hace(5), { comidas: [{ estado: 'saltada', consumido: { kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 } }] }),
      dia(hace(4), { aguaMl: 250 }),
      dia(hace(3), { sesion: { prevista: true, hecha: true } }),
      dia(hace(2), { saltado: true }),
      dia(hace(1), { sesion: { prevista: true, hecha: false } }),
      dia(hace(0)),
    ];
    expect(diasConRegistroDe(lista)).toEqual(dias(5, 4, 3, 2));
  });
});

describe('racha de semanas', () => {
  // Lunes de esta semana: 7 de diciembre de 2026.
  const lunes = (semanasAtras: number): string => sumarDias('2026-12-07', -7 * semanasAtras);
  const semana = (semanasAtras: number, hechas: number, previstas = 3): SemanaDeSesiones => ({ lunes: lunes(semanasAtras), previstas, hechas });

  it('sin semanas no hay racha', () => {
    expect(rachaDeSemanas([], HOY)).toEqual({ actual: 0, desde: null, perdonados: 0, pendiente: false, mejor: 0 });
  });

  it('cuenta las semanas con todas las sesiones previstas hechas', () => {
    const r = rachaDeSemanas([semana(3, 3), semana(2, 3), semana(1, 4)], HOY);
    expect(r).toEqual({ actual: 3, desde: lunes(3), perdonados: 0, pendiente: true, mejor: 3 });
  });

  it('la semana en curso no rompe mientras no termine, y suma en cuanto se completa', () => {
    expect(rachaDeSemanas([semana(2, 3), semana(1, 3), semana(0, 1)], HOY)).toMatchObject({ actual: 2, pendiente: true });
    expect(rachaDeSemanas([semana(2, 3), semana(1, 3), semana(0, 3)], HOY)).toMatchObject({ actual: 3, pendiente: false });
  });

  it('una semana incompleta aislada no rompe la racha, pero no suma', () => {
    const r = rachaDeSemanas([semana(4, 3), semana(3, 3), semana(2, 2), semana(1, 3)], HOY);
    expect(r).toEqual({ actual: 3, desde: lunes(4), perdonados: 1, pendiente: true, mejor: 3 });
  });

  it('dos semanas incompletas seguidas sí la cierran', () => {
    const r = rachaDeSemanas([semana(5, 3), semana(4, 3), semana(3, 0), semana(2, 1), semana(1, 3)], HOY);
    expect(r).toMatchObject({ actual: 1, desde: lunes(1), mejor: 2 });
  });

  it('solo se perdona una semana incompleta cada cuatro', () => {
    // Incompletas la de hace 2 y la de hace 4: solo dos semanas entre una y otra.
    const r = rachaDeSemanas([semana(6, 3), semana(5, 3), semana(4, 1), semana(3, 3), semana(2, 1), semana(1, 3)], HOY);
    expect(r).toMatchObject({ actual: 1, desde: lunes(1), perdonados: 0, mejor: 3 });
  });

  it('las semanas sin sesiones previstas (viaje, enfermedad) ni suman ni rompen', () => {
    const r = rachaDeSemanas([semana(4, 3), semana(3, 3), semana(2, 0, 0), semana(1, 3)], HOY);
    expect(r).toEqual({ actual: 3, desde: lunes(4), perdonados: 0, pendiente: true, mejor: 3 });
    // Tampoco las que no vienen en la lista.
    expect(rachaDeSemanas([semana(4, 3), semana(3, 3), semana(1, 3)], HOY)).toMatchObject({ actual: 3, perdonados: 0 });
  });

  it('la semana pasada incompleta: sigue viva a la espera de esta', () => {
    expect(rachaDeSemanas([semana(3, 3), semana(2, 3), semana(1, 1)], HOY)).toEqual({ actual: 2, desde: lunes(3), perdonados: 0, pendiente: true, mejor: 2 });
  });

  it('las dos últimas incompletas: cerrada', () => {
    expect(rachaDeSemanas([semana(3, 3), semana(2, 1), semana(1, 1)], HOY)).toEqual({ actual: 0, desde: null, perdonados: 0, pendiente: false, mejor: 1 });
  });

  it('vale cualquier día de la semana como referencia y se ignoran las semanas futuras', () => {
    const r = rachaDeSemanas(
      [
        { lunes: '2026-11-26', previstas: 3, hechas: 3 }, // jueves de la semana del 23 de noviembre
        { lunes: '2026-12-05', previstas: 3, hechas: 3 }, // sábado de la semana del 30 de noviembre
        { lunes: '2026-12-14', previstas: 3, hechas: 3 },
      ],
      HOY,
    );
    expect(r).toEqual({ actual: 2, desde: '2026-11-23', perdonados: 0, pendiente: true, mejor: 2 });
  });
});

describe('semanas de sesiones a partir de los días', () => {
  it('agrupa por semana y cuenta previstas y hechas', () => {
    const dia = (fecha: string, prevista: boolean, hecha: boolean): DiaRegistrado => ({
      fecha,
      objetivo: null,
      comidasPrevistas: 0,
      comidas: [],
      aguaMl: 0,
      aguaObjetivoMl: null,
      sesion: { prevista, hecha },
    });
    const semanas = semanasDeSesiones([
      dia('2026-12-09', true, true),
      dia('2026-12-07', true, false),
      dia('2026-12-08', false, false),
      dia('2026-12-02', true, true),
      // Una sesión hecha en un día de descanso cuenta como prevista y hecha.
      dia('2026-12-03', false, true),
    ]);
    expect(semanas).toEqual([
      { lunes: '2026-11-30', previstas: 2, hechas: 2 },
      { lunes: '2026-12-07', previstas: 2, hechas: 1 },
    ]);
  });

  it('un descanso por enfermedad, dolor o viaje no es una sesión prevista: no rompe la racha de semanas (P8)', () => {
    const dia = (fecha: string, hecha: boolean, descansoPor?: 'enfermedad' | 'dolor' | 'viaje'): DiaRegistrado => ({
      fecha,
      objetivo: null,
      comidasPrevistas: 0,
      comidas: [],
      aguaMl: 0,
      aguaObjetivoMl: null,
      sesion: { prevista: true, hecha, ...(descansoPor !== undefined ? { descansoPor } : {}) },
    });
    const semanas = semanasDeSesiones([
      dia('2026-11-23', true),
      dia('2026-11-25', true),
      dia('2026-11-30', true),
      dia('2026-12-02', false, 'dolor'),
      dia('2026-12-07', true),
      dia('2026-12-09', false, 'viaje'),
      dia('2026-12-10', true),
    ]);
    expect(semanas.map((s) => [s.previstas, s.hechas])).toEqual([[2, 2], [1, 1], [2, 2]]);
    expect(rachaDeSemanas(semanas, HOY)).toMatchObject({ actual: 3, perdonados: 0 });
  });
});
