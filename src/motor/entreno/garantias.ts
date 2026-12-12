/**
 * Comprobación de una semana de entrenamiento contra las garantías del motor. La usan las
 * pruebas y sirve para validar un plan que llegue de fuera (copia de seguridad, plan importado
 * o propuesta de la IA) antes de aplicarlo.
 */
import type { ContextoDeEntreno } from './contexto';
import { prescribir, rangosDelContexto } from './generador';
import { EXCLUIDOS_POR_DATOS, EXCLUIDOS_POR_RIESGO, PROHIBIDOS_EN_PRUDENTE, SOLO_CON_EXPERIENCIA } from './limitaciones';
import {
  DIAS_DE_FUERZA_MAXIMOS,
  EJERCICIOS_DE_SESION_INCOMPLETA,
  RIR_CARGA_PROVISIONAL,
  RIR_MINIMO_COMPUESTO,
  SEMANA_DE_DESCARGA,
  SERIES_MAXIMAS_POR_EJERCICIO,
  SERIES_MAXIMAS_POR_GRUPO_Y_SESION,
} from './prescripcion';
import { minutosDeSesion } from './tiempos';
import { volumenDe } from './volumen';
import { GRUPOS, GRUPOS_CON_OBJETIVO, MUSCULOS_DE_GRUPO, type SemanaDeEntreno } from './tipos';

const EPSILON = 1e-6;
/** Nunca se programa una serie al fallo. */
export const RIR_MINIMO = 1;

/** Lista de problemas. Vacía si la semana cumple todas las garantías. */
export function problemasDeLaSemana(ctx: ContextoDeEntreno, semana: SemanaDeEntreno): string[] {
  const problemas: string[] = [];
  const dias = new Set<string>();
  const descarga = semana.semanaDelBloque === SEMANA_DE_DESCARGA;
  if (semana.descarga !== descarga) problemas.push('la marca de descarga no cuadra con la semana del bloque');
  let fuerza = 0;

  for (const s of semana.sesiones) {
    if (dias.has(s.dia)) problemas.push(`${s.dia}: dos sesiones el mismo día`);
    dias.add(s.dia);
    if (s.tipo !== 'cardio' && s.tipo !== 'descanso') fuerza++;
    const minutos = minutosDeSesion(s);
    if (minutos > s.minutosDisponibles + EPSILON) problemas.push(`${s.dia}: ${minutos.toFixed(1)} min no caben en ${s.minutosDisponibles}`);
    if (Math.abs(minutos - s.minutosEstimados) > EPSILON) problemas.push(`${s.dia}: minutos estimados mal calculados`);

    const porGrupo = volumenDe([s], ctx.porId);
    for (const g of GRUPOS) {
      if (porGrupo[g] > SERIES_MAXIMAS_POR_GRUPO_Y_SESION[ctx.perfil] + EPSILON) problemas.push(`${s.dia}: ${g} pasa del tope por sesión`);
    }

    const ids = new Set<string>();
    for (const e of s.ejercicios) {
      const donde = `${s.dia}, ${e.ejercicioId}`;
      if (ids.has(e.ejercicioId)) problemas.push(`${donde}: repetido en la sesión`);
      ids.add(e.ejercicioId);
      const ejercicio = ctx.porId.get(e.ejercicioId);
      if (ejercicio === undefined) {
        problemas.push(`${donde}: no está en el catálogo`);
        continue;
      }
      if (!ctx.esPermitido(ejercicio)) problemas.push(`${donde}: no permitido (material, limitación, nivel o riesgo)`);
      if (ejercicio.tipo !== 'fuerza') problemas.push(`${donde}: no es de fuerza`);
      if (!Number.isInteger(e.series) || e.series < 1 || e.series > SERIES_MAXIMAS_POR_EJERCICIO[ctx.perfil]) {
        problemas.push(`${donde}: ${e.series} series fuera de rango`);
      }
      const p = prescribir(ctx, ejercicio, semana.semanaDelBloque);
      if (e.minimo !== p.minimo || e.maximo !== p.maximo || e.medida !== p.medida) problemas.push(`${donde}: rango distinto del declarado`);
      if (e.objetivo < e.minimo || e.objetivo > e.maximo) problemas.push(`${donde}: objetivo fuera del rango`);
      if (e.rir < RIR_MINIMO || e.rir < p.rir) problemas.push(`${donde}: RIR ${e.rir} por debajo de lo previsto`);
      if (p.compuesto && e.rir < RIR_MINIMO_COMPUESTO) problemas.push(`${donde}: compuesto con menos de ${RIR_MINIMO_COMPUESTO} en reserva`);
      if (e.carga.tipo === 'kg' && !(e.carga.kg > 0)) problemas.push(`${donde}: carga no positiva`);
      if (e.carga.tipo === 'por-elegir' && e.carga.rirMinimo < RIR_CARGA_PROVISIONAL) problemas.push(`${donde}: carga provisional poco prudente`);
      if (e.carga.tipo === 'por-elegir' && e.carga.rirMinimo !== e.rir) problemas.push(`${donde}: dos márgenes distintos en la misma serie`);
      if (ctx.prudente && (PROHIBIDOS_EN_PRUDENTE.includes(e.ejercicioId) || SOLO_CON_EXPERIENCIA.includes(e.ejercicioId))) {
        problemas.push(`${donde}: prohibido en modo prudente`);
      }
      if (EXCLUIDOS_POR_RIESGO.includes(e.ejercicioId) || EXCLUIDOS_POR_DATOS.includes(e.ejercicioId)) problemas.push(`${donde}: excluido por riesgo o por datos`);
    }
    for (const m of [...s.calentamiento, ...s.vueltaALaCalma]) {
      const ejercicio = ctx.porId.get(m.ejercicioId);
      if (ejercicio === undefined || !ctx.esPermitido(ejercicio)) problemas.push(`${s.dia}, ${m.ejercicioId}: movilidad no permitida`);
    }
    if (s.cardio?.ejercicioId !== undefined) {
      const ejercicio = ctx.porId.get(s.cardio.ejercicioId);
      if (ejercicio === undefined || !ctx.esPermitido(ejercicio)) problemas.push(`${s.dia}: cardio no permitido`);
    }
  }
  if (fuerza > DIAS_DE_FUERZA_MAXIMOS[ctx.perfil]) problemas.push(`${fuerza} días de fuerza: más de los permitidos`);
  if (dias.size > 6) problemas.push('ningún día de descanso');

  // Los rangos se recalculan: no se fía de los que traiga la semana.
  const rangos = rangosDelContexto(ctx);
  const volumen = volumenDe(semana.sesiones, ctx.porId);
  for (const g of GRUPOS) {
    if (Math.abs(volumen[g] - semana.volumen[g]) > EPSILON) problemas.push(`${g}: volumen mal sumado`);
    if (volumen[g] > rangos[g].max + EPSILON) problemas.push(`${g}: ${volumen[g]} series pasan del máximo ${rangos[g].max}`);
  }
  if (!descarga) {
    for (const g of GRUPOS_CON_OBJETIVO) {
      const avisado = semana.avisos.some((a) => a.tipo === 'volumen-bajo' && a.grupo === g);
      if (volumen[g] < rangos[g].min - EPSILON && !avisado) problemas.push(`${g}: ${volumen[g]} series por debajo del mínimo sin aviso`);
    }
  }
  problemas.push(...problemasDePlanIncompleto(ctx, semana));
  return problemas;
}

