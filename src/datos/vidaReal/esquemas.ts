/**
 * Vida real (versión 3 de la base): los días o temporadas en que el plan no se sigue tal cual
 * porque el usuario lo ha dicho («Hoy no sigo el plan», «Estoy de viaje», «Estoy enfermo»).
 * Diseño en docs/datos.md.
 *
 * Aquí solo se guarda QUÉ pasa y DE CUÁNDO A CUÁNDO. Qué se hace con ello (sesión reducida, dieta
 * sin déficit, racha en pausa) lo deciden los motores, con sus reglas revisadas.
 */
import { z } from 'zod';
import { esquemaFecha, esquemaInstante, esquemaJson, identificador } from '../comun';

/**
 * - `dia-saltado`: un día suelto en que no se sigue el plan. Es lo que el motor de progreso
 *   llama `saltado` (no se juzga ni entra en las medias).
 * - `viaje`: temporada fuera de casa, con fecha de vuelta.
 * - `enfermedad`: enfermedad o lesión; puede no saberse cuándo acaba.
 */
export const TIPOS_DE_VIDA_REAL = ['dia-saltado', 'viaje', 'enfermedad'] as const;
export type TipoDeVidaReal = (typeof TIPOS_DE_VIDA_REAL)[number];

const campos = z.object({
  tipo: z.enum(TIPOS_DE_VIDA_REAL),
  /** Primer día, incluido. */
  desde: esquemaFecha,
  /** Último día, incluido. `null`: sigue abierto, aún no se sabe cuándo acaba. */
  hasta: esquemaFecha.nullable(),
  /**
   * Lo demás que haya elegido el usuario y cuya forma define la pantalla (material disponible en
   * el viaje, cómo de serio es, las respuestas diarias a «¿Cómo sigues?»…). Aquí solo se
   * comprueba que es JSON y que no es desmesurado.
   */
  detalle: esquemaJson(5000).optional(),
  nota: z.string().trim().min(1).max(300).optional(),
  creado: esquemaInstante,
});

function problemaDeVidaReal(p: z.infer<typeof campos>): string | null {
  if (p.hasta !== null && p.hasta < p.desde) return 'Acaba antes de empezar';
  if (p.tipo === 'dia-saltado' && p.hasta !== p.desde) return 'Un día saltado empieza y acaba el mismo día';
  if (p.tipo === 'viaje' && p.hasta === null) return 'Un viaje lleva fecha de vuelta';
  return null;
}

export const esquemaVidaReal = campos.superRefine((p, ctx) => {
  const problema = problemaDeVidaReal(p);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export const esquemaFilaVidaReal = campos.extend({ id: identificador }).superRefine((p, ctx) => {
  const problema = problemaDeVidaReal(p);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export type VidaReal = z.infer<typeof esquemaVidaReal>;
export type FilaVidaReal = z.infer<typeof esquemaFilaVidaReal>;
