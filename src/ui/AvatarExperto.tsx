import glifoEntrenador from '../recursos/avatar-entrenador.svg?raw';
import glifoNutricionista from '../recursos/avatar-nutricionista.svg?raw';
import type { Dominio } from './dominio';
import { useMovimiento } from './movimiento';
import './AvatarExperto.css';

export type Experto = 'nutricionista' | 'entrenador';
export type EstadoExperto = 'normal' | 'sin-conexion' | 'pensando' | 'revision';

interface DatosExperto {
  nombre: string;
  oficio: string;
  dominio: Dominio;
  /** Glifo en línea (currentColor); el disco lo dibuja este componente. */
  glifo: string;
}

/** Los dos expertos (04-voz-y-expertos.md, propuesta B; nombres pendientes de confirmar). */
export const EXPERTOS: Record<Experto, DatosExperto> = {
  nutricionista: { nombre: 'Nuria', oficio: 'Nutricionista', dominio: 'nutricion', glifo: glifoNutricionista },
  entrenador: { nombre: 'Tomás', oficio: 'Entrenador', dominio: 'entreno', glifo: glifoEntrenador },
};

const LECTURA_ESTADO: Record<EstadoExperto, string> = {
  normal: '',
  'sin-conexion': ', sin conexión',
  pensando: ', escribiendo',
  revision: ', revisión lista',
};

interface AvatarExpertoProps {
  experto: Experto;
  /** 24 (en línea y notas), 40 (chat y tarjetas) o 96 (presentación y revisiones). */
  tamano?: 's' | 'm' | 'l';
  estado?: EstadoExperto;
  /** Decorativo: el nombre ya está escrito al lado. */
  decorativo?: boolean;
}

/** Emblema de un experto: disco del color de su dominio con su glifo (02-interfaz.md, 6.20). */
export function AvatarExperto({ experto, tamano = 'm', estado = 'normal', decorativo = false }: AvatarExpertoProps) {
  const mov = useMovimiento();
  const datos = EXPERTOS[experto];
  return (
    <span
      className={`avatar-experto avatar-experto--${tamano}`}
      data-dominio={datos.dominio}
      data-estado={estado}
      data-reducido={mov.reducido || undefined}
      role={decorativo ? undefined : 'img'}
      aria-label={decorativo ? undefined : `${datos.nombre}${LECTURA_ESTADO[estado]}`}
      aria-hidden={decorativo || undefined}
    >
      {/* El SVG es un recurso propio del proyecto (src/recursos), no contenido externo. */}
      <span className="avatar-experto__disco" dangerouslySetInnerHTML={{ __html: datos.glifo }} />
      {estado === 'pensando' && <span className="avatar-experto__pensando" />}
      {estado === 'revision' && <span className="avatar-experto__punto" />}
    </span>
  );
}
