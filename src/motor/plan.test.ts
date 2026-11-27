import { describe, expect, it } from 'vitest';
import { calcularPlanBase, type EntradaDePlan } from './plan';

// Los valores esperados son los mismos casos calculados a mano en las pruebas de cada pieza.

const base: EntradaDePlan = {
  fisicos: { sexo: 'hombre', edad: 30, pesoKg: 80, alturaCm: 180 },
  actividad: 'moderado',
  objetivo: 'perder-grasa',
  saludDelicada: false,
};

describe('plan base', () => {
  it('hombre de 80 kg, 180 cm y 30 años, actividad moderada, perder grasa', () => {
    const plan = calcularPlanBase(base);
    expect(plan.tmb).toEqual({ kcal: 1780, formula: 'mifflin-st-jeor' });
    expect(plan.gastoKcal).toBeCloseTo(2759, 6);
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2319, 6);
    expect(plan.macros.proteinaG).toBe(160);
    expect(plan.macros.grasaG).toBe(64);
    expect(plan.macros.carbohidratosG).toBe(276);
    expect(plan.aguaMl).toBe(2000);
    expect(plan.avisos).toEqual([]);
  });

  it('el día de entreno sube el agua', () => {
    expect(calcularPlanBase({ ...base, minutosDeEntreno: 60 }).aguaMl).toBe(2500);
  });

  it('respeta un ritmo pedido dentro del máximo', () => {
    const plan = calcularPlanBase({ ...base, ritmoPctSemana: 1 });
    // 0,8 kg × 7700 / 7 = 880 kcal de déficit.
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(1879, 6);
  });

  it('los macros se reparten sobre las calorías ya limitadas por el mínimo', () => {
    const plan = calcularPlanBase({
      fisicos: { sexo: 'mujer', edad: 40, pesoKg: 50, alturaCm: 155 },
      actividad: 'sedentario',
      objetivo: 'perder-grasa',
      ritmoPctSemana: 1,
      saludDelicada: false,
    });
    expect(plan.calorias.kcalObjetivo).toBe(1200);
    expect(plan.calorias.avisos).toEqual(['minimo-aplicado']);
    expect(Math.abs(plan.macros.kcal - 1200)).toBeLessThanOrEqual(10);
  });
});

describe('modo prudente', () => {
  it('con salud delicada el ritmo no pasa del recomendado aunque se pida más', () => {
    const plan = calcularPlanBase({ ...base, saludDelicada: true, ritmoPctSemana: 1 });
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2319, 6);
    expect(plan.calorias.ritmoPctSemana).toBeCloseTo(0.5, 6);
    expect(plan.avisos).toEqual(['modo-prudente']);
  });

  it('un ritmo pedido más suave que el recomendado se respeta', () => {
    const plan = calcularPlanBase({ ...base, saludDelicada: true, ritmoPctSemana: 0.25 });
    // 0,2 kg × 7700 / 7 = 220 kcal de déficit.
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2539, 6);
  });

  it('también limita la ganancia', () => {
    const plan = calcularPlanBase({ ...base, objetivo: 'ganar-musculo', saludDelicada: true, ritmoPctSemana: 0.5 });
    // Al 0,25 %: 220 kcal de superávit.
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2979, 6);
  });

  it('al mantener no cambia las calorías, pero deja el aviso', () => {
    const plan = calcularPlanBase({ ...base, objetivo: 'mantener', saludDelicada: true });
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2759, 6);
    expect(plan.avisos).toEqual(['modo-prudente']);
  });
});
