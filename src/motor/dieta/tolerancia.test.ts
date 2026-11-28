import { describe, expect, it } from 'vitest';
import { centros, dentroDelDia, fuera, intervalosDeComida, intervalosDelDia, puntoDeMira } from './tolerancia';

// Los valores esperados están calculados a mano.

describe('márgenes del día', () => {
  it('2000 kcal, 150 g de proteína, 60 g de grasa y 200 g de hidratos', () => {
    const i = intervalosDelDia({ kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 200, kcalMinimo: 1500 });
    // Calorías: 2000 · 0,95 = 1900; 2000 · 1,03 = 2060.
    expect(i.kcal.min).toBeCloseTo(1900, 9);
    expect(i.kcal.max).toBeCloseTo(2060, 9);
    // Proteína: 150 · 0,95 = 142,5; 150 · 1,10 = 165.
    expect(i.proteinaG.min).toBeCloseTo(142.5, 9);
    expect(i.proteinaG.max).toBeCloseTo(165, 9);
    // Grasa: ±10 % = 54 a 66; el techo del 35 % (2000 · 0,35 / 9 = 77,8 g) no actúa.
    expect(i.grasaG.min).toBeCloseTo(54, 9);
    expect(i.grasaG.max).toBeCloseTo(66, 9);
    // Hidratos: ±10 % = 180 a 220; el suelo de 130 g no actúa.
    expect(i.carbohidratosG.min).toBeCloseTo(180, 9);
    expect(i.carbohidratosG.max).toBeCloseTo(220, 9);
  });

  it('el mínimo calórico manda sobre el −5 %', () => {
    const i = intervalosDelDia({ kcal: 1500, proteinaG: 100, grasaG: 42, carbohidratosG: 150, kcalMinimo: 1500 });
    expect(i.kcal.min).toBe(1500);
    expect(i.kcal.max).toBeCloseTo(1545, 9);
  });

  it('los hidratos no bajan de 130 g aunque el −10 % lo permitiera', () => {
    // 140 · 0,9 = 126 < 130.
    const i = intervalosDelDia({ kcal: 1400, proteinaG: 110, grasaG: 39, carbohidratosG: 140, kcalMinimo: 1200 });
    expect(i.carbohidratosG.min).toBe(130);
    expect(i.carbohidratosG.max).toBeCloseTo(154, 9);
  });

  it('si el objetivo ya trae menos de 130 g de hidratos, no se exige más que el objetivo', () => {
    const i = intervalosDelDia({ kcal: 1400, proteinaG: 110, grasaG: 39, carbohidratosG: 120, kcalMinimo: 1200 });
    expect(i.carbohidratosG.min).toBe(120);
  });

  it('la grasa no pasa del 35 % de las calorías', () => {
    // 2000 · 0,35 / 9 = 77,78 g. Objetivo 75 g: +10 % serían 82,5 g, pero el techo es 77,78.
    const i = intervalosDelDia({ kcal: 2000, proteinaG: 120, grasaG: 75, carbohidratosG: 200, kcalMinimo: 1500 });
    expect(i.grasaG.max).toBeCloseTo(700 / 9, 9);
  });

  it('dentro y fuera', () => {
    const objetivo = { kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 200, kcalMinimo: 1500 };
    expect(dentroDelDia({ kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 200 }, objetivo)).toBe(true);
    expect(dentroDelDia({ kcal: 2060, proteinaG: 142.5, grasaG: 54, carbohidratosG: 220 }, objetivo)).toBe(true);
    expect(fuera({ kcal: 2061, proteinaG: 142, grasaG: 60, carbohidratosG: 200 }, intervalosDelDia(objetivo))).toEqual([
      'kcal',
      'proteinaG',
    ]);
  });

  it('la grasa no baja del 20 % de las calorías aunque el −10 % lo permitiera (D7)', () => {
    // 2000 kcal, objetivo de 46 g: −10 % serían 41,4 g, pero el 20 % son 2000 · 0,2 / 9 = 44,44 g.
    const i = intervalosDelDia({ kcal: 2000, proteinaG: 150, grasaG: 46, carbohidratosG: 260, kcalMinimo: 1500 });
    expect(i.grasaG.min).toBeCloseTo(400 / 9, 9);
    // Con el objetivo ya por debajo del 20 % (40 g < 44,44 g), no se exige más que el objetivo.
    const j = intervalosDelDia({ kcal: 2000, proteinaG: 150, grasaG: 40, carbohidratosG: 270, kcalMinimo: 1500 });
    expect(j.grasaG.min).toBe(40);
    // Con el objetivo holgado (60 g), manda el −10 %: 54 g.
    expect(intervalosDelDia({ kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 200, kcalMinimo: 1500 }).grasaG.min).toBeCloseTo(54, 9);
  });

  it('el ajuste apunta al objetivo, metido dentro de su margen (R2)', () => {
    const objetivo = { kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 200, kcalMinimo: 1500 };
    expect(puntoDeMira(objetivo, intervalosDelDia(objetivo))).toEqual({ kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 200 });
    // Si el mínimo calórico queda por encima del objetivo, se apunta al mínimo.
    const bajo = { kcal: 1480, proteinaG: 100, grasaG: 41, carbohidratosG: 160, kcalMinimo: 1500 };
    expect(puntoDeMira(bajo, intervalosDelDia(bajo)).kcal).toBe(1500);
  });

  it('el centro de cada margen', () => {
    const c = centros(intervalosDelDia({ kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 200, kcalMinimo: 1500 }));
    expect(c.kcal).toBeCloseTo(1980, 9);
    expect(c.proteinaG).toBeCloseTo(153.75, 9);
    expect(c.grasaG).toBeCloseTo(60, 9);
    expect(c.carbohidratosG).toBeCloseTo(200, 9);
  });
});

describe('márgenes de una comida', () => {
  it('500 kcal, 30 g de proteína, 15 g de grasa y 60 g de hidratos', () => {
    const i = intervalosDeComida({ kcal: 500, proteinaG: 30, grasaG: 15, carbohidratosG: 60 });
    // Calorías ±10 % = ±50. Proteína ±15 % = ±4,5. Grasa ±20 % = ±3, pero el mínimo es ±4. Hidratos ±20 % = ±12.
    expect(i.kcal).toEqual({ min: 450, max: 550 });
    expect(i.proteinaG.min).toBeCloseTo(25.5, 9);
    expect(i.proteinaG.max).toBeCloseTo(34.5, 9);
    expect(i.grasaG).toEqual({ min: 11, max: 19 });
    expect(i.carbohidratosG).toEqual({ min: 48, max: 72 });
  });

  it('en una comida pequeña manda el margen mínimo y nada baja de 0', () => {
    const i = intervalosDeComida({ kcal: 100, proteinaG: 2, grasaG: 1, carbohidratosG: 20 });
    expect(i.kcal).toEqual({ min: 70, max: 130 });
    expect(i.proteinaG).toEqual({ min: 0, max: 6 });
  });
});
