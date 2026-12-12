import { describe, expect, it } from 'vitest';
import { sumarDias } from './fechas';
import { resumenDeHoy, type EntradaDeHoy } from './hoy';
import type { Cantidades, ObjetivoDelDia } from './tipos';

// Viernes 11 de diciembre de 2026.
const HOY = '2026-12-11';
const hace = (dias: number): string => sumarDias(HOY, -dias);

const objetivo: ObjetivoDelDia = { kcal: 2000, proteinaG: 150, grasaG: 60, carbohidratosG: 215, kcalMinimo: 1500 };
const c = (kcal: number, proteinaG = 0, grasaG = 0, carbohidratosG = 0): Cantidades => ({ kcal, proteinaG, grasaG, carbohidratosG });

const comidas = [
  { momento: 'desayuno', kcal: 400 },
  { momento: 'comida', kcal: 700 },
  { momento: 'merienda', kcal: 200 },
  { momento: 'cena', kcal: 700 },
];

function entrada(cambios: Partial<EntradaDeHoy> = {}): EntradaDeHoy {
  return {
    hoy: HOY,
    dieta: { objetivo, comidas },
    registrado: [],
    sesion: null,
    agua: { bebidoMl: 0, objetivoMl: { descanso: 2000, conEntreno: 2500 } },
    objetivo: { tipo: 'perder-grasa', fechaInicio: hace(3), fechaLimite: sumarDias(HOY, 60) },
    revision: { hayPlan: true, inicio: hace(3), ultimoPesaje: hace(1) },
    copia: { ultima: hace(2), cadaDias: 14 },
    ...cambios,
  };
}

describe('hoy', () => {
  it('un día recién empezado: primera comida, descanso, toda el agua por beber y nada que avisar', () => {
    const r = resumenDeHoy(entrada());
    expect(r.fecha).toBe(HOY);
    expect(r.diaDeLaSemana).toBe(4);
    expect(r.dieta?.siguienteComida).toEqual({ posicion: 0, momento: 'desayuno', kcal: 400 });
    expect(r.dieta).toMatchObject({ comidasPrevistas: 4, comidasRegistradas: 0, quedanKcal: 2000, estadoDeCalorias: 'en-curso' });
    expect(r.sesion).toEqual({ estado: 'descanso' });
    expect(r.agua).toEqual({ objetivoMl: 2000, bebidoMl: 0, faltaMl: 2000, pct: 0 });
    expect(r.vigencia).toEqual({ estado: 'vigente' });
    expect(r.revision).toEqual({ toca: false, diasDesdeLaUltima: 3, faltaPesaje: false });
    expect(r.copia).toEqual({ toca: false, diasDesdeLaUltima: 2 });
    expect(r.avisos).toEqual([]);
  });

  it('la siguiente comida es la primera del plan sin registro', () => {
    const r = resumenDeHoy(
      entrada({
        registrado: [
          { comida: 0, estado: 'segun-plan', consumido: c(400, 30, 12, 43) },
          { comida: 1, estado: 'fuera', consumido: c(900, 35, 40, 100), aproximada: true },
          { comida: null, estado: 'extra', consumido: c(150, 2, 8, 18) },
        ],
      }),
    );
    expect(r.dieta?.siguienteComida).toEqual({ posicion: 2, momento: 'merienda', kcal: 200 });
    expect(r.dieta?.comidasRegistradas).toBe(2);
    expect(r.dieta?.kcal).toEqual({ objetivo: 2000, real: 1450, pct: 72.5 });
    expect(r.dieta?.proteinaG.real).toBe(67);
    expect(r.dieta?.quedanKcal).toBe(550);
    expect(r.dieta?.aproximado).toBe(true);
  });

  it('si se registra una comida posterior, la siguiente sigue siendo la que falta antes', () => {
    const r = resumenDeHoy(entrada({ registrado: [{ comida: 1, estado: 'segun-plan', consumido: c(700) }] }));
    expect(r.dieta?.siguienteComida?.posicion).toBe(0);
  });

  it('con todas las comidas registradas no hay siguiente y el día se juzga', () => {
    const r = resumenDeHoy(
      entrada({
        registrado: [
          { comida: 0, estado: 'segun-plan', consumido: c(400) },
          { comida: 1, estado: 'segun-plan', consumido: c(700) },
          { comida: 2, estado: 'saltada', consumido: c(0) },
          { comida: 3, estado: 'con-cambios', consumido: c(300) },
        ],
      }),
    );
    expect(r.dieta?.siguienteComida).toBeNull();
    // 1400 kcal con el registro completo: por debajo del mínimo de 1500.
    expect(r.dieta?.estadoDeCalorias).toBe('bajo-el-minimo');
    expect(r.dieta?.faltanParaElMinimoKcal).toBe(100);
    expect(r.dieta?.quedanKcal).toBe(600);
  });

  it('si ya se ha pasado del objetivo, lo que queda sale negativo', () => {
    const r = resumenDeHoy(entrada({ registrado: [{ comida: 0, estado: 'fuera', consumido: c(2300) }] }));
    expect(r.dieta?.quedanKcal).toBe(-300);
  });

  it('con sesión prevista: está pendiente y el agua es la del día con entreno', () => {
    const r = resumenDeHoy(entrada({ sesion: { tipo: 'torso', minutos: 60, hecha: false }, agua: { bebidoMl: 1000, objetivoMl: { descanso: 2000, conEntreno: 2500 } } }));
    expect(r.sesion).toEqual({ estado: 'pendiente', tipo: 'torso', minutos: 60 });
    expect(r.agua).toEqual({ objetivoMl: 2500, bebidoMl: 1000, faltaMl: 1500, pct: 40 });
  });

  it('sesión hecha y agua de sobra: no falta nada', () => {
    const r = resumenDeHoy(entrada({ sesion: { tipo: 'pierna', minutos: 45, hecha: true }, agua: { bebidoMl: 2800, objetivoMl: { descanso: 2000, conEntreno: 2500 } } }));
    expect(r.sesion).toEqual({ estado: 'hecha', tipo: 'pierna', minutos: 45 });
    expect(r.agua?.faltaMl).toBe(0);
    expect(r.agua?.pct).toBeCloseTo(112, 9);
  });

  it('sin plan de dieta ni de agua (requiere profesional) no inventa cifras', () => {
    const r = resumenDeHoy(entrada({ dieta: null, agua: { bebidoMl: 500, objetivoMl: null }, revision: { hayPlan: false } }));
    expect(r.dieta).toBeNull();
    expect(r.agua).toBeNull();
    expect(r.revision).toEqual({ toca: false, diasDesdeLaUltima: null, faltaPesaje: false });
  });

  it('día saltado: no se juzga', () => {
    const r = resumenDeHoy(entrada({ saltado: true }));
    expect(r.dieta?.estadoDeCalorias).toBe('saltado');
  });
});

