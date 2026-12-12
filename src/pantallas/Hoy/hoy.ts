/**
 * Lógica de la pantalla Hoy sin React: qué encabezado lleva el plan y qué avisos se enseñan.
 * Las decisiones son del motor de progreso (`planQueRige` y `resumenDeHoy`); aquí solo se
 * eligen los textos. Código puro.
 */
import { rellenarTexto, textoDeAvisoDePesaje } from '../../motor/progreso';
import type { AvisoDePesaje, PlanQueRige, ResumenDeHoy } from '../../motor/progreso';
import { T_HOY, textoDeCopia } from './textosDeHoy';

/** Encabezado del plan según el que rige hoy. Sin plan no hay encabezado (lo pone `ResumenDePlan`). */
export function tituloDelPlan(rige: Pick<PlanQueRige, 'estado'>, conAjuste: boolean): string | null {
  switch (rige.estado) {
    case 'vigente':
      return conAjuste ? T_HOY.planActual : T_HOY.planDePartida;
    case 'mantener-hasta-pesarse':
    case 'mantener-tras-parada':
      return T_HOY.planDeMantener;
    case 'sin-plan':
      return null;
  }
}

/** El texto del aviso de pesaje (P7), literal del revisor o provisional del motor. */
export function textoDelPesaje(aviso: AvisoDePesaje | null, hayPesajes = true): string | null {
  return aviso === null ? null : rellenarTexto(textoDeAvisoDePesaje(aviso, hayPesajes));
}

export type AccionDeNota = 'repetir' | 'revision' | 'copia';

export interface NotaDeHoy {
  id: 'parada' | 'revision' | 'copia';
  variante: 'seguridad' | 'neutra';
  titulo?: string;
  textos: string[];
  accion: AccionDeNota;
}

/**
 * Avisos de Hoy aparte del pesaje (que va con el botón de registrar peso) y de la vigencia del
 * objetivo (que enseña `ResumenDePlan`): la parada por IMC (P6), la revisión y la copia.
 */
export function notasDeHoy(rige: Pick<PlanQueRige, 'estado'>, resumen: Pick<ResumenDeHoy, 'avisos' | 'revision' | 'copia'>): NotaDeHoy[] {
  const notas: NotaDeHoy[] = [];
  if (rige.estado === 'mantener-tras-parada') {
    notas.push({
      id: 'parada',
      variante: 'seguridad',
      textos: [rellenarTexto('parada-imc-18-5'), rellenarTexto('parada-sin-volver-a-perder')],
      accion: 'repetir',
    });
  }
  if (resumen.avisos.includes('toca-revision')) {
    notas.push({ id: 'revision', variante: 'neutra', textos: [resumen.revision.faltaPesaje ? T_HOY.revisionFaltaPesaje : T_HOY.revisionToca], accion: 'revision' });
  }
  if (resumen.avisos.includes('toca-copia')) {
    const dias = resumen.copia.diasDesdeLaUltima;
    notas.push(
      dias === null
        ? { id: 'copia', variante: 'neutra', titulo: T_HOY.copiaNunca, textos: [T_HOY.copiaNuncaTexto], accion: 'copia' }
        : { id: 'copia', variante: 'neutra', titulo: T_HOY.copiaToca, textos: [textoDeCopia(dias)], accion: 'copia' },
    );
  }
  return notas;
}

/** Ajuste con el primer día en que vuelve a recordarse la copia tras pulsar «Recordar mañana». */
export const AJUSTE_RECORDAR_COPIA = 'hoy.recordarCopiaDesde';

/** ¿Se ha pedido no recordar la copia hasta otro día? */
export function copiaPospuesta(recordarDesde: unknown, hoy: string): boolean {
  return typeof recordarDesde === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(recordarDesde) && hoy < recordarDesde;
}

/**
 * Primer día con datos, para recordar la copia a quien nunca la ha hecho: el más antiguo entre el
 * día en que se fijó el objetivo, el primer pesaje y el último cambio del perfil.
 */
export function primerDato(candidatos: readonly (string | undefined)[]): string | undefined {
  return candidatos.filter((f): f is string => f !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(f)).sort()[0];
}
