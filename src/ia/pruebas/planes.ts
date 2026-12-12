/**
 * Planes de prueba hechos con los motores y los catálogos reales, para validar acciones y
 * construir el bloque de datos. Se generan una sola vez por archivo de pruebas.
 */
import datosDeAlimentos from '../../datos/alimentos/alimentos.json';
import { crearCatalogo as crearCatalogoDeAlimentos } from '../../datos/alimentos/base';
import datosDeEjercicios from '../../datos/ejercicios/ejercicios.json';
import { crearCatalogo as crearCatalogoDeEjercicios } from '../../datos/ejercicios/base';
import { generarSemana as generarSemanaDeDieta, objetivoDiarioDesdePlan, prepararDieta, type ContextoDeDieta, type DiaDeDieta } from '../../motor/dieta';
import { generarSemana as generarSemanaDeEntreno, prepararEntreno, type ContextoDeEntreno, type PreferenciasDeEntreno, type SemanaDeEntreno } from '../../motor/entreno';
import { calcularPlanBase, type EntradaDePlan, type PlanBase } from '../../motor/plan';
import type { EntornoDeAcciones } from '../acciones';
import type { DatosDelContexto } from '../expertos/contexto';

export const catalogoDeAlimentos = crearCatalogoDeAlimentos(datosDeAlimentos);
export const catalogoDeEjercicios = crearCatalogoDeEjercicios(datosDeEjercicios);

/** Lunes de la semana de prueba. El «hoy» de las pruebas (apoyo.ts) es su miércoles. */
export const LUNES = '2026-12-07';

export const ENTRADA_DE_PLAN: EntradaDePlan = {
  fisicos: { sexo: 'hombre', edad: 35, pesoKg: 80, alturaCm: 178 },
  actividad: 'moderado',
  objetivo: 'perder-grasa',
  saludDelicada: false,
  requiereProfesional: false,
};

export function planBase(entrada: EntradaDePlan = ENTRADA_DE_PLAN): PlanBase {
  const r = calcularPlanBase(entrada);
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
}

let dieta: { contexto: ContextoDeDieta; dias: DiaDeDieta[] } | undefined;

/** Una semana de dieta con fechas, generada con el plan base de `ENTRADA_DE_PLAN`. */
export function dietaDePrueba(): { contexto: ContextoDeDieta; dias: DiaDeDieta[] } {
  if (dieta !== undefined) return dieta;
  const preparada = prepararDieta({
    catalogo: catalogoDeAlimentos,
    preferencias: { alergias: [], dieta: 'omnivora', comidasAlDia: 4, gustan: [], noGustan: [], presupuesto: 'medio', minutosDeCocina: 30 },
    objetivo: objetivoDiarioDesdePlan(planBase(), 'hombre'),
  });
  if (!preparada.ok) throw new Error(preparada.motivo);
  const semana = generarSemanaDeDieta(preparada.contexto, { semilla: 3, fechaInicio: LUNES });
  if (!semana.ok) throw new Error(semana.motivo);
  dieta = { contexto: preparada.contexto, dias: semana.semana.dias };
  return dieta;
}

const PREFERENCIAS_DE_ENTRENO: PreferenciasDeEntreno = {
  experiencia: 'intermedio',
  dias: ['lun', 'mie', 'vie'],
  minutosPorSesion: 60,
  lugar: 'gimnasio',
  material: [],
  preferencias: [],
  limitaciones: [],
};

export function entrenoDePrueba(preferencias: Partial<PreferenciasDeEntreno> = {}): { contexto: ContextoDeEntreno; semana: SemanaDeEntreno } {
  const preparado = prepararEntreno({
    catalogo: catalogoDeEjercicios,
    preferencias: { ...PREFERENCIAS_DE_ENTRENO, ...preferencias },
    persona: { edad: 35, pesoKg: 80, saludDelicada: false, requiereProfesional: false },
  });
  if (!preparado.ok) throw new Error(preparado.motivo);
  const semana = generarSemanaDeEntreno(preparado.contexto, { semilla: 2, semanaDelBloque: 0, fechaLunes: LUNES });
  if (!semana.ok) throw new Error(semana.motivo);
  return { contexto: preparado.contexto, semana: semana.semana };
}

/** Entorno de validación con los tres planes. */
export function entornoDeAcciones(): Required<Pick<EntornoDeAcciones, 'dieta' | 'entreno' | 'plan'>> {
  const d = dietaDePrueba();
  return {
    dieta: { contexto: d.contexto, dias: d.dias, semilla: 11 },
    entreno: entrenoDePrueba(),
    plan: { entrada: ENTRADA_DE_PLAN },
  };
}

/** Datos para el bloque de contexto, como los prepararía la pantalla de Expertos. */
export function datosDePrueba(hoy: string): Omit<DatosDelContexto, 'notas' | 'resumen'> {
  const acciones = entornoDeAcciones();
  return {
    hoy,
    persona: { sexo: 'hombre', edad: 35, alturaCm: 178, pesoKg: 80, actividad: 'moderado', saludDelicada: false, requiereProfesional: false },
    objetivo: { tipo: 'perder-grasa', pesoDeseadoKg: 75 },
    comida: { dieta: 'omnivora', comidasAlDia: 4, minutosDeCocina: 30, alergias: [], gustan: ['pasta'], noGustan: ['brócoli'] },
    entreno: { experiencia: 'intermedio', dias: ['lun', 'mie', 'vie'], minutosPorSesion: 60, lugar: 'gimnasio', material: [], limitaciones: [] },
    plan: planBase(),
    dieta: acciones.dieta.dias,
    semana: acciones.entreno.semana,
    recientes: [
      { etiqueta: 'Peso de tendencia', valor: '79,4 kg' },
      { etiqueta: 'Sesiones hechas esta semana', valor: '1 de 3' },
    ],
  };
}
