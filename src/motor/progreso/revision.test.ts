import { describe, expect, it } from 'vitest';
import { crearAzar, type Azar } from '../dieta/azar';
import { MINIMO_KCAL } from '../objetivo';
import { calcularPlanBase, type EntradaDePlan, type PlanBase } from '../plan';
import { sumarDias } from './fechas';
import { compararRitmo, type Pesaje } from './peso';
import {
  CAMBIO_MINIMO_KCAL,
  entradaVigente,
  revisionSemanal,
  RITMO_MINIMO_AL_AFLOJAR_PCT,
  type AjusteDeRevision,
  type AvisoDeRevision,
  type EntradaDeRevision,
  type IdDeAvisoDeRevision,
  type ResultadoDeRevision,
  type RevisionSemanal,
} from './revision';

const HOY = '2026-12-11';
const hace = (dias: number): string => sumarDias(HOY, -dias);

/** Un pesaje al día desde hace `dias` días hasta hoy: el peso de hoy más lo que cambia cada semana. */
function pesajes(pesoHoyKg: number, kgPorSemana: number, dias = 28): Pesaje[] {
  return Array.from({ length: dias + 1 }, (_, d) => ({ fecha: hace(d), pesoKg: pesoHoyKg - (kgPorSemana / 7) * d }));
}

// Hombre de 80 kg, 180 cm y 30 años, actividad moderada: gasto 2759 kcal; al 0,5 % semanal, 2319 kcal.
const base: EntradaDePlan = {
  fisicos: { sexo: 'hombre', edad: 30, pesoKg: 80, alturaCm: 180 },
  actividad: 'moderado',
  objetivo: 'perder-grasa',
  saludDelicada: false,
  requiereProfesional: false,
};

function planDe(entrada: EntradaDePlan): PlanBase {
  const r = calcularPlanBase(entrada);
  if (!r.ok) throw new Error(`No se esperaba un plan rechazado: ${r.motivo}`);
  return r.plan;
}
const conPeso = (entrada: EntradaDePlan, pesoKg: number): EntradaDePlan => ({ ...entrada, fisicos: { ...entrada.fisicos, pesoKg } });

type Revisada = RevisionSemanal & { avisos: AvisoDeRevision[]; ids: IdDeAvisoDeRevision[] };

function revisar(entrada: Partial<Omit<EntradaDeRevision, 'pesajes'>> & { pesajes: Pesaje[] }): Revisada {
  const r = revisionSemanal({ hoy: HOY, base, ...entrada });
  if (!r.ok) throw new Error(`No se esperaba: ${r.motivo}`);
  return { ...r.revision, avisos: r.avisos, ids: r.avisos.map((a) => a.id) };
}

function parada(r: ResultadoDeRevision): Extract<ResultadoDeRevision, { motivo: 'parada-de-seguridad' }> {
  if (r.ok || r.motivo !== 'parada-de-seguridad') throw new Error('se esperaba una parada');
  return r;
}

describe('revisión semanal: cuándo no se puede', () => {
  it('sin pesajes, primero hay que pesarse', () => {
    expect(revisionSemanal({ hoy: HOY, base, pesajes: [] })).toEqual({ ok: false, motivo: 'sin-pesaje-reciente', ultimoPesaje: null, avisos: [] });
  });

  it('con el último pesaje de hace más de una semana, también', () => {
    const r = revisionSemanal({ hoy: HOY, base, pesajes: [{ fecha: hace(8), pesoKg: 79 }] });
    expect(r).toEqual({ ok: false, motivo: 'sin-pesaje-reciente', ultimoPesaje: hace(8), avisos: [] });
  });

  it('la fecha de hoy tiene que existir', () => {
    expect(() => revisionSemanal({ hoy: '2026-13-01', base, pesajes: [] })).toThrow(RangeError);
  });
});

describe('revisión semanal: el peso de tendencia entra en el plan por calcularPlanBase (N2)', () => {
  it('con un solo pesaje reciente ya recalcula con ese peso', () => {
    const r = revisar({ pesajes: [{ fecha: hace(1), pesoKg: 74 }] });
    expect(r.pesoDeTendenciaKg).toBe(74);
    expect(r.pesoAnteriorKg).toBe(80);
    expect(r.motivo).toBe('peso-actualizado');
    expect(r.planSigueIgual).toBeNull();
    expect(r.ritmo.ok).toBe(false);
    expect(r.comparacion).toBeNull();
    // 74 kg: basal 1720, gasto 2666, déficit 74 × 0,005 × 1100 = 407.
    expect(r.despues.calorias.kcalObjetivo).toBeCloseTo(2259, 6);
    expect(r.antes?.calorias.kcalObjetivo).toBeCloseTo(2319, 6);
    expect(r.cambios?.kcal).toBeCloseTo(-60, 6);
    expect(r.hayCambios).toBe(true);
    expect(r.ajuste).toEqual({ fecha: HOY, pesoKg: 74 });
  });

  it('el después es exactamente lo que da calcularPlanBase con la entrada que se devuelve', () => {
    const r = revisar({ pesajes: pesajes(74, -0.4) });
    expect(r.entradaDespues).toEqual(conPeso(base, 74));
    expect(r.despues).toEqual(planDe(r.entradaDespues));
    expect(r.objetivoDespues).toBe('perder-grasa');
  });

  it('el peso de tendencia se redondea a 100 g', () => {
    const r = revisar({ pesajes: [{ fecha: hace(0), pesoKg: 79.4321 }] });
    expect(r.pesoDeTendenciaKg).toBe(79.4);
  });

  it('un pesaje disparatado hoy no cambia el plan', () => {
    const normal = revisar({ pesajes: pesajes(74, -0.4) });
    const conSusto = revisar({ pesajes: pesajes(74, -0.4).map((p) => (p.fecha === HOY ? { ...p, pesoKg: 77 } : p)) });
    expect(conSusto.pesoDeTendenciaKg).toBe(74);
    expect(conSusto.despues).toEqual(normal.despues);
    expect(conSusto.motivo).toBe('peso-actualizado');
  });

  it('según lo previsto: solo se actualiza el peso', () => {
    // 0,37 kg por semana con 74 kg es el 0,5 %.
    const r = revisar({ pesajes: pesajes(74, -0.37) });
    expect(r.comparacion?.estado).toBe('segun-lo-previsto');
    expect(r.comparacion?.realPctSemana).toBeCloseTo(0.5, 6);
    expect(r.ritmoPrevistoPctSemana).toBeCloseTo(0.5, 6);
    expect(r.motivo).toBe('peso-actualizado');
    expect(r.ids).toEqual([]);
  });
});

