import { describe, expect, it } from 'vitest';
import datos from '../../datos/ejercicios/ejercicios.json';
import { crearCatalogo } from '../../datos/ejercicios/base';
import { crearAzar } from '../dieta/azar';
import { prepararEntreno, type ContextoDeEntreno } from './contexto';
import { generarSemana } from './generador';
import { ajustarPorRecuperacion, semaforoDe } from './recuperacion';
import type { Carga, PreferenciasDeEntreno, RegistroDeEjercicio, SesionDeEntreno } from './tipos';

const catalogo = crearCatalogo(datos);

function contexto(preferencias: Partial<PreferenciasDeEntreno> = {}): ContextoDeEntreno {
  const r = prepararEntreno({
    catalogo,
    preferencias: { experiencia: 'intermedio', dias: ['lun', 'mar', 'jue', 'vie', 'sab'], minutosPorSesion: 60, lugar: 'gimnasio', material: [], preferencias: [], limitaciones: [], ...preferencias },
    persona: { edad: 35, pesoKg: 80, saludDelicada: false, requiereProfesional: false },
  });
  if (!r.ok) throw new Error(r.motivo);
  return r.contexto;
}

/** Sesiones con cargas en kilos: se simula una semana registrada con 50 kg (o 12 kg) en todo. */
function sesionesConKilos(ctx: ContextoDeEntreno): SesionDeEntreno[] {
  const r1 = generarSemana(ctx, { semilla: 4, semanaDelBloque: 0, fechaLunes: '2026-11-30' });
  if (!r1.ok) throw new Error(r1.motivo);
  const historial: RegistroDeEjercicio[] = r1.semana.sesiones.flatMap((s) =>
    s.ejercicios.map((e) => ({
      fecha: s.fecha!,
      ejercicioId: e.ejercicioId,
      seriesPrevistas: e.series,
      minimo: e.minimo,
      maximo: e.maximo,
      rirObjetivo: e.rir,
      descarga: false,
      series: Array.from({ length: e.series }, () => ({ kg: e.compuesto ? 50 : 12, repeticiones: e.minimo + 1 })),
    })),
  );
  const r2 = generarSemana(ctx, { semilla: 4, semanaDelBloque: 1, fechaLunes: '2026-12-07', historial, anterior: r1.semana });
  if (!r2.ok) throw new Error(r2.motivo);
  return [...r1.semana.sesiones, ...r2.semana.sesiones];
}

const kg = (c: Carga): number | undefined => (c.tipo === 'kg' ? c.kg : undefined);

describe('semáforo del día', () => {
  it('buen sueño y buena energía: normal', () => {
    expect(semaforoDe({ horasDeSueno: 7.5, energia: 4 })).toEqual({ semaforo: 'normal', motivos: [] });
    expect(semaforoDe({})).toEqual({ semaforo: 'normal', motivos: [] });
  });

  it('6 horas o menos o energía 2: reducir; menos de 5 horas o energía 1: suave (RE3)', () => {
    expect(semaforoDe({ horasDeSueno: 5.5 })).toEqual({ semaforo: 'reducir', motivos: ['sueno'] });
    expect(semaforoDe({ energia: 2 })).toEqual({ semaforo: 'reducir', motivos: ['energia'] });
    expect(semaforoDe({ horasDeSueno: 4.9 })).toEqual({ semaforo: 'suave', motivos: ['sueno'] });
    expect(semaforoDe({ horasDeSueno: 7, energia: 1 })).toEqual({ semaforo: 'suave', motivos: ['energia'] });
    expect(semaforoDe({ horasDeSueno: 4, energia: 2 })).toEqual({ semaforo: 'suave', motivos: ['sueno', 'energia'] });
    expect(semaforoDe({ horasDeSueno: 6 })).toEqual({ semaforo: 'reducir', motivos: ['sueno'] });
    expect(semaforoDe({ horasDeSueno: 6.5 })).toEqual({ semaforo: 'normal', motivos: [] });
  });

  it('valores imposibles se ignoran', () => {
    expect(semaforoDe({ horasDeSueno: -3, energia: 9 }).semaforo).toBe('normal');
    expect(semaforoDe({ horasDeSueno: Number.NaN, energia: 0 }).semaforo).toBe('normal');
  });
});

