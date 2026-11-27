import './IndicadorGiratorio.css';

interface IndicadorGiratorioProps {
  /** Texto para lectores de pantalla. Sin él, el indicador es decorativo. */
  etiqueta?: string;
}

/** Indicador de espera de 20 px (02-interfaz.md, 6.2). Se mantiene también con movimiento reducido. */
export function IndicadorGiratorio({ etiqueta }: IndicadorGiratorioProps) {
  return (
    <span
      className="indicador-giratorio"
      role={etiqueta ? 'status' : undefined}
      aria-label={etiqueta}
      aria-hidden={etiqueta ? undefined : true}
    />
  );
}
