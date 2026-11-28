import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { CaretLeftIcon, XIcon } from '@phosphor-icons/react';
import { guardarPerfil, pedirAlmacenamientoPersistente } from '../../datos/bd';
import { esquemaPerfil } from '../../datos/perfil';
import type { Perfil } from '../../datos/perfil';
import { vigenciaDelObjetivo } from '../../motor/plazo';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { FondoDeHoja } from '../../ui/HojaInferior';
import { abiertaEnSafariSinInstalar } from '../../ui/instalacion';
import { useMovimiento } from '../../ui/movimiento';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { ResumenDePlan } from '../Plan/ResumenDePlan';
import { planDePerfil } from '../Plan/planDePerfil';
import type { PlanDePerfil } from '../Plan/planDePerfil';
import { borrarBorrador, guardarBorrador, leerBorrador } from './borrador';
import type { TipoDeBorrador } from './borrador';
import { PantallaDePregunta } from './PantallaDePregunta';
import type { Cambio } from './PantallaDePregunta';
import { AvisoDeSeguridad, Bienvenida, GuiaDeInstalacion, PresentacionDeExpertos, avisoCompleto } from './Pasos';
import { Progreso, Titulo } from './Piezas';
import { preguntaDe, preguntasVisibles, primeraIncompleta } from './preguntas';
import type { Pregunta } from './preguntas';
import { Resumen } from './Resumen';
import { perfilDeRespuestas, respuestasDePerfil } from './respuestas';
import type { Campo, Respuestas } from './respuestas';
import './PrimerArranque.css';

type Paso = 'bienvenida' | 'aviso' | 'expertos' | Campo | 'resumen' | 'resultado';

interface PrimerArranqueProps {
  /** Con un perfil ya guardado, el cuestionario se repite partiendo de sus respuestas. */
  perfilPrevio?: Perfil;
  /** Solo al repetir: salir sin cambiar nada. */
  alCancelar?: () => void;
  /** El perfil nuevo ya está guardado y se entra en la app. */
  alTerminar: (perfil: Perfil) => void;
  /** Solo en el primer arranque: se ha restaurado una copia y la app debe volver a leer lo guardado. */
  alRestaurarCopia?: () => void;
}

/** Los pasos por los que se pasa con las respuestas dadas, sin contar el resultado. */
function recorrido(respuestas: Respuestas, repitiendo: boolean): Paso[] {
  const preguntas = preguntasVisibles(respuestas).map((pregunta): Paso => pregunta.campo);
  const inicio: Paso[] = repitiendo ? ['aviso'] : ['bienvenida', 'aviso', 'expertos'];
  return [...inicio, ...preguntas, 'resumen'];
}

/** Aplica un cambio: fija los campos con valor y borra los que llegan como `undefined`. */
function aplicar(respuestas: Respuestas, cambio: Cambio): Respuestas {
  const nuevas: Record<string, unknown> = { ...respuestas };
  for (const [campo, valor] of Object.entries(cambio)) {
    if (valor === undefined) delete nuevas[campo];
    else nuevas[campo] = valor;
  }
  return nuevas as Respuestas;
}

/**
 * En una pregunta numérica obligatoria sin responder, el control muestra su posición de partida:
 * esa es la respuesta si se continúa. En una opcional (el porcentaje de grasa) no: continuar sin
 * tocarla la deja sin responder, igual que saltarla, para no guardar una cifra que nadie ha dado.
 */
function conPartida(respuestas: Respuestas, pregunta: Pregunta | null): Respuestas {
  if (!pregunta) return respuestas;
  if (pregunta.tipo === 'numero' && !pregunta.opcional && respuestas[pregunta.campo] === undefined) {
    return { ...respuestas, [pregunta.campo]: pregunta.partida(respuestas, pregunta.limites(respuestas)) };
  }
  if (pregunta.tipo === 'lista' && respuestas[pregunta.campo] === undefined) {
    return { ...respuestas, [pregunta.campo]: [] };
  }
  return respuestas;
}

