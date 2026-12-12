/**
 * Utilidades de texto de la capa de IA: limpieza de lo que viene de fuera (usuario,
 * etiquetas de productos, respuestas de la IA) y formato de cifras en español de España.
 */

/*
 * Los caracteres invisibles se escriben por su número, no dentro del archivo: así no se
 * cuelan al copiar y pegar y cualquiera puede leer qué se quita.
 */
const c = (codigo: number): string => String.fromCharCode(codigo);
/** Espacio que no se parte al final de línea (entre la cifra y la unidad). */
const ESPACIO_DURO = c(0xa0);
/** Marcas invisibles con las que se puede esconder texto: de ancho cero, de dirección de escritura y separadores de línea. */
const INVISIBLES = `${c(0x200b)}-${c(0x200f)}${c(0x2028)}-${c(0x202e)}${c(0x2060)}-${c(0x2064)}${c(0xfeff)}`;
const CONTROLES = new RegExp(`[${c(0)}-${c(0x1f)}${c(0x7f)}-${c(0x9f)}${INVISIBLES}]`, 'g');
/** Igual, pero deja pasar el salto de línea (código 10). */
const CONTROLES_SALVO_SALTOS = new RegExp(`[${c(0)}-${c(0x09)}${c(0x0b)}-${c(0x1f)}${c(0x7f)}-${c(0x9f)}${INVISIBLES}]`, 'g');

/** Minúsculas, sin tildes ni signos: para comparar textos. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Deja un texto externo listo para meterlo en una petición como dato: sin caracteres de
 * control, sin saltos de línea, sin los signos con que se escriben etiquetas (para que no
 * pueda cerrar ni abrir las que delimitan los datos) y recortado.
 */
export function limpiarTextoExterno(texto: string, maximo: number): string {
  const limpio = texto
    .replace(CONTROLES, ' ')
    .replace(/[<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return limpio.length > maximo ? `${limpio.slice(0, maximo).trimEnd()}…` : limpio;
}

/**
 * Igual que `limpiarTextoExterno`, pero conserva los saltos de línea: para mensajes
 * escritos por el usuario.
 */
export function limpiarMensaje(texto: string, maximo: number): string {
  const limpio = texto
    .replace(CONTROLES_SALVO_SALTOS, ' ')
    .replace(/[<>]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return limpio.length > maximo ? `${limpio.slice(0, maximo).trimEnd()}…` : limpio;
}

/**
 * Número con formato `es-ES` según la guía de voz (04, apartado 1.5): coma decimal, sin
 * separador de miles hasta cuatro cifras y punto a partir de cinco. Escrito a mano para no
 * depender de los datos de idioma del entorno.
 */
export function numero(valor: number, decimales = 0): string {
  if (!Number.isFinite(valor)) throw new RangeError('No es un número');
  const fijo = Math.abs(valor).toFixed(decimales);
  const [entera = '0', decimal] = fijo.split('.');
  const conMiles = entera.length >= 5 ? entera.replace(/\B(?=(\d{3})+$)/g, '.') : entera;
  const esCero = Number(fijo) === 0;
  return `${valor < 0 && !esCero ? '−' : ''}${conMiles}${decimal !== undefined ? `,${decimal}` : ''}`;
}

/** Cambio con signo siempre: «+2,5» o «−0,4». */
export function conSigno(valor: number, decimales = 0): string {
  const texto = numero(valor, decimales);
  return texto.startsWith('−') ? texto : `+${texto}`;
}

/** Euros con dos decimales y el símbolo detrás: «4,20 €». */
export function euros(valor: number): string {
  return `${numero(valor, 2)}${ESPACIO_DURO}€`;
}

/**
 * Cifras que aparecen en un texto, como números. Entiende el formato español («1.850»,
 * «72,4») y el de punto decimal («72.4»). Sirve para comprobar que el experto no cita
 * cifras que no le ha dado el motor.
 */
export function cifrasDe(texto: string): number[] {
  const cifras: number[] = [];
  for (const [trozo] of texto.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const valor = aNumero(trozo);
    if (valor !== undefined) cifras.push(valor);
  }
  return cifras;
}

function aNumero(trozo: string): number | undefined {
  let limpio = trozo;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(trozo)) limpio = trozo.replace(/\./g, '').replace(',', '.');
  else if (/^\d+,\d+$/.test(trozo)) limpio = trozo.replace(',', '.');
  else if (!/^\d+(\.\d+)?$/.test(trozo)) return undefined;
  const valor = Number(limpio);
  return Number.isFinite(valor) ? valor : undefined;
}

const DIAS_DE_LA_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] as const;

/** Si el texto es una fecha AAAA-MM-DD que existe. */
export function esFecha(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const ms = Date.parse(`${texto}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === texto;
}

/** «lunes 23 de noviembre» a partir de AAAA-MM-DD (guía de voz, 1.5). Si no es una fecha, devuelve el texto tal cual. */
export function fechaLarga(fecha: string): string {
  if (!esFecha(fecha)) return fecha;
  const d = new Date(`${fecha}T00:00:00Z`);
  return `${DIAS_DE_LA_SEMANA[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

/** Une una lista en prosa: «a, b y c». */
export function enumerar(elementos: readonly string[]): string {
  if (elementos.length <= 1) return elementos[0] ?? '';
  return `${elementos.slice(0, -1).join(', ')} y ${elementos[elementos.length - 1]}`;
}

/** «1 de enero» a partir de AAAA-MM-DD. Si no es una fecha, devuelve el texto tal cual. */
export function diaYMes(fecha: string): string {
  if (!esFecha(fecha)) return fecha;
  const d = new Date(`${fecha}T00:00:00Z`);
  return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

/**
 * Rellena los huecos {nombre} de una plantilla. Si falta alguno devuelve `undefined`: un
 * texto con llaves a la vista nunca llega a la pantalla.
 */
export function rellenar(plantilla: string, huecos: Readonly<Record<string, string>>): string | undefined {
  let falta = false;
  const texto = plantilla.replace(/\{([a-z0-9_]+)\}/g, (_, nombre: string) => {
    const valor = huecos[nombre];
    if (valor === undefined || valor.trim() === '') {
      falta = true;
      return '';
    }
    return valor;
  });
  return falta ? undefined : texto;
}

/** Nombres de los huecos de una plantilla, sin repetir. */
export function huecosDe(plantilla: string): string[] {
  return [...new Set([...plantilla.matchAll(/\{([a-z0-9_]+)\}/g)].map((m) => m[1] ?? ''))];
}