describe('ajuste de la sesión', () => {
  const ctx = contexto();
  const sesiones = sesionesConKilos(ctx);

  it('con semáforo normal la sesión queda igual', () => {
    for (const s of sesiones) expect(ajustarPorRecuperacion(ctx, s, { horasDeSueno: 8, energia: 5 }).sesion).toBe(s);
  });

  it('reducir: una serie menos, un 10 % menos de carga y un RIR más (sentadilla con barra, 50 kg → 45 kg)', () => {
    const s = sesiones[0]!;
    const antes = { ...s.ejercicios[0]!, ejercicioId: 'sentadilla-barra', series: 4, rir: 2, objetivo: 8, carga: { tipo: 'kg', kg: 50, motivo: 'mantener' } as Carga };
    const sesion = { ...s, ejercicios: [antes] };
    const despues = ajustarPorRecuperacion(ctx, sesion, { energia: 2 }).sesion.ejercicios[0]!;
    expect(despues.carga).toEqual({ tipo: 'kg', kg: 45, motivo: 'mantener' });
    expect(despues.series).toBe(3);
    expect(despues.rir).toBe(3);
    expect(despues.objetivo).toBe(7);
    // Suave: la mitad de las series, un 20 % menos (40 kg) y dos RIR más.
    const suave = ajustarPorRecuperacion(ctx, sesion, { horasDeSueno: 4.5 }).sesion.ejercicios[0]!;
    expect(suave).toMatchObject({ series: 2, rir: 4, carga: { kg: 40 } });
  });

  it('hay sesiones con kilos para la garantía', () => {
    expect(sesiones.some((s) => s.ejercicios.some((e) => e.carga.tipo === 'kg'))).toBe(true);
  });

  it('garantía: con cualquier sueño y energía, nada sube y el RIR no baja', () => {
    const azar = crearAzar(7);
    for (let i = 0; i < 400; i++) {
      const s = sesiones[Math.floor(azar.siguiente() * sesiones.length)]!;
      const estado = { horasDeSueno: azar.siguiente() * 10, energia: 1 + Math.floor(azar.siguiente() * 5) };
      const { sesion: a } = ajustarPorRecuperacion(ctx, s, estado);
      expect(a.ejercicios).toHaveLength(s.ejercicios.length);
      expect(a.minutosEstimados).toBeLessThanOrEqual(s.minutosEstimados + 1e-9);
      expect(a.cardio?.minutos ?? 0).toBeLessThanOrEqual(s.cardio?.minutos ?? 0);
      a.ejercicios.forEach((e, k) => {
        const o = s.ejercicios[k]!;
        expect(e.series).toBeLessThanOrEqual(o.series);
        expect(e.series).toBeGreaterThanOrEqual(1);
        expect(e.objetivo).toBeLessThanOrEqual(o.objetivo);
        expect(e.rir).toBeGreaterThanOrEqual(o.rir);
        if (kg(o.carga) !== undefined && kg(e.carga) !== undefined) expect(kg(e.carga)!).toBeLessThanOrEqual(kg(o.carga)!);
        if (o.carga.tipo === 'por-elegir' && e.carga.tipo === 'por-elegir') expect(e.carga.rirMinimo).toBeGreaterThanOrEqual(o.carga.rirMinimo);
      });
    }
  });

  it('suave: la mitad de las series y el mínimo del rango', () => {
    for (const s of sesiones) {
      const a = ajustarPorRecuperacion(ctx, s, { horasDeSueno: 4 }).sesion;
      a.ejercicios.forEach((e, k) => {
        expect(e.series).toBe(Math.max(1, Math.round(s.ejercicios[k]!.series * 0.5)));
        expect(e.objetivo).toBe(e.minimo);
      });
    }
  });
});
