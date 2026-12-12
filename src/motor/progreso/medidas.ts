/**
 * Medidas corporales con cinta métrica: validación de rangos y cambio entre dos fechas.
 *
 * Los rangos son un filtro de erratas (como `LIMITES` en validacion.ts): no dicen nada sobre
 * la salud. El motor no clasifica ninguna medida como buena o mala.
 */
import { diasEntre, exigirFecha, fechaValida } from './fechas';

export const MEDIDAS = ['cintura', 'cadera', 'pecho', 'brazo', 'muslo'] as const;
export type Medida = (typeof MEDIDAS)[number];

/** Límites de entrada, en cm. Filtro de erratas, sin base científica propia. */
export const LIMITES_DE_MEDIDA_CM: Record<Medida, { min: number; max: number }> = {
  cintura: { min: 40, max: 200 },
  cadera: { min: 50, max: 200 },
  pecho: { min: 50, max: 200 },
  brazo: { min: 15, max: 70 },
  muslo: { min: 25, max: 110 },
};

/**
 * Diferencia, en cm, por debajo de la cual un cambio puede ser solo cómo se colocó la cinta.
 * Criterio propio, sin fuente leída (docs/motor-progreso.md, apartado 12).
 */
export const MARGEN_DE_LA_CINTA_CM = 1;

/** Un día de medidas. Cada medida es opcional: se apunta lo que se haya medido. */
export type RegistroDeMedidas = { fecha: string } & Partial<Record<Medida, number>>;

export interface ErrorDeMedida {
  campo: Medida | 'fecha';
  motivo: 'no-es-un-numero' | 'por-debajo-del-minimo' | 'por-encima-del-maximo' | 'fecha-no-valida' | 'sin-medidas';
}

/** Lista de datos que no se pueden usar. Lista vacía: todo en rango. Un registro sin ninguna medida no vale. */
export function validarMedidas(registro: RegistroDeMedidas): ErrorDeMedida[] {
  const errores: ErrorDeMedida[] = [];
  if (!fechaValida(registro.fecha)) errores.push({ campo: 'fecha', motivo: 'fecha-no-valida' });
  let alguna = false;
  for (const campo of MEDIDAS) {
    const valor = registro[campo];
    if (valor === undefined) continue;
    alguna = true;
    const { min, max } = LIMITES_DE_MEDIDA_CM[campo];
    if (!Number.isFinite(valor)) errores.push({ campo, motivo: 'no-es-un-numero' });
    else if (valor < min) errores.push({ campo, motivo: 'por-debajo-del-minimo' });
    else if (valor > max) errores.push({ campo, motivo: 'por-encima-del-maximo' });
  }
  if (!alguna) errores.push({ campo: 'fecha', motivo: 'sin-medidas' });
  return errores;
}

export interface CambioDeMedida {
  /** Primera y última medición dentro del intervalo. */
  inicial: { fecha: string; cm: number };
  final: { fecha: string; cm: number };
  /** Final menos inicial: negativo si ha bajado. */
  cambioCm: number;
  cambioPct: number;
  dias: number;
  /** La diferencia cabe en el margen de la cinta: puede no ser un cambio real. */
  dentroDelMargen: boolean;
}

export type ResultadoDeMedidas =
  | { ok: true; cambios: Partial<Record<Medida, CambioDeMedida>>; descartados: RegistroDeMedidas[] }
  /** Ninguna medida tiene dos mediciones en días distintos dentro del intervalo. */
  | { ok: false; motivo: 'faltan-medidas'; descartados: RegistroDeMedidas[] }
  | { ok: false; motivo: 'intervalo-no-valido' };

/**
 * Cambio de cada medida entre `desde` y `hasta` (los dos incluidos): de la primera medición del
 * intervalo a la última. Los registros con algún dato fuera de rango se apartan enteros y se
 * devuelven en `descartados`. Si un día tiene varios registros de la misma medida, vale el último.
 */
export function cambioDeMedidas(registros: readonly RegistroDeMedidas[], desde: string, hasta: string): ResultadoDeMedidas {
  exigirFecha(desde);
  exigirFecha(hasta);
  if (diasEntre(desde, hasta) < 0) return { ok: false, motivo: 'intervalo-no-valido' };

  const descartados = registros.filter((r) => validarMedidas(r).length > 0);
  const validos = registros
    .filter((r) => validarMedidas(r).length === 0 && diasEntre(desde, r.fecha) >= 0 && diasEntre(r.fecha, hasta) >= 0)
    .map((r, orden) => ({ r, orden }))
    .sort((a, b) => (a.r.fecha === b.r.fecha ? a.orden - b.orden : a.r.fecha < b.r.fecha ? -1 : 1))
    .map(({ r }) => r);

  const cambios: Partial<Record<Medida, CambioDeMedida>> = {};
  for (const medida of MEDIDAS) {
    const porFecha = new Map<string, number>();
    for (const r of validos) {
      const cm = r[medida];
      if (cm !== undefined) porFecha.set(r.fecha, cm);
    }
    const serie = [...porFecha.entries()];
    const primero = serie[0];
    const ultimo = serie[serie.length - 1];
    if (primero === undefined || ultimo === undefined || serie.length < 2) continue;
    const cambioCm = ultimo[1] - primero[1];
    cambios[medida] = {
      inicial: { fecha: primero[0], cm: primero[1] },
      final: { fecha: ultimo[0], cm: ultimo[1] },
      cambioCm,
      cambioPct: (cambioCm / primero[1]) * 100,
      dias: diasEntre(primero[0], ultimo[0]),
      dentroDelMargen: Math.abs(cambioCm) <= MARGEN_DE_LA_CINTA_CM + 1e-9,
    };
  }
  if (Object.keys(cambios).length === 0) return { ok: false, motivo: 'faltan-medidas', descartados };
  return { ok: true, cambios, descartados };
}
