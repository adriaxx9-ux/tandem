import { useMemo, useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import {
  ArrowsLeftRightIcon,
  BarbellIcon,
  CaretRightIcon,
  InfoIcon,
  PersonSimpleWalkIcon,
  PlayIcon,
  SwapIcon,
} from '@phosphor-icons/react';
import type { CatalogoDeEjercicios } from '../../datos/ejercicios/base';
import { ETIQUETA_MUSCULO } from '../../datos/ejercicios/tipos';
import { DIAS, type Dia, type EjercicioPlanificado, type ItemDeMovilidad, type SemanaDeEntreno, type SesionDeEntreno } from '../../motor/entreno';
import { SEMANAS_POR_BLOQUE } from '../../motor/entreno/prescripcion';
import { Aviso } from '../../ui/Aviso';
import { AvatarExperto } from '../../ui/AvatarExperto';
import { BarraMacro } from '../../ui/BarraMacro';
import { Boton } from '../../ui/Boton';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearCifra } from '../../ui/formato';
import { useMovimiento, usePulsacion } from '../../ui/movimiento';
import { AvisosDeEntreno } from './AvisosDeEntreno';
import {
  cambiarEnLaSemana,
  esDeFuerza,
  fechaDelDia,
  moverEnLaSemana,
  ordenarAvisos,
  proximaSesion,
  sesionDelDia,
  volumenConObjetivo,
  type EntrenoDePerfil,
} from './entrenoDePerfil';
import { conMayuscula, diaCorto, diaLargo, numeroDelDia } from './fechasDeEntreno';
import { HojaCambiarEjercicio } from './HojaCambiarEjercicio';
import { HojaFichaEjercicio } from './HojaFichaEjercicio';
import { HojaMoverDia } from './HojaMoverDia';
import { ModoSesion } from './ModoSesion';
import { seriesDeLaSesion } from './sesionEnCurso';
import {
  NOMBRE_DEL_GRUPO,
  TEXTOS,
  aproximacion,
  avisoMovida,
  descanso,
  explicacionDeCarga,
  lineaDeApoyo,
  margenDeEjercicio,
  nombreDeModalidad,
  nombreDeSesion,
  proximaSesionTexto,
  resumenDeSesion,
  seriesPorRango,
  textoDeCarga,
  textosDeAvisos,
} from './textosDeEntreno';

type EntrenoConPlan = Extract<EntrenoDePerfil, { ok: true }>;

interface AvisoAbierto {
  texto: string;
  variante: 'deshacer' | 'error';
  clave: number;
  antes?: { semana: SemanaDeEntreno; cambiados: ReadonlySet<string>; seleccion: Dia };
}

function claveDeCambio(dia: Dia, indice: number): string {
  return `${dia}|${indice}`;
}

interface PlanDeEntrenoProps {
  entreno: EntrenoConPlan;
  catalogo: CatalogoDeEjercicios;
}

/**
 * La semana de entrenamiento: tira de días, sesión del día con sus ejercicios, volumen por
 * grupo, cambios (en memoria) y entrada al modo sesión. Todas las cifras son del motor.
 */
