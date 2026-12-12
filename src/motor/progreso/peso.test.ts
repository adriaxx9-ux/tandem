import { describe, expect, it } from 'vitest';
import { ritmoMaximoAdmitidoPct as ritmoMaximoDelPlazo } from '../plazo';
import { sumarDias } from './fechas';
import {
  compararRitmo,
  MARGEN_DEL_RITMO_PRUDENTE,
  pesosParaParadas,
  pesosPorDia,
  ritmoDePeso,
  ritmoMaximoAdmitidoPct,
  tendenciaDePeso,
  umbralDeRitmoExcesivoPct,
  type Pesaje,
  type RitmoDePeso,
  type TendenciaDePeso,
} from './peso';

const HOY = '2026-12-11';
const hace = (dias: number): string => sumarDias(HOY, -dias);

/** Un pesaje por cada número de «días atrás», con el peso que dé la función. */
function serie(diasAtras: readonly number[], peso: (diasAtras: number) => number): Pesaje[] {
  return diasAtras.map((d) => ({ fecha: hace(d), pesoKg: peso(d) }));
}
const CADA_DIA = Array.from({ length: 29 }, (_, i) => i); // de hoy a hace 28 días

function tendenciaDe(pesajes: readonly Pesaje[]): TendenciaDePeso {
  const r = tendenciaDePeso(pesajes, HOY);
  if (!r.ok) throw new Error(`No se esperaba: ${r.motivo}`);
  return r.tendencia;
}
function ritmoDe(pesajes: readonly Pesaje[], desde?: string): RitmoDePeso {
  const r = ritmoDePeso(pesajes, HOY, { desde });
  if (!r.ok) throw new Error(`No se esperaba: ${r.motivo}`);
  return r.ritmo;
}

describe('pesajes por día', () => {
  it('ordena por fecha y hace la media de los pesajes del mismo día', () => {
    const { dias, descartados } = pesosPorDia(
      [
        { fecha: hace(1), pesoKg: 80.4 },
        { fecha: hace(3), pesoKg: 81 },
        { fecha: hace(1), pesoKg: 79.6 },
      ],
      HOY,
    );
    expect(descartados).toEqual([]);
    expect(dias.map((d) => d.fecha)).toEqual([hace(3), hace(1)]);
    expect(dias[1]!.pesoKg).toBeCloseTo(80, 9);
    expect(dias[1]!.pesajes).toBe(2);
  });

  it('aparta lo que no se puede usar y dice por qué', () => {
    const { dias, descartados } = pesosPorDia(
      [
        { fecha: '2026-02-30', pesoKg: 80 },
        { fecha: sumarDias(HOY, 1), pesoKg: 80 },
        { fecha: hace(2), pesoKg: 20 },
        { fecha: hace(2), pesoKg: 400 },
        { fecha: hace(2), pesoKg: Number.NaN },
        { fecha: hace(2), pesoKg: 80 },
      ],
      HOY,
    );
    expect(descartados.map((d) => d.motivo)).toEqual(['fecha-no-valida', 'fecha-futura', 'peso-fuera-de-rango', 'peso-fuera-de-rango', 'peso-fuera-de-rango']);
    expect(dias).toEqual([{ fecha: hace(2), pesoKg: 80, pesajes: 1 }]);
  });

  it('la fecha de hoy tiene que existir', () => {
    expect(() => pesosPorDia([], 'ayer')).toThrow(RangeError);
  });
});

