/**
 * Lo que la pestaña de Entreno lee y guarda en el dispositivo (src/datos/entreno). Aquí solo se
 * decide qué se lee y cuándo se rehace la semana; las cifras las pone el motor (a través de
 * entrenoDePerfil.ts) y la forma de guardarlas, la capa de datos. Cada función admite otra base
 * para las pruebas.
 *
 * El plan de la semana se genera una vez y se guarda: no cambia al recargar. Se rehace solo si
 * cambia lo que lo decide (perfil de entrenamiento, nivel, modo prudente o prueba de nivel). La
 * semana siguiente sale de lo registrado (`historialDe`) y de lo cumplido en cada semana pasada,
 * incluidas las semanas en que no se abrió la app (RE16 del revisor).
 */
import { bd, guardarAjuste, leerAjuste, type BaseTandem } from '../../datos/bd';
import type { CatalogoDeEntreno, SesionDeEntreno } from '../../motor/entreno';
import type { Perfil } from '../../datos/perfil';
import { guardarChequeo, leerChequeo } from '../../datos/entreno/chequeo';
import type { AvanceDeSesion, CierreDeSesion, FilaChequeo, FilaPruebaDeNivel, FilaSesionHecha, PruebaDeNivel } from '../../datos/entreno/esquemas';
import { guardarSemanaDeEntreno, leerSemanasDeEntrenoEntre } from '../../datos/entreno/plan';
import { guardarPruebaDeNivel, leerUltimaPruebaDeNivel } from '../../datos/entreno/prueba';
import {
  avanceInicial,
  descartarSesionEnCurso,
  empezarSesion,
  guardarAvanceDeSesion,
  leerSesionEnCurso,
  sesionHechaDe,
  terminarSesion,
  type SesionEnCursoLeida,
} from '../../datos/entreno/sesionEnCurso';
import { cumplimientoPorSemana, historialDe, leerSesiones, registrarSesion } from '../../datos/entreno/sesiones';
import type { Resultado } from '../../datos/comun';
import { DIAS_POR_SEMANA, bloqueDeHoy, contextoDePerfil, diaDeHoyDe, entrenoDePerfil, huellaDelPlan, lunesDe, semanasHechasHasta, type EntrenoDePerfil } from './entrenoDePerfil';
import { sumarDias } from '../../motor/entreno/fechas';

/**
 * Versión del generador con que se guarda cada semana. El motor aún no la exporta (lo pide
 * docs/datos.md): se sube a mano cuando el motor cambie de forma que una semana guardada ya no
 * sea la que daría.
 */
export const GENERADOR_DE_ENTRENO = 1;

/** Ajustes propios de esta pestaña (tabla `ajustes`). */
export const CLAVE_HUELLA_DEL_PLAN = 'entreno.huellaDelPlan';
export const CLAVE_HORA_DEL_CALENDARIO = 'entreno.horaDelCalendario';
/** Borrador de la prueba de nivel: se puede hacer en dos días (01-identidad-y-flujos.md, 7.2). */
export const ID_BORRADOR_DE_PRUEBA = 'prueba-de-nivel';

/** Primer lunes desde el que se leen semanas guardadas: cualquier fecha anterior a la app. */
const PRIMER_LUNES = '2000-01-03';

export type EntrenoConPlan = Extract<EntrenoDePerfil, { ok: true }>;

export interface PlanCargado {
  entreno: EntrenoDePerfil;
  prueba: FilaPruebaDeNivel | null;
  chequeo: FilaChequeo | null;
  enCurso: SesionEnCursoLeida;
  /** Sesiones registradas en esta semana (de lunes a domingo). */
  hechasEstaSemana: FilaSesionHecha[];
  /** La semana se generó pero no se pudo guardar: se enseña igual y se avisa. */
  sinGuardar: boolean;
}

function filaDeSemana(entreno: EntrenoConPlan, pruebaId: number | undefined) {
  return {
    fechaLunes: entreno.bloque.fechaLunes,
    inicio: entreno.bloque.inicio,
    semilla: entreno.semana.semilla,
    bloques: entreno.bloque.bloques,
    semanaDelBloque: entreno.semana.semanaDelBloque,
    generador: GENERADOR_DE_ENTRENO,
    ...(pruebaId !== undefined ? { pruebaId } : {}),
    semana: entreno.semana,
  };
}

