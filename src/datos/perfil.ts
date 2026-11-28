/**
 * Perfil del propietario: todo lo que responde en el cuestionario inicial y puede
 * editar después. Es la entrada del motor. Se guarda solo en el dispositivo.
 */
import { z } from 'zod';
import type { DatosFisicos } from '../motor/tipos';
import { LIMITES } from '../motor/validacion';

export const NIVELES_ACTIVIDAD = ['sedentario', 'ligero', 'moderado', 'alto', 'muy-alto'] as const;
export const OBJETIVOS = ['perder-grasa', 'mantener', 'ganar-musculo'] as const;
export const DIETAS = ['omnivora', 'pescetariana', 'vegetariana', 'vegana'] as const;
export const PRESUPUESTOS = ['ajustado', 'medio', 'holgado'] as const;
export const EXPERIENCIAS = ['principiante', 'intermedio', 'avanzado'] as const;
export const LUGARES = ['gimnasio', 'casa', 'aire-libre'] as const;
export const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'] as const;

/** Los catorce alérgenos de declaración obligatoria en la Unión Europea (Reglamento 1169/2011, anexo II). */
export const ALERGENOS = [
  'gluten',
  'crustaceos',
  'huevo',
  'pescado',
  'cacahuete',
  'soja',
  'leche',
  'frutos-secos',
  'apio',
  'mostaza',
  'sesamo',
  'sulfitos',
  'altramuces',
  'moluscos',
] as const;

export type Dia = (typeof DIAS)[number];

function esFechaReal(texto: string): boolean {
  const [a, m, d] = texto.split('-').map(Number);
  if (a === undefined || m === undefined || d === undefined) return false;
  const fecha = new Date(Date.UTC(a, m - 1, d));
  return fecha.getUTCFullYear() === a && fecha.getUTCMonth() === m - 1 && fecha.getUTCDate() === d;
}

/** Fecha de calendario sin hora, en formato AAAA-MM-DD. */
export const esquemaFecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(esFechaReal, 'La fecha no existe');

/** Lista corta de textos elegidos o escritos por el usuario (alimentos, material, limitaciones…). */
const listaDeTextos = z.array(z.string().trim().min(1).max(60)).max(60);

const enRango = (campo: keyof typeof LIMITES) => z.number().min(LIMITES[campo].min).max(LIMITES[campo].max);

export const esquemaPerfil = z.object({
  nombre: z.string().trim().min(1).max(40),
  sexo: z.enum(['hombre', 'mujer']),
  fechaNacimiento: esquemaFecha,
  alturaCm: enRango('alturaCm'),
  pesoKg: enRango('pesoKg'),
  grasaPct: enRango('grasaPct').optional(),
  /** El porcentaje de grasa viene de una medición fiable (DEXA, plicometría hecha por un profesional…). */
  grasaFiable: z.boolean().optional(),
  actividad: z.enum(NIVELES_ACTIVIDAD),
  /** Enfermedad crónica, medicación o lesión seria: el motor trabaja en modo prudente y se recomienda un profesional. */
  saludDelicada: z.boolean(),
  /**
   * Embarazo, lactancia, enfermedad renal o trastorno de la conducta alimentaria:
   * la app no da cifras de dieta y deriva a un profesional. Es obligatorio preguntarlo.
   */
  requiereProfesional: z.boolean(),
  objetivo: z.object({
    tipo: z.enum(OBJETIVOS),
    pesoDeseadoKg: enRango('pesoKg').optional(),
    fechaLimite: esquemaFecha.optional(),
    /**
     * Día en que se fijó el objetivo con el peso de ese momento. El ritmo del plan se calcula
     * desde esta fecha hasta la fecha límite, para que no cambie solo cada día que pasa.
     */
    fechaInicio: esquemaFecha.optional(),
  }),
  comida: z.object({
    alergias: listaDeTextos,
    dieta: z.enum(DIETAS),
    comidasAlDia: z.number().int().min(2).max(6),
    gustan: listaDeTextos,
    noGustan: listaDeTextos,
    presupuesto: z.enum(PRESUPUESTOS),
    minutosDeCocina: z.number().int().min(5).max(120),
  }),
  entreno: z.object({
    experiencia: z.enum(EXPERIENCIAS),
    dias: z.array(z.enum(DIAS)).min(1).max(7),
    minutosPorSesion: z.number().int().min(15).max(180),
    lugar: z.enum(LUGARES),
    material: listaDeTextos,
    preferencias: listaDeTextos,
    limitaciones: listaDeTextos,
  }),
});

export type Perfil = z.infer<typeof esquemaPerfil>;

/** Años cumplidos en una fecha dada. Las dos fechas en formato AAAA-MM-DD. */
export function edadEnFecha(fechaNacimiento: string, hoy: string): number {
  const [an, mn, dn] = fechaNacimiento.split('-').map(Number);
  const [ah, mh, dh] = hoy.split('-').map(Number);
  if ([an, mn, dn, ah, mh, dh].some((n) => n === undefined || Number.isNaN(n))) {
    throw new RangeError('Fecha no válida');
  }
  const aunNoHaCumplido = mh! < mn! || (mh === mn && dh! < dn!);
  return ah! - an! - (aunNoHaCumplido ? 1 : 0);
}

/** Datos físicos que necesita el motor, con la edad calculada para el día indicado. */
export function datosFisicosDe(perfil: Perfil, hoy: string): DatosFisicos {
  return {
    sexo: perfil.sexo,
    edad: edadEnFecha(perfil.fechaNacimiento, hoy),
    pesoKg: perfil.pesoKg,
    alturaCm: perfil.alturaCm,
    ...(perfil.grasaPct !== undefined ? { grasaPct: perfil.grasaPct } : {}),
    ...(perfil.grasaFiable !== undefined ? { grasaMedidaFiable: perfil.grasaFiable } : {}),
  };
}
