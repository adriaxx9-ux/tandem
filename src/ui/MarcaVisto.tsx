import { m } from 'motion/react';
import type { Transition } from 'motion/react';
import { useMovimiento } from './movimiento';
import './MarcaVisto.css';

interface MarcaVistoProps {
  /** Si la marca está dibujada. Al pasar a true, el trazo se dibuja (03-movimiento.md, 3.10). */
  visible: boolean;
  /** Retardo del trazo en segundos. Por defecto, --mov-escalon-largo (80 ms). */
  retardo?: number;
  /** Aparece ya dibujada, sin animar la primera vez. */
  sinAnimarAlMontar?: boolean;
}

/**
 * Marca de visto cuyo trazo se dibuja. Misma forma que el icono `CheckIcon` en
 * peso `bold`, pero como trazo para poder dibujarlo. Hereda color y tamaño.
 */
export function MarcaVisto({ visible, retardo, sinAnimarAlMontar = false }: MarcaVistoProps) {
  const mov = useMovimiento();
  const espera = retardo ?? mov.t.dur.escalonLargo;
  const dibujada = { pathLength: 1, opacity: 1 };
  // Con movimiento reducido no se dibuja el trazo: la marca entera aparece con un fundido.
  const oculta = { pathLength: mov.reducido ? 1 : 0, opacity: 0 };
  const fundido: Transition = { duration: mov.t.dur.rapida, ease: 'linear' };

  let transicion: Transition = fundido;
  if (visible && !mov.reducido) {
    transicion = {
      pathLength: mov.curva('rapida', 'entrar', espera),
      // La opacidad salta a 1 justo cuando empieza el trazo, para que el extremo redondo no asome antes.
      opacity: { duration: 0, delay: espera },
    };
  }

  return (
    <svg className="marca-visto" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      <m.polyline
        className="marca-visto__trazo"
        points="40 144 96 200 224 72"
        initial={sinAnimarAlMontar && visible ? dibujada : oculta}
        animate={visible ? dibujada : oculta}
        transition={transicion}
      />
    </svg>
  );
}
