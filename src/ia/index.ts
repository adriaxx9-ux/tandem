/**
 * Capa de IA de Tándem: punto de entrada. Diseño, fuentes y lista para el revisor científico
 * en docs/ia.md.
 *
 * Nada de esta carpeta se carga al arrancar la app: las pantallas la piden con
 * `await import('../ia')` cuando la necesitan. `ajustesDelDispositivo` (lo único que toca
 * la base de datos) no se exporta desde aquí: se importa aparte, con
 * `await import('../ia/ajustesDelDispositivo')`.
 */
export * from './tipos';
export { ErrorDeIA, esErrorDeIA, sinSecretos, type TipoDeError } from './errores';
export { MODELOS, PRECIOS, FECHA_DE_PRECIOS, FUENTE_DE_PRECIOS, MAXIMO_DE_SALIDA, type Uso, type Tarifa, type PrecioDeModelo } from './modelos';
export { crearConector, crearConectorDeClaude, crearConectorDeGemini, type OpcionesDeConector } from './conectores';
export {
  AJUSTE,
  PREFIJO_SECRETO,
  ajustesEnMemoria,
  borrarClave,
  claveConFormatoPlausible,
  claveEnmascarada,
  guardarClave,
  guardarProveedor,
  hayClave,
  leerClaveEnmascarada,
  leerProveedor,
  type AlmacenDeAjustes,
  type ValorDeAjuste,
} from './ajustes';
export {
  FRACCION_DE_AVISO,
  TOPE_MAXIMO_EUR,
  comprobarTope,
  costeEnUsd,
  estadoDeGasto,
  estimarCoste,
  fechaDeReinicio,
  guardarTope,
  leerTope,
  mesDe,
  tokensDeImagen,
  type AvisoDeGasto,
  type EstadoDeGasto,
  type EstimacionDeCoste,
} from './gasto';
export { estimar, llamar, motivoSinIA, proveedorActivo, type EntornoDeIA, type MotivoSinIA, type PeticionSinModelo, type ResultadoDeLlamada } from './servicio';
export * from './foto';
export * from './acciones';
export * from './expertos/seguridad';
export * from './expertos/instrucciones';
export * from './expertos/contexto';
export * from './expertos/memoria';
export * from './expertos/preparadas';
export * from './expertos/chat';
export * from './expertos/avanzada';
export * from './expertos/revision';
export { conSigno, diaYMes, euros, fechaLarga, numero, rellenar } from './texto';
