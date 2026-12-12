import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { m } from 'motion/react';
import { WarningIcon, XIcon } from '@phosphor-icons/react';
import {
  CUANDO_PARAR_EN_LA_PRUEBA,
  MOVILIDAD,
  protocoloDePrueba,
  valorarPrueba,
  type CatalogoDeEntreno,
  type ContextoDeEntreno,
  type IdDeMovilidad,
  type ProtocoloDePrueba,
  type PruebaDeFuerza,
  type ResultadoDeFuerza,
  type ResultadoDeMovilidad,
  type ResultadosDePrueba,
  type ValoracionDePrueba,
} from '../../motor/entreno';
import { esquemaResultadosDePrueba, type PruebaDeNivel as PruebaGuardable } from '../../datos/entreno/esquemas';
import { ETIQUETA_MATERIAL, ETIQUETA_NIVEL } from '../../datos/ejercicios/tipos';
import type { Perfil } from '../../datos/perfil';
import { AvatarExperto } from '../../ui/AvatarExperto';
import { Boton } from '../../ui/Boton';
import { Chip } from '../../ui/Chip';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { formatearTiempo } from '../../ui/formato';
import { useMovimiento } from '../../ui/movimiento';
import { Contador } from './Contador';
import { personaDe } from './entrenoDePerfil';
import { borrarBorradorDePrueba, guardarBorradorDePrueba, leerBorradorDePrueba } from './guardadoDeEntreno';
import { usePantallaEncendida } from './pantallaEncendida';
import { marcarSesionActiva } from './recargaEnSesion';
import { bajarCarga, cambiarCantidad, subirCarga } from './sesionEnCurso';
import {
  TEXTOS,
  kilos,
  maximoEstimado,
  minutosTexto,
  molestiaEnZonas,
  motivoDeNivel,
  movilidadTexto,
  nombreDeModalidad,
  pasoDeLaPrueba,
  resistenciaTexto,
  sinPruebaDe,
} from './textosDeEntreno';

/** Lo que se lleva hecho de la prueba. Se guarda tras cada respuesta: se puede hacer en dos días. */
interface Borrador {
  movilidad: { id: IdDeMovilidad; resultado: ResultadoDeMovilidad }[];
  fuerza: ResultadoDeFuerza[];
  resistencia?: { minutos: number; molestia?: boolean };
  resistenciaHecha: boolean;
}

const BORRADOR_VACIO: Borrador = { movilidad: [], fuerza: [], resistenciaHecha: false };

/** Lee el borrador guardado con el esquema de los datos; lo que no encaja con el protocolo de hoy se descarta. */
function borradorDe(datos: Record<string, unknown> | null, hoy: string, protocolo: ProtocoloDePrueba): Borrador | null {
  if (datos === null) return null;
  const leido = esquemaResultadosDePrueba.safeParse({
    fecha: hoy,
    fuerza: datos.fuerza ?? [],
    movilidad: datos.movilidad ?? [],
    ...(datos.resistencia !== undefined ? { resistencia: datos.resistencia } : {}),
  });
  if (!leido.success) return null;
  const ids = new Set(protocolo.fuerza.map((p) => p.ejercicioId));
  return {
    movilidad: leido.data.movilidad.filter((x) => protocolo.movilidad.includes(x.id)),
    fuerza: leido.data.fuerza.filter((x) => ids.has(x.ejercicioId)),
    ...(leido.data.resistencia !== undefined ? { resistencia: leido.data.resistencia } : {}),
    resistenciaHecha: datos.resistenciaHecha === true,
  };
}

type Paso = { tipo: 'movilidad'; id: IdDeMovilidad } | { tipo: 'fuerza'; prueba: PruebaDeFuerza } | { tipo: 'resistencia' };

function pasosDe(protocolo: ProtocoloDePrueba): Paso[] {
  return [
    ...protocolo.movilidad.map((id): Paso => ({ tipo: 'movilidad', id })),
    ...protocolo.fuerza.map((prueba): Paso => ({ tipo: 'fuerza', prueba })),
    { tipo: 'resistencia' },
  ];
}

