/**
 * Cuenta del volumen: series efectivas por grupo muscular. Una serie cuenta 1 para los grupos
 * de los músculos principales del ejercicio y 0,5 para los de los secundarios (recuento
 * fraccionado, docs/motor-entreno.md, apartado 6). Un grupo cuenta una sola vez por ejercicio.
 */
import { PESO_SECUNDARIO } from './prescripcion';
import { GRUPOS, MUSCULOS_DE_GRUPO, type EjercicioDelMotor, type GrupoMuscular, type SesionDeEntreno } from './tipos';

export function aporteDe(ejercicio: EjercicioDelMotor): Record<GrupoMuscular, number> {
  const aporte = {} as Record<GrupoMuscular, number>;
  for (const g of GRUPOS) {
    const musculos = MUSCULOS_DE_GRUPO[g];
    if (ejercicio.musculosPrincipales.some((m) => musculos.includes(m))) aporte[g] = 1;
    else if (ejercicio.musculosSecundarios.some((m) => musculos.includes(m))) aporte[g] = PESO_SECUNDARIO;
    else aporte[g] = 0;
  }
  return aporte;
}

export function volumenVacio(): Record<GrupoMuscular, number> {
  const v = {} as Record<GrupoMuscular, number>;
  for (const g of GRUPOS) v[g] = 0;
  return v;
}

/** Series efectivas por grupo de unas sesiones. Los ejercicios que no están en el catálogo no cuentan. */
export function volumenDe(
  sesiones: readonly Pick<SesionDeEntreno, 'ejercicios'>[],
  porId: ReadonlyMap<string, EjercicioDelMotor>,
): Record<GrupoMuscular, number> {
  const v = volumenVacio();
  for (const s of sesiones) {
    for (const e of s.ejercicios) {
      const ejercicio = porId.get(e.ejercicioId);
      if (ejercicio === undefined) continue;
      const aporte = aporteDe(ejercicio);
      for (const g of GRUPOS) v[g] += aporte[g] * e.series;
    }
  }
  return v;
}
