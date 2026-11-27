import { useId } from 'react';
import type { ReactNode } from 'react';
import { m } from 'motion/react';
import type { Dominio } from './dominio';
import { useMovimiento } from './movimiento';
import './SelectorSegmentado.css';

export interface OpcionSegmentada<T extends string> {
  valor: T;
  etiqueta: string;
  /** Adorno a la izquierda del texto (por ejemplo, el avatar de un experto). */
  adorno?: ReactNode;
  /** Dominio de la pastilla cuando esta opción está elegida (conmutador de expertos). */
  dominio?: Dominio;
}

interface SelectorSegmentadoProps<T extends string> {
  /** De dos a cuatro opciones de igual ancho. */
  opciones: readonly OpcionSegmentada<T>[];
  valor: T;
  alCambiar: (valor: T) => void;
  /** Nombre accesible del grupo («Tema», «Rango»). */
  etiqueta: string;
  dominio?: Dominio;
  desactivado?: boolean;
}

/**
 * Selector segmentado (02-interfaz.md, 6.11). La pastilla de la opción activa
 * se desliza de una a otra con el muelle `interfaz` (03-movimiento.md, 3.22).
 * La otra señal además del color es la pastilla con contorno y `aria-pressed`.
 */
export function SelectorSegmentado<T extends string>({
  opciones,
  valor,
  alCambiar,
  etiqueta,
  dominio = 'neutro',
  desactivado = false,
}: SelectorSegmentadoProps<T>) {
  const mov = useMovimiento();
  const id = useId();

  const marcar = (elemento: HTMLElement, pulsado: boolean): void => {
    elemento.toggleAttribute('data-pulsado', pulsado);
  };

  return (
    <div className="segmentado" role="group" aria-label={etiqueta} data-desactivado={desactivado || undefined}>
      {opciones.map((opcion) => {
        const activa = opcion.valor === valor;
        return (
          <button
            key={opcion.valor}
            type="button"
            className="segmentado__opcion"
            aria-pressed={activa}
            disabled={desactivado}
            onClick={() => {
              if (!activa) alCambiar(opcion.valor);
            }}
            onPointerDown={(evento) => marcar(evento.currentTarget, true)}
            onPointerUp={(evento) => marcar(evento.currentTarget, false)}
            onPointerLeave={(evento) => marcar(evento.currentTarget, false)}
            onPointerCancel={(evento) => marcar(evento.currentTarget, false)}
          >
            {activa && (
              <m.span
                // Con movimiento reducido la pastilla cambia de sitio sin deslizarse.
                layoutId={mov.reducido ? undefined : `${id}-pastilla`}
                className="segmentado__pastilla"
                data-dominio={opcion.dominio ?? dominio}
                transition={mov.muelle('interfaz')}
              />
            )}
            <span className="segmentado__texto">
              {opcion.adorno}
              {opcion.etiqueta}
            </span>
          </button>
        );
      })}
    </div>
  );
}
