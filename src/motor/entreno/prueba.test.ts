import { describe, expect, it } from 'vitest';
import datos from '../../datos/ejercicios/ejercicios.json';
import { crearCatalogo } from '../../datos/ejercicios/base';
import { prepararEntreno } from './contexto';
import { generarSemana } from './generador';
import { CANDIDATOS_DE_PRUEBA, CUANDO_PARAR_EN_LA_PRUEBA, MOVILIDAD, protocoloDePrueba, valorarPrueba } from './prueba';
import type { PersonaDeEntreno, PreferenciasDeEntreno } from './tipos';

const catalogo = crearCatalogo(datos);
const PERSONA: PersonaDeEntreno = { edad: 35, pesoKg: 80, saludDelicada: false, requiereProfesional: false };
const GIMNASIO: PreferenciasDeEntreno = {
  experiencia: 'intermedio',
  dias: ['lun', 'mie', 'vie'],
  minutosPorSesion: 60,
  lugar: 'gimnasio',
  material: [],
  preferencias: [],
  limitaciones: [],
};

function protocolo(preferencias: Partial<PreferenciasDeEntreno> = {}, persona: Partial<PersonaDeEntreno> = {}) {
  const r = protocoloDePrueba({ catalogo, preferencias: { ...GIMNASIO, ...preferencias }, persona: { ...PERSONA, ...persona } });
  if (!r.ok) throw new Error(r.motivo);
  return r.protocolo;
}

describe('protocolo de la prueba de nivel', () => {
  it('los candidatos existen en la base', () => {
    for (const lista of Object.values(CANDIDATOS_DE_PRUEBA)) for (const id of lista) expect(catalogo.porId(id), id).toBeDefined();
  });

  it('en el gimnasio: máquinas primero, con carga, y sin llegar al fallo', () => {
    const p = protocolo();
    expect(p.fuerza.map((f) => f.ejercicioId)).toEqual(['press-pecho-maquina', 'remo-polea-baja', 'prensa', 'hip-thrust-barra', 'plancha']);
    const press = p.fuerza[0]!;
    expect(press).toMatchObject({ medida: 'carga', repeticionesMin: 5, repeticionesMax: 10, rirMinimo: 1 });
    expect(p.fuerza[4]).toMatchObject({ medida: 'segundos', tope: 90 });
    expect(p.sinPrueba).toEqual([]);
    expect(p.resistencia).toMatchObject({ modalidad: 'bicicleta', ejercicioId: 'bici-estatica', minutosMaximos: 20 });
    expect(p.movilidad).toEqual(['sentadilla-profunda', 'tocar-pies', 'brazos-arriba', 'manos-espalda']);
  });

  it('en casa sin material: pruebas con el propio cuerpo; sin tracción posible', () => {
    const p = protocolo({ lugar: 'casa', material: [] });
    expect(p.fuerza.map((f) => [f.ejercicioId, f.medida])).toEqual([
      ['flexiones', 'repeticiones'],
      ['sentadilla-sin-peso', 'repeticiones'],
      ['puente-gluteos', 'repeticiones'],
      ['plancha', 'segundos'],
    ]);
    expect(p.sinPrueba).toEqual(['traccion']);
    expect(p.resistencia.modalidad).toBe('andar');
  });

  it('nunca propone un ejercicio que choque con una limitación, y salta la movilidad de esa zona', () => {
    const p = protocolo({ limitaciones: ['rodilla', 'hombro'] });
    for (const f of p.fuerza) expect(['prensa', 'sentadilla-goblet', 'press-militar-barra']).not.toContain(f.ejercicioId);
    expect(p.fuerza.some((f) => f.patron === 'rodilla')).toBe(false);
    expect(p.movilidad).toEqual(['tocar-pies']);
  });

  it('en modo prudente y en principiante: 8-10 repeticiones dejando 3 en reserva (E7)', () => {
    for (const p of [protocolo({}, { edad: 70 }), protocolo({ experiencia: 'principiante' })]) {
      for (const f of p.fuerza.filter((x) => x.medida === 'carga')) expect(f).toMatchObject({ repeticionesMin: 8, repeticionesMax: 10, rirMinimo: 3 });
      for (const f of p.fuerza.filter((x) => x.medida !== 'carga')) expect(f.rirMinimo).toBe(3);
    }
    const plancha = protocolo({}, { edad: 70 }).fuerza.find((f) => f.medida === 'segundos');
    expect(plancha?.tope).toBe(45);
  });

  it('nadie hace la prueba de cadera con bisagras de peso libre (E7)', () => {
    for (const id of ['peso-muerto-piernas-rigidas-mancuernas', 'peso-muerto-rumano']) expect(CANDIDATOS_DE_PRUEBA.cadera).not.toContain(id);
    expect(protocolo({}, { edad: 70 }).fuerza.find((f) => f.patron === 'cadera')?.ejercicioId).not.toMatch(/peso-muerto/);
  });

  it('con "requiere profesional" no hay prueba', () => {
    const r = protocoloDePrueba({ catalogo, preferencias: GIMNASIO, persona: { ...PERSONA, requiereProfesional: true } });
    expect(r).toMatchObject({ ok: false, motivo: 'requiere-profesional' });
  });

  it('«cuándo parar» está en toda la prueba: en cada prueba de fuerza, con carga o sin ella, en la resistencia y en el protocolo (TE5)', () => {
    const protocolos = [
      protocolo(),
      protocolo({ lugar: 'casa', material: [] }),
      protocolo({ lugar: 'casa', material: ['mancuernas', 'bandas elásticas'] }, { edad: 70 }),
      protocolo({ experiencia: 'principiante', limitaciones: ['rodilla'] }),
    ];
    const medidas = new Set<string>();
    for (const p of protocolos) {
      expect(p.cuandoParar).toBe(CUANDO_PARAR_EN_LA_PRUEBA);
      expect(p.cuandoParar).toMatch(/dolor en el pecho, mareo, falta de aire/);
      expect(p.fuerza.length).toBeGreaterThan(0);
      for (const f of p.fuerza) {
        medidas.add(f.medida);
        expect(f.pasos, f.ejercicioId).toContain(CUANDO_PARAR_EN_LA_PRUEBA);
      }
      expect(p.resistencia.pasos.join(' ')).toMatch(/Para enseguida si notas dolor en el pecho, mareo/);
    }
    // Se han visto los tres tipos de prueba de fuerza.
    expect([...medidas].sort()).toEqual(['carga', 'repeticiones', 'segundos']);
  });
});

