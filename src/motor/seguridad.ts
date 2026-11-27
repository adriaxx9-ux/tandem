/**
 * Umbrales de peso bajo. Con peso bajo la app no planifica pérdidas, y con peso
 * muy bajo no planifica nada y deriva a un profesional. Fuente: clasificación del
 * IMC de la OMS (docs/referencias.md, apartado 11).
 */
import { imc } from './energia';

/** Por debajo de este IMC la OMS habla de peso bajo. */
export const IMC_PESO_BAJO = 18.5;

/** Por debajo de este IMC el riesgo para la salud está muy aumentado. */
export const IMC_PESO_MUY_BAJO = 16;

export type EstadoDePeso = 'muy-bajo' | 'bajo' | 'sin-peso-bajo';

export function estadoDePeso(pesoKg: number, alturaCm: number): EstadoDePeso {
  const valor = imc(pesoKg, alturaCm);
  if (valor < IMC_PESO_MUY_BAJO) return 'muy-bajo';
  if (valor < IMC_PESO_BAJO) return 'bajo';
  return 'sin-peso-bajo';
}

/** Peso, en kg, que corresponde a un IMC dado para una altura. */
export function pesoParaImc(valorImc: number, alturaCm: number): number {
  const alturaM = alturaCm / 100;
  return valorImc * alturaM * alturaM;
}
