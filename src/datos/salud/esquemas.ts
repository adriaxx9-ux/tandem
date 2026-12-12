/**
 * Salud (versión 3 de la base): lo importado de la app Salud del iPhone con los Atajos, un día
 * por fila. Quien lee el texto del atajo (src/salud/) lo interpreta y lo valida antes; aquí se
 * comprueba otra vez, con rangos, lo que se va a guardar. Diseño en docs/datos.md.
 */
import { z } from 'zod';
import { LIMITES } from '../../motor/validacion';
import { esquemaFecha, esquemaHora, esquemaInstante } from '../comun';

/** Un entrenamiento registrado en Salud (por un reloj o por otra app). */
export const esquemaEntrenamientoDeSalud = z.object({
  /** Hora de comienzo, la del reloj del iPhone. Con ella se reconoce el mismo entrenamiento en otra importación. */
  hora: esquemaHora.optional(),
  /** Tipo de actividad, tal como lo escribe Salud («Carrera», «Entrenamiento de fuerza»…). */
  tipo: z.string().trim().min(1).max(80),
  minutos: z.number().min(0).max(1440),
  kcal: z.number().min(0).max(20_000).optional(),
  distanciaKm: z.number().min(0).max(1000).optional(),
});

/** Lo que entra de un día al importar. Solo los datos que haya: cada uno es opcional. */
export const esquemaDiaDeSalud = z.object({
  fecha: esquemaFecha,
  /** Horas dormidas en la noche que acaba ese día (la del día en que uno se despierta). */
  suenoHoras: z.number().min(0).max(24).optional(),
  /**
   * La cifra de sueño es tiempo en la cama, no tiempo dormido (lo normal con el iPhone solo, sin
   * reloj): siempre es algo más que lo dormido. Va unida a `suenoHoras`. Quien use el sueño para
   * el chequeo de recuperación debe tenerlo en cuenta o decirlo.
   */
  suenoSoloEnCama: z.literal(true).optional(),
  /** Pulso en reposo, en latidos por minuto. */
  pulsoEnReposo: z.number().min(20).max(250).optional(),
  /** Calorías activas del día. */
  caloriasActivas: z.number().min(0).max(20_000).optional(),
  pasos: z.number().int().min(0).max(200_000).optional(),
  /** Peso de ese día en Salud. Mismos límites que el peso del perfil. */
  pesoKg: z.number().min(LIMITES.pesoKg.min).max(LIMITES.pesoKg.max).optional(),
  entrenamientos: z.array(esquemaEntrenamientoDeSalud).max(30).default([]),
});

/** Una fila de la tabla: el día, con lo acumulado de todas las importaciones. */
function problemaDeDia(d: { suenoHoras?: number | undefined; suenoSoloEnCama?: true | undefined }): string | null {
  return d.suenoSoloEnCama === true && d.suenoHoras === undefined ? 'La marca de «solo en la cama» no tiene sentido sin horas de sueño' : null;
}

export const esquemaFilaSaludDia = esquemaDiaDeSalud.extend({
  entrenamientos: z.array(esquemaEntrenamientoDeSalud).max(30),
  /** Última importación que cambió algo de este día. */
  importado: esquemaInstante,
}).superRefine((d, ctx) => {
  const problema = problemaDeDia(d);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

/** Días que se admiten en una sola importación (el atajo lee «los últimos días»). */
export const DIAS_MAXIMOS_POR_IMPORTACION = 400;

export const esquemaImportacionDeSalud = z
  .array(
    esquemaDiaDeSalud.superRefine((d, ctx) => {
      const problema = problemaDeDia(d);
      if (problema) ctx.addIssue({ code: 'custom', message: problema });
    }),
  )
  .max(DIAS_MAXIMOS_POR_IMPORTACION);

export type EntrenamientoDeSalud = z.infer<typeof esquemaEntrenamientoDeSalud>;
export type DiaDeSalud = z.input<typeof esquemaDiaDeSalud>;
export type FilaSaludDia = z.infer<typeof esquemaFilaSaludDia>;
