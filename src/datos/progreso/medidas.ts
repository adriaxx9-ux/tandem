/**
 * Medidas corporales (contornos en centímetros): un juego por día. Guardarlo otra vez sustituye
 * el de ese día, así que la pantalla manda siempre el juego completo.
 */
import type { Medida, RegistroDeMedidas } from '../../motor/progreso/medidas';
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, type Resultado } from '../comun';
import { esquemaMedidas, type FilaMedidas, type ZonaDeMedida } from './esquemas';

export async function guardarMedidas(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaMedidas>> {
  const validada = esquemaMedidas.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  await base.medidas.put(validada.data);
  return { ok: true, valor: validada.data };
}

export async function leerMedidasDelDia(fecha: string, base: BaseTandem = bd): Promise<FilaMedidas | null> {
  comprobarFecha(fecha);
  return (await base.medidas.get(fecha)) ?? null;
}

/** Las medidas entre dos días, ambos incluidos, por fecha. */
export async function leerMedidasEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaMedidas[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return base.medidas.where('fecha').between(desde, hasta, true, true).toArray();
}

/** Todas las medidas, de la más antigua a la más reciente. */
export async function leerMedidas(base: BaseTandem = bd): Promise<FilaMedidas[]> {
  return base.medidas.orderBy('fecha').toArray();
}

export async function borrarMedidas(fecha: string, base: BaseTandem = bd): Promise<Resultado<FilaMedidas>> {
  comprobarFecha(fecha);
  return base.transaction('rw', base.medidas, async () => {
    const fila = await base.medidas.get(fecha);
    if (fila === undefined) return fallo('no-existe');
    await base.medidas.delete(fecha);
    return { ok: true as const, valor: fila };
  });
}

/** Si el motor de progreso pide una medida que aquí no se guarda, esto deja de ser `true` y no compila. */
export const MEDIDAS_DEL_MOTOR_CUBIERTAS: [Medida] extends [ZonaDeMedida] ? true : false = true;

/**
 * Las medidas en la forma que pide el motor de progreso (`validarMedidas`, `cambioDeMedidas`):
 * un registro por día con las zonas sueltas. Las zonas que el motor no conoce van también, y
 * las ignora. Los límites de cada zona los pone el motor: la pantalla debe pasar lo que se va a
 * guardar por `validarMedidas` antes; aquí solo se frena un dato imposible.
 */
export function medidasParaElMotor(filas: readonly FilaMedidas[]): RegistroDeMedidas[] {
  return filas.map((f) => ({ fecha: f.fecha, ...f.cm }));
}

/** La serie de una zona (para su minigráfico): los días en que se midió, con sus centímetros. */
export function serieDeMedida(filas: readonly FilaMedidas[], zona: ZonaDeMedida): { fecha: string; cm: number }[] {
  const serie: { fecha: string; cm: number }[] = [];
  for (const f of filas) {
    const cm = f.cm[zona];
    if (cm !== undefined) serie.push({ fecha: f.fecha, cm });
  }
  return serie.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