describe('revisión semanal: un cambio de menos de 50 kcal no es un cambio (RP1)', () => {
  it('con 2 kg menos el plan baja 20 kcal: el plan sigue igual', () => {
    const r = revisar({ pesajes: [{ fecha: hace(1), pesoKg: 78 }] });
    expect(r.pesoDeTendenciaKg).toBe(78);
    expect(r.motivo).toBe('sin-cambios');
    expect(r.planSigueIgual).toBe('cambio-pequeno');
    expect(r.entradaDespues).toEqual(base);
    expect(r.despues).toEqual(r.antes);
    expect(r.hayCambios).toBe(false);
    expect(r.cambios).toEqual({ kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0, aguaMl: 0 });
    // Guardar este ajuste no cambia nada: el plan que rige es el mismo.
    expect(r.ajuste).toEqual({ fecha: HOY, pesoKg: 80 });
    expect(calcularPlanBase(entradaVigente(base, r.ajuste))).toEqual({ ok: true, plan: r.antes });
  });

  it('con un ajuste anterior, lo conserva tal cual con la fecha de hoy', () => {
    const ajuste: AjusteDeRevision = { fecha: hace(21), pesoKg: 79.2, ritmoPctSemana: 0.2, ritmoDesde: hace(21) };
    const r = revisar({ ajuste, pesajes: pesajes(78, -0.39, 21) });
    expect(r.comparacion?.estado).toBe('segun-lo-previsto');
    expect(r.motivo).toBe('sin-cambios');
    expect(r.entradaDespues.ritmoPctSemana).toBe(0.2);
    expect(r.ajuste).toEqual({ fecha: HOY, pesoKg: 79.2, ritmoPctSemana: 0.2, ritmoDesde: hace(21) });
  });

  it('si nada cambia, lo dice', () => {
    const r = revisar({ pesajes: [{ fecha: hace(0), pesoKg: 80 }] });
    expect(r.hayCambios).toBe(false);
    expect(r.motivo).toBe('sin-cambios');
    expect(r.cambios).toEqual({ kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0, aguaMl: 0 });
  });

  it('a partir de 50 kcal sí se propone', () => {
    // 75 kg: −50 kcal justas.
    const r = revisar({ pesajes: [{ fecha: hace(1), pesoKg: 75 }] });
    expect(Math.abs(r.cambios!.kcal)).toBeGreaterThanOrEqual(CAMBIO_MINIMO_KCAL - 1e-6);
    expect(r.motivo).toBe('peso-actualizado');
  });

  it('un cambio de ritmo se propone aunque sea pequeño', () => {
    // Pidió el 1 % (el máximo); pierde el 1,03 %. Se pide el 0,97 %: unas 26 kcal más, pero es un cambio de ritmo.
    const r = revisar({ base: { ...base, ritmoPctSemana: 1 }, pesajes: pesajes(80, -0.824) });
    expect(r.motivo).toBe('ritmo-por-encima-del-maximo');
    expect(r.cambios!.kcal).toBeLessThan(CAMBIO_MINIMO_KCAL);
    expect(r.cambios!.kcal).toBeGreaterThan(0);
    expect(r.planSigueIgual).toBeNull();
  });
});