function hecho(paso: Paso, b: Borrador): boolean {
  if (paso.tipo === 'movilidad') return b.movilidad.some((x) => x.id === paso.id);
  if (paso.tipo === 'fuerza') return b.fuerza.some((x) => x.ejercicioId === paso.prueba.ejercicioId);
  return b.resistenciaHecha;
}

/** Pasos del motor sin la frase de cuándo parar: ya está a la vista todo el rato, completa. */
function pasosSinRepetir(pasos: readonly string[]): string[] {
  return pasos.filter((p) => p !== CUANDO_PARAR_EN_LA_PRUEBA);
}

interface PruebaDeNivelProps {
  perfil: Perfil;
  hoy: string;
  catalogo: CatalogoDeEntreno;
  /** Guarda la prueba (y rehace el plan). Devuelve si se pudo guardar. */
  alTerminar: (prueba: PruebaGuardable) => Promise<boolean>;
  alSalir: () => void;
}

type Vista = { tipo: 'cargando' } | { tipo: 'presentacion'; conBorrador: boolean } | { tipo: 'paso' } | { tipo: 'resultado' } | { tipo: 'salir' };

/**
 * Prueba de nivel (01-identidad-y-flujos.md, 7.2) con el protocolo del motor: pantalla completa,
 * siempre en oscuro, con los controles del modo sesión. «Cuándo parar» está a la vista durante
 * toda la prueba (TE5 del revisor). Lo hecho se guarda tras cada respuesta. La valoración la hace
 * el motor (`valorarPrueba`); aquí no se calcula nada.
 */
