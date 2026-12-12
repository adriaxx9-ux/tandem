/**
 * Motor de progreso: punto de entrada. Diseño en docs/motor-progreso.md.
 *
 * Uso típico:
 *   const t = tendenciaDePeso(pesajes, hoy);                       // gráfico y peso de tendencia
 *   const r = ritmoDePeso(pesajes, hoy, { desde });                // ritmo real, o cuántos datos faltan
 *   const rev = revisionSemanal({ hoy, base, ajuste, pesajes, inicioDelObjetivo, avisosAnteriores });
 *   …enseñar rev.avisos siempre (P9); si rev.ok, rev.revision.antes y rev.revision.despues; al aceptar, guardar rev.revision.ajuste
 *   const rige = planQueRige({ hoy, base, ajuste: ajusteGuardado, pesajes, inicioDelObjetivo }); // el plan que se enseña (P6, P7)
 *   const hoyDia = resumenDeHoy({ … });
 *   const frase = rellenarTexto(textoDeAvisoDeRevision(aviso), { … });  // textos de seguridad del revisor
 */
export * from './tipos';
export { lunesDe, diasDeLaSemana } from './fechas';
export {
  pesosPorDia,
  tendenciaDePeso,
  ritmoDePeso,
  compararRitmo,
  ritmoMaximoAdmitidoPct,
  umbralDeRitmoExcesivoPct,
  pesosParaParadas,
  MARGEN_DEL_RITMO_PRUDENTE,
  VENTANA_DE_TENDENCIA_DIAS,
  PESAJES_MINIMOS_PARA_OPINAR,
  DIAS_MINIMOS_PARA_OPINAR,
  DIAS_DE_PESAJE_RECIENTE,
  VENTANA_CORTA_DIAS,
  RITMO_SIN_AVANCE_PCT,
  RITMO_ESTABLE_PCT,
  MARGEN_DEL_RITMO_PREVISTO,
  type Pesaje,
  type PesajeDescartado,
  type MotivoDeDescarte,
  type PesoDelDia,
  type PuntoDeTendencia,
  type TendenciaDePeso,
  type MetodoDeTendencia,
  type ResultadoDeTendencia,
  type RitmoDePeso,
  type ResultadoDeRitmo,
  type EstadoDeRitmo,
  type ComparacionDeRitmo,
  type PeticionDeComparacion,
  type PesoParaParadas,
} from './peso';
export {
  revisionSemanal,
  entradaVigente,
  RITMO_MINIMO_AL_AFLOJAR_PCT,
  PASO_DE_PESO_KG,
  DIAS_MINIMOS_PARA_CAMBIAR_EL_PLAN,
  CAMBIO_MINIMO_KCAL,
  CORTE_DE_PERDIDA_NO_BUSCADA_PCT,
  ORDEN_DE_AVISOS_DE_REVISION,
  type AjusteDeRevision,
  type EntradaDeRevision,
  type RevisionSemanal,
  type ResultadoDeRevision,
  type MotivoDeRevision,
  type AvisoDeRevision,
  type IdDeAvisoDeRevision,
} from './revision';
export {
  primeraParadaPorImc,
  perdidaNoBuscadaAcumulada,
  estadoDelPesaje,
  esParadaPorImc,
  PERDIDA_NO_BUSCADA_ACUMULADA_PCT,
  DIAS_DE_PERDIDA_ACUMULADA,
  DIAS_SIN_PESAJE_PARA_AVISAR,
  DIAS_SIN_PESAJE_PARA_MANTENER,
  type ParadaPorImc,
  type MotivoDeParadaPorImc,
  type PerdidaAcumulada,
  type EstadoDelPesaje,
  type AvisoDePesaje,
} from './salvaguardas';
export {
  planQueRige,
  type EntradaDePlanQueRige,
  type PlanQueRige,
  type EstadoDelPlanQueRige,
  type AvisoDelPlanQueRige,
} from './vigente';
export {
  TEXTOS_DE_SEGURIDAD,
  REGLAS_DE_LOS_TEXTOS,
  rellenarTexto,
  textoDeAvisoDeRevision,
  textoDeAvisoDePesaje,
  textoDeParada,
  type IdDeTexto,
  type TextoDeSeguridad,
  type OrigenDelTexto,
} from './textos';
export {
  cumplimientoDelDia,
  resumenSemanal,
  MARGEN_DE_CUMPLIMIENTO_PCT,
  DIAS_FUERA_PARA_REPLANTEAR,
  DIAS_BAJO_EL_MINIMO_PARA_AVISAR,
  type CumplimientoDelDia,
  type ResumenSemanal,
  type EstadoDeCalorias,
  type EstadoDeSesion,
  type AvisoDeSemana,
} from './cumplimiento';
export {
  rachaDeRegistro,
  rachaDeSemanas,
  diasConRegistroDe,
  semanasDeSesiones,
  DIAS_ENTRE_PERDONES,
  SEMANAS_ENTRE_PERDONES,
  type Racha,
  type SemanaDeSesiones,
} from './rachas';
export {
  validarMedidas,
  cambioDeMedidas,
  MEDIDAS,
  LIMITES_DE_MEDIDA_CM,
  MARGEN_DE_LA_CINTA_CM,
  type Medida,
  type RegistroDeMedidas,
  type ErrorDeMedida,
  type CambioDeMedida,
  type ResultadoDeMedidas,
} from './medidas';
export {
  diaTrasImprevisto,
  PARTE_MINIMA_DE_LO_PENDIENTE,
  PARTE_MAXIMA_DE_LO_PENDIENTE,
  type EntradaDeImprevisto,
  type DiaTrasImprevisto,
  type EstadoDelDiaPrevisto,
  type ResultadoDeImprevisto,
} from './vidaReal';
export { resumenDeHoy, DIAS_ENTRE_REVISIONES, type EntradaDeHoy, type ResumenDeHoy, type AvisoDeHoy } from './hoy';