describe('tendencia de peso', () => {
  it('sin pesajes no hay tendencia', () => {
    expect(tendenciaDePeso([], HOY)).toEqual({ ok: false, motivo: 'sin-pesajes', descartados: [] });
  });

  it('con un solo pesaje, la tendencia es ese pesaje', () => {
    const t = tendenciaDe([{ fecha: hace(2), pesoKg: 81.3 }]);
    expect(t.actual).toEqual({ fecha: hace(2), pesoKg: 81.3, metodo: 'mediana', diasDesdeElUltimoPesaje: 2 });
  });

  it('con pocos datos usa la mediana de la última semana, no un pesaje suelto', () => {
    // Tres pesajes en cinco días: 80,0, 82,5 (un día raro) y 80,2. Mediana: 80,2.
    const t = tendenciaDe([
      { fecha: hace(4), pesoKg: 80 },
      { fecha: hace(2), pesoKg: 82.5 },
      { fecha: hace(0), pesoKg: 80.2 },
    ]);
    expect(t.actual.metodo).toBe('mediana');
    expect(t.actual.pesoKg).toBeCloseTo(80.2, 9);
  });

  it('con una bajada constante, la tendencia de hoy es el peso de hoy, sin retraso', () => {
    // 0,1 kg menos cada día durante cuatro semanas: de 80,0 a 77,2.
    const t = tendenciaDe(serie(CADA_DIA, (d) => 77.2 + 0.1 * d));
    expect(t.actual.metodo).toBe('recta');
    expect(t.actual.pesoKg).toBeCloseTo(77.2, 6);
    expect(t.puntos).toHaveLength(29);
  });

  it('no se asusta por un día: 2 kg de más hoy no mueven la tendencia', () => {
    const t = tendenciaDe(serie(CADA_DIA, (d) => 77.2 + 0.1 * d + (d === 0 ? 2 : 0)));
    expect(t.puntos[28]!.pesoKg).toBeCloseTo(79.2, 6);
    expect(t.actual.pesoKg).toBeCloseTo(77.2, 6);
  });

  it('cada punto se calcula solo con lo que se sabía hasta ese día', () => {
    const completa = tendenciaDe(serie(CADA_DIA, (d) => 77.2 + 0.1 * d));
    const hastaHace10 = tendenciaDePeso(serie(CADA_DIA.filter((d) => d >= 10), (d) => 77.2 + 0.1 * d), hace(10));
    if (!hastaHace10.ok) throw new Error('sin tendencia');
    expect(completa.puntos[18]).toEqual(hastaHace10.tendencia.puntos[18]);
  });

  it('pesajes irregulares: pasa a la recta con cinco días de pesaje repartidos en dos semanas', () => {
    const cuatro = tendenciaDe(serie([20, 13, 9, 3], () => 80));
    expect(cuatro.actual.metodo).toBe('mediana');
    const cinco = tendenciaDe(serie([20, 13, 9, 3, 0], () => 80));
    expect(cinco.actual.metodo).toBe('recta');
    const juntos = tendenciaDe(serie([6, 4, 3, 1, 0], () => 80));
    expect(juntos.actual.metodo).toBe('mediana');
  });

  it('la tendencia nunca sale de los límites de peso del motor', () => {
    // Pesajes en el límite inferior (35 kg) con un vaivén: la recta no puede dar menos de 35.
    const t = tendenciaDe(serie(CADA_DIA, (d) => (d % 2 === 0 ? 35 : 35.6)));
    for (const p of t.puntos) expect(p.tendenciaKg).toBeGreaterThanOrEqual(35);
  });

  it('no alarga la tendencia hasta hoy: se queda en el último pesaje', () => {
    const t = tendenciaDe(serie([30, 25, 20, 15, 12], (d) => 80 + 0.1 * d));
    expect(t.actual.fecha).toBe(hace(12));
    expect(t.actual.diasDesdeElUltimoPesaje).toBe(12);
    expect(t.actual.pesoKg).toBeCloseTo(81.2, 6);
  });
});

