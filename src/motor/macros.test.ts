import { describe, expect, it } from 'vitest';
import { GRASA, kcalDeMacros, pesoDeReferenciaKg, PROTEINA_G_POR_KG, repartoDeMacros } from './macros';

// Los valores esperados están calculados a mano.

describe('constantes', () => {
  it('proteína por kilo según el objetivo', () => {
    expect(PROTEINA_G_POR_KG['perder-grasa'].porDefecto).toBe(2);
    expect(PROTEINA_G_POR_KG.mantener.porDefecto).toBe(1.6);
    expect(PROTEINA_G_POR_KG['ganar-musculo'].porDefecto).toBe(1.8);
  });

  it('el valor por defecto de cada objetivo está dentro de su propio rango', () => {
    for (const rango of Object.values(PROTEINA_G_POR_KG)) {
      expect(rango.porDefecto).toBeGreaterThanOrEqual(rango.min);
      expect(rango.porDefecto).toBeLessThanOrEqual(rango.max);
    }
    expect(GRASA.pctKcalPorDefecto).toBeGreaterThanOrEqual(GRASA.pctKcalMin);
    expect(GRASA.pctKcalPorDefecto).toBeLessThanOrEqual(GRASA.pctKcalMax);
  });
});

describe('kcal de los macros', () => {
  it('160 g de proteína, 276 g de carbohidratos y 64 g de grasa: 640 + 1104 + 576', () => {
    expect(kcalDeMacros({ proteinaG: 160, carbohidratosG: 276, grasaG: 64 })).toBe(2320);
  });
});

describe('peso de referencia', () => {
  it('con IMC por debajo de 30 es el peso real', () => {
    expect(pesoDeReferenciaKg(80, 180)).toBe(80);
  });

  it('con IMC de 30 o más es el peso a IMC 25: 25 × 1,75²', () => {
    expect(pesoDeReferenciaKg(110, 175)).toBeCloseTo(76.5625, 6);
  });
});

describe('reparto', () => {
  it('perder grasa con 2319 kcal y 80 kg', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 2319, pesoKg: 80, alturaCm: 180, objetivo: 'perder-grasa' });
    // Proteína 2,0 × 80 = 160 g. Grasa 2319 × 0,25 / 9 = 64,4 → 64 g.
    // Resto 2319 − 640 − 576 = 1103 kcal → 275,75 → 276 g.
    expect(reparto).toEqual({
      proteinaG: 160,
      grasaG: 64,
      carbohidratosG: 276,
      kcal: 2320,
      pesoReferenciaKg: 80,
      avisos: [],
    });
  });

  it('mantener con 2759 kcal y 80 kg', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 2759, pesoKg: 80, alturaCm: 180, objetivo: 'mantener' });
    // Proteína 1,6 × 80 = 128 g. Grasa 2759 × 0,25 / 9 = 76,6 → 77 g.
    // Resto 2759 − 512 − 693 = 1554 kcal → 388,5 → 389 g.
    expect(reparto.proteinaG).toBe(128);
    expect(reparto.grasaG).toBe(77);
    expect(reparto.carbohidratosG).toBe(389);
    expect(reparto.kcal).toBe(2761);
  });

  it('las calorías de los gramos redondeados no se alejan más de 10 kcal del objetivo', () => {
    for (const kcalObjetivo of [1500, 1873, 2319, 2759, 3199]) {
      const reparto = repartoDeMacros({ kcalObjetivo, pesoKg: 75, alturaCm: 178, objetivo: 'ganar-musculo' });
      expect(Math.abs(reparto.kcal - kcalObjetivo)).toBeLessThanOrEqual(10);
    }
  });

  it('la grasa nunca baja de 0,5 g por kilo', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 1500, pesoKg: 90, alturaCm: 185, objetivo: 'perder-grasa' });
    // Por porcentaje serían 1500 × 0,25 / 9 = 41,7 g; el suelo es 0,5 × 90 = 45 g.
    expect(reparto.grasaG).toBe(45);
  });

  it('con IMC de 30 o más reparte sobre el peso de referencia', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 2000, pesoKg: 110, alturaCm: 175, objetivo: 'perder-grasa' });
    // Proteína 2,0 × 76,5625 = 153,1 → 153 g (con el peso real serían 220 g).
    expect(reparto.proteinaG).toBe(153);
    expect(reparto.pesoReferenciaKg).toBeCloseTo(76.5625, 6);
  });

  it('si proteína y grasa ya superan las calorías, avisa y deja los carbohidratos en cero', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 1200, pesoKg: 100, alturaCm: 190, objetivo: 'perder-grasa' });
    // Proteína 200 g (800 kcal) + grasa 50 g (450 kcal) = 1250 kcal.
    expect(reparto.carbohidratosG).toBe(0);
    expect(reparto.kcal).toBe(1250);
    expect(reparto.avisos).toEqual(['sin-margen-para-carbohidratos']);
  });

  it('rechaza datos que no son positivos', () => {
    expect(() => repartoDeMacros({ kcalObjetivo: 0, pesoKg: 80, alturaCm: 180, objetivo: 'mantener' })).toThrow(
      RangeError,
    );
  });
});