describe('valoración de la prueba', () => {
  const valorar = (resultados: Parameters<typeof valorarPrueba>[0]['resultados'], nivel: 'principiante' | 'intermedio' | 'avanzado' = 'intermedio') => {
    const r = valorarPrueba({ catalogo, resultados, nivelDeclarado: nivel, pesoKg: 80, prudente: false });
    if (!r.ok) throw new Error(r.motivo);
    return r.valoracion;
  };

  it('60 kg × 8 con 2 en reserva en el press de máquina: 1RM de 60 · 36 / 27 = 80 kg, fuerza relativa 1', () => {
    const v = valorar({ fecha: '2026-11-30', fuerza: [{ ejercicioId: 'press-pecho-maquina', kg: 60, repeticiones: 8, rir: 2 }], movilidad: [] });
    expect(v.referencias).toHaveLength(1);
    expect(v.referencias[0]!.e1rmKg).toBeCloseTo(80, 9);
    expect(v.referencias[0]!.fuerzaRelativa).toBeCloseTo(1, 9);
    expect(v.nivel).toBe('intermedio');
    expect(v.minutosDeCardio).toBe(15);
  });

  it('el nivel nunca sube: un principiante fuerte sigue siendo principiante', () => {
    const v = valorar({ fecha: '2026-11-30', fuerza: [{ ejercicioId: 'prensa', kg: 200, repeticiones: 8 }], movilidad: [] }, 'principiante');
    expect(v.nivel).toBe('principiante');
  });

  it('una molestia baja el nivel a principiante y la zona pasa a ser una limitación', () => {
    const v = valorar({ fecha: '2026-11-30', fuerza: [{ ejercicioId: 'press-pecho-maquina', kg: 40, repeticiones: 8, molestia: true }], movilidad: [] }, 'avanzado');
    expect(v.nivel).toBe('principiante');
    expect(v.motivosDeNivel).toEqual(['molestia-en-la-prueba']);
    expect(v.zonasConMolestia).toEqual(['hombro']);
    expect(v.referencias).toEqual([]);
  });

  it('no poder hacer una prueba también baja el nivel', () => {
    const v = valorar({ fecha: '2026-11-30', fuerza: [{ ejercicioId: 'flexiones', noPudo: true }], movilidad: [] });
    expect(v.nivel).toBe('principiante');
    expect(v.motivosDeNivel).toEqual(['prueba-no-completada']);
  });

  it('resistencia: los minutos quedan entre 5 y 30', () => {
    expect(valorar({ fecha: '2026-11-30', fuerza: [], resistencia: { minutos: 18 }, movilidad: [] }).minutosDeCardio).toBe(18);
    expect(valorar({ fecha: '2026-11-30', fuerza: [], resistencia: { minutos: 3 }, movilidad: [] }).minutosDeCardio).toBe(5);
    expect(valorar({ fecha: '2026-11-30', fuerza: [], resistencia: { minutos: 45 }, movilidad: [] }).minutosDeCardio).toBe(30);
  });

  it('movilidad limitada pide estiramientos; con molestia, además, limita la zona', () => {
    const v = valorar({
      fecha: '2026-11-30',
      fuerza: [],
      movilidad: [
        { id: 'tocar-pies', resultado: 'limitada' },
        { id: 'brazos-arriba', resultado: 'molestia' },
      ],
    });
    expect(v.movilidadAMejorar).toEqual([...new Set([...MOVILIDAD['tocar-pies'].familias, ...MOVILIDAD['brazos-arriba'].familias])]);
    expect(v.zonasConMolestia).toEqual(['hombro']);
    expect(v.nivel).toBe('principiante');
  });

  it('rechaza fechas, ejercicios y cifras imposibles', () => {
    const base = { catalogo, nivelDeclarado: 'intermedio' as const, pesoKg: 80, prudente: false };
    expect(valorarPrueba({ ...base, resultados: { fecha: '2026-02-30', fuerza: [], movilidad: [] } })).toMatchObject({ motivo: 'fecha-no-valida' });
    expect(valorarPrueba({ ...base, resultados: { fecha: '2026-11-30', fuerza: [{ ejercicioId: 'inventado', kg: 10, repeticiones: 5 }], movilidad: [] } })).toMatchObject({ motivo: 'ejercicio-desconocido' });
    expect(valorarPrueba({ ...base, resultados: { fecha: '2026-11-30', fuerza: [{ ejercicioId: 'prensa', kg: -10, repeticiones: 5 }], movilidad: [] } })).toMatchObject({ motivo: 'datos-no-validos' });
  });
});

