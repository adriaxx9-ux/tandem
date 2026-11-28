import { Component, Suspense, lazy, useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { LazyMotion, MotionConfig, domMax } from 'motion/react';
import { WarningCircleIcon } from '@phosphor-icons/react';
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

/** Si la base de datos no contesta en este tiempo, se deja de esperar en negro y se explica. */
const ESPERA_MAXIMA_DE_LECTURA_MS = 10_000;

type Estado =
  | { fase: 'cargando' }
  | { fase: 'error' }
  /** Hay datos guardados que esta versión no sabe leer. */
  | { fase: 'no-valido' }
  /** Sin perfil: primer arranque y cuestionario. */
  | { fase: 'arranque' }
  | { fase: 'app'; perfil: Perfil }
  /** Con perfil, repitiendo el cuestionario desde Perfil. */
  | { fase: 'repetir'; perfil: Perfil };

function recargar(): void {
  window.location.reload();
}

function AvisoDeFallo({ titulo, texto, accion }: { titulo: string; texto: string; accion: ReactNode }) {
  return (
    <div className="app-aviso">
      <EstadoVacio
        icono={<WarningCircleIcon className="icono icono--l" aria-hidden="true" />}
        titulo={titulo}
        texto={texto}
        accion={accion}
      />
    </div>
  );
}

/**
 * Red de seguridad: si una pantalla falla al pintarse (o no llega a cargarse su código),
 * se explica y se ofrece recargar en vez de dejar la app en blanco. Los datos guardados no se tocan.
 */
class BarreraDeErrores extends Component<{ children: ReactNode }, { roto: boolean }> {
  override state = { roto: false };

  static getDerivedStateFromError(): { roto: boolean } {
    return { roto: true };
  }

  override render(): ReactNode {
    if (!this.state.roto) return this.props.children;
    return (
      <AvisoDeFallo
        titulo="Algo ha fallado"
        texto="Esta pantalla no se ha podido mostrar. Tus datos siguen guardados."
        // «Reintentar», como el otro aviso de fallo, que hace lo mismo (05-revision-de-textos.md, cambio 22).
        accion={<Boton onClick={recargar}>Reintentar</Boton>}
      />
    );
  }
}

/**
 * Raíz de la app. Al arrancar lee el perfil: sin él, el primer arranque;
 * con él, la app con sus cinco pestañas. Navegación por estado, sin rutas.
 */
export function App() {
  const mov = useMovimiento();
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' });

  // Lee lo guardado en el dispositivo. También tras restaurar una copia: puede haber otro perfil o ninguno.
  const leer = useCallback((): void => {
    // La lectura comprobada se carga aparte para que la validación no engorde el arranque.
    import('./datos/perfilGuardado')
      .then((modulo) => modulo.leerPerfilComprobado())
      .then(async (leido) => {
        if (leido.estado === 'no-valido') {
          // Con datos que no se entienden no se toca nada, tampoco los borradores.
          setEstado({ fase: 'no-valido' });
          return;
        }
        const perfil = leido.estado === 'ok' ? leido.perfil : null;
        // Una repetición del cuestionario a medias se retoma donde se dejó, igual que el primer arranque.
        // Si los borradores no se pueden leer, se entra sin más: solo se pierde el poder retomarla.
        const repetir = await import('./pantallas/PrimerArranque/borrador')
          .then((modulo) => modulo.hayRepeticionPendiente(perfil))
          .catch(() => false);
        if (perfil === null) setEstado({ fase: 'arranque' });
        else setEstado({ fase: repetir ? 'repetir' : 'app', perfil });
      })
      .catch(() => setEstado({ fase: 'error' }));
  }, []);

  useEffect(leer, [leer]);

  // Si la base no contesta, no se deja la pantalla en negro para siempre.
  useEffect(() => {
    if (estado.fase !== 'cargando') return;
    const espera = window.setTimeout(
      () => setEstado((actual) => (actual.fase === 'cargando' ? { fase: 'error' } : actual)),
      ESPERA_MAXIMA_DE_LECTURA_MS,
    );
    return () => window.clearTimeout(espera);
  }, [estado.fase]);

  let pantalla;
  switch (estado.fase) {
    case 'cargando':
      // Leer el perfil suele tardar muy poco: se ve el fondo del tema, sin indicador (03-movimiento.md, 3.19).
      pantalla = null;
      break;
    case 'error':
      // Tras un fallo al abrir la base, volver a intentarlo sin recargar no funciona: se recarga la app.
      pantalla = (
        <AvisoDeFallo
          titulo="Algo ha fallado"
          texto="No se han podido leer tus datos. La app no ha borrado nada. Inténtalo de nuevo. Si sigue igual, cierra la app del todo y ábrela otra vez."
          accion={<Boton onClick={recargar}>Reintentar</Boton>}
        />
      );
      break;
    case 'no-valido':
      pantalla = (
        <AvisoDeFallo
          titulo="No se pueden leer tus datos"
          texto="Lo guardado en este iPhone no se puede abrir con esta versión de la app. No se ha borrado nada. Restaura una copia de seguridad o haz el cuestionario de nuevo: si lo terminas, sustituirá lo que hay guardado."
          accion={<Boton onClick={() => setEstado({ fase: 'arranque' })}>Ir al inicio</Boton>}
        />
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
        <BarreraDeErrores>
          {/* Mientras llega, se ve el fondo del tema: sin indicador, porque suele tardar muy poco (3.19). */}
          <Suspense fallback={null}>{pantalla}</Suspense>
        </BarreraDeErrores>
      </MotionConfig>
    </LazyMotion>
  );
}
