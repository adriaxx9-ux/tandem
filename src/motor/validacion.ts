/**
 * Límites de entrada del motor. La app está pensada para personas adultas:
 * fuera de estos rangos no se calcula nada y se pide revisar el dato.
 */
import type { DatosFisicos } from './tipos';

export const LIMITES = {
  edad: { min: 18, max: 90 },
  pesoKg: { min: 35, max: 300 },
  alturaCm: { min: 120, max: 230 },
  grasaPct: { min: 3, max: 60 },
} as const;

export type CampoFisico = keyof typeof LIMITES;

export interface ErrorDeDato {
  campo: CampoFisico;
  motivo: 'no-es-un-numero' | 'por-debajo-del-minimo' | 'por-encima-del-maximo';
}

function revisar(campo: CampoFisico, valor: number): ErrorDeDato | null {
  if (!Number.isFinite(valor)) return { campo, motivo: 'no-es-un-numero' };
  if (valor < LIMITES[campo].min) return { campo, motivo: 'por-debajo-del-minimo' };
  if (valor > LIMITES[campo].max) return { campo, motivo: 'por-encima-del-maximo' };
  return null;
}

/** Devuelve la lista de datos que no se pueden usar. Lista vacía: todo en rango. */
export function validarDatosFisicos(datos: DatosFisicos): ErrorDeDato[] {
  const errores: ErrorDeDato[] = [];
  const comprobaciones: Array<[CampoFisico, number | undefined]> = [
    ['edad', datos.edad],
    ['pesoKg', datos.pesoKg],
    ['alturaCm', datos.alturaCm],
    ['grasaPct', datos.grasaPct],
  ];
  for (const [campo, valor] of comprobaciones) {
    if (valor === undefined) continue;
    const error = revisar(campo, valor);
    if (error) errores.push(error);
  }
  return errores;
}

/** Corta el cálculo si algún dato está fuera de rango: el motor nunca calcula con datos imposibles. */
export function exigirDatosValidos(datos: DatosFisicos): void {
  const errores = validarDatosFisicos(datos);
  const primero = errores[0];
  if (primero) throw new RangeError(`Dato fuera de rango: ${primero.campo} (${primero.motivo})`);
}
