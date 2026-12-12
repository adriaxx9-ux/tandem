/**
 * Revisión semanal en Progreso: cuándo toca, qué periodo revisa, cómo se escriben sus avisos y
 * qué se guarda al responderla. Las cifras y las decisiones son del motor de progreso
 * (`revisionSemanal`, `resumenDeHoy`); aquí solo se ordenan y se escriben.
 * Código puro (sin React ni base de datos).
 */
import type { Perfil } from '../../datos/perfil';
import { esquemaPerfil } from '../../datos/perfil';
import {
  DIAS_ENTRE_REVISIONES,
  ORDEN_DE_AVISOS_DE_REVISION,
  rellenarTexto,
  resumenDeHoy,
  textoDeAvisoDeRevision,
  TEXTOS_DE_SEGURIDAD,
} from '../../motor/progreso';
import type { AjusteDeRevision, AvisoDeRevision, IdDeAvisoDeRevision, ResultadoDeRevision, ResumenDeHoy } from '../../motor/progreso';
import type { Objetivo } from '../../motor/tipos';
import { sumarDias } from '../../ui/fecha';
import { formatearCifra } from '../../ui/formato';

/** La revisión semanal del plan base (calorías, macros y agua) es de Nuria. */
export const EXPERTO_DE_LA_REVISION = 'nuria' as const;
export const TIPO_DE_LA_REVISION = 'semanal' as const;

/** Periodo que se revisa: los siete días que acaban hoy. */
export function periodoDeRevision(hoy: string): { desde: string; hasta: string } {
  return { desde: sumarDias(hoy, -(DIAS_ENTRE_REVISIONES - 1)), hasta: hoy };
}

/**
 * Día de la última revisión semanal respondida, si es del objetivo actual. Si el objetivo se fijó
 * después (se repitió el cuestionario), cuenta desde ese día y no desde la revisión.
 */
export function ultimaRevisionQueCuenta(
  revisiones: readonly { experto: string; tipo: string; fecha: string }[],
  fechaInicio: string | undefined,
): string | undefined {
  const semanales = revisiones.filter((r) => r.experto === EXPERTO_DE_LA_REVISION && r.tipo === TIPO_DE_LA_REVISION);
  const ultima = semanales.reduce<string | undefined>((max, r) => (max === undefined || r.fecha > max ? r.fecha : max), undefined);
  if (ultima === undefined) return undefined;
  return fechaInicio !== undefined && fechaInicio > ultima ? undefined : ultima;
}

/**
 * Si toca la revisión y si antes hace falta un pesaje. La regla es la de `resumenDeHoy` (7 días
 * desde la última o desde el día en que se fijó el objetivo): se le pregunta a él para no
 * repetirla aquí.
 */
export function estadoDeLaRevision(entrada: {
  hoy: string;
  hayPlan: boolean;
  objetivo: Perfil['objetivo'];
  ultima: string | undefined;
  ultimoPesaje: string | undefined;
}): ResumenDeHoy['revision'] {
  const { hoy, hayPlan, objetivo, ultima, ultimoPesaje } = entrada;
  return resumenDeHoy({
    hoy,
    dieta: null,
    registrado: [],
    sesion: null,
    agua: { bebidoMl: 0, objetivoMl: null },
    objetivo: { tipo: objetivo.tipo, fechaLimite: objetivo.fechaLimite, fechaInicio: objetivo.fechaInicio },
    revision: { hayPlan, ultima, inicio: objetivo.fechaInicio, ultimoPesaje },
    copia: { cadaDias: 1 },
  }).revision;
}

/* --- Textos de los avisos --- */

/** Porcentaje del ritmo con coma decimal. Con dos decimales si con uno parecería no pasar del máximo. */
function pctDeRitmo(ritmo: number, maximo: number): string {
  const conUno = Math.round(ritmo * 10) / 10;
  return formatearCifra(ritmo, conUno <= maximo && ritmo > maximo ? 2 : 1);
}

function pctDeMaximo(maximo: number): string {
  return formatearCifra(maximo, Number.isInteger(maximo) ? 0 : 1);
}

/*
 * NUEVO (frontend, pendiente del redactor y del revisor científico): al ganar músculo los textos
 * del revisor para el ritmo excesivo no valen (`soloAlPerder`). Estas dos frases dicen lo mismo
 * en el sentido contrario, sin cifras nuevas.
 */
const RITMO_ALTO_AL_GANAR =
  'Estás ganando peso más deprisa de lo que la app admite ({ritmo} % por semana; el máximo es {máximo} %). Te proponemos comer algo menos: {kcal} kcal al día.';
const RITMO_ALTO_AL_GANAR_POR_CONFIRMAR = 'En estas dos semanas has ganado peso más deprisa de lo previsto. Seguimos mirando antes de cambiar el plan.';

