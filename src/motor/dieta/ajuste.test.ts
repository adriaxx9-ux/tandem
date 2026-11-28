import { describe, expect, it } from 'vitest';
import { ajustarGramos, aRejilla, type VariableDeAjuste } from './ajuste';
import { crearAzar, mezclar } from './azar';

const cero = { kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 };
const uno = { kcal: 1, proteinaG: 1, grasaG: 1, carbohidratosG: 1 };

describe('rejilla', () => {
  const v = { min: 100, max: 200, paso: 10, opcional: false };
  it('redondea al salto más cercano dentro de los límites', () => {
    expect(aRejilla(137, v)).toBe(140);
    expect(aRejilla(134, v)).toBe(130);
    expect(aRejilla(20, v)).toBe(100);
    expect(aRejilla(260, v)).toBe(200);
  });

  it('un opcional por debajo de la mitad del mínimo se queda en 0', () => {
    expect(aRejilla(49, { ...v, opcional: true })).toBe(0);
    expect(aRejilla(51, { ...v, opcional: true })).toBe(100);
  });
});

describe('ajuste de gramos', () => {
  it('un alimento de 1 kcal/g y un objetivo de 150 kcal: 150 g', () => {
    const variable: VariableDeAjuste = {
      porGramo: { kcal: 1, proteinaG: 0, grasaG: 0, carbohidratosG: 0 },
      min: 100,
      max: 200,
      paso: 10,
      opcional: false,
      inicial: 100,
      referencia: 150,
      terminos: [0],
    };
    const r = ajustarGramos([variable], [{ objetivo: { ...cero, kcal: 150 }, escala: uno, pesos: { ...cero, kcal: 1 }, base: cero }]);
    expect(r.gramos).toEqual([150]);
    expect(r.totales[0]!.kcal).toBe(150);
  });

  it('pollo y arroz: 40 g de proteína y 600 kcal', () => {
    // Pollo: 1,20 kcal y 0,225 g de proteína por gramo. Arroz: 3,60 kcal y 0,066 g.
    // Solución exacta: pollo p y arroz a con 0,225p + 0,066a = 40 y 1,2p + 3,6a = 600
    // → p = 500 − 3a; 112,5 − 0,609a = 40 → a = 119,0 g y p = 142,9 g.
    // En la rejilla de 10 g: 140 g y 120 g dan 168 + 432 = 600 kcal y 31,5 + 7,92 = 39,42 g.
    const pollo: VariableDeAjuste = {
      porGramo: { kcal: 1.2, proteinaG: 0.225, grasaG: 0, carbohidratosG: 0 },
      min: 80,
      max: 250,
      paso: 10,
      opcional: false,
      inicial: 125,
      referencia: 125,
      terminos: [0],
    };
    const arroz: VariableDeAjuste = {
      porGramo: { kcal: 3.6, proteinaG: 0.066, grasaG: 0, carbohidratosG: 0 },
      min: 40,
      max: 150,
      paso: 10,
      opcional: false,
      inicial: 70,
      referencia: 70,
      terminos: [0],
    };
    const r = ajustarGramos(
      [pollo, arroz],
      [{ objetivo: { ...cero, kcal: 600, proteinaG: 40 }, escala: { ...uno, kcal: 600, proteinaG: 40 }, pesos: { ...cero, kcal: 1, proteinaG: 1 }, base: cero }],
      { regularizacion: 0 },
    );
    expect(r.gramos).toEqual([140, 120]);
    expect(r.totales[0]!.kcal).toBeCloseTo(600, 9);
    expect(r.totales[0]!.proteinaG).toBeCloseTo(39.42, 9);
  });

  it('nunca sale de los límites ni de la rejilla, aunque el objetivo sea inalcanzable', () => {
    const v: VariableDeAjuste = {
      porGramo: { kcal: 1, proteinaG: 0, grasaG: 0, carbohidratosG: 0 },
      min: 30,
      max: 90,
      paso: 20,
      opcional: true,
      inicial: 50,
      referencia: 50,
      terminos: [0],
    };
    const alto = ajustarGramos([v], [{ objetivo: { ...cero, kcal: 1000 }, escala: uno, pesos: uno, base: cero }]);
    expect(alto.gramos).toEqual([90]);
    const bajo = ajustarGramos([v], [{ objetivo: cero, escala: uno, pesos: uno, base: cero }]);
    expect(bajo.gramos).toEqual([0]);
  });
});

describe('azar reproducible', () => {
  it('la misma semilla da la misma secuencia y distintas semillas, otra', () => {
    const a = crearAzar(42);
    const b = crearAzar(42);
    const c = crearAzar(43);
    const sa = Array.from({ length: 5 }, () => a.siguiente());
    expect(Array.from({ length: 5 }, () => b.siguiente())).toEqual(sa);
    expect(Array.from({ length: 5 }, () => c.siguiente())).not.toEqual(sa);
    for (const x of sa) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('un peso 0 no se elige nunca', () => {
    const azar = crearAzar(7);
    for (let i = 0; i < 200; i++) expect(azar.elegirIndice([1, 0, 2])).not.toBe(1);
  });

  it('la mezcla de semillas es estable y distingue el orden', () => {
    expect(mezclar(1, 2, 3)).toBe(mezclar(1, 2, 3));
    expect(mezclar(1, 2, 3)).not.toBe(mezclar(3, 2, 1));
  });
});
