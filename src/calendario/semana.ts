/**
 * Convierte lo que toca en la semana (sesiones, comidas y pesajes) en eventos de calendario.
 * Código puro. No importa nada del motor: las pantallas le pasan solo lo que hace falta.
 */
import type { EventoDeCalendario } from './ics';

export interface SesionParaCalendario {
  /** Día, AAAA-MM-DD. */
  fecha: string;
  /** Hora local de comienzo, HH:MM. */
  hora: string;
  duracionMin: number;
  /** «Torso», «Pierna», «Cuerpo completo»… */
  titulo: string;
  /** Nombres de los ejercicios, en orden. Van en las notas del evento. */
  ejercicios?: readonly string[];
}

export interface ComidaParaCalendario {
  fecha: string;
  hora: string;
  /** «Desayuno», «Comida», «Cena»… */
  nombre: string;
  /** Lo que toca comer, en orden. Va en las notas del evento. */
  platos?: readonly string[];
  /** Por defecto, 30 minutos. */
  duracionMin?: number;
}

export interface PesajeParaCalendario {
  fecha: string;
  hora: string;
}

/** Minutos de antelación de cada tipo de aviso. `null`: sin aviso. */
export interface AvisosPrevios {
  entreno?: number | null;
  comida?: number | null;
  pesaje?: number | null;
}

export const AVISOS_POR_DEFECTO = { entreno: 30, comida: 10, pesaje: 0 } as const;

export const DURACION_COMIDA_MIN = 30;
export const DURACION_PESAJE_MIN = 10;

export interface SemanaParaCalendario {
  sesiones: readonly SesionParaCalendario[];
  /** Opcional: sin comidas, el calendario lleva solo los entrenamientos. */
  comidas?: readonly ComidaParaCalendario[];
  pesajes?: readonly PesajeParaCalendario[];
  avisos?: AvisosPrevios;
}

function lista(elementos: readonly string[] | undefined): string | undefined {
  const limpios = (elementos ?? []).map((elemento) => elemento.trim()).filter(Boolean);
  return limpios.length > 0 ? limpios.map((elemento) => `· ${elemento}`).join('\n') : undefined;
}

/**
 * Numera los eventos de un mismo tipo y día por orden de hora: el identificador no depende
 * de la hora, así que cambiar la hora de una sesión y exportar otra vez conserva su UID.
 */
function numerar<T extends { fecha: string; hora: string }>(elementos: readonly T[]): { elemento: T; orden: number }[] {
  const porDia = new Map<string, number>();
  return [...elementos]
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora))
    .map((elemento) => {
      const orden = (porDia.get(elemento.fecha) ?? 0) + 1;
      porDia.set(elemento.fecha, orden);
      return { elemento, orden };
    });
}

/** Eventos de la semana, listos para `generarIcs`. La validación de fechas y horas la hace `generarIcs`. */
export function eventosDeLaSemana(semana: SemanaParaCalendario): EventoDeCalendario[] {
  const avisos = { ...AVISOS_POR_DEFECTO, ...semana.avisos };

  const entrenos = numerar(semana.sesiones).map(
    ({ elemento, orden }): EventoDeCalendario => ({
      id: `entreno-${elemento.fecha}-${orden}`,
      tipo: 'entreno',
      titulo: `Entrenamiento: ${elemento.titulo.trim()}`,
      fecha: elemento.fecha,
      hora: elemento.hora,
      duracionMin: elemento.duracionMin,
      notas: lista(elemento.ejercicios),
      avisoMinAntes: avisos.entreno,
    }),
  );

  const comidas = numerar(semana.comidas ?? []).map(
    ({ elemento, orden }): EventoDeCalendario => ({
      id: `comida-${elemento.fecha}-${orden}`,
      tipo: 'comida',
      titulo: elemento.nombre.trim(),
      fecha: elemento.fecha,
      hora: elemento.hora,
      duracionMin: elemento.duracionMin ?? DURACION_COMIDA_MIN,
      notas: lista(elemento.platos),
      avisoMinAntes: avisos.comida,
    }),
  );

  const pesajes = numerar(semana.pesajes ?? []).map(
    ({ elemento, orden }): EventoDeCalendario => ({
      id: `pesaje-${elemento.fecha}-${orden}`,
      tipo: 'pesaje',
      titulo: 'Pesarte',
      fecha: elemento.fecha,
      hora: elemento.hora,
      duracionMin: DURACION_PESAJE_MIN,
      avisoMinAntes: avisos.pesaje,
    }),
  );

  return [...entrenos, ...comidas, ...pesajes];
}
