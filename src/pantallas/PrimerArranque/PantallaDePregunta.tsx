import { useState } from 'react';
import type { FormEvent } from 'react';
import type { MotivoDeRitmoPrudente } from '../../motor/plan';
import { LIMITES } from '../../motor/validacion';
import { AvatarExperto } from '../../ui/AvatarExperto';
import type { Experto } from '../../ui/AvatarExperto';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { formatearFecha, sumarDias } from '../../ui/fecha';
import { formatearCifra } from '../../ui/formato';
import { ControlDeLista, ControlDeNumero, ControlDeOpcion, ControlSiNo } from './Controles';
import { VOZ } from './Pasos';
import { DOMINIO_DE_TRAMO, Recuadro, Titulo } from './Piezas';
import {
  ANIOS_MAXIMOS_DEL_PLAZO,
  NOMBRE_DE_TRAMO,
  dentroDelPlazoMaximo,
  edadAdmitida,
  fechaMaximaDelPlazo,
  estaCompleta,
  evaluarPlazoElegido,
  motivoDeRitmoPrudente,
  referenciaDelPesoDeseado,
} from './preguntas';
import type { Pregunta, PreguntaDeNumero, Tramo } from './preguntas';
import type { Campo, Respuestas } from './respuestas';

const EXPERTO_DE_TRAMO: Partial<Record<Tramo, Experto>> = { comida: 'nutricionista', entreno: 'entrenador' };

/** Días de una semana, para pasar a fecha las semanas que da el motor. */
const DIAS_POR_SEMANA = 7;

/** Cifras que el usuario debe poner él mismo: no vale continuar con la posición de partida del control. */
const DATOS_FISICOS: readonly Campo[] = ['alturaCm', 'pesoKg', 'pesoDeseadoKg'];

/** Lo que cambia una respuesta: los campos que se fijan (o se borran, con `undefined`). */
export type Cambio = Partial<{ [C in keyof Respuestas]: Respuestas[C] | undefined }>;

interface PantallaDePreguntaProps {
  pregunta: Pregunta;
  /** Las respuestas, con la posición de partida ya puesta en la pregunta numérica que se está viendo. */
  respuestas: Respuestas;
  hoy: string;
  /** Primera pregunta de su tramo: el experto lo presenta. */
  abreTramo: boolean;
  /** Se llegó desde el resumen: el botón guarda y vuelve a él. */
  editando: boolean;
  /** La pregunta aún no tiene respuesta propia: el control enseña solo su posición de partida. */
  sinResponder: boolean;
  alCambiar: (cambio: Cambio) => void;
  alContinuar: () => void;
  alSaltar: () => void;
  alIrA: (campo: Campo) => void;
}

