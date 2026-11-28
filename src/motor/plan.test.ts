import { describe, expect, it } from 'vitest';
import { calcularPlanBase, motivoDelRitmoPrudente, ritmoPrudente, type EntradaDePlan, type PlanBase } from './plan';

// Los valores esperados son los mismos casos calculados a mano en las pruebas de cada pieza.

const base: EntradaDePlan = {
  fisicos: { sexo: 'hombre', edad: 30, pesoKg: 80, alturaCm: 180 },
  actividad: 'moderado',
  objetivo: 'perder-grasa',
  saludDelicada: false,
  requiereProfesional: false,
};

/** Devuelve el plan o falla la prueba si el motor ha decidido no planificar. */
function planDe(entrada: EntradaDePlan): PlanBase {
  const resultado = calcularPlanBase(entrada);
  if (!resultado.ok) throw new Error(`No se esperaba un plan rechazado: ${resultado.motivo}`);
  return resultado.plan;
}

describe('plan base', () => {
  it('hombre de 80 kg, 180 cm y 30 años, actividad moderada, perder grasa', () => {
    const plan = planDe(base);
    expect(plan.tmb).toEqual({ kcal: 1780, formula: 'mifflin-st-jeor' });
    expect(plan.gastoKcal).toBeCloseTo(2759, 6);
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2319, 6);
    expect(plan.macros.proteinaG).toBe(160);
    expect(plan.macros.grasaG).toBe(64);
    expect(plan.macros.carbohidratosG).toBe(275);
    expect(plan.aguaMl).toBe(2000);
    expect(plan.avisos).toEqual([]);
    expect(plan.calorias.avisos).toEqual([]);
  });

  it('el día de entreno sube el agua', () => {
    expect(planDe({ ...base, minutosDeEntreno: 60 }).aguaMl).toBe(2500);
  });

  it('respeta un ritmo pedido dentro del máximo', () => {
    // 0,8 kg × 7700 / 7 = 880 kcal de déficit.
    expect(planDe({ ...base, ritmoPctSemana: 1 }).calorias.kcalObjetivo).toBeCloseTo(1879, 6);
  });

  it('los macros se reparten sobre las calorías ya limitadas por el mínimo', () => {
    const plan = planDe({
      ...base,
      fisicos: { sexo: 'mujer', edad: 40, pesoKg: 50, alturaCm: 155 },
      actividad: 'sedentario',
      ritmoPctSemana: 1,
    });
    expect(plan.calorias.kcalObjetivo).toBe(1200);
    expect(plan.calorias.avisos).toEqual(['minimo-aplicado']);
    expect(plan.macros.proteinaG).toBe(95);
    expect(plan.macros.carbohidratosG).toBe(130);
    expect(plan.macros.kcal).toBe(1197);
  });

  it('las calorías de los macros nunca superan el objetivo calórico del plan', () => {
    for (const pesoKg of [55, 70, 85, 100, 130]) {
      const plan = planDe({ ...base, fisicos: { sexo: 'mujer', edad: 45, pesoKg, alturaCm: 170 } });
      expect(plan.macros.kcal).toBeLessThanOrEqual(plan.calorias.kcalObjetivo);
      expect(plan.macros.kcalObjetivo).toBe(plan.calorias.kcalObjetivo);
    }
  });
});

