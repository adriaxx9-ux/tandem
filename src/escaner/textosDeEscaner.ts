/**
 * Textos del escáner. Provisionales: pendientes de que los valide el redactor.
 * Los de alérgenos y los de aviso de datos los debe ver también el revisor científico.
 */
import type { Alergeno } from '../datos/alimentos/tipos';
import type { DatoQueFalta, EstadoDeAlergenos } from './tipos';

export const TEXTOS_DE_ESCANER = {
  preparando: 'Abriendo la cámara',
  guia: 'Pon el código de barras dentro del marco',
  denegada: {
    titulo: 'Sin permiso de cámara',
    texto: 'Tándem no puede usar la cámara. Dale permiso en Ajustes del iPhone o escribe el código a mano.',
  },
  sinCamara: {
    titulo: 'No hay cámara',
    texto: 'Este aparato no deja usar la cámara desde aquí. Escribe el código a mano.',
  },
  errorDeCamara: {
    titulo: 'La cámara no arranca',
    texto: 'Puede que la esté usando otra app. Ciérrala y vuelve a probar, o escribe el código a mano.',
  },
  reintentar: 'Probar otra vez',
  leerOtro: 'Leer otro código',
  cerrar: 'Cerrar',
  manual: {
    rotulo: 'Código de barras',
    ayuda: 'Son las cifras que hay debajo de las barras',
    boton: 'Buscar',
  },
  errorDeCodigo: {
    vacio: 'Escribe las cifras del código. Están debajo de las barras.',
    'no-son-cifras': 'El código solo lleva cifras. Quita letras y símbolos.',
    longitud: 'Un código tiene 8, 12, 13 o 14 cifras. Repásalo.',
    'digito-de-control': 'Alguna cifra no cuadra. Compárala con el envase.',
  },
  busqueda: {
    buscando: 'Buscando el producto',
    'no-encontrado': 'Este producto no está en Open Food Facts. Puedes añadirlo a mano con los datos del envase.',
    'sin-conexion': 'No hay conexión. El escáner necesita internet para buscar el producto.',
    limite: 'Demasiadas búsquedas seguidas. Espera un minuto y prueba otra vez.',
    'error-del-servicio': 'Open Food Facts no responde ahora. Prueba dentro de un rato.',
    'respuesta-no-valida': 'La respuesta no se entiende. Prueba otra vez o añade el producto a mano.',
  },
  incompleto: 'A este producto le faltan datos en Open Food Facts. Complétalos con el envase.',
  cifrasImposibles: 'Las cifras de este producto no pueden ser correctas. Cópialas del envase.',
  avisos: {
    'por-100-ml': 'Cifras por 100 ml. La app cuenta los mililitros como gramos: es una aproximación.',
    'kcal-de-kilojulios': 'La etiqueta solo daba kilojulios: las kcal están convertidas.',
    'cifras-aproximadas': 'Open Food Facts marca alguna cifra como aproximada.',
  },
  origenDeLosDatos: 'Datos de Open Food Facts, que rellenan voluntarios. Si algo no coincide con el envase, manda el envase.',
  alergenos: {
    titulo: 'Alérgenos',
    contiene: 'Contiene',
    trazas: 'Puede contener',
    otros: 'También declara',
    'ninguno-declarado': 'El producto no declara alérgenos. No es una garantía: compruébalo en el envase.',
    'sin-datos': 'No hay datos de alérgenos de este producto. Míralos en el envase.',
    recordatorio: 'Con una alergia, fíate siempre del envase.',
  },
} as const;

export const NOMBRE_DE_ALERGENO: Readonly<Record<Alergeno, string>> = {
  gluten: 'gluten',
  crustaceos: 'crustáceos',
  huevo: 'huevo',
  pescado: 'pescado',
  cacahuete: 'cacahuetes',
  soja: 'soja',
  leche: 'leche',
  'frutos-secos': 'frutos de cáscara',
  apio: 'apio',
  mostaza: 'mostaza',
  sesamo: 'sésamo',
  sulfitos: 'sulfitos',
  altramuces: 'altramuces',
  moluscos: 'moluscos',
};

export const NOMBRE_DE_DATO: Readonly<Record<DatoQueFalta, string>> = {
  nombre: 'el nombre',
  kcal: 'las calorías',
  proteina: 'la proteína',
  grasa: 'la grasa',
  carbohidratos: 'los carbohidratos',
};

/** Frase sobre alérgenos que acompaña SIEMPRE a un producto escaneado cuando no declara ninguno. */
export function fraseDeAlergenos(estado: Exclude<EstadoDeAlergenos, 'declarados'>): string {
  return TEXTOS_DE_ESCANER.alergenos[estado];
}
