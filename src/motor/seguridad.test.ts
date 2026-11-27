import { describe, expect, it } from 'vitest';
import { estadoDePeso, IMC_PESO_BAJO, IMC_PESO_MUY_BAJO, pesoParaImc } from './seguridad';

// Umbrales de la OMS: peso bajo por debajo de 18,5; riesgo muy aumentado por debajo de 16.

describe('umbrales', () => {
  it('son los de la clasificación de la OMS', () => {
    expect(IMC_PESO_BAJO).toBe(18.5);
    expect(IMC_PESO_MUY_BAJO).toBe(16);
  });
});

describe('estado de peso', () => {
  it('45 kg con 170 cm (IMC 15,6): muy bajo', () => {
    expect(estadoDePeso(45, 170)).toBe('muy-bajo');
  });

  it('52 kg con 170 cm (IMC 18,0): bajo', () => {
    expect(estadoDePeso(52, 170)).toBe('bajo');
  });

  it('54 kg con 170 cm (IMC 18,7): sin peso bajo', () => {
    expect(estadoDePeso(54, 170)).toBe('sin-peso-bajo');
  });

  it('con sobrepeso tampoco hay peso bajo', () => {
    expect(estadoDePeso(110, 175)).toBe('sin-peso-bajo');
  });
});

describe('peso para un IMC', () => {
  it('IMC 18,5 con 180 cm: 18,5 × 3,24 = 59,94 kg', () => {
    expect(pesoParaImc(18.5, 180)).toBeCloseTo(59.94, 6);
  });

  it('IMC 30 con 175 cm: 30 × 3,0625 = 91,875 kg', () => {
    expect(pesoParaImc(30, 175)).toBeCloseTo(91.875, 6);
  });
});