export function PruebaDeNivel({ perfil, hoy, catalogo, alTerminar, alSalir }: PruebaDeNivelProps) {
  const mov = useMovimiento();
  const pantalla = usePantallaEncendida(true);
  const raiz = useRef<HTMLDivElement>(null);
  const preparado = useMemo(() => {
    const persona = personaDe(perfil, hoy);
    return persona === null ? null : protocoloDePrueba({ catalogo, preferencias: perfil.entreno, persona });
  }, [perfil, hoy, catalogo]);
  const protocolo = preparado?.ok === true ? preparado.protocolo : null;
  const contexto = preparado?.ok === true ? preparado.contexto : null;
  const pasos = useMemo(() => (protocolo === null ? [] : pasosDe(protocolo)), [protocolo]);
  const [borrador, setBorrador] = useState<Borrador>(BORRADOR_VACIO);
  const [vista, setVista] = useState<Vista>({ tipo: 'cargando' });
  const [anterior, setAnterior] = useState<Vista>({ tipo: 'cargando' });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => marcarSesionActiva(), []);
  useEffect(() => {
    raiz.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (protocolo === null) return;
    let vigente = true;
    void leerBorradorDePrueba().then((datos) => {
      if (!vigente) return;
      const leido = borradorDe(datos, hoy, protocolo);
      const conAlgo = leido !== null && (leido.movilidad.length > 0 || leido.fuerza.length > 0 || leido.resistenciaHecha);
      if (leido !== null) setBorrador(leido);
      setVista({ tipo: 'presentacion', conBorrador: conAlgo });
    });
    return () => {
      vigente = false;
    };
  }, [protocolo, hoy]);

  const actual = pasos.find((p) => !hecho(p, borrador));
  const indiceActual = actual === undefined ? pasos.length : pasos.indexOf(actual);

  const resultados: ResultadosDePrueba = useMemo(
    () => ({
      fecha: hoy,
      fuerza: borrador.fuerza,
      movilidad: borrador.movilidad,
      ...(borrador.resistencia !== undefined ? { resistencia: borrador.resistencia } : {}),
    }),
    [borrador, hoy],
  );
  const valorada = useMemo(
    () =>
      contexto === null
        ? null
        : valorarPrueba({ catalogo, resultados, nivelDeclarado: perfil.entreno.experiencia, pesoKg: perfil.pesoKg, prudente: contexto.prudente }),
    [contexto, catalogo, resultados, perfil],
  );

  const responder = (nuevo: Borrador): void => {
    setBorrador(nuevo);
    void guardarBorradorDePrueba({ ...nuevo }, new Date());
    const siguiente = pasos.find((p) => !hecho(p, nuevo));
    setVista(siguiente === undefined ? { tipo: 'resultado' } : { tipo: 'paso' });
  };

  const abrirSalir = (): void => {
    if (vista.tipo === 'salir') {
      setVista(anterior);
      return;
    }
    setAnterior(vista);
    setVista({ tipo: 'salir' });
  };

  const crearPlan = async (): Promise<void> => {
    if (valorada === null || !valorada.ok || contexto === null) return;
    setGuardando(true);
    setError(null);
    const ok = await alTerminar({
      fecha: hoy,
      nivelDeclarado: perfil.entreno.experiencia,
      pesoKg: perfil.pesoKg,
      prudente: contexto.prudente,
      resultados: { ...resultados, fuerza: [...resultados.fuerza], movilidad: [...resultados.movilidad] },
      valoracion: valorada.valoracion,
      creada: new Date().toISOString(),
    });
    setGuardando(false);
    if (!ok) setError(TEXTOS.pruebaSinGuardar);
  };

  if (protocolo === null || contexto === null) return null;

  return createPortal(
    <m.div
      ref={raiz}
      className="sesion"
      data-tema="oscuro"
      role="dialog"
      aria-modal="true"
      aria-label={TEXTOS.pruebaTitulo}
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: mov.t.dur.rapida, ease: 'linear' }}
      onKeyDown={(evento) => {
        if (evento.key === 'Escape' && vista.tipo !== 'salir') abrirSalir();
      }}
    >
      <div className="sesion__columna">
        <div className="sesion__barra">
          <Boton variante="icono" tamano="sesion" etiqueta={TEXTOS.sesionSalir} icono={<XIcon className="icono icono--l" aria-hidden="true" />} onClick={abrirSalir} />
          {vista.tipo === 'paso' && actual !== undefined && (
            <span className="sesion__posicion sesion__posicion--barra">{pasoDeLaPrueba(indiceActual + 1, pasos.length)}</span>
          )}
        </div>

        {/* TE5 del revisor: cuándo parar, a la vista durante toda la prueba. */}
        <p className="sesion__parar" role="note">
          <WarningIcon className="icono icono--s" aria-hidden="true" />
          <span>{TEXTOS.cuandoParar}</span>
        </p>

        {pantalla === 'no-disponible' && vista.tipo === 'presentacion' && (
          <div className="sesion__aviso" role="note">
            <strong>{TEXTOS.pantallaTitulo}</strong>
            <span>{TEXTOS.pantallaTexto}</span>
          </div>
        )}

        {vista.tipo === 'presentacion' && (
          <Presentacion
            protocolo={protocolo}
            contexto={contexto}
            conBorrador={vista.conBorrador}
            alEmpezar={() => setVista(actual === undefined ? { tipo: 'resultado' } : { tipo: 'paso' })}
            alEmpezarDeNuevo={() => {
              setBorrador(BORRADOR_VACIO);
              void borrarBorradorDePrueba();
              setVista({ tipo: 'paso' });
            }}
          />
        )}

        {vista.tipo === 'paso' && actual?.tipo === 'movilidad' && (
          <PasoDeMovilidad
            key={actual.id}
            id={actual.id}
            alResponder={(resultado) => responder({ ...borrador, movilidad: [...borrador.movilidad, { id: actual.id, resultado }] })}
          />
        )}

        {vista.tipo === 'paso' && actual?.tipo === 'fuerza' && (
          <PasoDeFuerza
            key={actual.prueba.ejercicioId}
            prueba={actual.prueba}
            contexto={contexto}
            alResponder={(r) => responder({ ...borrador, fuerza: [...borrador.fuerza, r] })}
          />
        )}

        {vista.tipo === 'paso' && actual?.tipo === 'resistencia' && (
          <PasoDeResistencia
            protocolo={protocolo}
            contexto={contexto}
            alResponder={(resistencia) =>
              responder({ ...borrador, resistenciaHecha: true, ...(resistencia !== undefined ? { resistencia } : {}) })
            }
          />
        )}

        {vista.tipo === 'resultado' && (
          <Resultado valorada={valorada} contexto={contexto} guardando={guardando} error={error} alCrearPlan={() => void crearPlan()} />
        )}

        {vista.tipo === 'salir' && (
          <div className="sesion__panel">
            <h2 className="sesion__titulo">{TEXTOS.pruebaSalirTitulo}</h2>
            <p className="sesion__texto">{TEXTOS.pruebaSalirTexto}</p>
            <div className="sesion__abajo">
              <Boton dominio="entreno" tamano="sesion" anchoCompleto onClick={() => setVista(anterior)}>
                {TEXTOS.seguir}
              </Boton>
              <Boton variante="secundario" tamano="sesion" anchoCompleto onClick={alSalir}>
                {TEXTOS.sesionSalir}
              </Boton>
            </div>
          </div>
        )}
      </div>
    </m.div>,
    document.body,
  );
}

