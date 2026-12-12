import { describe, expect, it } from 'vitest';
import type { EntradaDePlan } from '../plan';
import { sumarDias } from './fechas';
import type { Pesaje } from './peso';
import {
  DIAS_SIN_PESAJE_PARA_AVISAR,
  DIAS_SIN_PESAJE_PARA_MANTENER,
  entradaDeMantener,
  estadoDelPesaje,
  perdidaNoBuscadaAcumulada,
  primeraParadaPorImc,
} from './salvaguardas';

const HOY = '2026-12-11';
const hace = (dias: number): string => sumarDias(HOY, -dias);

const mujer: EntradaDePlan = {
  fisicos: { sexo: 'mujer', edad: 30, pesoKg: 52, alturaCm: 165 },
  actividad: 'moderado',
  objetivo: 'perder-grasa',
  saludDelicada: false,
  requiereProfesional: false,
};

describe('estado del pesaje (P7)', () => {
  const perder = (ultimoPesaje?: string, inicioDelObjetivo?: string) => estadoDelPesaje({ hoy: HOY, objetivo: 'perder-grasa', ultimoPesaje, inicioDelObjetivo });

  it('perdiendo: nada hasta los 13 días, aviso fijo desde los 14 y plan de mantener desde los 28', () => {
    expect(DIAS_SIN_PESAJE_PARA_AVISAR).toBe(14);
    expect(DIAS_SIN_PESAJE_PARA_MANTENER).toBe(28);
    expect(perder(hace(13))).toEqual({ diasSinPesaje: 13, aviso: null });
    expect(perder(hace(14))).toEqual({ diasSinPesaje: 14, aviso: 'falta-pesaje' });
    expect(perder(hace(27))).toEqual({ diasSinPesaje: 27, aviso: 'falta-pesaje' });
    expect(perder(hace(28))).toEqual({ diasSinPesaje: 28, aviso: 'plan-de-mantener-hasta-pesarse' });
  });

  it('el peso del cuestionario cuenta como pesaje del día en que se fijó el objetivo', () => {
    expect(perder(undefined, hace(3))).toEqual({ diasSinPesaje: 3, aviso: null });
    expect(perder(hace(40), hace(10))).toEqual({ diasSinPesaje: 10, aviso: null });
  });

  it('sin ninguna fecha no se sabe cuánto hace: se enseña el plan de mantener (lo prudente)', () => {
    expect(perder()).toEqual({ diasSinPesaje: null, aviso: 'plan-de-mantener-hasta-pesarse' });
  });

  it('una fecha futura no cuenta', () => {
    expect(perder(sumarDias(HOY, 2), hace(20))).toEqual({ diasSinPesaje: 20, aviso: 'falta-pesaje' });
  });

  it('al mantener o al ganar no hay aviso', () => {
    expect(estadoDelPesaje({ hoy: HOY, objetivo: 'mantener', ultimoPesaje: hace(60) })).toEqual({ diasSinPesaje: 60, aviso: null });
    expect(estadoDelPesaje({ hoy: HOY, objetivo: 'ganar-musculo' })).toEqual({ diasSinPesaje: null, aviso: null });
  });

  it('las fechas tienen que existir', () => {
    expect(() => perder('2026-02-30')).toThrow(RangeError);
  });
});

describe('primera parada por IMC (P6)', () => {
  const vaiven: Pesaje[] = [
    { fecha: hace(28), pesoKg: 52 },
    { fecha: hace(21), pesoKg: 51.5 },
    { fecha: hace(14), pesoKg: 50.2 },
    { fecha: hace(7), pesoKg: 51 },
    { fecha: hace(0), pesoKg: 51.2 },
  ];

  it('da el primer día en que saltó, aunque después el peso suba', () => {
    expect(primeraParadaPorImc(mujer, vaiven, HOY)).toEqual({ fecha: hace(14), motivo: 'perder-con-peso-bajo', pesoKg: 50.2 });
  });

  it('solo mira desde que se fijó el objetivo', () => {
    expect(primeraParadaPorImc(mujer, vaiven, HOY, hace(10))).toBeNull();
  });

  it('solo al perder grasa', () => {
    expect(primeraParadaPorImc({ ...mujer, objetivo: 'mantener' }, vaiven, HOY)).toBeNull();
  });

  it('sin parada, null', () => {
    expect(primeraParadaPorImc(mujer, [{ fecha: hace(1), pesoKg: 52 }], HOY)).toBeNull();
  });
});

describe('pérdida no buscada acumulada (P4)', () => {
  const mantener: EntradaDePlan = { ...mujer, objetivo: 'mantener', fisicos: { ...mujer.fisicos, pesoKg: 60 } };
  const semanal = (desdeKg: number, hastaKg: number, semanas: number): Pesaje[] =>
    Array.from({ length: semanas + 1 }, (_, w) => ({ fecha: hace(7 * w), pesoKg: hastaKg + ((desdeKg - hastaKg) * w) / semanas }));

  it('compara con el peso más alto de los últimos 6 meses', () => {
    const r = perdidaNoBuscadaAcumulada({ base: mantener, pesajes: semanal(60, 56.7, 20), hoy: HOY });
    expect(r?.pct).toBeCloseTo(5.5, 6);
    expect(r?.desde).toBe(hace(140));
    expect(r?.meses).toBe(5);
  });

  it('lo de hace más de 6 meses no cuenta', () => {
    // Bajó de 60 a 57 hace siete meses y desde entonces está estable: no es de este periodo.
    const antiguos = [{ fecha: hace(220), pesoKg: 60 }, { fecha: hace(213), pesoKg: 59 }];
    const recientes = semanal(57.2, 57, 20);
    expect(perdidaNoBuscadaAcumulada({ base: mantener, pesajes: [...antiguos, ...recientes], hoy: HOY })).toBeNull();
  });

  it('menos del 5 %, nada', () => {
    expect(perdidaNoBuscadaAcumulada({ base: mantener, pesajes: semanal(60, 57.3, 20), hoy: HOY })).toBeNull();
  });

  it('con un objetivo reciente, cuenta el peso al fijarlo y nada de antes', () => {
    const antiguos = [{ fecha: hace(100), pesoKg: 70 }];
    const r = perdidaNoBuscadaAcumulada({ base: mantener, pesajes: [...antiguos, ...semanal(59, 56.9, 4)], hoy: HOY, inicioDelObjetivo: hace(30) });
    expect(r?.pesoDeReferenciaKg).toBe(60);
    expect(r?.desde).toBe(hace(30));
    expect(r?.meses).toBe(1);
  });

  it('al perder grasa la pérdida es buscada: nunca hay aviso', () => {
    expect(perdidaNoBuscadaAcumulada({ base: mujer, pesajes: semanal(60, 50, 20), hoy: HOY })).toBeNull();
  });

  it('sin pesajes, nada', () => {
    expect(perdidaNoBuscadaAcumulada({ base: mantener, pesajes: [], hoy: HOY })).toBeNull();
  });
});

describe('entrada de mantener', () => {
  it('quita el peso deseado y el ritmo', () => {
    const e = entradaDeMantener({ ...mujer, pesoDeseadoKg: 51, ritmoPctSemana: 0.3 });
    expect(e.objetivo).toBe('mantener');
    expect(e).not.toHaveProperty('pesoDeseadoKg');
    expect(e).not.toHaveProperty('ritmoPctSemana');
  });
});
