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
    const plazo = evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 75, semanas: 20, alturaCm: 180 });
    expect(plazo.objetivo).toBe('perder-grasa');
    expect(plazo.kgTotales).toBe(-5);
    expect(plazo.ritmoPctSemana).toBeCloseTo(0.3125, 9);
    expect(plazo.saludable).toBe(true);
    // Al 1 %: 5 / 0,8 = 6,25 → 7 semanas. Al 0,5 %: 5 / 0,4 = 12,5 → 13 semanas.
    expect(plazo.semanasMinimas).toBe(7);
    expect(plazo.semanasRecomendadas).toBe(13);
    // IMC 18,5 con 180 cm: 59,94 kg.
    expect(plazo.pesoMinimoKg).toBeCloseTo(59.94, 6);
    expect(plazo.avisos).toEqual([]);
  });

  it('de 80 a 70 kg en 8 semanas: 1,5625 % por semana, no saludable; mínimo 13 semanas', () => {
    const plazo = evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 70, semanas: 8, alturaCm: 180 });
    expect(plazo.ritmoPctSemana).toBeCloseTo(1.5625, 9);
    expect(plazo.saludable).toBe(false);
    expect(plazo.semanasMinimas).toBe(13);
    expect(plazo.avisos).toEqual(['ritmo-por-encima-del-maximo']);
  });

  it('justo en el ritmo máximo sigue siendo saludable', () => {
    // 4 kg de 80 en 5 semanas: exactamente el 1 % por semana.
    expect(evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 76, semanas: 5, alturaCm: 180 }).saludable).toBe(true);
  });
});

describe('tope de 1 kg por semana', () => {
  it('de 150 a 140 kg en 8 semanas: 0,83 % no llega al 1 %, pero son 1,25 kg por semana', () => {
    const plazo = evaluarPlazo({ pesoKg: 150, pesoDeseadoKg: 140, semanas: 8, alturaCm: 185 });
    expect(plazo.ritmoPctSemana).toBeCloseTo(0.83333, 4);
    expect(plazo.saludable).toBe(false);
    expect(plazo.avisos).toEqual(['ritmo-por-encima-del-maximo']);
    // A 1 kg por semana: 10 semanas. Al 0,5 % (0,75 kg): 13,3 → 14 semanas.
    expect(plazo.semanasMinimas).toBe(10);
    expect(plazo.semanasRecomendadas).toBe(14);
  });

  it('de 150 a 140 kg en 10 semanas, a 1 kg por semana, es saludable', () => {
    expect(evaluarPlazo({ pesoKg: 150, pesoDeseadoKg: 140, semanas: 10, alturaCm: 185 }).saludable).toBe(true);
  });
});

describe('ritmo prudente', () => {
  it('un plazo al 1 % es saludable en general, pero no con ritmo prudente', () => {
    const peticion = { pesoKg: 80, pesoDeseadoKg: 76, semanas: 5, alturaCm: 180 } as const;
    expect(evaluarPlazo(peticion).saludable).toBe(true);

    const prudente = evaluarPlazo({ ...peticion, prudente: true });
    expect(prudente.saludable).toBe(false);
    expect(prudente.avisos).toEqual(['ritmo-por-encima-del-maximo']);
    // Al 0,5 %: 4 / 0,4 = 10 semanas.
    expect(prudente.semanasMinimas).toBe(10);
    expect(prudente.semanasRecomendadas).toBe(10);
  });

  it('con ritmo prudente, el plazo mínimo propuesto se evalúa como saludable', () => {
    const peticion = { pesoKg: 80, pesoDeseadoKg: 76, alturaCm: 180, prudente: true } as const;
    const { semanasMinimas } = evaluarPlazo({ ...peticion, semanas: 1000 });
    expect(evaluarPlazo({ ...peticion, semanas: semanasMinimas }).saludable).toBe(true);
  });

  it('al ganar, el máximo prudente es el 0,25 %', () => {
    // 2 kg de 80 en 8 semanas: 0,3125 % por semana.
    const peticion = { pesoKg: 80, pesoDeseadoKg: 82, semanas: 8, alturaCm: 180 } as const;
    expect(evaluarPlazo(peticion).saludable).toBe(true);
    expect(evaluarPlazo({ ...peticion, prudente: true }).saludable).toBe(false);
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
      [130, 118],
      [150, 140],
      [70, 73.5],
      [65, 67],
    ] as const) {
      const { semanasMinimas } = evaluarPlazo({ pesoKg, pesoDeseadoKg, semanas: 1000, alturaCm: 170 });
      const alMinimo = evaluarPlazo({ pesoKg, pesoDeseadoKg, semanas: semanasMinimas, alturaCm: 170 });
      expect(alMinimo.saludable, `${pesoKg} → ${pesoDeseadoKg} kg en ${semanasMinimas} semanas`).toBe(true);
    }
  });

  it('3 kg de 60 al 1 % son exactamente 5 semanas', () => {
    expect(evaluarPlazo({ pesoKg: 60, pesoDeseadoKg: 57, semanas: 10, alturaCm: 170 }).semanasMinimas).toBe(5);
  });

  it('una semana menos que el mínimo ya no es saludable', () => {
    expect(evaluarPlazo({ pesoKg: 60, pesoDeseadoKg: 57, semanas: 4, alturaCm: 170 }).saludable).toBe(false);
  });
});

