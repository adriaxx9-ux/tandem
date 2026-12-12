/**
 * Chequeo de recuperación del día: sueño, energía, sensaciones y molestias. Uno por día;
 * guardarlo otra vez lo sustituye (corregir es volver a guardar).
 */
import type { EstadoDelDia } from '../../motor/entreno/recuperacion';
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, type Resultado } from '../comun';
import { esquemaChequeo, type FilaChequeo } from './esquemas';

export async function guardarChequeo(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaChequeo>> {
  const validada = esquemaChequeo.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  await base.chequeos.put(validada.data);
  return { ok: true, valor: validada.data };
}

export async function leerChequeo(fecha: string, base: BaseTandem = bd): Promise<FilaChequeo | null> {
  comprobarFecha(fecha);
  return (await base.chequeos.get(fecha)) ?? null;
}

/** Los chequeos entre dos días, ambos incluidos, por fecha. */
export async function leerChequeosEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaChequeo[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return base.chequeos.where('fecha').between(desde, hasta, true, true).toArray();
}

export async function borrarChequeo(fecha: string, base: BaseTandem = bd): Promise<Resultado<FilaChequeo>> {
  comprobarFecha(fecha);
  return base.transaction('rw', base.chequeos, async () => {
    const fila = await base.chequeos.get(fecha);
    if (fila === undefined) return fallo('no-existe');
    await base.chequeos.delete(fecha);
    return { ok: true as const, valor: fila };
  });
}

/**
 * Lo que el motor pide para ajustar la sesión (`ajustarPorRecuperacion`): horas de sueño y
 * energía. Sin chequeo, o con el chequeo apartado, devuelve un estado vacío y el motor deja la
 * sesión como estaba.
 */
export function estadoDelDiaDe(chequeo: Pick<FilaChequeo, 'horasDeSueno' | 'energia'> | null): EstadoDelDia {
  if (chequeo === null) return {};
  return {
    ...(chequeo.horasDeSueno !== undefined ? { horasDeSueno: chequeo.horasDeSueno } : {}),
    ...(chequeo.energia !== undefined ? { energia: chequeo.energia } : {}),
  };
}