describe('cuando los macros no caben en las calorías', () => {
  it('mujer de 85 kg, 170 cm y 60 años, sedentaria: el objetivo sube de 1274 a 1451 kcal y el plan lo refleja', () => {
    const plan = planDe({
      ...base,
      fisicos: { sexo: 'mujer', edad: 60, pesoKg: 85, alturaCm: 170 },
      actividad: 'sedentario',
    });
    // Basal 850 + 1062,5 − 300 − 161 = 1451,5; gasto × 1,2 = 1741,8.
    // Al 0,5 %: 0,425 kg × 1100 = 467,5 de déficit → 1274,3 kcal, donde los macros no caben.
    expect(plan.gastoKcal).toBeCloseTo(1741.8, 6);
    expect(plan.macros.avisos).toEqual(['proteina-reducida', 'calorias-subidas']);
    expect(plan.calorias.kcalObjetivo).toBe(1451);
    expect(plan.calorias.ajusteDiarioKcal).toBeCloseTo(-290.8, 6);
    expect(plan.calorias.avisos).toEqual(['subidas-para-cuadrar-macros']);
    expect(plan.avisos).toEqual([]);
  });

  it('si con los mínimos de seguridad no queda déficit, lo dice', () => {
    const plan = planDe({
      ...base,
      fisicos: { sexo: 'mujer', edad: 60, pesoKg: 45, alturaCm: 150 },
      actividad: 'sedentario',
    });
    // Basal 450 + 937,5 − 300 − 161 = 926,5; gasto 1111,8, por debajo del mínimo de 1200.
    expect(plan.calorias.kcalObjetivo).toBe(1200);
    expect(plan.calorias.ajusteDiarioKcal).toBeCloseTo(88.2, 6);
    expect(plan.avisos).toEqual(['deficit-no-viable']);
  });
});

describe('modo prudente', () => {
  it('con salud delicada el ritmo no pasa del recomendado aunque se pida más', () => {
    const plan = planDe({ ...base, saludDelicada: true, ritmoPctSemana: 1 });
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2319, 6);
    expect(plan.calorias.ritmoPctSemana).toBeCloseTo(0.5, 6);
    expect(plan.avisos).toEqual(['modo-prudente']);
  });

  it('con salud delicada la proteína parte del mínimo de su rango, no del valor por defecto', () => {
    const prudente = planDe({ ...base, saludDelicada: true });
    // Mínimo al perder: 1,6 × 80 = 128 g (sin modo prudente serían 160 g). Grasa 64 g.
    // Resto 2319 − 512 − 576 = 1231 kcal → 307,75 → 307 g de carbohidratos.
    expect(prudente.macros.proteinaG).toBe(128);
    expect(prudente.macros.grasaG).toBe(64);
    expect(prudente.macros.carbohidratosG).toBe(307);
    expect(prudente.macros.avisos).toEqual([]);
    expect(planDe(base).macros.proteinaG).toBe(160);
  });

  it('la edad sola no baja la proteína: solo la salud delicada', () => {
    const plan = planDe({ ...base, fisicos: { ...base.fisicos, edad: 70 } });
    expect(plan.macros.proteinaG).toBe(160);
  });

  it('ritmo prudente: salud delicada o 65 años o más', () => {
    expect(ritmoPrudente({ edad: 64, saludDelicada: false })).toBe(false);
    expect(ritmoPrudente({ edad: 65, saludDelicada: false })).toBe(true);
    expect(ritmoPrudente({ edad: 30, saludDelicada: true })).toBe(true);
  });

  it('el motivo del ritmo prudente: la edad, la salud o las dos (apartado 19, S3)', () => {
    expect(motivoDelRitmoPrudente({ edad: 64, saludDelicada: false })).toBeNull();
    expect(motivoDelRitmoPrudente({ edad: 65, saludDelicada: false })).toBe('edad');
    expect(motivoDelRitmoPrudente({ edad: 30, saludDelicada: true })).toBe('salud');
    expect(motivoDelRitmoPrudente({ edad: 70, saludDelicada: true })).toBe('edad-y-salud');
    // `ritmoPrudente` dice lo mismo que el motivo: hay ritmo prudente si y solo si hay motivo.
    for (const edad of [18, 64, 65, 80]) {
      for (const saludDelicada of [false, true]) {
        expect(ritmoPrudente({ edad, saludDelicada })).toBe(motivoDelRitmoPrudente({ edad, saludDelicada }) !== null);
      }
    }
  });

  it('un ritmo pedido más suave que el recomendado se respeta', () => {
    // 0,2 kg × 7700 / 7 = 220 kcal de déficit.
    expect(planDe({ ...base, saludDelicada: true, ritmoPctSemana: 0.25 }).calorias.kcalObjetivo).toBeCloseTo(2539, 6);
  });

  it('también limita la ganancia', () => {
    const plan = planDe({ ...base, objetivo: 'ganar-musculo', saludDelicada: true, ritmoPctSemana: 0.5 });
    // Al 0,25 %: 220 kcal de superávit.
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2979, 6);
  });

  it('al mantener no cambia las calorías, pero deja el aviso', () => {
    const plan = planDe({ ...base, objetivo: 'mantener', saludDelicada: true });
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2759, 6);
    expect(plan.avisos).toEqual(['modo-prudente']);
  });
});