describe('revisión semanal: ritmo por encima del máximo (N3)', () => {
  it('avisa y afloja: suben las calorías', () => {
    // 1,2 kg por semana con 78 kg es el 1,54 %; el máximo es el 1 %.
    const r = revisar({ pesajes: pesajes(78, -1.2) });
    expect(r.comparacion?.estado).toBe('por-encima-del-maximo');
    expect(r.comparacion?.maximoPctSemana).toBe(1);
    expect(r.motivo).toBe('ritmo-por-encima-del-maximo');
    expect(r.ids).toEqual(['ritmo-por-encima-del-maximo']);
    const aviso = r.avisos[0];
    if (aviso?.id !== 'ritmo-por-encima-del-maximo') throw new Error('aviso inesperado');
    expect(aviso.ritmoPctSemana).toBeCloseTo(1.538, 3);
    expect(aviso.maximoPctSemana).toBe(1);
    // Sobra un 1,04 % semanal sobre el 0,5 % previsto: el ritmo pedido baja al suelo (0,05 %).
    expect(r.entradaDespues.ritmoPctSemana).toBe(RITMO_MINIMO_AL_AFLOJAR_PCT);
    // 2728 − 78 × 0,0005 × 1100 = 2685,1.
    expect(r.despues.calorias.kcalObjetivo).toBeCloseTo(2685.1, 6);
    expect(r.cambios?.kcal).toBeCloseTo(366.1, 6);
    expect(r.despues).toEqual(planDe(r.entradaDespues));
    expect(r.ajuste).toEqual({ fecha: HOY, pesoKg: 78, ritmoPctSemana: 0.05, ritmoDesde: HOY });
    // Lo que se espera en la realidad sigue siendo el ritmo del perfil, no el teórico del plan.
    expect(r.ritmoPrevistoPctSemana).toBeCloseTo(0.5, 6);
  });

  it('afloja justo lo que sobra cuando cabe', () => {
    // Pidió el 0,8 %; pierde 0,88 kg por semana con 80 kg (1,1 %). Sobra un 0,3 %: se pide el 0,5 %.
    const rapido = { ...base, ritmoPctSemana: 0.8 };
    const r = revisar({ base: rapido, pesajes: pesajes(80, -0.88) });
    expect(r.motivo).toBe('ritmo-por-encima-del-maximo');
    expect(r.entradaDespues.ritmoPctSemana).toBeCloseTo(0.5, 6);
    expect(r.despues.calorias.kcalObjetivo).toBeCloseTo(2319, 4);
  });

  it('con mucho peso manda el kilo por semana', () => {
    // 150 kg: el máximo es 1 kg por semana (0,667 %). Pierde 1,2 kg por semana (0,8 %).
    const r = revisar({ base: conPeso(base, 150), pesajes: pesajes(150, -1.2) });
    expect(r.comparacion?.maximoPctSemana).toBeCloseTo(0.6667, 4);
    expect(r.comparacion?.estado).toBe('por-encima-del-maximo');
    expect(r.motivo).toBe('ritmo-por-encima-del-maximo');
  });

  it('tras aflojar, el ritmo se mide desde ese día: no afloja dos veces con los mismos pesajes', () => {
    const ajuste: AjusteDeRevision = { fecha: hace(5), pesoKg: 78.9, ritmoPctSemana: 0.05, ritmoDesde: hace(5) };
    const r = revisar({ ajuste, pesajes: pesajes(78, -1.2) });
    expect(r.ritmo).toMatchObject({ ok: false, motivo: 'faltan-datos' });
    expect(r.motivo).toBe('sin-cambios');
    expect(r.entradaDespues.ritmoPctSemana).toBe(0.05);
    expect(r.ajuste).toEqual({ fecha: HOY, pesoKg: 78.9, ritmoPctSemana: 0.05, ritmoDesde: hace(5) });
  });

  it('si ya está en el suelo y sigue por encima del máximo, avisa de que no queda margen', () => {
    const ajuste: AjusteDeRevision = { fecha: hace(21), pesoKg: 81.6, ritmoPctSemana: 0.05, ritmoDesde: hace(21) };
    const r = revisar({ ajuste, pesajes: pesajes(78, -1.2, 21) });
    expect(r.ids).toEqual(['sin-margen-para-aflojar', 'ritmo-por-encima-del-maximo']);
    expect(r.avisos[0]).toEqual({ id: 'sin-margen-para-aflojar', repetido: false });
    expect(r.motivo).toBe('peso-actualizado');
    expect(r.entradaDespues.ritmoPctSemana).toBe(0.05);
    expect(r.ajuste.ritmoDesde).toBe(hace(21));
  });

  it('sin margen dos revisiones seguidas: texto de consulta (P9)', () => {
    const ajuste: AjusteDeRevision = { fecha: hace(21), pesoKg: 81.6, ritmoPctSemana: 0.05, ritmoDesde: hace(21) };
    const r = revisar({ ajuste, pesajes: pesajes(78, -1.2, 21), avisosAnteriores: ['ritmo-por-encima-del-maximo', 'sin-margen-para-aflojar'] });
    expect(r.avisos[0]).toEqual({ id: 'sin-margen-para-aflojar', repetido: true });
    const otra = revisar({ ajuste, pesajes: pesajes(78, -1.2, 21), avisosAnteriores: ['ritmo-por-encima-del-maximo'] });
    expect(otra.avisos[0]).toEqual({ id: 'sin-margen-para-aflojar', repetido: false });
  });

  it('los pesajes anteriores al día en que se fijó el objetivo no cuentan para el ritmo', () => {
    const r = revisar({ pesajes: pesajes(78, -1.2), inicioDelObjetivo: hace(6) });
    expect(r.ritmo).toMatchObject({ ok: false, motivo: 'faltan-datos' });
    expect(r.ids).toEqual([]);
    expect(r.motivo).not.toBe('ritmo-por-encima-del-maximo');
  });

  it('al ganar músculo más deprisa que el máximo, baja el superávit', () => {
    // 70 kg de partida; sube 0,5 kg por semana con 72 kg (0,69 %; máximo 0,5 %).
    const ganar: EntradaDePlan = { ...conPeso(base, 70), objetivo: 'ganar-musculo' };
    const r = revisar({ base: ganar, pesajes: pesajes(72, 0.5) });
    expect(r.motivo).toBe('ritmo-por-encima-del-maximo');
    expect(r.entradaDespues.ritmoPctSemana).toBe(0.05);
    // 72 kg: basal 1700, gasto 2635; superávit 72 × 0,0005 × 1100 = 39,6.
    expect(r.despues.calorias.kcalObjetivo).toBeCloseTo(2674.6, 6);
    expect(r.despues.calorias.kcalObjetivo).toBeLessThan(planDe(conPeso(ganar, 72)).calorias.kcalObjetivo);
  });

  it('los avisos van aparte de la propuesta (P9)', () => {
    const r = revisionSemanal({ hoy: HOY, base, pesajes: pesajes(78, -1.2) });
    if (!r.ok) throw new Error('se esperaba una revisión');
    expect(r.avisos.map((a) => a.id)).toEqual(['ritmo-por-encima-del-maximo']);
    expect(r.revision).not.toHaveProperty('avisos');
  });
});

describe('revisión semanal: 21 días para cambiar el plan por el ritmo (P2)', () => {
  /** Al empezar una dieta: 1,5 kg de agua que se van con vida media de 4 días, más el 0,5 % previsto, sin ruido (apartado 22). */
  function primerasSemanas(diasDeDieta: number): Pesaje[] {
    const inicio = hace(diasDeDieta);
    return Array.from({ length: diasDeDieta + 1 }, (_, t) => ({
      fecha: sumarDias(inicio, t),
      pesoKg: 80 * 0.995 ** (t / 7) - 1.5 * (1 - 0.5 ** (t / 4)),
    }));
  }

  it('día 14 de una dieta: mide el 1,28 % con un 0,5 % real; solo avisa, sin cambiar el plan', () => {
    const r = revisar({ pesajes: primerasSemanas(14), inicioDelObjetivo: hace(14) });
    expect(r.comparacion?.realPctSemana).toBeCloseTo(1.28, 1);
    expect(r.comparacion?.estado).toBe('por-encima-del-maximo');
    expect(r.ids).toEqual(['ritmo-rapido-por-confirmar']);
    expect(r.motivo).not.toBe('ritmo-por-encima-del-maximo');
    expect(r.entradaDespues.ritmoPctSemana).toBeUndefined();
    expect(r.ajuste.ritmoDesde).toBeUndefined();
  });

  it('día 21: el agua ya se ha ido (0,97 %) y no hay aviso', () => {
    const r = revisar({ pesajes: primerasSemanas(21), inicioDelObjetivo: hace(21) });
    expect(r.comparacion?.realPctSemana).toBeCloseTo(0.97, 1);
    expect(r.comparacion?.estado).toBe('mas-rapido-de-lo-previsto');
    expect(r.ids).toEqual([]);
  });

  it('el mismo exceso afloja con 21 días y no con 20', () => {
    const veinte = revisar({ pesajes: pesajes(78, -1.2, 20) });
    expect(veinte.ids).toEqual(['ritmo-rapido-por-confirmar']);
    expect(veinte.entradaDespues.ritmoPctSemana).toBeUndefined();
    const veintiuno = revisar({ pesajes: pesajes(78, -1.2, 21) });
    expect(veintiuno.ids).toEqual(['ritmo-por-encima-del-maximo']);
    expect(veintiuno.motivo).toBe('ritmo-por-encima-del-maximo');
  });

  it('hacen falta también 5 pesajes: con uno por semana, 21 días son 4 y no bastan', () => {
    const semanales = [0, 7, 14, 21].map((d) => ({ fecha: hace(d), pesoKg: 78 + (1.2 / 7) * d }));
    const r = revisar({ pesajes: semanales });
    expect(r.ritmo).toMatchObject({ ok: false, motivo: 'faltan-datos' });
    expect(r.motivo).not.toBe('ritmo-por-encima-del-maximo');
  });

  it('una semana muy rápida no afloja', () => {
    const r = revisar({ pesajes: pesajes(78, -1.5, 7) });
    expect(r.ritmo).toMatchObject({ ok: false, motivo: 'faltan-datos' });
    expect(r.ids).toEqual([]);
    expect(r.entradaDespues.ritmoPctSemana).toBeUndefined();
  });

  it('deshacer un afloje también espera a los 21 días', () => {
    const ajuste: AjusteDeRevision = { fecha: hace(14), pesoKg: 78, ritmoPctSemana: 0.05, ritmoDesde: hace(14) };
    const r = revisar({ ajuste, pesajes: pesajes(78, 0, 14) });
    expect(r.comparacion?.estado).toBe('sin-avance');
    expect(r.motivo).not.toBe('ritmo-recuperado');
    expect(r.entradaDespues.ritmoPctSemana).toBe(0.05);
    expect(r.ids).toEqual(['sin-avance']);
  });
});

