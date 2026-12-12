import { describe, expect, it } from 'vitest';
import { peticionesDe, responderSinIA } from '../../ia';
import { huecosDe, PETICIONES_DE_SALUD, peticionesDisponibles, varianteDe, type FuenteDeHuecos } from './huecos';

const DIETA: NonNullable<FuenteDeHuecos['dieta']> = {
  objetivo: { kcal: 2319.4, proteinaG: 144.2 },
  consumido: { kcal: 812.6, proteinaG: 51 },
  queda: { kcal: 1506.8, proteinaG: 93.2 },
  pendientes: [
    { nombre: 'comida', proteinaG: 42.4 },
    { nombre: 'cena', proteinaG: 38 },
  ],
};

const ENTRENO: NonNullable<FuenteDeHuecos['entreno']> = {
  hoy: { nombre: 'Torso A', ejercicios: 5, minutos: 54.6, primero: { nombre: 'Press de banca', series: 3, repeticiones: '6-10', kg: 42.5 } },
  proxima: { dia: 'miércoles', nombre: 'Pierna A' },
};

describe('huecosDe', () => {
  it('da formato a las cifras del motor con coma decimal y sin decimales en kcal y gramos', () => {
    const h = huecosDe({ dieta: DIETA, agua: { objetivoMl: 2700, registradaMl: 1000, mlPorVaso: 250 }, entreno: ENTRENO, mantenimientoKcal: 2759.2 });
    expect(h.kcal_restantes).toBe('1507');
    expect(h.proteina_restante_g).toBe('93');
    expect(h.comidas_restantes).toBe('2');
    expect(h.lista_comidas_restantes).toBe('comida, cena');
    expect(h.comida_siguiente).toBe('comida');
    expect(h.proteina_comida_g).toBe('42');
    expect(h.agua_objetivo_l).toBe('2,7');
    expect(h.agua_registrada_l).toBe('1,0');
    expect(h.agua_restante_l).toBe('1,7');
    expect(h.vasos_restantes).toBe('7');
    expect(h.carga_sugerida_kg).toBe('42,5');
    expect(h.sesion_duracion_min).toBe('55');
    expect(h.kcal_mantenimiento).toBe('2759');
  });

  it('no pone «lo que queda» cuando ya no queda nada: la plantilla no se usa', () => {
    const h = huecosDe({ dieta: { ...DIETA, queda: { kcal: -40, proteinaG: 0 } }, agua: { objetivoMl: 2000, registradaMl: 2500, mlPorVaso: 250 } });
    expect(h.kcal_restantes).toBeUndefined();
    expect(h.proteina_restante_g).toBeUndefined();
    expect(h.agua_restante_l).toBeUndefined();
    expect(h.vasos_restantes).toBeUndefined();
  });

  it('sin kilos sugeridos no inventa la carga', () => {
    const sinKilos = { hoy: { ...ENTRENO.hoy!, primero: { nombre: 'Flexiones', series: 3, repeticiones: '8-12' } } };
    expect(huecosDe({ entreno: sinKilos }).carga_sugerida_kg).toBeUndefined();
  });
});

describe('varianteDe', () => {
  it('elige «nada» cuando no quedan comidas y «descanso» cuando hoy no hay sesión', () => {
    expect(varianteDe('que-me-queda', 'nuria', { dieta: { ...DIETA, pendientes: [] } })).toBe('nada');
    expect(varianteDe('que-me-queda', 'nuria', { dieta: DIETA })).toBe('principal');
    expect(varianteDe('que-toca', 'tomas', { entreno: { proxima: ENTRENO.proxima! } })).toBe('descanso');
    expect(varianteDe('me-encuentro-mal', 'tomas', {})).toBe('tomas');
  });
});

describe('peticionesDisponibles', () => {
  it('sin datos solo quedan las peticiones de salud, que se enseñan siempre', () => {
    for (const experto of ['nuria', 'tomas'] as const) {
      const ids = peticionesDisponibles(peticionesDe(experto), experto, {}, responderSinIA).map((p) => p.id);
      expect(ids.every((id) => PETICIONES_DE_SALUD.includes(id))).toBe(true);
      expect(ids).toContain('me-encuentro-mal');
      expect(ids).toContain('medicacion-o-diagnostico');
    }
  });

  it('con los datos del día, Nuria contesta qué queda, proteína y agua sin dejar huecos', () => {
    const fuente: FuenteDeHuecos = { dieta: DIETA, agua: { objetivoMl: 2700, registradaMl: 1000, mlPorVaso: 250 } };
    const disponibles = peticionesDisponibles(peticionesDe('nuria'), 'nuria', fuente, responderSinIA);
    const ids = disponibles.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['que-me-queda', 'proteina', 'agua']));
    for (const p of disponibles.filter((d) => !PETICIONES_DE_SALUD.includes(d.id))) {
      const r = responderSinIA(p.id, varianteDe(p.id, 'nuria', fuente), huecosDe(fuente));
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.texto).not.toMatch(/[{}]/);
    }
  });

  it('Tomás contesta qué toca hoy con la sesión del motor, y el descanso con la próxima', () => {
    const conSesion = peticionesDisponibles(peticionesDe('tomas'), 'tomas', { entreno: ENTRENO }, responderSinIA).map((p) => p.id);
    expect(conSesion).toContain('que-toca');
    const r = responderSinIA('que-toca', 'principal', huecosDe({ entreno: ENTRENO }));
    expect(r.ok && r.texto).toContain('Press de banca: 3 × 6-10 con 42,5 kg');
    const descanso = responderSinIA('que-toca', 'descanso', huecosDe({ entreno: { proxima: ENTRENO.proxima! } }));
    expect(descanso.ok && descanso.texto).toContain('miércoles, Pierna A');
  });
});
