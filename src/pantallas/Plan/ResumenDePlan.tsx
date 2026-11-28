import { useState } from 'react';
import type { ReactNode } from 'react';
import { ClockCounterClockwiseIcon, DropIcon, InfoIcon, StethoscopeIcon } from '@phosphor-icons/react';
import { EDAD_MAXIMA_VALIDADA } from '../../motor/energia';
import type { FormulaTmb } from '../../motor/energia';
import { CARBOHIDRATOS_MIN_G, PROTEINA_PCT_KCAL_A_EXPLICAR } from '../../motor/macros';
import { MAXIMO_KG_POR_SEMANA_AL_PERDER, RITMO_SEMANAL_PCT } from '../../motor/objetivo';
import {
  EDAD_RITMO_PRUDENTE,
  ERROR_DEL_GASTO_PCT,
  PROTEINA_RANGO_GENERAL_PCT_KCAL,
  SEMANAS_SEGUIDAS_PARA_AVISAR,
} from '../../motor/plan';
import type { MotivoSinPlan, PlanBase } from '../../motor/plan';
import type { VigenciaDelObjetivo } from '../../motor/plazo';
import type { Objetivo } from '../../motor/tipos';
import { Boton } from '../../ui/Boton';
import { Cifra } from '../../ui/Cifra';
import { HojaInferior } from '../../ui/HojaInferior';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearFecha } from '../../ui/fecha';
import { formatearCifra } from '../../ui/formato';
import { useMovimiento } from '../../ui/movimiento';
import { AvisoCortoDeSalud } from './AvisoDeSalud';
import type { PlanDePerfil } from './planDePerfil';
import './Plan.css';

/** Litros con un decimal: solo cambia la unidad para presentar la cifra del motor. */
function enLitros(ml: number): number {
  return ml / 1000;
}

/** Los avisos del motor, en frases. Cada una dice qué ha pasado y por qué. */
function frasesDeAviso(plan: PlanBase, objetivo: Objetivo): string[] {
  const frases: string[] = [];
  const avisos = new Set<string>([...plan.avisos, ...plan.calorias.avisos, ...plan.macros.avisos]);

  // Textos de salud revisados: S6, S7 y S9 de 05-revision-de-textos.md, con el veredicto de docs/referencias.md, apartado 19.
  if (avisos.has('modo-prudente')) {
    frases.push(
      'Por lo que has indicado sobre tu salud, el plan no pasa del ritmo recomendado y lleva una proteína más moderada. Conviene que tu médico lo vea antes de seguirlo.',
    );
  }
  if (avisos.has('ritmo-prudente-por-edad')) {
    frases.push(
      `A partir de los ${EDAD_RITMO_PRUDENTE} años el ritmo no pasa del recomendado, aunque el plazo pidiera uno más rápido.`,
    );
  }
  if (avisos.has('ritmo-recortado')) {
    frases.push('El plazo pedía un ritmo más rápido de lo que la app admite. El plan usa el máximo admitido.');
  }
  if (avisos.has('minimo-aplicado')) {
    frases.push(
      'El cálculo daba menos calorías que el mínimo de seguridad, así que se aplica ese mínimo. Es un suelo de seguridad, no una recomendación.',
    );
  }
  if (avisos.has('subidas-para-cuadrar-macros') || avisos.has('calorias-subidas')) {
    frases.push(
      'Con las calorías calculadas no cabían la proteína y los carbohidratos mínimos. Se han subido las calorías lo justo para que quepan.',
    );
  }
  if (avisos.has('proteina-reducida')) {
    frases.push('La proteína queda algo por debajo de lo habitual para dejar sitio a los carbohidratos mínimos.');
  }
  if (avisos.has('deficit-no-viable')) {
    frases.push(
      'Con los mínimos de seguridad no queda margen para comer menos de lo que gastas. Con este plan no es de esperar que bajes de peso: coméntalo con un profesional.',
    );
  }
  if (avisos.has('formula-extrapolada-por-edad')) {
    frases.push(
      `La fórmula del gasto se obtuvo con personas de hasta ${EDAD_MAXIMA_VALIDADA} años. A tu edad la estimación es menos precisa.`,
    );
  }
  if (plan.macros.proteinaPctKcal > PROTEINA_PCT_KCAL_A_EXPLICAR) {
    frases.push(
      `La proteína aporta el ${formatearCifra(plan.macros.proteinaPctKcal)} % de tus calorías, más que el rango general (entre el ${formatearCifra(PROTEINA_RANGO_GENERAL_PCT_KCAL.min)} y el ${formatearCifra(PROTEINA_RANGO_GENERAL_PCT_KCAL.max)} %). Los gramos son los habituales para quien entrena fuerza: con pocas calorías, ocupan una parte mayor.`,
    );
  }
  if (objetivo === 'perder-grasa') {
    const maximo = formatearCifra(RITMO_SEMANAL_PCT['perder-grasa'].maximo);
    frases.push(
      `Si pierdes más del ${maximo} % de tu peso (o más de ${formatearCifra(MAXIMO_KG_POR_SEMANA_AL_PERDER)} kg) por semana ${formatearCifra(SEMANAS_SEGUIDAS_PARA_AVISAR)} semanas seguidas, come más y revisa el plan.`,
    );
  }
  return frases;
}

