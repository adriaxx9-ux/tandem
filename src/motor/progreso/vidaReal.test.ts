import { describe, expect, it } from 'vitest';
import { FRACCION_MAXIMA_PENDIENTE, FRACCION_MINIMA_PENDIENTE } from '../dieta/cambios';
import type { Cantidades, ObjetivoDelDia } from './tipos';
import { diaTrasImprevisto, PARTE_MAXIMA_DE_LO_PENDIENTE, PARTE_MINIMA_DE_LO_PENDIENTE, type DiaTrasImprevisto, type EntradaDeImprevisto } from './vidaReal';

const objetivo: ObjetivoDelDia = { kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 215, kcalMinimo: 1500 };
const c = (kcal: number, proteinaG = 0, grasaG = 0, carbohidratosG = 0): Cantidades => ({ kcal, proteinaG, grasaG, carbohidratosG });

function tras(entrada: Omit<EntradaDeImprevisto, 'objetivo'>): DiaTrasImprevisto {
  const r = diaTrasImprevisto({ objetivo, ...entrada });
  if (!r.ok) throw new Error(`No se esperaba: ${r.motivo}`);
  return r.dia;
}

describe('día tras un imprevisto', () => {
  it('los límites de lo pendiente son los mismos que usa el motor de dietas al reajustar', () => {
    expect(PARTE_MINIMA_DE_LO_PENDIENTE).toBe(FRACCION_MINIMA_PENDIENTE);
    expect(PARTE_MAXIMA_DE_LO_PENDIENTE).toBe(FRACCION_MAXIMA_PENDIENTE);
  });

  it('sin imprevisto, lo pendiente queda como estaba', () => {
    // Desayuno y comida según el plan (1100 kcal); quedan merienda y cena (900 kcal).
    const d = tras({ consumido: c(1100, 80, 33, 118), pendiente: c(900, 70, 27, 97) });
    expect(d.factor).toEqual({ kcal: 1, proteinaG: 1, grasaG: 1, carbohidratosG: 1 });
    expect(d.previsto).toEqual(c(2000, 150, 60, 215));
    expect(d.estado).toBe('dentro');
    expect(d.diferenciaKcal).toBe(0);
  });

  it('comida fuera más grande de lo previsto: lo pendiente baja algo, nunca de un 60 %', () => {
    // Desayuno de 400 y comida fuera de 1200: van 1600 kcal. Quedaban 900; harían falta 400.
    const d = tras({ consumido: c(1600), pendiente: c(900) });
    expect(d.factor.kcal).toBe(0.6);
    expect(d.paraLoPendiente.kcal).toBeCloseTo(540, 9);
    expect(d.previsto.kcal).toBeCloseTo(2140, 9);
    // 107 % del objetivo: dentro del margen del 10 %.
    expect(d.estado).toBe('dentro');
    expect(d.diferenciaKcal).toBeCloseTo(140, 9);
  });

  it('un exceso grande se queda en el día: no se quita la cena ni pasa a mañana', () => {
    const d = tras({ consumido: c(2300), pendiente: c(900) });
    expect(d.paraLoPendiente.kcal).toBeCloseTo(540, 9);
    expect(d.previsto.kcal).toBeCloseTo(2840, 9);
    expect(d.estado).toBe('por-encima');
    expect(d.diferenciaKcal).toBeCloseTo(840, 9);
    expect(d.faltanParaElMinimoKcal).toBe(0);
    expect(d.diasSiguientes).toBe('sin-cambios');
  });

  it('un exceso pequeño se absorbe entero en lo que queda', () => {
    // Van 1300 (200 de más); quedaban 900: se dejan en 700 (77,8 %).
    const d = tras({ consumido: c(1300), pendiente: c(900) });
    expect(d.factor.kcal).toBeCloseTo(700 / 900, 9);
    expect(d.previsto.kcal).toBeCloseTo(2000, 9);
    expect(d.estado).toBe('dentro');
  });

  it('comida saltada: lo pendiente sube, nunca más de un 140 %', () => {
    // Desayuno saltado y comida de 700: van 700 kcal. Quedaban 900; harían falta 1300.
    const d = tras({ consumido: c(700), pendiente: c(900) });
    expect(d.factor.kcal).toBe(1.4);
    expect(d.paraLoPendiente.kcal).toBeCloseTo(1260, 9);
    expect(d.previsto.kcal).toBeCloseTo(1960, 9);
    expect(d.estado).toBe('dentro');
  });

  it('si el día va a quedar por debajo del mínimo, lo dice y cuánto falta', () => {
    // Van 300 kcal y solo queda la cena de 700: como mucho 980. Total 1280; el mínimo es 1500.
    const d = tras({ consumido: c(300), pendiente: c(700) });
    expect(d.previsto.kcal).toBeCloseTo(1280, 9);
    expect(d.estado).toBe('bajo-el-minimo');
    expect(d.faltanParaElMinimoKcal).toBeCloseTo(220, 9);
    expect(d.diasSiguientes).toBe('sin-cambios');
  });

  it('por debajo del objetivo pero por encima del mínimo', () => {
    const d = tras({ consumido: c(900), pendiente: c(500) });
    // 900 + 700 = 1600: 80 % del objetivo.
    expect(d.previsto.kcal).toBeCloseTo(1600, 9);
    expect(d.estado).toBe('por-debajo');
    expect(d.faltanParaElMinimoKcal).toBe(0);
  });

  it('cada macro se ajusta por su cuenta', () => {
    // Comida fuera con mucha grasa y poca proteína.
    const d = tras({ consumido: c(1500, 40, 70, 150), pendiente: c(900, 60, 27, 97) });
    // Proteína: faltan 110 y quedaban 60 → tope de 1,4 → 84 g.
    expect(d.factor.proteinaG).toBe(1.4);
    expect(d.paraLoPendiente.proteinaG).toBeCloseTo(84, 9);
    // Grasa: ya se ha pasado → suelo de 0,6 → 16,2 g.
    expect(d.factor.grasaG).toBe(0.6);
    expect(d.paraLoPendiente.grasaG).toBeCloseTo(16.2, 9);
    // Hidratos: faltan 65 de 97 → 0,67.
    expect(d.factor.carbohidratosG).toBeCloseTo(65 / 97, 9);
  });

  it('un macro que no se sabe deja lo pendiente como estaba', () => {
    const d = tras({ consumido: c(1500, 0, 0, 0), macrosDesconocidos: ['proteinaG', 'grasaG', 'carbohidratosG'], pendiente: c(900, 60, 27, 97) });
    expect(d.factor).toMatchObject({ proteinaG: 1, grasaG: 1, carbohidratosG: 1 });
    expect(d.factor.kcal).toBe(0.6);
  });

  it('sin comidas pendientes solo dice cómo queda el día', () => {
    const d = tras({ consumido: c(2500, 100, 90, 300), pendiente: c(0) });
    expect(d.paraLoPendiente).toEqual(c(0));
    expect(d.previsto).toEqual(c(2500, 100, 90, 300));
    expect(d.estado).toBe('por-encima');
  });

  it('el resultado no tiene nada que pasar al día siguiente', () => {
    const d = tras({ consumido: c(2300), pendiente: c(900) });
    expect(Object.keys(d).sort()).toEqual(['diasSiguientes', 'diferenciaKcal', 'estado', 'factor', 'faltanParaElMinimoKcal', 'paraLoPendiente', 'previsto']);
  });

  it('rechaza cifras imposibles', () => {
    expect(diaTrasImprevisto({ objetivo, consumido: c(-10), pendiente: c(900) })).toEqual({ ok: false, motivo: 'datos-no-validos' });
    expect(diaTrasImprevisto({ objetivo, consumido: c(Number.NaN), pendiente: c(900) })).toEqual({ ok: false, motivo: 'datos-no-validos' });
    expect(diaTrasImprevisto({ objetivo: { ...objetivo, kcal: 0 }, consumido: c(100), pendiente: c(900) })).toEqual({ ok: false, motivo: 'datos-no-validos' });
  });
});
