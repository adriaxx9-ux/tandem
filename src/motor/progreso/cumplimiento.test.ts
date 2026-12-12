import { describe, expect, it } from 'vitest';
import { cumplimientoDelDia, resumenSemanal } from './cumplimiento';
import type { Cantidades, ComidaDelDia, DiaRegistrado, ObjetivoDelDia } from './tipos';

// Viernes 11 de diciembre de 2026; su semana va del lunes 7 al domingo 13.
const HOY = '2026-12-11';
const LUNES = '2026-12-07';
const MARTES = '2026-12-08';
const MIERCOLES = '2026-12-09';
const JUEVES = '2026-12-10';

const objetivo: ObjetivoDelDia = { kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 215, kcalMinimo: 1500 };

const cantidades = (kcal: number, proteinaG = 0, grasaG = 0, carbohidratosG = 0): Cantidades => ({ kcal, proteinaG, grasaG, carbohidratosG });
const comida = (kcal: number, estado: ComidaDelDia['estado'] = 'segun-plan', proteinaG = 0): ComidaDelDia => ({ estado, consumido: cantidades(kcal, proteinaG) });

function dia(fecha: string, cambios: Partial<DiaRegistrado> = {}): DiaRegistrado {
  return { fecha, objetivo, comidasPrevistas: 4, comidas: [], aguaMl: 0, aguaObjetivoMl: 2000, sesion: { prevista: false, hecha: false }, ...cambios };
}
/** Un día con las cuatro comidas del plan registradas, que suman `kcal`. */
const completo = (fecha: string, kcal: number, cambios: Partial<DiaRegistrado> = {}): DiaRegistrado =>
  dia(fecha, { comidas: [comida(kcal / 4, 'segun-plan', 30), comida(kcal / 4, 'segun-plan', 30), comida(kcal / 4, 'segun-plan', 30), comida(kcal / 4, 'segun-plan', 30)], ...cambios });

