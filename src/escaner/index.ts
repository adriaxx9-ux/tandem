/**
 * Escáner de códigos de barras con Open Food Facts. Se carga con `import()`, nunca en el
 * arranque. El lector de códigos (zxing-wasm) se descarga todavía más tarde: al abrir la cámara.
 */
export * from './ean';
export * from './tipos';
export * from './conversion';
export * from './openFoodFacts';
export * from './textosDeEscaner';
export { EscanerDeCodigos } from './EscanerDeCodigos';
export type { OrigenDeLaLectura } from './EscanerDeCodigos';
export { AlergenosDelProducto } from './AlergenosDelProducto';
