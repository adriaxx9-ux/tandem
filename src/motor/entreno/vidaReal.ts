/**
 * Vida real: cambiar un ejercicio por un equivalente, sesión reducida (viaje, poco tiempo, sin
 * material, enfermedad) y mover una sesión de día. El plan se adapta en vez de romperse.
 * Detalle en docs/motor-entreno.md, apartado 11.
 */
import { prepararEntreno, type ContextoDeEntreno } from './contexto';
import { sumarDias } from './fechas';
import { avisoDiasSeguidos, candidatosPara, planificar, prescribir } from './generador';
import { HUECOS } from './plantillas';
import { SERIES_MINIMAS_POR_EJERCICIO } from './prescripcion';
import { minutosDeSesion, minutosFijos } from './tiempos';
import {
  DIAS,
  type Dia,
  type EjercicioDelMotor,
  type RegistroDeEjercicio,
  type SemanaDeEntreno,
  type SesionDeEntreno,
  type SinPlan,
} from './tipos';

/** Minutos mínimos de una sesión reducida. */
export const MINUTOS_MINIMOS_REDUCIDA = 10;
/** En viaje, si no se dice otra cosa, la sesión dura como mucho esto. Criterio propio. */
export const MINUTOS_VIAJE = 30;

/**
 * Ejercicios por los que se puede cambiar uno, ya comprobados (material, limitaciones, nivel y
 * riesgo), del más parecido al menos: primero las alternativas de la base, después los de su
 * familia y por último los que encajan en el mismo hueco de la plantilla. Todos comparten al
 * menos un músculo principal con el original.
 */
export function equivalentesDe(ctx: ContextoDeEntreno, ejercicioId: string, hueco?: string): EjercicioDelMotor[] {
  const original = ctx.porId.get(ejercicioId);
  if (original === undefined) return [];
  const comparte = (e: EjercicioDelMotor): boolean => e.musculosPrincipales.some((m) => original.musculosPrincipales.includes(m));
  const valido = (e: EjercicioDelMotor | undefined): e is EjercicioDelMotor =>
    e !== undefined && e.id !== original.id && e.tipo === 'fuerza' && ctx.esPermitido(e) && comparte(e);
  const lista: EjercicioDelMotor[] = [];
  const meter = (e: EjercicioDelMotor | undefined): void => {
    if (valido(e) && !lista.includes(e)) lista.push(e);
  };
  for (const id of original.alternativas) meter(ctx.porId.get(id));
  for (const e of ctx.permitidos) if (e.familia === original.familia) meter(e);
  const h = hueco === undefined ? undefined : HUECOS[hueco];
  if (h !== undefined) for (const e of candidatosPara(ctx, h)) meter(e);
  for (const e of ctx.permitidos) if (e.patron === original.patron && original.patron !== 'aislamiento') meter(e);
  return lista;
}

export interface OpcionesDeCambio {
  semanaDelBloque: number;
  historial?: readonly RegistroDeEjercicio[];
}

/**
 * Cambia el ejercicio `indice` de la sesión por `nuevoId`, que debe estar entre sus
 * equivalentes. Mantiene las series (o las baja si no cabe en los minutos) y calcula la
 * prescripción y la carga del nuevo ejercicio.
 */
