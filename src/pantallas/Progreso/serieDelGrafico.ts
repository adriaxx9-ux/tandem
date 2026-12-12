/**
 * Datos del gráfico de peso: qué pesajes y qué tendencia entran en el rango elegido y dónde van
 * las marcas de los ejes. Las cifras (peso de cada día y tendencia) son las de
 * `tendenciaDePeso`; aquí solo se recortan y se escalan para dibujarlas.
 * Código puro (sin React).
 */
import type { TendenciaDePeso } from '../../motor/progreso';
import { sumarDias } from '../../ui/fecha';

export type RangoDelGrafico = '4-semanas' | '3-meses' | '1-anio' | 'todo';

/** NUEVO: rótulos del control de rango (01-identidad-y-flujos.md, 6.4), pendientes del redactor. */
export const RANGOS: readonly { valor: RangoDelGrafico; etiqueta: string }[] = [
  { valor: '4-semanas', etiqueta: '4 semanas' },
  { valor: '3-meses', etiqueta: '3 meses' },
  { valor: '1-anio', etiqueta: '1 año' },
  { valor: 'todo', etiqueta: 'Todo' },
];

const DIAS_DEL_RANGO: Record<Exclude<RangoDelGrafico, 'todo'>, number> = {
  '4-semanas': 28,
  '3-meses': 91,
  '1-anio': 365,
};

/** Pasos posibles entre marcas del eje vertical, en kg. */
const PASOS_KG = [0.5, 1, 2, 5, 10, 20] as const;
/** Como máximo cuatro marcas en cada eje (02-interfaz.md, 6.9). */
const MARCAS_MAXIMAS = 4;

export interface PuntoDelGrafico {
  fecha: string;
  /** Media de los pesajes de ese día. */
  pesoKg: number;
  /** Peso de tendencia de ese día. */
  tendenciaKg: number;
}

export interface SerieDelGrafico {
  puntos: PuntoDelGrafico[];
  desde: string;
  hasta: string;
  minKg: number;
  maxKg: number;
  marcasKg: number[];
  marcasFecha: string[];
  /** La línea de objetivo, si hay peso deseado. */
  objetivoKg: number | null;
}

function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
}

/** Primer día del rango. En «Todo», el del primer pesaje. */
export function inicioDelRango(rango: RangoDelGrafico, hoy: string, primerPesaje: string): string {
  if (rango === 'todo') return primerPesaje;
  return sumarDias(hoy, -(DIAS_DEL_RANGO[rango] - 1));
}

/**
 * La serie del gráfico en el rango. `null` si no hay ningún pesaje en él. El eje vertical
 * incluye los pesajes, la tendencia y el objetivo, con marcas redondas (cada 0,5, 1, 2… kg).
 */
export function serieDelGrafico(
  tendencia: TendenciaDePeso,
  rango: RangoDelGrafico,
  hoy: string,
  objetivoKg: number | null,
): SerieDelGrafico | null {
  const primero = tendencia.puntos[0];
  if (primero === undefined) return null;
  const desde = inicioDelRango(rango, hoy, primero.fecha);
  const puntos = tendencia.puntos
    .filter((p) => p.fecha >= desde && p.fecha <= hoy)
    .map((p) => ({ fecha: p.fecha, pesoKg: p.pesoKg, tendenciaKg: p.tendenciaKg }));
  if (puntos.length === 0) return null;

  const valores = puntos.flatMap((p) => [p.pesoKg, p.tendenciaKg]);
  if (objetivoKg !== null) valores.push(objetivoKg);
  let bajo = Math.min(...valores);
  let alto = Math.max(...valores);
  const paso = PASOS_KG.find((p) => Math.ceil(alto / p) - Math.floor(bajo / p) <= MARCAS_MAXIMAS - 1) ?? PASOS_KG[PASOS_KG.length - 1]!;
  bajo = Math.floor(bajo / paso) * paso;
  alto = Math.ceil(alto / paso) * paso;
  if (alto === bajo) {
    bajo -= paso;
    alto += paso;
  }
  const marcasKg: number[] = [];
  for (let v = bajo; v <= alto + paso / 2; v += paso) marcasKg.push(Math.round(v * 10) / 10);

  const hasta = hoy;
  const total = Math.max(1, diasEntre(desde, hasta));
  const marcasFecha = [desde, sumarDias(desde, Math.round(total / 2)), hasta];

  return { puntos, desde, hasta, minKg: bajo, maxKg: alto, marcasKg, marcasFecha, objetivoKg };
}

/** Posición de una fecha entre `desde` (0) y `hasta` (1). */
export function posicionDeFecha(serie: Pick<SerieDelGrafico, 'desde' | 'hasta'>, fecha: string): number {
  const total = diasEntre(serie.desde, serie.hasta);
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, diasEntre(serie.desde, fecha) / total));
}

/** Posición de un peso entre `minKg` (0) y `maxKg` (1). */
export function posicionDePeso(serie: Pick<SerieDelGrafico, 'minKg' | 'maxKg'>, pesoKg: number): number {
  const total = serie.maxKg - serie.minKg;
  if (total <= 0) return 0.5;
  return Math.min(1, Math.max(0, (pesoKg - serie.minKg) / total));
}