export function PlanDeEntreno({ entreno, catalogo }: PlanDeEntrenoProps) {
  const { contexto, bloque } = entreno;
  const [semana, setSemana] = useState<SemanaDeEntreno>(entreno.semana);
  const [seleccion, setSeleccion] = useState<Dia>(bloque.diaDeHoy);
  const [cambiados, setCambiados] = useState<ReadonlySet<string>>(() => new Set());
  const [ficha, setFicha] = useState<{ id: string; indice?: number } | null>(null);
  const [fichaAbierta, setFichaAbierta] = useState(false);
  const [cambio, setCambio] = useState<number | null>(null);
  const [cambioAbierto, setCambioAbierto] = useState(false);
  const [moverAbierto, setMoverAbierto] = useState(false);
  const [enSesion, setEnSesion] = useState<SesionDeEntreno | null>(null);
  const [aviso, setAviso] = useState<AvisoAbierto | null>(null);
  const [contadorDeAvisos, setContadorDeAvisos] = useState(0);

  const quitados = useMemo(
    () => contexto.quitadosPorZona.map((q) => ({ zona: q.zona, nombres: q.ejercicios.map((e) => e.nombre) })),
    [contexto],
  );
  const avisos = useMemo(() => textosDeAvisos(ordenarAvisos(semana.avisos), true, quitados), [semana.avisos, quitados]);
  // TE3: con barra libre en press o sentadilla, topes de seguridad o ayudante (lo dice el modo sesión).
  const conBarraLibre = useMemo(() => {
    const ids = new Set<string>();
    for (const e of contexto.porId.values()) {
      if (e.material[0] === 'barra' && ['empuje-horizontal', 'empuje-vertical', 'dominante-rodilla'].includes(e.patron)) ids.add(e.id);
    }
    return ids;
  }, [contexto]);
  // Los de seguridad van arriba y se leen enteros (A10); los informativos, después de la sesión.
  const deSeguridad = avisos.filter((a) => a.seguridad);
  const informativos = avisos.filter((a) => !a.seguridad);
  const sesion = sesionDelDia(semana, seleccion);
  const fecha = fechaDelDia(bloque.fechaLunes, seleccion);
  const esHoy = seleccion === bloque.diaDeHoy;

  const abrirAviso = (nuevo: Omit<AvisoAbierto, 'clave'>): void => {
    setContadorDeAvisos((n) => n + 1);
    setAviso({ ...nuevo, clave: contadorDeAvisos + 1 });
  };

  const abrirFicha = (id: string, indice?: number): void => {
    setFicha(indice === undefined ? { id } : { id, indice });
    setFichaAbierta(true);
  };

  const abrirCambio = (indice: number): void => {
    setCambio(indice);
    setCambioAbierto(true);
  };

  const aplicarCambio = (indice: number, nuevoId: string): void => {
    setCambioAbierto(false);
    const r = cambiarEnLaSemana(contexto, semana, seleccion, indice, nuevoId);
    if (!r.ok) {
      abrirAviso({ texto: r.motivo === 'no-cabe' ? TEXTOS.avisoNoCabe : TEXTOS.avisoNoSePuede, variante: 'error' });
      return;
    }
    const antes = { semana, cambiados, seleccion };
    setSemana(r.semana);
    setCambiados(new Set([...cambiados, claveDeCambio(seleccion, indice)]));
    abrirAviso({ texto: TEXTOS.avisoEjercicio, variante: 'deshacer', antes });
  };

  const mover = (hasta: Dia): void => {
    setMoverAbierto(false);
    const r = moverEnLaSemana(semana, seleccion, hasta);
    if (!r.ok) {
      abrirAviso({ texto: TEXTOS.avisoNoSePuede, variante: 'error' });
      return;
    }
    const antes = { semana, cambiados, seleccion };
    // Las marcas de «cambiado» viajan con su sesión.
    const desde = seleccion;
    const movidos = [...cambiados].map((c) => {
      const [dia, indice] = c.split('|');
      if (dia === desde) return `${hasta}|${indice ?? ''}`;
      if (dia === hasta) return `${desde}|${indice ?? ''}`;
      return c;
    });
    setSemana(r.semana);
    setCambiados(new Set(movidos));
    setSeleccion(hasta);
    abrirAviso({ texto: avisoMovida(hasta), variante: 'deshacer', antes });
  };

  return (
    <>
      <p className="entreno__apoyo">{lineaDeApoyo(semana.semanaDelBloque, SEMANAS_POR_BLOQUE, semana.descarga)}</p>
      {semana.descarga && <p className="entreno__apoyo">{TEXTOS.notaDescarga}</p>}

      <AvisosDeEntreno avisos={deSeguridad} />

      <TiraDeLaSemana semana={semana} fechaLunes={bloque.fechaLunes} hoy={bloque.diaDeHoy} seleccion={seleccion} alElegir={setSeleccion} />

      <h2 className="entreno__dia">{esHoy ? `Hoy, ${diaLargo(fecha)}` : conMayuscula(diaLargo(fecha))}</h2>

      {sesion === undefined ? (
        <DiaDeDescanso semana={semana} dia={seleccion} />
      ) : sesion.tipo === 'cardio' ? (
        <TarjetaDeCardio sesion={sesion} catalogo={catalogo} alMover={() => setMoverAbierto(true)} />
      ) : (
        <>
          <TarjetaDeSesion sesion={sesion} catalogo={catalogo} alMover={() => setMoverAbierto(true)} />
          <ListaDeMovilidad titulo={TEXTOS.calentamiento} items={sesion.calentamiento} alAbrir={abrirFicha} />
          <section className="entreno-bloque" aria-labelledby="entreno-ejercicios">
            <h3 id="entreno-ejercicios" className="entreno-bloque__titulo">
              {TEXTOS.ejercicios}
            </h3>
            <ol className="entreno-ejercicios">
              {sesion.ejercicios.map((e, i) => (
                <li key={`${seleccion}-${i}-${e.ejercicioId}`}>
                  <FilaDeEjercicio
                    ejercicio={e}
                    cambiado={cambiados.has(claveDeCambio(seleccion, i))}
                    alAbrir={() => abrirFicha(e.ejercicioId, i)}
                    alCambiar={() => abrirCambio(i)}
                  />
                </li>
              ))}
            </ol>
            <p className="entreno__nota">
              <InfoIcon className="icono icono--xs" aria-hidden="true" />
              <span>{TEXTOS.queEsElMargen}</span>
            </p>
            <p className="entreno__nota">
              <InfoIcon className="icono icono--xs" aria-hidden="true" />
              <span>{TEXTOS.cuandoParar}</span>
            </p>
          </section>
          <ListaDeMovilidad titulo={TEXTOS.vueltaALaCalma} items={sesion.vueltaALaCalma} alAbrir={abrirFicha} />
        </>
      )}

      <p className="entreno__nota">
        <InfoIcon className="icono icono--xs" aria-hidden="true" />
        <span>{TEXTOS.notaEnMemoria}</span>
      </p>

      <AvisosDeEntreno avisos={informativos} />

      <VolumenDeLaSemana semana={semana} />

      {/* Mientras está el aviso con «Deshacer», que ocupa el mismo sitio, el botón se retira. */}
      {sesion !== undefined && esDeFuerza(sesion) && aviso === null && (
        <div className="entreno-empezar">
          <Boton
            dominio="entreno"
            anchoCompleto
            icono={<PlayIcon className="icono icono--s" weight="fill" aria-hidden="true" />}
            onClick={() => setEnSesion(sesion)}
          >
            {TEXTOS.empezarSesion}
          </Boton>
        </div>
      )}

      {ficha && (
        <HojaFichaEjercicio
          key={`${ficha.id}-${ficha.indice ?? 'm'}`}
          abierta={fichaAbierta}
          alCerrar={() => setFichaAbierta(false)}
          ejercicioId={ficha.id}
          catalogo={catalogo}
          contexto={contexto}
          {...(ficha.indice !== undefined && sesion !== undefined && esDeFuerza(sesion)
            ? {
                alCambiar: () => {
                  const indice = ficha.indice;
                  setFichaAbierta(false);
                  if (indice !== undefined) abrirCambio(indice);
                },
              }
            : {})}
        />
      )}

      {cambio !== null && sesion !== undefined && sesion.ejercicios[cambio] && (
        <HojaCambiarEjercicio
          key={`${seleccion}-${cambio}-${sesion.ejercicios[cambio]?.ejercicioId ?? ''}`}
          abierta={cambioAbierto}
          alCerrar={() => setCambioAbierto(false)}
          contexto={contexto}
          sesion={sesion}
          indice={cambio}
          alElegir={(id) => aplicarCambio(cambio, id)}
        />
      )}

      {sesion !== undefined && (
        <HojaMoverDia
          abierta={moverAbierto}
          alCerrar={() => setMoverAbierto(false)}
          semana={semana}
          desde={seleccion}
          fechaLunes={bloque.fechaLunes}
          alElegir={mover}
        />
      )}

      {enSesion && <ModoSesion sesion={enSesion} conBarraLibre={conBarraLibre} alSalir={() => setEnSesion(null)} />}

      <Aviso
        abierto={aviso !== null}
        variante={aviso?.variante ?? 'deshacer'}
        texto={aviso?.texto ?? ''}
        dominio="entreno"
        clave={aviso?.clave}
        alCerrar={() => setAviso(null)}
        alDeshacer={() => {
          if (!aviso?.antes) return;
          setSemana(aviso.antes.semana);
          setCambiados(aviso.antes.cambiados);
          setSeleccion(aviso.antes.seleccion);
        }}
      />
    </>
  );
}

