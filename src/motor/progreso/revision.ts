/**
 * Revisión semanal: propone el plan recalculado con el peso de tendencia.
 *
 * Reglas que no se rompen:
 * - Toda cifra del plan sale de `calcularPlanBase` (docs/referencias.md, apartado 15, N2, y
 *   apartado 19, F3). Esta función solo decide qué peso y qué ritmo le pide; así saltan sus
 *   paradas de seguridad (IMC 18,5 y 16, mínimos de calorías, `requiereProfesional`).
 * - Las paradas por IMC se comprueban con el menor entre la tendencia y la mediana de la última
 *   semana (P1) y no se deshacen solas (P6).
 * - Si el ritmo real supera el máximo, avisa; solo afloja con 21 días de datos (P2, N3). Nunca
 *   aprieta más allá del ritmo del perfil: lo único que puede hacer es deshacer un afloje anterior.
 * - Con pérdida no buscada no baja las calorías (P5). Un cambio de menos de 50 kcal no se
 *   presenta como cambio (RP1).
 * - No compensa: no mira lo comido ni lo que falta para la fecha deseada (apartado 17, T4).
 * - Es una propuesta: devuelve el antes, el después y el motivo, y el usuario decide. Los avisos
 *   van aparte, para que sigan a la vista aunque rechace la propuesta (P9).
 *
 * Detalle en docs/motor-progreso.md, apartados 3 y 14.
 */
import { fechaValida } from '../entreno/fechas';
import { RITMO_SEMANAL_PCT } from '../objetivo';
import { calcularPlanBase, ritmoPrudente, type EntradaDePlan, type MotivoSinPlan, type PlanBase } from '../plan';
import type { Objetivo } from '../tipos';
import { diasEntre } from './fechas';
import {
  compararRitmo,
  DIAS_DE_PESAJE_RECIENTE,
  pesosParaParadas,
  RITMO_ESTABLE_PCT,
  ritmoDePeso,
  umbralDeRitmoExcesivoPct,
  type ComparacionDeRitmo,
  type Pesaje,
  type ResultadoDeRitmo,
} from './peso';
import {
  conPeso,
  entradaDeMantener,
  esParadaPorImc,
  perdidaNoBuscadaAcumuladaEn,
  primeraParadaPorImcEn,
  type PerdidaAcumulada,
} from './salvaguardas';

/**
 * Ritmo más bajo que se pide al aflojar, en % del peso por semana. `calcularPlanBase` no admite
 * un ritmo de 0, y cambiar el objetivo a «mantener» bajaría la proteína justo cuando se está
 * perdiendo deprisa. Con 80 kg son unas 44 kcal al día de déficit: en la práctica, mantenimiento.
 */
export const RITMO_MINIMO_AL_AFLOJAR_PCT = 0.05;

/** El peso de tendencia se redondea a este paso, que es lo que marca una báscula. */
export const PASO_DE_PESO_KG = 0.1;

/**
 * Días que deben separar el primer pesaje del último para que el ritmo cambie el plan (aflojar o
 * deshacer un afloje). Entre 14 y 20 días solo hay aviso (P2, criterio del revisor): con 14 días
 * había un 6-20 % de falsos avisos, y al empezar una dieta parte de lo perdido es agua.
 */
export const DIAS_MINIMOS_PARA_CAMBIAR_EL_PLAN = 21;

/**
 * Un cambio de calorías menor que este no se presenta como cambio de plan: el plan sigue igual
 * (RP1). Es un 2 % del gasto, muy por debajo de su error (10 %).
 */
export const CAMBIO_MINIMO_KCAL = 50;

/**
 * Pérdida semanal, en % del peso, a partir de la cual se avisa de `perdida-no-buscada` al
 * mantener y al ganar músculo (P5: el mismo corte en los dos; el 0,1 % estaba dentro del ruido).
 */
export const CORTE_DE_PERDIDA_NO_BUSCADA_PCT = RITMO_ESTABLE_PCT;

const TOLERANCIA = 1e-9;

/** Lo que se guarda de una revisión aceptada. Con esto y el perfil se rehace el plan vigente. */
export interface AjusteDeRevision {
  /** Día en que se aceptó. */
  fecha: string;
  /** Peso con el que se calcula el plan (el de tendencia, salvo que el plan siguiera igual). */
  pesoKg: number;
  /** Ritmo pedido tras aflojar, en % por semana. Si falta, el del perfil. */
  ritmoPctSemana?: number;
  /** Día de la última revisión que cambió el ritmo. El ritmo real se mide desde ese día. */
  ritmoDesde?: string;
}

