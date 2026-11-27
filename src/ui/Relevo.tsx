import { useRef } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { useMovimiento } from './movimiento';
import './Relevo.css';

interface RelevoProps {
  /** Texto de la cifra, ya con formato. */
  texto: string;
  /** Valor numérico: decide el sentido del relevo (al subir, la nueva entra desde abajo). */
  valor: number;
}

/**
 * Relevo vertical de una cifra pequeña (03-movimiento.md, 3.11 y 3.22): la
 * vieja se va en --mov-dur-toque y la nueva entra en --mov-dur-rapida. Los
 * toques seguidos no hacen cola. Con movimiento reducido, cambio directo.
 */
export function Relevo({ texto, valor }: RelevoProps) {
  const mov = useMovimiento();
  const anterior = useRef(valor);
  const sentido = useRef(1);
  if (valor !== anterior.current) {
    sentido.current = valor > anterior.current ? 1 : -1;
    anterior.current = valor;
  }
  const d = mov.t.dist.corta * sentido.current;

  if (mov.reducido) {
    return <span className="relevo">{texto}</span>;
  }

  return (
    <span className="relevo">
      <AnimatePresence initial={false}>
        <m.span
          key={texto}
          className="relevo__cifra"
          initial={{ y: d, opacity: 0 }}
          animate={{ y: 0, opacity: 1, transition: mov.curva('rapida', 'entrar') }}
          exit={{ y: -d, opacity: 0, transition: mov.curva('toque', 'salir') }}
        >
          {texto}
        </m.span>
      </AnimatePresence>
    </span>
  );
}