describe('ritmo real', () => {
  it('bajada de 0,7 kg por semana desde 80 kg', () => {
    const r = ritmoDe(serie(CADA_DIA, (d) => 77.2 + 0.1 * d));
    expect(r.kgPorSemana).toBeCloseTo(-0.7, 6);
    // 0,7 / 77,2 × 100 = 0,9067 %.
    expect(r.pctPorSemana).toBeCloseTo(-0.9067, 3);
    expect(r.pesoDeTendenciaKg).toBeCloseTo(77.2, 6);
    expect(r).toMatchObject({ desde: hace(28), hasta: hace(0), pesajes: 29, dias: 28 });
  });

  it('subida de 0,2 kg por semana, con signo positivo', () => {
    const r = ritmoDe(serie(CADA_DIA, (d) => 70 - (0.2 / 7) * d));
    expect(r.kgPorSemana).toBeCloseTo(0.2, 6);
    expect(r.pctPorSemana).toBeCloseTo((0.2 / 70) * 100, 6);
  });

  it('un día raro no cambia el ritmo', () => {
    const r = ritmoDe(serie(CADA_DIA, (d) => 77.2 + 0.1 * d + (d === 0 ? -3 : 0)));
    expect(r.kgPorSemana).toBeCloseTo(-0.7, 6);
  });

  it('quien se pesa una vez por semana también recibe opinión', () => {
    const r = ritmoDe(serie([28, 21, 14, 7, 0], (d) => 80 + (0.4 / 7) * d));
    expect(r.pesajes).toBe(5);
    expect(r.kgPorSemana).toBeCloseTo(-0.4, 6);
  });

  it('con pocos datos no opina y dice cuántos faltan', () => {
    expect(ritmoDePeso(serie([5, 2, 0], () => 80), HOY)).toEqual({
      ok: false,
      motivo: 'faltan-datos',
      hay: { pesajes: 3, dias: 5 },
      faltan: { pesajes: 2, dias: 9 },
    });
  });

  it('cinco pesajes en la misma semana no bastan: faltan días', () => {
    const r = ritmoDePeso(serie([6, 4, 3, 1, 0], () => 80), HOY);
    expect(r).toMatchObject({ ok: false, motivo: 'faltan-datos', faltan: { pesajes: 0, dias: 8 } });
  });

  it('catorce días con cuatro pesajes no bastan: falta un pesaje', () => {
    const r = ritmoDePeso(serie([14, 9, 4, 0], () => 80), HOY);
    expect(r).toMatchObject({ ok: false, motivo: 'faltan-datos', faltan: { pesajes: 1, dias: 0 } });
  });

  it('sin un pesaje de esta semana no opina', () => {
    expect(ritmoDePeso(serie([30, 25, 20, 15, 8], () => 80), HOY)).toEqual({ ok: false, motivo: 'sin-pesaje-reciente', ultimoPesaje: hace(8) });
    expect(ritmoDePeso([], HOY)).toEqual({ ok: false, motivo: 'sin-pesaje-reciente', ultimoPesaje: null });
  });

  it('un pesaje de hace justo siete días todavía vale', () => {
    expect(ritmoDePeso(serie([28, 22, 17, 12, 7], () => 80), HOY).ok).toBe(true);
  });

  it('los pesajes de hace más de cuatro semanas no cuentan', () => {
    // Antes subía; en las últimas cuatro semanas baja 0,7 kg por semana.
    const antiguos = serie([60, 50, 40, 30], (d) => 70 + 0.2 * (60 - d));
    const r = ritmoDe([...antiguos, ...serie(CADA_DIA, (d) => 77.2 + 0.1 * d)]);
    expect(r.kgPorSemana).toBeCloseTo(-0.7, 6);
    expect(r.desde).toBe(hace(28));
  });

  it('con «desde», los pesajes anteriores no cuentan', () => {
    const pesajes = serie(CADA_DIA, (d) => (d > 16 ? 85 : 77.2 + 0.1 * d));
    const r = ritmoDe(pesajes, hace(16));
    expect(r.desde).toBe(hace(16));
    expect(r.kgPorSemana).toBeCloseTo(-0.7, 6);
    // Con un «desde» de hace cinco días aún no hay datos.
    expect(ritmoDePeso(pesajes, HOY, { desde: hace(5) })).toMatchObject({ ok: false, motivo: 'faltan-datos', hay: { pesajes: 6, dias: 5 } });
    // Y si todos los pesajes son anteriores, no hay ninguno.
    expect(ritmoDePeso(serie([3, 2], () => 80), HOY, { desde: hace(1) })).toMatchObject({ ok: false, motivo: 'faltan-datos', hay: { pesajes: 0, dias: 0 } });
  });

  it('con ruido de cada día sigue saliendo el ritmo de fondo', () => {
    // Vaivén fijo de hasta ±0,6 kg sobre una bajada de 0,4 kg por semana.
    const ruido = [0.3, -0.5, 0.6, -0.2, 0.1, -0.6, 0.4];
    const r = ritmoDe(serie(CADA_DIA, (d) => 80 + (0.4 / 7) * d + ruido[d % 7]!));
    expect(r.kgPorSemana).toBeGreaterThan(-0.55);
    expect(r.kgPorSemana).toBeLessThan(-0.25);
  });
});

