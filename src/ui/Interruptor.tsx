import { m } from 'motion/react';
import type { Dominio } from './dominio';
import { useMovimiento } from './movimiento';
import './Interruptor.css';

interface InterruptorProps {
  /** Texto de la fila. Toda la fila es la zona de toque. */
  etiqueta: string;
  /** Línea de apoyo bajo la etiqueta. */
  descripcion?: string;
  activado: boolean;
  alCambiar: (activado: boolean) => void;
  dominio?: Dominio;
  desactivado?: boolean;
}

/**
 * Interruptor (02-interfaz.md, 6.12) dentro de su fila. El mando se desplaza
 * con el muelle `toque` y el color cambia en --mov-dur-rapida; con movimiento
 * reducido, solo el color. La otra señal además del color es la posición del mando.
 */
export function Interruptor({
  etiqueta,
  descripcion,
  activado,
  alCambiar,
  dominio = 'neutro',
  desactivado = false,
}: InterruptorProps) {
  const mov = useMovimiento();
  return (
    <button
      type="button"
      className="interruptor"
      role="switch"
      aria-checked={activado}
      disabled={desactivado}
      data-dominio={dominio}
      onClick={() => alCambiar(!activado)}
    >
      <span className="interruptor__texto">
        <span className="interruptor__etiqueta">{etiqueta}</span>
        {descripcion && <span className="interruptor__descripcion">{descripcion}</span>}
      </span>
      <span className="interruptor__pista" aria-hidden="true">
        <m.span
          className="interruptor__mando"
          initial={false}
          animate={{ x: activado ? mov.t.dist.interruptor : 0 }}
          transition={mov.reducido ? { duration: 0 } : mov.t.muelle.toque}
        />
      </span>
    </button>
  );
}
