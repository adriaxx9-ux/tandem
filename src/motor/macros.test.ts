import { describe, expect, it } from 'vitest';
import {
  CARBOHIDRATOS_MIN_G,
  GRASA,
  kcalDeMacros,
  pesoDeReferenciaKg,
  PROTEINA_G_POR_KG,
  repartoDeMacros,
} from './macros';

// Los valores esperados están calculados a mano.

describe('constantes', () => {
  it('proteína por kilo según el objetivo', () => {
    expect(PROTEINA_G_POR_KG['perder-grasa']).toEqual({ min: 1.6, porDefecto: 2, max: 2.4 });
    expect(PROTEINA_G_POR_KG.mantener).toEqual({ min: 1.4, porDefecto: 1.6, max: 2 });
    expect(PROTEINA_G_POR_KG['ganar-musculo']).toEqual({ min: 1.6, porDefecto: 1.8, max: 2.2 });
  });

  it('el valor por defecto de cada objetivo está dentro de su propio rango', () => {
    for (const rango of Object.values(PROTEINA_G_POR_KG)) {
      expect(rango.porDefecto).toBeGreaterThanOrEqual(rango.min);
      expect(rango.porDefecto).toBeLessThanOrEqual(rango.max);
    }
    expect(GRASA.pctKcalPorDefecto).toBeLessThanOrEqual(GRASA.pctKcalMax);
  });
});

describe('kcal de los macros', () => {
  it('160 g de proteína, 275 g de carbohidratos y 64 g de grasa: 640 + 1100 + 576', () => {
    expect(kcalDeMacros({ proteinaG: 160, carbohidratosG: 275, grasaG: 64 })).toBe(2316);
  });
});

describe('peso de referencia', () => {
  it('por debajo de IMC 30 es el peso real', () => {
    expect(pesoDeReferenciaKg(80, 180)).toBe(80);
  });

  it('por encima se limita al peso a IMC 30: 30 × 1,75² = 91,875 kg', () => {
    expect(pesoDeReferenciaKg(110, 175)).toBeCloseTo(91.875, 6);
  });

  it('no hay escalón al cruzar el IMC 30: medio kilo más no baja la proteína', () => {
    const antes = repartoDeMacros({ kcalObjetivo: 2400, pesoKg: 91.5, alturaCm: 175, objetivo: 'perder-grasa' });
    const despues = repartoDeMacros({ kcalObjetivo: 2400, pesoKg: 92, alturaCm: 175, objetivo: 'perder-grasa' });
    // 2,0 × 91,5 = 183 g y 2,0 × 91,875 = 183,75 → 184 g.
    expect(antes.proteinaG).toBe(183);
    expect(despues.proteinaG).toBe(184);
  });
});

describe('reparto sin restricciones', () => {
  it('perder grasa con 2319 kcal y 80 kg', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 2319, pesoKg: 80, alturaCm: 180, objetivo: 'perder-grasa' });
    // Grasa 2319 × 0,25 / 9 = 64,4 → 64 g. Proteína 2,0 × 80 = 160 g.
    // Resto 2319 − 640 − 576 = 1103 kcal → 275,75 → 275 g (se redondea hacia abajo).
    expect(reparto.proteinaG).toBe(160);
    expect(reparto.grasaG).toBe(64);
    expect(reparto.carbohidratosG).toBe(275);
    expect(reparto.kcal).toBe(2316);
    expect(reparto.kcalObjetivo).toBe(2319);
    expect(reparto.pesoReferenciaKg).toBe(80);
    // 640 / 2316 = 27,6 %.
    expect(reparto.proteinaPctKcal).toBeCloseTo(27.634, 2);
    expect(reparto.avisos).toEqual([]);
  });

  it('mantener con 2759 kcal y 80 kg', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 2759, pesoKg: 80, alturaCm: 180, objetivo: 'mantener' });
    // Grasa 2759 × 0,25 / 9 = 76,6 → 77 g. Proteína 1,6 × 80 = 128 g.
    // Resto 2759 − 512 − 693 = 1554 kcal → 388,5 → 388 g.
    expect(reparto.proteinaG).toBe(128);
    expect(reparto.grasaG).toBe(77);
    expect(reparto.carbohidratosG).toBe(388);
    expect(reparto.kcal).toBe(2757);
  });

  it('con IMC por encima de 30 reparte sobre el peso de referencia', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 2000, pesoKg: 110, alturaCm: 175, objetivo: 'perder-grasa' });
    // Grasa 2000 × 0,25 / 9 = 55,6 → 56 g. Proteína 2,0 × 91,875 → 184 g (con el peso real serían 220 g).
    // Resto 2000 − 736 − 504 = 760 kcal → 190 g.
    expect(reparto.proteinaG).toBe(184);
    expect(reparto.grasaG).toBe(56);
    expect(reparto.carbohidratosG).toBe(190);
    expect(reparto.kcal).toBe(2000);
  });
});