/** Lee todo lo de la pestaña y da el plan de esta semana: el guardado o, si no lo hay o ya no vale, uno nuevo que se guarda. */
export async function cargarPlan(perfil: Perfil, hoy: string, catalogo: CatalogoDeEntreno, ahora: Date, base: BaseTandem = bd): Promise<PlanCargado> {
  const fechaLunes = lunesDe(hoy);
  const domingo = sumarDias(fechaLunes, DIAS_POR_SEMANA - 1);
  const [prueba, enCurso, chequeo, sesiones, semanas, huellaGuardada] = await Promise.all([
    leerUltimaPruebaDeNivel(base),
    leerSesionEnCurso(base),
    leerChequeo(hoy, base),
    leerSesiones(base),
    leerSemanasDeEntrenoEntre(PRIMER_LUNES, fechaLunes, base),
    leerAjuste(CLAVE_HUELLA_DEL_PLAN, base),
  ]);
  const hechasEstaSemana = sesiones.filter((s) => s.fecha >= fechaLunes && s.fecha <= domingo);
  const comun = { prueba, chequeo, enCurso, hechasEstaSemana };

  const valoracion = prueba?.valoracion;
  const preparado = contextoDePerfil(perfil, hoy, catalogo, valoracion);
  // Sin plan siempre gana a una semana guardada (p. ej., una limitación grave añadida después).
  if (!preparado.ok) return { ...comun, entreno: preparado, sinGuardar: false };

  const huella = `${fechaLunes}|${huellaDelPlan(perfil, preparado.contexto, prueba?.id)}`;
  const guardada = semanas.find((s) => s.fechaLunes === fechaLunes);
  const historial = historialDe(sesiones);

  if (guardada !== undefined && (huellaGuardada === undefined || huellaGuardada === huella)) {
    if (huellaGuardada === undefined) await guardarAjuste(CLAVE_HUELLA_DEL_PLAN, huella, base).catch(() => undefined);
    const bloque = { inicio: guardada.inicio, bloques: guardada.bloques, semanaDelBloque: guardada.semanaDelBloque, fechaLunes, diaDeHoy: diaDeHoyDe(hoy) };
    return { ...comun, entreno: { ok: true, contexto: preparado.contexto, semana: guardada.semana, bloque }, sinGuardar: false };
  }

  let entreno: EntrenoDePerfil;
  if (guardada !== undefined) {
    // Ha cambiado lo que decide el plan: se rehace la misma semana del bloque. Con la misma prueba
    // se conservan los ejercicios; con una prueba nueva, el motor elige de nuevo (prefiere los probados).
    const mismaPrueba = guardada.pruebaId === prueba?.id;
    entreno = entrenoDePerfil(perfil, hoy, catalogo, {
      ...(valoracion !== undefined ? { valoracion } : {}),
      historial,
      fija: { inicio: guardada.inicio, bloques: guardada.bloques, semanaDelBloque: guardada.semanaDelBloque, semilla: guardada.semilla },
      ...(mismaPrueba ? { anterior: guardada.semana } : {}),
    });
  } else {
    const pasadas = semanas.filter((s) => s.fechaLunes < fechaLunes);
    const semanasHechas = semanasHechasHasta(
      cumplimientoPorSemana(pasadas, sesiones),
      sesiones.map((s) => s.fecha),
      fechaLunes,
      perfil.entreno.dias.length,
    );
    const { bloques } = bloqueDeHoy(perfil, hoy, semanasHechas);
    const ultima = pasadas.at(-1);
    // En un bloque nuevo, otros ejercicios: no se pasa la semana anterior.
    const anterior = ultima !== undefined && ultima.bloques === bloques ? ultima.semana : undefined;
    entreno = entrenoDePerfil(perfil, hoy, catalogo, {
      ...(valoracion !== undefined ? { valoracion } : {}),
      historial,
      semanasHechas,
      ...(anterior !== undefined ? { anterior } : {}),
    });
  }
  if (!entreno.ok) return { ...comun, entreno, sinGuardar: false };

  const r = await guardarSemanaDeEntreno(filaDeSemana(entreno, prueba?.id), ahora, base).catch(() => null);
  if (r?.ok === true) await guardarAjuste(CLAVE_HUELLA_DEL_PLAN, huella, base).catch(() => undefined);
  return { ...comun, entreno, sinGuardar: r?.ok !== true };
}