/**
 * La entrada del plan vigente: la del perfil con el peso y el ritmo de la última revisión
 * aceptada. El ritmo de una revisión nunca es más rápido que el del perfil.
 * Si el perfil cambia (se repite el cuestionario), el ajuste guardado ya no vale: se descarta.
 * Para enseñar el plan del día, mejor `planQueRige`, que aplica además P6 y P7.
 */
export function entradaVigente(base: EntradaDePlan, ajuste?: AjusteDeRevision): EntradaDePlan {
  if (ajuste === undefined) return base;
  const entrada: EntradaDePlan = conPeso(base, ajuste.pesoKg);
  const aflojado = ritmoDelAjuste(ajuste);
  if (aflojado !== undefined && base.objetivo !== 'mantener') {
    const delPerfil = base.ritmoPctSemana ?? RITMO_SEMANAL_PCT[base.objetivo].porDefecto;
    entrada.ritmoPctSemana = Math.min(aflojado, delPerfil);
  }
  return entrada;
}

/** El ritmo guardado en un ajuste. Un valor imposible (0, negativo, no numérico) se lee como el más flojo, que es el lado prudente. */
function ritmoDelAjuste(ajuste: AjusteDeRevision | undefined): number | undefined {
  const ritmo = ajuste?.ritmoPctSemana;
  if (ritmo === undefined) return undefined;
  return Number.isFinite(ritmo) ? Math.max(ritmo, RITMO_MINIMO_AL_AFLOJAR_PCT) : RITMO_MINIMO_AL_AFLOJAR_PCT;
}

export interface EntradaDeRevision {
  hoy: string;
  /**
   * La entrada del perfil tal como la prepara `planDePerfil` hoy: edad de hoy, peso del perfil
   * y el ritmo fijado el día del cuestionario, sin ajustes de revisiones.
   */
  base: EntradaDePlan;
  /** La última revisión aceptada, si la hay. */
  ajuste?: AjusteDeRevision;
  pesajes: readonly Pesaje[];
  /**
   * Día en que se fijó el objetivo (`perfil.objetivo.fechaInicio`). Los pesajes anteriores no
   * cuentan para el ritmo ni para la parada que no se deshace (P6), y es el comienzo del
   * periodo de la pérdida acumulada (P4) si es de hace menos de 6 meses.
   */
  inicioDelObjetivo?: string;
  /**
   * Identificadores de los avisos de la revisión anterior, aceptada o rechazada (P9):
   * `sin-margen-para-aflojar` dos revisiones seguidas lleva texto de consulta.
   */
  avisosAnteriores?: readonly IdDeAvisoDeRevision[];
}

export type MotivoDeRevision =
  /** Solo cambia el peso con el que se calcula. */
  | 'peso-actualizado'
  /** El plan sigue igual: ver `planSigueIgual`. */
  | 'sin-cambios'
  /** Se pierde o se gana más deprisa que el máximo admitido: se afloja. */
  | 'ritmo-por-encima-del-maximo'
  /** Tras un afloje el peso se ha frenado: se vuelve hacia el ritmo del perfil, sin pasarlo. */
  | 'ritmo-recuperado'
  /** Se ha llegado al peso deseado: se propone mantener. */
  | 'objetivo-alcanzado';

/**
 * Avisos de la revisión, con lo que hace falta para su texto (src/motor/progreso/textos.ts).
 * Van aparte de la propuesta: siguen a la vista aunque el usuario la rechace (P9).
 */
export type AvisoDeRevision =
  /** Se pierde (o se gana) más deprisa que el máximo, con 21 días de datos: se propone comer más (o, al ganar, menos) (N3). */
  | { id: 'ritmo-por-encima-del-maximo'; ritmoPctSemana: number; maximoPctSemana: number }
  /** Lo mismo con 14 a 20 días de datos: solo aviso, sin cambio de plan (P2). */
  | { id: 'ritmo-rapido-por-confirmar'; ritmoPctSemana: number; maximoPctSemana: number }
  /** Sigue por encima del máximo y el plan ya no puede aflojar más. `repetido`: también en la revisión anterior (P9, texto de consulta). */
  | { id: 'sin-margen-para-aflojar'; repetido: boolean }
  /** No se avanza o se va en sentido contrario. La revisión no aprieta: se busca la causa, sin reproches. */
  | { id: 'sin-avance' }
  /** Se pierde más de un 0,25 % por semana sin que sea el objetivo (al mantener o al ganar músculo) (P5). */
  | { id: 'perdida-no-buscada' }
  /** Un 5 % o más del peso perdido en unos 6 meses sin buscarlo: texto de consulta médica (P4). */
  | ({ id: 'perdida-no-buscada-acumulada' } & PerdidaAcumulada);