describe('proteína prudente', () => {
  it('parte del mínimo del rango: mantener con 2759 kcal y 80 kg', () => {
    const reparto = repartoDeMacros({
      kcalObjetivo: 2759,
      pesoKg: 80,
      alturaCm: 180,
      objetivo: 'mantener',
      proteinaPrudente: true,
    });
    // Mínimo al mantener: 1,4 × 80 = 112 g. Grasa 77 g. Resto 2759 − 448 − 693 = 1618 kcal → 404,5 → 404 g.
    expect(reparto.proteinaG).toBe(112);
    expect(reparto.grasaG).toBe(77);
    expect(reparto.carbohidratosG).toBe(404);
    expect(reparto.avisos).toEqual([]);
  });

  it('usa el mínimo de cada objetivo', () => {
    const comun = { kcalObjetivo: 2600, pesoKg: 80, alturaCm: 180, proteinaPrudente: true } as const;
    expect(repartoDeMacros({ ...comun, objetivo: 'perder-grasa' }).proteinaG).toBe(128);
    expect(repartoDeMacros({ ...comun, objetivo: 'mantener' }).proteinaG).toBe(112);
    expect(repartoDeMacros({ ...comun, objetivo: 'ganar-musculo' }).proteinaG).toBe(128);
  });

  it('mantiene las garantías: carbohidratos mínimos y nunca más calorías que el objetivo', () => {
    for (const kcalObjetivo of [1200, 1283, 1500, 2319]) {
      const reparto = repartoDeMacros({
        kcalObjetivo,
        pesoKg: 85,
        alturaCm: 170,
        objetivo: 'perder-grasa',
        proteinaPrudente: true,
      });
      expect(reparto.carbohidratosG).toBeGreaterThanOrEqual(CARBOHIDRATOS_MIN_G);
      expect(reparto.kcal).toBeLessThanOrEqual(reparto.kcalObjetivo);
      expect(reparto.proteinaG).toBe(136);
    }
  });
});

describe('grasa: suelo y techo', () => {
  it('nunca baja de 0,5 g por kilo', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 1600, pesoKg: 90, alturaCm: 185, objetivo: 'perder-grasa' });
    // Por porcentaje serían 1600 × 0,25 / 9 = 44,4 g; el suelo es 0,5 × 90 = 45 g.
    expect(reparto.grasaG).toBe(45);
  });

  it('nunca pasa del 35 % de las calorías aunque el suelo por kilo sea mayor', () => {
    // Se comprueba la grasa que correspondería a 1200 kcal con 100 kg: suelo 50 g, techo 1200 × 0,35 / 9 = 46,7 → 47 g.
    // Con esas calorías los macros no caben y el objetivo sube (siguiente bloque); aquí basta con que no pase del 35 %.
    const reparto = repartoDeMacros({ kcalObjetivo: 1200, pesoKg: 100, alturaCm: 190, objetivo: 'perder-grasa' });
    expect((reparto.grasaG * 9) / reparto.kcalObjetivo).toBeLessThanOrEqual(0.35);
  });
});

describe('cuando no caben: primero baja la proteína', () => {
  it('mujer de 50 kg con 1200 kcal: la proteína baja de 100 a 95 g para dejar 130 g de carbohidratos', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 1200, pesoKg: 50, alturaCm: 155, objetivo: 'perder-grasa' });
    // Grasa 1200 × 0,25 / 9 = 33,3 → 33 g (297 kcal). Cabe (1200 − 297 − 520) / 4 = 95,75 → 95 g de proteína.
    // El mínimo del rango es 1,6 × 50 = 80 g, así que 95 g vale.
    expect(reparto.proteinaG).toBe(95);
    expect(reparto.grasaG).toBe(33);
    expect(reparto.carbohidratosG).toBe(130);
    expect(reparto.kcal).toBe(1197);
    expect(reparto.kcalObjetivo).toBe(1200);
    expect(reparto.avisos).toEqual(['proteina-reducida']);
  });

  it('90 kg con 1600 kcal: la proteína baja de 180 a 168 g', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 1600, pesoKg: 90, alturaCm: 185, objetivo: 'perder-grasa' });
    // Cabe (1600 − 405 − 520) / 4 = 168,75 → 168 g; el mínimo es 1,6 × 90 = 144 g.
    expect(reparto.proteinaG).toBe(168);
    expect(reparto.carbohidratosG).toBe(130);
    expect(reparto.kcal).toBe(1597);
    expect(reparto.avisos).toEqual(['proteina-reducida']);
  });
});

