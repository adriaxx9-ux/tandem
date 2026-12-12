import { describe, expect, it } from 'vitest';
import { mediana, rectaRobusta } from './estadistica';

describe('mediana', () => {
  it('con número impar de valores, el del centro', () => {
    expect(mediana([5, 1, 3])).toBe(3);
  });

  it('con número par, la media de los dos del centro', () => {
    expect(mediana([4, 1, 3, 2])).toBe(2.5);
  });

  it('no cambia la lista que recibe', () => {
    const valores = [3, 1, 2];
    mediana(valores);
    expect(valores).toEqual([3, 1, 2]);
  });

  it('sin valores no hay mediana', () => {
    expect(() => mediana([])).toThrow(RangeError);
  });
});

describe('recta robusta (Theil-Sen)', () => {
  it('con puntos alineados devuelve esa recta', () => {
    const recta = rectaRobusta([0, 1, 2, 3, 4].map((x) => ({ x, y: 10 - 2 * x })));
    expect(recta.pendiente).toBeCloseTo(-2, 9);
    expect(recta.origen).toBeCloseTo(10, 9);
  });

  it('un punto disparatado no la mueve', () => {
    // Nueve puntos sobre y = 80 − 0,1·x y uno con 5 kg de más.
    const puntos = Array.from({ length: 10 }, (_, x) => ({ x, y: 80 - 0.1 * x + (x === 9 ? 5 : 0) }));
    const recta = rectaRobusta(puntos);
    expect(recta.pendiente).toBeCloseTo(-0.1, 9);
    expect(recta.origen).toBeCloseTo(80, 9);
  });

  it('necesita dos puntos en días distintos', () => {
    expect(() => rectaRobusta([{ x: 1, y: 80 }])).toThrow(RangeError);
    expect(() => rectaRobusta([{ x: 1, y: 80 }, { x: 1, y: 81 }])).toThrow(RangeError);
  });
});
