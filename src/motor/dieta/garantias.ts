/**
 * Comprobación de un día de dieta contra las garantías del motor. La usan las pruebas y
 * sirve para validar un plan que llegue de fuera (una copia de seguridad, un plan
 * importado o una propuesta de la IA) antes de aplicarlo.
 */
import type { ContextoDeDieta } from './generador';
import { CLAVES, fuera } from './tolerancia';
import { aporte, sumar, totalesDe } from './totales';
import type { DiaDeDieta, Totales } from './tipos';

const EPSILON = 1e-6;

function iguales(a: Totales, b: Totales): boolean {
  return CLAVES.every((k) => Math.abs(a[k] - b[k]) <= EPSILON * Math.max(1, Math.abs(b[k])));
}

/** Lista de problemas del día. Vacía si cumple todas las garantías. */
export function problemasDelDia(contexto: ContextoDeDieta, dia: DiaDeDieta): string[] {
  const problemas: string[] = [];
  const { despensa } = contexto;
  let hayRegistrado = false;
  dia.comidas.forEach((comida, m) => {
    for (const c of comida.componentes) {
      const donde = `${comida.momento} (${m}), ${c.alimentoId}`;
      const alimento = despensa.porId.get(c.alimentoId);
      if (alimento === undefined) {
        problemas.push(`${donde}: no está en el catálogo`);
        continue;
      }
      if (!iguales(c.aporte, aporte(alimento, c.gramos))) problemas.push(`${donde}: el aporte no cuadra con los gramos`);
      if (c.registrado) {
        hayRegistrado = true;
        continue;
      }
      if (!despensa.permitido(alimento)) problemas.push(`${donde}: no permitido (alergia, dieta o no le gusta)`);
      const candidato = despensa.ficha(c.alimentoId, c.papel, c.contexto);
      if (candidato === undefined) {
        problemas.push(`${donde}: no puede hacer de ${c.papel} en ${c.contexto}`);
        continue;
      }
      const { min, max, paso } = candidato.ficha;
      const enRejilla = Math.abs(((c.gramos - min) / paso) - Math.round((c.gramos - min) / paso)) < EPSILON;
      if (c.gramos < min - EPSILON || c.gramos > max + EPSILON || !enRejilla) {
        problemas.push(`${donde}: ${c.gramos} g fuera de ${min}-${max} en saltos de ${paso}`);
      }
    }
    if (!iguales(comida.totales, totalesDe(comida.componentes))) problemas.push(`${comida.momento} (${m}): totales mal sumados`);
  });
  if (!iguales(dia.totales, sumar(dia.comidas.map((c) => c.totales)))) problemas.push('totales del día mal sumados');
  if (!hayRegistrado) {
    for (const k of fuera(dia.totales, contexto.intervalos)) problemas.push(`día fuera de tolerancia en ${k}`);
  }
  return problemas;
}
