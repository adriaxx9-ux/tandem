/**
 * Lo que la foto del plato entrega al registro cuando el usuario confirma: cada línea como
 * alimento comido, con las cifras por 100 g copiadas de la base y marcado como aproximado.
 * Código puro: no calcula cifras (las sumas las hace la capa de IA y el registro del día).
 */
import { alimentoComido } from '../../datos/registro/comidas';
import type { AlimentoComido } from '../../datos/registro/esquemas';
import type { PropuestaDePlato } from '../../ia';

export function alimentosDeLaPropuesta(propuesta: PropuestaDePlato): AlimentoComido[] {
  // Siempre aproximado: la etiqueta solo se quita si el usuario pesa los alimentos (04-voz, 7).
  return propuesta.lineas.map((l) => ({ ...alimentoComido(l.alimento, l.gramos), aproximado: true }));
}

/** Lo escrito en el campo de gramos («120», «120,5»). `undefined` si no es una cifra. */
export function leerGramos(texto: string): number | undefined {
  const limpio = texto.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(limpio)) return undefined;
  const n = Number(limpio);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}