describe('ganar peso', () => {
  it('de 70 a 74 kg en 16 semanas: 0,357 % por semana, saludable', () => {
    const plazo = evaluarPlazo({ pesoKg: 70, pesoDeseadoKg: 74, semanas: 16, alturaCm: 180 });
    expect(plazo.objetivo).toBe('ganar-musculo');
    expect(plazo.kgTotales).toBe(4);
    expect(plazo.ritmoPctSemana).toBeCloseTo(0.35714, 4);
    expect(plazo.saludable).toBe(true);
    // Al 0,5 %: 4 / 0,35 = 11,4 → 12 semanas. Al 0,25 %: 4 / 0,175 = 22,9 → 23 semanas.
    expect(plazo.semanasMinimas).toBe(12);
    expect(plazo.semanasRecomendadas).toBe(23);
  });

  it('de 70 a 74 kg en 8 semanas supera el máximo', () => {
    expect(evaluarPlazo({ pesoKg: 70, pesoDeseadoKg: 74, semanas: 8, alturaCm: 180 }).saludable).toBe(false);
  });

  it('ganar peso partiendo de un peso bajo no da avisos de peso', () => {
    // 58 kg con 180 cm: IMC 17,9.
    const plazo = evaluarPlazo({ pesoKg: 58, pesoDeseadoKg: 62, semanas: 30, alturaCm: 180 });
    expect(plazo.avisos).toEqual([]);
    expect(plazo.saludable).toBe(true);
  });
});

describe('peso bajo', () => {
  it('avisa si el peso deseado deja el IMC por debajo de 18,5', () => {
    // 58 kg con 180 cm: IMC 17,9.
    const plazo = evaluarPlazo({ pesoKg: 70, pesoDeseadoKg: 58, semanas: 60, alturaCm: 180 });
    expect(plazo.avisos).toEqual(['peso-deseado-bajo']);
    expect(plazo.saludable).toBe(false);
  });

  it('60 kg con 180 cm (IMC 18,52) no avisa', () => {
    expect(evaluarPlazo({ pesoKg: 70, pesoDeseadoKg: 60, semanas: 60, alturaCm: 180 }).avisos).toEqual([]);
  });

  it('si el peso actual ya es bajo, no se acepta perder más', () => {
    const plazo = evaluarPlazo({ pesoKg: 58, pesoDeseadoKg: 56, semanas: 60, alturaCm: 180 });
    expect(plazo.avisos).toEqual(['peso-actual-bajo']);
    expect(plazo.saludable).toBe(false);
  });
});

describe('casos límite', () => {
  it('mismo peso: mantener', () => {
    const plazo = evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 80, semanas: 10, alturaCm: 180 });
    expect(plazo.objetivo).toBe('mantener');
    expect(plazo.saludable).toBe(true);
  });

  it('rechaza plazos, pesos y alturas que no son positivos', () => {
    expect(() => evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 75, semanas: 0, alturaCm: 180 })).toThrow(RangeError);
    expect(() => evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 0, semanas: 10, alturaCm: 180 })).toThrow(RangeError);
    expect(() => evaluarPlazo({ pesoKg: 80, pesoDeseadoKg: 75, semanas: 10, alturaCm: 0 })).toThrow(RangeError);
  });
});