function Presentacion({
  protocolo,
  contexto,
  conBorrador,
  alEmpezar,
  alEmpezarDeNuevo,
}: {
  protocolo: ProtocoloDePrueba;
  contexto: ContextoDeEntreno;
  conBorrador: boolean;
  alEmpezar: () => void;
  alEmpezarDeNuevo: () => void;
}) {
  const materiales = new Set<string>();
  for (const p of protocolo.fuerza) {
    const material = contexto.porId.get(p.ejercicioId)?.material[0];
    if (material !== undefined && material !== 'peso-corporal') materiales.add(ETIQUETA_MATERIAL[material]);
  }
  const cardio = protocolo.resistencia;
  const nombreCardio = cardio.ejercicioId === undefined ? undefined : contexto.porId.get(cardio.ejercicioId)?.nombre;
  return (
    <div className="sesion__panel">
      <h2 className="sesion__titulo">{TEXTOS.pruebaTitulo}</h2>
      <p className="sesion__texto">{TEXTOS.pruebaDuracion}</p>
      <h3 className="sesion__subtitulo">{TEXTOS.pruebaQueSeMide}</h3>
      <dl className="sesion__datos">
        <div>
          <dt>{TEXTOS.pruebaMovilidad}</dt>
          <dd>{movilidadTexto(protocolo.movilidad.length)}</dd>
        </div>
        <div>
          <dt>{TEXTOS.pruebaFuerza}</dt>
          <dd>{protocolo.fuerza.map((p) => p.nombre).join(', ')}</dd>
        </div>
        <div>
          <dt>{TEXTOS.pruebaResistencia}</dt>
          <dd>{resistenciaTexto(cardio.modalidad, nombreCardio, cardio.minutosMaximos)}</dd>
        </div>
        {materiales.size > 0 && (
          <div>
            <dt>{TEXTOS.pruebaMaterial}</dt>
            <dd>{[...materiales].join(', ')}</dd>
          </div>
        )}
      </dl>
      {protocolo.sinPrueba.length > 0 && <p className="sesion__texto">{sinPruebaDe(protocolo.sinPrueba)}</p>}
      <p className="sesion__texto">{TEXTOS.pruebaNuncaAlFallo}</p>
      <div className="sesion__abajo">
        <Boton dominio="entreno" tamano="sesion" anchoCompleto onClick={alEmpezar}>
          {conBorrador ? TEXTOS.seguirDondeLoDeje : TEXTOS.empezar}
        </Boton>
        {conBorrador && (
          <Boton variante="secundario" tamano="sesion" anchoCompleto onClick={alEmpezarDeNuevo}>
            {TEXTOS.empezarDeNuevo}
          </Boton>
        )}
      </div>
    </div>
  );
}