/** Un aviso escrito. `grave`: pide comer más o consultar a un profesional (variante de seguridad). */
export interface FraseDeAviso {
  id: IdDeAvisoDeRevision;
  texto: string;
  grave: boolean;
}

function ordenar(avisos: readonly AvisoDeRevision[]): AvisoDeRevision[] {
  return [...avisos].sort((a, b) => ORDEN_DE_AVISOS_DE_REVISION.indexOf(a.id) - ORDEN_DE_AVISOS_DE_REVISION.indexOf(b.id));
}

/**
 * Los avisos de una revisión, en frases y en el orden del motor (primero lo que pide consultar a
 * un profesional). `kcalPropuesta`: las calorías de la propuesta, que van en el texto del ritmo
 * excesivo; si no hay propuesta, ese texto no se puede escribir y se usa el de «por confirmar».
 */
export function frasesDeAvisos(avisos: readonly AvisoDeRevision[], objetivo: Objetivo, kcalPropuesta: number | null): FraseDeAviso[] {
  const frases: FraseDeAviso[] = [];
  for (const aviso of ordenar(avisos)) {
    const grave = aviso.id !== 'sin-avance';
    if (aviso.id === 'ritmo-por-encima-del-maximo' || aviso.id === 'ritmo-rapido-por-confirmar') {
      const ritmo = pctDeRitmo(aviso.ritmoPctSemana, aviso.maximoPctSemana);
      const maximo = pctDeMaximo(aviso.maximoPctSemana);
      const conPropuesta = aviso.id === 'ritmo-por-encima-del-maximo' && kcalPropuesta !== null;
      if (objetivo === 'ganar-musculo') {
        const texto = conPropuesta
          ? RITMO_ALTO_AL_GANAR.replace('{ritmo}', ritmo).replace('{máximo}', maximo).replace('{kcal}', formatearCifra(Math.round(kcalPropuesta)))
          : RITMO_ALTO_AL_GANAR_POR_CONFIRMAR;
        frases.push({ id: aviso.id, texto, grave });
        continue;
      }
      const texto = conPropuesta
        ? rellenarTexto('ritmo-por-encima-del-maximo', { ritmo, máximo: maximo, kcal: formatearCifra(Math.round(kcalPropuesta)) })
        : rellenarTexto('ritmo-rapido-por-confirmar');
      frases.push({ id: aviso.id, texto, grave });
      continue;
    }
    if (aviso.id === 'perdida-no-buscada-acumulada') {
      const meses = `${formatearCifra(aviso.meses)} ${aviso.meses === 1 ? 'mes' : 'meses'}`;
      frases.push({ id: aviso.id, texto: rellenarTexto('perdida-no-buscada-acumulada', { pct: formatearCifra(aviso.pct), meses }), grave });
      continue;
    }
    frases.push({ id: aviso.id, texto: TEXTOS_DE_SEGURIDAD[textoDeAvisoDeRevision(aviso)].texto, grave });
  }
  return frases;
}

/* --- Lo que se guarda al responder --- */

/** Lo que se guarda en `detalle` para volver a enseñar los avisos tras responder (P9). */
export interface DetalleDeRevision {
  version: 1;
  objetivo: Objetivo;
  /** Calorías del plan antes y de la propuesta, redondeadas como se enseñaron. */
  kcalAntes: number | null;
  kcalPropuesta: number | null;
  resultado: 'propuesta' | 'sin-pesaje-reciente' | 'parada-de-seguridad';
  avisos: AvisoDeRevision[];
}

export type Respuesta = 'aceptada' | 'rechazada';

/** Lo que entra en `registrarRevision` (la capa de datos lo valida otra vez). */
export interface RevisionAGuardar {
  experto: typeof EXPERTO_DE_LA_REVISION;
  tipo: typeof TIPO_DE_LA_REVISION;
  desde: string;
  hasta: string;
  fecha: string;
  respondida: string;
  estado: Respuesta;
  avisos: IdDeAvisoDeRevision[];
  ajusteDePlan?: AjusteDeRevision;
  detalle: DetalleDeRevision;
}

/** Calorías de un plan tal como se enseñan (enteras). */
export function kcalALaVista(kcal: number): number {
  return Math.round(kcal);
}

/**
 * La fila que se guarda al responder. Los avisos van siempre, se acepte o se rechace (P9). Solo
 * una propuesta aceptada guarda el ajuste del plan. Una parada o la falta de pesaje no cambian
 * nada: se guardan como vistas («aceptada», sin ajuste) para que la revisión no se repita.
 */
