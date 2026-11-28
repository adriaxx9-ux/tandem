/**
 * Normalización de lo que escribe el usuario (material, limitaciones, gustos). Copia propia del
 * motor de entrenamiento para no depender de los cambios del motor de dietas: las reglas de
 * seguridad de las limitaciones dependen de cómo se normaliza el texto.
 */

/** Minúsculas, sin tildes ni diéresis (la ñ queda como n), solo letras y números separados por un espacio. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
