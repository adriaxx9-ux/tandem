/**
 * Sesión en curso: el sitio donde el modo sesión guarda su avance tras cada serie, para poder
 * seguir si la app se cierra a mitad («Tienes una sesión a medias»).
 *
 * Hoy el modo sesión (src/pantallas/Entreno/ModoSesion.tsx y sesionEnCurso.ts) no guarda nada:
 * lleva el avance en memoria. Esta tabla tiene una sola fila; `posicion` tiene la misma forma
 * que la `Posicion` de esa pantalla. Al terminar, `terminarSesion` la convierte en una sesión
 * hecha y la borra en la misma transacción: o pasan las dos cosas o ninguna.
 */
import { bd, type BaseTandem } from '../bd';
import { detalleDe, fallo, type Resultado } from '../comun';
import {
  esquemaAvanceDeSesion,
  esquemaCierreDeSesion,
  esquemaSesionHecha,
  ID_DE_SESION_EN_CURSO,
  type AvanceDeSesion,
  type CierreDeSesion,
  type FilaSesionEnCurso,
  type FilaSesionHecha,
  type SesionHecha,
} from './esquemas';
import type { SesionDeEntreno } from '../../motor/entreno/tipos';

/** El avance con el que arranca una sesión: nada hecho, en la primera serie (o en el calentamiento, si lo hay). */
export function avanceInicial(sesion: SesionDeEntreno, fecha: string, ahora: Date, semaforo?: AvanceDeSesion['semaforo']): AvanceDeSesion {
  const instante = ahora.toISOString();
  return {
    fecha,
    empezada: instante,
    actualizada: instante,
    sesion,
    ...(semaforo !== undefined ? { semaforo } : {}),
    posicion: { ejercicio: 0, serie: 0 },
    fase: sesion.calentamiento.length > 0 ? 'calentamiento' : 'serie',
    hechos: sesion.ejercicios.map(() => ({ series: [] })),
  };
}

