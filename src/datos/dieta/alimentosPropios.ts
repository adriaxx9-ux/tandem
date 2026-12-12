/**
 * Alimentos propios: los que no están en la base incluida y el usuario guarda en su dispositivo.
 * Llegan del escáner (Open Food Facts), de la foto del plato o escritos a mano desde la etiqueta.
 * Cada uno lleva su origen y la marca de «aproximado». Todo lo que entra se valida con
 * `esquemaAlimentoPropio`; quien trae los datos de fuera (el escáner) valida antes su respuesta.
 */
import { bd, type BaseTandem } from '../bd';
import { detalleDe, fallo, type Resultado } from '../comun';
import { LARGO_MAXIMO_DEL_NOMBRE, PREFIJO_DE_ALIMENTO_PROPIO, type AlimentoComido } from '../registro/esquemas';
import { esquemaAlimentoPropio, esquemaCodigoDeBarras, type FilaAlimentoPropio } from './esquemas';

/** Cómo se identifica un alimento propio dentro de una comida registrada. */
export function idDeAlimentoPropio(id: number): string {
  return `${PREFIJO_DE_ALIMENTO_PROPIO}${id}`;
}

/** El nombre con la marca entre paréntesis; si juntos no caben en una comida registrada, solo el nombre. */
function nombreConMarca(nombre: string, marca: string | undefined): string {
  if (marca === undefined) return nombre;
  const completo = `${nombre} (${marca})`;
  return completo.length <= LARGO_MAXIMO_DEL_NOMBRE ? completo : nombre;
}

/** Lo que se guarda en una comida registrada al comer un alimento propio: sus cifras, copiadas. */
export function alimentoPropioComido(alimento: FilaAlimentoPropio, gramos: number): AlimentoComido {
  return {
    origen: alimento.origen,
    alimentoId: idDeAlimentoPropio(alimento.id),
    nombre: nombreConMarca(alimento.nombre, alimento.marca),
    gramos,
    por100g: { ...alimento.por100g },
    ...(alimento.aproximado ? { aproximado: true as const } : {}),
  };
}

export interface AlimentoPropioGuardado {
  fila: FilaAlimentoPropio;
  /** Ya había un alimento con ese código de barras: se han actualizado sus datos, sin duplicarlo. */
  actualizado: boolean;
}

/**
 * Guarda un alimento propio. Si trae un código de barras que ya está guardado, actualiza ese
 * alimento (mismo identificador) en vez de crear otro: escanear dos veces no duplica.
 */
export async function guardarAlimentoPropio(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<AlimentoPropioGuardado>> {
  const validada = esquemaAlimentoPropio.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const datos = validada.data;
  return base.transaction('rw', base.alimentosPropios, async () => {
    const previo = datos.codigoDeBarras === undefined ? undefined : await base.alimentosPropios.where('codigoDeBarras').equals(datos.codigoDeBarras).first();
    if (previo !== undefined) {
      const fila: FilaAlimentoPropio = { ...datos, id: previo.id };
      await base.alimentosPropios.put(fila);
      return { ok: true as const, valor: { fila, actualizado: true } };
    }
    const id = await base.alimentosPropios.add(datos);
    return { ok: true as const, valor: { fila: { ...datos, id }, actualizado: false } };
  });
}

/** Sustituye por completo un alimento propio. `ya-existe` si el código de barras nuevo es de otro alimento. */
export async function corregirAlimentoPropio(id: number, entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaAlimentoPropio>> {
  const validada = esquemaAlimentoPropio.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const datos = validada.data;
  return base.transaction('rw', base.alimentosPropios, async () => {
    if ((await base.alimentosPropios.get(id)) === undefined) return fallo('no-existe');
    if (datos.codigoDeBarras !== undefined) {
      const otro = await base.alimentosPropios.where('codigoDeBarras').equals(datos.codigoDeBarras).first();
      if (otro !== undefined && otro.id !== id) return fallo('ya-existe');
    }
    const fila: FilaAlimentoPropio = { ...datos, id };
    await base.alimentosPropios.put(fila);
    return { ok: true as const, valor: fila };
  });
}

/** Borra un alimento propio. Las comidas ya registradas con él no cambian: guardan sus propias cifras. */
export async function borrarAlimentoPropio(id: number, base: BaseTandem = bd): Promise<Resultado<FilaAlimentoPropio>> {
  return base.transaction('rw', base.alimentosPropios, async () => {
    const fila = await base.alimentosPropios.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.alimentosPropios.delete(id);
    return { ok: true as const, valor: fila };
  });
}

/** Todos los alimentos propios, por nombre. */
export async function leerAlimentosPropios(base: BaseTandem = bd): Promise<FilaAlimentoPropio[]> {
  return (await base.alimentosPropios.toArray()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.id - b.id);
}

export async function leerAlimentoPropio(id: number, base: BaseTandem = bd): Promise<FilaAlimentoPropio | null> {
  return (await base.alimentosPropios.get(id)) ?? null;
}

/** El alimento guardado con ese código de barras, para no volver a pedirlo a Open Food Facts. */
export async function buscarPorCodigoDeBarras(codigo: string, base: BaseTandem = bd): Promise<FilaAlimentoPropio | null> {
  if (!esquemaCodigoDeBarras.safeParse(codigo).success) return null;
  return (await base.alimentosPropios.where('codigoDeBarras').equals(codigo).first()) ?? null;
}