/* --- Tira de la semana --- */

function TiraDeLaSemana({
  semana,
  fechaLunes,
  hoy,
  seleccion,
  alElegir,
}: {
  semana: SemanaDeEntreno;
  fechaLunes: string;
  hoy: Dia;
  seleccion: Dia;
  alElegir: (dia: Dia) => void;
}) {
  return (
    <div className="entreno-tira" role="group" aria-label={TEXTOS.diasDeLaSemana}>
      {DIAS.map((dia) => {
        const fecha = fechaDelDia(fechaLunes, dia);
        const sesion = sesionDelDia(semana, dia);
        const tipo = sesion === undefined ? 'descanso' : sesion.tipo === 'cardio' ? 'cardio' : 'fuerza';
        const esHoy = dia === hoy;
        const queHay = sesion === undefined ? 'descanso' : nombreDeSesion(sesion);
        return (
          <button
            key={dia}
            type="button"
            className="entreno-tira__dia"
            aria-pressed={dia === seleccion}
            aria-label={`${diaLargo(fecha)}, ${queHay}${esHoy ? ', hoy' : ''}`}
            data-hoy={esHoy || undefined}
            data-tipo={tipo}
            onClick={() => alElegir(dia)}
          >
            <span className="entreno-tira__semana" aria-hidden="true">
              {esHoy ? 'hoy' : diaCorto(fecha)}
            </span>
            <span className="entreno-tira__numero" aria-hidden="true">
              {numeroDelDia(fecha)}
            </span>
            <span className="entreno-tira__glifo" aria-hidden="true">
              {tipo === 'fuerza' ? (
                <BarbellIcon className="icono icono--xs" weight="bold" />
              ) : tipo === 'cardio' ? (
                <PersonSimpleWalkIcon className="icono icono--xs" weight="bold" />
              ) : (
                <span className="entreno-tira__punto" />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* --- Tarjetas del día --- */

function gruposDeLaSesion(sesion: SesionDeEntreno, catalogo: CatalogoDeEjercicios): string {
  const vistos: string[] = [];
  for (const e of sesion.ejercicios) {
    for (const musculo of catalogo.porId(e.ejercicioId)?.musculosPrincipales ?? []) {
      const nombre = ETIQUETA_MUSCULO[musculo];
      if (!vistos.includes(nombre)) vistos.push(nombre);
    }
  }
  return vistos.join(', ');
}

function TarjetaDeSesion({ sesion, catalogo, alMover }: { sesion: SesionDeEntreno; catalogo: CatalogoDeEjercicios; alMover: () => void }) {
  return (
    <Tarjeta className="entreno-sesion">
      <div className="entreno-sesion__etiquetas">
        <EtiquetaEstado variante="dominio" dominio="entreno" icono={<BarbellIcon className="icono icono--xs" weight="bold" aria-hidden="true" />}>
          {nombreDeSesion(sesion)}
        </EtiquetaEstado>
        {sesion.descarga && <EtiquetaEstado>{TEXTOS.descarga}</EtiquetaEstado>}
      </div>
      <Cifra valor={sesion.minutosEstimados} nivel="bloque" unidad="min" etiqueta={TEXTOS.duracion} />
      <span className="tarjeta__apoyo">{resumenDeSesion(sesion.ejercicios.length, seriesDeLaSesion(sesion))}</span>
      <span className="entreno-sesion__grupos">{gruposDeLaSesion(sesion, catalogo)}</span>
      <div className="entreno-sesion__acciones">
        <Boton
          variante="secundario"
          tamano="compacto"
          icono={<ArrowsLeftRightIcon className="icono icono--s" aria-hidden="true" />}
          onClick={alMover}
        >
          {TEXTOS.moverDeDia}
        </Boton>
      </div>
    </Tarjeta>
  );
}

function TarjetaDeCardio({ sesion, catalogo, alMover }: { sesion: SesionDeEntreno; catalogo: CatalogoDeEjercicios; alMover: () => void }) {
  const cardio = sesion.cardio;
  const nombre =
    cardio === undefined
      ? ''
      : cardio.ejercicioId !== undefined
        ? (catalogo.porId(cardio.ejercicioId)?.nombre ?? nombreDeModalidad(cardio.modalidad))
        : nombreDeModalidad(cardio.modalidad);
  return (
    <Tarjeta className="entreno-sesion">
      <div className="entreno-sesion__etiquetas">
        <EtiquetaEstado variante="dominio" dominio="entreno" icono={<PersonSimpleWalkIcon className="icono icono--xs" weight="bold" aria-hidden="true" />}>
          {nombreDeSesion(sesion)}
        </EtiquetaEstado>
        {sesion.descarga && <EtiquetaEstado>{TEXTOS.descarga}</EtiquetaEstado>}
      </div>
      {cardio && <Cifra valor={cardio.minutos} nivel="bloque" unidad="min" etiqueta={nombre} />}
      <span className="tarjeta__apoyo">{TEXTOS.cardioRitmo}</span>
      <div className="entreno-sesion__acciones">
        <Boton
          variante="secundario"
          tamano="compacto"
          icono={<ArrowsLeftRightIcon className="icono icono--s" aria-hidden="true" />}
          onClick={alMover}
        >
          {TEXTOS.moverDeDia}
        </Boton>
      </div>
    </Tarjeta>
  );
}

function DiaDeDescanso({ semana, dia }: { semana: SemanaDeEntreno; dia: Dia }) {
  const proxima = proximaSesion(semana, dia);
  return (
    <Tarjeta className="entreno-sesion">
      <div className="entreno-sesion__etiquetas">
        <EtiquetaEstado>{TEXTOS.descansoTitulo}</EtiquetaEstado>
      </div>
      <div className="entreno-nota-experto">
        <AvatarExperto experto="entrenador" tamano="s" decorativo />
        <p>
          <span className="solo-lector">Tomás: </span>
          {TEXTOS.descansoTomas}
          {proxima && ` ${proximaSesionTexto(proxima.dia, nombreDeSesion(proxima))}`}
        </p>
      </div>
    </Tarjeta>
  );
}

/* --- Listas --- */

function ListaDeMovilidad({ titulo, items, alAbrir }: { titulo: string; items: readonly ItemDeMovilidad[]; alAbrir: (id: string) => void }) {
  if (items.length === 0) return null;
  return (
    <section className="entreno-bloque" aria-label={titulo}>
      <h3 className="entreno-bloque__titulo">{titulo}</h3>
      <ul className="entreno-movilidad">
        {items.map((item) => (
          <li key={item.ejercicioId}>
            <FilaPulsable etiqueta={`${item.nombre}, ${item.segundos} segundos. ${TEXTOS.verTecnica}`} alPulsar={() => alAbrir(item.ejercicioId)}>
              <span className="entreno-fila__nombre">{item.nombre}</span>
              <span className="entreno-fila__cifra">{item.segundos}&nbsp;s</span>
              <CaretRightIcon className="icono icono--s entreno-fila__flecha" aria-hidden="true" />
            </FilaPulsable>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FilaPulsable({ etiqueta, alPulsar, children }: { etiqueta: string; alPulsar: () => void; children: ReactNode }) {
  const pulsacion = usePulsacion<HTMLButtonElement>('tarjeta');
  return (
    <m.button {...pulsacion} type="button" className="entreno-fila" onClick={alPulsar} aria-label={etiqueta}>
      {children}
    </m.button>
  );
}

function FilaDeEjercicio({
  ejercicio: e,
  cambiado,
  alAbrir,
  alCambiar,
}: {
  ejercicio: EjercicioPlanificado;
  cambiado: boolean;
  alAbrir: () => void;
  alCambiar: () => void;
}) {
  const provisional = e.carga.tipo === 'por-elegir';
  return (
    <div className="entreno-ejercicio">
      <FilaPulsable etiqueta={`${e.nombre}. ${seriesPorRango(e)}, ${margenDeEjercicio(e)}. ${textoDeCarga(e.carga)}. ${TEXTOS.verTecnica}`} alPulsar={alAbrir}>
        <span className="entreno-ejercicio__textos">
          <span className="entreno-ejercicio__nombre">{e.nombre}</span>
          <span className="entreno-ejercicio__prescripcion">
            <span className="entreno-ejercicio__series">{seriesPorRango(e)}</span>
            <span>{margenDeEjercicio(e)}</span>
            <span>{descanso(e.descansoS)}</span>
          </span>
          <span className="entreno-ejercicio__carga">
            <span>{textoDeCarga(e.carga)}</span>
            {provisional && <EtiquetaEstado>{TEXTOS.provisional}</EtiquetaEstado>}
            {cambiado && <EtiquetaEstado variante="dominio" dominio="entreno">{TEXTOS.cambiado}</EtiquetaEstado>}
          </span>
          <span className="entreno-ejercicio__apoyo">{explicacionDeCarga(e.carga)}</span>
          {e.seriesDeAproximacion > 0 && <span className="entreno-ejercicio__apoyo">{aproximacion(e.seriesDeAproximacion)}</span>}
        </span>
        <CaretRightIcon className="icono icono--s entreno-fila__flecha" aria-hidden="true" />
      </FilaPulsable>
      <Boton
        variante="texto"
        tamano="compacto"
        dominio="entreno"
        className="entreno-ejercicio__cambiar"
        icono={<SwapIcon className="icono icono--s" aria-hidden="true" />}
        onClick={alCambiar}
        aria-label={`${TEXTOS.cambiar} ${e.nombre}`}
      >
        {TEXTOS.cambiar}
      </Boton>
    </div>
  );
}

/* --- Volumen --- */

function VolumenDeLaSemana({ semana }: { semana: SemanaDeEntreno }) {
  const mov = useMovimiento();
  // Los grupos sin ningún ejercicio posible no tienen objetivo: ya los nombra su aviso.
  const filas = volumenConObjetivo(semana).filter((f) => f.objetivo > 0);
  if (filas.length === 0) return null;
  return (
    <Tarjeta className="entreno-volumen">
      <span className="tarjeta__titulo">{TEXTOS.volumenTitulo}</span>
      <span className="tarjeta__apoyo">{TEXTOS.volumenApoyo}</span>
      <div className="entreno-volumen__barras">
        {filas.map((f, i) => {
          const decimales = Number.isInteger(f.series) ? 0 : 1;
          const nombre = NOMBRE_DEL_GRUPO[f.grupo];
          return (
            <BarraMacro
              key={f.grupo}
              etiqueta={nombre}
              valor={f.series}
              objetivo={f.objetivo}
              unidad="series"
              dominio="entreno"
              decimales={decimales}
              retardo={Math.min(i, 6) * mov.t.dur.escalon}
              lectura={`${nombre}: ${formatearCifra(f.series, decimales)} series previstas, objetivo ${f.objetivo}, mínimo ${f.min}`}
            />
          );
        })}
      </div>
    </Tarjeta>
  );
}