export function cambiarEjercicio(
  ctx: ContextoDeEntreno,
  sesion: SesionDeEntreno,
  indice: number,
  nuevoId: string,
  opciones: OpcionesDeCambio,
): { ok: true; sesion: SesionDeEntreno } | SinPlan {
  const actual = sesion.ejercicios[indice];
  if (actual === undefined) return { ok: false, motivo: 'posicion-no-valida' };
  const nuevo = ctx.porId.get(nuevoId);
  if (nuevo === undefined) return { ok: false, motivo: 'ejercicio-desconocido' };
  if (!ctx.esPermitido(nuevo)) return { ok: false, motivo: 'ejercicio-no-permitido' };
  if (!equivalentesDe(ctx, actual.ejercicioId, actual.hueco).includes(nuevo)) return { ok: false, motivo: 'ejercicio-no-equivalente' };
  if (sesion.ejercicios.some((e, i) => i !== indice && e.ejercicioId === nuevoId)) return { ok: false, motivo: 'ejercicio-no-equivalente', detalle: 'ya está en la sesión' };
  const base = prescribir(ctx, nuevo, opciones.semanaDelBloque);
  // La serie de aproximación se conserva solo si el original la tenía y el nuevo la necesita.
  const pres = { ...base, seriesDeAproximacion: Math.min(base.seriesDeAproximacion, actual.seriesDeAproximacion) };
  let series = actual.series;
  for (; series >= 1; series--) {
    const planificado = planificar(ctx, nuevo, actual.hueco, series, pres, opciones.historial ?? [], sesion.fecha);
    const candidata: SesionDeEntreno = { ...sesion, ejercicios: sesion.ejercicios.map((e, i) => (i === indice ? planificado : e)) };
    const minutos = minutosDeSesion(candidata);
    if (minutos <= sesion.minutosDisponibles + 1e-9) return { ok: true, sesion: { ...candidata, minutosEstimados: minutos } };
  }
  return { ok: false, motivo: 'no-cabe' };
}

export type MotivoDeSesionReducida = 'viaje' | 'poco-tiempo' | 'sin-material' | 'enfermedad';

export interface OpcionesDeSesionReducida extends OpcionesDeCambio {
  motivo: MotivoDeSesionReducida;
  /** Minutos disponibles hoy. En viaje, por defecto 30; en los demás, los de la sesión. */
  minutos?: number;
  /** Material disponible hoy, como lo escribiría el usuario. Sin material: ninguno. En viaje, por defecto ninguno. */
  material?: readonly string[];
}

/** Baja series y quita ejercicios hasta que la sesión cabe en sus minutos. Primero deja todo en 2 series; después quita por el final. */
function ajustarAMinutos(sesion: SesionDeEntreno): SesionDeEntreno | undefined {
  let s: SesionDeEntreno = { ...sesion, ejercicios: sesion.ejercicios.map((e) => ({ ...e })) };
  const cabe = (x: SesionDeEntreno): boolean => minutosDeSesion(x) <= x.minutosDisponibles + 1e-9;
  while (!cabe(s)) {
    const ej = s.ejercicios;
    const masSeries = Math.max(0, ...ej.map((e) => e.series));
    if (masSeries > SERIES_MINIMAS_POR_EJERCICIO) {
      // La de más series; a igualdad, la de menos prioridad (la última).
      let k = -1;
      ej.forEach((e, i) => {
        if (e.series === masSeries) k = i;
      });
      ej[k]!.series -= 1;
    } else if (ej.length > 1) {
      s = { ...s, ejercicios: ej.slice(0, -1) };
    } else if (ej.length === 1 && ej[0]!.series > 1) {
      ej[0]!.series -= 1;
    } else {
      return undefined;
    }
  }
  return { ...s, minutosEstimados: minutosDeSesion(s) };
}

/**
 * Sesión alternativa para hoy. Enfermedad: descanso. Viaje, poco tiempo o sin material: la misma
 * sesión con ejercicios equivalentes posibles con el material de hoy, sin más series que las
 * previstas y dentro de los minutos de hoy.
 */
