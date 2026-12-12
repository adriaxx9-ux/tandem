/**
 * Hoy: junta en un solo resultado lo que la pantalla Hoy debe enseñar. No calcula ninguna
 * cifra nueva: reúne las del plan y las de lo registrado, y decide qué toca.
 * Detalle en docs/motor-progreso.md, apartado 8.
 */
import { vigenciaDelObjetivo, type VigenciaDelObjetivo } from '../plazo';
import type { Objetivo } from '../tipos';
import { cumplimientoDelDia, type EstadoDeCalorias } from './cumplimiento';
import { diaDeLaSemana, diasEntre, exigirFecha } from './fechas';
import { DIAS_DE_PESAJE_RECIENTE } from './peso';
import { estadoDelPesaje, type AvisoDePesaje, type EstadoDelPesaje } from './salvaguardas';
import type { Avance, ComidaDelDia, Macro, ObjetivoDelDia } from './tipos';

/** Días entre una revisión y la siguiente. */
export const DIAS_ENTRE_REVISIONES = 7;

export interface EntradaDeHoy {
  hoy: string;
  /** El plan de dieta de hoy: su objetivo y sus comidas, en orden. `null` si no hay plan. */
  dieta: { objetivo: ObjetivoDelDia; comidas: readonly { momento: string; kcal: number }[] } | null;
  /** Lo registrado hoy, con la posición de cada comida en el plan (`null` en los extras). */
  registrado: readonly (ComidaDelDia & { comida: number | null })[];
  /** Si el usuario ha dicho que hoy no sigue el plan. */
  saltado?: boolean;
  /** La sesión prevista hoy, ya con los cambios de la vida real. `null`: hoy se descansa. */
  sesion: { tipo: string; minutos: number; hecha: boolean } | null;
  agua: {
    bebidoMl: number;
    /** Objetivo de un día de descanso y de un día con sesión (los da `calcularPlanBase`). `null` si no hay plan. */
    objetivoMl: { descanso: number; conEntreno: number } | null;
  };
  /** El objetivo del perfil, para `vigenciaDelObjetivo`. */
  objetivo: { tipo: Objetivo; fechaLimite?: string | undefined; fechaInicio?: string | undefined };
  revision: {
    /** Hay un plan que revisar (`calcularPlanBase` da plan). */
    hayPlan: boolean;
    /** Día de la última revisión aceptada o vista. */
    ultima?: string | undefined;
    /** Día en que se fijó el objetivo, si aún no ha habido ninguna revisión. */
    inicio?: string | undefined;
    ultimoPesaje?: string | undefined;
  };
  copia: {
    /** Día de la última copia de seguridad. */
    ultima?: string | undefined;
    /** Primer día con datos guardados, si nunca se ha hecho una copia. */
    primerDato?: string | undefined;
    /** Cada cuántos días se recuerda (`DIAS_ENTRE_COPIAS`, de la capa de datos). */
    cadaDias: number;
  };
}

export type AvisoDeHoy =
  /** Perdiendo, 14 días o más sin pesaje (aviso fijo) o 28 días o más (se enseña el plan de mantener) (P7). */
  | AvisoDePesaje
  /** Pasó la fecha deseada y las cifras siguen siendo las de entonces (F2). */
  | 'plazo-terminado'
  /** Objetivo sin fecha y con muchas semanas (F2). */
  | 'sin-plazo-y-muchas-semanas'
  /** Perfil anterior a la fecha de inicio (F4). */
  | 'sin-fecha-de-inicio'
  | 'toca-revision'
  | 'toca-copia';

export interface ResumenDeHoy {
  fecha: string;
  /** 0 = lunes … 6 = domingo. */
  diaDeLaSemana: number;
  /** `null` si no hay plan de dieta. */
  dieta: {
    /** La primera comida del plan sin registro. `null` si ya están todas. */
    siguienteComida: { posicion: number; momento: string; kcal: number } | null;
    comidasPrevistas: number;
    comidasRegistradas: number;
    kcal: Avance;
    proteinaG: Avance;
    grasaG: Avance;
    carbohidratosG: Avance;
    /** Objetivo menos consumido. Negativo si ya se ha pasado. */
    quedanKcal: number;
    estadoDeCalorias: EstadoDeCalorias;
    faltanParaElMinimoKcal: number;
    aproximado: boolean;
    macrosIncompletos: Macro[];
  } | null;
  sesion: { estado: 'descanso' } | { estado: 'pendiente' | 'hecha'; tipo: string; minutos: number };
  /** `null` si no hay objetivo de agua. */
  agua: { objetivoMl: number; bebidoMl: number; faltaMl: number; pct: number } | null;
  vigencia: VigenciaDelObjetivo;
  revision: {
    toca: boolean;
    diasDesdeLaUltima: number | null;
    /** Toca revisión y no hay un pesaje de esta semana: primero hay que pesarse. */
    faltaPesaje: boolean;
  };
  /** Días sin pesaje y su aviso (P7). El plan que hay que enseñar lo da `planQueRige`. */
  pesaje: EstadoDelPesaje;
  copia: { toca: boolean; diasDesdeLaUltima: number | null };
  /** Por orden de importancia: primero los de pesaje (P7). */
  avisos: AvisoDeHoy[];
}

