import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { BaseTandem } from '../../datos/bd';
import { PRUEBA_DE_NIVEL_DE_PRUEBA } from '../../datos/datosDePrueba';
import { cargarCatalogo, type CatalogoDeEjercicios } from '../../datos/ejercicios/base';
import { leerSesionEnCurso } from '../../datos/entreno/sesionEnCurso';
import { leerSesiones } from '../../datos/entreno/sesiones';
import { leerSemanasDeEntrenoEntre } from '../../datos/entreno/plan';
import type { Perfil } from '../../datos/perfil';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import type { SemanaDeEntreno } from '../../motor/entreno';
import { fechaDelDia, huellaDelPlan, semanasHechasHasta } from './entrenoDePerfil';
import {
  cargarPlan,
  empezarLaSesion,
  guardarAvance,
  guardarBorradorDePrueba,
  guardarLaPrueba,
  guardarSemanaCambiada,
  leerBorradorDePrueba,
  registrarCardio,
  terminarLaSesion,
  type EntrenoConPlan,
  type PlanCargado,
} from './guardadoDeEntreno';
import { acabarDescanso, apuntarSerie, cierreDe, empezarEjercicios, valoresDeLaSerie } from './sesionEnCurso';

let catalogo: CatalogoDeEjercicios;
let contador = 0;

beforeAll(async () => {
  catalogo = await cargarCatalogo();
});

function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`pantalla-entreno-${contador}`);
}

const LUNES = '2026-11-23';
const LUNES_2 = '2026-11-30';

function ahoraDe(fecha: string, hora = '09:00'): Date {
  return new Date(`${fecha}T${hora}:00.000Z`);
}

function conPlan(plan: PlanCargado): EntrenoConPlan {
  if (!plan.entreno.ok) throw new Error(`Sin plan: ${JSON.stringify(plan.entreno)}`);
  return plan.entreno;
}

function conEntreno(cambio: Partial<Perfil['entreno']>): Perfil {
  return { ...PERFIL_DE_PRUEBA, entreno: { ...PERFIL_DE_PRUEBA.entreno, ...cambio } };
}

/** Hace y guarda todas las sesiones de la semana, cada una en su día, como lo haría la pantalla. */
async function hacerLaSemana(semana: SemanaDeEntreno, fechaLunes: string, base: BaseTandem): Promise<void> {
  for (const s of semana.sesiones) {
    const fecha = fechaDelDia(fechaLunes, s.dia);
    if (s.tipo === 'descanso') continue;
    if (s.tipo === 'cardio') {
      expect(await registrarCardio(s, fecha, ahoraDe(fecha, '18:00'), s.cardio?.minutos ?? 20, base)).toBe(true);
      continue;
    }
    const r = await empezarLaSesion(s, fecha, ahoraDe(fecha, '18:00'), undefined, base);
    if (!r.ok) throw new Error(`No empieza: ${r.motivo}`);
    let avance = empezarEjercicios(r.valor, ahoraDe(fecha, '18:05'));
    let minuto = 6;
    for (;;) {
      const valores = valoresDeLaSerie(avance);
      if (valores === null) throw new Error('Sin valores');
      const paso = apuntarSerie(avance, { ...valores, kg: valores.kg ?? null }, ahoraDe(fecha, `18:${String(minuto).padStart(2, '0')}`));
      expect(await guardarAvance(paso.avance, base)).toBe(true);
      avance = paso.avance;
      if (paso.terminado) break;
      minuto = Math.min(59, minuto + 1);
      avance = acabarDescanso(avance, ahoraDe(fecha, `18:${String(minuto).padStart(2, '0')}`));
    }
    expect(await terminarLaSesion(cierreDe(avance, ahoraDe(fecha, '19:00'), 4), base)).toBe(true);
  }
}

