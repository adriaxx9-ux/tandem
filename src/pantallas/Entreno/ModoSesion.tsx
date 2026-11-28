import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { animate, m } from 'motion/react';
import { CheckIcon, ListIcon, XIcon } from '@phosphor-icons/react';
import type { EjercicioPlanificado, SesionDeEntreno } from '../../motor/entreno';
import { AvatarExperto } from '../../ui/AvatarExperto';
import { Boton } from '../../ui/Boton';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { Relevo } from '../../ui/Relevo';
import { TemporizadorDescanso } from '../../ui/TemporizadorDescanso';
import { pulso, useMovimiento } from '../../ui/movimiento';
import { reproducir } from '../../ui/sonido';
import { usePantallaEncendida } from './pantallaEncendida';
import { seriesDeLaSesion, seriesQueQuedan, siguientePosicion, type Posicion } from './sesionEnCurso';
import {
  TEXTOS,
  aproximacion,
  explicacionDeCarga,
  finTexto,
  kilos,
  margenDeEjercicio,
  nombreDeSesion,
  quedanSeries,
  rango,
  textoDeCarga,
} from './textosDeEntreno';

type Fase = 'calentamiento' | 'serie' | 'descanso' | 'lista' | 'salir' | 'fin';

interface ModoSesionProps {
  sesion: SesionDeEntreno;
  /** Ejercicios con barra libre en press o sentadilla: se recuerdan los topes de seguridad (TE3). */
  conBarraLibre?: ReadonlySet<string>;
  alSalir: () => void;
}

/** Con más series que esto, el contador va solo con texto, sin marcas (02-interfaz.md, 6.26). */
const MARCAS_MAXIMAS = 8;

/** Lo que se busca en la serie, para el texto de «Siguiente». */
function serieEnTexto(e: EjercicioPlanificado): string {
  const reps = e.medida === 'segundos' ? `${e.objetivo} s` : `${e.objetivo} repeticiones`;
  return e.carga.tipo === 'kg' ? `${kilos(e.carga.kg)} × ${e.objetivo}` : reps;
}

/**
 * Modo sesión (01-identidad-y-flujos.md, 7.4): pantalla completa, siempre en oscuro, cifras
 * grandes y lo necesario para completar una serie en el tercio inferior. Pantalla encendida con
 * Wake Lock si el navegador lo admite. En esta versión no se guarda nada al terminar.
 */
