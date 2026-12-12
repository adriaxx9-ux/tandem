/**
 * Prueba de verdad del lector: se dibuja un código de barras EAN-13 en píxeles y se comprueba
 * que la librería lo lee. No sustituye a la prueba con la cámara del iPhone (enfoque, luz,
 * envases curvos), pero demuestra que la librería y su configuración funcionan.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { leerCodigoConZxing, prepararZxing } from './lectorZxing';
import type { ImagenDePixeles } from './lectorZxing';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const PARIDAD = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

const complemento = (modulos: string) => [...modulos].map((modulo) => (modulo === '0' ? '1' : '0')).join('');
const alReves = (modulos: string) => [...modulos].reverse().join('');

/** Los 95 módulos (1 = barra negra) de un EAN-13. */
function modulosDeEan13(codigo: string): string {
  const cifras = [...codigo].map(Number);
  const paridad = PARIDAD[cifras[0] ?? 0] ?? '';
  const izquierda = cifras
    .slice(1, 7)
    .map((cifra, i) => (paridad[i] === 'L' ? (L[cifra] ?? '') : alReves(complemento(L[cifra] ?? ''))))
    .join('');
  const derecha = cifras
    .slice(7)
    .map((cifra) => complemento(L[cifra] ?? ''))
    .join('');
  return `101${izquierda}01010${derecha}101`;
}

/** Dibuja el código en una imagen RGBA con fondo blanco y márgenes. `girado`: barras en horizontal. */
function dibujar(codigo: string, opciones: { girado?: boolean } = {}): ImagenDePixeles {
  const ANCHO_DE_MODULO = 3;
  const MARGEN = 12 * ANCHO_DE_MODULO;
  const ALTO_DE_BARRAS = 120;
  const modulos = modulosDeEan13(codigo);
  const largo = modulos.length * ANCHO_DE_MODULO + 2 * MARGEN;
  const grueso = ALTO_DE_BARRAS + 2 * MARGEN;
  const [width, height] = opciones.girado ? [grueso, largo] : [largo, grueso];
  const data = new Uint8ClampedArray(width * height * 4).fill(255);

  for (let a = 0; a < largo; a += 1) {
    const modulo = Math.floor((a - MARGEN) / ANCHO_DE_MODULO);
    if (a < MARGEN || modulos[modulo] !== '1') continue;
    for (let b = MARGEN; b < MARGEN + ALTO_DE_BARRAS; b += 1) {
      const [x, y] = opciones.girado ? [b, a] : [a, b];
      const posicion = (y * width + x) * 4;
      data[posicion] = 0;
      data[posicion + 1] = 0;
      data[posicion + 2] = 0;
    }
  }
  return { data, width, height };
}

beforeAll(() => {
  // En la app el .wasm se descarga de la propia app; aquí se leen sus bytes del paquete instalado.
  // El proyecto no lleva los tipos de Node: se pide el módulo de archivos sin importarlo.
  const proceso = (globalThis as { process?: { getBuiltinModule?: (nombre: string) => unknown } }).process;
  const archivos = proceso?.getBuiltinModule?.('node:fs') as { readFileSync(ruta: URL): Uint8Array } | undefined;
  if (!archivos) throw new Error('Esta prueba necesita Node 22 o posterior');
  const bytes = archivos.readFileSync(new URL('../../node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', import.meta.url));
  const binario = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(binario).set(bytes);
  prepararZxing({ binario });
});

describe('leerCodigoConZxing', () => {
  it('lee un EAN-13 dibujado en píxeles', async () => {
    expect(await leerCodigoConZxing(dibujar('3017620422003'))).toBe('3017620422003');
    expect(await leerCodigoConZxing(dibujar('8410014307682'))).toBe('8410014307682');
  });

  it('lo lee también con el envase girado', async () => {
    expect(await leerCodigoConZxing(dibujar('5449000214911', { girado: true }))).toBe('5449000214911');
  });

  it('devuelve un producto de Estados Unidos (UPC-A) como EAN-13 con el cero delante', async () => {
    expect(await leerCodigoConZxing(dibujar('0036000291452'))).toBe('0036000291452');
  });

  it('no ve ningún código en una imagen en blanco', async () => {
    const blanco: ImagenDePixeles = { data: new Uint8ClampedArray(320 * 240 * 4).fill(255), width: 320, height: 240 };
    expect(await leerCodigoConZxing(blanco)).toBeNull();
  });
});
