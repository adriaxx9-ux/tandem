/**
 * Texto que la app entrega al atajo «Tandem guardar en Salud» para que lo guarde en Salud.
 * Código puro.
 *
 * Es un objeto JSON de una línea con claves cortas y fijas, porque la app Atajos sabe leer JSON
 * sin más («Obtener diccionario de la entrada») y el usuario tiene que escribir cada clave a
 * mano una sola vez al montar el atajo:
 *
 *   {"tandem":1,"peso":72.4,"agua":500,"entreno":48,"kcal":310}
 *
 * - `peso`: kilos. `agua`: mililitros que AÑADIR (Salud suma cada envío). `entreno`: minutos
 *   del entrenamiento terminado. `kcal`: calorías activas de ese entrenamiento (opcional).
 * - Solo van las claves que hay que guardar: el atajo comprueba una a una si están.
 * - Los decimales van con punto, como manda JSON; el atajo los entiende en cualquier idioma.
 *
 * Salud no sabe si un dato ya se le envió: quien llame debe recordar qué ha mandado para no
 * duplicarlo (sobre todo el agua).
 */
import { LIMITES } from '../motor/validacion';
import type { Rango } from './numeros';

export const VERSION_DEL_ENVIO = 1;

export interface EnvioASalud {
  /** Peso en kilos. */
  pesoKg?: number;
  /** Agua que añadir a la de hoy, en mililitros. */
  aguaMl?: number;
  /** Entrenamiento terminado: duración y, si el motor las ha calculado, calorías activas. */
  entreno?: { minutos: number; kcal?: number };
}

export type CampoDeEnvio = 'peso' | 'agua' | 'entreno' | 'kcal';

export type ResultadoDeEnvio =
  | { ok: true; texto: string; campos: CampoDeEnvio[] }
  | { ok: false; motivo: 'vacio' }
  | { ok: false; motivo: 'datos-no-validos'; campos: CampoDeEnvio[] };

/** Límites para no mandar a Salud un dato imposible. No son recomendaciones. */
export const RANGO_DE_ENVIO: Readonly<Record<CampoDeEnvio, Rango>> = {
  peso: LIMITES.pesoKg,
  agua: { min: 1, max: 5000 },
  entreno: { min: 1, max: 600 },
  kcal: { min: 1, max: 5000 },
};

function valido(valor: number, campo: CampoDeEnvio): boolean {
  const rango = RANGO_DE_ENVIO[campo];
  return Number.isFinite(valor) && valor >= rango.min && valor <= rango.max;
}

/** Compone el texto para el atajo. No compone nada si algún dato es imposible. */
export function prepararEnvioASalud(envio: EnvioASalud): ResultadoDeEnvio {
  const datos: Partial<Record<CampoDeEnvio, number>> = {};
  const malos: CampoDeEnvio[] = [];
  const anotar = (campo: CampoDeEnvio, valor: number | undefined, decimales: number) => {
    if (valor === undefined) return;
    const factor = 10 ** decimales;
    const redondeado = Math.round(valor * factor) / factor;
    if (valido(redondeado, campo)) datos[campo] = redondeado;
    else malos.push(campo);
  };

  anotar('peso', envio.pesoKg, 2);
  anotar('agua', envio.aguaMl, 0);
  anotar('entreno', envio.entreno?.minutos, 0);
  anotar('kcal', envio.entreno?.kcal, 0);

  if (malos.length > 0) return { ok: false, motivo: 'datos-no-validos', campos: malos };
  const campos = (Object.keys(datos) as CampoDeEnvio[]).filter((campo) => datos[campo] !== undefined);
  if (campos.length === 0) return { ok: false, motivo: 'vacio' };

  return { ok: true, texto: JSON.stringify({ tandem: VERSION_DEL_ENVIO, ...datos }), campos };
}

/**
 * Enlace que abre la app Atajos y ejecuta un atajo por su nombre, con un texto de entrada si se
 * da. Formato documentado por Apple («Ejecutar un atajo desde una URL», guía de Atajos):
 * shortcuts://run-shortcut?name=[nombre]&input=text&text=[texto]
 */
export function enlaceDelAtajo(nombre: string, texto?: string): string {
  const base = `shortcuts://run-shortcut?name=${encodeURIComponent(nombre)}`;
  return texto === undefined ? base : `${base}&input=text&text=${encodeURIComponent(texto)}`;
}
