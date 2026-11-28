import { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { BarbellIcon, BowlFoodIcon, ChartLineUpIcon, ChatsCircleIcon, WarningCircleIcon } from '@phosphor-icons/react';
import type { Perfil } from '../../datos/perfil';
import { vigenciaDelObjetivo } from '../../motor/plazo';
import type { VigenciaDelObjetivo } from '../../motor/plazo';
import { AvatarPerfil } from '../../ui/AvatarPerfil';
import { BarraNavegacion } from '../../ui/BarraNavegacion';
import { Boton } from '../../ui/Boton';
import type { Pestana } from '../../ui/BarraNavegacion';
import { Cabecera } from '../../ui/Cabecera';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { FondoDeHoja } from '../../ui/HojaInferior';
import { SimboloTandem } from '../../ui/SimboloTandem';
import { formatearDiaDeHoy } from '../../ui/fecha';
import { useMovimiento } from '../../ui/movimiento';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { PantallaPerfil } from '../Perfil/PantallaPerfil';
import { ResumenDePlan } from '../Plan/ResumenDePlan';
import { planDePerfil } from '../Plan/planDePerfil';
import type { PlanDePerfil } from '../Plan/planDePerfil';
import './Armazon.css';

// La página de muestra se carga aparte: no forma parte de la app real y así no engorda su arranque.
const Muestra = lazy(() => import('../Muestra/Muestra').then((modulo) => ({ default: modulo.Muestra })));

// Pantallas de Dieta OCULTAS: solo existen en el servidor de desarrollo. En la compilación publicada
// `import.meta.env.DEV` vale `false`, la rama se elimina y su código no llega a dist/. Se quitará esta
// condición cuando el revisor científico apruebe el motor de dietas (docs/estado.md).
const PantallaDieta = import.meta.env.DEV
  ? lazy(() => import('../Dieta/PantallaDieta').then((modulo) => ({ default: modulo.PantallaDieta })))
  : null;

// Pantallas de Entreno OCULTAS, con la misma técnica: solo en el servidor de desarrollo. Se quitará
// esta condición cuando el revisor científico apruebe el motor de entrenamiento (docs/estado.md).
const PantallaEntreno = import.meta.env.DEV
  ? lazy(() => import('../Entreno/PantallaEntreno').then((modulo) => ({ default: modulo.PantallaEntreno })))
  : null;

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

/**
 * Sección todavía no disponible (05-revision-de-textos.md, cambio 3): no depende de nada que haga
 * el usuario, así que no lleva botón. Dice que llegará y qué habrá en ella, sin fechas.
 */
const TODAVIA_NO_DISPONIBLE = 'Todavía no disponible';
const LLEGARA = 'Esta sección llegará en una próxima versión.';

const VACIO: Record<Exclude<Pestana, 'hoy'>, { icono: typeof BowlFoodIcon; texto: string }> = {
  dieta: {
    icono: BowlFoodIcon,
    // «Dieta» es el plan de Nuria (05, apartado 4).
    texto: 'Aquí estará tu dieta del mes, la lista de la compra y el registro de lo que comes.',
  },
  entreno: {
    icono: BarbellIcon,
    texto: 'Aquí estará tu plan de entrenamiento de la semana, la prueba de nivel y el modo sesión para entrenar paso a paso.',
  },
  progreso: {
    icono: ChartLineUpIcon,
    texto: 'Aquí verás tu peso, tus medidas, tus fotos y tus récords, con su tendencia.',
  },
  expertos: {
    icono: ChatsCircleIcon,
    texto: 'Aquí podrás hacer preguntas a Nuria y Tomás y leer sus revisiones de la semana y del mes.',
  },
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
 * estado, sin rutas. Las secciones llegarán con sus fases: de momento cada una
 * dice qué habrá en ella, y Hoy enseña además el plan base.
 */
export function Armazon({ perfil, alRepetirCuestionario, alRestaurar }: ArmazonProps) {
  const mov = useMovimiento();
  const hoy = useFechaDeHoy();
  const [pestana, setPestana] = useState<Pestana>('hoy');
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [muestraAbierta, setMuestraAbierta] = useState(false);
  const [elevada, setElevada] = useState(false);
  const desplazable = useRef<HTMLDivElement>(null);

  // Las cifras las da el motor. Si algún dato del perfil queda fuera de sus límites, no hay plan que enseñar.
  const plan = useMemo((): PlanDePerfil | null => {
    try {
      return planDePerfil(perfil, hoy);
    } catch {
      return null;
    }
  }, [perfil, hoy]);
  // Si el objetivo ha caducado o el perfil es anterior a la fecha de inicio, lo dice el motor (F2 y F4).
  const vigencia = useMemo((): VigenciaDelObjetivo | undefined => {
    try {
      return vigenciaDelObjetivo(perfil.objetivo, hoy);
    } catch {
      return undefined;
    }
  }, [perfil, hoy]);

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

  // Tocar la pestaña ya activa sube arriba del todo.
  const subir = (): void => {
    desplazable.current?.scrollTo({ top: 0, behavior: mov.reducido ? 'auto' : 'smooth' });
  };

  const vacio = pestana === 'hoy' ? null : VACIO[pestana];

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
            {pestana === 'dieta' && PantallaDieta ? (
              <Suspense fallback={null}>
                <PantallaDieta perfil={perfil} alRepetirCuestionario={alRepetirCuestionario} />
              </Suspense>
            ) : pestana === 'entreno' && PantallaEntreno ? (
              <Suspense fallback={null}>
                <PantallaEntreno perfil={perfil} alRepetirCuestionario={alRepetirCuestionario} />
              </Suspense>
            ) : vacio ? (
              <EstadoVacio
                icono={<vacio.icono className="icono icono--l" aria-hidden="true" />}
                titulo={TODAVIA_NO_DISPONIBLE}
                texto={`${LLEGARA} ${vacio.texto}`}
              />
            ) : (
              <>
                <p className="armazon__fecha">{formatearDiaDeHoy(hoy)}</p>
                {plan ? (
                  <>
                    {plan.ok && <h2 className="armazon__titulo">Tu plan de partida</h2>}
                    <ResumenDePlan
                      resultado={plan}
                      {...(vigencia ? { vigencia } : {})}
                      accionDeRepetir={
                        <Boton variante="secundario" tamano="compacto" onClick={alRepetirCuestionario}>
                          Repetir cuestionario
                        </Boton>
                      }
                      // Sin plan, el texto invita a revisar las respuestas: aquí está la forma de hacerlo.
                      accionSinPlan={
                        <Boton variante="secundario" anchoCompleto onClick={alRepetirCuestionario}>
                          Repetir cuestionario
                        </Boton>
                      }
                    />
                    {/* Sin plan, no se promete «tus comidas» a quien la app no va a dar dieta (cambio 19). */}
                    {plan.ok && (
                      <EstadoVacio
                        compacto
                        icono={<SimboloTandem variante="monocromo" />}
                        titulo="Tu día, aquí"
                        texto="Aquí verás lo que toca en cada momento: tus comidas, tu sesión y el agua."
                      />
                    )}
                  </>
                ) : (
                  <EstadoVacio
                    icono={<WarningCircleIcon className="icono icono--l" aria-hidden="true" />}
                    titulo="No se ha podido calcular el plan"
                    texto="Algún dato de tu perfil queda fuera de lo que la app admite. Repite el cuestionario desde Perfil para revisarlo."
                    accion={<Boton onClick={alRepetirCuestionario}>Repetir cuestionario</Boton>}
                  />
                )}
              </>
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
