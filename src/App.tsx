import { Suspense, lazy } from 'react';
import { LazyMotion, MotionConfig, domMax } from 'motion/react';
import { useMovimiento } from './ui/movimiento';

// La página de muestra se carga aparte: no forma parte de la app real y así no engorda su arranque.
const Muestra = lazy(() => import('./pantallas/Muestra/Muestra').then((modulo) => ({ default: modulo.Muestra })));

/**
 * Raíz de la app. De momento pinta la página de muestra del sistema de diseño;
 * las pantallas reales llegarán en las fases siguientes.
 */
export function App() {
  const mov = useMovimiento();
  return (
    // Motion ligero: solo las funciones necesarias (arrastre y maquetación) y componentes `m`.
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion={mov.configMotion}>
        {/* Mientras llega, se ve el fondo del tema: sin indicador, porque tarda menos de 200 ms (3.19). */}
        <Suspense fallback={null}>
          <Muestra />
        </Suspense>
      </MotionConfig>
    </LazyMotion>
  );
}