const FORMULA: Record<FormulaTmb, string> = {
  'mifflin-st-jeor':
    'Tu gasto en reposo se estima con la fórmula de Mifflin-St Jeor, a partir de tu peso, tu altura, tu edad y tu sexo.',
  cunningham:
    'Como tu porcentaje de grasa viene de una medición fiable, tu gasto en reposo se estima con la fórmula de Cunningham, a partir de tu masa magra.',
};

/** Por qué no hay plan (S4 y S5 de 05-revision-de-textos.md, aprobados en docs/referencias.md, apartado 19). */
const MOTIVO: Record<MotivoSinPlan, string> = {
  'requiere-profesional':
    'Has indicado una situación en la que la dieta debe pautarla un profesional. Por eso la app no da cifras de dieta.',
  'peso-muy-bajo': 'Tu peso es muy bajo para tu altura. En esta situación la app no calcula ningún plan.',
  'perder-con-peso-bajo': 'Tu peso actual ya es bajo para tu altura. En ese caso la app no planifica una pérdida de peso.',
  'peso-deseado-bajo': 'El peso deseado es bajo para tu altura. La app no planifica una pérdida de peso hasta ahí.',
};

function ComoSeCalcula({ plan }: { plan: PlanBase }) {
  const reposo = formatearCifra(plan.tmb.kcal);
  const gasto = formatearCifra(plan.gastoKcal);
  return (
    <div className="plan-explicacion">
      <p>{FORMULA[plan.tmb.formula]}</p>
      <p>
        Ese gasto en reposo ({reposo}&nbsp;kcal) se multiplica por un factor según tu actividad. El resultado es tu
        gasto diario estimado: {gasto}&nbsp;kcal. Es una estimación. El error individual puede ser del{' '}
        {formatearCifra(ERROR_DEL_GASTO_PCT)}&nbsp;% o más. Conviene corregirla con la evolución real de tu peso.
      </p>
      <p>
        Según tu objetivo, a ese gasto se le resta o se le suma un ajuste: es el «Ajuste diario» de la pantalla. El
        ritmo semanal que resulta es orientativo.
      </p>
      <p>
        Hay un mínimo de calorías por debajo del cual la app no planifica nunca. Es un suelo de seguridad, no una
        recomendación.
      </p>
      <p>
        Las calorías se reparten así: primero la grasa, después la proteína según tu peso y el resto, carbohidratos.
      </p>
      <p>
        Los carbohidratos no bajan de {formatearCifra(CARBOHIDRATOS_MIN_G)}&nbsp;g al día. Es la cantidad mínima de
        referencia de un organismo científico de nutrición. No es un límite por debajo del cual esté demostrado un
        daño.
      </p>
      <p>El agua es una orientación: se bebe según la sed, y más con calor o en sesiones largas.</p>
    </div>
  );
}

/**
 * Las kcal del plan, redondeadas a enteros de forma que lo que se ve cuadre:
 * gasto + ajuste = calorías. Redondear cada cifra por su lado podía dejar la suma
 * a la vista desviada en 1 kcal (2150,6 → 2151; −500,4 → −500; 1650,2 → 1650).
 *
 * No es una cifra nueva: el motor da `ajusteDiarioKcal = kcalObjetivo − gastoKcal`
 * exactos, y aquí se muestra esa misma relación con las dos cifras ya redondeadas.
 * El ajuste a la vista difiere del exacto en menos de 1 kcal.
 */
function kcalALaVista(gastoKcal: number, kcalObjetivo: number): { gasto: number; objetivo: number; ajuste: number } {
  const gasto = Math.round(gastoKcal);
  const objetivo = Math.round(kcalObjetivo);
  return { gasto, objetivo, ajuste: objetivo - gasto };
}

