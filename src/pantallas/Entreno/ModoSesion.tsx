import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { animate, m } from 'motion/react';
import { CheckIcon, ListIcon, WarningIcon, XIcon } from '@phosphor-icons/react';
import type { EjercicioPlanificado, Material } from '../../motor/entreno';
import type { AvanceDeSesion, Molestia } from '../../datos/entreno/esquemas';
import { AvatarExperto } from '../../ui/AvatarExperto';
import { Boton } from '../../ui/Boton';
import { Chip } from '../../ui/Chip';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { Relevo } from '../../ui/Relevo';
import { TemporizadorDescanso } from '../../ui/TemporizadorDescanso';
import { pulso, useMovimiento } from '../../ui/movimiento';
import { reproducir } from '../../ui/sonido';
import { BotonMantener } from './BotonMantener';
import { Contador } from './Contador';
import { FormularioDeMolestia, respuestaAMolestia } from './FormularioDeMolestia';
import { descartarLaSesion, guardarAvance, terminarLaSesion } from './guardadoDeEntreno';
import { usePantallaEncendida } from './pantallaEncendida';
import { marcarSesionActiva } from './recargaEnSesion';
import {
  acabarDescanso,
  apuntarMargen,
  apuntarMolestia,
  apuntarSerie,
  bajarCarga,
  cambiarCantidad,
  cierreDe,
  empezarEjercicios,
  irAEjercicio,
  minutosEntre,
  saltarEjercicio,
  segundosDeDescanso,
  seriesApuntadas,
  seriesDeLaSesion,
  seriesPendientes,
  subirCarga,
  todoHecho,
  valoresDeLaSerie,
  type SerieApuntada,
} from './sesionEnCurso';
import {
  TEXTOS,
  aproximacion,
  explicacionDeCarga,
  finTextoCompleto,
  kilos,
  margenDeEjercicio,
  nombreDeSesion,
  rango,
  serieDe,
  sugeridoTexto,
  terminarAntes,
  textoDeCarga,
} from './textosDeEntreno';

type Vista = 'calentamiento' | 'serie' | 'descanso' | 'lista' | 'salir' | 'descartar' | 'molestia' | 'respuesta' | 'resumen';

/** Cómo se sale del modo sesión: guardada como hecha, a medias (se sigue luego) o descartada. */
export type SalidaDeSesion = 'terminada' | 'pendiente' | 'descartada';

interface ModoSesionProps {
  /** La sesión ya empezada y guardada (o la que se retoma). */
  avance: AvanceDeSesion;
  /** Material principal de cada ejercicio, para los saltos de carga del motor. */
  materialDe: (ejercicioId: string) => Material | undefined;
  /** Ejercicios con barra libre en press o sentadilla: se recuerdan los topes de seguridad (TE3). */
  conBarraLibre?: ReadonlySet<string>;
  alSalir: (como: SalidaDeSesion) => void;
}

/** Con más series que esto, el contador va solo con texto, sin marcas (02-interfaz.md, 6.26). */
const MARCAS_MAXIMAS = 8;

/** Margen tras la serie: se apunta el menor de cada opción, que es lo prudente para la progresión. */
const MARGENES: readonly { rir: number; texto: string }[] = [
  { rir: 0, texto: TEXTOS.margenNinguna },
  { rir: 1, texto: TEXTOS.margenUnaODos },
  { rir: 3, texto: TEXTOS.margenTresOMas },
];

function vistaInicial(avance: AvanceDeSesion): Vista {
  if (seriesApuntadas(avance) > 0 && todoHecho(avance)) return 'resumen';
  if (avance.fase === 'descanso') return segundosDeDescanso(avance, new Date()) > 0 ? 'descanso' : 'serie';
  return avance.fase;
}

function textoDeSiguiente(avance: AvanceDeSesion, anterior: number): string {
  const i = avance.posicion.ejercicio;
  const e = avance.sesion.ejercicios[i];
  if (e === undefined) return '';
  if (i !== anterior) return `Siguiente: ${e.nombre}`;
  const v = valoresDeLaSerie(avance);
  const cantidad = e.medida === 'segundos' ? `${v?.repeticiones ?? e.objetivo} s` : String(v?.repeticiones ?? e.objetivo);
  const carga = v?.kg != null ? `${kilos(v.kg)} × ${cantidad}` : e.medida === 'segundos' ? cantidad : `${cantidad} repeticiones`;
  return `Siguiente: ${serieDe(avance.posicion.serie + 1, e.series).toLowerCase()} · ${carga}`;
}

