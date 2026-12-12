/**
 * Códigos de barras de productos (EAN-13, EAN-8, UPC-A, GTIN-14). Código puro.
 *
 * Todos acaban en un dígito de control (GS1, módulo 10) que permite descartar lecturas malas
 * de la cámara y erratas al escribir el código a mano.
 */

export type TipoDeCodigo = 'ean-13' | 'ean-8' | 'gtin-14';

export type ResultadoDeCodigo =
  | { ok: true; codigo: string; tipo: TipoDeCodigo }
  | { ok: false; motivo: 'vacio' | 'no-son-cifras' | 'longitud' | 'digito-de-control' };

/** Dígito de control GS1 de las cifras que lo preceden. */
export function digitoDeControl(cifrasSinControl: string): number {
  let suma = 0;
  // Desde la derecha: pesos 3, 1, 3, 1…
  for (let i = 0; i < cifrasSinControl.length; i += 1) {
    const cifra = Number(cifrasSinControl[cifrasSinControl.length - 1 - i]);
    suma += cifra * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (suma % 10)) % 10;
}

/**
 * Limpia y comprueba un código leído o escrito. Admite espacios y guiones entre las cifras.
 * Un UPC-A (12 cifras, productos de Estados Unidos) se devuelve como EAN-13 con un cero
 * delante, que es el mismo código: así un producto no queda guardado de dos maneras.
 */
export function normalizarCodigo(texto: string): ResultadoDeCodigo {
  const limpio = texto.replace(/[\s -]/g, '');
  if (limpio === '') return { ok: false, motivo: 'vacio' };
  if (!/^\d+$/.test(limpio)) return { ok: false, motivo: 'no-son-cifras' };
  if (![8, 12, 13, 14].includes(limpio.length)) return { ok: false, motivo: 'longitud' };
  if (digitoDeControl(limpio.slice(0, -1)) !== Number(limpio.at(-1))) return { ok: false, motivo: 'digito-de-control' };
  // Un código hecho solo de ceros supera la cuenta, pero no es de ningún producto.
  if (/^0+$/.test(limpio)) return { ok: false, motivo: 'digito-de-control' };

  if (limpio.length === 12) return { ok: true, codigo: `0${limpio}`, tipo: 'ean-13' };
  const tipo: TipoDeCodigo = limpio.length === 8 ? 'ean-8' : limpio.length === 13 ? 'ean-13' : 'gtin-14';
  return { ok: true, codigo: limpio, tipo };
}