/**
 * Aviso de que el objetivo ya no está vigente (docs/referencias.md, apartado 19, F2). La frase del plazo
 * terminado es del revisor científico; la variante sin fecha deseada la adapta el frontend con la misma forma,
 * pendiente del redactor.
 */
function textoDeVigencia(vigencia: VigenciaDelObjetivo): string | null {
  switch (vigencia.estado) {
    case 'plazo-terminado':
      return `El plazo que fijaste terminó el ${formatearFecha(vigencia.fechaLimite)}. Las cifras siguen siendo las de entonces. Repite el cuestionario con tu peso de hoy.`;
    case 'sin-plazo-y-muchas-semanas':
      return `Fijaste tu objetivo el ${formatearFecha(vigencia.fechaInicio)}, hace ${formatearCifra(vigencia.semanas)} semanas. Las cifras siguen siendo las de entonces. Repite el cuestionario con tu peso de hoy.`;
    case 'sin-fecha-de-inicio':
    case 'vigente':
      return null;
  }
}

/**
 * Invitación discreta para los perfiles anteriores a `fechaInicio` (F4): su plazo se sigue contando
 * desde hoy. Texto nuevo del frontend, pendiente del redactor.
 */
const INVITACION_SIN_FECHA_DE_INICIO =
  'Tu perfil viene de una versión anterior de la app. Repite el cuestionario para que el plan parta de tu peso de hoy.';

interface ResumenDePlanProps {
  resultado: PlanDePerfil;
  /** Sin plan: el botón con el que revisar las respuestas, si la pantalla que lo enseña no tiene ya uno. */
  accionSinPlan?: ReactNode;
  /** Lo que dice el motor de la vigencia del objetivo (F2 y F4). Sin ella, no se avisa de nada. */
  vigencia?: VigenciaDelObjetivo;
  /** Botón para repetir el cuestionario junto a los avisos de vigencia, si la pantalla lo permite. */
  accionDeRepetir?: ReactNode;
}

/**
 * Las cifras del plan base tal como las da el motor: calorías, gasto estimado,
 * macros y agua, con sus avisos en frases y «Cómo se calcula». Si el motor no
 * da plan, explica el motivo y deriva a un profesional, sin cifras.
 * Aquí no se calcula nada: solo se redondea al presentar.
 */