export type IdDeAvisoDeRevision = AvisoDeRevision['id'];

/** Orden de los avisos: primero lo que pide consultar a un profesional. */
export const ORDEN_DE_AVISOS_DE_REVISION: readonly IdDeAvisoDeRevision[] = [
  'perdida-no-buscada-acumulada',
  'sin-margen-para-aflojar',
  'ritmo-por-encima-del-maximo',
  'ritmo-rapido-por-confirmar',
  'perdida-no-buscada',
  'sin-avance',
];

export interface RevisionSemanal {
  fecha: string;
  /** Peso de tendencia del último pesaje, redondeado a 100 g. */
  pesoDeTendenciaKg: number;
  /** Peso con el que se han comprobado las paradas: el menor entre la tendencia y la mediana de la última semana (P1). */
  pesoParaParadasKg: number;
  /** Peso del plan vigente. */
  pesoAnteriorKg: number;
  ritmo: ResultadoDeRitmo;
  /** `null` si aún no hay datos para opinar sobre el ritmo. */
  comparacion: ComparacionDeRitmo | null;
  /**
   * Ritmo que se espera en la realidad, en % del peso por semana. Tras un afloje no coincide
   * con `despues.calorias.ritmoPctSemana`, que es el ritmo teórico del plan: la pantalla debe
   * enseñar este, como «lo que se espera» y nunca como promesa.
   */
  ritmoPrevistoPctSemana: number;
  motivo: MotivoDeRevision;
  /**
   * Por qué el plan sigue igual aunque el peso haya cambiado: el cambio no llegaba a 50 kcal
   * (RP1) o habría bajado las calorías con una pérdida no buscada (P5). `null` si cambia.
   */
  planSigueIgual: 'cambio-pequeno' | 'perdida-no-buscada' | null;
  /** El plan vigente. `null` si con los datos de hoy ya no se podía calcular. */
  antes: PlanBase | null;
  despues: PlanBase;
  /** La entrada con la que se ha calculado `despues`. */
  entradaDespues: EntradaDePlan;
  /** Objetivo de la propuesta. Solo cambia (a «mantener») al llegar al peso deseado. */
  objetivoDespues: Objetivo;
  /** Lo que hay que guardar si el usuario acepta. */
  ajuste: AjusteDeRevision;
  /** Después menos antes. `null` si no hay antes. */
  cambios: { kcal: number; proteinaG: number; grasaG: number; carbohidratosG: number; aguaMl: number } | null;
  /** Cambia alguna cifra que el usuario ve (calorías enteras, gramos o agua). */
  hayCambios: boolean;
}

export type ResultadoDeRevision =
  | { ok: true; revision: RevisionSemanal; avisos: AvisoDeRevision[] }
  /** No hay un pesaje de esta semana: primero hay que pesarse. */
  | { ok: false; motivo: 'sin-pesaje-reciente'; ultimoPesaje: string | null; avisos: AvisoDeRevision[] }
  /**
   * Parada de seguridad: con el peso para las paradas (P1), `calcularPlanBase` no da plan, o ya
   * dio una parada por IMC desde que se fijó el objetivo (P6). El plan vigente deja de valer.
   * `mantener` es el plan de mantenimiento que sí se puede ofrecer (por ejemplo, al llegar a
   * IMC 18,5 perdiendo), calculado con la tendencia, o `null` si tampoco lo hay.
   */
  | {
      ok: false;
      motivo: 'parada-de-seguridad';
      parada: MotivoSinPlan;
      /** Día desde el que rige la parada. En una parada por IMC, el primero en que saltó: para volver a perder hay que repetir el cuestionario (P6). */
      desde: string;
      pesoDeTendenciaKg: number;
      pesoParaParadasKg: number;
      antes: PlanBase | null;
      mantener: { entrada: EntradaDePlan; plan: PlanBase } | null;
      avisos: AvisoDeRevision[];
    };

