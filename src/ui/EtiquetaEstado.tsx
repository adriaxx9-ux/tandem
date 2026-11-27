import type { ReactNode } from 'react';
import { m } from 'motion/react';
import type { DominioCompleto } from './dominio';
import { useMovimiento } from './movimiento';
import './EtiquetaEstado.css';

interface EtiquetaEstadoProps {
  /** Neutra («Aproximado»), de dominio («Comprobado») o logro («Récord»). */
  variante?: 'neutra' | 'dominio' | 'logro';
  dominio?: DominioCompleto;
  /** Icono de --icono-xs a la izquierda. */
  icono?: ReactNode;
  /** Un brillo diagonal cruza la etiqueta una vez al aparecer (03-movimiento.md, 3.16). */
  conBrillo?: boolean;
  children: ReactNode;
}

/** Etiqueta de estado, no pulsable (02-interfaz.md, 6.24). */
export function EtiquetaEstado({
  variante = 'neutra',
  dominio = 'neutro',
  icono,
  conBrillo = false,
  children,
}: EtiquetaEstadoProps) {
  const mov = useMovimiento();
  return (
    <span className={`etiqueta-estado etiqueta-estado--${variante}`} data-dominio={dominio}>
      {icono && <span className="etiqueta-estado__icono">{icono}</span>}
      <span className="etiqueta-estado__texto">{children}</span>
      {conBrillo && !mov.reducido && (
        <m.span
          className="etiqueta-estado__brillo"
          aria-hidden="true"
          initial={{ x: '-100%' }}
          animate={{ x: '100%' }}
          transition={mov.curva('lenta', 'mover', mov.t.dur.media)}
        />
      )}
    </span>
  );
}