describe('edad', () => {
  it('a partir de 65 años el ritmo no pasa del recomendado', () => {
    const plan = planDe({ ...base, fisicos: { ...base.fisicos, edad: 66 }, ritmoPctSemana: 1 });
    // Basal 800 + 1125 − 330 + 5 = 1600; gasto 2480; al 0,5 %, 440 de déficit.
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(2040, 6);
    expect(plan.avisos).toEqual(['ritmo-prudente-por-edad']);
  });

  it('con 64 años todavía se respeta el ritmo pedido', () => {
    const plan = planDe({ ...base, fisicos: { ...base.fisicos, edad: 64 }, ritmoPctSemana: 1 });
    // Basal 1610; gasto 2495,5; al 1 %, 880 de déficit.
    expect(plan.calorias.kcalObjetivo).toBeCloseTo(1615.5, 6);
    expect(plan.avisos).toEqual([]);
  });

  it('por encima de 78 años avisa de que la fórmula se usa fuera de su rango', () => {
    const plan = planDe({ ...base, objetivo: 'mantener', fisicos: { ...base.fisicos, edad: 80 } });
    expect(plan.avisos).toEqual(['formula-extrapolada-por-edad']);
  });

  it('con 78 años no avisa', () => {
    const plan = planDe({ ...base, objetivo: 'mantener', fisicos: { ...base.fisicos, edad: 78 } });
    expect(plan.avisos).toEqual([]);
  });
});

describe('situaciones en las que la app no da un plan', () => {
  it('embarazo, lactancia, enfermedad renal o trastorno alimentario: deriva a un profesional', () => {
    expect(calcularPlanBase({ ...base, requiereProfesional: true })).toEqual({
      ok: false,
      motivo: 'requiere-profesional',
    });
    expect(calcularPlanBase({ ...base, objetivo: 'mantener', requiereProfesional: true }).ok).toBe(false);
  });

  it('IMC por debajo de 16: ningún plan, sea cual sea el objetivo', () => {
    // 45 kg con 170 cm: IMC 15,6.
    const fisicos = { sexo: 'mujer', edad: 30, pesoKg: 45, alturaCm: 170 } as const;
    for (const objetivo of ['perder-grasa', 'mantener', 'ganar-musculo'] as const) {
      expect(calcularPlanBase({ ...base, fisicos, objetivo })).toEqual({ ok: false, motivo: 'peso-muy-bajo' });
    }
  });

  it('IMC entre 16 y 18,5: no se planifica perder grasa, pero sí mantener o ganar', () => {
    // 52 kg con 170 cm: IMC 18,0.
    const fisicos = { sexo: 'mujer', edad: 30, pesoKg: 52, alturaCm: 170 } as const;
    expect(calcularPlanBase({ ...base, fisicos })).toEqual({ ok: false, motivo: 'perder-con-peso-bajo' });
    expect(calcularPlanBase({ ...base, fisicos, objetivo: 'mantener' }).ok).toBe(true);
    expect(calcularPlanBase({ ...base, fisicos, objetivo: 'ganar-musculo' }).ok).toBe(true);
  });

  it('no se planifica una pérdida hacia un peso con IMC por debajo de 18,5', () => {
    // 58 kg con 180 cm: IMC 17,9.
    expect(calcularPlanBase({ ...base, pesoDeseadoKg: 58 })).toEqual({ ok: false, motivo: 'peso-deseado-bajo' });
    expect(calcularPlanBase({ ...base, pesoDeseadoKg: 75 }).ok).toBe(true);
  });

  it('los datos imposibles siguen cortando el cálculo con un error', () => {
    expect(() => calcularPlanBase({ ...base, fisicos: { ...base.fisicos, alturaCm: 20 } })).toThrow(RangeError);
  });
});