/** Empieza una sesión. Si ya hay una a medias devuelve `ya-existe`: antes hay que seguirla, terminarla o descartarla. */
export async function empezarSesion(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaSesionEnCurso>> {
  const validada = esquemaAvanceDeSesion.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  return base.transaction('rw', base.sesionEnCurso, async () => {
    if ((await base.sesionEnCurso.get(ID_DE_SESION_EN_CURSO)) !== undefined) return fallo('ya-existe');
    const fila: FilaSesionEnCurso = { ...validada.data, id: ID_DE_SESION_EN_CURSO };
    await base.sesionEnCurso.put(fila);
    return { ok: true as const, valor: fila };
  });
}

/** Guarda el avance de la sesión en curso (tras cada serie). `no-existe` si no hay ninguna empezada. */
export async function guardarAvanceDeSesion(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaSesionEnCurso>> {
  const validada = esquemaAvanceDeSesion.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  return base.transaction('rw', base.sesionEnCurso, async () => {
    if ((await base.sesionEnCurso.get(ID_DE_SESION_EN_CURSO)) === undefined) return fallo('no-existe');
    const fila: FilaSesionEnCurso = { ...validada.data, id: ID_DE_SESION_EN_CURSO };
    await base.sesionEnCurso.put(fila);
    return { ok: true as const, valor: fila };
  });
}

export type SesionEnCursoLeida =
  | { estado: 'ninguna' }
  | { estado: 'ok'; sesion: FilaSesionEnCurso }
  /** Hay algo guardado que esta versión no entiende. No se borra: la pantalla ofrece descartarlo. */
  | { estado: 'no-valida' };

/** La sesión a medias, comprobada antes de entregarla a la pantalla. */
export async function leerSesionEnCurso(base: BaseTandem = bd): Promise<SesionEnCursoLeida> {
  const fila = await base.sesionEnCurso.get(ID_DE_SESION_EN_CURSO);
  if (fila === undefined) return { estado: 'ninguna' };
  const { id: _id, ...avance } = fila;
  const comprobada = esquemaAvanceDeSesion.safeParse(avance);
  return comprobada.success ? { estado: 'ok', sesion: { ...comprobada.data, id: ID_DE_SESION_EN_CURSO } } : { estado: 'no-valida' };
}

/** Borra la sesión a medias sin guardarla como hecha. Devuelve si había alguna. */
export async function descartarSesionEnCurso(base: BaseTandem = bd): Promise<boolean> {
  return base.transaction('rw', base.sesionEnCurso, async () => {
    const habia = (await base.sesionEnCurso.count()) > 0;
    await base.sesionEnCurso.clear();
    return habia;
  });
}

/** La sesión hecha que sale de una sesión en curso y de lo que se responde al terminar. Código puro. */
export function sesionHechaDe(enCurso: AvanceDeSesion, cierre: CierreDeSesion): SesionHecha {
  const { sesion } = enCurso;
  return {
    fecha: enCurso.fecha,
    dia: sesion.dia,
    tipo: sesion.tipo,
    variante: sesion.variante,
    descarga: sesion.descarga,
    empezada: enCurso.empezada,
    terminada: cierre.terminada,
    completa: cierre.completa,
    ejercicios: sesion.ejercicios.map((e, i) => ({
      ...(enCurso.hechos[i] ?? { series: [] }),
      ejercicioId: e.ejercicioId,
      nombre: e.nombre,
      medida: e.medida,
      seriesPrevistas: e.series,
      minimo: e.minimo,
      maximo: e.maximo,
      objetivo: e.objetivo,
      rirObjetivo: e.rir,
      cargaPrevista: e.carga,
    })),
    ...(sesion.cardio !== undefined && cierre.minutosDeCardio !== undefined
      ? {
          cardio: {
            modalidad: sesion.cardio.modalidad,
            ...(sesion.cardio.ejercicioId !== undefined ? { ejercicioId: sesion.cardio.ejercicioId } : {}),
            minutos: cierre.minutosDeCardio,
          },
        }
      : {}),
    ...(enCurso.semaforo !== undefined ? { semaforo: enCurso.semaforo } : {}),
    ...(cierre.valoracion !== undefined ? { valoracion: cierre.valoracion } : {}),
    ...(cierre.nota !== undefined ? { nota: cierre.nota } : {}),
    molestias: cierre.molestias ?? [],
  };
}

/**
 * Termina la sesión en curso: la guarda como sesión hecha y la quita de «en curso», en una sola
 * transacción. `no-existe` si no hay ninguna; `datos-no-validos` si el cierre o lo guardado no valen
 * (y entonces no se toca nada).
 */
export async function terminarSesion(cierre: unknown, base: BaseTandem = bd): Promise<Resultado<FilaSesionHecha>> {
  const cierreValido = esquemaCierreDeSesion.safeParse(cierre);
  if (!cierreValido.success) return fallo('datos-no-validos', detalleDe(cierreValido.error));
  return base.transaction('rw', [base.sesionEnCurso, base.sesionesHechas], async () => {
    const fila = await base.sesionEnCurso.get(ID_DE_SESION_EN_CURSO);
    if (fila === undefined) return fallo('no-existe');
    const { id: _id, ...avance } = fila;
    const enCurso = esquemaAvanceDeSesion.safeParse(avance);
    if (!enCurso.success) return fallo('datos-no-validos', detalleDe(enCurso.error));
    const hecha = esquemaSesionHecha.safeParse(sesionHechaDe(enCurso.data, cierreValido.data));
    if (!hecha.success) return fallo('datos-no-validos', detalleDe(hecha.error));
    const id = await base.sesionesHechas.add(hecha.data);
    await base.sesionEnCurso.delete(ID_DE_SESION_EN_CURSO);
    return { ok: true as const, valor: { ...hecha.data, id } };
  });
}
