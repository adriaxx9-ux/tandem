import { describe, expect, it } from 'vitest';
import datos from '../../datos/ejercicios/ejercicios.json';
import { crearCatalogo } from '../../datos/ejercicios/base';
import { crearAzar } from '../dieta/azar';
import { prepararEntreno, type ContextoDeEntreno } from './contexto';
import { problemasDeLaSemana } from './garantias';
import { CON_ALTERNATIVA_GUIADA_EN_PRUDENTE, elegirDiasDeFuerza, generarSemana } from './generador';
import { PROHIBIDOS_EN_PRUDENTE, SOLO_CON_EXPERIENCIA, afectaA, interpretarLimitaciones } from './limitaciones';
import { interpretarMaterial, sePuedeHacer } from './material';
import { HUECOS } from './plantillas';
import { DIAS_DE_FUERZA_MAXIMOS, EJERCICIOS_DE_SESION_INCOMPLETA, TOPE_DE_SUBIDA, VOLUMEN_SEMANAL } from './prescripcion';
import { minutosDeSesion } from './tiempos';
import {
  DIAS,
  GRUPOS,
  type Dia,
  type GrupoMuscular,
  type Lugar,
  type Nivel,
  type PersonaDeEntreno,
  type PreferenciasDeEntreno,
  type RegistroDeEjercicio,
  type SemanaDeEntreno,
} from './tipos';

const catalogo = crearCatalogo(datos);
const PERSONA: PersonaDeEntreno = { edad: 35, pesoKg: 80, saludDelicada: false, requiereProfesional: false };
const BASE: PreferenciasDeEntreno = {
  experiencia: 'intermedio',
  dias: ['lun', 'mie', 'vie'],
  minutosPorSesion: 60,
  lugar: 'gimnasio',
  material: [],
  preferencias: [],
  limitaciones: [],
};

function contexto(preferencias: Partial<PreferenciasDeEntreno> = {}, persona: Partial<PersonaDeEntreno> = {}): ContextoDeEntreno {
  const r = prepararEntreno({ catalogo, preferencias: { ...BASE, ...preferencias }, persona: { ...PERSONA, ...persona } });
  if (!r.ok) throw new Error(`${r.motivo} ${r.detalle ?? ''}`);
  return r.contexto;
}

function semana(ctx: ContextoDeEntreno, semilla = 1, semanaDelBloque = 0, extra: { historial?: RegistroDeEjercicio[]; anterior?: SemanaDeEntreno } = {}): SemanaDeEntreno {
  const r = generarSemana(ctx, { semilla, semanaDelBloque, fechaLunes: '2026-11-30', ...extra });
  if (!r.ok) throw new Error(r.motivo);
  return r.semana;
}

/* --- Perfiles variados elegidos con un azar fijo --- */

const NIVELES_: Nivel[] = ['principiante', 'intermedio', 'avanzado'];
const LUGARES: Lugar[] = ['gimnasio', 'casa', 'aire-libre'];
const MATERIAL: string[][] = [[], ['mancuernas'], ['mancuernas', 'banco'], ['bandas elásticas'], ['pesa rusa', 'barra de dominadas'], ['barra y discos', 'rack', 'banco'], ['máquinas', 'poleas']];
const LIMITACIONES: string[][] = [[], [], ['rodilla'], ['hombro'], ['zona lumbar'], ['rodilla', 'hombro'], ['muñeca', 'cuello'], ['cadera', 'tobillo'], ['codo'], ['hernia discal'], ['algo raro']];
const PREFERENCIAS: string[][] = [[], ['correr'], ['sentadilla', 'dominadas'], ['bicicleta', 'natación'], ['caminar']];
const MINUTOS = [15, 20, 30, 45, 60, 75, 90, 120];

interface Caso {
  preferencias: PreferenciasDeEntreno;
  persona: PersonaDeEntreno;
}

function casos(cuantos: number): Caso[] {
  const azar = crearAzar(2026);
  const uno = <T,>(lista: readonly T[]): T => lista[Math.floor(azar.siguiente() * lista.length)]!;
  return Array.from({ length: cuantos }, () => {
    const dias = DIAS.filter(() => azar.siguiente() < 0.55);
    return {
      preferencias: {
        experiencia: uno(NIVELES_),
        dias: dias.length > 0 ? dias : ['mie'],
        minutosPorSesion: uno(MINUTOS),
        lugar: uno(LUGARES),
        material: uno(MATERIAL),
        preferencias: uno(PREFERENCIAS),
        limitaciones: uno(LIMITACIONES),
      },
      persona: {
        edad: uno([19, 30, 45, 64, 65, 80]),
        pesoKg: uno([55, 80, 110]),
        saludDelicada: azar.siguiente() < 0.15,
        requiereProfesional: false,
      },
    };
  });
}