function ListaDePasos({ pasos }: { pasos: readonly string[] }) {
  return (
    <ol className="sesion__pasos">
      {pasos.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ol>
  );
}

function PasoDeMovilidad({ id, alResponder }: { id: IdDeMovilidad; alResponder: (r: ResultadoDeMovilidad) => void }) {
  const opciones: readonly { valor: ResultadoDeMovilidad; texto: string }[] = [
    { valor: 'bien', texto: TEXTOS.pruebaMovilidadBien },
    { valor: 'limitada', texto: TEXTOS.pruebaMovilidadLimitada },
    { valor: 'molestia', texto: TEXTOS.pruebaMovilidadMolestia },
  ];
  return (
    <div className="sesion__panel">
      <span className="sesion__posicion">{TEXTOS.pruebaMovilidad}</span>
      <ListaDePasos pasos={MOVILIDAD[id].pasos} />
      <div className="sesion__abajo">
        {opciones.map((o) => (
          <Boton key={o.valor} variante="secundario" tamano="sesion" anchoCompleto onClick={() => alResponder(o.valor)}>
            {o.texto}
          </Boton>
        ))}
      </div>
    </div>
  );
}

/** Margen tras la serie de prueba: se apunta el menor de cada opción (estimación prudente). */
const MARGENES: readonly { rir: number; texto: string }[] = [
  { rir: 0, texto: TEXTOS.margenNinguna },
  { rir: 1, texto: TEXTOS.margenUnaODos },
  { rir: 3, texto: TEXTOS.margenTresOMas },
];

function PasoDeFuerza({ prueba, contexto, alResponder }: { prueba: PruebaDeFuerza; contexto: ContextoDeEntreno; alResponder: (r: ResultadoDeFuerza) => void }) {
  const material = contexto.porId.get(prueba.ejercicioId)?.material[0];
  const [kg, setKg] = useState<number | null>(null);
  const [repeticiones, setRepeticiones] = useState(prueba.medida === 'carga' ? (prueba.repeticionesMin ?? 0) : 0);
  const [rir, setRir] = useState<number | undefined>(undefined);
  const [segundos, setSegundos] = useState(0);
  const tope = prueba.tope;
  const base = { ejercicioId: prueba.ejercicioId };

  const apuntar = (): void => {
    if (prueba.medida === 'carga') {
      if (kg === null) return;
      alResponder({ ...base, kg, repeticiones, ...(rir !== undefined ? { rir } : {}) });
    } else if (prueba.medida === 'repeticiones') {
      alResponder({ ...base, repeticiones });
    } else {
      alResponder({ ...base, segundos });
    }
  };
  const sinDato = prueba.medida === 'carga' ? kg === null || repeticiones === 0 : prueba.medida === 'repeticiones' ? repeticiones === 0 : segundos === 0;

  return (
    <div className="sesion__panel">
      <span className="sesion__posicion">{TEXTOS.pruebaFuerza}</span>
      <h2 className="sesion__nombre">{prueba.nombre}</h2>
      <ListaDePasos pasos={pasosSinRepetir(prueba.pasos)} />

      {prueba.medida === 'carga' && material !== undefined && (
        <Contador
          etiqueta={TEXTOS.carga}
          valor={kg === null ? TEXTOS.cargaPorElegir : kilos(kg)}
            vacio={kg === null}
          orden={kg ?? 0}
          etiquetaBajar={TEXTOS.bajarCarga}
          etiquetaSubir={TEXTOS.subirCarga}
          bajarDesactivado={kg === null}
          alBajar={() => setKg(bajarCarga(material, kg))}
          alSubir={() => setKg(subirCarga(material, kg))}
        />
      )}
      {prueba.medida !== 'segundos' && (
        <Contador
          etiqueta={TEXTOS.repeticiones}
          valor={String(repeticiones)}
          orden={repeticiones}
          etiquetaBajar={TEXTOS.menosRepeticiones}
          etiquetaSubir={TEXTOS.masRepeticiones}
          bajarDesactivado={repeticiones === 0}
          subirDesactivado={tope !== undefined && repeticiones >= tope}
          alBajar={() => setRepeticiones((n) => cambiarCantidad('repeticiones', n, -1))}
          alSubir={() => setRepeticiones((n) => Math.min(tope ?? Number.POSITIVE_INFINITY, cambiarCantidad('repeticiones', n, 1)))}
        />
      )}
      {prueba.medida === 'segundos' && (
        <>
          <Cronometro tope={tope ?? 0} unidad="segundos" alParar={(s) => setSegundos(Math.min(tope ?? s, s))} />
          <Contador
            etiqueta={TEXTOS.segundos}
            valor={`${segundos} s`}
            orden={segundos}
            etiquetaBajar={TEXTOS.menosSegundos}
            etiquetaSubir={TEXTOS.masSegundos}
            bajarDesactivado={segundos === 0}
            subirDesactivado={tope !== undefined && segundos >= tope}
            alBajar={() => setSegundos((n) => cambiarCantidad('segundos', n, -1))}
            alSubir={() => setSegundos((n) => Math.min(tope ?? Number.POSITIVE_INFINITY, cambiarCantidad('segundos', n, 1)))}
          />
        </>
      )}
      {prueba.medida === 'carga' && (
        <fieldset className="sesion__margen">
          <legend className="sesion__texto">{TEXTOS.margenPregunta}</legend>
          <div className="sesion__opciones-fila">
            {MARGENES.map((x) => (
              <Chip key={x.rir} variante="seleccion" dominio="entreno" className="molestia__chip molestia__chip--sesion" seleccionado={rir === x.rir} onClick={() => setRir(x.rir)}>
                {x.texto}
              </Chip>
            ))}
          </div>
        </fieldset>
      )}

      <div className="sesion__abajo">
        <Boton dominio="entreno" tamano="sesion" anchoCompleto disabled={sinDato} onClick={apuntar}>
          {TEXTOS.apuntar}
        </Boton>
        <div className="sesion__dos">
          <Boton variante="texto" tamano="sesion" onClick={() => alResponder({ ...base, noPudo: true })}>
            {TEXTOS.noPuedoHacerEste}
          </Boton>
          <Boton variante="texto" tamano="sesion" onClick={() => alResponder({ ...base, molestia: true })}>
            {TEXTOS.meHaMolestado}
          </Boton>
        </div>
      </div>
    </div>
  );
}

/** Cronómetro que cuenta contra la hora real: sigue bien aunque la app pase a segundo plano. */
function Cronometro({ tope, unidad, alParar }: { tope: number; unidad: 'segundos' | 'minutos'; alParar: (valor: number) => void }) {
  const [inicio, setInicio] = useState<number | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    if (inicio === null) return;
    const tic = window.setInterval(() => setAhora(Date.now()), 250);
    return () => window.clearInterval(tic);
  }, [inicio]);
  const transcurrido = inicio === null ? 0 : Math.max(0, (ahora - inicio) / 1000);
  const topeS = unidad === 'minutos' ? tope * 60 : tope;
  const alTope = inicio !== null && topeS > 0 && transcurrido >= topeS;
  const valor = (s: number): number => (unidad === 'minutos' ? Math.floor(s / 60) : Math.floor(s));

  // Al llegar al tope se para solo y apunta el tope.
  const alPararRef = useRef(alParar);
  useEffect(() => {
    alPararRef.current = alParar;
  });
  useEffect(() => {
    if (!alTope) return;
    setInicio(null);
    alPararRef.current(unidad === 'minutos' ? tope : Math.floor(topeS));
  }, [alTope, unidad, tope, topeS]);

  return (
    <div className="cronometro">
      <span className="cronometro__cifra" role="timer" aria-live="off">
        {formatearTiempo(Math.min(transcurrido, topeS > 0 ? topeS : transcurrido))}
      </span>
      {inicio === null ? (
        <Boton
          variante="secundario"
          tamano="sesion"
          anchoCompleto
          onClick={() => {
            const ya = Date.now();
            setAhora(ya);
            setInicio(ya);
          }}
        >
          {TEXTOS.cronometroEmpezar}
        </Boton>
      ) : (
        <Boton
          variante="secundario"
          tamano="sesion"
          anchoCompleto
          onClick={() => {
            alParar(valor(transcurrido));
            setInicio(null);
          }}
        >
          {TEXTOS.cronometroParar}
        </Boton>
      )}
    </div>
  );
}

