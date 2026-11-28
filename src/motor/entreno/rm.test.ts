import { describe, expect, it } from 'vitest';
import { cargaPara, estimar1RM, porcentajeDe1RM } from './rm';

describe('1RM estimado con la fórmula de Brzycki', () => {
  it('100 kg × 5 repeticiones al fallo: 100 · 36 / 32 = 112,5 kg', () => {
    expect(estimar1RM(100, 5)).toEqual({ kg: 112.5, repeticionesHastaElFallo: 5, subestimada: false });
  });

  it('80 kg × 8 repeticiones con 2 en reserva cuenta 10: 80 · 36 / 27 = 106,67 kg', () => {
    const r = estimar1RM(80, 8, 2)!;
    expect(r.kg).toBeCloseTo(106.6667, 3);
    expect(r.repeticionesHastaElFallo).toBe(10);
    expect(r.subestimada).toBe(false);
  });

  it('una repetición al fallo es el propio peso', () => {
    expect(estimar1RM(60, 1)!.kg).toBe(60);
  });

  it('más de 10 repeticiones hasta el fallo se calcula con 10 y se marca como subestimada', () => {
    // 50 kg × 12: con 10 repeticiones, 50 · 36 / 27 = 66,67 kg.
    const r = estimar1RM(50, 12)!;
    expect(r.kg).toBeCloseTo(66.6667, 3);
    expect(r.subestimada).toBe(true);
  });

  it('las repeticiones en reserva cuentan como mucho 3', () => {
    // 40 kg × 4 con 6 en reserva: cuenta 4 + 3 = 7, 40 · 36 / 30 = 48 kg.
    expect(estimar1RM(40, 4, 6)!.kg).toBeCloseTo(48, 9);
  });

  it('rechaza datos imposibles', () => {
    expect(estimar1RM(0, 5)).toBeUndefined();
    expect(estimar1RM(50, 0)).toBeUndefined();
    expect(estimar1RM(50, 2.5)).toBeUndefined();
    expect(estimar1RM(50, 5, -1)).toBeUndefined();
  });
});

describe('carga para unas repeticiones', () => {
  it('1RM de 100 kg, 8 repeticiones con 2 en reserva: 100 · 27 / 36 = 75 kg', () => {
    expect(cargaPara(100, 8, 2)).toBe(75);
  });

  it('es la fórmula al revés', () => {
    for (const [kg, reps] of [[80, 3], [62.5, 7], [100, 10]] as const) {
      expect(cargaPara(estimar1RM(kg, reps)!.kg, reps, 0)).toBeCloseTo(kg, 9);
    }
  });

  it('porcentajes de referencia: 10 repeticiones al fallo son el 75 %; 5, el 88,9 %', () => {
    expect(porcentajeDe1RM(10, 0)).toBe(75);
    expect(porcentajeDe1RM(5, 0)).toBeCloseTo(88.889, 3);
    expect(porcentajeDe1RM(1, 0)).toBe(100);
  });
});
