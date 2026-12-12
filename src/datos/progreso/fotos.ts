/**
 * Fotos de progreso. Se guardan solo en el dispositivo, en dos tablas: `fotos` (la ficha: día,
 * vista, tamaño y una miniatura opcional) e `imagenesDeFoto` (los bytes de la imagen). Así la
 * galería lista las fichas sin cargar en memoria todas las imágenes.
 *
 * La imagen se guarda como `ArrayBuffer`, no como `Blob`: es lo que IndexedDB guarda igual en
 * todos los navegadores. Para enseñarla: `URL.createObjectURL(new Blob([imagen], { type: tipo }))`.
 *
 * La pantalla debe reducir la foto y volver a codificarla con un lienzo (`canvas`) antes de
 * guardarla: baja el tamaño y, de paso, quita los metadatos de la cámara (entre ellos, la
 * ubicación). Aquí se comprueba el tamaño y que el contenido es de verdad JPEG, PNG o WebP.
 */
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, type Resultado } from '../comun';
import { esquemaDatosDeFoto, esquemaFotoNueva, tipoDeImagenDe, type FilaFoto, type TipoDeImagen } from './esquemas';

function ordenar(filas: FilaFoto[]): FilaFoto[] {
  return filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
}

/** Guarda una foto: la ficha y la imagen, las dos o ninguna. `ahora` es la hora del reloj, que pone quien llama. */
export async function guardarFoto(entrada: unknown, ahora: Date, base: BaseTandem = bd): Promise<Resultado<FilaFoto>> {
  const validada = esquemaFotoNueva.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const { imagen, ...datos } = validada.data;
  const tipo = tipoDeImagenDe(imagen);
  if (tipo === null) return fallo('datos-no-validos', 'La imagen no es JPEG, PNG ni WebP');
  const ficha = { ...datos, tipo, bytes: imagen.byteLength, creada: ahora.toISOString() };
  return base.transaction('rw', [base.fotos, base.imagenesDeFoto], async () => {
    const id = await base.fotos.add(ficha);
    await base.imagenesDeFoto.put({ fotoId: id, imagen });
    return { ok: true as const, valor: { ...ficha, id } };
  });
}

/** Corrige el día, la vista o la nota de una foto, sin tocar la imagen. */
export async function corregirFoto(id: number, entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaFoto>> {
  const validada = esquemaDatosDeFoto.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  return base.transaction('rw', base.fotos, async () => {
    const previa = await base.fotos.get(id);
    if (previa === undefined) return fallo('no-existe');
    const { nota: _nota, ...resto } = previa;
    const fila: FilaFoto = { ...resto, ...validada.data };
    await base.fotos.put(fila);
    return { ok: true as const, valor: fila };
  });
}

/** Borra una foto: la ficha y la imagen. */
export async function borrarFoto(id: number, base: BaseTandem = bd): Promise<Resultado<FilaFoto>> {
  return base.transaction('rw', [base.fotos, base.imagenesDeFoto], async () => {
    const fila = await base.fotos.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.fotos.delete(id);
    await base.imagenesDeFoto.delete(id);
    return { ok: true as const, valor: fila };
  });
}

/** Las fichas de todas las fotos (sin la imagen), de la más antigua a la más reciente. */
export async function leerFotos(base: BaseTandem = bd): Promise<FilaFoto[]> {
  return ordenar(await base.fotos.toArray());
}

/** Las fichas de las fotos entre dos días, ambos incluidos. */
export async function leerFotosEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaFoto[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return ordenar(await base.fotos.where('fecha').between(desde, hasta, true, true).toArray());
}

/** La imagen de una foto y su formato, o `null` si no existe. */
export async function leerImagenDeFoto(id: number, base: BaseTandem = bd): Promise<{ tipo: TipoDeImagen; imagen: ArrayBuffer } | null> {
  return base.transaction('r', [base.fotos, base.imagenesDeFoto], async () => {
    const [ficha, fila] = await Promise.all([base.fotos.get(id), base.imagenesDeFoto.get(id)]);
    return ficha !== undefined && fila !== undefined ? { tipo: ficha.tipo, imagen: fila.imagen } : null;
  });
}

/** Cuántas fotos hay y cuánto ocupan sus imágenes, sin cargarlas. */
export async function resumenDeFotos(base: BaseTandem = bd): Promise<{ fotos: number; bytes: number }> {
  let fotos = 0;
  let bytes = 0;
  await base.fotos.each((f) => {
    fotos += 1;
    bytes += f.bytes;
  });
  return { fotos, bytes };
}