export function ModoSesion({ sesion, conBarraLibre, alSalir }: ModoSesionProps) {
  const mov = useMovimiento();
  const pantalla = usePantallaEncendida(true);
  const [fase, setFase] = useState<Fase>(sesion.calentamiento.length > 0 ? 'calentamiento' : 'serie');
  const [anterior, setAnterior] = useState<Fase>('serie');
  const [pos, setPos] = useState<Posicion>({ ejercicio: 0, serie: 0 });
  const [hechas, setHechas] = useState(0);
  const [descanso, setDescanso] = useState<{ segundos: number; siguiente: string; clave: number } | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const destello = useRef<HTMLSpanElement>(null);
  const marcas = useRef<HTMLDivElement>(null);
  const espera = useRef(0);
  const ocupado = useRef(false);

  useEffect(() => {
    raiz.current?.focus({ preventScroll: true });
    return () => window.clearTimeout(espera.current);
  }, []);

  const ejercicio = sesion.ejercicios[pos.ejercicio];
  const total = sesion.ejercicios.length;
  const previstas = seriesDeLaSesion(sesion);

  const abrir = (nueva: Fase): void => {
    if (fase !== 'lista' && fase !== 'salir') setAnterior(fase);
    setFase(nueva);
  };
  const cerrarPanel = (): void => setFase(anterior);

  const completar = (): void => {
    if (ocupado.current || ejercicio === undefined || fase !== 'serie') return;
    ocupado.current = true;
    const siguiente = siguientePosicion(sesion, pos);
    setHechas((n) => n + 1);
    if (!mov.reducido && destello.current) {
      // Destello de la zona de la serie: una capa lima que solo cambia de opacidad (3.12).
      animate(destello.current, { opacity: [0, mov.t.opacidad.destello, 0] }, { duration: mov.t.dur.media, ease: 'linear' });
    }
    if (siguiente === null) {
      // Última serie de la sesión: un solo sonido por acción, el de más rango (4.3).
      reproducir('entreno-completado');
      setFase('fin');
      ocupado.current = false;
      return;
    }
    reproducir('serie');
    pulso(marcas.current?.children[pos.serie + 1] ?? null, mov.t.escala.puntoSerie, 'vivo');
    const proximo = sesion.ejercicios[siguiente.ejercicio];
    const texto =
      proximo === undefined
        ? ''
        : siguiente.ejercicio !== pos.ejercicio
          ? `Siguiente: ${proximo.nombre}`
          : `Siguiente: serie ${siguiente.serie + 1} de ${proximo.series} · ${serieEnTexto(proximo)}`;
    setDescanso({ segundos: ejercicio.descansoS, siguiente: texto, clave: hechas + 1 });
    setPos(siguiente);
    // El descanso aparece 160 ms después de marcar la serie (3.12).
    espera.current = window.setTimeout(() => {
      setFase('descanso');
      ocupado.current = false;
    }, mov.t.dur.retardoDescanso * 1000);
  };

  const finDescanso = (): void => {
    setDescanso(null);
    setFase('serie');
  };

  const irA = (indice: number): void => {
    setDescanso(null);
    setPos({ ejercicio: indice, serie: 0 });
    setFase('serie');
  };

  const etiqueta = fase === 'descanso' ? TEXTOS.descansoTitulo : `${nombreDeSesion(sesion)}, modo sesión`;

  return createPortal(
    <m.div
      ref={raiz}
      className="sesion"
      // El modo sesión va siempre en oscuro, aunque la app esté en claro (02-interfaz.md, 1.5).
      data-tema="oscuro"
      role="dialog"
      aria-modal="true"
      aria-label={etiqueta}
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: mov.t.dur.rapida, ease: 'linear' }}
      onKeyDown={(evento) => {
        // En el descanso no: el temporizador volvería a empezar al volver.
        if (evento.key === 'Escape' && fase !== 'salir' && fase !== 'descanso') abrir('salir');
      }}
    >
      <div className="sesion__columna" data-descanso={fase === 'descanso' || undefined}>
        {fase === 'descanso' && descanso ? (
          <TemporizadorDescanso
            key={descanso.clave}
            segundos={descanso.segundos}
            siguiente={descanso.siguiente}
            llamada={TEXTOS.llamada}
            alTerminar={finDescanso}
            alSaltar={finDescanso}
          />
        ) : (
          <>
            <div className="sesion__barra">
              <Boton
                variante="icono"
                tamano="sesion"
                etiqueta={TEXTOS.sesionSalir}
                icono={<XIcon className="icono icono--l" aria-hidden="true" />}
                onClick={() => (fase === 'salir' ? cerrarPanel() : abrir('salir'))}
              />
              {fase !== 'fin' && fase !== 'calentamiento' && (
                <Boton
                  variante="icono"
                  tamano="sesion"
                  etiqueta={TEXTOS.sesionLista}
                  icono={<ListIcon className="icono icono--l" aria-hidden="true" />}
                  aria-pressed={fase === 'lista'}
                  onClick={() => (fase === 'lista' ? cerrarPanel() : abrir('lista'))}
                />
              )}
            </div>

            {pantalla === 'no-disponible' && hechas === 0 && fase !== 'fin' && (
              <div className="sesion__aviso" role="note">
                <strong>{TEXTOS.pantallaTitulo}</strong>
                <span>{TEXTOS.pantallaTexto}</span>
              </div>
            )}

            {fase === 'calentamiento' && (
              <Calentamiento sesion={sesion} alEmpezar={() => setFase('serie')} />
            )}

            {fase === 'serie' && ejercicio && (
              <Serie
                ejercicio={ejercicio}
                barraLibre={conBarraLibre?.has(ejercicio.ejercicioId) ?? false}
                pos={pos}
                total={total}
                destello={destello}
                marcas={marcas}
                alCompletar={completar}
              />
            )}

            {fase === 'lista' && <Lista sesion={sesion} actual={pos.ejercicio} alElegir={irA} alVolver={cerrarPanel} />}

            {fase === 'salir' && (
              <div className="sesion__panel">
                <h2 className="sesion__titulo">{TEXTOS.salirTitulo}</h2>
                <p className="sesion__texto">{TEXTOS.salirTexto}</p>
                {ejercicio && hechas > 0 && (
                  <p className="sesion__texto">{quedanSeries(seriesQueQuedan(sesion, pos))}</p>
                )}
                <div className="sesion__abajo">
                  <Boton variante="secundario" tamano="sesion" anchoCompleto onClick={alSalir}>
                    {TEXTOS.sesionSalir}
                  </Boton>
                  <Boton dominio="entreno" tamano="sesion" anchoCompleto onClick={cerrarPanel}>
                    {TEXTOS.seguir}
                  </Boton>
                </div>
              </div>
            )}

            {fase === 'fin' && (
              <div className="sesion__panel" role="status">
                <span className="sesion__marca-fin" aria-hidden="true">
                  <CheckIcon className="icono icono--l" weight="bold" />
                </span>
                <h2 className="sesion__titulo">{TEXTOS.finTitulo}</h2>
                <div className="sesion__experto">
                  <AvatarExperto experto="entrenador" tamano="s" decorativo />
                  <p>
                    <span className="solo-lector">Tomás: </span>
                    {finTexto(hechas, previstas)}
                  </p>
                </div>
                <p className="sesion__texto">{TEXTOS.finNoGuarda}</p>
                <div className="sesion__abajo">
                  <Boton dominio="entreno" tamano="sesion" anchoCompleto onClick={alSalir}>
                    {TEXTOS.volver}
                  </Boton>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </m.div>,
    document.body,
  );
}

function Calentamiento({ sesion, alEmpezar }: { sesion: SesionDeEntreno; alEmpezar: () => void }) {
  return (
    <div className="sesion__panel">
      <span className="sesion__posicion">{nombreDeSesion(sesion)}</span>
      <h2 className="sesion__titulo">{TEXTOS.calentamiento}</h2>
      <p className="sesion__texto">{TEXTOS.calentamientoApoyo}</p>
      <ul className="sesion__lista">
        {sesion.calentamiento.map((item) => (
          <li key={item.ejercicioId} className="sesion__item">
            <span>{item.nombre}</span>
            <span className="sesion__item-cifra">{item.segundos}&nbsp;s</span>
          </li>
        ))}
      </ul>
      <div className="sesion__abajo">
        <Boton dominio="entreno" tamano="sesion" anchoCompleto onClick={alEmpezar}>
          {TEXTOS.empezarEjercicios}
        </Boton>
      </div>
    </div>
  );
}

function Serie({
  ejercicio: e,
  barraLibre,
  pos,
  total,
  destello,
  marcas,
  alCompletar,
}: {
  ejercicio: EjercicioPlanificado;
  barraLibre: boolean;
  pos: Posicion;
  total: number;
  destello: RefObject<HTMLSpanElement | null>;
  marcas: RefObject<HTMLDivElement | null>;
  alCompletar: () => void;
}) {
  const unidad = e.medida === 'segundos' ? 's' : e.objetivo === 1 ? 'repetición' : 'repeticiones';
  const conKilos = e.carga.tipo === 'kg';
  const lectura = conKilos
    ? `${textoDeCarga(e.carga)} por ${e.objetivo} ${unidad}`
    : `${e.objetivo} ${unidad}, ${textoDeCarga(e.carga)}`;
  return (
    <>
      <div className="sesion__arriba">
        <span className="sesion__posicion">
          Ejercicio <Relevo valor={pos.ejercicio + 1} texto={String(pos.ejercicio + 1)} /> de {total}
        </span>
        <h2 className="sesion__nombre">{e.nombre}</h2>
        <div className="sesion__contador">
          <span className="sesion__serie" aria-live="polite">
            Serie <Relevo valor={pos.serie + 1} texto={String(pos.serie + 1)} /> de {e.series}
          </span>
          {e.series <= MARCAS_MAXIMAS && (
            <div ref={marcas} className="sesion__marcas" aria-hidden="true">
              {Array.from({ length: e.series }, (_, i) => (
                <span
                  key={i}
                  className="sesion__marca"
                  data-estado={i < pos.serie ? 'hecha' : i === pos.serie ? 'actual' : 'pendiente'}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="sesion__centro">
        <span ref={destello} className="sesion__destello" aria-hidden="true" />
        <span className="sesion__carga">
          <span>{textoDeCarga(e.carga)}</span>
          {e.carga.tipo === 'por-elegir' && <EtiquetaEstado>{TEXTOS.provisional}</EtiquetaEstado>}
        </span>
        <span className="sesion__heroe">
          <span className="solo-lector">{lectura}</span>
          <span className="sesion__heroe-linea" aria-hidden="true">
            {conKilos && e.carga.tipo === 'kg' ? (
              <>
                {kilos(e.carga.kg)}
                <span className="sesion__por">×</span>
                {e.objetivo}
              </>
            ) : (
              <>
                {e.objetivo}
                <span className="sesion__unidad">{unidad}</span>
              </>
            )}
          </span>
        </span>
        <span className="sesion__apoyo">
          Rango {rango(e)} · {margenDeEjercicio(e)}
        </span>
        <span className="sesion__apoyo">{explicacionDeCarga(e.carga)}</span>
        {pos.serie === 0 && e.seriesDeAproximacion > 0 && <span className="sesion__apoyo">{aproximacion(e.seriesDeAproximacion)}</span>}
        {barraLibre && <span className="sesion__apoyo">{TEXTOS.topesBarra}</span>}
        <span className="sesion__apoyo" role="note">
          {TEXTOS.cuandoParar}
        </span>
      </div>

      <div className="sesion__abajo">
        <Boton dominio="entreno" tamano="sesion" anchoCompleto onClick={alCompletar}>
          {TEXTOS.serieHecha}
        </Boton>
      </div>
    </>
  );
}

function Lista({
  sesion,
  actual,
  alElegir,
  alVolver,
}: {
  sesion: SesionDeEntreno;
  actual: number;
  alElegir: (indice: number) => void;
  alVolver: () => void;
}) {
  return (
    <div className="sesion__panel">
      <h2 className="sesion__titulo">{TEXTOS.sesionLista}</h2>
      <ol className="sesion__lista">
        {sesion.ejercicios.map((e, i) => (
          <li key={`${i}-${e.ejercicioId}`}>
            <button
              type="button"
              className="sesion__opcion"
              aria-current={i === actual ? 'step' : undefined}
              data-estado={i < actual ? 'hecho' : i === actual ? 'actual' : 'pendiente'}
              onClick={() => alElegir(i)}
            >
              <span className="sesion__opcion-numero" aria-hidden="true">
                {i < actual ? <CheckIcon className="icono icono--s" weight="bold" /> : i + 1}
              </span>
              <span className="sesion__opcion-textos">
                <span>{e.nombre}</span>
                <span className="sesion__opcion-apoyo">
                  {e.series} × {rango(e)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div className="sesion__abajo">
        <Boton variante="secundario" tamano="sesion" anchoCompleto onClick={alVolver}>
          {TEXTOS.seguir}
        </Boton>
      </div>
    </div>
  );
}