describe('ritmo máximo admitido', () => {
  it('al perder, el 1 % o 1 kg por semana, lo que sea menos', () => {
    expect(ritmoMaximoAdmitidoPct('perder-grasa', 80, false)).toBe(1);
    expect(ritmoMaximoAdmitidoPct('perder-grasa', 150, false)).toBeCloseTo(0.6667, 4);
  });

  it('con ritmo prudente, el recomendado', () => {
    expect(ritmoMaximoAdmitidoPct('perder-grasa', 80, true)).toBe(0.5);
    expect(ritmoMaximoAdmitidoPct('ganar-musculo', 80, true)).toBe(0.25);
    // Con 250 kg, 1 kg por semana es el 0,4 %: menos que el recomendado.
    expect(ritmoMaximoAdmitidoPct('perder-grasa', 250, true)).toBeCloseTo(0.4, 9);
  });

  it('al ganar, el 0,5 %', () => {
    expect(ritmoMaximoAdmitidoPct('ganar-musculo', 80, false)).toBe(0.5);
  });
});

describe('un solo criterio para el máximo, en plazo.ts (RP5)', () => {
  it('es la misma función que usa evaluarPlazo', () => {
    expect(ritmoMaximoAdmitidoPct).toBe(ritmoMaximoDelPlazo);
  });
});

describe('corte del ritmo excesivo (P3)', () => {
  it('sin ritmo prudente, el máximo general', () => {
    expect(umbralDeRitmoExcesivoPct('perder-grasa', 80, false)).toBe(1);
    expect(umbralDeRitmoExcesivoPct('ganar-musculo', 80, false)).toBe(0.5);
  });

  it('con ritmo prudente, una vez y media el recomendado: 0,75 % al perder y 0,375 % al ganar', () => {
    expect(MARGEN_DEL_RITMO_PRUDENTE).toBe(1.5);
    expect(umbralDeRitmoExcesivoPct('perder-grasa', 80, true)).toBeCloseTo(0.75, 9);
    expect(umbralDeRitmoExcesivoPct('ganar-musculo', 80, true)).toBeCloseTo(0.375, 9);
  });

  it('sin pasar del máximo general', () => {
    // 150 kg: el máximo general es 1 kg por semana (0,667 %), por debajo del 0,75 %.
    expect(umbralDeRitmoExcesivoPct('perder-grasa', 150, true)).toBeCloseTo(0.6667, 4);
    expect(umbralDeRitmoExcesivoPct('perder-grasa', 250, true)).toBeCloseTo(0.4, 9);
  });
});

