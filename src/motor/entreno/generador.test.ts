import { describe, expect, it } from 'vitest';
import datos from '../../datos/ejercicios/ejercicios.json';
import { crearCatalogo } from '../../datos/ejercicios/base';
import { crearAzar } from '../dieta/azar';
import { prepararEntreno, type ContextoDeEntreno } from './contexto';
import { problemasDeLaSemana } from './garantias';
import { elegirDiasDeFuerza, generarSemana } from './generador';
import { PROHIBIDOS_EN_PRUDENTE, SOLO_CON_EXPERIENCIA, afectaA, interpretarLimitaciones } from './limitaciones';
import { interpretarMaterial, sePuedeHacer } from './material';
import { DIAS_DE_FUERZA_MAXIMOS, TOPE_DE_SUBIDA, VOLUMEN_SEMANAL } from './prescripcion';
import { minutosDeSesion } from './tiempos';
import {
  DIAS,
  GRUPOS,
  type Dia,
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
