/**
 * Plan de entrenamiento guardado: una fila por semana (clave: su lunes).
 *
 * Se guarda la semana entera tal como la dio el motor, y se vuelve a guardar cuando un cambio de
 * la vida real la toca (otro ejercicio, otro día). Motivos: lo ya visto no cambia con una
 * actualización de la app, y el motor pide la semana anterior (`anterior`) para conservar los
 * ejercicios de una semana a otra. Con `inicio`, `semilla`, `bloques`, `semanaDelBloque` y la
 * versión del generador se sabe con qué se generó.
 */
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, type Resultado } from '../comun';
import { esquemaSemanaDeEntrenoAGuardar, type FilaSemanaDeEntreno } from './esquemas';

/**
 * Guarda la semana (la crea o sustituye la que hubiera para ese lunes). `ahora` es la hora del
 * reloj, que pone quien llama; la fecha de creación de una semana ya guardada se conserva.
 */
export async function guardarSemanaDeEntreno(entrada: unknown, ahora: Date, base: BaseTandem = bd): Promise<Resultado<FilaSemanaDeEntreno>> {
  const validada = esquemaSemanaDeEntrenoAGuardar.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const datos = validada.data;
  const instante = ahora.toISOString();
  return base.transaction('rw', base.semanasDeEntreno, async () => {
    const previa = await base.semanasDeEntreno.get(datos.fechaLunes);
    const fila: FilaSemanaDeEntreno = { ...datos, creada: previa?.creada ?? instante, actualizada: instante };
    await base.semanasDeEntreno.put(fila);
    return { ok: true as const, valor: fila };
  });
}

/** La semana guardada para ese lunes, o `null`. */
export async function leerSemanaDeEntreno(fechaLunes: string, base: BaseTandem = bd): Promise<FilaSemanaDeEntreno | null> {
  comprobarFecha(fechaLunes);
  return (await base.semanasDeEntreno.get(fechaLunes)) ?? null;
}

/** La última semana guardada anterior a ese lunes: es la `anterior` que pide el motor al generar la siguiente. */
export async function leerSemanaAnterior(fechaLunes: string, base: BaseTandem = bd): Promise<FilaSemanaDeEntreno | null> {
  comprobarFecha(fechaLunes);
  return (await base.semanasDeEntreno.where('fechaLunes').below(fechaLunes).last()) ?? null;
}

/** Las semanas guardadas cuyo lunes cae entre dos días (incluidos), de la más antigua a la más reciente. */
export async function leerSemanasDeEntrenoEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaSemanaDeEntreno[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return base.semanasDeEntreno.where('fechaLunes').between(desde, hasta, true, true).toArray();
}

export async function borrarSemanaDeEntreno(fechaLunes: string, base: BaseTandem = bd): Promise<Resultado<FilaSemanaDeEntreno>> {
  comprobarFecha(fechaLunes);
  return base.transaction('rw', base.semanasDeEntreno, async () => {
    const fila = await base.semanasDeEntreno.get(fechaLunes);
    if (fila === undefined) return fallo('no-existe');
    await base.semanasDeEntreno.delete(fechaLunes);
    return { ok: true as const, valor: fila };
  });
}
