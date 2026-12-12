/**
 * Datos importados de Salud (Atajos), un día por fila.
 *
 * Importar dos veces lo mismo no duplica nada: cada día es una sola fila y los entrenamientos se
 * reconocen por su hora de comienzo y su tipo. Importar nunca borra: un dato que ya estaba y no
 * viene en la importación nueva se conserva (el atajo pudo no leerlo esa vez); el que viene
 * sustituye al anterior. Toda la importación entra en una transacción: o entera o nada.
 */
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, repetido, type Resultado } from '../comun';
import { esquemaImportacionDeSalud, type EntrenamientoDeSalud, type FilaSaludDia } from './esquemas';

/** Con qué se reconoce un entrenamiento ya importado: hora y tipo; sin hora, tipo y minutos. */
function claveDeEntrenamiento(e: EntrenamientoDeSalud): string {
  return e.hora !== undefined ? `${e.hora}|${e.tipo.toLowerCase()}` : `|${e.tipo.toLowerCase()}|${e.minutos}`;
}

function ordenarEntrenamientos(lista: EntrenamientoDeSalud[]): EntrenamientoDeSalud[] {
  return lista.sort((a, b) => (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99') || a.tipo.localeCompare(b.tipo) || a.minutos - b.minutos);
}

const CAMPOS_SUELTOS = ['suenoHoras', 'pulsoEnReposo', 'caloriasActivas', 'pasos', 'pesoKg'] as const;

/** El día que queda al juntar lo que había con lo que llega. Código puro. */
export function fusionarDiaDeSalud(previo: FilaSaludDia | undefined, nuevo: Omit<FilaSaludDia, 'importado'>, importado: string): FilaSaludDia {
  const fila: FilaSaludDia = { fecha: nuevo.fecha, entrenamientos: [], importado };
  for (const campo of CAMPOS_SUELTOS) {
    const valor = nuevo[campo] ?? previo?.[campo];
    if (valor !== undefined) fila[campo] = valor;
  }
  // La marca de «solo en la cama» acompaña a las horas de sueño: vale la del dato que se queda.
  const delSueno = nuevo.suenoHoras !== undefined ? nuevo : previo;
  if (fila.suenoHoras !== undefined && delSueno?.suenoSoloEnCama === true) fila.suenoSoloEnCama = true;
  const porClave = new Map<string, EntrenamientoDeSalud>();
  for (const e of previo?.entrenamientos ?? []) porClave.set(claveDeEntrenamiento(e), e);
  for (const e of nuevo.entrenamientos) porClave.set(claveDeEntrenamiento(e), e);
  fila.entrenamientos = ordenarEntrenamientos([...porClave.values()]);
  return fila;
}

/** Un entrenamiento como lista de valores, para comparar dos sin depender del orden de sus campos. */
function valoresDe(e: EntrenamientoDeSalud): (string | number | null)[] {
  return [e.hora ?? null, e.tipo, e.minutos, e.kcal ?? null, e.distanciaKm ?? null];
}

/** ¿Tienen los dos días los mismos datos? (La marca de importación no cuenta.) */
function mismoContenido(a: FilaSaludDia, b: FilaSaludDia): boolean {
  if (CAMPOS_SUELTOS.some((campo) => a[campo] !== b[campo])) return false;
  if ((a.suenoSoloEnCama === true) !== (b.suenoSoloEnCama === true)) return false;
  return JSON.stringify(a.entrenamientos.map(valoresDe)) === JSON.stringify(b.entrenamientos.map(valoresDe));
}

export interface ResumenDeImportacion {
  /** Días que no estaban. */
  nuevos: number;
  /** Días que ya estaban y han cambiado. */
  actualizados: number;
  /** Días que ya estaban con esos mismos datos: no se han tocado. */
  sinCambios: number;
}

/**
 * Importa una lista de días. Devuelve `datos-no-validos` (sin guardar nada) si algún día no
 * cumple el esquema o si la lista trae dos veces el mismo día. `ahora` es la hora del reloj.
 */
export async function importarSalud(entrada: unknown, ahora: Date, base: BaseTandem = bd): Promise<Resultado<ResumenDeImportacion>> {
  const validada = esquemaImportacionDeSalud.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const dias = validada.data;
  const diaRepetido = repetido(dias.map((d) => d.fecha));
  if (diaRepetido !== undefined) return fallo('datos-no-validos', `Día repetido en la importación: ${diaRepetido}`);
  const importado = ahora.toISOString();
  return base.transaction('rw', base.saludDias, async () => {
    const resumen: ResumenDeImportacion = { nuevos: 0, actualizados: 0, sinCambios: 0 };
    for (const dia of dias) {
      const previo = await base.saludDias.get(dia.fecha);
      const fila = fusionarDiaDeSalud(previo, dia, importado);
      if (previo !== undefined && mismoContenido(previo, fila)) {
        resumen.sinCambios += 1;
        continue;
      }
      await base.saludDias.put(fila);
      if (previo === undefined) resumen.nuevos += 1;
      else resumen.actualizados += 1;
    }
    return { ok: true as const, valor: resumen };
  });
}

export async function leerSaludDelDia(fecha: string, base: BaseTandem = bd): Promise<FilaSaludDia | null> {
  comprobarFecha(fecha);
  return (await base.saludDias.get(fecha)) ?? null;
}

/** Los días importados entre dos fechas, ambas incluidas, por fecha. */
export async function leerSaludEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaSaludDia[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return base.saludDias.where('fecha').between(desde, hasta, true, true).toArray();
}

/** El último día con algo importado, para decir «Última sincronización: …». */
export async function leerUltimoDiaDeSalud(base: BaseTandem = bd): Promise<FilaSaludDia | null> {
  return (await base.saludDias.orderBy('fecha').last()) ?? null;
}

/** Borra todo lo importado de Salud (por si se quiere empezar de cero). Devuelve cuántos días había. */
export async function borrarSalud(base: BaseTandem = bd): Promise<number> {
  return base.transaction('rw', base.saludDias, async () => {
    const dias = await base.saludDias.count();
    await base.saludDias.clear();
    return dias;
  });
}
