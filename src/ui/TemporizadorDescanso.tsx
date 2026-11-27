import { useEffect, useRef, useState } from 'react';
import { m } from 'motion/react';
import { Boton } from './Boton';
import { formatearTiempo } from './formato';
import { pulso, useMovimiento } from './movimiento';
import { programarDescanso } from './sonido';
import './TemporizadorDescanso.css';

interface TemporizadorDescansoProps {
  /** Duración del descanso, en segundos. */
  segundos: number;
  /** Texto de la siguiente serie: «Siguiente: 60 kg × 8». */
  siguiente?: string;
  /** Llamada a la acción que sustituye a la cifra al terminar. */
  llamada?: string;
  /** Segundos que suman o restan los botones. */
  paso?: number;
  /** El descanso ha terminado y el panel se ha retirado: vuelve la pantalla de serie. */
  alTerminar: () => void;
  /** Se ha saltado el descanso. */
  alSaltar: () => void;
}

type Fase = 'contando' | 'fin' | 'saliendo';

/**
 * Temporizador de descanso (02-interfaz.md, 6.25; 03-movimiento.md, 3.13).
 * El tiempo se calcula siempre contra la hora de fin, no contando ticks: al
 * volver de segundo plano se recalcula. El anillo se vacía con una sola
 * transición CSS lineal. `cuenta` y `fin-descanso` se programan sobre el reloj
 * del audio. Pensado para ir dentro de un contenedor con data-tema="oscuro".
 */
