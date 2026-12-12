import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cargarCatalogo, type CatalogoDeEjercicios } from '../../datos/ejercicios/base';
import { esquemaAvanceDeSesion, esquemaChequeo, esquemaCierreDeSesion } from '../../datos/entreno/esquemas';
import { avanceInicial } from '../../datos/entreno/sesionEnCurso';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import { eventosDeLaSemana, generarIcs } from '../../calendario';
import type { AvanceDeSesion } from '../../datos/entreno/esquemas';
import type { SesionDeEntreno } from '../../motor/entreno';
import { chequeoApartado, chequeoCompleto, filaDeChequeo, hayDolor, respuestasDe, sesionesParaCalendario } from './chequeoYCalendario';
import { entrenoDePerfil, esDeFuerza } from './entrenoDePerfil';
import { cuandoNoHayaSesion, haySesionActiva, marcarSesionActiva } from './recargaEnSesion';
import {
  REPETICIONES_MAXIMAS,
  acabarDescanso,
  apuntarMargen,
  apuntarMolestia,
  apuntarSerie,
  bajarCarga,
  cambiarCantidad,
  cierreDe,
  empezarEjercicios,
  irAEjercicio,
  minutosEntre,
  saltarEjercicio,
  segundosDeDescanso,
  seriesApuntadas,
  seriesDeLaSesion,
  seriesPendientes,
  subirCarga,
  todoHecho,
  valoresDeLaSerie,
} from './sesionEnCurso';

let catalogo: CatalogoDeEjercicios;
let sesion: SesionDeEntreno;

const HOY = '2026-11-28';
const T0 = new Date('2026-11-28T10:00:00.000Z');

function mas(segundos: number): Date {
  return new Date(T0.getTime() + segundos * 1000);
}

beforeAll(async () => {
  catalogo = await cargarCatalogo();
  const r = entrenoDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
  if (!r.ok) throw new Error('El perfil de prueba debería tener plan');
  const fuerza = r.semana.sesiones.find(esDeFuerza);
  if (fuerza === undefined) throw new Error('Sin sesión de fuerza');
  sesion = fuerza;
});

function nuevo(): AvanceDeSesion {
  return avanceInicial(sesion, HOY, T0);
}

/** Hace todas las series de la sesión, en orden, con los valores que propone la pantalla. */
function hacerTodo(avance: AvanceDeSesion): { avance: AvanceDeSesion; pasos: number } {
  let a = empezarEjercicios(avance, mas(60));
  let pasos = 0;
  for (;;) {
    const valores = valoresDeLaSerie(a);
    if (valores === null) throw new Error('Sin valores');
    const r = apuntarSerie(a, valores, mas(120 + pasos * 90));
    pasos++;
    expect(esquemaAvanceDeSesion.safeParse(r.avance).success).toBe(true);
    if (r.terminado) return { avance: r.avance, pasos };
    a = acabarDescanso(r.avance, mas(150 + pasos * 90));
  }
}