export function ResumenDePlan({ resultado, accionSinPlan, vigencia, accionDeRepetir }: ResumenDePlanProps) {
  const mov = useMovimiento();
  const [explicacion, setExplicacion] = useState(false);

  if (!resultado.ok) {
    return (
      <section className="plan" aria-label="Tu plan">
        <div className="plan-sin-cifras">
          <StethoscopeIcon className="icono icono--l plan-sin-cifras__icono" aria-hidden="true" />
          <h2 className="plan-sin-cifras__titulo">Esto debe verlo un profesional</h2>
          <p className="plan-sin-cifras__texto">{MOTIVO[resultado.motivo]}</p>
          <p className="plan-sin-cifras__texto">
            Habla con tu médico o con un dietista-nutricionista colegiado. Si algún dato no es correcto, repite el
            cuestionario desde Perfil.
          </p>
          {accionSinPlan && <div className="plan-sin-cifras__accion">{accionSinPlan}</div>}
        </div>
        <AvisoCortoDeSalud />
      </section>
    );
  }

  const { plan, objetivo, aguaConEntrenoMl } = resultado;
  const { calorias, macros } = plan;
  const avisos = frasesDeAviso(plan, objetivo);
  const conRitmo = calorias.ajusteDiarioKcal !== 0;
  const kcal = kcalALaVista(plan.gastoKcal, calorias.kcalObjetivo);
  const litros = formatearCifra(enLitros(plan.aguaMl), 1);
  const litrosConSesion = formatearCifra(enLitros(aguaConEntrenoMl), 1);
  const caducado = vigencia ? textoDeVigencia(vigencia) : null;
  const sinFechaDeInicio = vigencia?.estado === 'sin-fecha-de-inicio';

  return (
    <section className="plan" aria-label="Tu plan">
      {caducado && (
        <div className="plan-vigencia">
          <p className="plan-vigencia__texto">
            <ClockCounterClockwiseIcon className="icono icono--s plan-vigencia__icono" aria-hidden="true" />
            <span>{caducado}</span>
          </p>
          {accionDeRepetir}
        </div>
      )}

      <div className="plan__heroe">
        <Cifra
          valor={kcal.objetivo}
          nivel="heroe"
          unidad="kcal"
          etiqueta="Calorías al día"
          centrada
          lectura={`Calorías al día: ${formatearCifra(kcal.objetivo)} kilocalorías`}
        />
      </div>

      <Tarjeta>
        <div className="plan__fila">
          {/* El mismo nombre que en «Cómo se calcula» (05-revision-de-textos.md, apartado 4). */}
          <span className="plan__rotulo">Gasto diario estimado</span>
          <Cifra
            valor={kcal.gasto}
            nivel="fila"
            unidad="kcal"
            lectura={`Gasto diario estimado: ${formatearCifra(kcal.gasto)} kilocalorías`}
          />
        </div>
        {conRitmo && (
          <>
            <div className="plan__fila">
              <span className="plan__rotulo">Ajuste diario</span>
              <Cifra
                valor={kcal.ajuste}
                nivel="fila"
                unidad="kcal"
                conSigno
                lectura={`Ajuste diario: ${formatearCifra(kcal.ajuste, 0, true)} kilocalorías`}
              />
            </div>
            <div className="plan__fila">
              <span className="plan__rotulo">Ritmo orientativo</span>
              <Cifra
                valor={calorias.kgPorSemana}
                nivel="fila"
                unidad="kg por semana"
                decimales={1}
                conSigno
                lectura={`Ritmo orientativo: ${formatearCifra(calorias.kgPorSemana, 1, true)} kilos por semana`}
              />
            </div>
          </>
        )}
        <p className="plan__nota">
          El gasto es una estimación: el error individual puede ser del {formatearCifra(ERROR_DEL_GASTO_PCT)}&nbsp;% o
          más.
          {conRitmo && ' El ritmo semanal es orientativo.'}
        </p>
      </Tarjeta>

      <Tarjeta>
        <h3 className="plan__titulo">Macros al día</h3>
        <div className="plan__fila">
          <span className="plan__rotulo">Proteína</span>
          <Cifra valor={macros.proteinaG} unidad="g" lectura={`Proteína: ${formatearCifra(macros.proteinaG)} gramos`} />
        </div>
        <div className="plan__fila">
          <span className="plan__rotulo">Carbohidratos</span>
          <Cifra
            valor={macros.carbohidratosG}
            unidad="g"
            retardo={mov.t.dur.escalonLargo}
            lectura={`Carbohidratos: ${formatearCifra(macros.carbohidratosG)} gramos`}
          />
        </div>
        <div className="plan__fila">
          <span className="plan__rotulo">Grasa</span>
          <Cifra
            valor={macros.grasaG}
            unidad="g"
            retardo={mov.t.dur.escalonLargo * 2}
            lectura={`Grasa: ${formatearCifra(macros.grasaG)} gramos`}
          />
        </div>
      </Tarjeta>

      <Tarjeta>
        <div className="plan__fila">
          <span className="plan__rotulo plan__rotulo--icono">
            <DropIcon className="icono icono--s plan__gota" weight="fill" aria-hidden="true" />
            Agua
          </span>
          <Cifra valor={enLitros(plan.aguaMl)} unidad="L" decimales={1} contar={false} lectura={`Agua: ${litros} litros al día`} />
        </div>
        <p className="plan__nota">
          {aguaConEntrenoMl !== plan.aguaMl && `Los días con sesión, ${litrosConSesion} L. `}
          Es una orientación: bebe según la sed, y más con calor o en sesiones largas.
        </p>
      </Tarjeta>

      {avisos.length > 0 && (
        <ul className="plan__avisos" aria-label="Avisos sobre tu plan">
          {avisos.map((frase) => (
            <li key={frase} className="plan__aviso">
              <InfoIcon className="icono icono--s plan__aviso-icono" aria-hidden="true" />
              <span>{frase}</span>
            </li>
          ))}
        </ul>
      )}

      <Boton variante="secundario" tamano="compacto" className="plan__enlace" onClick={() => setExplicacion(true)}>
        Cómo se calcula
      </Boton>

      {sinFechaDeInicio && (
        <div className="plan-invitacion">
          <p className="plan-invitacion__texto">{INVITACION_SIN_FECHA_DE_INICIO}</p>
          {accionDeRepetir}
        </div>
      )}

      <AvisoCortoDeSalud />

      <HojaInferior abierta={explicacion} alCerrar={() => setExplicacion(false)} titulo="Cómo se calcula">
        <ComoSeCalcula plan={plan} />
      </HojaInferior>
    </section>
  );
}
