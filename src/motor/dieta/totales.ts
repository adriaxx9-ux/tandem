/** Sumas de calorías y macros. Las calorías salen del campo `kcal` de la base, nunca de 4-4-9. */
import type { AlimentoDelMotor, Componente, Totales } from './tipos';

export const CERO: Totales = Object.freeze({ kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 });

export function aporte(alimento: AlimentoDelMotor, gramos: number): Totales {
  const f = gramos / 100;
  return {
    kcal: alimento.kcal * f,
    proteinaG: alimento.proteinaG * f,
    grasaG: alimento.grasaG * f,
    carbohidratosG: alimento.carbohidratosG * f,
  };
}

export function sumar(lista: readonly Totales[]): Totales {
  const total = { ...CERO };
  for (const t of lista) {
    total.kcal += t.kcal;
    total.proteinaG += t.proteinaG;
    total.grasaG += t.grasaG;
    total.carbohidratosG += t.carbohidratosG;
  }
  return total;
}

export function restar(a: Totales, b: Totales): Totales {
  return {
    kcal: a.kcal - b.kcal,
    proteinaG: a.proteinaG - b.proteinaG,
    grasaG: a.grasaG - b.grasaG,
    carbohidratosG: a.carbohidratosG - b.carbohidratosG,
  };
}

export function escalar(t: Totales, factor: number): Totales {
  return {
    kcal: t.kcal * factor,
    proteinaG: t.proteinaG * factor,
    grasaG: t.grasaG * factor,
    carbohidratosG: t.carbohidratosG * factor,
  };
}

export function totalesDe(componentes: readonly Componente[]): Totales {
  return sumar(componentes.map((c) => c.aporte));
}