function diasDesde(fecha: string | undefined, hoy: string): number | null {
  if (fecha === undefined) return null;
  exigirFecha(fecha);
  return diasEntre(fecha, hoy);
}

export function resumenDeHoy(entrada: EntradaDeHoy): ResumenDeHoy {
  const { hoy } = entrada;
  exigirFecha(hoy);
  if (!Number.isInteger(entrada.copia.cadaDias) || entrada.copia.cadaDias < 1) throw new RangeError('Los días entre copias deben ser un entero positivo');

  const haySesion = entrada.sesion !== null;
  const aguaObjetivoMl = entrada.agua.objetivoMl === null ? null : haySesion ? entrada.agua.objetivoMl.conEntreno : entrada.agua.objetivoMl.descanso;
  const dia = cumplimientoDelDia(
    {
      fecha: hoy,
      objetivo: entrada.dieta?.objetivo ?? null,
      comidasPrevistas: entrada.dieta?.comidas.length ?? 0,
      comidas: entrada.registrado,
      aguaMl: entrada.agua.bebidoMl,
      aguaObjetivoMl,
      sesion: { prevista: haySesion, hecha: entrada.sesion?.hecha === true },
      ...(entrada.saltado === true ? { saltado: true } : {}),
    },
    hoy,
  );

  let dieta: ResumenDeHoy['dieta'] = null;
  if (entrada.dieta !== null && dia.kcal !== null && dia.proteinaG !== null && dia.grasaG !== null && dia.carbohidratosG !== null) {
    const conRegistro = new Set(entrada.registrado.map((r) => r.comida));
    const posicion = entrada.dieta.comidas.findIndex((_, i) => !conRegistro.has(i));
    const siguiente = entrada.dieta.comidas[posicion];
    dieta = {
      siguienteComida: siguiente === undefined ? null : { posicion, momento: siguiente.momento, kcal: siguiente.kcal },
      comidasPrevistas: dia.comidas.previstas,
      comidasRegistradas: dia.comidas.registradas,
      kcal: dia.kcal,
      proteinaG: dia.proteinaG,
      grasaG: dia.grasaG,
      carbohidratosG: dia.carbohidratosG,
      quedanKcal: dia.kcal.objetivo - dia.kcal.real,
      estadoDeCalorias: dia.estadoDeCalorias,
      faltanParaElMinimoKcal: dia.faltanParaElMinimoKcal,
      aproximado: dia.aproximado,
      macrosIncompletos: dia.macrosIncompletos,
    };
  }

  const sesion: ResumenDeHoy['sesion'] =
    entrada.sesion === null
      ? { estado: 'descanso' }
      : { estado: entrada.sesion.hecha ? 'hecha' : 'pendiente', tipo: entrada.sesion.tipo, minutos: entrada.sesion.minutos };

  const agua = dia.agua === null ? null : { objetivoMl: dia.agua.objetivo, bebidoMl: dia.agua.real, faltaMl: Math.max(0, dia.agua.objetivo - dia.agua.real), pct: dia.agua.pct };

  const vigencia = vigenciaDelObjetivo(entrada.objetivo, hoy);

  // Sin ninguna fecha de referencia se revisa cuanto antes: es lo que pone el peso real en el plan (F3).
  const desdeLaRevision = diasDesde(entrada.revision.ultima ?? entrada.revision.inicio, hoy);
  const tocaRevision = entrada.revision.hayPlan && (desdeLaRevision === null || desdeLaRevision >= DIAS_ENTRE_REVISIONES);
  const desdeElPesaje = diasDesde(entrada.revision.ultimoPesaje, hoy);
  const faltaPesaje = tocaRevision && (desdeElPesaje === null || desdeElPesaje > DIAS_DE_PESAJE_RECIENTE || desdeElPesaje < 0);

  const desdeLaCopia = diasDesde(entrada.copia.ultima ?? entrada.copia.primerDato, hoy);
  const tocaCopia = desdeLaCopia !== null && desdeLaCopia >= entrada.copia.cadaDias;

  const pesaje = estadoDelPesaje({
    hoy,
    objetivo: entrada.objetivo.tipo,
    ultimoPesaje: entrada.revision.ultimoPesaje,
    inicioDelObjetivo: entrada.objetivo.fechaInicio,
  });

  const avisos: AvisoDeHoy[] = [];
  if (pesaje.aviso !== null) avisos.push(pesaje.aviso);
  if (vigencia.estado !== 'vigente') avisos.push(vigencia.estado);
  if (tocaRevision) avisos.push('toca-revision');
  if (tocaCopia) avisos.push('toca-copia');

  return {
    fecha: hoy,
    diaDeLaSemana: diaDeLaSemana(hoy),
    dieta,
    sesion,
    agua,
    vigencia,
    revision: { toca: tocaRevision, diasDesdeLaUltima: desdeLaRevision, faltaPesaje },
    pesaje,
    copia: { toca: tocaCopia, diasDesdeLaUltima: entrada.copia.ultima === undefined ? null : desdeLaCopia },
    avisos,
  };
}
