import type { ReactNode } from 'react';
import { m } from 'motion/react';
import { CaretRightIcon } from '@phosphor-icons/react';
import { usePulsacion } from './movimiento';
import './Tarjeta.css';

interface TarjetaProps {
  /** Título en cuerpo fuerte. */
  titulo?: string;
  /** Texto de apoyo bajo el título. */
  apoyo?: string;
  children?: ReactNode;
  /** Contenido ya hecho o que hoy no pide nada: baja a --opacidad-atenuado y todo su texto pasa a texto principal. */
  atenuada?: boolean;
  /** Si se indica, toda la tarjeta es pulsable, abre un detalle y lleva una flecha a la derecha. */
  alPulsar?: () => void;
  /** Nombre accesible de la tarjeta pulsable, si el título no basta. */
  etiqueta?: string;
  className?: string;
}

/** Tarjeta (02-interfaz.md, 6.4): informativa o pulsable. */
export function Tarjeta({ titulo, apoyo, children, atenuada = false, alPulsar, etiqueta, className }: TarjetaProps) {
  const clases = ['tarjeta', atenuada ? 'tarjeta--atenuada' : '', className ?? ''].filter(Boolean).join(' ');
  const interior = (
    <>
      {titulo && <span className="tarjeta__titulo">{titulo}</span>}
      {apoyo && <span className="tarjeta__apoyo">{apoyo}</span>}
      {children}
    </>
  );

  if (alPulsar) {
    // Dentro de un botón solo cabe contenido de línea: el envoltorio es un <span>.
    return (
      <TarjetaPulsable clases={clases} alPulsar={alPulsar} etiqueta={etiqueta}>
        <span className="tarjeta__contenido">{interior}</span>
      </TarjetaPulsable>
    );
  }
  return (
    <div className={clases}>
      <div className="tarjeta__contenido">{interior}</div>
    </div>
  );
}

interface TarjetaPulsableProps {
  clases: string;
  alPulsar: () => void;
  etiqueta?: string;
  children: ReactNode;
}

function TarjetaPulsable({ clases, alPulsar, etiqueta, children }: TarjetaPulsableProps) {
  const pulsacion = usePulsacion<HTMLButtonElement>('tarjeta');
  return (
    <m.button
      {...pulsacion}
      type="button"
      className={`${clases} tarjeta--pulsable`}
      onClick={alPulsar}
      aria-label={etiqueta}
    >
      {children}
      <CaretRightIcon className="icono icono--s tarjeta__flecha" aria-hidden="true" />
    </m.button>
  );
}