describe('registro del modo sesión (se guarda tras cada serie)', () => {
  it('apuntar una serie pasa al descanso con la hora real a la que acaba, con el descanso del motor', () => {
    const a = empezarEjercicios(nuevo(), mas(60));
    const primero = sesion.ejercicios[0];
    if (primero === undefined) throw new Error('Sin ejercicios');
    const r = apuntarSerie(a, { kg: null, repeticiones: primero.objetivo }, mas(100));
    expect(r.terminado).toBe(false);
    expect(r.avance.fase).toBe('descanso');
    expect(r.avance.hechos[0]?.series).toEqual([{ kg: null, repeticiones: primero.objetivo }]);
    expect(r.avance.finDelDescanso).toBe(mas(100 + primero.descansoS).toISOString());
    // Si iOS cierra la app y se vuelve 30 s después, quedan los segundos que de verdad faltan.
    expect(segundosDeDescanso(r.avance, mas(130))).toBe(primero.descansoS - 30);
    expect(segundosDeDescanso(r.avance, mas(100 + primero.descansoS + 5))).toBe(0);
    expect(esquemaAvanceDeSesion.safeParse(r.avance).success).toBe(true);
  });

  it('recorre todas las series previstas y termina; el cierre es completo', () => {
    const { avance, pasos } = hacerTodo(nuevo());
    expect(pasos).toBe(seriesDeLaSesion(sesion));
    expect(todoHecho(avance)).toBe(true);
    expect(seriesApuntadas(avance)).toBe(seriesDeLaSesion(sesion));
    expect(seriesPendientes(avance)).toBe(0);
    const cierre = cierreDe(avance, mas(4000), 4);
    expect(cierre).toMatchObject({ completa: true, valoracion: 4 });
    expect(esquemaCierreDeSesion.safeParse(cierre).success).toBe(true);
  });

  it('la serie siguiente empieza con lo que de verdad se hizo en la anterior', () => {
    const a = empezarEjercicios(nuevo(), mas(60));
    const r = apuntarSerie(a, { kg: 42.5, repeticiones: 7 }, mas(100));
    expect(valoresDeLaSerie(r.avance, 0)).toEqual({ kg: 42.5, repeticiones: 7 });
  });

  it('el margen se apunta en la última serie del ejercicio recién hecho', () => {
    const a = empezarEjercicios(nuevo(), mas(60));
    const r = apuntarSerie(a, { kg: null, repeticiones: 8 }, mas(100));
    const conMargen = apuntarMargen(r.avance, 0, 1, mas(110));
    expect(conMargen.hechos[0]?.series.at(-1)).toEqual({ kg: null, repeticiones: 8, rir: 1 });
    expect(esquemaAvanceDeSesion.safeParse(conMargen).success).toBe(true);
  });

  it('saltar un ejercicio lo deja fuera, la sesión deja de ser completa y se puede volver a él', () => {
    const a = empezarEjercicios(nuevo(), mas(60));
    const conUna = apuntarSerie(a, { kg: null, repeticiones: 8 }, mas(100)).avance;
    const saltado = saltarEjercicio(acabarDescanso(conUna, mas(200)), mas(210));
    expect(saltado.avance.hechos[0]?.saltado).toBe(true);
    // La serie hecha se conserva, pero el ejercicio ya no cuenta como pendiente.
    expect(saltado.avance.hechos[0]?.series).toHaveLength(1);
    if (sesion.ejercicios.length > 1) expect(saltado.avance.posicion.ejercicio).toBe(1);
    expect(cierreDe(saltado.avance, mas(300)).completa).toBe(false);
    const vuelta = irAEjercicio(saltado.avance, 0, mas(320));
    expect(vuelta.hechos[0]?.saltado).toBeUndefined();
    expect(vuelta.posicion).toEqual({ ejercicio: 0, serie: 1 });
  });

  it('una molestia se guarda con su ejercicio', () => {
    const a = apuntarMolestia(nuevo(), 0, { tipo: 'molestia', zona: 'rodilla' }, mas(30));
    expect(a.hechos[0]?.molestia).toEqual({ tipo: 'molestia', zona: 'rodilla' });
    expect(esquemaAvanceDeSesion.safeParse(a).success).toBe(true);
  });

  it('si el reloj del teléfono retrocede, la hora guardada nunca queda antes del comienzo', () => {
    const a = acabarDescanso(nuevo(), new Date(T0.getTime() - 3_600_000));
    expect(a.actualizada).toBe(a.empezada);
    expect(esquemaAvanceDeSesion.safeParse(a).success).toBe(true);
  });

  it('minutos de la sesión, enteros y nunca negativos', () => {
    expect(minutosEntre(T0.toISOString(), mas(52 * 60 + 59).toISOString())).toBe(52);
    expect(minutosEntre(mas(60).toISOString(), T0.toISOString())).toBe(0);
  });
});

describe('botones − y +', () => {
  it('la carga sube y baja por la rejilla de pesos del motor; por debajo de la más ligera, sin carga', () => {
    const primera = subirCarga('mancuernas', null);
    expect(primera).toBeGreaterThan(0);
    const segunda = subirCarga('mancuernas', primera);
    expect(segunda).toBeGreaterThan(primera);
    expect(bajarCarga('mancuernas', segunda)).toBe(primera);
    expect(bajarCarga('mancuernas', primera)).toBeNull();
    expect(bajarCarga('mancuernas', null)).toBeNull();
  });

  it('repeticiones de una en una entre 0 y el tope; los segundos, con el paso del motor', () => {
    expect(cambiarCantidad('repeticiones', 0, -1)).toBe(0);
    expect(cambiarCantidad('repeticiones', 8, 1)).toBe(9);
    expect(cambiarCantidad('repeticiones', REPETICIONES_MAXIMAS, 1)).toBe(REPETICIONES_MAXIMAS);
    expect(cambiarCantidad('segundos', 30, 1)).toBeGreaterThan(30);
    expect(cambiarCantidad('segundos', 2, -1)).toBe(0);
  });
});

