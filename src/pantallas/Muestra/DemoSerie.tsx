import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, m } from 'motion/react';
import { Boton } from '../../ui/Boton';
import { Casilla } from '../../ui/Casilla';
import { Relevo } from '../../ui/Relevo';
import { TemporizadorDescanso } from '../../ui/TemporizadorDescanso';
import { pulso, useMovimiento } from '../../ui/movimiento';
import { reproducir } from '../../ui/sonido';
import { EJEMPLO } from './datosEjemplo';

/**
 * Animación 6: completar una serie y descanso de 8 segundos
 * (03-movimiento.md, 3.12 y 3.13), con `serie`, `cuenta` y `fin-descanso`.
 */
export function DemoSerie() {
  const mov = useMovimiento();
  const { sesion } = EJEMPLO;
  const [serie, setSerie] = useState(2);
  const [hecha, setHecha] = useState(false);
  const [descanso, setDescanso] = useState(false);
  const destello = useRef<HTMLSpanElement>(null);
  const marcas = useRef<HTMLDivElement>(null);
  const espera = useRef(0);

  useEffect(() => () => window.clearTimeout(espera.current), []);

  // Tras completar la serie, la siguiente pasa a ser la actual.
  const actual = hecha ? Math.min(serie + 1, sesion.series) : serie;
  const esLaUltima = serie >= sesion.series;

  const completar = (): void => {
    if (hecha) return;
    setHecha(true);
    reproducir('serie');
    if (!mov.reducido && destello.current) {
      // Destello de la fila: una capa lima que solo cambia de opacidad.
      animate(destello.current, { opacity: [0, mov.t.opacidad.destello, 0] }, { duration: mov.t.dur.media, ease: 'linear' });
    }
    pulso(marcas.current?.children[serie] ?? null, mov.t.escala.puntoSerie, 'vivo');
    // El temporizador de descanso aparece 160 ms después.
    espera.current = window.setTimeout(() => setDescanso(true), mov.t.dur.retardoDescanso * 1000);
  };

  const seguir = (): void => {
    setDescanso(false);
    setHecha(false);
    setSerie((s) => (s >= sesion.series ? 1 : s + 1));
  };

  return (
    <>
      <div className="serie">
        <span ref={destello} className="serie__destello" aria-hidden="true" />
        <div className="serie__cabecera">
          <span className="serie__ejercicio">{sesion.ejercicio}</span>
          <span className="serie__carga">
            {sesion.cargaKg}&nbsp;kg × {sesion.repeticiones}
          </span>
        </div>
        <div className="serie__contador">
          <span className="serie__texto" aria-live="polite">
            Serie <Relevo valor={actual} texto={String(actual)} /> de {sesion.series}
          </span>
          <div ref={marcas} className="serie__marcas" aria-hidden="true">
            {Array.from({ length: sesion.series }, (_, i) => {
              const numero = i + 1;
              const estado = numero < actual || (hecha && numero === serie) ? 'hecha' : numero === actual ? 'actual' : 'pendiente';
              return <span key={numero} className="serie__marca" data-estado={estado} />;
            })}
          </div>
          <span className="serie__casilla">
            <Casilla marcada={hecha} alCambiar={completar} dominio="entreno" etiqueta={`Serie ${serie} hecha`} />
          </span>
        </div>
      </div>

      <Boton dominio="entreno" tamano="sesion" anchoCompleto onClick={completar} disabled={hecha}>
        Serie hecha
      </Boton>
      <p className="nota">
        {esLaUltima
          ? 'Última serie: después del descanso la demostración vuelve a la primera.'
          : 'El descanso de ejemplo dura 8 segundos: suenan los tres últimos y el final.'}
      </p>

      {createPortal(
        <AnimatePresence>
          {descanso && (
            <m.div
              className="capa-sesion"
              // El modo sesión va siempre en oscuro, aunque la app esté en claro.
              data-tema="oscuro"
              role="dialog"
              aria-modal="true"
              aria-label="Descanso"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: mov.t.dur.rapida, ease: 'linear' }}
            >
              <div className="capa-sesion__columna">
                <TemporizadorDescanso
                  segundos={sesion.descansoSegundos}
                  siguiente={`Siguiente: ${sesion.cargaKg} kg × ${sesion.repeticiones}`}
                  alTerminar={seguir}
                  alSaltar={seguir}
                />
              </div>
            </m.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
