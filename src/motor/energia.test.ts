import { describe, expect, it } from 'vitest';
import {
  FACTOR_ACTIVIDAD,
  gastoEnergeticoDiario,
  imc,
  masaMagraKg,
  tasaMetabolicaBasal,
  tmbCunningham,
  tmbMifflinStJeor,
} from './energia';

// Los valores esperados están calculados a mano a partir de las ecuaciones publicadas
// y recalculados de forma independiente por el revisor científico (docs/referencias.md, apartado 12).

describe('Mifflin-St Jeor', () => {
  it('hombre de 80 kg, 180 cm y 30 años: 800 + 1125 − 150 + 5', () => {
    expect(tmbMifflinStJeor({ sexo: 'hombre', pesoKg: 80, alturaCm: 180, edad: 30 })).toBe(1780);
  });

  it('mujer de 60 kg, 165 cm y 30 años: 600 + 1031,25 − 150 − 161', () => {
    expect(tmbMifflinStJeor({ sexo: 'mujer', pesoKg: 60, alturaCm: 165, edad: 30 })).toBe(1320.25);
  });

  it('a igualdad de datos, la diferencia entre hombre y mujer es de 166 kcal', () => {
    const datos = { pesoKg: 70, alturaCm: 170, edad: 40 };
    const diferencia = tmbMifflinStJeor({ sexo: 'hombre', ...datos }) - tmbMifflinStJeor({ sexo: 'mujer', ...datos });
    expect(diferencia).toBe(166);
  });
});

describe('Cunningham (masa magra)', () => {
  it('masa magra de 80 kg con un 20 % de grasa: 64 kg', () => {
    expect(masaMagraKg(80, 20)).toBe(64);
  });

  it('80 kg con un 20 % de grasa: 370 + 21,6 × 64', () => {
    expect(tmbCunningham(80, 20)).toBeCloseTo(1752.4, 6);
  });
});

describe('tasa metabólica basal', () => {
  const base = { sexo: 'hombre', edad: 30, pesoKg: 80, alturaCm: 180 } as const;

  it('sin porcentaje de grasa usa Mifflin-St Jeor', () => {
    expect(tasaMetabolicaBasal(base)).toEqual({ kcal: 1780, formula: 'mifflin-st-jeor' });
  });

  it('un porcentaje de grasa sin medición fiable NO cambia de ecuación', () => {
    expect(tasaMetabolicaBasal({ ...base, grasaPct: 20 })).toEqual({ kcal: 1780, formula: 'mifflin-st-jeor' });
    expect(tasaMetabolicaBasal({ ...base, grasaPct: 20, grasaMedidaFiable: false }).formula).toBe('mifflin-st-jeor');
  });

  it('solo con una medición fiable usa la ecuación de masa magra', () => {
    const resultado = tasaMetabolicaBasal({ ...base, grasaPct: 20, grasaMedidaFiable: true });
    expect(resultado.formula).toBe('cunningham');
    expect(resultado.kcal).toBeCloseTo(1752.4, 6);
  });

  it('marcar la medición como fiable sin dar el porcentaje no cambia nada', () => {
    expect(tasaMetabolicaBasal({ ...base, grasaMedidaFiable: true }).formula).toBe('mifflin-st-jeor');
  });

  it('no calcula con datos fuera de rango', () => {
    expect(() => tasaMetabolicaBasal({ ...base, edad: 17 })).toThrow(RangeError);
    expect(() => tasaMetabolicaBasal({ ...base, pesoKg: Number.NaN })).toThrow(RangeError);
  });
});

describe('gasto diario', () => {
  it('los factores de actividad son los cinco de uso habitual', () => {
    expect(FACTOR_ACTIVIDAD).toEqual({
      sedentario: 1.2,
      ligero: 1.375,
      moderado: 1.55,
      alto: 1.725,
      'muy-alto': 1.9,
    });
  });

  it('1780 kcal con actividad moderada: 1780 × 1,55', () => {
    expect(gastoEnergeticoDiario(1780, 'moderado')).toBeCloseTo(2759, 6);
  });

  it('1320,25 kcal con vida sedentaria: 1320,25 × 1,2', () => {
    expect(gastoEnergeticoDiario(1320.25, 'sedentario')).toBeCloseTo(1584.3, 6);
  });
});

describe('IMC', () => {
  it('80 kg y 180 cm: 80 / 1,8²', () => {
    expect(imc(80, 180)).toBeCloseTo(24.691, 3);
  });
});