/** Una pregunta del cuestionario: la pinta a partir de su definición con el control genérico de su tipo. */
export function PantallaDePregunta({
  pregunta,
  respuestas,
  hoy,
  abreTramo,
  editando,
  sinResponder,
  alCambiar,
  alContinuar,
  alSaltar,
  alIrA,
}: PantallaDePreguntaProps) {
  const dominio = DOMINIO_DE_TRAMO[pregunta.tramo];
  const experto = EXPERTO_DE_TRAMO[pregunta.tramo];
  const completa = estaCompleta(pregunta, respuestas, hoy);
  /** Lo tecleado en el control numérico es una cifra válida. Si no, no se continúa: se guardaría otra. */
  const [cifraValida, setCifraValida] = useState(true);
  /**
   * Los datos físicos entran en todos los cálculos: no se acepta la posición de partida
   * del control como respuesta sin que el usuario haya puesto la suya.
   */
  const faltaLaCifra = pregunta.tipo === 'numero' && DATOS_FISICOS.includes(pregunta.campo) && sinResponder;
  const puedeSeguir = completa && cifraValida && !faltaLaCifra;

  const enviar = (evento: FormEvent): void => {
    evento.preventDefault();
    if (puedeSeguir) alContinuar();
  };

  return (
    <form className="arranque__lienzo" onSubmit={enviar} noValidate>
      <div className="arranque__cuerpo">
        {experto && abreTramo ? (
          <div className="arranque__presenta">
            <AvatarExperto experto={experto} decorativo />
            <p className="arranque__presenta-texto">{VOZ[experto].tramo}</p>
          </div>
        ) : (
          <p className="arranque__tramo" data-dominio={dominio}>
            {experto && <AvatarExperto experto={experto} tamano="s" decorativo />}
            {NOMBRE_DE_TRAMO[pregunta.tramo]}
          </p>
        )}

        <Titulo>{pregunta.titulo}</Titulo>
        {pregunta.ayuda && <p className="arranque__apoyo">{pregunta.ayuda}</p>}

        <div className="arranque__control">
          <Control
            pregunta={pregunta}
            respuestas={respuestas}
            hoy={hoy}
            alCambiar={alCambiar}
            alValidar={setCifraValida}
          />
        </div>

        {pregunta.campo === 'pesoDeseadoKg' && pregunta.tipo === 'numero' && (
          <RespuestaAlPesoDeseado
            pregunta={pregunta}
            respuestas={respuestas}
            hoy={hoy}
            alCambiar={alCambiar}
            alIrA={alIrA}
          />
        )}
        {pregunta.campo === 'fechaLimite' && (
          <RespuestaAlPlazo respuestas={respuestas} hoy={hoy} alCambiar={alCambiar} alIrA={alIrA} />
        )}
      </div>

      <div className="arranque__pie">
        {faltaLaCifra && (
          <p className="arranque__nota arranque__nota--centrada">Mueve la regla o escribe tu cifra para continuar.</p>
        )}
        {pregunta.opcional && (
          <Boton variante="texto" onClick={alSaltar}>
            Saltar por ahora
          </Boton>
        )}
        <Boton type="submit" anchoCompleto dominio={dominio} disabled={!puedeSeguir}>
          {editando ? 'Guardar' : 'Continuar'}
        </Boton>
      </div>
    </form>
  );
}

interface ControlProps {
  pregunta: Pregunta;
  respuestas: Respuestas;
  hoy: string;
  alCambiar: (cambio: Cambio) => void;
  alValidar: (valida: boolean) => void;
}

function Control({ pregunta, respuestas, hoy, alCambiar, alValidar }: ControlProps) {
  const dominio = DOMINIO_DE_TRAMO[pregunta.tramo];

  switch (pregunta.tipo) {
    case 'texto':
      return (
        <CampoTexto
          rotulo={pregunta.rotulo}
          rotuloOculto
          valor={respuestas[pregunta.campo] ?? ''}
          alCambiar={(valor) => alCambiar({ [pregunta.campo]: valor })}
          dominio={dominio}
          placeholder={pregunta.ejemplo}
          maxLength={pregunta.longitudMaxima}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="next"
        />
      );

    case 'sino':
      return (
        <ControlSiNo
          etiqueta={pregunta.titulo}
          valor={respuestas[pregunta.campo]}
          alCambiar={(valor) => alCambiar({ [pregunta.campo]: valor })}
          si={pregunta.si}
          no={pregunta.no}
          dominio={dominio}
        />
      );

    case 'opcion':
      return (
        <ControlDeOpcion
          etiqueta={pregunta.titulo}
          opciones={pregunta.opciones}
          valor={respuestas[pregunta.campo]}
          alCambiar={(valor) => alCambiar({ [pregunta.campo]: valor })}
          dominio={dominio}
        />
      );

    case 'lista':
      return (
        <ControlDeLista
          etiqueta={pregunta.titulo}
          opciones={pregunta.opciones}
          valor={respuestas[pregunta.campo] ?? []}
          alCambiar={(valor) => alCambiar({ [pregunta.campo]: valor })}
          conOtro={pregunta.conOtro}
          longitudMaxima={pregunta.longitudMaxima}
          dominio={dominio}
        />
      );

    case 'numero': {
      const limites = pregunta.limites(respuestas);
      return (
        <ControlDeNumero
          etiqueta={pregunta.rotulo}
          valor={respuestas[pregunta.campo] ?? pregunta.partida(respuestas, limites)}
          alCambiar={(valor) => alCambiar({ [pregunta.campo]: valor })}
          limites={limites}
          paso={pregunta.paso}
          pasoDeRegla={pregunta.pasoDeRegla}
          decimales={pregunta.decimales}
          unidad={pregunta.unidad}
          dominio={dominio}
          alValidar={alValidar}
        />
      );
    }

    case 'fecha': {
      const { min, max } = pregunta.limites(hoy);
      const valor = respuestas[pregunta.campo] ?? '';
      const fueraDeEdad = pregunta.campo === 'fechaNacimiento' && valor !== '' && !edadAdmitida(valor, hoy);
      const demasiadoLejos = pregunta.campo === 'fechaLimite' && valor !== '' && !dentroDelPlazoMaximo(valor, hoy);
      return (
        <CampoTexto
          type="date"
          rotulo={pregunta.rotulo}
          rotuloOculto
          valor={valor}
          // Al vaciar el campo, la respuesta se borra: una fecha a medias no es una respuesta.
          alCambiar={(nuevo) => alCambiar({ [pregunta.campo]: nuevo === '' ? undefined : nuevo })}
          dominio={dominio}
          min={min}
          max={max}
          error={
            fueraDeEdad
              ? `La app está pensada para personas de ${LIMITES.edad.min} a ${LIMITES.edad.max} años. Revisa la fecha.`
              : demasiadoLejos
                ? textoDeFechaLejana(hoy)
                : undefined
          }
        />
      );
    }
  }
}

