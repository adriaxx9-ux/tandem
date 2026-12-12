/**
 * Textos de Hoy que hablan de los planes de dieta y de entrenamiento. Solo los importan TuDia.tsx
 * y ComidaFuera.tsx, que se cargan aparte.
 *
 * NUEVO: pendientes del redactor, salvo los marcados «04», que salen tal cual de su guía. El
 * marcado «revisor» toca la salud: pendiente también del revisor científico.
 */
import { formatearCifra } from '../../ui/formato';

export const T_DIA = {
  tuDia: 'Tu día',
  siguienteComida: 'Siguiente comida',
  comidasHechas: 'Todas las comidas de hoy están registradas.',
  verEnDieta: 'Ver en Dieta',
  verEnEntreno: 'Ver en Entreno',
  descanso: 'Hoy, descanso.',
  sesionHecha: 'Sesión de hoy hecha.',

  heComidoFuera: 'He comido fuera', // 04
  queComida: '¿Qué comida has hecho fuera?',
  kcalAproximadas: 'Calorías aproximadas',
  kcalAyuda: 'Una estimación basta. Se apunta como aproximada.',
  kcalError: 'Escribe una cifra entre 0 y 5000.',
  elegirComida: 'Elige una comida.',
  verComoQueda: 'Ver cómo queda el día',
  apuntar: 'Apuntar',
  cancelar: 'Cancelar', // 04
  mananaIgual: 'Mañana, tu plan de siempre.',
  bajoElMinimo: 'Con lo que queda del plan, hoy no llegarías al mínimo de seguridad. No quites nada de lo que queda: si puedes, come algo más.', // revisor
} as const;

/** «Te quedan 1200 kcal hoy», con ≈ si algo es aproximado. */
export function textoDeQuedan(kcal: number, aproximado: boolean): string {
  return `Te quedan ${aproximado ? '≈ ' : ''}${formatearCifra(Math.round(kcal))} kcal hoy.`;
}

export function textoDeSesion(nombre: string, minutos: number): string {
  return `Sesión de hoy: ${nombre}, unos ${formatearCifra(Math.round(minutos))} min.`;
}

export function textoDeAgua(faltaMl: number, objetivoMl: number): string {
  if (faltaMl <= 0) return 'Agua del día cumplida.';
  return `Agua: te faltan ${formatearCifra(faltaMl / 1000, 1)} L de ${formatearCifra(objetivoMl / 1000, 1)} L.`;
}

export function textoParaLoPendiente(kcal: number): string {
  return `Para lo que queda de hoy, unas ${formatearCifra(Math.round(kcal))} kcal.`;
}