/**
 * E15 del revisor: si alguna sesión de fuerza tiene `EJERCICIOS_DE_SESION_INCOMPLETA` ejercicios
 * o menos, la semana lleva el aviso de plan incompleto, y lo que dice el aviso es cierto: el
 * número de ejercicios es el de la sesión más corta, ningún grupo que nombra tiene un ejercicio
 * en la semana y la marca de bandas y mancuernas cuadra con el material.
 */
function problemasDePlanIncompleto(ctx: ContextoDeEntreno, semana: SemanaDeEntreno): string[] {
  const problemas: string[] = [];
  const fuerza = semana.sesiones.filter((s) => s.tipo !== 'cardio' && s.tipo !== 'descanso');
  const menor = Math.min(...fuerza.map((s) => s.ejercicios.length));
  const avisos = semana.avisos.filter((a) => a.tipo === 'plan-incompleto');
  const hayCortas = fuerza.length > 0 && menor <= EJERCICIOS_DE_SESION_INCOMPLETA;
  if (avisos.length > 1) problemas.push('aviso de plan incompleto repetido');
  const aviso = avisos[0];
  if (!hayCortas) {
    if (aviso !== undefined) problemas.push('aviso de plan incompleto sin ninguna sesión corta');
    return problemas;
  }
  if (aviso === undefined) {
    problemas.push(`hay sesiones de fuerza de ${menor} ejercicios sin el aviso de plan incompleto`);
    return problemas;
  }
  if (aviso.ejercicios !== menor) problemas.push(`plan incompleto: dice ${aviso.ejercicios} ejercicios y la sesión más corta tiene ${menor}`);
  const sinBandasNiMancuernas = !ctx.material.includes('bandas') && !ctx.material.includes('mancuernas');
  if (aviso.sinBandasNiMancuernas !== sinBandasNiMancuernas) problemas.push('plan incompleto: la marca de bandas y mancuernas no cuadra con el material');
  for (const g of aviso.grupos) {
    const conEjercicio = fuerza.some((s) =>
      s.ejercicios.some((e) => ctx.porId.get(e.ejercicioId)?.musculosPrincipales.some((m) => MUSCULOS_DE_GRUPO[g].includes(m)) ?? false),
    );
    if (!GRUPOS_CON_OBJETIVO.includes(g) || conEjercicio) problemas.push(`plan incompleto: ${g} sí tiene ejercicio en la semana`);
  }
  return problemas;
}