describe('plan guardado: no cambia al recargar', () => {
  it('la primera vez se genera y se guarda; al volver a abrir es exactamente el mismo', async () => {
    const base = baseNueva();
    const primero = await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-25', catalogo, ahoraDe('2026-11-25'), base);
    const a = conPlan(primero);
    expect(primero.sinGuardar).toBe(false);
    expect(a.bloque.fechaLunes).toBe(LUNES);
    expect(a.semana.semanaDelBloque).toBe(0);

    const otraVez = conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-27', catalogo, ahoraDe('2026-11-27'), base));
    expect(otraVez.semana).toEqual(a.semana);
    expect(await leerSemanasDeEntrenoEntre(LUNES, LUNES, base)).toHaveLength(1);
  });

  it('un cambio de la vida real (otro ejercicio, otro día) se guarda y es el que sale al recargar', async () => {
    const base = baseNueva();
    const a = conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-25', catalogo, ahoraDe('2026-11-25'), base));
    const sesiones = a.semana.sesiones.map((s) => (s.dia === 'lun' ? { ...s, dia: 'mar' as const } : s.dia === 'mar' ? { ...s, dia: 'lun' as const } : s));
    const cambiada: SemanaDeEntreno = { ...a.semana, sesiones };
    expect(await guardarSemanaCambiada({ ...a, semana: cambiada }, undefined, ahoraDe('2026-11-25', '10:00'), base)).toBe(true);
    const otraVez = conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-26', catalogo, ahoraDe('2026-11-26'), base));
    expect(otraVez.semana.sesiones).toEqual(sesiones);
  });

  it('si cambia el perfil de entrenamiento, se rehace la misma semana del bloque (misma semilla)', async () => {
    const base = baseNueva();
    const a = conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-25', catalogo, ahoraDe('2026-11-25'), base));
    const perfil = conEntreno({ dias: ['lun', 'mar', 'jue', 'sab'] });
    const b = conPlan(await cargarPlan(perfil, '2026-11-25', catalogo, ahoraDe('2026-11-25', '11:00'), base));
    expect(b.semana.semilla).toBe(a.semana.semilla);
    expect(b.semana.semanaDelBloque).toBe(a.semana.semanaDelBloque);
    expect(b.semana.sesiones.filter((s) => s.tipo !== 'descanso').map((s) => s.dia)).not.toEqual(
      a.semana.sesiones.filter((s) => s.tipo !== 'descanso').map((s) => s.dia),
    );
    // Y vuelve a ser estable.
    const c = conPlan(await cargarPlan(perfil, '2026-11-26', catalogo, ahoraDe('2026-11-26'), base));
    expect(c.semana).toEqual(b.semana);
  });

  it('una limitación grave añadida después da «sin plan» aunque haya una semana guardada', async () => {
    const base = baseNueva();
    conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-25', catalogo, ahoraDe('2026-11-25'), base));
    const perfil = conEntreno({ limitaciones: ['embarazada de 5 meses'] });
    const r = await cargarPlan(perfil, '2026-11-25', catalogo, ahoraDe('2026-11-25', '12:00'), base);
    expect(r.entreno.ok).toBe(false);
  });

  it('la huella cambia con lo que decide el plan y no con otros datos del perfil', () => {
    const contexto = { nivel: 'intermedio' as const, prudente: false };
    const base = huellaDelPlan(PERFIL_DE_PRUEBA, contexto, undefined);
    expect(huellaDelPlan({ ...PERFIL_DE_PRUEBA, nombre: 'Otro' }, contexto, undefined)).toBe(base);
    expect(huellaDelPlan(conEntreno({ minutosPorSesion: 30 }), contexto, undefined)).not.toBe(base);
    expect(huellaDelPlan(PERFIL_DE_PRUEBA, { ...contexto, prudente: true }, undefined)).not.toBe(base);
    expect(huellaDelPlan(PERFIL_DE_PRUEBA, contexto, 3)).not.toBe(base);
  });
});

describe('la semana siguiente sale de lo registrado', () => {
  it('sin sesiones registradas el bloque no avanza (E6)', async () => {
    const base = baseNueva();
    conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-25', catalogo, ahoraDe('2026-11-25'), base));
    const siguiente = conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-12-01', catalogo, ahoraDe('2026-12-01'), base));
    expect(siguiente.bloque.fechaLunes).toBe(LUNES_2);
    expect(siguiente.semana.semanaDelBloque).toBe(0);
  });

  it('con la semana hecha y registrada, la siguiente es la semana 1 del bloque', async () => {
    const base = baseNueva();
    const a = conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-23', catalogo, ahoraDe('2026-11-23'), base));
    await hacerLaSemana(a.semana, LUNES, base);
    const sesiones = await leerSesiones(base);
    expect(sesiones).toHaveLength(a.semana.sesiones.filter((s) => s.tipo !== 'descanso').length);
    const enLaSemana = await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-29', catalogo, ahoraDe('2026-11-29'), base);
    expect(enLaSemana.hechasEstaSemana).toHaveLength(sesiones.length);
    // La semana ya guardada no cambia por haberla hecho.
    expect(conPlan(enLaSemana).semana).toEqual(a.semana);

    const siguiente = conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-12-01', catalogo, ahoraDe('2026-12-01'), base));
    expect(siguiente.semana.semanaDelBloque).toBe(1);
    expect(siguiente.semana.semilla).toBe(a.semana.semilla);
  });

  it('RE16: las semanas sin abrir la app cuentan como semanas sin sesiones', () => {
    const guardadas = [{ fechaLunes: '2026-11-02', previstas: 3, hechas: 3 }];
    const semanas = semanasHechasHasta(guardadas, ['2026-11-04', '2026-11-18'], '2026-11-23', 3);
    expect(semanas).toEqual([
      { previstas: 3, hechas: 3 },
      { previstas: 3, hechas: 0 },
      { previstas: 3, hechas: 1 },
    ]);
    expect(semanasHechasHasta([], [], '2026-11-23', 3)).toEqual([]);
  });
});