/**
 * Primer arranque y cuestionario inicial (01-identidad-y-flujos.md, 7.1): guía de
 * instalación, bienvenida, aviso de seguridad, expertos, cuestionario en cuatro
 * tramos, resumen y resultado. Se guarda en cada paso y se retoma donde se dejó.
 */
export function PrimerArranque({ perfilPrevio, alCancelar, alTerminar, alRestaurarCopia }: PrimerArranqueProps) {
  const mov = useMovimiento();
  const hoy = useFechaDeHoy();
  const repitiendo = perfilPrevio !== undefined;
  const [sinInstalar] = useState(() => !repitiendo && abiertaEnSafariSinInstalar());

  /** Cada modo tiene su borrador: el de una repetición nunca se confunde con el del primer arranque. */
  const tipoDeBorrador: TipoDeBorrador = repitiendo ? 'repeticion' : 'primer-arranque';
  const [cargado, setCargado] = useState(sinInstalar);
  const [paso, setPaso] = useState<Paso>(repitiendo ? 'aviso' : 'bienvenida');
  const [sentido, setSentido] = useState<1 | -1>(1);
  const [respuestas, setRespuestas] = useState<Respuestas>(() => (perfilPrevio ? respuestasDePerfil(perfilPrevio) : {}));
  const [avisoLeido, setAvisoLeido] = useState(false);
  const [editando, setEditando] = useState(false);
  const [calculando, setCalculando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [final, setFinal] = useState<{ perfil: Perfil; resultado: PlanDePerfil } | null>(null);

  // Retomar donde se dejó: se lee el borrador una vez, al abrir.
  useEffect(() => {
    if (sinInstalar) return;
    let vigente = true;
    leerBorrador(tipoDeBorrador, perfilPrevio)
      .then((borrador) => {
        if (!vigente || !borrador) return;
        const pasos = recorrido(borrador.respuestas, repitiendo);
        const guardado = pasos.find((uno) => uno === borrador.paso);
        setRespuestas(borrador.respuestas);
        setAvisoLeido(borrador.avisoLeido);
        setEditando(borrador.editando && guardado !== undefined && guardado !== 'resumen');
        // Si el paso guardado ya no existe (cambió el cuestionario), se va a lo primero que falte.
        setPaso(guardado ?? primeraIncompleta(borrador.respuestas, hoy)?.campo ?? 'resumen');
      })
      .catch(() => {
        // Sin borrador legible se empieza de cero: no hay nada que recuperar.
      })
      .finally(() => {
        if (vigente) setCargado(true);
      });
    return () => {
      vigente = false;
    };
    // Solo al montar: `hoy` puede cambiar después sin que haya que releer el borrador.
  }, []);

  /*
   * Guardar con cada cambio, al momento y sin espera. Antes se esperaban 250 ms mientras se escribía, y
   * recargar dentro de esa espera perdía lo último. Guardar al ocultarse o cerrarse la página no lo arregla:
   * medido en WebKit, la escritura que se lanza en «pagehide» empieza pero no llega a completarse antes de
   * que la página se descargue. Cada guardado es un registro pequeño, así que guardar en cada cambio
   * (también al arrastrar la regla) no pesa.
   */
  const terminado = useRef(false);
  useEffect(() => {
    if (!cargado || sinInstalar || paso === 'resultado') return;
    // Tras salir o entrar en la app el borrador se borra: un guardado rezagado no debe resucitarlo.
    if (terminado.current) return;
    guardarBorrador({ paso, respuestas, avisoLeido, editando }, new Date(), tipoDeBorrador, perfilPrevio).catch(() => {
      // Si no se puede guardar, el cuestionario sigue: solo se pierde el poder retomarlo.
    });
  }, [cargado, sinInstalar, paso, respuestas, avisoLeido, editando, tipoDeBorrador, perfilPrevio]);

  const pasos = useMemo(() => recorrido(respuestas, repitiendo), [respuestas, repitiendo]);
  const pregunta = paso === 'bienvenida' || paso === 'aviso' || paso === 'expertos' || paso === 'resumen' || paso === 'resultado' ? null : preguntaDe(paso);
  const efectivas = conPartida(respuestas, pregunta);

  const ir = (destino: Paso, haciaDelante: boolean): void => {
    setSentido(haciaDelante ? 1 : -1);
    setPaso(destino);
    if (destino === 'resumen' || destino === 'resultado') setEditando(false);
  };

  /** Lo primero que falta por responder o que ha dejado de valer, con unas respuestas dadas. */
  const pendiente = (unas: Respuestas): Paso | null => {
    if (!avisoCompleto(unas, avisoLeido)) return 'aviso';
    return primeraIncompleta(unas, hoy)?.campo ?? null;
  };

  /** Avanza desde el paso actual con las respuestas ya actualizadas. */
  const avanzar = (unas: Respuestas): void => {
    if (editando) {
      // Corrigiendo desde el resumen: se vuelve a él, salvo que el cambio haya dejado algo sin responder.
      ir(pendiente(unas) ?? 'resumen', true);
      return;
    }
    const orden = recorrido(unas, repitiendo);
    const siguiente = orden[orden.indexOf(paso) + 1];
    ir(siguiente ?? 'resumen', true);
  };

  const continuar = (): void => {
    if (efectivas !== respuestas) setRespuestas(efectivas);
    avanzar(efectivas);
  };

  const saltar = (): void => {
    if (!pregunta) return;
    // Lo saltado queda sin responder; con la grasa se va también cómo se midió.
    const nuevas = aplicar(respuestas, {
      [pregunta.campo]: undefined,
      ...(pregunta.campo === 'grasaPct' ? { grasaFiable: undefined } : {}),
    });
    setRespuestas(nuevas);
    avanzar(nuevas);
  };

  const volver = (): void => {
    if (paso === 'resultado' || editando) {
      ir('resumen', false);
      return;
    }
    const anterior = pasos[pasos.indexOf(paso) - 1];
    if (anterior) ir(anterior, false);
    else salir();
  };

  /** Al repetir: salir sin cambiar nada. Se borra el borrador de la repetición para que no quede huérfano. */
  const salir = (): void => {
    if (!alCancelar) return;
    terminado.current = true;
    borrarBorrador(tipoDeBorrador)
      .catch(() => undefined)
      .finally(alCancelar);
  };

  const editar = (destino: Paso): void => {
    setEditando(true);
    setSentido(-1);
    setPaso(destino);
  };

  const calcular = async (): Promise<void> => {
    setFallo(false);
    setCalculando(true);
    try {
      const validado = esquemaPerfil.safeParse(perfilDeRespuestas(respuestas, hoy));
      if (!validado.success) throw new Error('Las respuestas no forman un perfil válido');
      // Todas las cifras las da el motor; si algún dato queda fuera de sus límites, no se guarda nada.
      const resultado = planDePerfil(validado.data, hoy);
      await guardarPerfil(validado.data, new Date());
      void pedirAlmacenamientoPersistente();
      await borrarBorrador(tipoDeBorrador);
      setFinal({ perfil: validado.data, resultado });
      ir('resultado', true);
    } catch {
      setFallo(true);
    } finally {
      setCalculando(false);
    }
  };

  const entrar = (): void => {
    if (!final) return;
    const { perfil } = final;
    terminado.current = true;
    // Si se volvió al resumen desde el resultado, el borrador se guardó otra vez: ya no hace falta.
    borrarBorrador(tipoDeBorrador)
      .catch(() => undefined)
      .finally(() => alTerminar(perfil));
  };

  if (sinInstalar) {
    return (
      <div className="arranque">
        <GuiaDeInstalacion />
      </div>
    );
  }
  // Leer el borrador lleva unos milisegundos: mientras, el fondo del tema, sin indicador (03-movimiento.md, 3.19).
  if (!cargado) return <div className="arranque" aria-busy="true" />;

  // En el primer paso no hay a dónde volver (al repetir, se sale con el botón de cerrar).
  const puedeVolver = pasos.indexOf(paso) > 0 || paso === 'resultado' || editando;
  const delTramo = pregunta ? preguntasVisibles(respuestas).filter((una) => una.tramo === pregunta.tramo) : [];
  const numero = pregunta ? delTramo.findIndex((una) => una.campo === pregunta.campo) + 1 : 0;

  let contenido;
  if (paso === 'bienvenida') {
    contenido = <Bienvenida alEmpezar={() => ir('aviso', true)} alRestaurarCopia={alRestaurarCopia} />;
  } else if (paso === 'aviso') {
    contenido = (
      <AvisoDeSeguridad
        respuestas={respuestas}
        leido={avisoLeido}
        alResponder={(campo, valor) => setRespuestas((actuales) => ({ ...actuales, [campo]: valor }))}
        alLeer={setAvisoLeido}
        alContinuar={continuar}
      />
    );
  } else if (paso === 'expertos') {
    contenido = <PresentacionDeExpertos alContinuar={continuar} />;
  } else if (paso === 'resumen') {
    contenido = (
      <Resumen
        respuestas={respuestas}
        hoy={hoy}
        avisoHecho={avisoCompleto(respuestas, avisoLeido)}
        calculando={calculando}
        alEditar={editar}
        alEditarSalud={() => editar('aviso')}
        alCalcular={() => void calcular()}
      />
    );
  } else if (paso === 'resultado') {
    contenido = final && (
      <div className="arranque__lienzo">
        <div className="arranque__cuerpo">
          <Titulo>{final.resultado.ok ? 'Tu plan de partida' : 'Sin cifras de dieta'}</Titulo>
          {/* Recién calculado, el objetivo empieza hoy: el aviso de plazo terminado (F2) solo saldría con una fecha ya pasada. */}
          <ResumenDePlan resultado={final.resultado} vigencia={vigenciaDelObjetivo(final.perfil.objetivo, hoy)} />
        </div>
        <div className="arranque__pie arranque__pie--filete">
          {!final.resultado.ok && (
            <Boton variante="secundario" anchoCompleto onClick={volver}>
              Revisar respuestas
            </Boton>
          )}
          <Boton anchoCompleto onClick={entrar}>
            Entrar en la app
          </Boton>
        </div>
      </div>
    );
  } else if (pregunta) {
    contenido = (
      <PantallaDePregunta
        pregunta={pregunta}
        respuestas={efectivas}
        hoy={hoy}
        abreTramo={numero === 1}
        editando={editando}
        sinResponder={respuestas[pregunta.campo] === undefined}
        alCambiar={(cambio) => setRespuestas((actuales) => aplicar(actuales, cambio))}
        alContinuar={continuar}
        alSaltar={saltar}
        alIrA={(campo) => ir(campo, false)}
      />
    );
  }

  return (
    <>
      <FondoDeHoja className="arranque">
        <header className="arranque__cabecera">
          {puedeVolver ? (
            <Boton
              variante="icono"
              etiqueta="Atrás"
              icono={<CaretLeftIcon className="icono icono--m" aria-hidden="true" />}
              onClick={volver}
            />
          ) : (
            <span className="arranque__hueco" />
          )}
          {pregunta ? (
            <Progreso tramo={pregunta.tramo} numero={numero} total={delTramo.length} />
          ) : (
            <span className="arranque__centro" />
          )}
          {/* Una vez calculado el plan, el perfil nuevo ya está guardado: «salir sin cambiar nada» dejaría de ser verdad. */}
          {alCancelar && final === null ? (
            <Boton
              variante="icono"
              etiqueta="Salir sin cambiar nada"
              icono={<XIcon className="icono icono--m" aria-hidden="true" />}
              onClick={salir}
            />
          ) : (
            <span className="arranque__hueco" />
          )}
        </header>

        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={paso}
            className="arranque__paso"
            initial={{ opacity: 0, x: sentido * mov.t.dist.media }}
            animate={{ opacity: 1, x: 0, transition: mov.curva('media', 'entrar') }}
            exit={{ opacity: 0, transition: { duration: mov.t.dur.toque, ease: 'linear' } }}
          >
            {contenido}
          </m.div>
        </AnimatePresence>
      </FondoDeHoja>

      <Aviso
        abierto={fallo}
        variante="error"
        texto="Algo ha fallado. No se ha perdido nada"
        alCerrar={() => setFallo(false)}
        alReintentar={() => void calcular()}
      />
    </>
  );
}
