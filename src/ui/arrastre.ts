/**
 * Gestos de arrastre con los umbrales de 03-movimiento.md (2.4): el panel sigue
 * al dedo 1:1, se puede agarrar a mitad de una animación y, al soltar, se
 * completa si supera --mov-gesto-umbral del recorrido o --mov-gesto-velocidad.
 * Lo usan la hoja inferior (eje vertical) y la vuelta de un detalle (eje horizontal).
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as EventoPuntero, RefObject } from 'react';
import { animate, useMotionValue } from 'motion/react';
import type { MotionValue } from 'motion/react';
import { useMovimiento } from './movimiento';

type Eje = 'x' | 'y';

export interface PanelDeslizante {
  /** El panel sigue en el DOM (abierto o terminando de cerrarse). */
  montado: boolean;
  /** Desplazamiento en píxeles: 0 abierto, `recorrido` cerrado. */
  posicion: MotionValue<number>;
  /** Opacidad del panel: solo cambia con movimiento reducido (entra y sale con fundido). */
  presencia: MotionValue<number>;
  /** Recorrido total en píxeles (alto o ancho del panel). */
  recorrido: () => number;
  /** Resuelve el gesto al soltar: cierra (con la velocidad del dedo) o vuelve a su sitio. */
  soltar: (completar: boolean, velocidad: number, alCerrar: () => void) => void;
}

/**
 * Panel que entra deslizándose desde fuera (hoja desde abajo, detalle desde la
 * derecha) con el muelle `interfaz`. Con movimiento reducido, fundido.
 */
export function usePanelDeslizante<T extends HTMLElement>(
  abierto: boolean,
  ref: RefObject<T | null>,
  eje: Eje,
): PanelDeslizante {
  const mov = useMovimiento();
  const [montado, setMontado] = useState(abierto);
  const posicion = useMotionValue(0);
  const presencia = useMotionValue(1);
  const recorrido = useRef(0);
  const recienMontado = useRef(true);
  const velocidadDeSalida = useRef(0);

  if (abierto && !montado) setMontado(true);

  const { reducido } = mov;
  const fundido = mov.t.dur.rapida;
  const muelle = mov.t.muelle.interfaz;

  useLayoutEffect(() => {
    if (!montado) return;
    const elemento = ref.current;
    if (!elemento) return;
    const total = eje === 'y' ? elemento.offsetHeight : elemento.offsetWidth;
    recorrido.current = total;

    if (abierto) {
      if (recienMontado.current) {
        recienMontado.current = false;
        posicion.jump(reducido ? 0 : total);
        presencia.jump(reducido ? 0 : 1);
      }
      if (reducido) {
        posicion.set(0);
        const control = animate(presencia, 1, { duration: fundido, ease: 'linear' });
        return () => control.stop();
      }
      presencia.set(1);
      const control = animate(posicion, 0, muelle);
      return () => control.stop();
    }

    const terminar = (): void => {
      recienMontado.current = true;
      setMontado(false);
    };
    if (reducido) {
      const control = animate(presencia, 0, {
        duration: fundido,
        ease: 'linear',
        onComplete: () => {
          // Deja la posición como la de un panel cerrado, igual que en la versión completa.
          posicion.jump(total);
          terminar();
        },
      });
      return () => control.stop();
    }
    const velocidad = velocidadDeSalida.current;
    velocidadDeSalida.current = 0;
    const control = animate(posicion, total, { ...muelle, velocity: velocidad, onComplete: terminar });
    return () => control.stop();
  }, [abierto, montado, reducido, fundido, muelle, eje, posicion, presencia, ref]);

  const soltar = (completar: boolean, velocidad: number, alCerrar: () => void): void => {
    if (completar) {
      velocidadDeSalida.current = velocidad;
      alCerrar();
      return;
    }
    if (reducido) {
      posicion.set(0);
      return;
    }
    animate(posicion, 0, { ...muelle, velocity: velocidad });
  };

  return { montado, posicion, presencia, recorrido: () => recorrido.current, soltar };
}