export function revisionAGuardar(entrada: {
  resultado: ResultadoDeRevision;
  respuesta: Respuesta;
  objetivo: Objetivo;
  hoy: string;
  ahora: Date;
}): RevisionAGuardar {
  const { resultado, respuesta, objetivo, hoy, ahora } = entrada;
  const { desde, hasta } = periodoDeRevision(hoy);
  const avisos = ordenar(resultado.avisos);
  const antes = resultado.ok ? resultado.revision.antes : resultado.motivo === 'parada-de-seguridad' ? resultado.antes : null;
  const detalle: DetalleDeRevision = {
    version: 1,
    objetivo,
    kcalAntes: antes === null ? null : kcalALaVista(antes.calorias.kcalObjetivo),
    kcalPropuesta: resultado.ok ? kcalALaVista(resultado.revision.despues.calorias.kcalObjetivo) : null,
    resultado: resultado.ok ? 'propuesta' : resultado.motivo,
    avisos,
  };
  const aceptaUnaPropuesta = resultado.ok && respuesta === 'aceptada';
  return {
    experto: EXPERTO_DE_LA_REVISION,
    tipo: TIPO_DE_LA_REVISION,
    desde,
    hasta,
    fecha: hoy,
    respondida: ahora.toISOString(),
    estado: resultado.ok ? respuesta : 'aceptada',
    avisos: avisos.map((a) => a.id),
    ...(aceptaUnaPropuesta ? { ajusteDePlan: resultado.revision.ajuste } : {}),
    detalle,
  };
}

/* --- Leer lo guardado --- */

function esNumero(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor);
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/** Un aviso guardado, comprobado campo a campo. `null` si no se entiende: no se inventa nada. */
function avisoGuardado(valor: unknown): AvisoDeRevision | null {
  if (!esObjeto(valor)) return null;
  switch (valor['id']) {
    case 'ritmo-por-encima-del-maximo':
    case 'ritmo-rapido-por-confirmar':
      return esNumero(valor['ritmoPctSemana']) && esNumero(valor['maximoPctSemana'])
        ? { id: valor['id'], ritmoPctSemana: valor['ritmoPctSemana'], maximoPctSemana: valor['maximoPctSemana'] }
        : null;
    case 'sin-margen-para-aflojar':
      return { id: 'sin-margen-para-aflojar', repetido: valor['repetido'] === true };
    case 'sin-avance':
      return { id: 'sin-avance' };
    case 'perdida-no-buscada':
      return { id: 'perdida-no-buscada' };
    case 'perdida-no-buscada-acumulada': {
      const { pct, pesoDeReferenciaKg, desde, pesoActualKg, dias, meses } = valor;
      if (!esNumero(pct) || !esNumero(pesoDeReferenciaKg) || typeof desde !== 'string' || !esNumero(pesoActualKg) || !esNumero(dias) || !esNumero(meses)) return null;
      return { id: 'perdida-no-buscada-acumulada', pct, pesoDeReferenciaKg, desde, pesoActualKg, dias, meses };
    }
    default:
      return null;
  }
}

/** Lo que se guardó de una revisión, si se entiende. */
export function detalleGuardado(detalle: unknown): DetalleDeRevision | null {
  if (!esObjeto(detalle) || detalle['version'] !== 1) return null;
  const objetivo = detalle['objetivo'];
  if (objetivo !== 'perder-grasa' && objetivo !== 'mantener' && objetivo !== 'ganar-musculo') return null;
  const resultado = detalle['resultado'];
  if (resultado !== 'propuesta' && resultado !== 'sin-pesaje-reciente' && resultado !== 'parada-de-seguridad') return null;
  const avisos = Array.isArray(detalle['avisos']) ? detalle['avisos'].map(avisoGuardado).filter((a): a is AvisoDeRevision => a !== null) : [];
  const kcalAntes = detalle['kcalAntes'];
  const kcalPropuesta = detalle['kcalPropuesta'];
  return {
    version: 1,
    objetivo,
    kcalAntes: esNumero(kcalAntes) ? kcalAntes : null,
    kcalPropuesta: esNumero(kcalPropuesta) ? kcalPropuesta : null,
    resultado,
    avisos,
  };
}

/* --- Pasar a mantener --- */

/**
 * El perfil tras aceptar `objetivo-alcanzado` (docs/motor-progreso.md, apartado 14): objetivo de
 * mantener, fijado hoy y con el peso de la revisión. Sin peso deseado ni fecha límite, que ya no
 * tienen sentido. `null` si el resultado no pasa el esquema del perfil (no se guarda nada).
 */
export function perfilAlMantener(perfil: Perfil, hoy: string, pesoKg: number): Perfil | null {
  const nuevo: Perfil = { ...perfil, pesoKg, objetivo: { tipo: 'mantener', fechaInicio: hoy } };
  const comprobado = esquemaPerfil.safeParse(nuevo);
  return comprobado.success ? comprobado.data : null;
}
