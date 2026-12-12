/**
 * Modelos y precios. Cada cifra lleva su fuente y la fecha en que se leyó (docs/ia.md,
 * apartado 2). Si un proveedor cambia precios, se cambia aquí y en ningún otro sitio.
 */
import type { Proveedor } from './tipos';

/** Día en que se leyeron las páginas oficiales de precios. */
export const FECHA_DE_PRECIOS = '2026-12-11';

export const FUENTE_DE_PRECIOS: Record<Proveedor, string> = {
  claude: 'https://platform.claude.com/docs/en/about-claude/pricing',
  gemini: 'https://ai.google.dev/gemini-api/docs/pricing',
};

/** Precios en dólares por millón de tokens. */
export interface Tarifa {
  entrada: number;
  salida: number;
  /** Entrada escrita en caché (Claude, caché de 5 minutos). Si no hay, se cobra como entrada. */
  escrituraDeCache: number;
  /** Entrada leída de caché. */
  lecturaDeCache: number;
}

export interface PrecioDeModelo {
  proveedor: Proveedor;
  tarifa: Tarifa;
  /**
   * Tarifa más cara que aplica el proveedor a la petición entera cuando su entrada pasa de
   * cierto número de tokens.
   */
  tramoLargo?: { desdeTokensDeEntrada: number; tarifa: Tarifa };
}

export type Uso = 'normal' | 'avanzado';

/**
 * Modelo de cada proveedor según el uso. `normal` es el más económico con buena calidad
 * (chat, foto del plato, resúmenes); `avanzado` es el de la consulta avanzada, que siempre
 * avisa del coste antes.
 */
export const MODELOS: Record<Proveedor, Record<Uso, string>> = {
  claude: { normal: 'claude-haiku-5-5', avanzado: 'claude-sonnet-5-5' },
  gemini: { normal: 'gemini-3.5-flash-lite', avanzado: 'gemini-4-hydrogen' },
};

export const PRECIOS: Record<string, PrecioDeModelo> = {
  // Claude Haiku 5.5: 0,10 / 0,50 $ hasta 100.000 tokens de entrada; 0,50 / 2,50 $ por encima.
  // Escritura de caché de 5 minutos: 1,25× la entrada. Lectura de caché: 0,1× la entrada.
  'claude-haiku-5-5': {
    proveedor: 'claude',
    tarifa: { entrada: 0.1, salida: 0.5, escrituraDeCache: 0.125, lecturaDeCache: 0.01 },
    tramoLargo: {
      desdeTokensDeEntrada: 100_000,
      tarifa: { entrada: 0.5, salida: 2.5, escrituraDeCache: 0.625, lecturaDeCache: 0.05 },
    },
  },
  // Claude Sonnet 5.5: 2 / 10 $. Escritura de caché de 5 minutos 2,50 $; lectura 0,10 $.
  'claude-sonnet-5-5': {
    proveedor: 'claude',
    tarifa: { entrada: 2, salida: 10, escrituraDeCache: 2.5, lecturaDeCache: 0.1 },
  },
  // Gemini 3.5 Flash-Lite, nivel de pago: 0,30 $ de entrada y 2,50 $ de salida (incluye el
  // razonamiento). La caché implícita tiene descuento, pero aquí se cuenta como entrada normal:
  // el contador nunca se queda corto.
  'gemini-3.5-flash-lite': {
    proveedor: 'gemini',
    tarifa: { entrada: 0.3, salida: 2.5, escrituraDeCache: 0.3, lecturaDeCache: 0.3 },
  },
  // Gemini 4 Hydrogen, nivel de pago: 1,50 $ de entrada y 7,50 $ de salida (incluye el razonamiento).
  'gemini-4-hydrogen': {
    proveedor: 'gemini',
    tarifa: { entrada: 1.5, salida: 7.5, escrituraDeCache: 1.5, lecturaDeCache: 1.5 },
  },
};

/** Tokens de salida que se dejan a cada tipo de petición. Acotan el coste máximo. */
export const MAXIMO_DE_SALIDA = {
  chat: 2048,
  foto: 2048,
  resumen: 1024,
  revision: 2048,
  avanzada: 8192,
} as const;