describe('cuando ni así caben: sube el objetivo calórico', () => {
  it('caso del revisor científico: mujer de 85 kg y 170 cm con 1283 kcal', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 1283, pesoKg: 85, alturaCm: 170, objetivo: 'perder-grasa' });
    // Antes: 170 g de proteína (53 % de la energía) y 54 g de carbohidratos.
    // Ahora: proteína al mínimo, 1,6 × 85 = 136 g (544 kcal); carbohidratos 130 g (520 kcal);
    // grasa al suelo, 0,5 × 85 = 42,5 → 43 g (387 kcal). Total 1451 kcal.
    expect(reparto.proteinaG).toBe(136);
    expect(reparto.grasaG).toBe(43);
    expect(reparto.carbohidratosG).toBe(130);
    expect(reparto.kcalObjetivo).toBe(1451);
    expect(reparto.kcal).toBe(1451);
    expect(reparto.avisos).toEqual(['proteina-reducida', 'calorias-subidas']);
  });

  it('100 kg con 1200 kcal: antes salían 0 g de carbohidratos y 1250 kcal; ahora 130 g y el objetivo sube a 1610', () => {
    const reparto = repartoDeMacros({ kcalObjetivo: 1200, pesoKg: 100, alturaCm: 190, objetivo: 'perder-grasa' });
    // Proteína mínima 160 g (640 kcal) + carbohidratos 130 g (520 kcal) + grasa al suelo 50 g (450 kcal).
    expect(reparto.proteinaG).toBe(160);
    expect(reparto.grasaG).toBe(50);
    expect(reparto.carbohidratosG).toBe(130);
    expect(reparto.kcalObjetivo).toBe(1610);
    expect(reparto.kcal).toBe(1610);
    expect(reparto.avisos).toEqual(['proteina-reducida', 'calorias-subidas']);
  });
});

describe('garantías que se cumplen siempre', () => {
  const objetivos = ['perder-grasa', 'mantener', 'ganar-musculo'] as const;
  const personas = [
    { pesoKg: 45, alturaCm: 150 },
    { pesoKg: 50, alturaCm: 155 },
    { pesoKg: 62, alturaCm: 166 },
    { pesoKg: 80, alturaCm: 180 },
    { pesoKg: 85, alturaCm: 170 },
    { pesoKg: 100, alturaCm: 190 },
    { pesoKg: 110, alturaCm: 175 },
    { pesoKg: 150, alturaCm: 185 },
    { pesoKg: 250, alturaCm: 180 },
  ];
  const calorias = [1200, 1283, 1500, 1873, 2319, 2759, 3199, 4000];

  it('nunca menos carbohidratos que el mínimo, ni más calorías que el objetivo, ni proteína por debajo de su rango', () => {
    for (const objetivo of objetivos) {
      for (const persona of personas) {
        for (const kcalObjetivo of calorias) {
          const reparto = repartoDeMacros({ kcalObjetivo, ...persona, objetivo });
          const caso = `${objetivo} ${persona.pesoKg} kg ${persona.alturaCm} cm ${kcalObjetivo} kcal`;

          expect(reparto.carbohidratosG, caso).toBeGreaterThanOrEqual(CARBOHIDRATOS_MIN_G);
          expect(reparto.kcal, caso).toBeLessThanOrEqual(reparto.kcalObjetivo);
          // El redondeo hacia abajo de los carbohidratos deja como mucho 4 kcal sin repartir.
          expect(reparto.kcalObjetivo - reparto.kcal, caso).toBeLessThan(4);
          expect(reparto.kcalObjetivo, caso).toBeGreaterThanOrEqual(kcalObjetivo);
          expect(reparto.proteinaG, caso).toBeGreaterThanOrEqual(
            Math.round(PROTEINA_G_POR_KG[objetivo].min * reparto.pesoReferenciaKg),
          );
          expect(reparto.proteinaG, caso).toBeLessThanOrEqual(
            Math.round(PROTEINA_G_POR_KG[objetivo].porDefecto * reparto.pesoReferenciaKg),
          );
          expect((reparto.grasaG * 9) / reparto.kcalObjetivo, caso).toBeLessThanOrEqual(0.35 + 0.005);
          expect(reparto.avisos.includes('calorias-subidas'), caso).toBe(reparto.kcalObjetivo > kcalObjetivo);
        }
      }
    }
  });
});

describe('datos no válidos', () => {
  it('rechaza datos que no son positivos', () => {
    expect(() => repartoDeMacros({ kcalObjetivo: 0, pesoKg: 80, alturaCm: 180, objetivo: 'mantener' })).toThrow(
      RangeError,
    );
    expect(() => repartoDeMacros({ kcalObjetivo: 2000, pesoKg: 80, alturaCm: 0, objetivo: 'mantener' })).toThrow(
      RangeError,
    );
  });
});