/** Ritmo teórico de un plan en el sentido del objetivo, en % del peso por semana. Negativo si las calorías van al revés (déficit no viable). */
function ritmoDirigido(plan: PlanBase, objetivo: Exclude<Objetivo, 'mantener'>, pesoKg: number): number {
  const sentido = objetivo === 'perder-grasa' ? -1 : 1;
  return ((sentido * plan.calorias.kgPorSemana) / pesoKg) * 100;
}

function alcanzado(objetivo: Objetivo, pesoKg: number, pesoDeseadoKg: number | undefined): boolean {
  if (objetivo === 'mantener' || pesoDeseadoKg === undefined) return false;
  return objetivo === 'perder-grasa' ? pesoKg <= pesoDeseadoKg + TOLERANCIA : pesoKg >= pesoDeseadoKg - TOLERANCIA;
}

/** Redondea un peso al paso de la báscula (`PASO_DE_PESO_KG`). */
export function redondearPeso(kg: number): number {
  // Se divide en vez de multiplicar por 0,1 para no dejar decimales del ordenador (79,4 y no 79,4000000001).
  return Math.round(kg / PASO_DE_PESO_KG) / Math.round(1 / PASO_DE_PESO_KG);
}

function ultimaFecha(a: string | undefined, b: string | undefined): string | undefined {
  if (a === undefined) return b;
  if (b === undefined) return a;
  return a > b ? a : b;
}

function ordenar(avisos: readonly AvisoDeRevision[]): AvisoDeRevision[] {
  return [...avisos].sort((a, b) => ORDEN_DE_AVISOS_DE_REVISION.indexOf(a.id) - ORDEN_DE_AVISOS_DE_REVISION.indexOf(b.id));
}

const FRENADO: readonly ComparacionDeRitmo['estado'][] = ['mas-lento-de-lo-previsto', 'sin-avance', 'en-sentido-contrario'];