/** Vuelve a guardar la semana tras un cambio de la vida real (otro ejercicio, otro día). */
export async function guardarSemanaCambiada(entreno: EntrenoConPlan, pruebaId: number | undefined, ahora: Date, base: BaseTandem = bd): Promise<boolean> {
  const r = await guardarSemanaDeEntreno(filaDeSemana(entreno, pruebaId), ahora, base).catch(() => null);
  return r?.ok === true;
}

/* --- Chequeo --- */

export async function guardarChequeoDelDia(chequeo: FilaChequeo, base: BaseTandem = bd): Promise<boolean> {
  const r = await guardarChequeo(chequeo, base).catch(() => null);
  return r?.ok === true;
}

/* --- Sesión en curso --- */

/** Empieza una sesión y la deja guardada. `ya-existe` si hay otra a medias. */
export async function empezarLaSesion(
  sesion: SesionDeEntreno,
  fecha: string,
  ahora: Date,
  semaforo: AvanceDeSesion['semaforo'],
  base: BaseTandem = bd,
): Promise<Resultado<AvanceDeSesion>> {
  const avance = avanceInicial(sesion, fecha, ahora, semaforo);
  const r = await empezarSesion(avance, base);
  if (!r.ok) return r;
  const { id: _id, ...guardado } = r.valor;
  return { ok: true, valor: guardado };
}

export async function guardarAvance(avance: AvanceDeSesion, base: BaseTandem = bd): Promise<boolean> {
  const r = await guardarAvanceDeSesion(avance, base).catch(() => null);
  return r?.ok === true;
}

export async function terminarLaSesion(cierre: CierreDeSesion, base: BaseTandem = bd): Promise<boolean> {
  const r = await terminarSesion(cierre, base).catch(() => null);
  return r?.ok === true;
}

export async function descartarLaSesion(base: BaseTandem = bd): Promise<boolean> {
  return descartarSesionEnCurso(base)
    .then(() => true)
    .catch(() => false);
}

/** Apunta como hecha una sesión de cardio, con los minutos hechos de verdad. */
export async function registrarCardio(sesion: SesionDeEntreno, fecha: string, ahora: Date, minutos: number, base: BaseTandem = bd): Promise<boolean> {
  const avance = avanceInicial(sesion, fecha, ahora);
  const hecha = sesionHechaDe(avance, { terminada: ahora.toISOString(), completa: true, minutosDeCardio: minutos, molestias: [] });
  const r = await registrarSesion(hecha, base).catch(() => null);
  return r?.ok === true;
}

/* --- Prueba de nivel --- */

export async function guardarLaPrueba(prueba: PruebaDeNivel, base: BaseTandem = bd): Promise<boolean> {
  const r = await guardarPruebaDeNivel(prueba, base).catch(() => null);
  if (r?.ok !== true) return false;
  await base.borradores.delete(ID_BORRADOR_DE_PRUEBA).catch(() => undefined);
  return true;
}

export async function leerBorradorDePrueba(base: BaseTandem = bd): Promise<Record<string, unknown> | null> {
  const fila = await base.borradores.get(ID_BORRADOR_DE_PRUEBA).catch(() => undefined);
  return fila?.datos ?? null;
}

export async function guardarBorradorDePrueba(datos: Record<string, unknown>, ahora: Date, base: BaseTandem = bd): Promise<void> {
  await base.borradores.put({ id: ID_BORRADOR_DE_PRUEBA, datos, actualizado: ahora.toISOString() }).catch(() => undefined);
}

export async function borrarBorradorDePrueba(base: BaseTandem = bd): Promise<void> {
  await base.borradores.delete(ID_BORRADOR_DE_PRUEBA).catch(() => undefined);
}

/* --- Calendario --- */

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Hora con que se propone el calendario la primera vez. Se cambia en la hoja y se recuerda. */
export const HORA_DEL_CALENDARIO_POR_DEFECTO = '18:00';

export async function leerHoraDelCalendario(base: BaseTandem = bd): Promise<string> {
  const valor = await leerAjuste(CLAVE_HORA_DEL_CALENDARIO, base).catch(() => undefined);
  return typeof valor === 'string' && HORA.test(valor) ? valor : HORA_DEL_CALENDARIO_POR_DEFECTO;
}

export async function guardarHoraDelCalendario(hora: string, base: BaseTandem = bd): Promise<void> {
  if (!HORA.test(hora)) return;
  await guardarAjuste(CLAVE_HORA_DEL_CALENDARIO, hora, base).catch(() => undefined);
}

export function esHoraValida(hora: string): boolean {
  return HORA.test(hora);
}
