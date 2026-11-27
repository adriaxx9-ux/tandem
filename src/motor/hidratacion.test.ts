import { describe, expect, it } from 'vitest';
import { objetivoDeAguaMl } from './hidratacion';

// Los valores esperados están calculados a mano.

describe('objetivo de agua', () => {
  it('hombre sin entrenamiento: 2500 × 0,8', () => {
    expect(objetivoDeAguaMl({ sexo: 'hombre' })).toBe(2000);
  });

  it('mujer sin entrenamiento: 2000 × 0,8', () => {
    expect(objetivoDeAguaMl({ sexo: 'mujer' })).toBe(1600);
  });

  it('una hora de entrenamiento suma 500 ml', () => {
    expect(objetivoDeAguaMl({ sexo: 'hombre', minutosDeEntreno: 60 })).toBe(2500);
  });

  it('90 minutos suman 750 ml', () => {
    expect(objetivoDeAguaMl({ sexo: 'mujer', minutosDeEntreno: 90 })).toBe(2350);
  });

  it('se redondea a pasos de 50 ml: 20 minutos son 166,7 ml → 2150 en total', () => {
    expect(objetivoDeAguaMl({ sexo: 'hombre', minutosDeEntreno: 20 })).toBe(2150);
  });

  it('rechaza minutos negativos', () => {
    expect(() => objetivoDeAguaMl({ sexo: 'hombre', minutosDeEntreno: -10 })).toThrow(RangeError);
  });

  it('acepta hasta 300 minutos y rechaza más: un dato absurdo no da litros absurdos', () => {
    // 300 minutos son 5 horas: 2000 + 2500.
    expect(objetivoDeAguaMl({ sexo: 'hombre', minutosDeEntreno: 300 })).toBe(4500);
    expect(() => objetivoDeAguaMl({ sexo: 'hombre', minutosDeEntreno: 301 })).toThrow(RangeError);
    expect(() => objetivoDeAguaMl({ sexo: 'hombre', minutosDeEntreno: 100000 })).toThrow(RangeError);
  });

  it('rechaza valores que no son un número finito', () => {
    expect(() => objetivoDeAguaMl({ sexo: 'mujer', minutosDeEntreno: Number.NaN })).toThrow(RangeError);
    expect(() => objetivoDeAguaMl({ sexo: 'mujer', minutosDeEntreno: Number.POSITIVE_INFINITY })).toThrow(RangeError);
  });
});