describe('cumplimiento del día', () => {
  it('porcentajes frente al objetivo', () => {
    const c = cumplimientoDelDia(
      dia(HOY, {
        comidas: [
          { estado: 'segun-plan', consumido: { kcal: 500, proteinaG: 30, grasaG: 15, carbohidratosG: 43 } },
          { estado: 'con-cambios', consumido: { kcal: 700, proteinaG: 45, grasaG: 15, carbohidratosG: 86 } },
        ],
        aguaMl: 1500,
      }),
      HOY,
    );
    expect(c.consumido).toEqual({ kcal: 1200, proteinaG: 75, grasaG: 30, carbohidratosG: 129 });
    expect(c.kcal).toEqual({ objetivo: 2000, real: 1200, pct: 60 });
    expect(c.proteinaG).toEqual({ objetivo: 150, real: 75, pct: 50 });
    expect(c.grasaG).toEqual({ objetivo: 60, real: 30, pct: 50 });
    expect(c.carbohidratosG).toEqual({ objetivo: 215, real: 129, pct: 60 });
    expect(c.agua).toEqual({ objetivo: 2000, real: 1500, pct: 75, cumplida: false });
    expect(c.comidas).toEqual({ previstas: 4, registradas: 2, saltadas: 0, fuera: 0, extras: 0, completo: false });
  });

  it('hoy, con comidas por registrar, está en curso: no se juzga', () => {
    const c = cumplimientoDelDia(dia(HOY, { comidas: [comida(400)] }), HOY);
    expect(c.cerrado).toBe(false);
    expect(c.estadoDeCalorias).toBe('en-curso');
    expect(c.faltanParaElMinimoKcal).toBe(0);
  });

  it('un día pasado con comidas sin registrar no se juzga: registro incompleto', () => {
    const c = cumplimientoDelDia(dia(JUEVES, { comidas: [comida(400)] }), HOY);
    expect(c.cerrado).toBe(true);
    expect(c.estadoDeCalorias).toBe('registro-incompleto');
    expect(c.faltanParaElMinimoKcal).toBe(0);
  });

  it('un día pasado sin nada apuntado es «sin registro»', () => {
    expect(cumplimientoDelDia(dia(JUEVES), HOY).estadoDeCalorias).toBe('sin-registro');
    expect(cumplimientoDelDia(dia(HOY), HOY).estadoDeCalorias).toBe('en-curso');
  });

  it('con el registro completo, el margen es del 10 %', () => {
    const estado = (kcal: number) => cumplimientoDelDia(completo(JUEVES, kcal), HOY).estadoDeCalorias;
    expect(estado(2000)).toBe('dentro');
    expect(estado(1800)).toBe('dentro');
    expect(estado(2200)).toBe('dentro');
    expect(estado(1790)).toBe('por-debajo');
    expect(estado(2210)).toBe('por-encima');
  });

  it('por debajo del mínimo calórico lo dice y cuánto falta', () => {
    const c = cumplimientoDelDia(completo(JUEVES, 1300), HOY);
    expect(c.estadoDeCalorias).toBe('bajo-el-minimo');
    expect(c.faltanParaElMinimoKcal).toBe(200);
  });

  it('las comidas saltadas cuentan como registradas y no suman', () => {
    const c = cumplimientoDelDia(dia(JUEVES, { comidas: [comida(600), comida(0, 'saltada'), comida(900, 'fuera'), comida(0, 'saltada')] }), HOY);
    expect(c.comidas).toMatchObject({ registradas: 4, saltadas: 2, fuera: 1, completo: true });
    // 1500 kcal: justo en el mínimo (no por debajo) y al 75 % del objetivo.
    expect(c.consumido.kcal).toBe(1500);
    expect(c.estadoDeCalorias).toBe('por-debajo');
  });

  it('los extras suman calorías pero no ocupan ninguna comida del plan', () => {
    const c = cumplimientoDelDia(dia(JUEVES, { comidas: [comida(500), comida(500), comida(500), comida(300, 'extra')] }), HOY);
    expect(c.comidas).toMatchObject({ registradas: 3, extras: 1, completo: false });
    expect(c.consumido.kcal).toBe(1800);
    expect(c.estadoDeCalorias).toBe('registro-incompleto');
  });

  it('con la posición de cada comida, dos registros de la misma cuentan una vez', () => {
    const c = cumplimientoDelDia(
      dia(JUEVES, { comidas: [{ ...comida(500), comida: 0 }, { ...comida(300), comida: 0 }, { ...comida(600), comida: 1 }, { ...comida(600), comida: 2 }] }),
      HOY,
    );
    expect(c.comidas).toMatchObject({ registradas: 3, extras: 0, completo: false });
    expect(c.consumido.kcal).toBe(2000);
    expect(c.estadoDeCalorias).toBe('registro-incompleto');
  });

  it('un registro de una comida que el plan ya no tiene suma, pero no tacha ninguna', () => {
    const c = cumplimientoDelDia(
      dia(JUEVES, { comidas: [{ ...comida(500), comida: 0 }, { ...comida(500), comida: 1 }, { ...comida(500), comida: 2 }, { ...comida(500), comida: 7 }] }),
      HOY,
    );
    expect(c.comidas).toMatchObject({ registradas: 3, extras: 1, completo: false });
    expect(c.consumido.kcal).toBe(2000);
  });

  it('avisa de lo aproximado y de los macros que no se saben', () => {
    const c = cumplimientoDelDia(
      dia(HOY, { comidas: [{ estado: 'fuera', consumido: cantidades(900), aproximada: true, macrosDesconocidos: ['proteinaG', 'grasaG'] }, comida(400)] }),
      HOY,
    );
    expect(c.aproximado).toBe(true);
    expect(c.macrosIncompletos).toEqual(['proteinaG', 'grasaG']);
  });

  it('un día saltado no se juzga', () => {
    const c = cumplimientoDelDia(dia(JUEVES, { saltado: true }), HOY);
    expect(c.estadoDeCalorias).toBe('saltado');
    expect(c.faltanParaElMinimoKcal).toBe(0);
  });

  it('sin plan de dieta no hay porcentajes', () => {
    const c = cumplimientoDelDia(dia(HOY, { objetivo: null, aguaObjetivoMl: null, comidasPrevistas: 0 }), HOY);
    expect(c.kcal).toBeNull();
    expect(c.agua).toBeNull();
    expect(c.estadoDeCalorias).toBe('sin-plan');
  });

  it('el agua se da por cumplida desde el 90 %', () => {
    expect(cumplimientoDelDia(dia(HOY, { aguaMl: 1800 }), HOY).agua?.cumplida).toBe(true);
    expect(cumplimientoDelDia(dia(HOY, { aguaMl: 1750 }), HOY).agua?.cumplida).toBe(false);
    expect(cumplimientoDelDia(dia(HOY, { aguaMl: 2600 }), HOY).agua?.pct).toBe(130);
  });

  it('la sesión: descanso, pendiente, hecha o no hecha', () => {
    const sesion = (fecha: string, prevista: boolean, hecha: boolean) => cumplimientoDelDia(dia(fecha, { sesion: { prevista, hecha } }), HOY).sesion;
    expect(sesion(HOY, false, false)).toBe('descanso');
    expect(sesion(HOY, true, false)).toBe('pendiente');
    expect(sesion(HOY, true, true)).toBe('hecha');
    expect(sesion(JUEVES, true, false)).toBe('no-hecha');
    // Una sesión hecha en un día de descanso cuenta como hecha.
    expect(sesion(JUEVES, false, true)).toBe('hecha');
  });

  it('un descanso por enfermedad, dolor o viaje es descanso, no una sesión sin hacer (P8)', () => {
    for (const descansoPor of ['enfermedad', 'dolor', 'viaje'] as const) {
      expect(cumplimientoDelDia(dia(JUEVES, { sesion: { prevista: true, hecha: false, descansoPor } }), HOY).sesion).toBe('descanso');
    }
    // Si al final entrenó, cuenta como hecha.
    expect(cumplimientoDelDia(dia(JUEVES, { sesion: { prevista: true, hecha: true, descansoPor: 'dolor' } }), HOY).sesion).toBe('hecha');
    const semana = resumenSemanal(
      [dia(LUNES, { sesion: { prevista: true, hecha: true } }), dia(MARTES, { sesion: { prevista: true, hecha: false, descansoPor: 'viaje' } })],
      HOY,
      HOY,
    );
    expect(semana.sesiones).toMatchObject({ previstas: 1, hechas: 1 });
  });

  it('rechaza datos imposibles', () => {
    expect(() => cumplimientoDelDia(dia('2026-02-31'), HOY)).toThrow(RangeError);
    expect(() => cumplimientoDelDia(dia(HOY, { aguaMl: -1 }), HOY)).toThrow(RangeError);
    expect(() => cumplimientoDelDia(dia(HOY, { comidasPrevistas: 2.5 }), HOY)).toThrow(RangeError);
  });
});