interface OpcionesArrastre {
  eje: Eje;
  posicion: MotionValue<number>;
  recorrido: () => number;
  /** Se llama al soltar con la decisión (según umbral y velocidad) y la velocidad en px/s. */
  alSoltar: (completar: boolean, velocidad: number) => void;
  /** Devuelve false para no iniciar el arrastre desde ese punto. */
  puedeEmpezar?: (evento: EventoPuntero<HTMLElement>) => boolean;
}

interface Gesto {
  puntero: number;
  origen: number;
  base: number;
  activo: boolean;
  muestras: { t: number; p: number }[];
}

/** Ventana, en ms, sobre la que se mide la velocidad del dedo al soltar. */
const VENTANA_VELOCIDAD_MS = 100;

/**
 * Manejadores de puntero para arrastrar un panel hacia su salida. En sentido
 * contrario aplica la resistencia de --mov-gesto-resistencia.
 */
export function useArrastre({ eje, posicion, recorrido, alSoltar, puedeEmpezar }: OpcionesArrastre) {
  const mov = useMovimiento();
  const gesto = useRef<Gesto | null>(null);
  const { umbral, velocidad: velocidadMinima, resistencia, holgura } = mov.t.gesto;

  const leer = (evento: EventoPuntero<HTMLElement>): number => (eje === 'y' ? evento.clientY : evento.clientX);

  const onPointerDown = (evento: EventoPuntero<HTMLElement>): void => {
    if (evento.pointerType === 'mouse' && evento.button !== 0) return;
    if (puedeEmpezar && !puedeEmpezar(evento)) return;
    gesto.current = { puntero: evento.pointerId, origen: leer(evento), base: 0, activo: false, muestras: [] };
  };

  const onPointerMove = (evento: EventoPuntero<HTMLElement>): void => {
    const g = gesto.current;
    if (!g || g.puntero !== evento.pointerId) return;
    const ahora = leer(evento);

    if (!g.activo) {
      // Hasta superar la holgura es un toque, no un gesto: los botones de dentro siguen funcionando.
      if (Math.abs(ahora - g.origen) < holgura) return;
      g.activo = true;
      posicion.stop();
      g.base = posicion.get();
      g.origen = ahora;
      evento.currentTarget.setPointerCapture(evento.pointerId);
    }

    const destino = g.base + (ahora - g.origen);
    posicion.set(destino < 0 ? destino * resistencia : destino);

    const t = evento.timeStamp;
    g.muestras.push({ t, p: ahora });
    while (g.muestras.length > 2 && t - (g.muestras[0]?.t ?? t) > VENTANA_VELOCIDAD_MS) g.muestras.shift();
  };

  const terminar = (evento: EventoPuntero<HTMLElement>, cancelado: boolean): void => {
    const g = gesto.current;
    if (!g || g.puntero !== evento.pointerId) return;
    gesto.current = null;
    if (!g.activo) return;
    if (evento.currentTarget.hasPointerCapture(evento.pointerId)) {
      evento.currentTarget.releasePointerCapture(evento.pointerId);
    }

    // Velocidad del dedo justo antes de soltar. Si llevaba un rato quieto, es cero:
    // las muestras anteriores a la ventana no cuentan.
    const recientes = g.muestras.filter((muestra) => evento.timeStamp - muestra.t <= VENTANA_VELOCIDAD_MS);
    const primera = recientes[0];
    const ultima = recientes[recientes.length - 1];
    const dt = primera && ultima ? (ultima.t - primera.t) / 1000 : 0;
    const velocidad = primera && ultima && dt > 0 ? (ultima.p - primera.p) / dt : 0;
    const completar = !cancelado && (posicion.get() > umbral * recorrido() || velocidad > velocidadMinima);
    alSoltar(completar, cancelado ? 0 : velocidad);
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (evento: EventoPuntero<HTMLElement>) => terminar(evento, false),
    onPointerCancel: (evento: EventoPuntero<HTMLElement>) => terminar(evento, true),
  };
}