/** Aviso de una fecha deseada más allá del tope. Texto nuevo del frontend, pendiente del redactor. */
function textoDeFechaLejana(hoy: string): string {
  return `Esa fecha queda demasiado lejos. Elige una hasta el ${formatearFecha(fechaMaximaDelPlazo(hoy))}: la app admite plazos de ${ANIOS_MAXIMOS_DEL_PLAZO} años como máximo.`;
}

/** Redondea hacia arriba a los decimales que se muestran, para que el peso propuesto nunca quede por debajo del mínimo. */
function porArriba(valor: number, decimales: number): number {
  const factor = 10 ** decimales;
  return Math.ceil(valor * factor - 1e-9) / factor;
}

/** Decimales con los que se escribe un peso corporal. */
const DECIMALES_DE_PESO = 1;

/**
 * «menos de 1 semana», «1 semana», «unas 13 semanas»: un número de semanas con su singular.
 * Las frases que lo usan dicen «el plazo sería de…» o «es de…», que valen para uno y para varios.
 */
function enSemanas(semanas: number): string {
  if (semanas < 1) return 'menos de 1 semana';
  const enteras = Math.round(semanas);
  return enteras === 1 ? '1 semana' : `unas ${formatearCifra(enteras)} semanas`;
}

interface RespuestaAlPesoDeseadoProps {
  pregunta: PreguntaDeNumero;
  respuestas: Respuestas;
  hoy: string;
  alCambiar: (cambio: Cambio) => void;
  alIrA: (campo: Campo) => void;
}

/** Lo que dice el motor del peso deseado, al momento. */
function RespuestaAlPesoDeseado({ pregunta, respuestas, hoy, alCambiar, alIrA }: RespuestaAlPesoDeseadoProps) {
  const referencia = referenciaDelPesoDeseado(respuestas, hoy);
  if (!referencia) return null;

  const cambiarObjetivo = (
    <Boton variante="secundario" tamano="compacto" onClick={() => alIrA('objetivoTipo')}>
      Cambiar objetivo
    </Boton>
  );

  if (referencia.avisos.includes('peso-actual-bajo')) {
    return (
      <Recuadro estado="mal" accion={cambiarObjetivo}>
        Tu peso actual ya es bajo para tu altura. En ese caso la app no planifica una pérdida de peso.
      </Recuadro>
    );
  }

  if (referencia.avisos.includes('peso-deseado-bajo')) {
    const minimo = porArriba(referencia.pesoMinimoKg, DECIMALES_DE_PESO);
    const minimoEnTexto = formatearCifra(minimo, DECIMALES_DE_PESO);
    const cabe = minimo <= pregunta.limites(respuestas).max;
    return (
      <Recuadro
        estado="mal"
        accion={
          cabe ? (
            <Boton variante="secundario" tamano="compacto" onClick={() => alCambiar({ pesoDeseadoKg: minimo })}>
              {`Usar ${minimoEnTexto} kg`}
            </Boton>
          ) : (
            cambiarObjetivo
          )
        }
      >
        {/* Una sola forma del aviso en todas las pantallas (05-revision-de-textos.md, S4). */}
        El peso deseado es bajo para tu altura. El más bajo que la app admite como objetivo es de{' '}
        {minimoEnTexto}&nbsp;kg.
      </Recuadro>
    );
  }

  if (referencia.objetivo === 'mantener') return null;
  return (
    <Recuadro estado="nota">
      Al ritmo recomendado, el plazo sería de {enSemanas(referencia.semanasRecomendadas)}.
    </Recuadro>
  );
}