/**
 * Modo sesión (01-identidad-y-flujos.md, 7.4): pantalla completa, siempre en oscuro, cifras
 * grandes y los controles en el tercio inferior. Lo hecho se guarda tras cada serie
 * (`guardarAvanceDeSesion`), el descanso se calcula con la hora real y, si iOS cierra la app,
 * al volver se ofrece seguir. Mientras está abierto, la app no se recarga sola al actualizarse.
 * Pantalla encendida con Wake Lock si el navegador lo admite.
 */
export function ModoSesion({ avance: inicial, materialDe, conBarraLibre, alSalir }: ModoSesionProps) {
  const mov = useMovimiento();
  const pantalla = usePantallaEncendida(true);
  const [avance, setAvance] = useState<AvanceDeSesion>(inicial);
  const [vista, setVista] = useState<Vista>(() => vistaInicial(inicial));
  const [anterior, setAnterior] = useState<Vista>('serie');
  const [valores, setValores] = useState<SerieApuntada | null>(() => valoresDeLaSerie(inicial));
  const [descanso, setDescanso] = useState<{ segundos: number; siguiente: string; clave: number; ejercicio: number } | null>(() =>
    vistaInicial(inicial) === 'descanso'
      ? { segundos: segundosDeDescanso(inicial, new Date()), siguiente: textoDeSiguiente(inicial, -1), clave: 0, ejercicio: -1 }
      : null,
  );
  const [margenElegido, setMargenElegido] = useState<number | null>(null);
  const [molestia, setMolestia] = useState<Molestia['tipo'] | null>(null);
  const [valoracion, setValoracion] = useState<number | undefined>(undefined);
  const [sinGuardar, setSinGuardar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorFinal, setErrorFinal] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const destello = useRef<HTMLSpanElement>(null);
  const marcas = useRef<HTMLDivElement>(null);
  const espera = useRef(0);
  const ocupado = useRef(false);
  const cola = useRef<Promise<void>>(Promise.resolve());
  const contador = useRef(0);

  // La app no se recarga sola mientras dure la sesión (src/main.tsx).
  useEffect(() => marcarSesionActiva(), []);
  useEffect(() => {
    raiz.current?.focus({ preventScroll: true });
    return () => window.clearTimeout(espera.current);
  }, []);

  /** Cambia el avance y lo guarda; los guardados van en orden, uno detrás de otro. */
  const guardar = (nuevo: AvanceDeSesion): void => {
    setAvance(nuevo);
    cola.current = cola.current.then(async () => {
      setSinGuardar(!(await guardarAvance(nuevo)));
    });
  };

  const i = avance.posicion.ejercicio;
  const ejercicio = avance.sesion.ejercicios[i];
  const hechasAqui = avance.hechos[i]?.series.length ?? 0;
  const total = avance.sesion.ejercicios.length;
  const previstas = seriesDeLaSesion(avance.sesion);
  const apuntadas = seriesApuntadas(avance);
  const pendientes = seriesPendientes(avance);
  const ajustada = avance.semaforo !== undefined && avance.semaforo !== 'normal';
  const material = ejercicio === undefined ? undefined : materialDe(ejercicio.ejercicioId);

  const abrir = (nueva: Vista): void => {
    if (vista === 'calentamiento' || vista === 'serie') setAnterior(vista);
    setVista(nueva);
  };
  const volver = (): void => setVista(anterior);

  const completar = (): void => {
    if (ocupado.current || ejercicio === undefined || valores === null || vista !== 'serie') return;
    ocupado.current = true;
    const ahora = new Date();
    const { avance: nuevo, terminado } = apuntarSerie(avance, valores, ahora);
    guardar(nuevo);
    if (!mov.reducido && destello.current) {
      // Destello de la zona de la serie: una capa lima que solo cambia de opacidad (3.12).
      animate(destello.current, { opacity: [0, mov.t.opacidad.destello, 0] }, { duration: mov.t.dur.media, ease: 'linear' });
    }
    if (terminado) {
      reproducir('serie');
      setVista('resumen');
      ocupado.current = false;
      return;
    }
    reproducir('serie');
    if (nuevo.posicion.ejercicio === i) pulso(marcas.current?.children[hechasAqui + 1] ?? null, mov.t.escala.puntoSerie, 'vivo');
    contador.current += 1;
    setMargenElegido(null);
    setDescanso({ segundos: ejercicio.descansoS, siguiente: textoDeSiguiente(nuevo, i), clave: contador.current, ejercicio: i });
    setValores(valoresDeLaSerie(nuevo));
    // El descanso aparece 160 ms después de marcar la serie (3.12).
    espera.current = window.setTimeout(() => {
      setVista('descanso');
      ocupado.current = false;
    }, mov.t.dur.retardoDescanso * 1000);
  };

  const finDescanso = (): void => {
    const nuevo = acabarDescanso(avance, new Date());
    guardar(nuevo);
    setDescanso(null);
    setValores(valoresDeLaSerie(nuevo));
    setVista('serie');
  };

  const irA = (indice: number): void => {
    const nuevo = irAEjercicio(avance, indice, new Date());
    guardar(nuevo);
    setDescanso(null);
    setValores(valoresDeLaSerie(nuevo));
    setVista('serie');
  };

  const saltar = (): void => {
    const { avance: nuevo, terminado } = saltarEjercicio(avance, new Date());
    guardar(nuevo);
    setValores(valoresDeLaSerie(nuevo));
    setVista(terminado ? (seriesApuntadas(nuevo) > 0 ? 'resumen' : 'salir') : 'serie');
  };

  const elegirMargen = (rir: number): void => {
    if (descanso === null || descanso.ejercicio < 0) return;
    setMargenElegido(rir);
    guardar(apuntarMargen(avance, descanso.ejercicio, rir, new Date()));
  };

  const guardarMolestia = (m: Molestia): void => {
    guardar(apuntarMolestia(avance, i, m, new Date()));
    setMolestia(m.tipo);
    setVista('respuesta');
  };

  const terminar = (): void => {
    if (apuntadas === 0) {
      void descartar();
      return;
    }
    setVista('resumen');
  };

  const descartar = async (): Promise<void> => {
    await cola.current;
    await descartarLaSesion();
    alSalir('descartada');
  };

  const guardarSesion = async (): Promise<void> => {
    setGuardando(true);
    setErrorFinal(null);
    await cola.current;
    const ok = await terminarLaSesion(cierreDe(avance, new Date(), valoracion));
    setGuardando(false);
    if (!ok) {
      setErrorFinal(TEXTOS.sesionSinGuardar);
      return;
    }
    reproducir('entreno-completado');
    alSalir('terminada');
  };

  const salirSinTerminar = async (): Promise<void> => {
    await cola.current;
    alSalir('pendiente');
  };

  // Nombre estable durante toda la sesión; el descanso lleva su propio rótulo.
  const etiqueta = `${nombreDeSesion(avance.sesion)}, modo sesión`;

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
        if (evento.key === 'Escape' && vista !== 'salir' && vista !== 'descanso' && vista !== 'resumen') abrir('salir');
      }}
    >
      {vista === 'descanso' && descanso ? (
        <div className="sesion__columna sesion__columna--descanso" data-descanso>
          <div className="sesion__descanso-arriba">
            {descanso.ejercicio >= 0 && (
              <fieldset className="sesion__margen">
                <legend className="sesion__texto">{TEXTOS.margenPregunta}</legend>
                <div className="sesion__opciones-fila">
                  {MARGENES.map((x) => (
                    <Chip
                      key={x.rir}
                      variante="seleccion"
                      dominio="entreno"
                      className="molestia__chip molestia__chip--sesion"
                      seleccionado={margenElegido === x.rir}
                      onClick={() => elegirMargen(x.rir)}
                    >
                      {x.texto}
                    </Chip>
                  ))}
                </div>
              </fieldset>
            )}
            <p className="sesion__parar" role="note">
              <WarningIcon className="icono icono--s" aria-hidden="true" />
              <span>{TEXTOS.cuandoParar}</span>
            </p>
          </div>
          <TemporizadorDescanso
            key={descanso.clave}
            segundos={descanso.segundos}
            siguiente={descanso.siguiente}
            llamada={TEXTOS.llamada}
            alTerminar={finDescanso}
            alSaltar={finDescanso}
          />
        </div>
      ) : (
        <div className="sesion__columna">
          <div className="sesion__barra">
            <Boton
              variante="icono"
              tamano="sesion"
              etiqueta={TEXTOS.sesionSalir}
              icono={<XIcon className="icono icono--l" aria-hidden="true" />}
              onClick={() => (vista === 'salir' ? volver() : abrir('salir'))}
            />
            {vista !== 'resumen' && vista !== 'calentamiento' && (
              <Boton
                variante="icono"
                tamano="sesion"
                etiqueta={TEXTOS.sesionLista}
                icono={<ListIcon className="icono icono--l" aria-hidden="true" />}
                aria-pressed={vista === 'lista'}
                onClick={() => (vista === 'lista' ? volver() : abrir('lista'))}
              />
            )}
          </div>

          {pantalla === 'no-disponible' && apuntadas === 0 && vista !== 'resumen' && (
            <div className="sesion__aviso" role="note">
              <strong>{TEXTOS.pantallaTitulo}</strong>
              <span>{TEXTOS.pantallaTexto}</span>
            </div>
          )}
          {sinGuardar && (
            <div className="sesion__aviso" role="alert">
              <span>{TEXTOS.serieSinGuardar}</span>
            </div>
          )}
          {ajustada && vista === 'serie' && hechasAqui === 0 && i === 0 && (
            <EtiquetaEstado variante="dominio" dominio="entreno">
              {TEXTOS.ajustadaPorChequeo}
            </EtiquetaEstado>
          )}

          {vista === 'calentamiento' && (
            <Calentamiento avance={avance} alEmpezar={() => {
              const nuevo = empezarEjercicios(avance, new Date());
              guardar(nuevo);
              setValores(valoresDeLaSerie(nuevo));
              setVista('serie');
            }} />
          )}

          {vista === 'serie' && ejercicio && valores && (
            <Serie
              ejercicio={ejercicio}
              valores={valores}
              material={material}
              barraLibre={conBarraLibre?.has(ejercicio.ejercicioId) ?? false}
              indice={i}
              hechas={hechasAqui}
              total={total}
              destello={destello}
              marcas={marcas}
              alCambiar={setValores}
              alCompletar={completar}
              alMolestia={() => abrir('molestia')}
              alSaltar={saltar}
            />
          )}

          {vista === 'lista' && (
            <Lista
              avance={avance}
              pendientes={pendientes}
              alElegir={irA}
              alVolver={volver}
              alTerminar={terminar}
            />
          )}

          {vista === 'molestia' && (
            <div className="sesion__panel">
              <span className="sesion__posicion">{ejercicio?.nombre}</span>
              <h2 className="sesion__titulo">{TEXTOS.molestiaTitulo}</h2>
              <FormularioDeMolestia enSesion alGuardar={guardarMolestia} alCancelar={volver} />
            </div>
          )}

          {vista === 'respuesta' && molestia !== null && (
            <div className="sesion__panel">
              <div className="sesion__experto" role="status">
                <AvatarExperto experto="entrenador" tamano="s" decorativo />
                <p>
                  <span className="solo-lector">Tomás: </span>
                  {respuestaAMolestia(molestia)}
                </p>
              </div>
              {molestia === 'dolor' && <p className="sesion__texto">{TEXTOS.cuandoParar}</p>}
              <div className="sesion__abajo">
                {molestia === 'dolor' && (
                  <BotonMantener ayuda={TEXTOS.mantenPulsado} alCompletar={terminar}>
                    {TEXTOS.terminarSesion}
                  </BotonMantener>
                )}
                {molestia !== 'agujetas' && (
                  <Boton variante="secundario" tamano="sesion" anchoCompleto onClick={saltar}>
                    {TEXTOS.saltarEjercicio}
                  </Boton>
                )}
                <Boton variante={molestia === 'agujetas' ? 'principal' : 'texto'} dominio="entreno" tamano="sesion" anchoCompleto onClick={() => setVista('serie')}>
                  {TEXTOS.seguir}
                </Boton>
              </div>
            </div>
          )}

          {vista === 'salir' && (
            <div className="sesion__panel">
              <h2 className="sesion__titulo">{TEXTOS.salirTitulo}</h2>
              {apuntadas > 0 ? (
                <>
                  <p className="sesion__texto">{TEXTOS.salirTexto}</p>
                  <p className="sesion__texto">{terminarAntes(pendientes)}</p>
                </>
              ) : (
                <p className="sesion__texto">{TEXTOS.sinSeries}</p>
              )}
              <div className="sesion__abajo">
                <Boton dominio="entreno" tamano="sesion" anchoCompleto onClick={volver}>
                  {TEXTOS.seguir}
                </Boton>
                {apuntadas > 0 ? (
                  <>
                    <BotonMantener ayuda={TEXTOS.mantenPulsado} alCompletar={terminar}>
                      {TEXTOS.terminarSesion}
                    </BotonMantener>
                    <Boton variante="secundario" tamano="sesion" anchoCompleto onClick={() => void salirSinTerminar()}>
                      {TEXTOS.salirSinTerminar}
                    </Boton>
                    <Boton variante="texto" tamano="sesion" anchoCompleto onClick={() => setVista('descartar')}>
                      {TEXTOS.descartarSesion}
                    </Boton>
                  </>
                ) : (
                  <Boton variante="secundario" tamano="sesion" anchoCompleto onClick={() => void descartar()}>
                    {TEXTOS.sesionSalir}
                  </Boton>
                )}
              </div>
            </div>
          )}

          {vista === 'descartar' && (
            <div className="sesion__panel">
              <h2 className="sesion__titulo">{TEXTOS.descartarTitulo}</h2>
              <p className="sesion__texto">{TEXTOS.descartarTexto}</p>
              <div className="sesion__abajo">
                <Boton variante="destructivo" tamano="sesion" anchoCompleto onClick={() => void descartar()}>
                  {TEXTOS.descartar}
                </Boton>
                <Boton dominio="entreno" tamano="sesion" anchoCompleto onClick={volver}>
                  {TEXTOS.seguir}
                </Boton>
              </div>
            </div>
          )}

          {vista === 'resumen' && (
            <div className="sesion__panel" role="status">
              <span className="sesion__marca-fin" aria-hidden="true">
                <CheckIcon className="icono icono--l" weight="bold" />
              </span>
              <h2 className="sesion__titulo">{TEXTOS.finTitulo}</h2>
              <div className="sesion__experto">
                <AvatarExperto experto="entrenador" tamano="s" decorativo />
                <p>
                  <span className="solo-lector">Tomás: </span>
                  {finTextoCompleto(nombreDeSesion(avance.sesion), minutosEntre(avance.empezada, new Date().toISOString()), apuntadas, previstas)}
                </p>
              </div>
              <fieldset className="sesion__margen">
                <legend className="sesion__texto">{TEXTOS.comoHaIdo}</legend>
                <div className="sesion__opciones-fila">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Chip
                      key={n}
                      variante="paso"
                      dominio="entreno"
                      className="molestia__chip--sesion"
                      seleccionado={valoracion === n}
                      aria-label={n === 1 ? `1, ${TEXTOS.comoHaIdoMal.toLowerCase()}` : n === 5 ? `5, ${TEXTOS.comoHaIdoBien.toLowerCase()}` : String(n)}
                      onClick={() => setValoracion(n)}
                    >
                      {n}
                    </Chip>
                  ))}
                </div>
                <div className="entreno-chequeo__extremos" aria-hidden="true">
                  <span>{TEXTOS.comoHaIdoMal}</span>
                  <span>{TEXTOS.comoHaIdoBien}</span>
                </div>
              </fieldset>
              {errorFinal !== null && (
                <p className="sesion__texto" role="alert">
                  {errorFinal}
                </p>
              )}
              <div className="sesion__abajo">
                <Boton dominio="entreno" tamano="sesion" anchoCompleto cargando={guardando} onClick={() => void guardarSesion()}>
                  {TEXTOS.guardarSesion}
                </Boton>
                {pendientes > 0 && (
                  <Boton variante="texto" tamano="sesion" anchoCompleto onClick={() => setVista('serie')}>
                    {TEXTOS.seguir}
                  </Boton>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </m.div>,
    document.body,
  );
}

function Calentamiento({ avance, alEmpezar }: { avance: AvanceDeSesion; alEmpezar: () => void }) {
  const { sesion } = avance;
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
  valores,
  material,
  barraLibre,
  indice,
  hechas,
  total,
  destello,
  marcas,
  alCambiar,
  alCompletar,
  alMolestia,
  alSaltar,
}: {
  ejercicio: EjercicioPlanificado;
  valores: SerieApuntada;
  material: Material | undefined;
  barraLibre: boolean;
  indice: number;
  hechas: number;
  total: number;
  destello: RefObject<HTMLSpanElement | null>;
  marcas: RefObject<HTMLDivElement | null>;
  alCambiar: (v: SerieApuntada) => void;
  alCompletar: () => void;
  alMolestia: () => void;
  alSaltar: () => void;
}) {
  const segundos = e.medida === 'segundos';
  const unidad = segundos ? 's' : valores.repeticiones === 1 ? 'repetición' : 'repeticiones';
  // Kilos: con carga del motor o a elegir, si el material tiene rejilla de pesos.
  const conKilos = (e.carga.tipo === 'kg' || e.carga.tipo === 'por-elegir') && material !== undefined;
  const lectura = conKilos && valores.kg !== null ? `${kilos(valores.kg)} por ${valores.repeticiones} ${unidad}` : `${valores.repeticiones} ${unidad}`;
  const serie = hechas + 1;
  return (
    <>
      <div className="sesion__arriba">
        <span className="sesion__posicion">
          Ejercicio <Relevo valor={indice + 1} texto={String(indice + 1)} /> de {total}
        </span>
        <h2 className="sesion__nombre">{e.nombre}</h2>
        <div className="sesion__contador">
          <span className="sesion__serie" aria-live="polite">
            {serieDe(serie, e.series)}
          </span>
          {e.series <= MARCAS_MAXIMAS && (
            <div ref={marcas} className="sesion__marcas" aria-hidden="true">
              {Array.from({ length: e.series }, (_, k) => (
                <span key={k} className="sesion__marca" data-estado={k < hechas ? 'hecha' : k === hechas ? 'actual' : 'pendiente'} />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="sesion__centro">
        <span ref={destello} className="sesion__destello" aria-hidden="true" />
        <span className="sesion__carga">
          <span>{sugeridoTexto(e)}</span>
          {e.carga.tipo === 'por-elegir' && <EtiquetaEstado>{TEXTOS.provisional}</EtiquetaEstado>}
        </span>
        <span className="sesion__heroe" aria-live="polite">
          <span className="solo-lector">{lectura}</span>
          <span className="sesion__heroe-linea" aria-hidden="true">
            {conKilos && valores.kg !== null ? (
              <>
                {kilos(valores.kg)}
                <span className="sesion__por">×</span>
                {valores.repeticiones}
              </>
            ) : (
              <>
                {valores.repeticiones}
                <span className="sesion__unidad">{unidad}</span>
              </>
            )}
          </span>
        </span>
        <span className="sesion__apoyo">
          Rango {rango(e)} · {margenDeEjercicio(e)}
        </span>
        <span className="sesion__apoyo">{e.carga.tipo === 'kg' ? explicacionDeCarga(e.carga) : `${textoDeCarga(e.carga)}. ${explicacionDeCarga(e.carga)}`}</span>
        {hechas === 0 && e.seriesDeAproximacion > 0 && <span className="sesion__apoyo">{aproximacion(e.seriesDeAproximacion)}</span>}
        {barraLibre && <span className="sesion__apoyo">{TEXTOS.topesBarra}</span>}
        <span className="sesion__apoyo" role="note">
          {TEXTOS.cuandoParar}
        </span>
      </div>

      <div className="sesion__abajo">
        {conKilos && material !== undefined && (
          <Contador
            etiqueta={TEXTOS.carga}
            valor={valores.kg === null ? TEXTOS.cargaPorElegir : kilos(valores.kg)}
            vacio={valores.kg === null}
            orden={valores.kg ?? 0}
            etiquetaBajar={TEXTOS.bajarCarga}
            etiquetaSubir={TEXTOS.subirCarga}
            bajarDesactivado={valores.kg === null}
            alBajar={() => alCambiar({ ...valores, kg: bajarCarga(material, valores.kg) })}
            alSubir={() => alCambiar({ ...valores, kg: subirCarga(material, valores.kg) })}
          />
        )}
        <Contador
          etiqueta={segundos ? TEXTOS.segundos : TEXTOS.repeticiones}
          valor={segundos ? `${valores.repeticiones} s` : String(valores.repeticiones)}
          orden={valores.repeticiones}
          etiquetaBajar={segundos ? TEXTOS.menosSegundos : TEXTOS.menosRepeticiones}
          etiquetaSubir={segundos ? TEXTOS.masSegundos : TEXTOS.masRepeticiones}
          bajarDesactivado={valores.repeticiones === 0}
          alBajar={() => alCambiar({ ...valores, repeticiones: cambiarCantidad(e.medida, valores.repeticiones, -1) })}
          alSubir={() => alCambiar({ ...valores, repeticiones: cambiarCantidad(e.medida, valores.repeticiones, 1) })}
        />
        <Boton dominio="entreno" tamano="sesion" anchoCompleto disabled={valores.repeticiones === 0} onClick={alCompletar}>
          {TEXTOS.serieHecha}
        </Boton>
        <div className="sesion__dos">
          <Boton variante="texto" tamano="sesion" onClick={alMolestia}>
            {TEXTOS.tengoMolestia}
          </Boton>
          <Boton variante="texto" tamano="sesion" onClick={alSaltar}>
            {TEXTOS.saltarEjercicio}
          </Boton>
        </div>
      </div>
    </>
  );
}

function Lista({
  avance,
  pendientes,
  alElegir,
  alVolver,
  alTerminar,
}: {
  avance: AvanceDeSesion;
  pendientes: number;
  alElegir: (indice: number) => void;
  alVolver: () => void;
  alTerminar: () => void;
}) {
  const actual = avance.posicion.ejercicio;
  return (
    <div className="sesion__panel">
      <h2 className="sesion__titulo">{TEXTOS.sesionLista}</h2>
      <ol className="sesion__lista">
        {avance.sesion.ejercicios.map((e, k) => {
          const h = avance.hechos[k];
          const hecho = h !== undefined && h.series.length >= e.series;
          const saltado = h?.saltado === true;
          const estado = k === actual ? 'actual' : hecho ? 'hecho' : saltado ? 'saltado' : 'pendiente';
          return (
            <li key={`${k}-${e.ejercicioId}`}>
              <button
                type="button"
                className="sesion__opcion"
                aria-current={k === actual ? 'step' : undefined}
                data-estado={estado}
                onClick={() => alElegir(k)}
              >
                <span className="sesion__opcion-numero" aria-hidden="true">
                  {hecho ? <CheckIcon className="icono icono--s" weight="bold" /> : k + 1}
                </span>
                <span className="sesion__opcion-textos">
                  <span>{e.nombre}</span>
                  <span className="sesion__opcion-apoyo">
                    {saltado ? TEXTOS.saltado : `${h?.series.length ?? 0} de ${e.series} · ${rango(e)}`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="sesion__abajo">
        <Boton variante="secundario" tamano="sesion" anchoCompleto onClick={alVolver}>
          {TEXTOS.seguir}
        </Boton>
        {pendientes > 0 && <p className="sesion__texto">{terminarAntes(pendientes)}</p>}
        <BotonMantener ayuda={TEXTOS.mantenPulsado} alCompletar={alTerminar}>
          {TEXTOS.terminarSesion}
        </BotonMantener>
      </div>
    </div>
  );
}
