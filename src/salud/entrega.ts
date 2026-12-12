/**
 * Paso de datos entre la app y la app Atajos. Depende del navegador y del iPhone: sin pruebas
 * automáticas; lo que hay que comprobar en el teléfono está en `docs/ios.md`.
 *
 * Todas estas funciones deben llamarse desde un toque del usuario (un botón): iOS no deja leer
 * ni escribir el portapapeles, ni abrir la hoja de compartir, sin él.
 */
import { ATAJO_DE_ESCRITURA, ATAJO_DE_LECTURA } from './formato';
import { enlaceDelAtajo } from './escritura';
import { interpretarSalud } from './lectura';
import type { ResultadoDeSalud } from './lectura';

/** Tamaño máximo del archivo de Salud que se intenta leer. */
const TAMANO_MAXIMO_BYTES = 2 * 1024 * 1024;
/** Tiempo que se espera a que el iPhone cambie a la app Atajos antes de darlo por fallido. */
const ESPERA_DE_APERTURA_MS = 2000;

export type LecturaDeTexto =
  | { ok: true; texto: string }
  | { ok: false; motivo: 'no-disponible' | 'denegado' | 'vacio' | 'cancelado' | 'demasiado-grande' | 'no-se-pudo-leer' };

/**
 * Lee el texto del portapapeles. En iOS aparece un globo «Pegar» que el usuario debe tocar
 * (WebKit lo muestra siempre que el contenido lo copió otra app); si no lo toca, es `denegado`.
 */
export async function leerPortapapeles(): Promise<LecturaDeTexto> {
  if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') return { ok: false, motivo: 'no-disponible' };
  try {
    const texto = await navigator.clipboard.readText();
    return texto.trim() === '' ? { ok: false, motivo: 'vacio' } : { ok: true, texto };
  } catch {
    return { ok: false, motivo: 'denegado' };
  }
}

/** Copia un texto al portapapeles. Devuelve si se ha podido. */
export async function copiarAlPortapapeles(texto: string): Promise<boolean> {
  if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') return false;
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/** Abre el selector de archivos del iPhone y devuelve el texto del archivo elegido (alternativa al portapapeles). */
export function elegirArchivoDeSalud(): Promise<LecturaDeTexto> {
  return new Promise((resolver) => {
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.accept = '.txt,text/plain';
    entrada.hidden = true;

    const terminar = (resultado: LecturaDeTexto) => {
      entrada.remove();
      resolver(resultado);
    };

    entrada.addEventListener('cancel', () => terminar({ ok: false, motivo: 'cancelado' }));
    entrada.addEventListener('change', () => {
      const archivo = entrada.files?.[0];
      if (!archivo) return terminar({ ok: false, motivo: 'cancelado' });
      if (archivo.size > TAMANO_MAXIMO_BYTES) return terminar({ ok: false, motivo: 'demasiado-grande' });
      archivo.text().then(
        (texto) => terminar(texto.trim() === '' ? { ok: false, motivo: 'vacio' } : { ok: true, texto }),
        () => terminar({ ok: false, motivo: 'no-se-pudo-leer' }),
      );
    });

    document.body.append(entrada);
    entrada.click();
  });
}

export type ResultadoDePegar = { origen: 'lectura'; lectura: Extract<LecturaDeTexto, { ok: false }> } | { origen: 'salud'; salud: ResultadoDeSalud };

/** «Pegar desde Salud»: lee el portapapeles y lo interpreta. `hoy` es la fecha local, AAAA-MM-DD. */
export async function pegarDesdeSalud(hoy: string): Promise<ResultadoDePegar> {
  const lectura = await leerPortapapeles();
  if (!lectura.ok) return { origen: 'lectura', lectura };
  return { origen: 'salud', salud: interpretarSalud(lectura.texto, { hoy }) };
}

/** Lo mismo desde un archivo guardado por el atajo en Archivos. */
export async function importarArchivoDeSalud(hoy: string): Promise<ResultadoDePegar> {
  const lectura = await elegirArchivoDeSalud();
  if (!lectura.ok) return { origen: 'lectura', lectura };
  return { origen: 'salud', salud: interpretarSalud(lectura.texto, { hoy }) };
}

export type ResultadoDeAbrir = 'abierto' | 'sin-respuesta';

/**
 * Pide al iPhone que abra un enlace de la app Atajos. No hay forma de saber con certeza si se
 * abrió: se da por abierto si la app pasa a segundo plano en dos segundos.
 */
export function abrirEnlaceDeAtajo(enlace: string): Promise<ResultadoDeAbrir> {
  return new Promise((resolver) => {
    let espera = 0;
    const alOcultarse = () => {
      if (document.visibilityState !== 'hidden') return;
      window.clearTimeout(espera);
      document.removeEventListener('visibilitychange', alOcultarse);
      resolver('abierto');
    };
    document.addEventListener('visibilitychange', alOcultarse);
    espera = window.setTimeout(() => {
      document.removeEventListener('visibilitychange', alOcultarse);
      resolver('sin-respuesta');
    }, ESPERA_DE_APERTURA_MS);
    window.location.href = enlace;
  });
}

/** Abre Atajos y ejecuta el atajo de lectura, que deja los datos en el portapapeles. */
export function ejecutarAtajoDeLectura(): Promise<ResultadoDeAbrir> {
  return abrirEnlaceDeAtajo(enlaceDelAtajo(ATAJO_DE_LECTURA));
}

/** Vía 1 de escritura: abre Atajos y ejecuta el atajo de escritura con el texto como entrada. */
export function enviarASaludConEnlace(texto: string): Promise<ResultadoDeAbrir> {
  return abrirEnlaceDeAtajo(enlaceDelAtajo(ATAJO_DE_ESCRITURA, texto));
}

export type ResultadoDeCompartir = 'compartido' | 'cancelado' | 'no-disponible';

/**
 * Vía 2 de escritura: hoja de compartir. El usuario elige «Tandem guardar en Salud» en la
 * lista y el atajo recibe el texto sin salir de la app.
 */
export async function enviarASaludCompartiendo(texto: string): Promise<ResultadoDeCompartir> {
  if (typeof navigator.share !== 'function') return 'no-disponible';
  try {
    await navigator.share({ text: texto });
    return 'compartido';
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'cancelado' : 'no-disponible';
  }
}

/**
 * Vía 3 de escritura, la que no depende de nada: copia el texto y el usuario abre el atajo a
 * mano. El atajo lee el portapapeles cuando no recibe entrada.
 */
export function enviarASaludPorPortapapeles(texto: string): Promise<boolean> {
  return copiarAlPortapapeles(texto);
}