describe('cargas de partida desde la prueba', () => {
  it('press de máquina con 1RM de 80 kg, intermedio, semana 1 (6 repeticiones con 3 en reserva): 80 · 28 / 36 = 62,2 → 60 kg', () => {
    const v = valorarPrueba({
      catalogo,
      resultados: { fecha: '2026-11-30', fuerza: [{ ejercicioId: 'press-pecho-maquina', kg: 60, repeticiones: 8, rir: 2 }], movilidad: [] },
      nivelDeclarado: 'intermedio',
      pesoKg: 80,
      prudente: false,
    });
    if (!v.ok) throw new Error(v.motivo);
    const c = prepararEntreno({ catalogo, preferencias: GIMNASIO, persona: PERSONA, valoracion: v.valoracion });
    if (!c.ok) throw new Error(c.motivo);
    // La semilla da igual: el ejercicio con referencia pesa más, pero para comprobar la carga basta con buscarlo en varias.
    for (let semilla = 1; semilla <= 40; semilla++) {
      const r = generarSemana(c.contexto, { semilla, semanaDelBloque: 0, fechaLunes: '2026-11-30' });
      if (!r.ok) throw new Error(r.motivo);
      const press = r.semana.sesiones.flatMap((s) => s.ejercicios).find((e) => e.ejercicioId === 'press-pecho-maquina');
      if (press) {
        expect(press.carga).toEqual({ tipo: 'kg', kg: 60, motivo: 'desde-prueba' });
        expect(press.objetivo).toBe(6);
        return;
      }
    }
    throw new Error('ninguna semilla eligió el press de máquina');
  });
});
