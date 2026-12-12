/**
 * Lo que hace falta para aplicar una propuesta ya validada por el motor: traducir su efecto a lo
 * que guarda la capa de datos. Código puro, sin React ni base de datos. No calcula cifras: compara
 * lo que devolvió el motor con el plan guardado para saber qué cambió.
 */
import type { Perfil } from '../../datos/perfil';
import type { AccionValidada, PropuestaGuardada } from '../../ia';
import type { CambioDeDieta } from '../../datos/registro/esquemas';
import type { DiaDeDieta } from '../../motor/dieta';
import type { Dia, SemanaDeEntreno, SesionDeEntreno } from '../../motor/entreno';
import type { PlanBase } from '../../motor/plan';
import type { Objetivo } from '../../motor/tipos';

export interface CambioDeComida {
  /** Posición de la comida en el día. */
  comida: number;
  cambio: CambioDeDieta['cambio'];
}

function mismaComida(a: DiaDeDieta['comidas'][number] | undefined, b: DiaDeDieta['comidas'][number] | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  if (a.momento !== b.momento || a.componentes.length !== b.componentes.length) return false;
  return a.componentes.every((c, i) => c.alimentoId === b.componentes[i]?.alimentoId && c.gramos === b.componentes[i]?.gramos);
}

/**
 * Qué comida cambió entre el día del plan y el que devolvió el motor, y cómo apuntarlo.
 * `semillaDelPlan`: la que se pasó al motor para pedir otra comida. `null` si no cambió
 * exactamente una comida o el cambio no se puede describir.
 */
export function cambioDeComidaEntre(
  tipo: 'cambiar-alimento' | 'cambiar-comida',
  antes: DiaDeDieta,
  despues: DiaDeDieta,
  semillaDelPlan: number,
): CambioDeComida | null {
  if (antes.comidas.length !== despues.comidas.length) return null;
  const distintas = antes.comidas.map((_, i) => i).filter((i) => !mismaComida(antes.comidas[i], despues.comidas[i]));
  const [comida] = distintas;
  if (comida === undefined || distintas.length !== 1) return null;
  if (tipo === 'cambiar-comida') return { comida, cambio: { tipo: 'comida', semilla: semillaDelPlan } };

  const previos = antes.comidas[comida]?.componentes ?? [];
  const nuevos = despues.comidas[comida]?.componentes ?? [];
  const idsNuevos = new Set(nuevos.map((c) => c.alimentoId));
  const idsPrevios = new Set(previos.map((c) => c.alimentoId));
  const quitados = previos.filter((c) => !idsNuevos.has(c.alimentoId));
  const puestos = nuevos.filter((c) => !idsPrevios.has(c.alimentoId));
  const [quitado] = quitados;
  const [puesto] = puestos;
  if (quitado === undefined || puesto === undefined || quitados.length !== 1 || puestos.length !== 1) return null;
  return {
    comida,
    cambio: { tipo: 'alimento', componente: previos.indexOf(quitado), alimentoAnterior: quitado.alimentoId, alimentoNuevo: puesto.alimentoId },
  };
}

export interface CambioDeEjercicio {
  dia: Dia;
  indice: number;
  nuevoId: string;
}

/** Qué ejercicio cambió en la sesión que devolvió el motor. `null` si no cambió exactamente uno. */
export function cambioDeEjercicioEn(semana: SemanaDeEntreno, nueva: SesionDeEntreno): CambioDeEjercicio | null {
  const actual = semana.sesiones.find((s) => s.dia === nueva.dia);
  if (actual === undefined || actual.ejercicios.length !== nueva.ejercicios.length) return null;
  const indices = actual.ejercicios.map((_, i) => i).filter((i) => actual.ejercicios[i]?.ejercicioId !== nueva.ejercicios[i]?.ejercicioId);
  const [indice] = indices;
  const nuevo = indice === undefined ? undefined : nueva.ejercicios[indice];
  if (indice === undefined || nuevo === undefined || indices.length !== 1) return null;
  return { dia: nueva.dia, indice, nuevoId: nuevo.ejercicioId };
}

/**
 * El perfil con otro objetivo. Si cambia de objetivo, el peso deseado y la fecha límite del
 * anterior dejan de valer y el plazo cuenta desde hoy (src/ia/acciones.ts, efecto `plan`).
 */
export function perfilConObjetivo(perfil: Perfil, objetivo: Objetivo, hoy: string): Perfil {
  if (objetivo === perfil.objetivo.tipo) return perfil;
  return { ...perfil, objetivo: { tipo: objetivo, fechaInicio: hoy } };
}

/**
 * ¿Da el perfil el mismo plan que enseñó la propuesta? El perfil no guarda un ritmo propio:
 * solo se aplica lo que, guardado en el perfil, da las mismas calorías que se enseñaron.
 */
export function mismoPlan(a: PlanBase, b: PlanBase): boolean {
  return Math.abs(a.calorias.kcalObjetivo - b.calorias.kcalObjetivo) < 0.5 && Math.abs(a.macros.proteinaG - b.macros.proteinaG) < 0.5;
}

/** Una propuesta validada tal como se guarda con el mensaje (sin el efecto: se recalcula al aceptar). */
export function propuestaGuardable(v: AccionValidada): PropuestaGuardada {
  if (v.estado === 'rechazada') return { estado: 'rechazada', explicacion: v.explicacion, ...(v.accion !== undefined ? { accion: v.accion } : {}) };
  return { estado: v.estado, resumen: v.resumen, accion: v.accion, ...(v.estado === 'corregida' ? { explicacion: v.explicacion } : {}) };
}

/** Clave de una propuesta dentro de la conversación: mensaje y posición. */
export function claveDePropuesta(indiceDeMensaje: number, indiceDePropuesta: number): string {
  return `${indiceDeMensaje}:${indiceDePropuesta}`;
}
