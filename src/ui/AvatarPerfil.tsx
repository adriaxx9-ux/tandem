import { m } from 'motion/react';
import { UserIcon } from '@phosphor-icons/react';
import { inicialDe } from './inicial';
import { usePulsacion } from './movimiento';
import './AvatarPerfil.css';

interface AvatarPerfilProps {
  /** Inicial del propietario. Sin inicial ni foto se muestra un icono de persona. */
  inicial?: string;
  /** Dirección de la foto, si la hay. */
  foto?: string;
  /** Punto de pendiente: copia de seguridad atrasada o gasto de IA cerca del tope. */
  pendiente?: boolean;
  alPulsar?: () => void;
  /** Nombre accesible del botón. */
  etiqueta?: string;
}

/** Avatar de perfil de la cabecera: círculo de 36 con zona de toque de 44 (02-interfaz.md, 6.17). */
export function AvatarPerfil({ inicial, foto, pendiente = false, alPulsar, etiqueta = 'Perfil' }: AvatarPerfilProps) {
  const pulsacion = usePulsacion<HTMLButtonElement>('boton');
  // Admite el nombre entero o ya la inicial: en los dos casos se queda con el primer grafema.
  const letra = inicial ? inicialDe(inicial) : '';
  return (
    <m.button
      {...pulsacion}
      type="button"
      className="avatar-perfil"
      onClick={alPulsar}
      aria-label={pendiente ? `${etiqueta}, hay algo pendiente` : etiqueta}
    >
      <span className="avatar-perfil__circulo">
        {foto ? (
          <img className="avatar-perfil__foto" src={foto} alt="" />
        ) : letra ? (
          <span className="avatar-perfil__inicial">{letra}</span>
        ) : (
          <UserIcon className="icono icono--s" aria-hidden="true" />
        )}
      </span>
      {pendiente && <span className="avatar-perfil__punto" />}
    </m.button>
  );
}
