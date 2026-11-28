import { describe, expect, it } from 'vitest';
import datos from '../../datos/ejercicios/ejercicios.json';
import { crearCatalogo } from '../../datos/ejercicios/base';
import { prepararEntreno, type ContextoDeEntreno } from './contexto';
import { generarSemana } from './generador';
import { interpretarMaterial, sePuedeHacer } from './material';
import { minutosDeSesion } from './tiempos';
import { cambiarEjercicio, equivalentesDe, moverSesion, sesionAlternativa } from './vidaReal';
import type { PreferenciasDeEntreno, SemanaDeEntreno, SesionDeEntreno } from './tipos';

const catalogo = crearCatalogo(datos);

function contexto(preferencias: Partial<PreferenciasDeEntreno> = {}): ContextoDeEntreno {
  const r = prepararEntreno({
    catalogo,
    preferencias: { experiencia: 'intermedio', dias: ['lun', 'mie', 'vie'], minutosPorSesion: 60, lugar: 'gimnasio', material: [], preferencias: [], limitaciones: [], ...preferencias },
    persona: { edad: 35, pesoKg: 80, saludDelicada: false, requiereProfesional: false },
  });
  if (!r.ok) throw new Error(r.motivo);
  return r.contexto;
}

function semana(ctx: ContextoDeEntreno, semilla = 2): SemanaDeEntreno {
  const r = generarSemana(ctx, { semilla, semanaDelBloque: 0, fechaLunes: '2026-11-30' });
  if (!r.ok) throw new Error(r.motivo);
  return r.semana;
}

const series = (s: SesionDeEntreno) => s.ejercicios.reduce((n, e) => n + e.series, 0);

describe('equivalentes', () => {
  it('el press de banca con barra se puede cambiar por otros press de pecho, empezando por sus alternativas', () => {
    const ctx = contexto();
    const eq = equivalentesDe(ctx, 'press-banca-barra', 'press-pecho').map((e) => e.id);
    expect(eq.slice(0, 5)).toEqual(['flexiones', 'press-banca-mancuernas', 'press-banca-multipower', 'press-pecho-maquina', 'press-pecho-polea']);
    expect(eq).not.toContain('press-banca-barra');
  });

  it('todos los equivalentes están permitidos y comparten un músculo principal', () => {
    for (const ctx of [contexto(), contexto({ lugar: 'casa', material: ['mancuernas'] }), contexto({ limitaciones: ['hombro', 'rodilla'] })]) {
      for (const e of ctx.permitidos.filter((x) => x.tipo === 'fuerza')) {
        for (const q of equivalentesDe(ctx, e.id)) {
          expect(ctx.esPermitido(q)).toBe(true);
          expect(q.musculosPrincipales.some((m) => e.musculosPrincipales.includes(m))).toBe(true);
        }
      }
    }
  });

  it('con hombro limitado no se ofrece el press militar como equivalente', () => {
    const ctx = contexto({ limitaciones: ['hombro'] });
    expect(equivalentesDe(ctx, 'press-pecho-maquina', 'press-pecho').map((e) => e.id)).not.toContain('press-banca-barra');
  });
});

describe('cambiar un ejercicio', () => {
  const ctx = contexto();
  const s = semana(ctx).sesiones[0]!;
  const primero = s.ejercicios[0]!;

  it('por un equivalente: mantiene las series y calcula su prescripción', () => {
    const nuevo = equivalentesDe(ctx, primero.ejercicioId, primero.hueco).find((e) => !s.ejercicios.some((x) => x.ejercicioId === e.id))!;
    const r = cambiarEjercicio(ctx, s, 0, nuevo.id, { semanaDelBloque: 0 });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.sesion.ejercicios[0]!.ejercicioId).toBe(nuevo.id);
    expect(r.sesion.ejercicios[0]!.series).toBeLessThanOrEqual(primero.series);
    expect(minutosDeSesion(r.sesion)).toBeLessThanOrEqual(r.sesion.minutosDisponibles);
  });

  it('rechaza lo que no es equivalente, no está permitido o no existe', () => {
    expect(cambiarEjercicio(ctx, s, 0, 'curl-mancuernas', { semanaDelBloque: 0 })).toMatchObject({ ok: false });
    expect(cambiarEjercicio(ctx, s, 0, 'flexiones-pino', { semanaDelBloque: 0 })).toMatchObject({ motivo: 'ejercicio-no-permitido' });
    expect(cambiarEjercicio(ctx, s, 0, 'inventado', { semanaDelBloque: 0 })).toMatchObject({ motivo: 'ejercicio-desconocido' });
    expect(cambiarEjercicio(ctx, s, 99, 'prensa', { semanaDelBloque: 0 })).toMatchObject({ motivo: 'posicion-no-valida' });
  });
});

