import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { CheckCircleIcon, InfoIcon, WarningCircleIcon } from '@phosphor-icons/react';
import type { Dominio } from '../../ui/dominio';
import { NOMBRE_DE_TRAMO, TRAMOS } from './preguntas';
import type { Tramo } from './preguntas';

/* Piezas de maquetación comunes a todos los pasos del primer arranque. */

export const DOMINIO_DE_TRAMO: Record<Tramo, Dominio> = {
  tu: 'neutro',
  objetivo: 'neutro',
  comida: 'nutricion',
  entreno: 'entreno',
};

/**
 * Título del paso. Recibe el foco al aparecer, para que un lector de pantalla
 * anuncie la pantalla nueva y el teclado externo siga desde arriba.
 */
export function Titulo({ children, centrado = false }: { children: ReactNode; centrado?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const enfocado = useRef(false);
  // En el mismo instante en que se monta, antes de que nadie pueda tocar nada, y una sola vez:
  // en desarrollo React repite los efectos un momento después, y le quitaría el foco a un campo ya tocado.
  useLayoutEffect(() => {
    if (enfocado.current) return;
    enfocado.current = true;
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className={`arranque__titulo${centrado ? ' arranque__titulo--centrado' : ''}`}>
      {children}
    </h1>
  );
}

interface ProgresoProps {
  tramo: Tramo;
  /** Posición de la pregunta dentro de su tramo, empezando en 1. */
  numero: number;
  /** Preguntas que tiene el tramo. */
  total: number;
}

/** Barra de progreso de cuatro segmentos, uno por tramo (7.1.4). Solo se anima con `transform`. */
export function Progreso({ tramo, numero, total }: ProgresoProps) {
  const actual = TRAMOS.indexOf(tramo);
  return (
    <div
      className="progreso"
      role="img"
      aria-label={`Tramo ${actual + 1} de ${TRAMOS.length}: ${NOMBRE_DE_TRAMO[tramo]}. Pregunta ${numero} de ${total}`}
    >
      {TRAMOS.map((uno, indice) => {
        const lleno = indice < actual ? 1 : indice === actual ? numero / total : 0;
        return (
          <span key={uno} className="progreso__segmento" data-dominio={DOMINIO_DE_TRAMO[uno]}>
            <span className="progreso__relleno" style={{ transform: `scaleX(${lleno})` }} />
          </span>
        );
      })}
    </div>
  );
}

interface RecuadroProps {
  /** `bien`: comprobado y correcto. `mal`: aviso de seguridad, no se puede seguir. `nota`: información. */
  estado: 'bien' | 'mal' | 'nota';
  children: ReactNode;
  /** Botón que resuelve lo que el recuadro explica. */
  accion?: ReactNode;
}

/** Recuadro con la respuesta del motor a lo elegido. Se anuncia a los lectores de pantalla al cambiar. */
export function Recuadro({ estado, children, accion }: RecuadroProps) {
  const Icono = estado === 'bien' ? CheckCircleIcon : estado === 'mal' ? WarningCircleIcon : InfoIcon;
  return (
    <div className="recuadro" data-estado={estado} role="status">
      <div className="recuadro__linea">
        <Icono className="icono icono--s recuadro__icono" weight={estado === 'nota' ? 'regular' : 'fill'} aria-hidden="true" />
        <p className="recuadro__texto">{children}</p>
      </div>
      {accion && <div className="recuadro__accion">{accion}</div>}
    </div>
  );
}
