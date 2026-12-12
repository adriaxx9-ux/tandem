/**
 * Sesiones de entrenamiento hechas, con sus series. De aquí sale el historial que pide el motor
 * para sugerir la carga siguiente (`historialDe`) y lo cumplido cada semana (`cumplimientoPorSemana`).
 * Todo lo que entra se valida con `esquemaSesionHecha`. Ninguna función lee el reloj.
 */
import type { RegistroDeEjercicio } from '../../motor/entreno/tipos';
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, type Resultado } from '../comun';
import { semanaDe } from '../registro/fechas';
import { esquemaSesionHecha, type FilaSemanaDeEntreno, type FilaSesionHecha, type SesionHecha } from './esquemas';

function ordenar(filas: FilaSesionHecha[]): FilaSesionHecha[] {
  return filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.empezada.localeCompare(b.empezada) || a.id - b.id);
}

export async function registrarSesion(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaSesionHecha>> {
  const validada = esquemaSesionHecha.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const id = await base.sesionesHechas.add(validada.data);
  return { ok: true, valor: { ...validada.data, id } };
}

/** Sustituye por completo una sesión ya guardada (por ejemplo, para corregir una serie mal apuntada). */
export async function corregirSesion(id: number, entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaSesionHecha>> {
  const validada = esquemaSesionHecha.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  return base.transaction('rw', base.sesionesHechas, async () => {
    if ((await base.sesionesHechas.get(id)) === undefined) return fallo('no-existe');
    const fila: FilaSesionHecha = { ...validada.data, id };
    await base.sesionesHechas.put(fila);
    return { ok: true as const, valor: fila };
  });
}

export async function borrarSesion(id: number, base: BaseTandem = bd): Promise<Resultado<FilaSesionHecha>> {
  return base.transaction('rw', base.sesionesHechas, async () => {
    const fila = await base.sesionesHechas.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.sesionesHechas.delete(id);
    return { ok: true as const, valor: fila };
  });
}

export async function leerSesionesDelDia(fecha: string, base: BaseTandem = bd): Promise<FilaSesionHecha[]> {
  comprobarFecha(fecha);
  return ordenar(await base.sesionesHechas.where('fecha').equals(fecha).toArray());
}

/** Las sesiones hechas entre dos días, ambos incluidos, de la más antigua a la más reciente. */
export async function leerSesionesEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaSesionHecha[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return ordenar(await base.sesionesHechas.where('fecha').between(desde, hasta, true, true).toArray());
}

/** Todas las sesiones hechas (para las marcas y los gráficos de todo el historial). */
export async function leerSesiones(base: BaseTandem = bd): Promise<FilaSesionHecha[]> {
  return ordenar(await base.sesionesHechas.toArray());
}

/**
 * El historial tal como lo pide el motor (`OpcionesDeSemana.historial`, `sugerirCarga`): un
 * registro por ejercicio y sesión, con lo previsto y las series hechas. No entran los ejercicios
 * saltados ni los que no tienen ninguna serie apuntada: no dicen nada de la carga y, si
 * entraran, el motor los leería como un ejercicio que no se pudo completar.
 */
export function historialDe(sesiones: readonly SesionHecha[]): RegistroDeEjercicio[] {
  const historial: RegistroDeEjercicio[] = [];
  for (const sesion of [...sesiones].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.empezada.localeCompare(b.empezada))) {
    for (const e of sesion.ejercicios) {
      if (e.saltado === true || e.series.length === 0) continue;
      historial.push({
        fecha: sesion.fecha,
        ejercicioId: e.ejercicioId,
        seriesPrevistas: e.seriesPrevistas,
        minimo: e.minimo,
        maximo: e.maximo,
        rirObjetivo: e.rirObjetivo,
        descarga: sesion.descarga,
        series: e.series.map((s) => ({ kg: s.kg, repeticiones: s.repeticiones, ...(s.rir !== undefined ? { rir: s.rir } : {}) })),
      });
    }
  }
  return historial;
}

/** Lo cumplido en una semana guardada del plan. */
export interface CumplimientoDeSemana {
  fechaLunes: string;
  /** Sesiones que tenía la semana (los días de descanso no cuentan). */
  previstas: number;
  /** Sesiones hechas entre ese lunes y su domingo. */
  hechas: number;
}

/**
 * Sesiones previstas y hechas de cada semana guardada, de la más antigua a la más reciente: es
 * lo que pide el motor (`semanaDelBloqueSegunLoHecho`) para saber qué semana del bloque toca.
 */
export function cumplimientoPorSemana(
  semanas: readonly Pick<FilaSemanaDeEntreno, 'fechaLunes' | 'semana'>[],
  sesiones: readonly Pick<SesionHecha, 'fecha'>[],
): CumplimientoDeSemana[] {
  return [...semanas]
    .sort((a, b) => a.fechaLunes.localeCompare(b.fechaLunes))
    .map((s) => {
      const { desde, hasta } = semanaDe(s.fechaLunes);
      return {
        fechaLunes: s.fechaLunes,
        previstas: s.semana.sesiones.filter((x) => x.tipo !== 'descanso').length,
        hechas: sesiones.filter((x) => x.fecha >= desde && x.fecha <= hasta).length,
      };
    });
}