describe('resumen de la semana', () => {
  const semana: DiaRegistrado[] = [
    completo(LUNES, 2000, { aguaMl: 2000, sesion: { prevista: true, hecha: true } }),
    completo(MARTES, 2400, { aguaMl: 1000 }),
    completo(MIERCOLES, 1700, { aguaMl: 1900, sesion: { prevista: true, hecha: false } }),
    dia(JUEVES, { comidas: [comida(500)], aguaMl: 500 }),
    dia(HOY, { comidas: [comida(450)], aguaMl: 700, sesion: { prevista: true, hecha: false } }),
    dia('2026-12-12', { sesion: { prevista: true, hecha: false } }),
    dia('2026-12-13'),
  ];

  it('va de lunes a domingo y solo cuenta los días hasta hoy', () => {
    const r = resumenSemanal(semana, HOY, HOY);
    expect(r.desde).toBe(LUNES);
    expect(r.hasta).toBe('2026-12-13');
    expect(r.dias.map((d) => d.fecha)).toEqual([LUNES, MARTES, MIERCOLES, JUEVES, HOY]);
    expect(r.diasCerrados).toBe(4);
  });

  it('las medias salen solo de los días con el registro completo', () => {
    const r = resumenSemanal(semana, HOY, HOY);
    expect(r.diasConRegistro).toBe(5);
    expect(r.diasCompletos).toBe(3);
    expect(r.calorias).toEqual({ dentro: 1, porDebajo: 1, porEncima: 1, bajoElMinimo: 0 });
    // (2000 + 2400 + 1700) / 3 = 2033,3; proteína 120 g cada día.
    expect(r.mediaDiaria?.kcal).toBeCloseTo(2033.33, 2);
    expect(r.mediaDiaria?.proteinaG).toBeCloseTo(120, 9);
    // 6100 / 6000 = 101,7 %; 360 / 450 = 80 %.
    expect(r.pctMedio?.kcal).toBeCloseTo(101.67, 2);
    expect(r.pctMedio?.proteinaG).toBeCloseTo(80, 9);
  });

  it('el agua cuenta los días ya terminados', () => {
    const r = resumenSemanal(semana, HOY, HOY);
    // Lunes 2000 y miércoles 1900 cumplen; martes 1000 y jueves 500, no. Hoy aún no cuenta.
    expect(r.agua).toEqual({ diasConObjetivo: 4, diasCumplidos: 2, mediaMl: 1350 });
  });

  it('las sesiones previstas son las de toda la semana', () => {
    const r = resumenSemanal(semana, HOY, HOY);
    expect(r.sesiones).toEqual({ previstas: 4, hechas: 1, pct: 25 });
  });

  it('no lleva ninguna cuenta de calorías que pasen de un día a otro', () => {
    const r = resumenSemanal(semana, HOY, HOY);
    expect(Object.keys(r).sort()).toEqual(
      ['agua', 'avisos', 'calorias', 'desde', 'dias', 'diasCerrados', 'diasCompletos', 'diasConRegistro', 'diasSaltados', 'hasta', 'mediaDiaria', 'pctMedio', 'sesiones'].sort(),
    );
  });

  it('un día pasado de calorías no cambia cómo se juzga el siguiente', () => {
    const tras = (kcalDelLunes: number) => resumenSemanal([completo(LUNES, kcalDelLunes), completo(MARTES, 2000)], HOY, HOY).dias[1];
    expect(tras(3500)).toEqual(tras(2000));
    expect(tras(900)).toEqual(tras(2000));
  });

  it('una semana sin nada no da medias ni avisa de mínimos', () => {
    const r = resumenSemanal([], LUNES, LUNES);
    expect(r.dias).toHaveLength(1);
    expect(r.mediaDiaria).toBeNull();
    expect(r.pctMedio).toBeNull();
    expect(r.agua).toEqual({ diasConObjetivo: 0, diasCumplidos: 0, mediaMl: null });
    expect(r.sesiones).toEqual({ previstas: 0, hechas: 0, pct: null });
    expect(r.avisos).toEqual([]);
  });

  it('con cuatro días cerrados sin cumplir, conviene replantear el plan', () => {
    const tresFuera = [completo(LUNES, 2000), completo(MARTES, 2500), dia(MIERCOLES), dia(JUEVES, { saltado: true })];
    expect(resumenSemanal(tresFuera, HOY, HOY).avisos).toEqual([]);
    const cuatroFuera = [completo(LUNES, 2600), completo(MARTES, 2500), dia(MIERCOLES), dia(JUEVES, { saltado: true })];
    const r = resumenSemanal(cuatroFuera, HOY, HOY);
    expect(r.avisos).toEqual(['varios-dias-sin-cumplir']);
    expect(r.diasSaltados).toBe(1);
  });

  it('dos días por debajo del mínimo se avisan', () => {
    expect(resumenSemanal([completo(LUNES, 1300), completo(MARTES, 2000)], HOY, HOY).avisos).toEqual([]);
    const r = resumenSemanal([completo(LUNES, 1300), completo(MARTES, 1400), completo(MIERCOLES, 2000), completo(JUEVES, 2000)], HOY, HOY);
    expect(r.calorias.bajoElMinimo).toBe(2);
    expect(r.avisos).toEqual(['dias-bajo-el-minimo']);
  });

  it('se puede pedir una semana pasada entera', () => {
    const r = resumenSemanal([completo('2026-12-01', 2000)], '2026-12-03', HOY);
    expect(r.desde).toBe('2026-11-30');
    expect(r.dias).toHaveLength(7);
    expect(r.diasCerrados).toBe(7);
  });
});
