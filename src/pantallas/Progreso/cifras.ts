/**
 * Lectura de lo que se escribe en los campos de cifras (peso, medidas, calorías) y escritura de
 * pesos para la pantalla. Solo convierte texto en número y al revés: no calcula nada.
 */
import { formatearCifra } from '../../ui/formato';

export type CifraLeida = { ok: true; valor: number } | { ok: false; motivo: 'vacia' | 'no-es-cifra' | 'fuera-de-rango' };

/** Lee «80,5», «80.5» o «80» y comprueba que está entre `min` y `max`, ambos incluidos. */
export function leerCifra(texto: string, min: number, max: number): CifraLeida {
  const limpio = texto.trim().replace(/\s/g, '').replace(',', '.');
  if (limpio === '') return { ok: false, motivo: 'vacia' };
  if (!/^\d+(\.\d+)?$/.test(limpio)) return { ok: false, motivo: 'no-es-cifra' };
  const valor = Number(limpio);
  if (!Number.isFinite(valor) || valor < min || valor > max) return { ok: false, motivo: 'fuera-de-rango' };
  return { ok: true, valor };
}

/** Peso con un decimal y coma, sin unidad: «80,5». */
export function kg(valor: number): string {
  return formatearCifra(valor, 1);
}

/** Centímetros con un decimal: «84,0». */
export function cm(valor: number): string {
  return formatearCifra(valor, 1);
}

/** Litros con un decimal a partir de mililitros: «2,6». */
export function litros(ml: number): string {
  return formatearCifra(ml / 1000, 1);
}

/** La hora local en HH:MM. */
export function horaDe(ahora: Date): string {
  return `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
}

const FECHA_CORTA = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** «3 feb», para las marcas del gráfico. */
export function fechaCorta(fecha: string): string {
  return FECHA_CORTA.format(new Date(`${fecha}T00:00:00Z`)).replace('.', '');
}
