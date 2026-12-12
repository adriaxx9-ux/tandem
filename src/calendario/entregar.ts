/**
 * Entrega del archivo .ics al usuario. Depende del navegador: sin pruebas automáticas, se
 * comprueba en el iPhone (ver `docs/ios.md`).
 *
 * En el iPhone se abre la hoja de compartir con el archivo. Si la hoja no existe o falla, se
 * hace una descarga normal. Hay que llamarla desde un toque del usuario (un botón): iOS no
 * abre la hoja de compartir sin él.
 */
import { TIPO_MIME_ICS } from './ics';

export type ResultadoDeEntrega = 'compartido' | 'descargado' | 'cancelado';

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

export async function entregarCalendario(texto: string, nombre = 'tandem.ics'): Promise<ResultadoDeEntrega> {
  const archivo = new File([texto], nombre, { type: TIPO_MIME_ICS });

  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo] });
      return 'compartido';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelado';
      // Cualquier otro fallo de la hoja de compartir: se intenta la descarga normal.
    }
  }

  descargar(archivo);
  return 'descargado';
}
