import { describe, expect, it } from 'vitest';
import { caloriasObjetivo, KCAL_POR_KG_DE_PESO, MINIMO_KCAL, RITMO_SEMANAL_PCT } from './objetivo';

// Los valores esperados están calculados a mano.

describe('constantes de seguridad', () => {
  it('mínimos calóricos y ritmos máximos', () => {
    expect(MINIMO_KCAL).toEqual({ mujer: 1200, hombre: 1500 });
    expect(RITMO_SEMANAL_PCT['perder-grasa'].maximo).toBe(1);
    expect(RITMO_SEMANAL_PCT['ganar-musculo'].maximo).toBe(0.5);
    expect(KCAL_POR_KG_DE_PESO).toBe(7700);
  });
});

describe('mantener', () => {
  it('el objetivo es el gasto, sin ajuste', () => {
    const plan = caloriasObjetivo({ gastoKcal: 2759, pesoKg: 80, sexo: 'hombre', objetivo: 'mantener' });
    expect(plan).toEqual({ kcalObjetivo: 2759, ajusteDiarioKcal: 0, kgPorSemana: 0, ritmoPctSemana: 0, avisos: [] });
  });
});

describe('perder grasa', () => {
  it('ritmo recomendado (0,5 %) con 80 kg: 0,4 kg × 7700 / 7 = 440 kcal de déficit', () => {
    const plan = caloriasObjetivo({ gastoKcal: 2759, pesoKg: 80, sexo: 'hombre', objetivo: 'perder-grasa' });
    expect(plan.kcalObjetivo).toBeCloseTo(2319, 6);
    expect(plan.ajusteDiarioKcal).toBeCloseTo(-440, 6);
    expect(plan.kgPorSemana).toBeCloseTo(-0.4, 6);
    expect(plan.ritmoPctSemana).toBeCloseTo(0.5, 6);
    expect(plan.avisos).toEqual([]);
  });

  it('un ritmo por encima del máximo se recorta al 1 % y se avisa', () => {
    const plan = caloriasObjetivo({
      gastoKcal: 2759,
      pesoKg: 80,
      sexo: 'hombre',
      objetivo: 'perder-grasa',
      ritmoPctSemana: 2,
    });
    // 0,8 kg × 7700 / 7 = 880 kcal de déficit.
    expect(plan.kcalObjetivo).toBeCloseTo(1879, 6);
    expect(plan.ritmoPctSemana).toBeCloseTo(1, 6);
    expect(plan.avisos).toEqual(['ritmo-recortado']);
  });

  it('nunca baja del mínimo: mujer de 50 kg con un gasto de 1329,3 kcal', () => {
    const plan = caloriasObjetivo({
      gastoKcal: 1329.3,
      pesoKg: 50,
      sexo: 'mujer',
      objetivo: 'perder-grasa',
      ritmoPctSemana: 1,
    });
    // Sin límite serían 1329,3 − 550 = 779,3 kcal.
    expect(plan.kcalObjetivo).toBe(1200);
    expect(plan.ajusteDiarioKcal).toBeCloseTo(-129.3, 6);
    expect(plan.kgPorSemana).toBeCloseTo(-0.117545, 5);
    expect(plan.ritmoPctSemana).toBeCloseTo(0.23509, 4);
    expect(plan.avisos).toEqual(['minimo-aplicado']);
  });

  it('el mínimo de un hombre es 1500 kcal', () => {
    const plan = caloriasObjetivo({
      gastoKcal: 1900,
      pesoKg: 60,
      sexo: 'hombre',
      objetivo: 'perder-grasa',
      ritmoPctSemana: 1,
    });
    // Sin límite serían 1900 − 660 = 1240 kcal.
    expect(plan.kcalObjetivo).toBe(1500);
    expect(plan.avisos).toEqual(['minimo-aplicado']);
  });
});

describe('ganar músculo', () => {
  it('ritmo recomendado (0,25 %) con 80 kg: 0,2 kg × 7700 / 7 = 220 kcal de superávit', () => {
    const plan = caloriasObjetivo({ gastoKcal: 2759, pesoKg: 80, sexo: 'hombre', objetivo: 'ganar-musculo' });
    expect(plan.kcalObjetivo).toBeCloseTo(2979, 6);
    expect(plan.kgPorSemana).toBeCloseTo(0.2, 6);
    expect(plan.avisos).toEqual([]);
  });

  it('un ritmo por encima del máximo se recorta al 0,5 %', () => {
    const plan = caloriasObjetivo({
      gastoKcal: 2759,
      pesoKg: 80,
      sexo: 'hombre',
      objetivo: 'ganar-musculo',
      ritmoPctSemana: 1,
    });
    // 0,4 kg × 7700 / 7 = 440 kcal de superávit.
    expect(plan.kcalObjetivo).toBeCloseTo(3199, 6);
    expect(plan.avisos).toEqual(['ritmo-recortado']);
  });
});

describe('casos límite', () => {
  it('si el gasto ya está por debajo del mínimo, se aplica el mínimo también al mantener', () => {
    const plan = caloriasObjetivo({ gastoKcal: 1100, pesoKg: 40, sexo: 'mujer', objetivo: 'mantener' });
    expect(plan.kcalObjetivo).toBe(1200);
    expect(plan.avisos).toEqual(['minimo-aplicado']);
  });

  it('rechaza ritmos y datos que no son positivos', () => {
    const base = { gastoKcal: 2759, pesoKg: 80, sexo: 'hombre', objetivo: 'perder-grasa' } as const;
    expect(() => caloriasObjetivo({ ...base, ritmoPctSemana: 0 })).toThrow(RangeError);
    expect(() => caloriasObjetivo({ ...base, ritmoPctSemana: -1 })).toThrow(RangeError);
    expect(() => caloriasObjetivo({ ...base, gastoKcal: 0 })).toThrow(RangeError);
    expect(() => caloriasObjetivo({ ...base, pesoKg: Number.NaN })).toThrow(RangeError);
  });
});