describe('hoy: vigencia del objetivo', () => {
  it('plazo terminado', () => {
    const r = resumenDeHoy(entrada({ objetivo: { tipo: 'perder-grasa', fechaInicio: hace(90), fechaLimite: hace(1) } }));
    expect(r.vigencia).toEqual({ estado: 'plazo-terminado', fechaLimite: hace(1) });
    expect(r.avisos).toEqual(['plazo-terminado']);
  });

  it('sin plazo y con doce semanas', () => {
    const r = resumenDeHoy(entrada({ objetivo: { tipo: 'ganar-musculo', fechaInicio: hace(84) } }));
    expect(r.vigencia).toEqual({ estado: 'sin-plazo-y-muchas-semanas', fechaInicio: hace(84), semanas: 12 });
    expect(r.avisos).toEqual(['sin-plazo-y-muchas-semanas']);
  });

  it('perfil sin fecha de inicio', () => {
    const r = resumenDeHoy(entrada({ objetivo: { tipo: 'perder-grasa' } }));
    expect(r.avisos).toEqual(['sin-fecha-de-inicio']);
  });

  it('al mantener no hay nada que avisar', () => {
    const r = resumenDeHoy(entrada({ objetivo: { tipo: 'mantener' } }));
    expect(r.vigencia).toEqual({ estado: 'vigente' });
  });
});