describe('chequeo del día', () => {
  it('se guarda con las tres respuestas, con el sueño marcado como manual, y pasa el esquema', () => {
    const r = { horasDeSueno: 7, energia: 3, sensaciones: 4 };
    expect(chequeoCompleto(r)).toBe(true);
    expect(chequeoCompleto({ horasDeSueno: 7 })).toBe(false);
    const fila = filaDeChequeo(HOY, r, [], T0);
    expect(fila).toMatchObject({ fecha: HOY, horasDeSueno: 7, origenDelSueno: 'manual', energia: 3, sensaciones: 4 });
    expect(esquemaChequeo.safeParse(fila).success).toBe(true);
    expect(respuestasDe(fila)).toEqual(r);
  });

  it('sin respuestas ni molestias no hay nada que guardar; con solo una molestia, sí', () => {
    expect(filaDeChequeo(HOY, {}, [], T0)).toBeNull();
    const conDolor = filaDeChequeo(HOY, {}, [{ tipo: 'dolor', zona: 'hombro' }], T0);
    expect(esquemaChequeo.safeParse(conDolor).success).toBe(true);
    expect(hayDolor(conDolor)).toBe(true);
    expect(hayDolor(null)).toBe(false);
  });

  it('«Ahora no» se guarda como apartado, sin respuestas', () => {
    const fila = chequeoApartado(HOY, T0);
    expect(esquemaChequeo.safeParse(fila).success).toBe(true);
    expect(respuestasDe(fila)).toEqual({});
  });
});

describe('calendario de la semana', () => {
  it('una entrada por sesión (sin descansos), con la duración del motor en minutos enteros, y un .ics válido', () => {
    const r = entrenoDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!r.ok) throw new Error('Sin plan');
    const sesiones = sesionesParaCalendario(r.semana, r.bloque.fechaLunes, '18:30');
    expect(sesiones).toHaveLength(r.semana.sesiones.filter((s) => s.tipo !== 'descanso').length);
    for (const s of sesiones) {
      expect(s.hora).toBe('18:30');
      expect(Number.isInteger(s.duracionMin) && s.duracionMin > 0).toBe(true);
      expect(s.fecha >= r.bloque.fechaLunes).toBe(true);
    }
    const ics = generarIcs(eventosDeLaSemana({ sesiones }), { generadoEl: T0 });
    expect(ics.ok).toBe(true);
    if (ics.ok) expect(ics.texto.match(/BEGIN:VEVENT/g)).toHaveLength(sesiones.length);
  });
});

describe('recarga sola de la app durante la sesión', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sin sesión abierta recarga en el acto; con sesión, espera a que se cierre', () => {
    const recarga = vi.fn();
    expect(haySesionActiva()).toBe(false);
    cuandoNoHayaSesion(recarga);
    expect(recarga).toHaveBeenCalledTimes(1);

    const soltar = marcarSesionActiva();
    expect(haySesionActiva()).toBe(true);
    cuandoNoHayaSesion(recarga);
    cuandoNoHayaSesion(recarga);
    expect(recarga).toHaveBeenCalledTimes(1);
    soltar();
    // Las peticiones repetidas se juntan en una sola recarga.
    expect(recarga).toHaveBeenCalledTimes(2);
    expect(haySesionActiva()).toBe(false);
  });

  it('con dos marcas (p. ej., al pasar de la prueba a la sesión), espera a que se suelten las dos', () => {
    const recarga = vi.fn();
    const a = marcarSesionActiva();
    const b = marcarSesionActiva();
    cuandoNoHayaSesion(recarga);
    a();
    expect(recarga).not.toHaveBeenCalled();
    a();
    expect(recarga).not.toHaveBeenCalled();
    b();
    expect(recarga).toHaveBeenCalled();
  });
});