describe('peso para las paradas (P1)', () => {
  it('es el menor entre la tendencia y la mediana de los últimos 7 días', () => {
    // Tres semanas en 52 kg y 2 kg perdidos en la última, a diario.
    const p = pesosParaParadas(serie(CADA_DIA, (d) => (d >= 7 ? 52 : 50 + (2 * d) / 7)), HOY);
    const hoy = p[p.length - 1]!;
    expect(hoy.fecha).toBe(HOY);
    expect(hoy.tendenciaKg).toBeCloseTo(52, 9);
    expect(hoy.medianaKg).toBeCloseTo(50.857, 3);
    expect(hoy.pesoKg).toBe(hoy.medianaKg);
  });

  it('con una bajada constante, la tendencia no va con retraso y es la menor', () => {
    const p = pesosParaParadas(serie(CADA_DIA, (d) => 80 + 0.1 * d), HOY);
    const hoy = p[p.length - 1]!;
    expect(hoy.tendenciaKg).toBeCloseTo(80, 9);
    expect(hoy.medianaKg).toBeCloseTo(80.3, 9);
    expect(hoy.pesoKg).toBe(hoy.tendenciaKg);
  });

  it('un punto por día con pesaje, igual que la tendencia', () => {
    const pesajes = serie([20, 13, 6, 0], () => 70);
    expect(pesosParaParadas(pesajes, HOY).map((p) => p.fecha)).toEqual(tendenciaDe(pesajes).puntos.map((p) => p.fecha));
    expect(pesosParaParadas([], HOY)).toEqual([]);
  });
});

describe('comparación con el ritmo previsto', () => {
  const perder = (realPctSemana: number, previstoPctSemana = 0.5, maximoPctSemana = 1) =>
    compararRitmo({ objetivo: 'perder-grasa', realPctSemana, previstoPctSemana, maximoPctSemana }).estado;

  it('al perder, el ritmo real se mira en el sentido de la pérdida', () => {
    const c = compararRitmo({ objetivo: 'perder-grasa', realPctSemana: -0.6, previstoPctSemana: 0.5, maximoPctSemana: 1 });
    expect(c).toEqual({ estado: 'segun-lo-previsto', realPctSemana: 0.6, previstoPctSemana: 0.5, maximoPctSemana: 1 });
  });

  it('clasifica cada tramo', () => {
    expect(perder(-1.2)).toBe('por-encima-del-maximo');
    expect(perder(-0.9)).toBe('mas-rapido-de-lo-previsto');
    expect(perder(-0.75)).toBe('segun-lo-previsto');
    expect(perder(-0.25)).toBe('segun-lo-previsto');
    expect(perder(-0.2)).toBe('mas-lento-de-lo-previsto');
    expect(perder(-0.1)).toBe('sin-avance');
    expect(perder(0)).toBe('sin-avance');
    expect(perder(0.1)).toBe('sin-avance');
    expect(perder(0.3)).toBe('en-sentido-contrario');
  });

  it('justo en el máximo no lo supera', () => {
    expect(perder(-1, 1, 1)).toBe('segun-lo-previsto');
    expect(perder(-1.0001, 1, 1)).toBe('por-encima-del-maximo');
  });

  it('con ritmo prudente el máximo es el recomendado', () => {
    expect(perder(-0.6, 0.5, 0.5)).toBe('por-encima-del-maximo');
  });

  it('al ganar, subir es avanzar', () => {
    const ganar = (real: number) => compararRitmo({ objetivo: 'ganar-musculo', realPctSemana: real, previstoPctSemana: 0.25, maximoPctSemana: 0.5 }).estado;
    expect(ganar(0.6)).toBe('por-encima-del-maximo');
    expect(ganar(0.45)).toBe('mas-rapido-de-lo-previsto');
    expect(ganar(0.25)).toBe('segun-lo-previsto');
    expect(ganar(0.05)).toBe('sin-avance');
    expect(ganar(-0.3)).toBe('en-sentido-contrario');
  });

  it('sin déficit posible (previsto 0), perder algo es ir más rápido de lo previsto', () => {
    expect(perder(-0.4, 0, 1)).toBe('mas-rapido-de-lo-previsto');
    expect(perder(0, 0, 1)).toBe('sin-avance');
  });

  it('al mantener, hasta un 0,25 % por semana es estable', () => {
    const mantener = (real: number) => compararRitmo({ objetivo: 'mantener', realPctSemana: real }).estado;
    expect(mantener(0.2)).toBe('estable');
    expect(mantener(-0.25)).toBe('estable');
    expect(mantener(-0.4)).toBe('bajando');
    expect(mantener(0.4)).toBe('subiendo');
  });
});
