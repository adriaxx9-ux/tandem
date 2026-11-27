import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';
import { CheckIcon, WarningCircleIcon } from '@phosphor-icons/react';
import type { DominioDato } from './dominio';
import { Boton } from './Boton';
import { useMovimiento } from './movimiento';
import './Aviso.css';

interface AvisoProps {
  abierto: boolean;
  /**
   * `deshacer`: abajo, sobre la barra inferior, con el botón «Deshacer»; dura 5 s.
   * `informativo`: arriba; dura 2,5 s. `error`: arriba; dura 4 s.
   */
  variante?: 'deshacer' | 'informativo' | 'error';
  /** Hasta 50 caracteres. Una sola frase, sin punto final. */
  texto: string;
  /** Dominio de la acción confirmada: colorea el icono de visto. */
  dominio?: DominioDato;
  /** Cambia con cada aviso nuevo para reiniciar su duración aunque el texto sea el mismo. */
  clave?: string | number;
  /** Se llama cuando el aviso se retira: pasa su tiempo, se desliza hacia fuera o se pulsa su acción. */
  alCerrar: () => void;
  alDeshacer?: () => void;
  alReintentar?: () => void;
}

/**
 * Aviso breve (02-interfaz.md, 6.21). Deshacer en lugar de confirmar: lo de
 * cada día se hace de un toque y se ofrece «Deshacer» durante 5 segundos.
 * Uno cada vez: el nuevo sustituye al anterior.
 */
export function Aviso({
  abierto,
  variante = 'informativo',
  texto,
  dominio = 'neutro',
  clave,
  alCerrar,
  alDeshacer,
  alReintentar,
}: AvisoProps) {
  const mov = useMovimiento();
  const abajo = variante === 'deshacer';
  const duracion =
    variante === 'deshacer'
      ? mov.t.dur.avisoDeshacer
      : variante === 'error'
        ? mov.t.dur.avisoError
        : mov.t.dur.avisoInformativo;

  // `alCerrar` suele cambiar en cada render del padre: el tiempo solo se reinicia con un aviso nuevo.
  const cerrar = useRef(alCerrar);
  useEffect(() => {
    cerrar.current = alCerrar;
  });

  useEffect(() => {
    if (!abierto) return;
    const temporizador = window.setTimeout(() => cerrar.current(), duracion * 1000);
    return () => window.clearTimeout(temporizador);
  }, [abierto, clave, texto, duracion]);

  // Abajo entra desde abajo; arriba baja desde fuera de la pantalla. Con movimiento reducido, fundido.
  const fuera = mov.reducido ? { opacity: 0 } : abajo ? { opacity: 0, y: mov.t.dist.media } : { opacity: 0, y: '-100%' };
  const sentido = abajo ? 1 : -1;

  return createPortal(
    <div className={`aviso-capa aviso-capa--${abajo ? 'abajo' : 'arriba'}`}>
      <AnimatePresence>
        {abierto && (
          <m.div
            key={clave ?? texto}
            className={`aviso aviso--${variante}`}
            data-dominio={dominio}
            role={variante === 'error' ? 'alert' : 'status'}
            initial={fuera}
            animate={{ opacity: 1, y: 0, transition: mov.muelle('interfaz') }}
            exit={{ ...fuera, transition: mov.curva('rapida', 'salir') }}
            // Se retira deslizándolo hacia fuera.
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={abajo ? { top: mov.t.gesto.resistencia, bottom: 1 } : { top: 1, bottom: mov.t.gesto.resistencia }}
            dragSnapToOrigin
            onDragEnd={(_evento, info) => {
              const recorrido = info.offset.y * sentido;
              const velocidad = info.velocity.y * sentido;
              if (recorrido > mov.t.dist.media || velocidad > mov.t.gesto.velocidad) alCerrar();
            }}
          >
            <span className="aviso__icono">
              {variante === 'error' ? (
                <WarningCircleIcon className="icono icono--s" weight="bold" aria-hidden="true" />
              ) : (
                <CheckIcon className="icono icono--s" weight="bold" aria-hidden="true" />
              )}
            </span>
            <span className="aviso__texto">{texto}</span>
            {variante === 'deshacer' && alDeshacer && (
              <Boton
                variante="texto"
                tamano="compacto"
                className="aviso__accion"
                onClick={() => {
                  alDeshacer();
                  alCerrar();
                }}
              >
                Deshacer
              </Boton>
            )}
            {variante === 'error' && alReintentar && (
              <Boton
                variante="texto"
                tamano="compacto"
                className="aviso__accion"
                onClick={() => {
                  alReintentar();
                  alCerrar();
                }}
              >
                Reintentar
              </Boton>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