describe('sesión a medias', () => {
  it('se guarda al empezar, no deja empezar otra y, al terminar, queda registrada y deja de estar a medias', async () => {
    const base = baseNueva();
    const a = conPlan(await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-23', catalogo, ahoraDe('2026-11-23'), base));
    const sesion = a.semana.sesiones.find((s) => s.tipo !== 'descanso' && s.tipo !== 'cardio');
    if (sesion === undefined) throw new Error('Sin sesión de fuerza');
    const r = await empezarLaSesion(sesion, '2026-11-23', ahoraDe('2026-11-23', '18:00'), 'reducir', base);
    if (!r.ok) throw new Error(r.motivo);
    const otra = await empezarLaSesion(sesion, '2026-11-23', ahoraDe('2026-11-23', '18:01'), undefined, base);
    expect(otra).toMatchObject({ ok: false, motivo: 'ya-existe' });

    const una = apuntarSerie(empezarEjercicios(r.valor, ahoraDe('2026-11-23', '18:05')), { kg: null, repeticiones: 8 }, ahoraDe('2026-11-23', '18:06'));
    expect(await guardarAvance(una.avance, base)).toBe(true);
    // «Recargar»: lo leído es lo guardado tras la serie.
    const plan = await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-23', catalogo, ahoraDe('2026-11-23', '18:07'), base);
    expect(plan.enCurso.estado).toBe('ok');
    if (plan.enCurso.estado === 'ok') {
      expect(plan.enCurso.sesion.hechos[0]?.series).toHaveLength(1);
      expect(plan.enCurso.sesion.semaforo).toBe('reducir');
    }

    expect(await terminarLaSesion(cierreDe(una.avance, ahoraDe('2026-11-23', '18:30')), base)).toBe(true);
    expect(await leerSesionEnCurso(base)).toEqual({ estado: 'ninguna' });
    const despues = await cargarPlan(PERFIL_DE_PRUEBA, '2026-11-23', catalogo, ahoraDe('2026-11-23', '18:31'), base);
    expect(despues.hechasEstaSemana).toHaveLength(1);
    expect(despues.hechasEstaSemana[0]).toMatchObject({ dia: sesion.dia, completa: false, semaforo: 'reducir' });
  });
});

describe('prueba de nivel', () => {
  it('al guardarla se borra el borrador y el plan se rehace con ella', async () => {
    const base = baseNueva();
    const hoy = PRUEBA_DE_NIVEL_DE_PRUEBA.fecha;
    const antes = conPlan(await cargarPlan(PERFIL_DE_PRUEBA, hoy, catalogo, ahoraDe(hoy), base));
    expect((await cargarPlan(PERFIL_DE_PRUEBA, hoy, catalogo, ahoraDe(hoy), base)).prueba).toBeNull();
    await guardarBorradorDePrueba({ fuerza: [], movilidad: [], resistenciaHecha: false }, ahoraDe(hoy, '09:30'), base);
    expect(await leerBorradorDePrueba(base)).not.toBeNull();

    expect(await guardarLaPrueba(PRUEBA_DE_NIVEL_DE_PRUEBA, base)).toBe(true);
    expect(await leerBorradorDePrueba(base)).toBeNull();
    const despues = await cargarPlan(PERFIL_DE_PRUEBA, hoy, catalogo, ahoraDe(hoy, '10:00'), base);
    expect(despues.prueba?.fecha).toBe(hoy);
    const semana = conPlan(despues).semana;
    // Misma semana del bloque; con la prueba, las cargas pueden dejar de ser «por elegir».
    expect(semana.semilla).toBe(antes.semana.semilla);
    const guardadas = await leerSemanasDeEntrenoEntre(antes.bloque.fechaLunes, antes.bloque.fechaLunes, base);
    expect(guardadas[0]?.pruebaId).toBe(despues.prueba?.id);
  });
});
