/**
 * Cumplimiento del día y resumen de la semana: lo comido, el agua y las sesiones frente al
 * objetivo. Solo cuenta y clasifica; no escribe mensajes ni reprocha nada.
 *
 * Dos decisiones de fondo (docs/motor-progreso.md, apartado 4):
 * - Un día solo se juzga si su registro está completo. Con media jornada apuntada, decir
 *   «has comido poco» sería falso.
 * - La semana no lleva ninguna cuenta de calorías «debidas» o «sobrantes»: lo que sobró o faltó
 *   un día no pasa al siguiente (docs/referencias.md, apartado 17, T4).
 */
import { ERROR_DEL_GASTO_PCT } from '../plan';
import { diasDeLaSemana, diasEntre, exigirFecha } from './fechas';
import { avance, MACROS, sesionPrevista, sumar, type Avance, type Cantidades, type DiaRegistrado, type Macro } from './tipos';

/**
 * Margen, en % del objetivo, dentro del cual un día cuenta como cumplido. Es el error del
 * propio gasto estimado («del 10 % o más», docs/referencias.md, apartados 1 y 16): hilar más
 * fino que el error del cálculo no tiene sentido.
 */
export const MARGEN_DE_CUMPLIMIENTO_PCT = ERROR_DEL_GASTO_PCT;

/** Días cerrados de una semana sin seguir el plan a partir de los cuales conviene replantearlo. Criterio propio. */
export const DIAS_FUERA_PARA_REPLANTEAR = 4;

/** Días de una semana por debajo del mínimo calórico a partir de los cuales se avisa. Criterio propio. */
export const DIAS_BAJO_EL_MINIMO_PARA_AVISAR = 2;

export type EstadoDeCalorias =
  /** No hay plan de dieta para ese día. */
  | 'sin-plan'
  /** El usuario dijo que ese día no seguía el plan. */
  | 'saltado'
  | 'sin-registro'
  /** Es hoy y aún quedan comidas por registrar. */
  | 'en-curso'
  /** El día ya pasó y quedaron comidas sin registrar: no se juzga. */
  | 'registro-incompleto'
  | 'dentro'
  | 'por-debajo'
  | 'por-encima'
  /** Registro completo y por debajo del mínimo calórico: conviene comer algo más (T4). */
  | 'bajo-el-minimo';

export type EstadoDeSesion = 'descanso' | 'pendiente' | 'hecha' | 'no-hecha';

export interface CumplimientoDelDia {
  fecha: string;
  /** El día ya ha terminado (es anterior a `hoy`). */
  cerrado: boolean;
  comidas: {
    previstas: number;
    /** Comidas del plan con registro, incluidas las saltadas. */
    registradas: number;
    saltadas: number;
    fuera: number;
    extras: number;
    /** Todas las comidas del plan tienen registro. */
    completo: boolean;
  };
  consumido: Cantidades;
  /** `null` si no hay plan de dieta. */
  kcal: Avance | null;
  proteinaG: Avance | null;
  grasaG: Avance | null;
  carbohidratosG: Avance | null;
  estadoDeCalorias: EstadoDeCalorias;
  /** Calorías que faltan para llegar al mínimo. 0 salvo con `bajo-el-minimo`. */
  faltanParaElMinimoKcal: number;
  /** Alguna cantidad es aproximada (estimación, foto del plato). */
  aproximado: boolean;
  /** Macros que faltan en alguna estimación: ahí lo consumido se queda corto. */
  macrosIncompletos: Macro[];
  agua: (Avance & { cumplida: boolean }) | null;
  sesion: EstadoDeSesion;
}

function validar(dia: DiaRegistrado): void {
  exigirFecha(dia.fecha);
  if (!Number.isInteger(dia.comidasPrevistas) || dia.comidasPrevistas < 0) throw new RangeError('El número de comidas previstas no es válido');
  if (!Number.isFinite(dia.aguaMl) || dia.aguaMl < 0) throw new RangeError('El agua registrada no es válida');
}

/** Margen para que los decimales del ordenador (110,00000000000001) no cambien un resultado exacto. */
const TOLERANCIA = 1e-9;

/** Dónde cae un porcentaje del objetivo de calorías respecto al margen de cumplimiento. */
export function dentroDelMargen(pct: number): 'dentro' | 'por-debajo' | 'por-encima' {
  if (pct < 100 - MARGEN_DE_CUMPLIMIENTO_PCT - TOLERANCIA) return 'por-debajo';
  if (pct > 100 + MARGEN_DE_CUMPLIMIENTO_PCT + TOLERANCIA) return 'por-encima';
  return 'dentro';
}

