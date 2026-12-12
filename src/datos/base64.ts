/**
 * Paso de bytes a texto base64 y vuelta, para meter las fotos en el archivo de copia (JSON).
 * Por trozos, para no desbordar la pila con imágenes grandes.
 */

const TROZO = 0x8000;

export function aBase64(bytes: ArrayBuffer): string {
  const vista = new Uint8Array(bytes);
  let binario = '';
  for (let i = 0; i < vista.length; i += TROZO) {
    binario += String.fromCharCode(...vista.subarray(i, i + TROZO));
  }
  return btoa(binario);
}

/** Devuelve `null` si el texto no es base64 válido. */
export function deBase64(texto: string): ArrayBuffer | null {
  let binario: string;
  try {
    binario = atob(texto);
  } catch {
    return null;
  }
  const vista = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) vista[i] = binario.charCodeAt(i);
  return vista.buffer;
}