const CASOS = casos(150);

describe('garantías en muchos perfiles y semillas', () => {
  const planes: { caso: Caso; ctx: ContextoDeEntreno; semanas: SemanaDeEntreno[] }[] = [];
  for (const caso of CASOS) {
    const r = prepararEntreno({ catalogo, ...caso });
    if (!r.ok) continue;
    const semanas = [0, 1, 2, 3].flatMap((s) => [3, 17].map((semilla) => semana(r.contexto, semilla, s)));
    planes.push({ caso, ctx: r.contexto, semanas });
  }

  it('casi todos los perfiles tienen plan', () => {
    expect(planes.length).toBeGreaterThan(CASOS.length * 0.95);
  });

  it('cada semana cumple todas las garantías del comprobador', () => {
    for (const { ctx, semanas } of planes) {
      for (const s of semanas) expect(problemasDeLaSemana(ctx, s)).toEqual([]);
    }
  });

  it('nunca aparece un ejercicio sin el material disponible', () => {
    for (const { caso, semanas } of planes) {
      const { disponible } = interpretarMaterial(caso.preferencias.lugar, caso.preferencias.material);
      for (const s of semanas) {
        for (const ses of s.sesiones) {
          for (const e of [...ses.ejercicios, ...ses.calentamiento, ...ses.vueltaALaCalma]) {
            expect(sePuedeHacer(catalogo.porId(e.ejercicioId)!, disponible), e.ejercicioId).toBe(true);
          }
        }
      }
    }
  });

  it('nunca aparece un ejercicio excluido por una limitación', () => {
    for (const { caso, semanas } of planes) {
      const { zonas } = interpretarLimitaciones(caso.preferencias.limitaciones);
      for (const s of semanas) {
        for (const ses of s.sesiones) {
          for (const e of [...ses.ejercicios, ...ses.calentamiento, ...ses.vueltaALaCalma]) {
            for (const z of zonas) expect(afectaA(z, catalogo.porId(e.ejercicioId)!), `${z} ${e.ejercicioId}`).toBe(false);
          }
        }
      }
    }
  });

  it('cada sesión cabe en sus minutos', () => {
    for (const { semanas } of planes) {
      for (const s of semanas) for (const ses of s.sesiones) expect(minutosDeSesion(ses)).toBeLessThanOrEqual(ses.minutosDisponibles + 1e-9);
    }
  });

  it('el volumen por grupo no pasa nunca del máximo y, si no llega al mínimo, se avisa', () => {
    for (const { semanas } of planes) {
      for (const s of semanas) {
        for (const g of GRUPOS) {
          expect(s.volumen[g]).toBeLessThanOrEqual(s.rangos[g].max + 1e-9);
          if (!s.descarga && s.volumen[g] < s.rangos[g].min - 1e-9) {
            expect(s.avisos.some((a) => a.tipo === 'volumen-bajo' && a.grupo === g), g).toBe(true);
          }
        }
      }
    }
  });

  it('la descarga baja el volumen total y no sube el de ningún grupo', () => {
    for (const { semanas } of planes) {
      for (const semilla of [0, 1]) {
        const carga = semanas[semilla]!; // semana 0
        const descarga = semanas[6 + semilla]!; // semana 3
        expect(descarga.descarga).toBe(true);
        const total = (x: SemanaDeEntreno) => x.sesiones.reduce((n, s) => n + s.ejercicios.reduce((m, e) => m + e.series, 0), 0);
        if (total(carga) > 0) expect(total(descarga)).toBeLessThan(total(carga));
        for (const g of GRUPOS) expect(descarga.volumen[g]).toBeLessThanOrEqual(carga.volumen[g] + 1e-9);
        for (const s of descarga.sesiones) for (const e of s.ejercicios) expect(e.rir).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('modo prudente (salud delicada, 65 años o más, o limitación no reconocida): rangos prudentes y RIR 3 o más', () => {
    let vistos = 0;
    for (const { ctx, semanas } of planes) {
      if (!ctx.prudente) continue;
      vistos++;
      for (const s of semanas) {
        expect(s.rangos.pecho.max).toBeLessThanOrEqual(VOLUMEN_SEMANAL.prudente.max);
        for (const ses of s.sesiones) {
          for (const e of ses.ejercicios) {
            expect(e.rir).toBeGreaterThanOrEqual(3);
            expect(catalogo.porId(e.ejercicioId)!.nivel).toBe('principiante');
          }
        }
        expect(s.sesiones.filter((x) => x.tipo !== 'cardio').length).toBeLessThanOrEqual(DIAS_DE_FUERZA_MAXIMOS.prudente);
      }
    }
    expect(vistos).toBeGreaterThan(20);
  });

  it('en modo prudente nunca sale un ejercicio de su lista prohibida ni uno «solo con experiencia» (E3)', () => {
    let vistos = 0;
    for (const { ctx, semanas } of planes) {
      if (!ctx.prudente) continue;
      vistos++;
      for (const s of semanas) {
        for (const ses of s.sesiones) {
          for (const e of ses.ejercicios) {
            expect(PROHIBIDOS_EN_PRUDENTE, e.ejercicioId).not.toContain(e.ejercicioId);
            expect(SOLO_CON_EXPERIENCIA, e.ejercicioId).not.toContain(e.ejercicioId);
          }
        }
      }
      for (const id of [...PROHIBIDOS_EN_PRUDENTE, ...SOLO_CON_EXPERIENCIA]) expect(ctx.permitidos.some((e) => e.id === id), id).toBe(false);
    }
    expect(vistos).toBeGreaterThan(20);
  });

  it('nunca hay menos de 2 en reserva en un compuesto, en ninguna semana ni perfil (E5)', () => {
    for (const { semanas } of planes) {
      for (const s of semanas) for (const ses of s.sesiones) for (const e of ses.ejercicios) if (e.compuesto) expect(e.rir, e.ejercicioId).toBeGreaterThanOrEqual(2);
    }
  });

  it('un solo margen por serie: con carga por elegir, el RIR es el margen de la carga (E4)', () => {
    let provisionales = 0;
    for (const { semanas } of planes) {
      for (const s of semanas) {
        for (const ses of s.sesiones) {
          for (const e of ses.ejercicios) {
            if (e.carga.tipo !== 'por-elegir') continue;
            provisionales++;
            expect(e.carga.rirMinimo).toBe(e.rir);
          }
        }
      }
    }
    expect(provisionales).toBeGreaterThan(100);
  });

  it('cada sesión de fuerza tiene al menos un ejercicio y nunca hay sesión los siete días', () => {
    for (const { semanas } of planes) {
      for (const s of semanas) {
        expect(s.sesiones.length).toBeLessThanOrEqual(6);
        for (const ses of s.sesiones) if (ses.tipo !== 'cardio') expect(ses.ejercicios.length, ses.dia).toBeGreaterThan(0);
      }
    }
  });
});

/* --- Perfiles habituales, todos (no al azar): los que midió el revisor en su segunda pasada --- */

const SITIOS_HABITUALES: { nombre: string; lugar: Lugar; material: string[] }[] = [
  { nombre: 'gimnasio', lugar: 'gimnasio', material: [] },
  { nombre: 'mancuernas', lugar: 'casa', material: ['mancuernas'] },
  { nombre: 'bandas', lugar: 'casa', material: ['bandas elásticas'] },
  { nombre: 'mancuernas, banco y bandas', lugar: 'casa', material: ['mancuernas', 'banco', 'bandas elásticas'] },
  { nombre: 'casa sin material', lugar: 'casa', material: [] },
  { nombre: 'aire libre sin material', lugar: 'aire-libre', material: [] },
  { nombre: 'dominadas y paralelas', lugar: 'aire-libre', material: ['barra de dominadas', 'paralelas'] },
];
/** Con estos sitios no hay excusa de material: ninguna sesión puede quedarse en 2 ejercicios. */
const SITIOS_CON_MATERIAL_SUFICIENTE: readonly string[] = ['gimnasio', 'mancuernas', 'bandas', 'mancuernas, banco y bandas'];
const LIMITACIONES_HABITUALES: string[][] = [
  [],
  ['Rodilla'],
  ['Tobillo'],
  ['Cadera'],
  ['Zona lumbar'],
  ['Hombro'],
  ['Codo'],
  ['Muñeca'],
  ['Cuello'],
  ['Cadera', 'Rodilla'],
  ['Rodilla', 'Tobillo'],
  ['Hombro', 'Codo'],
  ['Zona lumbar', 'Cuello'],
  ['Muñeca', 'Hombro'],
];
const PERSONAS_HABITUALES: PersonaDeEntreno[] = [
  { edad: 30, pesoKg: 75, saludDelicada: false, requiereProfesional: false },
  { edad: 50, pesoKg: 85, saludDelicada: true, requiereProfesional: false },
  { edad: 70, pesoKg: 70, saludDelicada: false, requiereProfesional: false },
];
const REPARTOS_HABITUALES: Dia[][] = [
  ['lun', 'jue'],
  ['lun', 'mie', 'vie'],
  ['lun', 'mar', 'jue', 'vie'],
];

const esDeFuerza = (s: SemanaDeEntreno['sesiones'][number]): boolean => s.tipo !== 'cardio' && s.tipo !== 'descanso';
const sesionMasCorta = (s: SemanaDeEntreno): number => Math.min(...s.sesiones.filter(esDeFuerza).map((x) => x.ejercicios.length));
const planIncompleto = (s: SemanaDeEntreno) => s.avisos.filter((a) => a.tipo === 'plan-incompleto');

describe('plan incompleto (E15) y reparto con huecos vacíos (punto 9 del revisor)', () => {
  it('en los perfiles variados: hay aviso si y solo si alguna sesión de fuerza tiene 2 ejercicios o menos, y dice cuántos', () => {
    let conAviso = 0;
    let sinAviso = 0;
    for (const caso of CASOS) {
      const r = prepararEntreno({ catalogo, ...caso });
      if (!r.ok) continue;
      for (const bloque of [0, 1, 2, 3]) {
        const s = semana(r.contexto, 3, bloque);
        const avisos = planIncompleto(s);
        const menor = sesionMasCorta(s);
        if (menor <= EJERCICIOS_DE_SESION_INCOMPLETA) {
          conAviso++;
          expect(avisos.length).toBe(1);
          expect(avisos[0]).toMatchObject({ ejercicios: menor });
        } else {
          sinAviso++;
          expect(avisos).toEqual([]);
        }
      }
    }
    expect(conAviso).toBeGreaterThan(10);
    expect(sinAviso).toBeGreaterThan(100);
  });

  it('el aviso nombra los grupos sin ningún ejercicio y si faltan bandas y mancuernas', () => {
    const ctx = contexto({ lugar: 'casa', material: [], limitaciones: ['rodilla'] });
    const s = semana(ctx);
    const aviso = planIncompleto(s)[0];
    if (aviso?.tipo !== 'plan-incompleto') throw new Error('sin aviso de plan incompleto');
    expect(aviso.ejercicios).toBe(sesionMasCorta(s));
    expect(aviso.ejercicios).toBeLessThanOrEqual(EJERCICIOS_DE_SESION_INCOMPLETA);
    expect(aviso.sinBandasNiMancuernas).toBe(true);
    expect(aviso.grupos.length).toBeGreaterThan(0);
    for (const g of aviso.grupos) {
      // Ningún ejercicio de la semana tiene ese grupo como principal: sus series son, como mucho, de secundario.
      expect(Number.isInteger(s.volumen[g] * 2), g).toBe(true);
      expect(s.avisos.some((a) => a.tipo === 'volumen-bajo' && a.grupo === g) || s.rangos[g].min === 0, g).toBe(true);
    }
    // Con bandas la marca cambia; con el gimnasio entero no hay aviso.
    const conBandas = contexto({ lugar: 'casa', material: ['bandas elásticas'], limitaciones: ['rodilla'] });
    for (const a of planIncompleto(semana(conBandas))) if (a.tipo === 'plan-incompleto') expect(a.sinBandasNiMancuernas).toBe(false);
    expect(planIncompleto(semana(contexto()))).toEqual([]);
  });

  it('si las sesiones quedan cortas por los minutos, el aviso no nombra grupos aunque falten ejercicios para alguno', () => {
    // En 15 minutos solo cabe un ejercicio, también en el gimnasio: la causa es el tiempo.
    for (const preferencias of [{}, { lugar: 'casa' as const, material: [], limitaciones: ['rodilla'] }]) {
      const ctx = contexto({ ...preferencias, minutosPorSesion: 15 });
      const s = semana(ctx);
      expect(problemasDeLaSemana(ctx, s)).toEqual([]);
      expect(planIncompleto(s)).toEqual([expect.objectContaining({ grupos: [], ejercicios: sesionMasCorta(s) })]);
      expect(sesionMasCorta(s)).toBeLessThanOrEqual(EJERCICIOS_DE_SESION_INCOMPLETA);
    }
  });

  it('el comprobador detecta una semana corta sin aviso, un aviso de más y un aviso que no dice la verdad', () => {
    const ctx = contexto({ lugar: 'casa', material: [], limitaciones: ['rodilla'] });
    const corta = semana(ctx);
    expect(problemasDeLaSemana(ctx, corta)).toEqual([]);
    const aviso = planIncompleto(corta)[0];
    if (aviso?.tipo !== 'plan-incompleto') throw new Error('sin aviso de plan incompleto');
    const sinEl = corta.avisos.filter((a) => a.tipo !== 'plan-incompleto');
    expect(problemasDeLaSemana(ctx, { ...corta, avisos: sinEl }).join(' ')).toMatch(/sin el aviso de plan incompleto/);
    expect(problemasDeLaSemana(ctx, { ...corta, avisos: [...sinEl, { ...aviso, ejercicios: aviso.ejercicios + 1 }] }).join(' ')).toMatch(/plan incompleto: dice/);
    expect(problemasDeLaSemana(ctx, { ...corta, avisos: [...sinEl, { ...aviso, sinBandasNiMancuernas: false }] }).join(' ')).toMatch(/bandas y mancuernas/);
    expect(problemasDeLaSemana(ctx, { ...corta, avisos: [...sinEl, { ...aviso, grupos: [...aviso.grupos, 'pecho'] }] }).join(' ')).toMatch(/pecho sí tiene ejercicio/);
    const gimnasio = contexto();
    const completa = semana(gimnasio);
    expect(problemasDeLaSemana(gimnasio, { ...completa, avisos: [...completa.avisos, aviso] }).join(' ')).toMatch(/sin ninguna sesión corta/);
  });

  it('mancuernas, banco y bandas con cadera y rodilla limitadas: ninguna sesión de 2 ejercicios, y la sesión B lleva brazos y hombros', () => {
    // El caso del punto 9: antes, la sesión B se quedaba en press y plancha (21 minutos) porque
    // sus huecos de brazos y hombros se abrían según su puesto en la plantilla, detrás de los
    // de las sesiones A, que ya habían llevado esos grupos a su objetivo.
    for (const experiencia of NIVELES_) {
      for (const persona of PERSONAS_HABITUALES) {
        const ctx = contexto({ experiencia, lugar: 'casa', material: ['mancuernas', 'banco', 'bandas elásticas'], limitaciones: ['Cadera', 'Rodilla'] }, persona);
        for (const semilla of [20260105, 3, 17]) {
          const s = semana(ctx, semilla);
          expect(problemasDeLaSemana(ctx, s)).toEqual([]);
          expect(sesionMasCorta(s), `${experiencia} ${persona.edad} ${semilla}`).toBeGreaterThan(EJERCICIOS_DE_SESION_INCOMPLETA);
          expect(planIncompleto(s)).toEqual([]);
          const b = s.sesiones.find((x) => x.variante === 'B');
          if (b === undefined) throw new Error('sin sesión B');
          const grupos = new Set(b.ejercicios.map((e) => HUECOS[e.hueco]?.grupo));
          expect(['hombros', 'triceps', 'biceps'].some((g) => grupos.has(g as GrupoMuscular)), `${experiencia} ${persona.edad} ${semilla}`).toBe(true);
        }
      }
    }
  });

  it('2646 perfiles habituales: con gimnasio, mancuernas o bandas ninguna sesión se queda en 2 ejercicios; las cortas son por falta de material y llevan aviso', () => {
    let total = 0;
    let cortos = 0;
    const sitiosConCortos = new Set<string>();
    for (const experiencia of NIVELES_) {
      for (const sitio of SITIOS_HABITUALES) {
        for (const limitaciones of LIMITACIONES_HABITUALES) {
          for (const persona of PERSONAS_HABITUALES) {
            for (const dias of REPARTOS_HABITUALES) {
              total++;
              const etiqueta = `${experiencia}, ${sitio.nombre}, ${limitaciones.join('+')}, ${persona.edad}, ${dias.join(',')}`;
              const ctx = contexto({ experiencia, dias, lugar: sitio.lugar, material: sitio.material, limitaciones }, persona);
              const s = semana(ctx, 20260105);
              expect(problemasDeLaSemana(ctx, s), etiqueta).toEqual([]);
              const menor = sesionMasCorta(s);
              expect(menor, etiqueta).toBeGreaterThan(0);
              if (menor > EJERCICIOS_DE_SESION_INCOMPLETA) continue;
              cortos++;
              sitiosConCortos.add(sitio.nombre);
              expect(SITIOS_CON_MATERIAL_SUFICIENTE, etiqueta).not.toContain(sitio.nombre);
              const aviso = planIncompleto(s)[0];
              expect(aviso, etiqueta).toMatchObject({ ejercicios: menor, sinBandasNiMancuernas: true });
              // A 60 minutos lo que falta son ejercicios, no tiempo: el aviso nombra los grupos.
              if (aviso?.tipo === 'plan-incompleto') expect(aviso.grupos.length, etiqueta).toBeGreaterThan(0);
            }
          }
        }
      }
    }
    expect(total).toBe(2646);
    // Medido el 12 de diciembre de 2026: 571 (589 antes de arreglar el reparto). No se fija la
    // cifra exacta para que añadir ejercicios a la base no rompa la prueba; solo puede bajar.
    expect(cortos).toBeGreaterThan(0);
    expect(cortos).toBeLessThanOrEqual(571);
    expect([...sitiosConCortos].sort()).toEqual(['aire libre sin material', 'casa sin material', 'dominadas y paralelas']);
  });
});

describe('modo prudente: máquinas y poleas antes que zancadas y peso muerto con mancuernas (RE11)', () => {
  const idsDe = (s: SemanaDeEntreno): string[] => s.sesiones.flatMap((x) => x.ejercicios.map((e) => e.ejercicioId));
  const SEMILLAS = Array.from({ length: 25 }, (_, i) => i + 1);

  it('en el gimnasio, en modo prudente, no sale ninguno de los dos, y el plan cumple las garantías', () => {
    const prudentes: [Partial<PreferenciasDeEntreno>, Partial<PersonaDeEntreno>][] = [
      [{}, { edad: 70, saludDelicada: true }],
      [{}, { edad: 70 }],
      [{}, { saludDelicada: true }],
      [{ limitaciones: ['algo raro'] }, {}],
      [{ limitaciones: ['hombro'] }, {}],
    ];
    for (const [preferencias, persona] of prudentes) {
      for (const experiencia of NIVELES_) {
        for (const dias of REPARTOS_HABITUALES) {
          const ctx = contexto({ ...preferencias, experiencia, dias }, persona);
          expect(ctx.prudente).toBe(true);
          for (const semilla of SEMILLAS) {
            const s = semana(ctx, semilla, semilla % 4);
            expect(problemasDeLaSemana(ctx, s)).toEqual([]);
            for (const id of CON_ALTERNATIVA_GUIADA_EN_PRUDENTE) expect(idsDe(s), `${experiencia} ${dias.join(',')} ${semilla}`).not.toContain(id);
            // El cambio no deja ejercicios repetidos ni sesiones más cortas.
            for (const ses of s.sesiones) expect(new Set(ses.ejercicios.map((e) => e.ejercicioId)).size).toBe(ses.ejercicios.length);
            expect(sesionMasCorta(s)).toBeGreaterThan(EJERCICIOS_DE_SESION_INCOMPLETA);
          }
        }
      }
    }
  });

  it('con la semana anterior se conserva el ejercicio guiado elegido', () => {
    const ctx = contexto({}, { edad: 70, saludDelicada: true });
    const primera = semana(ctx, 5, 0);
    const segunda = semana(ctx, 99, 1, { anterior: primera });
    expect(idsDe(segunda)).toEqual(idsDe(primera));
  });

  it('sin modo prudente, o sin máquinas ni poleas, no cambia nada: los dos siguen pudiendo salir', () => {
    const vistosEn = (ctx: ContextoDeEntreno): Set<string> => {
      const vistos = new Set<string>();
      for (const semilla of SEMILLAS) {
        const s = semana(ctx, semilla);
        expect(problemasDeLaSemana(ctx, s)).toEqual([]);
        for (const id of idsDe(s)) if (CON_ALTERNATIVA_GUIADA_EN_PRUDENTE.includes(id)) vistos.add(id);
      }
      return vistos;
    };
    // Gimnasio sin modo prudente.
    expect(contexto().prudente).toBe(false);
    expect(vistosEn(contexto()).size).toBeGreaterThan(0);
    // Modo prudente en casa con mancuernas: no hay alternativa guiada.
    const enCasa = contexto({ lugar: 'casa', material: ['mancuernas', 'banco'] }, { edad: 70 });
    expect(enCasa.prudente).toBe(true);
    expect(vistosEn(enCasa).size).toBeGreaterThan(0);
  });
});

describe('seguridad', () => {
  it('con "requiere profesional" nunca hay plan, sea cual sea el resto del perfil', () => {
    for (const caso of CASOS.slice(0, 50)) {
      const r = prepararEntreno({ catalogo, preferencias: caso.preferencias, persona: { ...caso.persona, requiereProfesional: true } });
      expect(r).toMatchObject({ ok: false, motivo: 'requiere-profesional' });
    }
  });

  it('edad fuera de 18-90 o datos imposibles: sin plan', () => {
    expect(prepararEntreno({ catalogo, preferencias: BASE, persona: { ...PERSONA, edad: 16 } })).toMatchObject({ motivo: 'edad-no-valida' });
    expect(prepararEntreno({ catalogo, preferencias: { ...BASE, dias: [] }, persona: PERSONA })).toMatchObject({ motivo: 'datos-no-validos' });
    expect(prepararEntreno({ catalogo, preferencias: { ...BASE, minutosPorSesion: 5 }, persona: PERSONA })).toMatchObject({ motivo: 'datos-no-validos' });
  });

  it('salud delicada y 65 años activan el modo prudente con su aviso', () => {
    expect(contexto({}, { saludDelicada: true })).toMatchObject({ prudente: true, perfil: 'prudente', nivel: 'principiante' });
    const mayor = contexto({ experiencia: 'avanzado' }, { edad: 65 });
    expect(mayor.prudente).toBe(true);
    expect(mayor.avisos).toContainEqual({ tipo: 'modo-prudente', motivo: 'edad' });
    expect(contexto({}, { edad: 64 }).prudente).toBe(false);
  });

  it('una limitación no reconocida activa el modo prudente y se devuelve aparte', () => {
    const ctx = contexto({ limitaciones: ['zarzaparrilla'] });
    expect(ctx.prudente).toBe(true);
    expect(ctx.avisos).toContainEqual({ tipo: 'texto-no-reconocido', campo: 'limitaciones', texto: 'zarzaparrilla' });
    expect(ctx.avisos).toContainEqual({ tipo: 'modo-prudente', motivo: 'limitacion-no-reconocida' });
  });

  it('cada limitación reconocida pide consultar a un profesional y activa el modo prudente (E2)', () => {
    const ctx = contexto({ limitaciones: ['rodilla'] });
    expect(ctx.avisos).toContainEqual({ tipo: 'consultar-profesional', zona: 'rodilla' });
    expect(ctx.avisos).toContainEqual({ tipo: 'modo-prudente', motivo: 'limitacion' });
    expect(ctx.prudente).toBe(true);
    expect(ctx.quitadosPorZona.find((q) => q.zona === 'rodilla')?.ejercicios.length).toBeGreaterThan(0);
  });

  it('con una limitación de rodilla el cardio no es de impacto', () => {
    const ctx = contexto({ dias: ['lun', 'mar', 'mie', 'jue', 'vie'], limitaciones: ['rodilla'], preferencias: ['correr'] });
    const s = semana(ctx);
    const cardio = s.sesiones.filter((x) => x.tipo === 'cardio');
    expect(cardio.length).toBeGreaterThan(0);
    for (const c of cardio) expect(c.cardio?.modalidad).toBe('andar');
  });
});

describe('determinismo y variedad', () => {
  it('misma entrada, mismo plan', () => {
    for (const caso of CASOS.slice(0, 30)) {
      const r = prepararEntreno({ catalogo, ...caso });
      if (!r.ok) continue;
      expect(semana(r.contexto, 5, 1)).toEqual(semana(r.contexto, 5, 1));
    }
  });

  it('otra semilla cambia algún ejercicio', () => {
    const ctx = contexto();
    const ids = (s: SemanaDeEntreno) => s.sesiones.flatMap((x) => x.ejercicios.map((e) => e.ejercicioId)).join(',');
    const distintos = new Set([1, 2, 3, 4, 5].map((semilla) => ids(semana(ctx, semilla))));
    expect(distintos.size).toBeGreaterThan(1);
  });

  it('con la semana anterior se conservan los ejercicios (para poder progresar)', () => {
    const ctx = contexto();
    const primera = semana(ctx, 1, 0);
    const segunda = semana(ctx, 99, 1, { anterior: primera });
    const ids = (s: SemanaDeEntreno) => s.sesiones.flatMap((x) => x.ejercicios.map((e) => e.ejercicioId));
    expect(ids(segunda)).toEqual(ids(primera));
  });
});

describe('días', () => {
  it('reparte los días de fuerza lo más separados posible', () => {
    expect(elegirDiasDeFuerza(['lun', 'mar', 'mie', 'jue', 'vie'], 3)).toEqual(['lun', 'mie', 'vie']);
    expect(elegirDiasDeFuerza(['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'], 2)).toEqual(['lun', 'jue']);
    expect(elegirDiasDeFuerza(['sab', 'dom'], 2)).toEqual(['sab', 'dom']);
  });

  it('un principiante con 5 días: 3 de fuerza y 2 de cardio suave, con aviso', () => {
    const s = semana(contexto({ experiencia: 'principiante', dias: ['lun', 'mar', 'mie', 'jue', 'vie'] }));
    expect(s.sesiones.map((x) => [x.dia, x.tipo])).toEqual([
      ['lun', 'completo'],
      ['mar', 'cardio'],
      ['mie', 'completo'],
      ['jue', 'cardio'],
      ['vie', 'completo'],
    ]);
    expect(s.avisos).toContainEqual({ tipo: 'dias-de-fuerza-limitados', pedidos: 5, programados: 3 });
  });

  it('con los 7 días siempre queda uno de descanso', () => {
    const s = semana(contexto({ experiencia: 'avanzado', dias: [...DIAS] }));
    expect(s.sesiones).toHaveLength(6);
  });

  it('divisiones: 4 días torso y pierna, 6 días empuje, tirón y pierna', () => {
    expect(semana(contexto({ dias: ['lun', 'mar', 'jue', 'vie'] })).sesiones.map((x) => x.tipo)).toEqual(['torso', 'pierna', 'torso', 'pierna']);
    const seis = semana(contexto({ experiencia: 'avanzado', dias: ['lun', 'mar', 'mie', 'jue', 'vie', 'sab'] }));
    expect(seis.sesiones.map((x) => x.tipo)).toEqual(['empuje', 'tiron', 'pierna', 'empuje', 'tiron', 'pierna']);
  });

  it('fecha de cada sesión desde el lunes; un lunes que no es lunes se rechaza', () => {
    const s = semana(contexto());
    expect(s.sesiones.map((x) => x.fecha)).toEqual(['2026-11-30', '2026-12-02', '2026-12-04']);
    expect(generarSemana(contexto(), { semilla: 1, semanaDelBloque: 0, fechaLunes: '2026-12-01' })).toMatchObject({ motivo: 'fecha-no-valida' });
    expect(generarSemana(contexto(), { semilla: 1, semanaDelBloque: 4 })).toMatchObject({ motivo: 'semana-no-valida' });
  });
});

describe('progresión a lo largo de un bloque', () => {
  it('si se cumple todo en lo alto del rango, las cargas suben semana a semana sin pasar del tope', () => {
    const ctx = contexto();
    let anterior = semana(ctx, 1, 0);
    const historial: RegistroDeEjercicio[] = [];
    const kgPrevio = new Map<string, number>();
    // Primera semana: el usuario elige 40 kg (o 10 kg) en todo lo que va con kilos y hace el máximo del rango.
    for (let s = 0; s < 3; s++) {
      for (const ses of anterior.sesiones) {
        for (const e of ses.ejercicios) {
          const kg = e.carga.tipo === 'kg' ? e.carga.kg : e.carga.tipo === 'por-elegir' ? (e.compuesto ? 40 : 10) : null;
          if (kg !== null) {
            const previo = kgPrevio.get(e.ejercicioId);
            if (previo !== undefined) expect(kg).toBeLessThanOrEqual(previo * (1 + TOPE_DE_SUBIDA.intermedio) + 1e-9);
            kgPrevio.set(e.ejercicioId, kg);
          }
          historial.push({
            fecha: ses.fecha!,
            ejercicioId: e.ejercicioId,
            seriesPrevistas: e.series,
            minimo: e.minimo,
            maximo: e.maximo,
            rirObjetivo: e.rir,
            descarga: anterior.descarga,
            series: Array.from({ length: e.series }, () => ({ kg, repeticiones: e.maximo })),
          });
        }
      }
      const r = generarSemana(ctx, { semilla: 1, semanaDelBloque: s + 1, fechaLunes: ['2026-12-07', '2026-12-14', '2026-12-21'][s]!, historial, anterior });
      if (!r.ok) throw new Error(r.motivo);
      anterior = r.semana;
      if (s < 2) {
        // Semanas de carga: lo que tenía kilos y se hizo en lo alto del rango sube o se queda por el tope; nunca baja.
        for (const e of anterior.sesiones.flatMap((x) => x.ejercicios)) {
          if (e.carga.tipo === 'kg') expect(['subir', 'tope-de-subida']).toContain(e.carga.motivo);
        }
      }
    }
    const subidas = anterior.sesiones.flatMap((x) => x.ejercicios).filter((e) => e.carga.tipo === 'kg');
    expect(subidas.length).toBeGreaterThan(0);
    // La cuarta semana es de descarga: un 10 % menos que la última semana de carga.
    expect(anterior.descarga).toBe(true);
    for (const e of subidas) expect(e.carga).toMatchObject({ motivo: 'descarga' });
  });
});

describe('ejemplo: intermedio, 3 días de gimnasio, 60 minutos', () => {
  it('cuerpo completo A-B-A con compuestos al principio y medición del tiempo de generación', () => {
    const ctx = contexto();
    const inicio = performance.now();
    const s = semana(ctx, 7, 0);
    const ms = performance.now() - inicio;
    expect(s.sesiones.map((x) => `${x.dia} ${x.tipo} ${x.variante}`)).toEqual(['lun completo A', 'mie completo B', 'vie completo A']);
    for (const ses of s.sesiones) {
      expect(ses.ejercicios[0]!.compuesto).toBe(true);
      expect(ses.minutosEstimados).toBeLessThanOrEqual(60);
    }
    expect(problemasDeLaSemana(ctx, s)).toEqual([]);
    expect(ms).toBeLessThan(200);
  });

  it('generar 100 semanas tarda poco', () => {
    const ctx = contexto({ experiencia: 'avanzado', dias: ['lun', 'mar', 'mie', 'jue', 'vie', 'sab'] as Dia[], minutosPorSesion: 90 });
    const inicio = performance.now();
    for (let i = 0; i < 100; i++) semana(ctx, i, i % 4);
    expect(performance.now() - inicio).toBeLessThan(3000);
  });
});
