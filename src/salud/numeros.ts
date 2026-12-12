/**
 * Lectura tolerante de números escritos por la app Atajos. Código puro.
 *
 * Atajos escribe los números con el formato del idioma del iPhone: en español, «72,5»; en
 * inglés, «72.5». A veces añade la unidad («72,5 kg») o separa los millares («1.234,5»).
 */

export interface Rango {
  min: number;
  max: number;
}

const ESPACIOS_RAROS = /[    ]/g;
/** Un número con millares separados por espacios o sin separar, y decimales con punto o coma. */
const NUMERO = /[-+−]?(?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d+)*/;

function dentro(valor: number, rango: Rango | undefined): boolean {
  return rango === undefined || (valor >= rango.min && valor <= rango.max);
}

export type SeparadorDecimal = ',' | '.';

/**
 * Deduce con qué signo escribe los decimales el iPhone a partir de varios números: uno o dos
 * dígitos detrás de un único separador («72,4») solo pueden ser decimales. Con eso se sabe que,
 * en ese mismo texto, «1.234» son mil doscientos treinta y cuatro. `null` si no hay pistas o
 * se contradicen.
 */
export function deducirSeparadorDecimal(textos: readonly string[]): SeparadorDecimal | null {
  let comas = 0;
  let puntos = 0;
  for (const texto of textos) {
    const ficha = NUMERO.exec(texto.replace(ESPACIOS_RAROS, ' ').trim())?.[0] ?? '';
    const pista = /^[-+\u2212]?[\d ]+([.,])(\d+)$/.exec(ficha);
    if (!pista || (pista[2] ?? '').length === 3) continue;
    if (pista[1] === ',') comas += 1;
    else puntos += 1;
  }
  if (comas > 0 && puntos === 0) return ',';
  if (puntos > 0 && comas === 0) return '.';
  return null;
}

/**
 * Devuelve el primer número del texto, o `null` si no hay ninguno que se entienda.
 *
 * «1.234» es ambiguo (mil doscientos treinta y cuatro, o uno coma dos tres cuatro). Se decide
 * así: si se sabe con qué signo escribe los decimales el iPhone (`decimal`), manda eso; si no,
 * se lee como decimal. Y si la lectura elegida queda fuera del rango esperado y la otra queda
 * dentro, se toma la otra.
 */
export function leerNumero(texto: string, rango?: Rango, decimal?: SeparadorDecimal | null): number | null {
  const limpio = texto.replace(ESPACIOS_RAROS, ' ').trim();
  const hallado = NUMERO.exec(limpio);
  if (!hallado) return null;

  let ficha = hallado[0].replace(/ /g, '');
  const negativo = /^[-\u2212]/.test(ficha);
  ficha = ficha.replace(/^[-+\u2212]/, '');

  const puntos = (ficha.match(/\./g) ?? []).length;
  const comas = (ficha.match(/,/g) ?? []).length;
  const signo = negativo ? -1 : 1;
  const numero = (cifras: string): number | null => {
    const valor = Number(cifras);
    return Number.isFinite(valor) ? signo * valor : null;
  };

  if (puntos > 0 && comas > 0) {
    // Los dos a la vez: el último que aparece es el decimal y el otro separa millares.
    const signoDecimal = ficha.lastIndexOf(',') > ficha.lastIndexOf('.') ? ',' : '.';
    const signoDeMillar = signoDecimal === ',' ? '.' : ',';
    if ((signoDecimal === ',' ? comas : puntos) !== 1) return null;
    return numero(ficha.split(signoDeMillar).join('').replace(signoDecimal, '.'));
  }

  const separador = puntos > 0 ? '.' : comas > 0 ? ',' : null;
  if (separador === null) return numero(ficha);

  const partes = ficha.split(separador);
  const gruposDeTres = partes.slice(1).every((parte) => parte.length === 3);
  const cabeza = partes[0] ?? '';
  const puedeSerMillar = gruposDeTres && cabeza.length <= 3 && !cabeza.startsWith('0');

  if (partes.length > 2) return puedeSerMillar ? numero(partes.join('')) : null;

  const comoDecimal = numero(`${cabeza}.${partes[1] ?? ''}`);
  if (comoDecimal === null) return null;
  if (!puedeSerMillar) return comoDecimal;
  const comoMillar = numero(partes.join(''));
  if (comoMillar === null) return comoDecimal;

  const esMillar = decimal !== undefined && decimal !== null && decimal !== separador;
  const [preferido, otro] = esMillar ? [comoMillar, comoDecimal] : [comoDecimal, comoMillar];
  return !dentro(preferido, rango) && dentro(otro, rango) ? otro : preferido;
}