describe('sesión reducida', () => {
  const ctx = contexto();
  const sesiones = semana(ctx).sesiones;

  it('sin material: todo se puede hacer con el propio cuerpo y no hay más series que antes', () => {
    for (const s of sesiones) {
      const r = sesionAlternativa(ctx, s, { motivo: 'sin-material', semanaDelBloque: 0 });
      if (!r.ok) throw new Error(r.motivo);
      for (const e of r.sesion.ejercicios) expect(sePuedeHacer(catalogo.porId(e.ejercicioId)!, ['peso-corporal'])).toBe(true);
      expect(series(r.sesion)).toBeLessThanOrEqual(series(s));
      expect(minutosDeSesion(r.sesion)).toBeLessThanOrEqual(r.sesion.minutosDisponibles + 1e-9);
    }
  });

  it('viaje con bandas: 30 minutos como mucho y solo bandas o peso corporal', () => {
    const { disponible } = interpretarMaterial('casa', ['bandas elásticas']);
    for (const s of sesiones) {
      const r = sesionAlternativa(ctx, s, { motivo: 'viaje', material: ['bandas elásticas'], semanaDelBloque: 0 });
      if (!r.ok) throw new Error(r.motivo);
      expect(r.sesion.minutosDisponibles).toBe(30);
      expect(minutosDeSesion(r.sesion)).toBeLessThanOrEqual(30 + 1e-9);
      for (const e of r.sesion.ejercicios) expect(sePuedeHacer(catalogo.porId(e.ejercicioId)!, disponible)).toBe(true);
    }
  });

  it('poco tiempo: de 60 a 20 minutos, primero se quitan series y después ejercicios del final', () => {
    const s = sesiones[0]!;
    const r = sesionAlternativa(ctx, s, { motivo: 'poco-tiempo', minutos: 20, semanaDelBloque: 0 });
    if (!r.ok) throw new Error(r.motivo);
    expect(minutosDeSesion(r.sesion)).toBeLessThanOrEqual(20);
    expect(r.sesion.ejercicios.length).toBeGreaterThan(0);
    expect(r.sesion.ejercicios.map((e) => e.ejercicioId)).toEqual(s.ejercicios.slice(0, r.sesion.ejercicios.length).map((e) => e.ejercicioId));
    expect(series(r.sesion)).toBeLessThan(series(s));
  });

  it('una sesión de cardio reducida también cabe', () => {
    const ctx5 = contexto({ experiencia: 'principiante', dias: ['lun', 'mar', 'mie', 'jue', 'vie'], minutosPorSesion: 90 });
    const cardio = semana(ctx5).sesiones.find((x) => x.tipo === 'cardio')!;
    for (const minutos of [10, 30, 45]) {
      const r = sesionAlternativa(ctx5, cardio, { motivo: 'poco-tiempo', minutos, semanaDelBloque: 0 });
      if (!r.ok) throw new Error(r.motivo);
      expect(minutosDeSesion(r.sesion)).toBeLessThanOrEqual(minutos + 1e-9);
      expect(r.sesion.cardio!.minutos).toBeLessThanOrEqual(cardio.cardio!.minutos);
    }
  });

  it('enfermedad: descanso', () => {
    const r = sesionAlternativa(ctx, sesiones[0]!, { motivo: 'enfermedad', semanaDelBloque: 0 });
    expect(r).toMatchObject({ ok: true, sesion: { tipo: 'descanso', ejercicios: [], minutosEstimados: 0 } });
  });

  it('minutos imposibles: sin sesión', () => {
    expect(sesionAlternativa(ctx, sesiones[0]!, { motivo: 'poco-tiempo', minutos: 5, semanaDelBloque: 0 })).toMatchObject({ motivo: 'datos-no-validos' });
    expect(sesionAlternativa(ctx, sesiones[0]!, { motivo: 'poco-tiempo', minutos: 90, semanaDelBloque: 0 })).toMatchObject({ motivo: 'datos-no-validos' });
  });
});

describe('mover días', () => {
  const ctx = contexto();
  const s = semana(ctx);

  it('a un día libre: cambia el día y la fecha', () => {
    const r = moverSesion(s, 'mie', 'jue');
    if (!r.ok) throw new Error(r.motivo);
    expect(r.semana.sesiones.map((x) => [x.dia, x.fecha])).toEqual([
      ['lun', '2026-11-30'],
      ['jue', '2026-12-03'],
      ['vie', '2026-12-04'],
    ]);
    // Jueves y viernes quedan seguidos con dos sesiones de cuerpo completo: se avisa, no se impide.
    expect(r.semana.avisos).toContainEqual({ tipo: 'dias-seguidos', dias: ['jue', 'vie'] });
  });

  it('a un día con sesión: se intercambian', () => {
    const r = moverSesion(s, 'lun', 'mie');
    if (!r.ok) throw new Error(r.motivo);
    expect(r.semana.sesiones.map((x) => `${x.dia} ${x.variante}`)).toEqual(['lun B', 'mie A', 'vie A']);
  });

  it('desde un día sin sesión: error', () => {
    expect(moverSesion(s, 'mar', 'jue')).toMatchObject({ motivo: 'dia-no-valido' });
  });
});
