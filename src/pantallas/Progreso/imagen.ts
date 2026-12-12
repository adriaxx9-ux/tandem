/**
 * Prepara una foto de progreso antes de guardarla: la reduce y la vuelve a codificar en JPEG
 * con un lienzo. Al redibujarla solo quedan los píxeles: se pierden los metadatos del archivo,
 * también la ubicación. La foto no sale del dispositivo.
 */

/** Lado largo de la foto guardada (docs/datos.md: entre 300 y 600 kB en JPEG). */
export const LADO_MAXIMO_PX = 1600;
/** Lado largo de la miniatura de la galería. */
export const LADO_DE_MINIATURA_PX = 320;
/** Topes de la capa de datos (BYTES_MAXIMOS_POR_FOTO y BYTES_MAXIMOS_POR_MINIATURA). */
const BYTES_MAXIMOS_FOTO = 2 * 1024 * 1024;
const BYTES_MAXIMOS_MINIATURA = 100 * 1024;
const CALIDADES = [0.85, 0.7, 0.55] as const;

export interface FotoPreparada {
  imagen: ArrayBuffer;
  miniatura: ArrayBuffer;
  ancho: number;
  alto: number;
}

/** Medidas de la imagen reducida para que su lado largo no pase de `lado`, sin ampliar nunca. */
export function medidasReducidas(ancho: number, alto: number, lado: number): { ancho: number; alto: number } {
  const escala = Math.min(1, lado / Math.max(ancho, alto));
  return { ancho: Math.max(1, Math.round(ancho * escala)), alto: Math.max(1, Math.round(alto * escala)) };
}

function cargar(url: string): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const imagen = new Image();
    imagen.decoding = 'async';
    imagen.onload = () => resolver(imagen);
    imagen.onerror = () => rechazar(new Error('La imagen no se puede leer'));
    imagen.src = url;
  });
}

function aJpeg(lienzo: HTMLCanvasElement, calidad: number): Promise<Blob> {
  return new Promise((resolver, rechazar) => {
    lienzo.toBlob((blob) => (blob ? resolver(blob) : rechazar(new Error('No se ha podido codificar la imagen'))), 'image/jpeg', calidad);
  });
}

async function codificar(imagen: HTMLImageElement, lado: number, bytesMaximos: number): Promise<{ bytes: ArrayBuffer; ancho: number; alto: number }> {
  const { ancho, alto } = medidasReducidas(imagen.naturalWidth, imagen.naturalHeight, lado);
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext('2d');
  if (contexto === null) throw new Error('Sin lienzo');
  contexto.drawImage(imagen, 0, 0, ancho, alto);
  try {
    for (const calidad of CALIDADES) {
      const bytes = await (await aJpeg(lienzo, calidad)).arrayBuffer();
      if (bytes.byteLength <= bytesMaximos) return { bytes, ancho, alto };
    }
  } finally {
    // Safari retiene la memoria de los lienzos grandes si no se vacían.
    lienzo.width = 0;
    lienzo.height = 0;
  }
  throw new Error('La imagen sigue siendo demasiado grande');
}

/** Reduce y recodifica la foto elegida. Lanza un error si no es una imagen que el navegador sepa leer. */
export async function prepararFoto(archivo: Blob): Promise<FotoPreparada> {
  const url = URL.createObjectURL(archivo);
  try {
    // El navegador aplica la orientación de la foto al dibujarla.
    const imagen = await cargar(url);
    const grande = await codificar(imagen, LADO_MAXIMO_PX, BYTES_MAXIMOS_FOTO);
    const pequena = await codificar(imagen, LADO_DE_MINIATURA_PX, BYTES_MAXIMOS_MINIATURA);
    return { imagen: grande.bytes, miniatura: pequena.bytes, ancho: grande.ancho, alto: grande.alto };
  } finally {
    URL.revokeObjectURL(url);
  }
}