function PasoDeResistencia({
  protocolo,
  contexto,
  alResponder,
}: {
  protocolo: ProtocoloDePrueba;
  contexto: ContextoDeEntreno;
  alResponder: (r: { minutos: number; molestia?: boolean } | undefined) => void;
}) {
  const r = protocolo.resistencia;
  const [minutos, setMinutos] = useState(0);
  const nombre = (r.ejercicioId === undefined ? undefined : contexto.porId.get(r.ejercicioId)?.nombre) ?? nombreDeModalidad(r.modalidad);
  return (
    <div className="sesion__panel">
      <span className="sesion__posicion">{TEXTOS.pruebaResistencia}</span>
      <h2 className="sesion__nombre">{nombre}</h2>
      <ListaDePasos pasos={r.pasos} />
      <Cronometro tope={r.minutosMaximos} unidad="minutos" alParar={(n) => setMinutos(Math.min(r.minutosMaximos, n))} />
      <Contador
        etiqueta={TEXTOS.minutos}
        valor={minutosTexto(minutos)}
        orden={minutos}
        etiquetaBajar={TEXTOS.menosMinutos}
        etiquetaSubir={TEXTOS.masMinutos}
        bajarDesactivado={minutos === 0}
        subirDesactivado={minutos >= r.minutosMaximos}
        alBajar={() => setMinutos((n) => Math.max(0, n - 1))}
        alSubir={() => setMinutos((n) => Math.min(r.minutosMaximos, n + 1))}
      />
      <div className="sesion__abajo">
        <Boton dominio="entreno" tamano="sesion" anchoCompleto disabled={minutos === 0} onClick={() => alResponder({ minutos })}>
          {TEXTOS.apuntar}
        </Boton>
        <div className="sesion__dos">
          <Boton variante="texto" tamano="sesion" onClick={() => alResponder(undefined)}>
            {TEXTOS.noPuedoHacerla}
          </Boton>
          <Boton variante="texto" tamano="sesion" onClick={() => alResponder({ minutos, molestia: true })}>
            {TEXTOS.meHaMolestado}
          </Boton>
        </div>
      </div>
    </div>
  );
}

