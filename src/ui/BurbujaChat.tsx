import type { ReactNode } from 'react';
import { m } from 'motion/react';
import { useMovimiento } from './movimiento';
import './BurbujaChat.css';

interface BurbujaChatProps {
  /** Quién habla: un experto (a la izquierda, con su avatar) o el propietario (a la derecha). */
  autor: 'experto' | 'usuario';
  /** Avatar del experto, de --avatar-m. En mensajes seguidos, solo en el último. */
  avatar?: ReactNode;
  /** Etiqueta de estado encima de la burbuja («Respuesta preparada»). */
  etiqueta?: ReactNode;
  /** Entra con su animación al montarse (03-movimiento.md, 3.18). Con `false` aparece ya en su sitio. */
  animada?: boolean;
  children: ReactNode;
}

/**
 * Burbuja de chat (02-interfaz.md, 6.18). Las de los dos expertos son iguales
 * y neutras: el experto se reconoce por su avatar. Su texto se puede seleccionar.
 */
export function BurbujaChat({ autor, avatar, etiqueta, animada = true, children }: BurbujaChatProps) {
  const mov = useMovimiento();
  const esUsuario = autor === 'usuario';

  // La propia entra desde el campo de texto (muelle `toque`); la del experto, más suave (muelle `interfaz`).
  const inicial = esUsuario
    ? { opacity: 0, y: mov.t.dist.media, scale: mov.t.escala.burbuja }
    : { opacity: 0, y: mov.t.dist.corta, scale: 1 };

  return (
    <m.div
      className={`burbuja-fila burbuja-fila--${autor}`}
      initial={animada ? inicial : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={mov.muelle(esUsuario ? 'toque' : 'interfaz')}
    >
      {!esUsuario && <span className="burbuja-fila__avatar">{avatar}</span>}
      <div className="burbuja-fila__columna">
        {etiqueta && <span className="burbuja-fila__etiqueta">{etiqueta}</span>}
        <div className="burbuja">{children}</div>
      </div>
    </m.div>
  );
}
