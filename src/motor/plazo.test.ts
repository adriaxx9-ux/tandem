import { describe, expect, it } from 'vitest';
import { evaluarPlazo, semanasEntre } from './plazo';

// Los valores esperados están calculados a mano.

describe('semanas entre fechas', () => {
  it('del 27 de noviembre de 2026 al 1 de marzo de 2027 hay 94 días', () => {
    expect(semanasEntre('2026-11-27', '2027-03-01')).toBeCloseTo(94 / 7, 9);
  });

  it('rechaza fechas ilegibles', () => {
    expect(() => semanasEntre('ayer', '2027-03-01')).toThrow(RangeError);
  });
});

describe('perder peso', () => {
  it('de 80 a 75 kg en 20 semanas: 0,3125 % por semana, saludable', () => {
    const plazo = evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 75, semanas: 20 });
    expect(plazo.objetivo).toBe('perder-grasa');
    expect(plazo.kgTotales).toBe(-5);
    expect(plazo.ritmoPctSemana).toBeCloseTo(0.3125, 9);
    expect(plazo.saludable).toBe(true);
    // Al 1 %: 5 / 0,8 = 6,25 → 7 semanas. Al 0,5 %: 5 / 0,4 = 12,5 → 13 semanas.
    expect(plazo.semanasMinimas).toBe(7);
    expect(plazo.semanasRecomendadas).toBe(13);
    expect(plazo.avisos).toEqual([]);
  });

  it('de 80 a 70 kg en 8 semanas: 1,5625 % por semana, no saludable; mínimo 13 semanas', () => {
    const plazo = evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 70, semanas: 8 });
    expect(plazo.ritmoPctSemana).toBeCloseTo(1.5625, 9);
    expect(plazo.saludable).toBe(false);
    expect(plazo.semanasMinimas).toBe(13);
    expect(plazo.avisos).toEqual(['ritmo-por-encima-del-maximo']);
  });

  it('justo en el ritmo máximo sigue siendo saludable', () => {
    // 4 kg de 80 en 5 semanas: exactamente el 1 % por semana.
    expect(evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 76, semanas: 5 }).saludable).toBe(true);
  });
});

describe('coherencia entre el plazo mínimo y su evaluación', () => {
  // De 100 a 93 kg, sin tolerancia, el ritmo al plazo mínimo sale 1,0000000000000002 % y se marcaba como excesivo.
  it('el plazo mínimo que propone el motor siempre se evalúa como saludable', () => {
    for (const [pesoKg, pesoDeseadoKg] of [
      [60, 57],
      [80, 76],
      [90, 81],
      [72.5, 68.3],
      [100, 93],
      [70, 73.5],
      [65, 67],
    ] as const) {
      const { semanasMinimas } = evaluarPlazo({ pesoKg, pesoDeseadoKg, semanas: 1000 });
      expect(evaluarPlazo({ pesoKg, pesoDeseadoKg, semanas: semanasMinimas }).saludable).toBe(true);
    }
  });

  it('3 kg de 60 al 1 % son exactamente 5 semanas', () => {
    expect(evaluarPlazo({ pesoKg: 60, pesoDeseadoKg: 57, semanas: 10 }).semanasMinimas).toBe(5);
  });

  it('una semana menos que el mínimo ya no es saludable', () => {
    expect(evaluarPlazo({ pesoKg: 60, pesoDeseadoKg: 57, semanas: 4 }).saludable).toBe(false);
  });
});

describe('ganar peso', () => {
  it('de 70 a 74 kg en 16 semanas: 0,357 % por semana, saludable', () => {
    const plazo = evaluarPlazo({ pesoKg: 70, pesoDeseadoKg: 74, semanas: 16 });
    expect(plazo.objetivo).toBe('ganar-musculo');
    expect(plazo.kgTotales).toBe(4);
    expect(plazo.ritmoPctSemana).toBeCloseTo(0.35714, 4);
    expect(plazo.saludable).toBe(true);
    // Al 0,5 %: 4 / 0,35 = 11,4 → 12 semanas. Al 0,25 %: 4 / 0,175 = 22,9 → 23 semanas.
    expect(plazo.semanasMinimas).toBe(12);
    expect(plazo.semanasRecomendadas).toBe(23);
  });

  it('de 70 a 74 kg en 8 semanas supera el máximo', () => {
    expect(evaluarPlazo({ pesoKg: 70, pesoDeseadoKg: 74, semanas: 8 }).saludable).toBe(false);
  });
});

describe('casos límite', () => {
  it('mismo peso: mantener', () => {
    const plazo = evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 80, semanas: 10 });
    expect(plazo.objetivo).toBe('mantener');
    expect(plazo.saludable).toBe(true);
  });

  it('avisa si el peso deseado deja el IMC por debajo de 18,5', () => {
    // 58 kg con 180 cm: IMC 17,9.
    const plazo = evaluarPlazo({ pesoKg: 70, pesoDeseadoKg: 58, semanas: 60, alturaCm: 180 });
    expect(plazo.avisos).toEqual(['peso-deseado-bajo']);
    expect(plazo.saludable).toBe(false);
  });

  it('60 kg con 180 cm (IMC 18,52) no avisa', () => {
    expect(evaluarPlazo({ pesoKg: 70, pesoDeseadoKg: 60, semanas: 60, alturaCm: 180 }).avisos).toEqual([]);
  });

  it('rechaza plazos y pesos que no son positivos', () => {
    expect(() => evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 75, semanas: 0 })).toThrow(RangeError);
    expect(() => evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 0, semanas: 10 })).toThrow(RangeError);
  });
});
