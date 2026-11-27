import { m } from 'motion/react';
import { AvatarExperto, EXPERTOS } from './AvatarExperto';
import type { Experto } from './AvatarExperto';
import { useMovimiento } from './movimiento';
import './IndicadorEscribiendo.css';

interface IndicadorEscribiendoProps {
  experto: Experto;
}

/**
 * Indicador de «escribiendo» (02-interfaz.md, 6.18; 03-movimiento.md, 3.18):
 * burbuja del experto con tres puntos, y su avatar en estado «pensando».
 * El bucle de los puntos es CSS. Para que salga con fundido, va dentro de `AnimatePresence`.
 */
export function IndicadorEscribiendo({ experto }: IndicadorEscribiendoProps) {
  const mov = useMovimiento();
  return (
    <m.div
      className="escribiendo"
      role="status"
      aria-label={`${EXPERTOS[experto].nombre} está escribiendo`}
      initial={{ opacity: 0, y: mov.t.dist.corta }}
      animate={{ opacity: 1, y: 0, transition: mov.curva('rapida', 'entrar') }}
      exit={{ opacity: 0, transition: { duration: mov.t.dur.toque, ease: 'linear' } }}
    >
      <AvatarExperto experto={experto} estado="pensando" decorativo />
      <span className="escribiendo__burbuja" aria-hidden="true">
        <span className="escribiendo__punto" />
        <span className="escribiendo__punto" />
        <span className="escribiendo__punto" />
      </span>
    </m.div>
  );
}
