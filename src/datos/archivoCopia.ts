/**
 * Entrada y salida del archivo de copia en el dispositivo.
 * En el iPhone se usa la hoja de compartir ("Guardar en Archivos"); donde no existe, una descarga normal.
 * Esta parte depende del navegador y no tiene pruebas automáticas: se comprueba en el iPhone.
 */
import { TAMANO_MAXIMO_DE_COPIA_BYTES, type ResultadoDeGuardado } from './copia';

/**
 * Tamaño máximo de archivo que se intenta leer, para no bloquear la app con un archivo equivocado.
 * Es el mismo tope con el que se escribe una copia (con fotos puede ser grande): lo que se exporta, se puede leer.
 */
export const TAMANO_MAXIMO_BYTES = TAMANO_MAXIMO_DE_COPIA_BYTES;

export type LecturaDeArchivo =
  | { ok: true; texto: string }
  | { ok: false; motivo: 'cancelado' | 'demasiado-grande' | 'no-se-pudo-leer' };

function descargar(archivo: File): void {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.name;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Entrega el archivo al usuario. Devuelve 'cancelada' si cierra la hoja de compartir sin guardar. */
export async function guardarEnArchivos(texto: string, nombre: string): Promise<ResultadoDeGuardado> {
  const archivo = new File([texto], nombre, { type: 'application/json' });

  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre });
      return 'guardada';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelada';
      // Cualquier otro fallo de la hoja de compartir: se intenta la descarga normal.
    }
  }

  descargar(archivo);
  return 'guardada';
}

/** Abre el selector de archivos del sistema y devuelve el texto del archivo elegido. */
export function elegirArchivoDeCopia(): Promise<LecturaDeArchivo> {
  return new Promise((resolver) => {
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.accept = '.json,application/json';
    entrada.hidden = true;

    const terminar = (resultado: LecturaDeArchivo) => {
      entrada.remove();
      resolver(resultado);
    };

    entrada.addEventListener('cancel', () => terminar({ ok: false, motivo: 'cancelado' }));
    entrada.addEventListener('change', () => {
      const archivo = entrada.files?.[0];
      if (!archivo) return terminar({ ok: false, motivo: 'cancelado' });
      if (archivo.size > TAMANO_MAXIMO_BYTES) return terminar({ ok: false, motivo: 'demasiado-grande' });
      archivo.text().then(
        (texto) => terminar({ ok: true, texto }),
        () => terminar({ ok: false, motivo: 'no-se-pudo-leer' }),
      );
    });

    document.body.append(entrada);
    entrada.click();
  });
}
