import { Suspense, lazy, useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import type { Perfil } from '../../datos/perfil';
import { AvatarPerfil } from '../../ui/AvatarPerfil';
import { BarraNavegacion } from '../../ui/BarraNavegacion';
import type { Pestana } from '../../ui/BarraNavegacion';
import { Cabecera } from '../../ui/Cabecera';
import { FondoDeHoja } from '../../ui/HojaInferior';
import { useMovimiento } from '../../ui/movimiento';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { PantallaPerfil } from '../Perfil/PantallaPerfil';
import './Armazon.css';

// La página de muestra se carga aparte: no forma parte de la app real y así no engorda su arranque.
const Muestra = lazy(() => import('../Muestra/Muestra').then((modulo) => ({ default: modulo.Muestra })));

// Dieta y Entreno: motores con el visto bueno del revisor científico (docs/referencias.md, apartados
// 20 y 21). Se cargan aparte, como las demás pestañas, para no engordar el arranque.
const PantallaDieta = lazy(() => import('../Dieta/PantallaDieta').then((modulo) => ({ default: modulo.PantallaDieta })));
const PantallaEntreno = lazy(() => import('../Entreno/PantallaEntreno').then((modulo) => ({ default: modulo.PantallaEntreno })));

// Expertos (Nuria y Tomás) y la foto del plato: capa de IA con el visto bueno del revisor (apartado 23).
const PantallaExpertos = lazy(() => import('../Expertos/PantallaExpertos').then((modulo) => ({ default: modulo.PantallaExpertos })));
const FotoDelPlato = lazy(() => import('../FotoDelPlato/FotoDelPlato'));

// Hoy y Progreso se cargan aparte: así su código (y la validación de la capa de datos) no engorda el arranque.
const PantallaHoy = lazy(() => import('../Hoy/PantallaHoy').then((modulo) => ({ default: modulo.PantallaHoy })));
const PantallaProgreso = lazy(() => import('../Progreso/PantallaProgreso').then((modulo) => ({ default: modulo.PantallaProgreso })));

/** Tiempo para que Perfil termine de entrar antes de llevar la vista a los ajustes de IA. */
const ESPERA_PARA_AJUSTES_MS = 450;

/** Horas a las que cambia el saludo de Hoy (04-voz-y-expertos.md, 4.1). */
const HORA_DE_TARDE = 13;
const HORA_DE_NOCHE = 21;
const HORA_DE_MANANA = 6;

function saludo(ahora: Date): string {
  const hora = ahora.getHours();
  if (hora >= HORA_DE_MANANA && hora < HORA_DE_TARDE) return 'Buenos días';
  if (hora >= HORA_DE_TARDE && hora < HORA_DE_NOCHE) return 'Buenas tardes';
  return 'Buenas noches';
}

const TITULO: Record<Exclude<Pestana, 'hoy'>, string> = {
  dieta: 'Dieta',
  entreno: 'Entrenamiento',
  progreso: 'Progreso',
  expertos: 'Expertos',
};

interface ArmazonProps {
  perfil: Perfil;
  alRepetirCuestionario: () => void;
  /** Tras restaurar una copia: la app vuelve a leer lo guardado. */
  alRestaurar: () => void;
}

/**
 * Armazón de la app (01-identidad-y-flujos.md, apartado 5): cinco pestañas en
 * la barra inferior y Perfil como avatar arriba a la derecha. Navegación por
 * estado, sin rutas. Las cinco pestañas están montadas y cada una se carga aparte.
 */
export function Armazon({ perfil, alRepetirCuestionario, alRestaurar }: ArmazonProps) {
  const mov = useMovimiento();
  const hoy = useFechaDeHoy();
  const [pestana, setPestana] = useState<Pestana>('hoy');
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [muestraAbierta, setMuestraAbierta] = useState(false);
  const [elevada, setElevada] = useState(false);
  const desplazable = useRef<HTMLDivElement>(null);

  if (muestraAbierta) {
    return (
      <Suspense fallback={null}>
        <Muestra alVolver={() => setMuestraAbierta(false)} />
      </Suspense>
    );
  }

  const cambiar = (nueva: Pestana): void => {
    setElevada(false);
    setPestana(nueva);
  };

  // «Añadir clave» desde Expertos: abre Perfil y lleva al bloque de ajustes de IA (id="ajustes-ia").
  const abrirAjustesDeIA = (): void => {
    setPerfilAbierto(true);
    window.setTimeout(() => {
      document.getElementById('ajustes-ia')?.scrollIntoView({ behavior: mov.reducido ? 'auto' : 'smooth', block: 'start' });
    }, ESPERA_PARA_AJUSTES_MS);
  };

  // Tocar la pestaña ya activa sube arriba del todo.
  const subir = (): void => {
    desplazable.current?.scrollTo({ top: 0, behavior: mov.reducido ? 'auto' : 'smooth' });
  };

  return (
    <FondoDeHoja className="armazon">
      <div className="armazon__raiz" inert={perfilAbierto}>
        <Cabecera
          titulo={pestana === 'hoy' ? saludo(new Date()) : TITULO[pestana]}
          elevada={elevada}
          avatar={<AvatarPerfil inicial={perfil.nombre} alPulsar={() => setPerfilAbierto(true)} />}
        />

        {/* Cambio de pestaña (03-movimiento.md, 3.2): lo saliente se funde y lo entrante sube un poco. */}
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={pestana}
            ref={desplazable}
            className="armazon__desplazable"
            onScroll={(evento) => setElevada(evento.currentTarget.scrollTop > 0)}
            initial={{ opacity: 0, y: mov.t.dist.corta }}
            animate={{ opacity: 1, y: 0, transition: mov.curva('rapida', 'entrar') }}
            exit={{ opacity: 0, transition: { duration: mov.t.dur.toque, ease: 'linear' } }}
          >
            {pestana === 'dieta' ? (
              <Suspense fallback={null}>
                <PantallaDieta perfil={perfil} alRepetirCuestionario={alRepetirCuestionario} fotoDelPlato={FotoDelPlato} />
              </Suspense>
            ) : pestana === 'entreno' ? (
              <Suspense fallback={null}>
                <PantallaEntreno perfil={perfil} alRepetirCuestionario={alRepetirCuestionario} />
              </Suspense>
            ) : pestana === 'progreso' ? (
              <Suspense fallback={null}>
                <PantallaProgreso perfil={perfil} hoy={hoy} alCambiarPerfil={alRestaurar} />
              </Suspense>
            ) : pestana === 'expertos' ? (
              <Suspense fallback={null}>
                <PantallaExpertos perfil={perfil} alAnadirClave={abrirAjustesDeIA} alCambiarPerfil={alRestaurar} />
              </Suspense>
            ) : (
              <Suspense fallback={null}>
                <PantallaHoy
                  perfil={perfil}
                  hoy={hoy}
                  alRepetirCuestionario={alRepetirCuestionario}
                  alIrA={cambiar}
                />
              </Suspense>
            )}
          </m.div>
        </AnimatePresence>

        <BarraNavegacion activa={pestana} alCambiar={cambiar} alRepetir={subir} />
      </div>

      {/* Perfil es un detalle: entra desde la derecha (3.3); con movimiento reducido, un fundido. */}
      <AnimatePresence>
        {perfilAbierto && (
          <m.div
            className="armazon__detalle"
            initial={mov.reducido ? { opacity: 0 } : { x: '100%' }}
            animate={mov.reducido ? { opacity: 1 } : { x: 0 }}
            exit={mov.reducido ? { opacity: 0 } : { x: '100%' }}
            transition={mov.muelle('interfaz')}
          >
            <PantallaPerfil
              perfil={perfil}
              alVolver={() => setPerfilAbierto(false)}
              alAbrirMuestra={() => setMuestraAbierta(true)}
              alRepetirCuestionario={alRepetirCuestionario}
              alRestaurar={alRestaurar}
            />
          </m.div>
        )}
      </AnimatePresence>
    </FondoDeHoja>
  );
}