describe('hoy: revisión semanal y copia de seguridad', () => {
  it('toca revisión a los siete días del inicio o de la última', () => {
    expect(resumenDeHoy(entrada({ revision: { hayPlan: true, inicio: hace(6), ultimoPesaje: hace(0) } })).revision.toca).toBe(false);
    const r = resumenDeHoy(entrada({ revision: { hayPlan: true, inicio: hace(7), ultimoPesaje: hace(0) } }));
    expect(r.revision).toEqual({ toca: true, diasDesdeLaUltima: 7, faltaPesaje: false });
    expect(r.avisos).toEqual(['toca-revision']);
  });

  it('la última revisión manda sobre el inicio', () => {
    const r = resumenDeHoy(entrada({ revision: { hayPlan: true, inicio: hace(40), ultima: hace(2), ultimoPesaje: hace(0) } }));
    expect(r.revision).toEqual({ toca: false, diasDesdeLaUltima: 2, faltaPesaje: false });
  });

  it('si toca revisión y no hay un pesaje de esta semana, primero hay que pesarse', () => {
    expect(resumenDeHoy(entrada({ revision: { hayPlan: true, ultima: hace(8), ultimoPesaje: hace(8) } })).revision.faltaPesaje).toBe(true);
    expect(resumenDeHoy(entrada({ revision: { hayPlan: true, ultima: hace(8) } })).revision.faltaPesaje).toBe(true);
    expect(resumenDeHoy(entrada({ revision: { hayPlan: true, ultima: hace(8), ultimoPesaje: hace(7) } })).revision.faltaPesaje).toBe(false);
  });

  it('sin ninguna fecha de referencia, se revisa cuanto antes', () => {
    const r = resumenDeHoy(entrada({ revision: { hayPlan: true } }));
    expect(r.revision).toEqual({ toca: true, diasDesdeLaUltima: null, faltaPesaje: true });
  });

  it('toca copia cuando pasan los días fijados desde la última', () => {
    expect(resumenDeHoy(entrada({ copia: { ultima: hace(13), cadaDias: 14 } })).copia).toEqual({ toca: false, diasDesdeLaUltima: 13 });
    const r = resumenDeHoy(entrada({ copia: { ultima: hace(14), cadaDias: 14 } }));
    expect(r.copia).toEqual({ toca: true, diasDesdeLaUltima: 14 });
    expect(r.avisos).toEqual(['toca-copia']);
  });

  it('sin ninguna copia, cuenta desde el primer dato guardado', () => {
    expect(resumenDeHoy(entrada({ copia: { primerDato: hace(20), cadaDias: 14 } })).copia).toEqual({ toca: true, diasDesdeLaUltima: null });
    expect(resumenDeHoy(entrada({ copia: { primerDato: hace(5), cadaDias: 14 } })).copia.toca).toBe(false);
    expect(resumenDeHoy(entrada({ copia: { cadaDias: 14 } })).copia).toEqual({ toca: false, diasDesdeLaUltima: null });
  });

  it('los avisos salen por orden de importancia', () => {
    const r = resumenDeHoy(
      entrada({
        objetivo: { tipo: 'perder-grasa', fechaInicio: hace(90), fechaLimite: hace(1) },
        revision: { hayPlan: true, ultima: hace(9), ultimoPesaje: hace(0) },
        copia: { ultima: hace(30), cadaDias: 14 },
      }),
    );
    expect(r.avisos).toEqual(['plazo-terminado', 'toca-revision', 'toca-copia']);
  });

  it('perdiendo sin pesarse: aviso fijo a los 14 días y plan de mantener a los 28, antes que ningún otro aviso (P7)', () => {
    const conPesaje = (dias: number) =>
      resumenDeHoy(entrada({ objetivo: { tipo: 'perder-grasa', fechaInicio: hace(60) }, revision: { hayPlan: true, ultima: hace(2), ultimoPesaje: hace(dias) } }));
    expect(conPesaje(13).pesaje).toEqual({ diasSinPesaje: 13, aviso: null });
    expect(conPesaje(13).avisos).toEqual([]);
    expect(conPesaje(14).avisos).toEqual(['falta-pesaje']);
    const r = resumenDeHoy(
      entrada({
        objetivo: { tipo: 'perder-grasa', fechaInicio: hace(90), fechaLimite: hace(1) },
        revision: { hayPlan: true, ultima: hace(9), ultimoPesaje: hace(30) },
        copia: { ultima: hace(30), cadaDias: 14 },
      }),
    );
    expect(r.pesaje).toEqual({ diasSinPesaje: 30, aviso: 'plan-de-mantener-hasta-pesarse' });
    expect(r.avisos).toEqual(['plan-de-mantener-hasta-pesarse', 'plazo-terminado', 'toca-revision', 'toca-copia']);
  });

  it('al mantener, no pesarse no da aviso de pesaje', () => {
    const r = resumenDeHoy(entrada({ objetivo: { tipo: 'mantener', fechaInicio: hace(90) }, revision: { hayPlan: true, ultima: hace(2), ultimoPesaje: hace(60) } }));
    expect(r.pesaje.aviso).toBeNull();
    expect(r.avisos).toEqual([]);
  });

  it('rechaza fechas y periodos imposibles', () => {
    expect(() => resumenDeHoy(entrada({ hoy: '2026-02-30' }))).toThrow(RangeError);
    expect(() => resumenDeHoy(entrada({ copia: { cadaDias: 0 } }))).toThrow(RangeError);
    expect(() => resumenDeHoy(entrada({ revision: { hayPlan: true, ultima: 'ayer' } }))).toThrow(RangeError);
  });
});
