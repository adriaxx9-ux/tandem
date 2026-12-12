import type { ReactNode } from 'react';
import { InfoIcon, WarningIcon } from '@phosphor-icons/react';
import './NotaDeAviso.css';

interface NotaDeAvisoProps {
  /**
   * `seguridad`: aviso de salud (02-interfaz.md, 6.19, variante de seguridad): fondo tenue de peligro,
   * filete e icono de peligro y texto principal, completo y sin «ver más» (A10).
   * `neutra`: información que pide algo al usuario (pesarse, guardar una copia…), sin alarma.
   */
  variante?: 'seguridad' | 'neutra';
  /** Primera línea, en negrita. Opcional. */
  titulo?: string;
  children: ReactNode;
  /** Uno o dos botones bajo el texto. */
  accion?: ReactNode;
}

/**
 * Nota con filete lateral para avisos que no se cierran solos y deben leerse enteros.
 * Pieza genérica para Hoy y Progreso; no lleva avatar de experto (no habla nadie: es la app).
 */
export function NotaDeAviso({ variante = 'neutra', titulo, children, accion }: NotaDeAvisoProps) {
  const Icono = variante === 'seguridad' ? WarningIcon : InfoIcon;
  return (
    <div className={`nota-aviso nota-aviso--${variante}`}>
      <span className="nota-aviso__filete" aria-hidden="true" />
      <div className="nota-aviso__cuerpo">
        <div className="nota-aviso__texto">
          <Icono className="icono icono--s nota-aviso__icono" weight={variante === 'seguridad' ? 'fill' : 'regular'} aria-hidden="true" />
          <div className="nota-aviso__frases">
            {titulo && <p className="nota-aviso__titulo">{titulo}</p>}
            {children}
          </div>
        </div>
        {accion && <div className="nota-aviso__accion">{accion}</div>}
      </div>
    </div>
  );
}