/** Cómo va (o cómo fue) un día frente a su objetivo. */
export function cumplimientoDelDia(dia: DiaRegistrado, hoy: string): CumplimientoDelDia {
  validar(dia);
  exigirFecha(hoy);
  const cerrado = diasEntre(dia.fecha, hoy) > 0;
  const cuenta = (estado: string): number => dia.comidas.filter((c) => c.estado === estado).length;
  // Comidas del plan con registro: cada posición cuenta una vez; lo que no encaja en el plan va con los extras.
  const posiciones = new Set<number>();
  let sinPosicion = 0;
  let extras = 0;
  for (const c of dia.comidas) {
    if (c.estado === 'extra') extras += 1;
    else if (c.comida === undefined || c.comida === null) sinPosicion += 1;
    else if (Number.isInteger(c.comida) && c.comida >= 0 && c.comida < dia.comidasPrevistas) posiciones.add(c.comida);
    else extras += 1;
  }
  const registradas = posiciones.size + sinPosicion;
  const completo = dia.comidasPrevistas > 0 && registradas >= dia.comidasPrevistas;
  const consumido = sumar(dia.comidas.map((c) => c.consumido));
  const { objetivo } = dia;

  let estadoDeCalorias: EstadoDeCalorias;
  if (objetivo === null) estadoDeCalorias = 'sin-plan';
  else if (dia.saltado === true) estadoDeCalorias = 'saltado';
  else if (dia.comidas.length === 0) estadoDeCalorias = cerrado ? 'sin-registro' : 'en-curso';
  else if (!completo) estadoDeCalorias = cerrado ? 'registro-incompleto' : 'en-curso';
  else if (consumido.kcal < objetivo.kcalMinimo - TOLERANCIA) estadoDeCalorias = 'bajo-el-minimo';
  else estadoDeCalorias = dentroDelMargen(avance(consumido.kcal, objetivo.kcal).pct);

  const aguaAvance = dia.aguaObjetivoMl === null ? null : avance(dia.aguaMl, dia.aguaObjetivoMl);
  let sesion: EstadoDeSesion;
  if (dia.sesion.hecha) sesion = 'hecha';
  // Un descanso por enfermedad, dolor o viaje es descanso, no una sesión sin hacer (P8).
  else if (!sesionPrevista(dia.sesion)) sesion = 'descanso';
  else sesion = cerrado ? 'no-hecha' : 'pendiente';

  return {
    fecha: dia.fecha,
    cerrado,
    comidas: { previstas: dia.comidasPrevistas, registradas, saltadas: cuenta('saltada'), fuera: cuenta('fuera'), extras, completo },
    consumido,
    kcal: objetivo === null ? null : avance(consumido.kcal, objetivo.kcal),
    proteinaG: objetivo === null ? null : avance(consumido.proteinaG, objetivo.proteinaG),
    grasaG: objetivo === null ? null : avance(consumido.grasaG, objetivo.grasaG),
    carbohidratosG: objetivo === null ? null : avance(consumido.carbohidratosG, objetivo.carbohidratosG),
    estadoDeCalorias,
    faltanParaElMinimoKcal: estadoDeCalorias === 'bajo-el-minimo' && objetivo !== null ? objetivo.kcalMinimo - consumido.kcal : 0,
    aproximado: dia.comidas.some((c) => c.aproximada === true),
    macrosIncompletos: MACROS.filter((m) => dia.comidas.some((c) => c.macrosDesconocidos?.includes(m) === true)),
    agua: aguaAvance === null ? null : { ...aguaAvance, cumplida: aguaAvance.pct >= 100 - MARGEN_DE_CUMPLIMIENTO_PCT - TOLERANCIA },
    sesion,
  };
}

/* --------------------------------------------------------------------------
   Resumen de la semana
   -------------------------------------------------------------------------- */

export type AvisoDeSemana =
  /** Varios días sin seguir el plan o sin registro: toca replantearlo y buscar la causa, sin reproches. */
  | 'varios-dias-sin-cumplir'
  /** Varios días por debajo del mínimo calórico: conviene comer más. */
  | 'dias-bajo-el-minimo';

export interface ResumenSemanal {
  /** Lunes y domingo de la semana. */
  desde: string;
  hasta: string;
  /** Los días de la semana hasta `hoy`, en orden. Los que no llegaron en la entrada salen sin registro. */
  dias: CumplimientoDelDia[];
  /** Días de la semana que ya han terminado. */
  diasCerrados: number;
  /** Días con alguna comida registrada. */
  diasConRegistro: number;
  /** Días con todas las comidas del plan registradas y no saltados: los únicos que se juzgan y entran en las medias. */
  diasCompletos: number;
  diasSaltados: number;
  /** Reparto de los días completos. */
  calorias: { dentro: number; porDebajo: number; porEncima: number; bajoElMinimo: number };
  /** Media diaria de lo consumido en los días completos. `null` si no hay ninguno. */
  mediaDiaria: Cantidades | null;
  /** Media de lo consumido frente a la media del objetivo de esos mismos días, en %. */
  pctMedio: Cantidades | null;
  agua: { diasConObjetivo: number; diasCumplidos: number; mediaMl: number | null };
  /** Sesiones previstas en toda la semana (también las de los días que faltan) y hechas hasta hoy. */
  sesiones: { previstas: number; hechas: number; pct: number | null };
  avisos: AvisoDeSemana[];
}

