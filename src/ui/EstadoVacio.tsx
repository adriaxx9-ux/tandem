import type { ReactNode } from 'react';
import './EstadoVacio.css';

interface EstadoVacioProps {
  /** Icono de --icono-l (o el símbolo de la app en un solo color, en Hoy). */
  icono: ReactNode;
  /** Hasta cinco palabras, sin punto final. */
  titulo: string;
  /** Una o dos frases. */
  texto: string;
  /** Botón principal opcional. */
  accion?: ReactNode;
  /** Dentro de una tarjeta u hoja: más pequeño y con menos aire. */
  compacto?: boolean;
}

/** Estado vacío (02-interfaz.md, 6.23): qué habrá aquí y, si procede, cómo empezar. */
export function EstadoVacio({ icono, titulo, texto, accion, compacto = false }: EstadoVacioProps) {
  return (
    <div className={`vacio${compacto ? ' vacio--compacto' : ''}`}>
      <span className="vacio__icono" aria-hidden="true">
        {icono}
      </span>
      <h2 className="vacio__titulo">{titulo}</h2>
      <p className="vacio__texto">{texto}</p>
      {accion && <div className="vacio__accion">{accion}</div>}
    </div>
  );
}
