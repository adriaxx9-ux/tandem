import type { ReactNode } from 'react';
import { CaretLeftIcon } from '@phosphor-icons/react';
import { Boton } from './Boton';
import './Cabecera.css';

interface PropsComunes {
  titulo: string;
  /** Pasa contenido por debajo: aparece el fondo translúcido con desenfoque y el filete inferior. */
  elevada?: boolean;
  /**
   * Fija arriba y con la zona segura del iPhone (por defecto). Con `false` va
   * en el flujo, para pantallas que se pintan dentro de otro contenedor.
   */
  fija?: boolean;
}

interface CabeceraRaizProps extends PropsComunes {
  variante?: 'raiz';
  /** El avatar de perfil, siempre arriba a la derecha en las pantallas raíz. */
  avatar?: ReactNode;
}

interface CabeceraDetalleProps extends PropsComunes {
  variante: 'detalle';
  alVolver: () => void;
  /** Acción opcional a la derecha. */
  accion?: ReactNode;
}

type CabeceraProps = CabeceraRaizProps | CabeceraDetalleProps;

/**
 * Cabecera (02-interfaz.md, 6.17). Raíz: título a la izquierda y avatar de
 * perfil a la derecha. Detalle: botón atrás, título centrado y acción opcional.
 * No cambia de tamaño al desplazar el contenido.
 */
export function Cabecera(props: CabeceraProps) {
  const { titulo, elevada = false, fija = true } = props;
  return (
    <header
      className={`cabecera cabecera--${props.variante ?? 'raiz'}`}
      data-elevada={elevada || undefined}
      data-fija={fija || undefined}
    >
      <span className="cabecera__fondo" aria-hidden="true" />
      {props.variante === 'detalle' ? (
        <>
          <Boton
            variante="icono"
            etiqueta="Atrás"
            icono={<CaretLeftIcon className="icono icono--m" aria-hidden="true" />}
            onClick={props.alVolver}
          />
          <h1 className="cabecera__titulo">{titulo}</h1>
          <span className="cabecera__accion">{props.accion}</span>
        </>
      ) : (
        <>
          <h1 className="cabecera__titulo">{titulo}</h1>
          {props.avatar}
        </>
      )}
    </header>
  );
}
