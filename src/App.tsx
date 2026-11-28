import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { LazyMotion, MotionConfig, domMax } from 'motion/react';
import { WarningCircleIcon } from '@phosphor-icons/react';
import { leerPerfil } from './datos/bd';
import type { Perfil } from './datos/perfil';
import { Boton } from './ui/Boton';
import { EstadoVacio } from './ui/EstadoVacio';
import { useMovimiento } from './ui/movimiento';
import './App.css';

// Cada mitad de la app se carga solo cuando hace falta: quien ya tiene perfil no descarga el
// cuestionario al arrancar, y al revés. Sin conexión las dos están guardadas por el service worker.
const Armazon = lazy(() => import('./pantallas/Armazon/Armazon').then((modulo) => ({ default: modulo.Armazon })));
const PrimerArranque = lazy(() =>
  import('./pantallas/PrimerArranque/PrimerArranque').then((modulo) => ({ default: modulo.PrimerArranque })),
);

type Estado =
  | { fase: 'cargando' }
  | { fase: 'error' }
  /** Sin perfil: primer arranque y cuestionario. */
  | { fase: 'arranque' }
  | { fase: 'app'; perfil: Perfil }
  /** Con perfil, repitiendo el cuestionario desde Perfil. */
  | { fase: 'repetir'; perfil: Perfil };

/**
 * Raíz de la app. Al arrancar lee el perfil: sin él, el primer arranque;
 * con él, la app con sus cinco pestañas. Navegación por estado, sin rutas.
 */
export function App() {
  const mov = useMovimiento();
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' });

  // Lee lo guardado en el dispositivo. También tras restaurar una copia: puede haber otro perfil o ninguno.
  const leer = useCallback((): void => {
    leerPerfil()
      .then((perfil) => setEstado(perfil ? { fase: 'app', perfil } : { fase: 'arranque' }))
      .catch(() => setEstado({ fase: 'error' }));
  }, []);

  useEffect(leer, [leer]);

  let pantalla;
  switch (estado.fase) {
    case 'cargando':
      // Leer el perfil tarda menos de 200 ms: se ve el fondo del tema, sin indicador (03-movimiento.md, 3.19).
      pantalla = null;
      break;
    case 'error':
      pantalla = (
        <div className="app-aviso">
          <EstadoVacio
            icono={<WarningCircleIcon className="icono icono--l" aria-hidden="true" />}
            titulo="Algo ha fallado"
            texto="No se han podido leer tus datos. No se ha perdido nada. Inténtalo de nuevo."
            accion={<Boton onClick={leer}>Reintentar</Boton>}
          />
        </div>
      );
      break;
    case 'arranque':
      pantalla = <PrimerArranque alTerminar={(perfil) => setEstado({ fase: 'app', perfil })} alRestaurarCopia={leer} />;
      break;
    case 'repetir':
      pantalla = (
        <PrimerArranque
          perfilPrevio={estado.perfil}
          alCancelar={() => setEstado({ fase: 'app', perfil: estado.perfil })}
          alTerminar={(perfil) => setEstado({ fase: 'app', perfil })}
        />
      );
      break;
    case 'app':
      pantalla = (
        <Armazon
          perfil={estado.perfil}
          alRepetirCuestionario={() => setEstado({ fase: 'repetir', perfil: estado.perfil })}
          alRestaurar={leer}
        />
      );
      break;
  }

  return (
    // Motion ligero: solo las funciones necesarias (arrastre y maquetación) y componentes `m`.
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion={mov.configMotion}>
        {/* Mientras llega, se ve el fondo del tema: sin indicador, porque tarda menos de 200 ms (3.19). */}
        <Suspense fallback={null}>{pantalla}</Suspense>
      </MotionConfig>
    </LazyMotion>
  );
}