function Resultado({
  valorada,
  contexto,
  guardando,
  error,
  alCrearPlan,
}: {
  valorada: ReturnType<typeof valorarPrueba> | null;
  contexto: ContextoDeEntreno;
  guardando: boolean;
  error: string | null;
  alCrearPlan: () => void;
}) {
  if (valorada === null || !valorada.ok) {
    return (
      <div className="sesion__panel">
        <h2 className="sesion__titulo">{TEXTOS.pruebaResultadoTitulo}</h2>
        <p className="sesion__texto">{TEXTOS.pruebaNoValida}</p>
      </div>
    );
  }
  const v: ValoracionDePrueba = valorada.valoracion;
  const conKilos = v.referencias.filter((r) => r.e1rmKg !== undefined);
  return (
    <div className="sesion__panel">
      <h2 className="sesion__titulo">{TEXTOS.pruebaResultadoTitulo}</h2>
      <div className="sesion__experto">
        <AvatarExperto experto="entrenador" tamano="s" decorativo />
        <p>
          <span className="solo-lector">Tomás: </span>
          {TEXTOS.pruebaResultadoTomas}
        </p>
      </div>
      <dl className="sesion__datos">
        <div>
          <dt>{TEXTOS.pruebaNivel}</dt>
          <dd>{ETIQUETA_NIVEL[v.nivel]}</dd>
        </div>
        <div>
          <dt>{TEXTOS.pruebaCardio}</dt>
          <dd>{minutosTexto(v.minutosDeCardio)}</dd>
        </div>
      </dl>
      {v.motivosDeNivel.map((motivo) => (
        <p key={motivo} className="sesion__texto">
          {motivoDeNivel(motivo)}
        </p>
      ))}
      {v.zonasConMolestia.length > 0 && <p className="sesion__texto">{molestiaEnZonas(v.zonasConMolestia)}</p>}
      {conKilos.length > 0 && (
        <>
          <h3 className="sesion__subtitulo">
            {TEXTOS.pruebaMaximoEstimado} <EtiquetaEstado>{TEXTOS.aproximado}</EtiquetaEstado>
          </h3>
          <ul className="sesion__lista">
            {conKilos.map((r) => (
              <li key={r.ejercicioId} className="sesion__item">
                <span>{contexto.porId.get(r.ejercicioId)?.nombre ?? r.ejercicioId}</span>
                <span className="sesion__item-cifra">{r.e1rmKg !== undefined ? maximoEstimado(r.e1rmKg) : ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {error !== null && (
        <p className="sesion__texto" role="alert">
          {error}
        </p>
      )}
      <div className="sesion__abajo">
        <Boton dominio="entreno" tamano="sesion" anchoCompleto cargando={guardando} onClick={alCrearPlan}>
          {TEXTOS.crearMiPlan}
        </Boton>
      </div>
    </div>
  );
}