export function TemporizadorDescanso({
  segundos,
  siguiente,
  llamada = 'Vamos',
  paso = 15,
  alTerminar,
  alSaltar,
}: TemporizadorDescansoProps) {
  const mov = useMovimiento();
  const [restante, setRestante] = useState(segundos);
  const [fase, setFase] = useState<Fase>('contando');
  const [anuncio, setAnuncio] = useState(`Descanso: ${segundos} segundos`);
  const saltado = useRef(false);

  const horaFin = useRef(0);
  const totalMs = useRef(segundos * 1000);
  const relleno = useRef<SVGCircleElement>(null);
  const anillo = useRef<HTMLDivElement>(null);
  const cifra = useRef<HTMLSpanElement>(null);
  const tic = useRef(0);
  const reajuste = useRef(0);
  const cancelarSonidos = useRef<() => void>(() => undefined);

  // Los avisos al padre se leen de una referencia: así el descanso no se reinicia si el padre vuelve a pintar.
  const alTerminarRef = useRef(alTerminar);
  const alSaltarRef = useRef(alSaltar);
  useEffect(() => {
    alTerminarRef.current = alTerminar;
    alSaltarRef.current = alSaltar;
  });

  const { reducido } = mov;
  const durMedia = mov.t.dur.media;
  const esperaFin = mov.t.dur.esperaFinDescanso;
  const { pulsoCifra, ola } = mov.t.escala;

  /** Coloca el anillo en la proporción actual y lo deja vaciándose de forma lineal hasta el final. */
  const sincronizarAnillo = (conAjuste: boolean): void => {
    const trazo = relleno.current;
    if (!trazo) return;
    window.clearTimeout(reajuste.current);
    const quedanMs = Math.max(0, horaFin.current - Date.now());
    const proporcion = totalMs.current > 0 ? Math.min(1, quedanMs / totalMs.current) : 0;

    if (conAjuste) {
      // Al sumar o restar segundos, el anillo va a su nueva proporción y la cuenta sigue.
      trazo.style.transition = 'stroke-dashoffset var(--mov-dur-media) var(--mov-curva-mover)';
      trazo.style.strokeDashoffset = String(1 - proporcion);
      reajuste.current = window.setTimeout(() => sincronizarAnillo(false), durMedia * 1000);
      return;
    }
    trazo.style.transition = 'none';
    trazo.style.strokeDashoffset = String(1 - proporcion);
    void trazo.getBoundingClientRect(); // fija el punto de partida antes de arrancar la transición
    trazo.style.transition = `stroke-dashoffset ${quedanMs}ms linear`;
    trazo.style.strokeDashoffset = '1';
  };

  const programarSonidos = (): void => {
    cancelarSonidos.current();
    const quedan = (horaFin.current - Date.now()) / 1000;
    cancelarSonidos.current = quedan > 0 ? programarDescanso(quedan) : () => undefined;
  };

  /** Lógica del segundo: un temporizador alineado con el cambio de segundo, siempre contra la hora real. */
  const avanzar = (): void => {
    window.clearTimeout(tic.current);
    const quedanMs = horaFin.current - Date.now();
    if (quedanMs <= 0) {
      setRestante(0);
      setFase((actual) => (actual === 'contando' ? 'fin' : actual));
      return;
    }
    const quedan = Math.ceil(quedanMs / 1000);
    setRestante(quedan);
    tic.current = window.setTimeout(avanzar, quedanMs - (quedan - 1) * 1000 + 1);
  };

  // Arranque, y vuelta de segundo plano: se recalcula todo con la hora real.
  useEffect(() => {
    horaFin.current = Date.now() + segundos * 1000;
    totalMs.current = segundos * 1000;
    sincronizarAnillo(false);
    programarSonidos();
    avanzar();

    const alVolver = (): void => {
      if (document.visibilityState !== 'visible') return;
      if (horaFin.current - Date.now() <= 0) {
        // Si al volver el descanso ya terminó, se muestra terminado, sin sonido ni cambio de fondo.
        cancelarSonidos.current();
        alTerminarRef.current();
        return;
      }
      sincronizarAnillo(false);
      programarSonidos();
      avanzar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.clearTimeout(tic.current);
      window.clearTimeout(reajuste.current);
      cancelarSonidos.current();
    };
    // Solo al montar: el descanso arranca una vez, con la duración recibida entonces.
  }, []);

  // Últimos 3 segundos: la cifra da un pulso en cada uno. Avisos para VoiceOver: a los 10 s y al final.
  useEffect(() => {
    if (fase !== 'contando') return;
    if (restante >= 1 && restante <= 3 && restante < segundos) pulso(cifra.current, pulsoCifra, 'toque');
    if (restante === 10) setAnuncio('Quedan 10 segundos');
  }, [restante, fase, segundos, pulsoCifra]);

  // Final: pulso del anillo y, a los 800 ms, el panel se retira.
  useEffect(() => {
    if (fase !== 'fin') return;
    setAnuncio('Descanso terminado');
    pulso(anillo.current, ola, 'vivo');
    const espera = window.setTimeout(() => setFase('saliendo'), esperaFin * 1000);
    return () => window.clearTimeout(espera);
  }, [fase, ola, esperaFin]);

  const ajustar = (delta: number): void => {
    if (fase !== 'contando') return;
    const ahora = Date.now();
    const quedanMs = Math.max(0, horaFin.current - ahora + delta * 1000);
    horaFin.current = ahora + quedanMs;
    totalMs.current = Math.max(totalMs.current + delta * 1000, quedanMs, 1000);
    sincronizarAnillo(true);
    programarSonidos();
    avanzar();
  };

  const saltar = (): void => {
    if (fase === 'saliendo') return;
    // Saltar: sin sonido; se cancelan los sonidos programados.
    saltado.current = true;
    cancelarSonidos.current();
    window.clearTimeout(tic.current);
    setFase('saliendo');
  };

  const fundido = { duration: mov.t.dur.rapida, ease: 'linear' as const };

  return (
    <m.div
      className="descanso"
      data-fase={saltado.current ? 'contando' : fase === 'saliendo' ? 'fin' : fase}
      initial={{ opacity: 0, y: mov.t.dist.media }}
      animate={
        fase === 'saliendo'
          ? { opacity: 0, y: mov.t.dist.media, transition: mov.curva('rapida', 'salir') }
          : { opacity: 1, y: 0, transition: mov.muelle('interfaz') }
      }
      onAnimationComplete={() => {
        if (fase !== 'saliendo') return;
        if (saltado.current) alSaltarRef.current();
        else alTerminarRef.current();
      }}
    >
      <span className="descanso__fondo-fin" aria-hidden="true" />
      <p className="solo-lector" role="status">
        {anuncio}
      </p>

      <div ref={anillo} className="descanso__anillo">
        <svg className="descanso__svg" aria-hidden="true" focusable="false">
          <circle className="descanso__pista" cx="50%" cy="50%" r="50%" />
          <circle ref={relleno} className="descanso__relleno" cx="50%" cy="50%" r="50%" pathLength={1} />
        </svg>
        <div className="descanso__centro">
          {fase === 'contando' ? (
            <>
              <span className="descanso__etiqueta">Descanso</span>
              <span ref={cifra} className="descanso__cifra" role="timer" aria-live="off">
                {formatearTiempo(restante)}
              </span>
            </>
          ) : (
            <m.span
              className="descanso__llamada"
              initial={reducido ? { opacity: 0 } : { scale: mov.t.escala.llamada, opacity: 1 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={reducido ? fundido : mov.t.muelle.vivo}
            >
              {llamada}
            </m.span>
          )}
        </div>
      </div>

      {siguiente && <p className="descanso__siguiente">{siguiente}</p>}

      <div className="descanso__botones">
        <Boton
          variante="secundario"
          className="descanso__boton descanso__boton--cifra"
          onClick={() => ajustar(-paso)}
          aria-label={`Restar ${paso} segundos`}
        >
          −{paso}&nbsp;s
        </Boton>
        <Boton
          variante="secundario"
          className="descanso__boton descanso__boton--cifra"
          onClick={() => ajustar(paso)}
          aria-label={`Sumar ${paso} segundos`}
        >
          +{paso}&nbsp;s
        </Boton>
        <Boton variante="secundario" className="descanso__boton" onClick={saltar} aria-label="Saltar descanso">
          Saltar
        </Boton>
      </div>
    </m.div>
  );
}