export function revisionSemanal(entrada: EntradaDeRevision): ResultadoDeRevision {
  const { hoy, base, ajuste, pesajes, inicioDelObjetivo } = entrada;
  if (!fechaValida(hoy)) throw new RangeError(`Fecha no válida: ${hoy}`);

  const serie = pesosParaParadas(pesajes, hoy);
  const ultimo = serie[serie.length - 1];
  if (ultimo === undefined) return { ok: false, motivo: 'sin-pesaje-reciente', ultimoPesaje: null, avisos: [] };
  if (diasEntre(ultimo.fecha, hoy) > DIAS_DE_PESAJE_RECIENTE) {
    return { ok: false, motivo: 'sin-pesaje-reciente', ultimoPesaje: ultimo.fecha, avisos: [] };
  }
  const pesoKg = redondearPeso(ultimo.tendenciaKg);
  const pesoParaParadasKg = ultimo.pesoKg;

  const vigente = entradaVigente(base, ajuste);
  const planVigente = calcularPlanBase(vigente);
  const antes = planVigente.ok ? planVigente.plan : null;
  const baseHoy = conPeso(base, pesoKg);

  const avisos: AvisoDeRevision[] = [];
  // P4: al mantener o al ganar, un 5 % o más perdido en unos 6 meses.
  const acumulada = perdidaNoBuscadaAcumuladaEn(base, serie, hoy, inicioDelObjetivo);
  if (acumulada !== null) avisos.push({ id: 'perdida-no-buscada-acumulada', ...acumulada });

  const parada = (motivo: MotivoSinPlan, desde: string): ResultadoDeRevision => {
    // El mantenimiento se ofrece si las paradas lo permiten con el peso para las paradas (P1), y se calcula con la tendencia.
    const controlDeMantener = calcularPlanBase(entradaDeMantener(conPeso(base, pesoParaParadasKg)));
    const e = entradaDeMantener(baseHoy);
    const m = controlDeMantener.ok ? calcularPlanBase(e) : controlDeMantener;
    return {
      ok: false,
      motivo: 'parada-de-seguridad',
      parada: motivo,
      desde,
      pesoDeTendenciaKg: pesoKg,
      pesoParaParadasKg,
      antes,
      mantener: m.ok ? { entrada: e, plan: m.plan } : null,
      avisos: ordenar(avisos),
    };
  };

  // Paradas: con el peso para las paradas (P1), y la que ya saltó desde que se fijó el objetivo (P6).
  const anterior = primeraParadaPorImcEn(base, serie, inicioDelObjetivo);
  const control = calcularPlanBase(conPeso(base, pesoParaParadasKg));
  if (!control.ok) return parada(control.motivo, esParadaPorImc(control.motivo) && anterior !== null ? anterior.fecha : hoy);
  if (anterior !== null) return parada('perder-con-peso-bajo', anterior.fecha);
  const planBase = calcularPlanBase(baseHoy);
  if (!planBase.ok) return parada(planBase.motivo, hoy);

  const desde = ultimaFecha(ajuste?.ritmoDesde, inicioDelObjetivo);
  const ritmo = ritmoDePeso(pesajes, hoy, { desde });
  // P2: el ritmo solo cambia el plan con 21 días entre el primer pesaje y el último.
  const puedeCambiarElPlan = ritmo.ok && ritmo.ritmo.dias >= DIAS_MINIMOS_PARA_CAMBIAR_EL_PLAN;
  let motivo: MotivoDeRevision = 'peso-actualizado';
  let comparacion: ComparacionDeRitmo | null = null;
  let ritmoPrevistoPctSemana = 0;
  let entradaDespues: EntradaDePlan = baseHoy;
  let despues: PlanBase = planBase.plan;
  let ritmoCambiado = false;

  if (alcanzado(base.objetivo, pesoKg, base.pesoDeseadoKg)) {
    const e = entradaDeMantener(baseHoy);
    const m = calcularPlanBase(e);
    if (!m.ok) return parada(m.motivo, hoy);
    motivo = 'objetivo-alcanzado';
    entradaDespues = e;
    despues = m.plan;
    if (ritmo.ok) {
      comparacion = compararRitmo({ objetivo: 'mantener', realPctSemana: ritmo.ritmo.pctPorSemana });
      if (base.objetivo === 'ganar-musculo' && comparacion.estado === 'bajando') avisos.push({ id: 'perdida-no-buscada' });
    }
  } else if (base.objetivo === 'mantener') {
    if (ritmo.ok) {
      comparacion = compararRitmo({ objetivo: 'mantener', realPctSemana: ritmo.ritmo.pctPorSemana });
      if (comparacion.estado === 'bajando') avisos.push({ id: 'perdida-no-buscada' });
    }
  } else {
    const objetivo = base.objetivo;
    // p0: el ritmo del perfil tal como lo deja el plan (con sus topes); es el que se busca en la realidad.
    const p0 = ritmoDirigido(planBase.plan, objetivo, pesoKg);
    ritmoPrevistoPctSemana = Math.max(p0, 0);

    // q: el ritmo teórico vigente con el peso de hoy (menor que p0 si una revisión anterior aflojó).
    const guardado = ritmoDelAjuste(ajuste);
    const aflojado = guardado !== undefined && guardado < p0 - TOLERANCIA ? guardado : undefined;
    const q = aflojado ?? p0;
    let pedido = aflojado;

    if (ritmo.ok) {
      const prudente = ritmoPrudente({ edad: base.fisicos.edad, saludDelicada: base.saludDelicada });
      const maximo = umbralDeRitmoExcesivoPct(objetivo, pesoKg, prudente);
      comparacion = compararRitmo({ objetivo, realPctSemana: ritmo.ritmo.pctPorSemana, previstoPctSemana: ritmoPrevistoPctSemana, maximoPctSemana: maximo });
      const real = comparacion.realPctSemana;
      // Lo que se desvía la realidad del plan se corrige en el ritmo pedido, sin salir de [suelo, p0].
      const corregido = Math.min(p0, Math.max(RITMO_MINIMO_AL_AFLOJAR_PCT, q + (p0 - real)));
      const frenado = FRENADO.includes(comparacion.estado);

      if (comparacion.estado === 'por-encima-del-maximo') {
        if (!puedeCambiarElPlan) avisos.push({ id: 'ritmo-rapido-por-confirmar', ritmoPctSemana: real, maximoPctSemana: maximo });
        else {
          avisos.push({ id: 'ritmo-por-encima-del-maximo', ritmoPctSemana: real, maximoPctSemana: maximo });
          if (p0 > RITMO_MINIMO_AL_AFLOJAR_PCT + TOLERANCIA && corregido < q - TOLERANCIA) {
            pedido = corregido;
            motivo = 'ritmo-por-encima-del-maximo';
            ritmoCambiado = true;
          } else {
            const repetido = entrada.avisosAnteriores?.includes('sin-margen-para-aflojar') === true;
            avisos.push({ id: 'sin-margen-para-aflojar', repetido });
          }
        }
      } else if (frenado && puedeCambiarElPlan && aflojado !== undefined && corregido > q + TOLERANCIA) {
        pedido = corregido >= p0 - TOLERANCIA ? undefined : corregido;
        motivo = 'ritmo-recuperado';
        ritmoCambiado = true;
      } else if (frenado && comparacion.estado !== 'mas-lento-de-lo-previsto') avisos.push({ id: 'sin-avance' });
      if (objetivo === 'ganar-musculo' && real < -CORTE_DE_PERDIDA_NO_BUSCADA_PCT - TOLERANCIA) avisos.push({ id: 'perdida-no-buscada' });
    }

    if (pedido !== undefined) {
      const e: EntradaDePlan = { ...baseHoy, ritmoPctSemana: pedido };
      const p = calcularPlanBase(e);
      if (!p.ok) return parada(p.motivo, hoy);
      entradaDespues = e;
      despues = p.plan;
    }
  }

  // P5 y RP1: hay casos en que el plan sigue igual.
  let planSigueIgual: RevisionSemanal['planSigueIgual'] = null;
  if (antes !== null) {
    const diferencia = despues.calorias.kcalObjetivo - antes.calorias.kcalObjetivo;
    const perdidaNoBuscada = avisos.some((a) => a.id === 'perdida-no-buscada' || a.id === 'perdida-no-buscada-acumulada');
    if (perdidaNoBuscada && diferencia < -TOLERANCIA) planSigueIgual = 'perdida-no-buscada';
    else if (motivo === 'peso-actualizado' && Math.abs(diferencia) < CAMBIO_MINIMO_KCAL - TOLERANCIA) planSigueIgual = 'cambio-pequeno';
  }

  let nuevoAjuste: AjusteDeRevision;
  if (planSigueIgual !== null && antes !== null) {
    motivo = 'sin-cambios';
    entradaDespues = vigente;
    despues = antes;
    nuevoAjuste = ajuste === undefined ? { fecha: hoy, pesoKg: base.fisicos.pesoKg } : { ...ajuste, fecha: hoy };
  } else {
    const ritmoDesde = ritmoCambiado ? hoy : ajuste?.ritmoDesde;
    const pedidoFinal = motivo === 'objetivo-alcanzado' ? undefined : entradaDespues.ritmoPctSemana;
    nuevoAjuste = {
      fecha: hoy,
      pesoKg,
      ...(pedidoFinal !== undefined && entradaDespues !== baseHoy ? { ritmoPctSemana: pedidoFinal } : {}),
      ...(ritmoDesde !== undefined ? { ritmoDesde } : {}),
    };
  }

  const cambios =
    antes === null
      ? null
      : {
          kcal: despues.calorias.kcalObjetivo - antes.calorias.kcalObjetivo,
          proteinaG: despues.macros.proteinaG - antes.macros.proteinaG,
          grasaG: despues.macros.grasaG - antes.macros.grasaG,
          carbohidratosG: despues.macros.carbohidratosG - antes.macros.carbohidratosG,
          aguaMl: despues.aguaMl - antes.aguaMl,
        };
  const hayCambios =
    cambios === null ||
    Math.round(despues.calorias.kcalObjetivo) !== Math.round(antes!.calorias.kcalObjetivo) ||
    cambios.proteinaG !== 0 ||
    cambios.grasaG !== 0 ||
    cambios.carbohidratosG !== 0 ||
    cambios.aguaMl !== 0;

  return {
    ok: true,
    avisos: ordenar(avisos),
    revision: {
      fecha: hoy,
      pesoDeTendenciaKg: pesoKg,
      pesoParaParadasKg,
      pesoAnteriorKg: vigente.fisicos.pesoKg,
      ritmo,
      comparacion,
      ritmoPrevistoPctSemana,
      motivo,
      planSigueIgual,
      antes,
      despues,
      entradaDespues,
      objetivoDespues: entradaDespues.objetivo,
      ajuste: nuevoAjuste,
      cambios,
      hayCambios,
    },
  };
}