export function sesionAlternativa(
  ctx: ContextoDeEntreno,
  sesion: SesionDeEntreno,
  opciones: OpcionesDeSesionReducida,
): { ok: true; sesion: SesionDeEntreno; sinSustituto: string[] } | SinPlan {
  if (opciones.motivo === 'enfermedad') {
    return {
      ok: true,
      sinSustituto: [],
      sesion: { ...sesion, tipo: 'descanso', ejercicios: [], calentamiento: [], vueltaALaCalma: [], minutosEstimados: 0, minutosDisponibles: 0, variante: '' },
    };
  }
  const minutos =
    opciones.minutos ?? (opciones.motivo === 'viaje' ? Math.min(MINUTOS_VIAJE, sesion.minutosDisponibles) : sesion.minutosDisponibles);
  if (!Number.isInteger(minutos) || minutos < MINUTOS_MINIMOS_REDUCIDA || minutos > sesion.minutosDisponibles) {
    return { ok: false, motivo: 'datos-no-validos', detalle: 'minutos fuera de rango' };
  }

  let hoy = ctx;
  if (opciones.motivo !== 'poco-tiempo') {
    const material = opciones.motivo === 'sin-material' ? [] : (opciones.material ?? []);
    const preparado = prepararEntreno({
      catalogo: { ejercicios: [...ctx.porId.values()] },
      preferencias: { ...ctx.preferencias, lugar: 'casa', material },
      persona: ctx.persona,
      ...(ctx.valoracion !== undefined ? { valoracion: ctx.valoracion } : {}),
    });
    if (!preparado.ok) return preparado;
    hoy = preparado.contexto;
  }

  if (sesion.tipo === 'cardio' || sesion.tipo === 'descanso') {
    const fijos = minutosFijos(minutos);
    const hueco = Math.max(0, minutos - fijos.calentamiento - fijos.calma);
    const cardio = sesion.cardio === undefined ? undefined : { ...sesion.cardio, minutos: Math.min(sesion.cardio.minutos, hueco) };
    const reducida: SesionDeEntreno = { ...sesion, minutosDisponibles: minutos, ...(cardio !== undefined ? { cardio } : {}) };
    return { ok: true, sinSustituto: [], sesion: { ...reducida, minutosEstimados: minutosDeSesion(reducida) } };
  }

  const sinSustituto: string[] = [];
  const usados = new Set<string>();
  const ejercicios = sesion.ejercicios.flatMap((e) => {
    const original = hoy.porId.get(e.ejercicioId);
    let elegido: EjercicioDelMotor | undefined = original !== undefined && hoy.esPermitido(original) ? original : undefined;
    if (elegido === undefined || usados.has(elegido.id)) elegido = equivalentesDe(hoy, e.ejercicioId, e.hueco).find((x) => !usados.has(x.id));
    if (elegido === undefined) {
      sinSustituto.push(e.ejercicioId);
      return [];
    }
    usados.add(elegido.id);
    const base = prescribir(hoy, elegido, opciones.semanaDelBloque);
    const pres = { ...base, seriesDeAproximacion: Math.min(base.seriesDeAproximacion, e.seriesDeAproximacion) };
    return [planificar(hoy, elegido, e.hueco, e.series, pres, opciones.historial ?? [], sesion.fecha)];
  });
  const reducida: SesionDeEntreno = { ...sesion, ejercicios, minutosDisponibles: minutos, minutosEstimados: 0 };
  const ajustada = ajustarAMinutos(reducida);
  if (ajustada === undefined) return { ok: false, motivo: 'no-cabe' };
  return { ok: true, sesion: ajustada, sinSustituto };
}

/**
 * Mueve la sesión de `desde` a `hasta`. Si `hasta` ya tiene sesión, se intercambian. Se avisa
 * (sin impedirlo) si quedan en días seguidos dos sesiones que cargan los mismos grupos.
 */
export function moverSesion(semana: SemanaDeEntreno, desde: Dia, hasta: Dia): { ok: true; semana: SemanaDeEntreno } | SinPlan {
  if (!DIAS.includes(desde) || !DIAS.includes(hasta)) return { ok: false, motivo: 'dia-no-valido' };
  if (!semana.sesiones.some((s) => s.dia === desde)) return { ok: false, motivo: 'dia-no-valido', detalle: 'no hay sesión ese día' };
  const conFecha = (s: SesionDeEntreno, dia: Dia): SesionDeEntreno => {
    const { fecha: _fecha, ...resto } = s;
    void _fecha;
    return semana.fechaLunes === undefined ? { ...resto, dia } : { ...resto, dia, fecha: sumarDias(semana.fechaLunes, DIAS.indexOf(dia)) };
  };
  const sesiones = semana.sesiones
    .map((s) => (s.dia === desde ? conFecha(s, hasta) : s.dia === hasta ? conFecha(s, desde) : s))
    .sort((a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia));
  const avisos = [...semana.avisos.filter((a) => a.tipo !== 'dias-seguidos'), ...avisoDiasSeguidos(sesiones)];
  return { ok: true, semana: { ...semana, sesiones, avisos } };
}