describe('revisión semanal: con ritmo prudente, el corte es 1,5 veces el recomendado (P3)', () => {
  const delicada: EntradaDePlan = { ...base, saludDelicada: true };

  it('perdiendo el 0,7 % no hay aviso: el corte es el 0,75 %', () => {
    const r = revisar({ base: delicada, pesajes: pesajes(80, -0.56) });
    expect(r.comparacion?.maximoPctSemana).toBeCloseTo(0.75, 9);
    expect(r.comparacion?.estado).toBe('segun-lo-previsto');
    expect(r.ids).toEqual([]);
  });

  it('perdiendo el 0,9 % sí: avisa y afloja, y el plan sigue sin pedir más que el recomendado', () => {
    // Real 0,9 %; previsto 0,5 %: se pide 0,5 + (0,5 − 0,9) = 0,1 %.
    const r = revisar({ base: delicada, pesajes: pesajes(80, -0.72) });
    expect(r.comparacion?.estado).toBe('por-encima-del-maximo');
    expect(r.ids).toEqual(['ritmo-por-encima-del-maximo']);
    expect(r.entradaDespues.ritmoPctSemana).toBeCloseTo(0.1, 6);
    // 2759 − 80 × 0,001 × 1100 = 2671.
    expect(r.despues.calorias.kcalObjetivo).toBeCloseTo(2671, 4);
    expect(r.despues.avisos).toContain('modo-prudente');
  });

  it('el mismo 0,7 % sin ritmo prudente tampoco pasa del máximo', () => {
    const r = revisar({ pesajes: pesajes(80, -0.56) });
    expect(r.comparacion?.estado).toBe('segun-lo-previsto');
    expect(r.comparacion?.maximoPctSemana).toBe(1);
    expect(r.ids).toEqual([]);
  });

  it('caso del revisor: ritmo prudente perdiendo justo lo previsto, con el vaivén del peso, casi nunca avisa', () => {
    // 80 kg, 0,5 % semanal real, vaivén diario de 0,4 kg (cifra supuesta, la misma del revisor), 28 días a diario.
    const azar = crearAzar(20261212);
    let conCorte = 0;
    let sinCorte = 0;
    const repeticiones = 200;
    for (let i = 0; i < repeticiones; i++) {
      const r = revisar({ base: delicada, pesajes: conVaiven(azar, 80, 0.5, 28, 0.4) });
      if (r.ids.includes('ritmo-por-encima-del-maximo')) conCorte += 1;
      // Lo que pasaba antes de P3: el corte en el recomendado (0,5 %).
      const antes = compararRitmo({ objetivo: 'perder-grasa', realPctSemana: -r.comparacion!.realPctSemana, previstoPctSemana: 0.5, maximoPctSemana: 0.5 });
      if (antes.estado === 'por-encima-del-maximo') sinCorte += 1;
    }
    expect(conCorte / repeticiones).toBeLessThanOrEqual(0.02);
    expect(sinCorte / repeticiones).toBeGreaterThan(0.35);
    expect(sinCorte / repeticiones).toBeLessThan(0.65);
  });
});