interface RespuestaAlPlazoProps {
  respuestas: Respuestas;
  hoy: string;
  alCambiar: (cambio: Cambio) => void;
  alIrA: (campo: Campo) => void;
}

/**
 * Lo que dice el motor del plazo elegido, al momento. Con un plazo que la app no admite ofrece
 * la fecha al ritmo recomendado.
 */
function RespuestaAlPlazo({ respuestas, hoy, alCambiar, alIrA }: RespuestaAlPlazoProps) {
  const referencia = referenciaDelPesoDeseado(respuestas, hoy);
  if (!referencia) return null;
  const fechaTras = (semanas: number): string => sumarDias(hoy, semanas * DIAS_POR_SEMANA);
  const cambiarPeso = (
    <Boton variante="secundario" tamano="compacto" onClick={() => alIrA('pesoDeseadoKg')}>
      Cambiar peso deseado
    </Boton>
  );
  /**
   * Botón para usar la fecha del ritmo recomendado. Si esa fecha pasa del tope, no se ofrece
   * (dejaría una fecha que no se admite): se propone cambiar el peso deseado.
   */
  const usarFecha = (fecha: string, etiqueta: string) =>
    dentroDelPlazoMaximo(fecha, hoy) ? (
      <Boton variante="secundario" tamano="compacto" onClick={() => alCambiar({ fechaLimite: fecha })}>
        {etiqueta}
      </Boton>
    ) : (
      cambiarPeso
    );
  /** Texto nuevo del frontend, pendiente del redactor: solo sale con pesos deseados muy lejanos. */
  const masDelTope = (fecha: string): string =>
    dentroDelPlazoMaximo(fecha, hoy)
      ? ''
      : ` Es más de lo que la app admite como plazo (${ANIOS_MAXIMOS_DEL_PLAZO} años): elige un peso deseado más cercano.`;

  if (respuestas.fechaLimite === undefined) {
    const recomendada = fechaTras(referencia.semanasRecomendadas);
    return (
      <Recuadro estado="nota" accion={usarFecha(recomendada, 'Usar esa fecha')}>
        Al ritmo recomendado, el plazo sería de {enSemanas(referencia.semanasRecomendadas)}: hasta el{' '}
        {formatearFecha(recomendada)}.{masDelTope(recomendada)}
      </Recuadro>
    );
  }

  // Más allá del tope el aviso ya está bajo el campo de la fecha: no se juzga el ritmo de una fecha que no vale.
  if (!dentroDelPlazoMaximo(respuestas.fechaLimite, hoy)) return null;

  const plazo = evaluarPlazoElegido(respuestas, hoy);
  if (!plazo) return <Recuadro estado="mal">Esa fecha ya ha pasado. Elige una posterior a hoy.</Recuadro>;

  const { evaluacion } = plazo;

  if (!plazo.coherente || evaluacion.objetivo === 'mantener') {
    return (
      <Recuadro estado="mal" accion={cambiarPeso}>
        El peso deseado no encaja con el objetivo que has elegido. Revísalo para poder seguir.
      </Recuadro>
    );
  }
  if (evaluacion.avisos.includes('peso-actual-bajo')) {
    return (
      <Recuadro
        estado="mal"
        accion={
          <Boton variante="secundario" tamano="compacto" onClick={() => alIrA('objetivoTipo')}>
            Cambiar objetivo
          </Boton>
        }
      >
        Tu peso actual ya es bajo para tu altura. En ese caso la app no planifica una pérdida de peso.
      </Recuadro>
    );
  }
  if (evaluacion.avisos.includes('peso-deseado-bajo')) {
    return (
      <Recuadro estado="mal" accion={cambiarPeso}>
        El peso deseado es bajo para tu altura. El más bajo que la app admite como objetivo es de{' '}
        {formatearCifra(porArriba(evaluacion.pesoMinimoKg, DECIMALES_DE_PESO), DECIMALES_DE_PESO)}&nbsp;kg.
      </Recuadro>
    );
  }

  const ritmo = formatearCifra(evaluacion.ritmoPctSemana, 2);
  if (evaluacion.avisos.includes('ritmo-por-encima-del-maximo')) {
    // Se propone el plazo al ritmo recomendado, no el más corto permitido: ir más despacio
    // conserva mejor la masa magra y el gasto estimado puede quedarse corto (revisor científico, apartado 16).
    const recomendada = fechaTras(evaluacion.semanasRecomendadas);
    const motivo = motivoDeRitmoPrudente(respuestas, hoy);
    return (
      // «Usar esa fecha» (cambio 10 del redactor), aprobado por el revisor (docs/referencias.md, apartado 19, «Plazos»):
      // lo exigido es que aplique el plazo recomendado, no su nombre.
      <Recuadro estado="mal" accion={usarFecha(recomendada, 'Usar esa fecha')}>
        Ese plazo es demasiado corto. Supone cambiar un {ritmo}&nbsp;% de tu peso cada semana, más de lo que la app
        admite{motivo ? ` ${MOTIVO_DEL_RITMO_PRUDENTE[motivo]}` : ''}. Al ritmo recomendado, el plazo sería de{' '}
        {enSemanas(evaluacion.semanasRecomendadas)}: hasta el {formatearFecha(recomendada)}.{masDelTope(recomendada)}
        {/* Con ritmo prudente el plazo recomendado y el más corto coinciden: no se repite la misma cifra (S2, S3). */}
        {evaluacion.semanasMinimas < evaluacion.semanasRecomendadas &&
          ` El plazo más corto que la app admite es de ${enSemanas(evaluacion.semanasMinimas)}.`}
      </Recuadro>
    );
  }

  // Textos del revisor científico (docs/referencias.md, apartado 19, «Plazo saludable»): el motor solo
  // comprueba que el ritmo entra en lo que la app admite; no puede llamar «saludable» a un plazo.
  const verbo = evaluacion.objetivo === 'perder-grasa' ? 'Perder' : 'Ganar';
  const kilos = formatearCifra(Math.abs(evaluacion.kgTotales), 1);
  const admitido = `Ese plazo entra en el ritmo que la app admite. ${verbo} ${kilos} kg en ${enSemanas(plazo.semanas)} supone un ${ritmo} % de tu peso cada semana.`;
  if (evaluacion.masRapidoQueElRecomendado) {
    // Entre el recomendado y el máximo: se puede continuar, pero no se presenta como «bien».
    return (
      <Recuadro estado="nota">
        {admitido} Es más rápido que el ritmo recomendado: a ese ritmo, el plazo sería de{' '}
        {enSemanas(evaluacion.semanasRecomendadas)}.
      </Recuadro>
    );
  }
  return <Recuadro estado="bien">{admitido}</Recuadro>;
}

/** Cómo se dice cada motivo del ritmo prudente (docs/referencias.md, apartado 19, S3). */
const MOTIVO_DEL_RITMO_PRUDENTE: Record<MotivoDeRitmoPrudente, string> = {
  edad: 'por tu edad',
  salud: 'por lo que has indicado sobre tu salud',
  'edad-y-salud': 'por tu edad y por lo que has indicado sobre tu salud',
};
