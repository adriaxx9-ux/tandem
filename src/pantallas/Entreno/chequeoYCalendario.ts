/**
 * Piezas puras del chequeo del día y de la exportación al calendario (sin React ni base de
 * datos). Las cifras son del usuario (respuestas) o del motor (duración de cada sesión).
 */
import type { SemanaDeEntreno } from '../../motor/entreno';
import type { FilaChequeo, Molestia } from '../../datos/entreno/esquemas';
import type { SesionParaCalendario } from '../../calendario/semana';
import { fechaDelDia } from './entrenoDePerfil';
import { nombreDeModalidad, nombreDeSesion } from './textosDeEntreno';

/* --- Chequeo --- */

export interface RespuestasDelChequeo {
  horasDeSueno?: number;
  energia?: number;
  sensaciones?: number;
}

export function respuestasDe(chequeo: FilaChequeo | null): RespuestasDelChequeo {
  if (chequeo === null || chequeo.apartado === true) return {};
  return {
    ...(chequeo.horasDeSueno !== undefined ? { horasDeSueno: chequeo.horasDeSueno } : {}),
    ...(chequeo.energia !== undefined ? { energia: chequeo.energia } : {}),
    ...(chequeo.sensaciones !== undefined ? { sensaciones: chequeo.sensaciones } : {}),
  };
}

/** Las tres filas respondidas: el chequeo se guarda solo y se pliega (01-identidad-y-flujos.md, 7.5). */
export function chequeoCompleto(r: RespuestasDelChequeo): boolean {
  return r.horasDeSueno !== undefined && r.energia !== undefined && r.sensaciones !== undefined;
}

/** Fila que se guarda. `null` si no hay nada que guardar (ni respuestas ni molestias). */
export function filaDeChequeo(fecha: string, r: RespuestasDelChequeo, molestias: readonly Molestia[], ahora: Date): FilaChequeo | null {
  const respondido = r.horasDeSueno !== undefined || r.energia !== undefined || r.sensaciones !== undefined || molestias.length > 0;
  if (!respondido) return null;
  return {
    fecha,
    ...(r.horasDeSueno !== undefined ? { horasDeSueno: r.horasDeSueno, origenDelSueno: 'manual' as const } : {}),
    ...(r.energia !== undefined ? { energia: r.energia } : {}),
    ...(r.sensaciones !== undefined ? { sensaciones: r.sensaciones } : {}),
    molestias: [...molestias],
    actualizado: ahora.toISOString(),
  };
}

/** «Ahora no»: se recuerda para no insistir en todo el día. */
export function chequeoApartado(fecha: string, ahora: Date): FilaChequeo {
  return { fecha, molestias: [], apartado: true, actualizado: ahora.toISOString() };
}

/** Alguna molestia apuntada hoy es dolor fuerte: se avisa junto a la sesión. */
export function hayDolor(chequeo: FilaChequeo | null): boolean {
  return chequeo?.molestias.some((m) => m.tipo === 'dolor') ?? false;
}

/* --- Calendario --- */

/**
 * Las sesiones de la semana (sin los días de descanso) como las pide `eventosDeLaSemana`. La
 * duración es la que estima el motor, redondeada al minuto de arriba (el calendario pide
 * minutos enteros); en cardio, los minutos de cardio del motor.
 */
export function sesionesParaCalendario(semana: SemanaDeEntreno, fechaLunes: string, hora: string): SesionParaCalendario[] {
  return semana.sesiones
    .filter((s) => s.tipo !== 'descanso')
    .map((s) => {
      const minutos = s.tipo === 'cardio' && s.cardio !== undefined ? s.cardio.minutos : s.minutosEstimados;
      const ejercicios =
        s.tipo === 'cardio' && s.cardio !== undefined
          ? [`${nombreDeModalidad(s.cardio.modalidad)}: ${s.cardio.minutos} min`]
          : s.ejercicios.map((e) => e.nombre);
      return {
        fecha: fechaDelDia(fechaLunes, s.dia),
        hora,
        duracionMin: Math.max(1, Math.ceil(minutos)),
        titulo: nombreDeSesion(s),
        ejercicios,
      };
    });
}