/** Normal estándar con Box-Muller, a partir del azar reproducible del motor de dietas. */
function normal(azar: Azar): number {
  const u = 1 - azar.siguiente();
  const v = azar.siguiente();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Pesajes diarios de los últimos `dias` días con un ritmo real de `pctSemana` de pérdida y un vaivén diario al azar. */
function conVaiven(azar: Azar, pesoInicialKg: number, pctSemana: number, dias: number, vaivenKg: number): Pesaje[] {
  return Array.from({ length: dias + 1 }, (_, t) => ({
    fecha: hace(dias - t),
    pesoKg: pesoInicialKg * (1 - pctSemana / 100) ** (t / 7) + vaivenKg * normal(azar),
  }));
}

describe('revisión semanal: si no se avanza, no aprieta', () => {
  it('peso parado: el plan es el del perfil con el peso de hoy, ni una caloría menos', () => {
    const r = revisar({ pesajes: pesajes(80, 0) });
    expect(r.comparacion?.estado).toBe('sin-avance');
    expect(r.ids).toEqual(['sin-avance']);
    expect(r.motivo).toBe('sin-cambios');
    expect(r.despues).toEqual(planDe(base));
    expect(r.hayCambios).toBe(false);
  });

  it('peso subiendo con objetivo de perder: tampoco aprieta', () => {
    const r = revisar({ pesajes: pesajes(86, 0.4) });
    expect(r.comparacion?.estado).toBe('en-sentido-contrario');
    expect(r.ids).toEqual(['sin-avance']);
    expect(r.despues).toEqual(planDe(conPeso(base, 86)));
    // Con más peso el gasto estimado sube: las calorías no bajan.
    expect(r.despues.calorias.kcalObjetivo).toBeGreaterThan(planDe(base).calorias.kcalObjetivo);
  });

  it('más lento de lo previsto: no avisa ni cambia el ritmo', () => {
    // 0,156 kg por semana con 78 kg es el 0,2 %.
    const r = revisar({ pesajes: pesajes(78, -0.156) });
    expect(r.comparacion?.estado).toBe('mas-lento-de-lo-previsto');
    expect(r.ids).toEqual([]);
    expect(r.entradaDespues.ritmoPctSemana).toBeUndefined();
  });

  it('no compensa el retraso: el plan no depende de lo que pasó antes de las últimas cuatro semanas', () => {
    const recientes = pesajes(80, 0);
    const antiguosBajando = Array.from({ length: 10 }, (_, i) => ({ fecha: hace(40 + i), pesoKg: 84 + i }));
    const antiguosSubiendo = Array.from({ length: 10 }, (_, i) => ({ fecha: hace(40 + i), pesoKg: 76 - i }));
    const a = revisar({ pesajes: [...antiguosBajando, ...recientes] });
    const b = revisar({ pesajes: [...antiguosSubiendo, ...recientes] });
    expect(a.despues).toEqual(b.despues);
    expect(a.despues).toEqual(planDe(base));
  });

  it('tras un afloje, si el peso se frena, vuelve al ritmo del perfil y no lo pasa', () => {
    const ajuste: AjusteDeRevision = { fecha: hace(21), pesoKg: 78, ritmoPctSemana: 0.05, ritmoDesde: hace(21) };
    const r = revisar({ ajuste, pesajes: pesajes(78, 0, 21) });
    expect(r.comparacion?.estado).toBe('sin-avance');
    expect(r.motivo).toBe('ritmo-recuperado');
    expect(r.ids).toEqual([]);
    expect(r.antes?.calorias.kcalObjetivo).toBeCloseTo(2685.1, 6);
    expect(r.despues).toEqual(planDe(conPeso(base, 78)));
    expect(r.despues.calorias.kcalObjetivo).toBeCloseTo(2299, 6);
    expect(r.ajuste).toEqual({ fecha: HOY, pesoKg: 78, ritmoDesde: HOY });
  });

  it('tras un afloje, si va más lento, recupera solo lo que falta', () => {
    // Pedido 0,05 %; real 0,2 %; faltan 0,3 puntos para el 0,5 % del perfil: se pide 0,35 %.
    const ajuste: AjusteDeRevision = { fecha: hace(21), pesoKg: 78.5, ritmoPctSemana: 0.05, ritmoDesde: hace(21) };
    const r = revisar({ ajuste, pesajes: pesajes(78, -0.156, 21) });
    expect(r.motivo).toBe('ritmo-recuperado');
    expect(r.entradaDespues.ritmoPctSemana).toBeCloseTo(0.35, 6);
    // 2728 − 78 × 0,0035 × 1100 = 2427,7.
    expect(r.despues.calorias.kcalObjetivo).toBeCloseTo(2427.7, 4);
    expect(r.ajuste.ritmoDesde).toBe(HOY);
  });

  it('en ningún caso propone menos calorías que el plan del perfil con el peso de hoy, ni menos que el mínimo', () => {
    const ajustes: (AjusteDeRevision | undefined)[] = [
      undefined,
      { fecha: hace(21), pesoKg: 90, ritmoPctSemana: 0.05, ritmoDesde: hace(21) },
      { fecha: hace(21), pesoKg: 90, ritmoPctSemana: 0.3, ritmoDesde: hace(21) },
      // Un ajuste estropeado que pide más ritmo que el perfil no puede apretar.
      { fecha: hace(21), pesoKg: 90, ritmoPctSemana: 3, ritmoDesde: hace(21) },
    ];
    let casos = 0;
    for (const sexo of ['hombre', 'mujer'] as const) {
      for (const pesoKg of [62, 80, 89, 110, 150]) {
        for (const kgPorSemana of [-2, -1, -0.5, -0.2, 0, 0.5]) {
          for (const ritmoPctSemana of [undefined, 0.3, 1]) {
            for (const ajuste of ajustes) {
              const perfil: EntradaDePlan = { ...base, fisicos: { ...base.fisicos, sexo, pesoKg: 90 }, ...(ritmoPctSemana !== undefined ? { ritmoPctSemana } : {}) };
              const r = revisar({ base: perfil, ...(ajuste ? { ajuste } : {}), pesajes: pesajes(pesoKg, kgPorSemana, 21) });
              const delPerfil = planDe(conPeso(perfil, pesoKg)).calorias.kcalObjetivo;
              // RP1: si el plan sigue igual por un cambio pequeño, puede quedar por debajo, pero menos de 50 kcal.
              const margen = r.planSigueIgual === 'cambio-pequeno' ? CAMBIO_MINIMO_KCAL : 0;
              expect(r.despues.calorias.kcalObjetivo).toBeGreaterThanOrEqual(delPerfil - margen - 1e-6);
              expect(r.despues.calorias.kcalObjetivo).toBeGreaterThanOrEqual(MINIMO_KCAL[sexo]);
              expect(r.despues).toEqual(planDe(r.entradaDespues));
              casos += 1;
            }
          }
        }
      }
    }
    expect(casos).toBe(720);
  });
});

describe('revisión semanal: paradas de seguridad', () => {
  // Mujer de 165 cm: IMC 18,5 son 50,4 kg; IMC 16, 43,6 kg.
  const mujer: EntradaDePlan = { ...base, fisicos: { sexo: 'mujer', edad: 30, pesoKg: 52, alturaCm: 165 } };

  it('perdiendo sin peso deseado, se detiene al llegar a IMC 18,5 y ofrece mantener', () => {
    const r = parada(revisionSemanal({ hoy: HOY, base: mujer, pesajes: pesajes(50, -0.2) }));
    expect(r.parada).toBe('perder-con-peso-bajo');
    expect(r.pesoDeTendenciaKg).toBe(50);
    expect(r.antes).toEqual(planDe(mujer));
    expect(r.mantener?.entrada.objetivo).toBe('mantener');
    expect(r.mantener?.plan).toEqual(planDe({ ...conPeso(mujer, 50), objetivo: 'mantener' }));
    expect(r.mantener?.plan.calorias.ajusteDiarioKcal).toBe(0);
  });

  it('justo por encima de IMC 18,5 todavía hay plan', () => {
    const r = revisionSemanal({ hoy: HOY, base: mujer, pesajes: pesajes(50.5, -0.2) });
    expect(r.ok).toBe(true);
  });

  it('con IMC por debajo de 16 no hay ningún plan, tampoco de mantener', () => {
    const r = revisionSemanal({ hoy: HOY, base: mujer, pesajes: pesajes(43, -0.2) });
    expect(r).toMatchObject({ ok: false, motivo: 'parada-de-seguridad', parada: 'peso-muy-bajo', mantener: null });
  });

  it('también al mantener o al ganar: con IMC por debajo de 16 se para', () => {
    const r = revisionSemanal({ hoy: HOY, base: { ...mujer, objetivo: 'mantener' }, pesajes: pesajes(43, 0) });
    expect(r).toMatchObject({ ok: false, motivo: 'parada-de-seguridad', parada: 'peso-muy-bajo', desde: HOY });
  });

  it('un peso deseado que deja el IMC por debajo de 18,5 sigue parando', () => {
    const r = revisionSemanal({ hoy: HOY, base: { ...mujer, pesoDeseadoKg: 48 }, pesajes: pesajes(52, -0.2) });
    expect(r).toMatchObject({ ok: false, motivo: 'parada-de-seguridad', parada: 'peso-deseado-bajo' });
  });

  it('con «requiere profesional» no hay cifras de ninguna clase', () => {
    const r = revisionSemanal({ hoy: HOY, base: { ...base, requiereProfesional: true }, pesajes: pesajes(80, 0) });
    expect(r).toEqual({
      ok: false,
      motivo: 'parada-de-seguridad',
      parada: 'requiere-profesional',
      desde: HOY,
      pesoDeTendenciaKg: 80,
      pesoParaParadasKg: 80,
      antes: null,
      mantener: null,
      avisos: [],
    });
  });

  it('respeta el mínimo de calorías', () => {
    // Mujer de 50 kg, 155 cm, 40 años, sedentaria: el déficit la dejaría por debajo de 1200.
    const menuda: EntradaDePlan = { ...base, fisicos: { sexo: 'mujer', edad: 40, pesoKg: 50, alturaCm: 155 }, actividad: 'sedentario' };
    const r = revisar({ base: menuda, pesajes: pesajes(49.5, 0) });
    expect(r.despues.calorias.kcalObjetivo).toBeGreaterThanOrEqual(1200);
    expect(r.despues.calorias.avisos).toContain('minimo-aplicado');
    expect(r.despues).toEqual(planDe(r.entradaDespues));
  });

  it('sin déficit posible y perdiendo demasiado deprisa: avisa de que no queda margen', () => {
    // Mujer de 48 kg, 150 cm, 60 años, sedentaria: gasto 1147,8 kcal, por debajo del mínimo de 1200.
    const sinDeficit: EntradaDePlan = { ...base, fisicos: { sexo: 'mujer', edad: 60, pesoKg: 48, alturaCm: 150 }, actividad: 'sedentario' };
    const r = revisar({ base: sinDeficit, pesajes: pesajes(48, -0.6) });
    expect(r.despues.avisos).toContain('deficit-no-viable');
    expect(r.ritmoPrevistoPctSemana).toBe(0);
    expect(r.comparacion?.estado).toBe('por-encima-del-maximo');
    expect(r.ids).toEqual(['sin-margen-para-aflojar', 'ritmo-por-encima-del-maximo']);
    expect(r.despues.calorias.kcalObjetivo).toBeGreaterThanOrEqual(1200);
  });
});

describe('revisión semanal: las paradas usan el menor entre la tendencia y la mediana de 7 días (P1)', () => {
  const mujer: EntradaDePlan = { ...base, fisicos: { sexo: 'mujer', edad: 30, pesoKg: 52, alturaCm: 165 } };
  /** Tres semanas en 52 kg y 2 kg perdidos en la última, a diario (apartado 22, «Retraso de la tendencia»). */
  const caidaDiaria = Array.from({ length: 29 }, (_, d) => ({ fecha: hace(d), pesoKg: d >= 7 ? 52 : 50 + (2 * d) / 7 }));
  /** Lo mismo con un pesaje por semana: 52, 52, 52, 52 y 50. */
  const caidaSemanal = [28, 21, 14, 7, 0].map((d) => ({ fecha: hace(d), pesoKg: d === 0 ? 50 : 52 }));

  it('caso del revisor, un pesaje por semana: la tendencia dice 52 kg; la parada usa 50 kg y salta', () => {
    const r = parada(revisionSemanal({ hoy: HOY, base: mujer, pesajes: caidaSemanal }));
    expect(r.pesoDeTendenciaKg).toBe(52);
    expect(r.pesoParaParadasKg).toBe(50);
    expect(r.parada).toBe('perder-con-peso-bajo');
    expect(r.desde).toBe(HOY);
    // El plan de mantener se calcula con la tendencia (P1: «el plan puede seguir calculándose con la tendencia»).
    expect(r.mantener?.entrada.fisicos.pesoKg).toBe(52);
    expect(r.mantener?.plan).toEqual(planDe({ ...mujer, objetivo: 'mantener' }));
  });

  it('caso del revisor, a diario: la tendencia dice 52 kg y la parada usa la mediana, 50,9 kg', () => {
    const r = revisar({ base: mujer, pesajes: caidaDiaria });
    expect(r.pesoDeTendenciaKg).toBe(52);
    expect(r.pesoParaParadasKg).toBeCloseTo(50.857, 3);
    // Con 165 cm el corte (50,37 kg) queda por debajo: hay plan, calculado con la tendencia.
    expect(r.entradaDespues.fisicos.pesoKg).toBe(52);
    // Con 167 cm el corte es 51,6 kg: la tendencia sola no pararía; la mediana sí.
    const alta: EntradaDePlan = { ...mujer, fisicos: { ...mujer.fisicos, alturaCm: 167 } };
    expect(calcularPlanBase(alta).ok).toBe(true);
    const p = parada(revisionSemanal({ hoy: HOY, base: alta, pesajes: caidaDiaria }));
    expect(p.parada).toBe('perder-con-peso-bajo');
    expect(p.pesoDeTendenciaKg).toBe(52);
  });

  it('un solo pesaje bajo no hace saltar la parada: la mediana de la semana no se asusta', () => {
    const conSusto = pesajes(51, -0.1).map((p) => (p.fecha === HOY ? { ...p, pesoKg: 49.5 } : p));
    const r = revisar({ base: mujer, pesajes: conSusto });
    expect(r.pesoParaParadasKg).toBeGreaterThan(50.5);
  });
});

describe('revisión semanal: una parada por IMC no se deshace sola (P6)', () => {
  const mujer: EntradaDePlan = { ...base, fisicos: { sexo: 'mujer', edad: 30, pesoKg: 52, alturaCm: 165 } };
  // Uno por semana: 50,2 kg hace dos semanas (por debajo de 50,37), y después vuelve a subir.
  const vaivenSemanal: Pesaje[] = [
    { fecha: hace(28), pesoKg: 52 },
    { fecha: hace(21), pesoKg: 51.5 },
    { fecha: hace(14), pesoKg: 50.2 },
    { fecha: hace(7), pesoKg: 51 },
    { fecha: hace(0), pesoKg: 51.2 },
  ];

  it('aunque hoy quede por encima del corte, sigue la parada desde el día en que saltó, con el plan de mantener', () => {
    const r = parada(revisionSemanal({ hoy: HOY, base: mujer, pesajes: vaivenSemanal, inicioDelObjetivo: hace(30) }));
    expect(r.pesoParaParadasKg).toBeGreaterThan(50.37);
    expect(r.parada).toBe('perder-con-peso-bajo');
    expect(r.desde).toBe(hace(14));
    expect(r.mantener?.entrada.objetivo).toBe('mantener');
  });

  it('tras repetir el cuestionario (nueva fecha de inicio), vuelve a haber plan', () => {
    const r = revisionSemanal({ hoy: HOY, base: mujer, pesajes: vaivenSemanal, inicioDelObjetivo: hace(10) });
    expect(r.ok).toBe(true);
  });

  it('al mantener no aplica: no hay plan de pérdida que retener', () => {
    const r = revisionSemanal({ hoy: HOY, base: { ...mujer, objetivo: 'mantener' }, pesajes: vaivenSemanal });
    expect(r.ok).toBe(true);
  });
});

describe('revisión semanal: peso deseado alcanzado', () => {
  it('al llegar al peso deseado propone mantener', () => {
    const r = revisar({ base: { ...base, pesoDeseadoKg: 78 }, pesajes: pesajes(77.8, -0.4) });
    expect(r.motivo).toBe('objetivo-alcanzado');
    expect(r.objetivoDespues).toBe('mantener');
    expect(r.entradaDespues.pesoDeseadoKg).toBeUndefined();
    // 77,8 kg: basal 1758, gasto 2724,9; al mantener, eso mismo.
    expect(r.despues.calorias.kcalObjetivo).toBeCloseTo(2724.9, 6);
    expect(r.despues.calorias.ajusteDiarioKcal).toBe(0);
    expect(r.ajuste).toEqual({ fecha: HOY, pesoKg: 77.8 });
  });

  it('un kilo por encima todavía no', () => {
    const r = revisar({ base: { ...base, pesoDeseadoKg: 78 }, pesajes: pesajes(79, -0.4) });
    expect(r.motivo).not.toBe('objetivo-alcanzado');
    expect(r.objetivoDespues).toBe('perder-grasa');
  });

  it('al ganar, se alcanza por arriba', () => {
    const ganar: EntradaDePlan = { ...conPeso(base, 70), objetivo: 'ganar-musculo', pesoDeseadoKg: 73 };
    expect(revisar({ base: ganar, pesajes: pesajes(73.1, 0.15) }).motivo).toBe('objetivo-alcanzado');
    expect(revisar({ base: ganar, pesajes: pesajes(72, 0.15) }).motivo).not.toBe('objetivo-alcanzado');
  });
});

describe('revisión semanal: mantener y ganar', () => {
  const mantener: EntradaDePlan = { ...base, objetivo: 'mantener' };
  const ganar: EntradaDePlan = { ...conPeso(base, 70), objetivo: 'ganar-musculo' };

  it('al mantener con el peso estable solo actualiza el peso', () => {
    const r = revisar({ base: mantener, pesajes: pesajes(80.5, 0.1) });
    expect(r.comparacion?.estado).toBe('estable');
    expect(r.ids).toEqual([]);
    expect(r.ritmoPrevistoPctSemana).toBe(0);
  });

  it('caso del revisor: al mantener perdiendo el 1 % semanal, avisa y no baja las calorías (P5)', () => {
    // De 80 a 76,8 kg en cuatro semanas. Antes de P5 el plan bajaba de 2759 a 2709 kcal.
    const r = revisar({ base: mantener, pesajes: pesajes(76.8, -0.8) });
    expect(r.comparacion?.estado).toBe('bajando');
    expect(r.ids).toEqual(['perdida-no-buscada']);
    expect(planDe(conPeso(mantener, 76.8)).calorias.kcalObjetivo).toBeCloseTo(2709.4, 1);
    expect(r.planSigueIgual).toBe('perdida-no-buscada');
    expect(r.motivo).toBe('sin-cambios');
    expect(r.despues).toEqual(r.antes);
    expect(r.despues.calorias.kcalObjetivo).toBeCloseTo(2759, 0);
    expect(r.ajuste).toEqual({ fecha: HOY, pesoKg: 80 });
  });

  it('caso del revisor: al ganar músculo perdiendo peso, tampoco baja las calorías (P5)', () => {
    // Pierde 0,4 kg por semana con 69 kg (0,58 %).
    const r = revisar({ base: ganar, pesajes: pesajes(69, -0.4) });
    expect(r.comparacion?.estado).toBe('en-sentido-contrario');
    expect(r.ids).toEqual(['perdida-no-buscada', 'sin-avance']);
    expect(planDe(conPeso(ganar, 69)).calorias.kcalObjetivo).toBeLessThan(planDe(ganar).calorias.kcalObjetivo);
    expect(r.despues).toEqual(planDe(ganar));
    expect(r.planSigueIgual).toBe('perdida-no-buscada');
  });

  it('al ganar músculo, el corte de la pérdida no buscada es el 0,25 % por semana, como al mantener (P5)', () => {
    // 0,2 % por semana a la baja: está en el ruido; solo «sin avance».
    const r = revisar({ base: ganar, pesajes: pesajes(70, -0.14) });
    expect(r.comparacion?.realPctSemana).toBeCloseTo(-0.2, 6);
    expect(r.ids).toEqual(['sin-avance']);
  });

  it('con pérdida no buscada, si el plan nuevo trae más calorías, se propone', () => {
    // Un ajuste guardado con menos peso: el plan de hoy (79 kg) trae más que el vigente (75 kg).
    const r = revisar({ base: mantener, ajuste: { fecha: hace(7), pesoKg: 75 }, pesajes: pesajes(79, -0.4) });
    expect(r.ids).toContain('perdida-no-buscada');
    expect(r.planSigueIgual).toBeNull();
    expect(r.cambios!.kcal).toBeGreaterThan(0);
  });
});

describe('revisión semanal: pérdida no buscada del 5 % en unos 6 meses (P4)', () => {
  const mantener: EntradaDePlan = { ...base, objetivo: 'mantener' };

  it('al mantener, un 6 % perdido en cuatro meses: aviso de consulta, el primero de la lista', () => {
    // Un pesaje por semana: de 80 kg hace 17 semanas a 75,2 kg hoy.
    const semanales = Array.from({ length: 18 }, (_, w) => ({ fecha: hace(7 * w), pesoKg: 75.2 + (4.8 * w) / 17 }));
    const r = revisar({ base: mantener, pesajes: semanales });
    expect(r.ids[0]).toBe('perdida-no-buscada-acumulada');
    const aviso = r.avisos[0];
    if (aviso?.id !== 'perdida-no-buscada-acumulada') throw new Error('aviso inesperado');
    expect(aviso.pct).toBeCloseTo(6, 6);
    expect(aviso.desde).toBe(hace(119));
    expect(aviso.meses).toBe(4);
    // Mientras está el aviso, el plan no baja (P5).
    expect(r.despues.calorias.kcalObjetivo).toBeGreaterThanOrEqual(r.antes!.calorias.kcalObjetivo);
  });

  it('una pérdida lenta (0,2 % por semana) no da aviso semanal, pero el 5,5 % en seis meses sí', () => {
    const semanales = Array.from({ length: 27 }, (_, w) => ({ fecha: hace(7 * w), pesoKg: 75.6 + (4.4 * w) / 26 }));
    const r = revisar({ base: mantener, pesajes: semanales });
    expect(r.ids).toEqual(['perdida-no-buscada-acumulada']);
    expect(r.planSigueIgual).toBe('perdida-no-buscada');
  });

  it('si el objetivo se fijó hace menos de 6 meses, se compara también con el peso de entonces', () => {
    const conPerfil = conPeso(mantener, 82);
    const r = revisar({ base: conPerfil, pesajes: pesajes(77.5, -0.3, 21), inicioDelObjetivo: hace(40) });
    const aviso = r.avisos.find((a) => a.id === 'perdida-no-buscada-acumulada');
    if (aviso?.id !== 'perdida-no-buscada-acumulada') throw new Error('se esperaba el aviso');
    expect(aviso.desde).toBe(hace(40));
    expect(aviso.pesoDeReferenciaKg).toBe(82);
    expect(aviso.pct).toBeCloseTo(((82 - 77.5) / 82) * 100, 6);
  });

  it('un 4 % no basta, y al perder grasa nunca se avisa', () => {
    expect(revisar({ base: mantener, pesajes: pesajes(76.8, -0.8) }).ids).not.toContain('perdida-no-buscada-acumulada');
    expect(revisar({ pesajes: pesajes(70, -0.6) }).ids).not.toContain('perdida-no-buscada-acumulada');
  });

  it('el aviso sigue aunque haya parada (P9)', () => {
    const mujer: EntradaDePlan = { ...base, objetivo: 'mantener', fisicos: { sexo: 'mujer', edad: 30, pesoKg: 48, alturaCm: 165 } };
    const semanales = Array.from({ length: 10 }, (_, w) => ({ fecha: hace(7 * w), pesoKg: 43 + (5 * w) / 9 }));
    const r = parada(revisionSemanal({ hoy: HOY, base: mujer, pesajes: semanales }));
    expect(r.parada).toBe('peso-muy-bajo');
    expect(r.avisos.map((a) => a.id)).toContain('perdida-no-buscada-acumulada');
  });
});

describe('entrada del plan vigente', () => {
  it('sin revisión aceptada, la del perfil', () => {
    expect(entradaVigente(base)).toBe(base);
  });

  it('con revisión, su peso; el ritmo solo si la revisión aflojó', () => {
    expect(entradaVigente(base, { fecha: hace(3), pesoKg: 78.2 })).toEqual(conPeso(base, 78.2));
    expect(entradaVigente(base, { fecha: hace(3), pesoKg: 78.2, ritmoPctSemana: 0.2 })).toEqual({ ...conPeso(base, 78.2), ritmoPctSemana: 0.2 });
  });

  it('el ritmo de una revisión nunca es más rápido que el del perfil', () => {
    expect(entradaVigente(base, { fecha: hace(3), pesoKg: 78, ritmoPctSemana: 0.9 }).ritmoPctSemana).toBe(0.5);
    expect(entradaVigente({ ...base, ritmoPctSemana: 0.7 }, { fecha: hace(3), pesoKg: 78, ritmoPctSemana: 0.9 }).ritmoPctSemana).toBe(0.7);
  });

  it('un ritmo guardado imposible se lee como el más flojo', () => {
    expect(entradaVigente(base, { fecha: hace(3), pesoKg: 78, ritmoPctSemana: 0 }).ritmoPctSemana).toBe(0.05);
    expect(entradaVigente(base, { fecha: hace(3), pesoKg: 78, ritmoPctSemana: Number.NaN }).ritmoPctSemana).toBe(0.05);
  });

  it('al mantener no hay ritmo que guardar', () => {
    const mantener: EntradaDePlan = { ...base, objetivo: 'mantener' };
    expect(entradaVigente(mantener, { fecha: hace(3), pesoKg: 78, ritmoPctSemana: 0.2 }).ritmoPctSemana).toBeUndefined();
  });
});
