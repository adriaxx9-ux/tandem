/**
 * Lectura de un código de barras en una imagen con la librería zxing-wasm (MIT), que es el
 * lector ZXing-C++ compilado a WebAssembly. Sin React ni cámara: recibe los píxeles.
 *
 * Por qué hace falta: Safari de iOS trae la API estándar `BarcodeDetector` desde la versión
 * 17, pero apagada detrás de un ajuste experimental («Shape Detection API»); una app no puede
 * contar con ella. Si algún día viene encendida, `lectorDelNavegador.ts` la usa y esta
 * librería ni se descarga.
 *
 * La librería, por defecto, descarga su archivo .wasm de un servidor ajeno (jsDelivr). Aquí se
 * le obliga a usar el que va con la app: hay que llamar a `prepararZxing` antes de leer.
 */
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { normalizarCodigo } from './ean';

/** Lo mínimo de un `ImageData`: píxeles RGBA, ancho y alto. */
export interface ImagenDePixeles {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** De dónde sale el archivo .wasm: una dirección de la propia app o sus bytes ya leídos. */
export type OrigenDelWasm = { url: string } | { binario: ArrayBuffer };

let preparado = false;

export function prepararZxing(origen: OrigenDelWasm): void {
  prepareZXingModule({
    overrides: 'url' in origen ? { locateFile: () => origen.url } : { wasmBinary: origen.binario },
  });
  preparado = true;
}

/**
 * Busca un código de producto (EAN-13, EAN-8 o UPC-A) en la imagen. Devuelve el código ya
 * comprobado con su dígito de control, o `null` si no ve ninguno.
 */
export async function leerCodigoConZxing(imagen: ImagenDePixeles): Promise<string | null> {
  if (!preparado) throw new Error('Falta llamar a prepararZxing antes de leer');
  const resultados = await readBarcodes(imagen as ImageData, {
    formats: ['EAN13', 'EAN8', 'UPCA'],
    tryHarder: true,
    tryRotate: true,
    tryInvert: false,
    tryDownscale: true,
    maxNumberOfSymbols: 1,
  });
  for (const resultado of resultados) {
    if (!resultado.isValid) continue;
    const codigo = normalizarCodigo(resultado.text);
    if (codigo.ok) return codigo.codigo;
  }
  return null;
}