function diaVacio(fecha: string): DiaRegistrado {
  return { fecha, objetivo: null, comidasPrevistas: 0, comidas: [], aguaMl: 0, aguaObjetivoMl: null, sesion: { prevista: false, hecha: false } };
}

/**
 * Resumen de la semana (de lunes a domingo) de `fechaDeLaSemana`, hasta `hoy`. Conviene pasar
 * un `DiaRegistrado` por cada día, también de los vacíos, para que cuenten las sesiones
 * previstas y el agua. No hay ningún total de calorías acumuladas: es a propósito.
 */
export function resumenSemanal(dias: readonly DiaRegistrado[], fechaDeLaSemana: string, hoy: string): ResumenSemanal {
  exigirFecha(fechaDeLaSemana);
  exigirFecha(hoy);
  const semana = diasDeLaSemana(fechaDeLaSemana);
  const porFecha = new Map(dias.map((d) => [d.fecha, d]));
  const entradas = semana.filter((f) => diasEntre(f, hoy) >= 0).map((f) => porFecha.get(f) ?? diaVacio(f));
  const cumplimientos = entradas.map((d) => cumplimientoDelDia(d, hoy));

  const juzgados = cumplimientos.filter((c) => ['dentro', 'por-debajo', 'por-encima', 'bajo-el-minimo'].includes(c.estadoDeCalorias));
  const contar = (estado: string): number => juzgados.filter((c) => c.estadoDeCalorias === estado).length;
  const calorias = { dentro: contar('dentro'), porDebajo: contar('por-debajo'), porEncima: contar('por-encima'), bajoElMinimo: contar('bajo-el-minimo') };

  let mediaDiaria: Cantidades | null = null;
  let pctMedio: Cantidades | null = null;
  if (juzgados.length > 0) {
    const n = juzgados.length;
    const consumido = sumar(juzgados.map((c) => c.consumido));
    const objetivo = sumar(juzgados.map((c) => ({ kcal: c.kcal!.objetivo, proteinaG: c.proteinaG!.objetivo, grasaG: c.grasaG!.objetivo, carbohidratosG: c.carbohidratosG!.objetivo })));
    mediaDiaria = { kcal: consumido.kcal / n, proteinaG: consumido.proteinaG / n, grasaG: consumido.grasaG / n, carbohidratosG: consumido.carbohidratosG / n };
    pctMedio = {
      kcal: avance(consumido.kcal, objetivo.kcal).pct,
      proteinaG: avance(consumido.proteinaG, objetivo.proteinaG).pct,
      grasaG: avance(consumido.grasaG, objetivo.grasaG).pct,
      carbohidratosG: avance(consumido.carbohidratosG, objetivo.carbohidratosG).pct,
    };
  }

  // El agua de hoy no cuenta todavía: el día no ha terminado.
  const conAgua = cumplimientos.filter((c) => c.agua !== null && c.cerrado);
  // Las sesiones previstas son las de toda la semana, también las de los días que faltan.
  const deLaSemana = semana.map((f) => porFecha.get(f) ?? diaVacio(f));
  const previstas = deLaSemana.filter((d) => sesionPrevista(d.sesion)).length;
  const hechas = entradas.filter((d) => d.sesion.hecha).length;

  const cerrados = cumplimientos.filter((c) => c.cerrado);
  const fuera = cerrados.filter((c) => c.estadoDeCalorias !== 'dentro' && c.estadoDeCalorias !== 'sin-plan').length;
  const avisos: AvisoDeSemana[] = [];
  if (fuera >= DIAS_FUERA_PARA_REPLANTEAR) avisos.push('varios-dias-sin-cumplir');
  if (calorias.bajoElMinimo >= DIAS_BAJO_EL_MINIMO_PARA_AVISAR) avisos.push('dias-bajo-el-minimo');

  return {
    desde: semana[0]!,
    hasta: semana[6]!,
    dias: cumplimientos,
    diasCerrados: cerrados.length,
    diasConRegistro: cumplimientos.filter((c) => c.comidas.registradas + c.comidas.extras > 0).length,
    diasCompletos: juzgados.length,
    diasSaltados: cumplimientos.filter((c) => c.estadoDeCalorias === 'saltado').length,
    calorias,
    mediaDiaria,
    pctMedio,
    agua: {
      diasConObjetivo: conAgua.length,
      diasCumplidos: conAgua.filter((c) => c.agua!.cumplida).length,
      mediaMl: conAgua.length > 0 ? conAgua.reduce((s, c) => s + c.agua!.real, 0) / conAgua.length : null,
    },
    sesiones: { previstas, hechas, pct: previstas > 0 ? (hechas / previstas) * 100 : null },
    avisos,
  };
}
