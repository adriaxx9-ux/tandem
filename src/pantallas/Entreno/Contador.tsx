import { MinusIcon, PlusIcon } from '@phosphor-icons/react';
import { Boton } from '../../ui/Boton';
import { Relevo } from '../../ui/Relevo';

interface ContadorProps {
  /** «Carga», «Repeticiones»… */
  etiqueta: string;
  /** Valor ya escrito para la pantalla («62,5 kg», «8»); la cifra la pone el motor o el usuario. */
  valor: string;
  /** Número para el relevo vertical: su signo dice hacia dónde se mueve la cifra. */
  orden: number;
  etiquetaBajar: string;
  etiquetaSubir: string;
  alBajar: () => void;
  alSubir: () => void;
  bajarDesactivado?: boolean;
  subirDesactivado?: boolean;
  /** Aún no hay cifra («Elige la carga»): el texto va en cuerpo, no en tamaño de cifra. */
  vacio?: boolean;
}

/**
 * Pareja de botones − y + de 64 (01-identidad-y-flujos.md, 7.4; 02-interfaz.md, 6.3) con la
 * cifra en medio. La cifra cambia con relevo vertical en el sentido del cambio (03, 3.22).
 */
export function Contador({
  etiqueta,
  valor,
  orden,
  etiquetaBajar,
  etiquetaSubir,
  alBajar,
  alSubir,
  bajarDesactivado = false,
  subirDesactivado = false,
  vacio = false,
}: ContadorProps) {
  return (
    <div className="contador" role="group" aria-label={etiqueta}>
      <Boton
        variante="icono"
        tamano="sesion"
        etiqueta={etiquetaBajar}
        icono={<MinusIcon className="icono icono--m" weight="bold" aria-hidden="true" />}
        onClick={alBajar}
        disabled={bajarDesactivado}
      />
      <span className="contador__centro">
        <span className="contador__etiqueta">{etiqueta}</span>
        <span className={vacio ? 'contador__valor contador__valor--vacio' : 'contador__valor'} aria-live="polite">
          <Relevo valor={orden} texto={valor} />
        </span>
      </span>
      <Boton
        variante="icono"
        tamano="sesion"
        etiqueta={etiquetaSubir}
        icono={<PlusIcon className="icono icono--m" weight="bold" aria-hidden="true" />}
        onClick={alSubir}
        disabled={subirDesactivado}
      />
    </div>
  );
}
