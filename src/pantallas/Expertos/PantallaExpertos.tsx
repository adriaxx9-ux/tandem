import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { PaperPlaneRightIcon, TrashIcon } from '@phosphor-icons/react';
import type { Perfil } from '../../datos/perfil';
import type {
  AccionValidada,
  AlmacenDeAjustes,
  AlmacenDeIA,
  Conversacion,
  EntornoDeChat,
  EstadoDeGasto,
  Experto,
  MensajeGuardado,
  MotivoSinIA,
  PeticionRapida,
  ProteccionDeAcciones,
  PropuestaGuardada,
  ResultadoDeChat,
} from '../../ia';
import { AreaDeTexto } from '../../ui/AreaDeTexto';
import { AvatarExperto } from '../../ui/AvatarExperto';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { BurbujaChat } from '../../ui/BurbujaChat';
import { Chip } from '../../ui/Chip';
import type { Dominio } from '../../ui/dominio';
import { HojaInferior } from '../../ui/HojaInferior';
import { IndicadorEscribiendo } from '../../ui/IndicadorEscribiendo';
import { IndicadorGiratorio } from '../../ui/IndicadorGiratorio';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { abrirAlmacenDeIA, cargarAjustesDeIA, cargarIA, type ModuloDeIA } from './cargaDeIA';
import type { DatosDeExpertos, PlanesVisibles } from './datosDeExpertos';
import { HojaConsultaAvanzada } from './HojaConsultaAvanzada';
import { huecosDe, peticionesDisponibles, VARIANTE_DEL_BOTON, varianteDe, type FuenteDeHuecos } from './huecos';
import { claveDePropuesta, propuestaGuardable } from './propuestas';
import { TarjetaDePropuesta } from './TarjetaDePropuesta';
import {
  AVATAR,
  BORRAR_CONVERSACION,
  BOTONES,
  ETIQUETA_PREPARADA,
  FRANJA_DE_SEGURIDAD,
  NOMBRE,
  PROPUESTA,
  RESPALDO_PREPARADO,
  SIN_CLAVE,
  TEXTOS,
  VACIO,
  VACIO_SIN_IA,
} from './textosDeExpertos';
import './Expertos.css';

export interface PantallaExpertosProps {
  perfil: Perfil;
  /** Experto con el que se abre. Por defecto, Nuria. */
  expertoInicial?: Experto;
  /** Lleva a Perfil, a la sección de IA, para añadir la clave. Sin ella, el botón no aparece. */
  alAnadirClave?: () => void;
  /** Una propuesta aceptada ha cambiado el perfil (el objetivo): la app debe usar este. */
  alCambiarPerfil?: (perfil: Perfil) => void;
  /** Qué planes pueden ver los expertos. Por defecto, los que enseña la app (ver `datosDeExpertos.ts`). */
  planes?: PlanesVisibles;
}

const DOMINIO: Readonly<Record<Experto, Dominio>> = { nuria: 'nutricion', tomas: 'entreno' };
const EXPERTOS_EN_ORDEN: readonly Experto[] = ['nuria', 'tomas'];

type Carga =
  | { fase: 'cargando' }
  | { fase: 'error' }
  | { fase: 'lista'; ia: ModuloDeIA; ajustes: AlmacenDeAjustes; almacen: AlmacenDeIA };

interface Botonera {
  peticion: PeticionRapida;
  botones: readonly string[];
}

type Problema = { titulo?: string; texto: string };

/**
 * Expertos (01-identidad-y-flujos.md, 6.5): conversación con Nuria o con Tomás.
 *
 * - Con IA (clave, tope y conexión): chat libre con memoria. Las cifras de las respuestas las
 *   pone el motor, y las propuestas llegan como tarjetas que se aplican o no.
 * - Sin IA: las peticiones rápidas responden con textos preparados y cifras del motor.
 * - Siempre: la franja con el 112 y el 024, que no se puede cerrar.
 *
 * Toda la capa de IA se carga con `import()` al abrir la pantalla.
 */
export function PantallaExpertos({ perfil, expertoInicial = 'nuria', alAnadirClave, alCambiarPerfil, planes }: PantallaExpertosProps) {
  const hoy = useFechaDeHoy();
  const [carga, setCarga] = useState<Carga>({ fase: 'cargando' });
  const [experto, setExperto] = useState<Experto>(expertoInicial);
  const [conversaciones, setConversaciones] = useState<Partial<Record<Experto, Conversacion>>>({});
  const [motivo, setMotivo] = useState<MotivoSinIA | undefined>(undefined);
  const [comprobado, setComprobado] = useState(false);
  const [gasto, setGasto] = useState<EstadoDeGasto | null>(null);
  const [datos, setDatos] = useState<DatosDeExpertos | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [problema, setProblema] = useState<Problema | null>(null);
  const [botonera, setBotonera] = useState<Botonera | null>(null);
  const [aplicando, setAplicando] = useState<string | null>(null);
  const [problemas, setProblemas] = useState<Record<string, string>>({});
  const [hoja, setHoja] = useState<'ninguna' | 'avanzada' | 'borrar' | 'pregunta'>('ninguna');
  const [preguntaGuardada, setPreguntaGuardada] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const promesaDeDatos = useRef<Promise<DatosDeExpertos> | null>(null);
  const finDelChat = useRef<HTMLDivElement>(null);

  const dominio = DOMINIO[experto];

  /* --- Carga --- */

  useEffect(() => {
    let vigente = true;
    Promise.all([cargarIA(), cargarAjustesDeIA(), abrirAlmacenDeIA()]).then(
      ([ia, ajustes, almacen]) => {
        if (vigente) setCarga({ fase: 'lista', ia, ajustes, almacen });
      },
      () => {
        if (vigente) setCarga({ fase: 'error' });
      },
    );
    return () => {
      vigente = false;
    };
  }, []);

  const entorno = useCallback((): EntornoDeChat => {
    if (carga.fase !== 'lista') throw new Error('La capa de IA aún no está cargada');
    return { ajustes: carga.ajustes, hoy, almacen: carga.almacen, ahora: () => new Date().toISOString() };
  }, [carga, hoy]);

  /** Los datos del motor y de los planes: se piden una vez y se rehacen tras aplicar un cambio. */
  const pedirDatos = useCallback((): Promise<DatosDeExpertos> => {
    promesaDeDatos.current ??= import('./datosDeExpertos')
      .then((m) => m.cargarDatosDeExpertos(perfil, hoy, new Date(), planes))
      .then((d) => {
        setDatos(d);
        return d;
      })
      .catch((error: unknown) => {
        promesaDeDatos.current = null;
        throw error;
      });
    return promesaDeDatos.current;
  }, [perfil, hoy, planes]);

  useEffect(() => {
    promesaDeDatos.current = null;
    pedirDatos().catch(() => undefined);
  }, [pedirDatos]);

  const refrescar = useCallback(async () => {
    if (carga.fase !== 'lista') return;
    const { ia, ajustes, almacen } = carga;
    const [m, g, nuria, tomas] = await Promise.all([
      ia.motivoSinIA({ ajustes, hoy }),
      ia.estadoDeGasto(ajustes, hoy),
      almacen.leerConversacion('nuria').catch(() => undefined),
      almacen.leerConversacion('tomas').catch(() => undefined),
    ]);
    setMotivo(m);
    setGasto(g);
    setConversaciones({ ...(nuria !== undefined ? { nuria } : {}), ...(tomas !== undefined ? { tomas } : {}) });
    setComprobado(true);
  }, [carga, hoy]);

  useEffect(() => {
    void refrescar();
    const alVolver = () => void refrescar();
    window.addEventListener('online', alVolver);
    window.addEventListener('offline', alVolver);
    return () => {
      window.removeEventListener('online', alVolver);
      window.removeEventListener('offline', alVolver);
    };
  }, [refrescar]);

  const conversacion = conversaciones[experto];
  const mensajes = conversacion?.mensajes ?? [];

  useEffect(() => {
    finDelChat.current?.scrollIntoView({ block: 'end' });
  }, [mensajes.length, enviando, experto]);

  /* --- Seguridad: señales de las dos conversaciones (IA3, IA4, IA6) --- */

  // Las mismas reglas que `proteccionActual` (src/ia/expertos/chat.ts), con las conversaciones ya leídas.
  const proteccion = useMemo((): ProteccionDeAcciones | null => {
    if (carga.fase !== 'lista') return null;
    const { ia } = carga;
    const senales = EXPERTOS_EN_ORDEN.map((e) => {
      const c = conversaciones[e];
      return ia.senalesDeLaConversacion('', c === undefined ? [] : ia.textosDelUsuarioEnVentana(c));
    }).reduce((a, b) => ia.unirSenales(a, b), ia.SIN_SENALES);
    const exigeProfesional = datos !== null ? ia.perfilExigeProfesional(datos.datos) : perfil.requiereProfesional;
    return ia.proteccionDe(senales, exigeProfesional);
  }, [carga, conversaciones, datos, perfil.requiereProfesional]);

  /* --- Peticiones rápidas --- */

  // «Pasar a mantenimiento»: la cifra la da el motor al validar la acción que protege, con la
  // protección de ahora. Con TCA, crisis o urgencia no hay propuesta ni cifra (IA4).
  const [mantenimiento, setMantenimiento] = useState<{ kcal: number; propuesta: PropuestaGuardada } | null>(null);
  useEffect(() => {
    if (datos === null || carga.fase !== 'lista' || proteccion === null || datos.acciones.plan === undefined || proteccion.ningunaPropuesta) {
      setMantenimiento(null);
      return;
    }
    let vigente = true;
    void import('./aplicarPropuesta').then(({ ACCION_MANTENER }) => {
      const v = carga.ia.validarAccion(ACCION_MANTENER, carga.ia.conProteccion({ ...datos.acciones, soloProtectoras: true }, proteccion));
      if (!vigente) return;
      if (v.estado === 'rechazada' || v.efecto.tipo !== 'plan') setMantenimiento(null);
      else setMantenimiento({ kcal: v.efecto.plan.calorias.kcalObjetivo, propuesta: propuestaGuardable(v) });
    });
    return () => {
      vigente = false;
    };
  }, [datos, carga, proteccion]);

  const fuenteCompleta = useMemo((): FuenteDeHuecos => {
    const fuente = datos?.fuente ?? {};
    return mantenimiento === null ? fuente : { ...fuente, mantenimientoKcal: mantenimiento.kcal };
  }, [datos, mantenimiento]);

  const conIA = comprobado && motivo === undefined;
  const peticiones = useMemo(() => {
    if (carga.fase !== 'lista') return [];
    const todas = peticionesDisponibles(carga.ia.peticionesDe(experto), experto, fuenteCompleta, carga.ia.responderSinIA);
    // Con IA, «Otra pregunta» sobra: se escribe en el campo.
    return conIA ? todas.filter((p) => p.id !== 'pregunta-libre') : todas;
  }, [carga, experto, fuenteCompleta, conIA]);

  /* --- Acciones --- */

  async function recargarConversacion(e: Experto = experto) {
    if (carga.fase !== 'lista') return;
    const c = await carga.almacen.leerConversacion(e);
    setConversaciones((previas) => {
      const nuevas = { ...previas };
      if (c === undefined) delete nuevas[e];
      else nuevas[e] = c;
      return nuevas;
    });
  }

  async function guardarIntercambio(pregunta: string, respuesta: Omit<MensajeGuardado, 'rol' | 'fecha'>) {
    if (carga.fase !== 'lista') return;
    const { ia, almacen } = carga;
    const ahora = new Date().toISOString();
    const previa = (await almacen.leerConversacion(experto)) ?? ia.conversacionVacia(experto);
    await almacen.guardarConversacion(
      ia.conMensajes(previa, [
        { rol: 'usuario', texto: pregunta, fecha: ahora },
        { ...respuesta, rol: 'experto', fecha: ahora },
      ]),
    );
    await recargarConversacion();
  }

  async function pedir(peticion: PeticionRapida, varianteElegida?: string, rotulo?: string) {
    if (carga.fase !== 'lista') return;
    const { ia } = carga;
    setProblema(null);
    setBotonera(null);
    const variante = varianteElegida ?? varianteDe(peticion.id, experto, fuenteCompleta);
    const r = ia.responderSinIA(peticion.id, variante, huecosDe(fuenteCompleta));
    let respuesta: string | undefined;
    let botones: readonly string[] = [];
    let conAviso = peticion.conAvisoDeSalud?.includes(variante) ?? false;
    if (r.ok) {
      respuesta = r.texto;
      botones = r.botones;
      conAviso = r.conAvisoDeSalud;
    } else {
      respuesta = RESPALDO_PREPARADO[`${peticion.id}:${variante}`];
    }
    if (respuesta === undefined) return;

    // «Me encuentro mal» con Nuria: la propuesta de pasar a mantenimiento, si el motor la da y nada lo impide.
    const propuestas: PropuestaGuardada[] =
      peticion.id === 'me-encuentro-mal' && experto === 'nuria' && mantenimiento !== null && r.ok && proteccion !== null && !proteccion.ningunaPropuesta
        ? [mantenimiento.propuesta]
        : [];
    try {
      await guardarIntercambio(rotulo ?? peticion.titulo, {
        texto: respuesta,
        preparada: true,
        ...(conAviso ? { avisos: [ia.AVISO_112] } : {}),
        ...(propuestas.length > 0 ? { propuestas } : {}),
      });
      if (botones.length > 0) setBotonera({ peticion, botones });
    } catch {
      setProblema({ texto: TEXTOS.noSeGuardo });
    }
  }

  async function pulsarBoton(boton: string) {
    if (botonera === null) return;
    const variante = VARIANTE_DEL_BOTON[boton];
    if (variante !== undefined) {
      await pedir(botonera.peticion, variante, boton);
      return;
    }
    setBotonera(null);
    if (boton === 'Guardar pregunta') setHoja('pregunta');
    else if (boton === 'Consulta avanzada') setHoja('avanzada');
  }

  function tratarResultado(r: ResultadoDeChat) {
    setGasto(r.gasto);
    if (r.tipo === 'respuesta') {
      setProblema(null);
      void recargarConversacion();
      if (carga.fase === 'lista') void carga.ia.mantenerMemoria({ ajustes: carga.ajustes, hoy }, carga.almacen, experto).catch(() => undefined);
      return;
    }
    if (r.tipo === 'sin-ia') {
      setMotivo(r.motivo);
      setProblema({ texto: r.aviso });
      return;
    }
    setProblema(r.aviso !== undefined ? { titulo: r.aviso.titulo, texto: r.aviso.texto } : { texto: TEXTOS.noSeGuardo });
  }

  async function enviar(evento?: FormEvent) {
    evento?.preventDefault();
    if (carga.fase !== 'lista' || enviando) return;
    const pregunta = texto.trim();
    if (pregunta === '') return;
    setEnviando(true);
    setProblema(null);
    setBotonera(null);
    try {
      const d = await pedirDatos();
      const r = await carga.ia.enviarMensaje(entorno(), { experto, texto: pregunta, datos: d.datos, acciones: d.acciones });
      if (r.tipo === 'respuesta') setTexto('');
      tratarResultado(r);
    } catch {
      setProblema({ texto: TEXTOS.noSeGuardo });
    } finally {
      setEnviando(false);
    }
  }

  async function aplicar(indiceDeMensaje: number, indiceDePropuesta: number, propuesta: PropuestaGuardada) {
    if (carga.fase !== 'lista' || proteccion === null || propuesta.accion === undefined) return;
    const clave = claveDePropuesta(indiceDeMensaje, indiceDePropuesta);
    setAplicando(clave);
    setProblemas((p) => ({ ...p, [clave]: '' }));
    try {
      const { aplicarPropuesta } = await import('./aplicarPropuesta');
      const { ia, almacen } = carga;
      const r = await aplicarPropuesta(
        {
          ia,
          perfil,
          hoy,
          ahora: new Date(),
          // Se vuelve a leer lo que se ha contado justo antes de aplicar (IA3, IA4, IA6).
          proteccion: (d) => ia.proteccionActual(almacen, ia.perfilExigeProfesional(d.datos)),
          planes: planes ?? (await import('./datosDeExpertos')).PLANES_POR_DEFECTO,
        },
        propuesta.accion,
      );
      if (r.ok) {
        await carga.ia.anotarDecision(carga.almacen, experto, indiceDeMensaje, indiceDePropuesta, 'aceptada');
        await recargarConversacion();
        promesaDeDatos.current = null;
        if (r.perfil !== undefined) {
          setAviso(PROPUESTA.aplicadaPerfil);
          alCambiarPerfil?.(r.perfil);
        } else {
          setAviso(PROPUESTA.aplicada);
          void pedirDatos().catch(() => undefined);
        }
        return;
      }
      let explicacion: string = TEXTOS.noSeGuardo;
      if (r.motivo === 'ya-no-vale') explicacion = r.explicacion;
      else if (r.motivo === 'no-aqui') explicacion = r.tipo === 'plan' ? PROPUESTA.noAquiPlan : PROPUESTA.noAquiTodavia;
      setProblemas((p) => ({ ...p, [clave]: explicacion }));
    } catch {
      setProblemas((p) => ({ ...p, [clave]: TEXTOS.noSeGuardo }));
    } finally {
      setAplicando(null);
    }
  }

  async function descartar(indiceDeMensaje: number, indiceDePropuesta: number) {
    if (carga.fase !== 'lista') return;
    try {
      await carga.ia.anotarDecision(carga.almacen, experto, indiceDeMensaje, indiceDePropuesta, 'descartada');
      await recargarConversacion();
    } catch {
      setProblemas((p) => ({ ...p, [claveDePropuesta(indiceDeMensaje, indiceDePropuesta)]: TEXTOS.noSeGuardo }));
    }
  }

  async function importar(propuestas: AccionValidada[]) {
    if (carga.fase !== 'lista') return;
    await guardarIntercambio(BOTONES.pegarPlan, {
      texto: TEXTOS.planPegado(experto),
      propuestas: propuestas.map(propuestaGuardable),
    });
  }

  async function borrarConversacion() {
    if (carga.fase !== 'lista') return;
    try {
      await carga.almacen.borrarConversacion(experto);
      setBotonera(null);
      await recargarConversacion();
    } catch {
      setProblema({ texto: TEXTOS.noSeGuardo });
    }
    setHoja('ninguna');
  }

  async function guardarPreguntaPendiente() {
    if (carga.fase !== 'lista' || preguntaGuardada.trim() === '') return;
    try {
      const ok = await carga.ia.guardarPregunta(carga.almacen, experto, preguntaGuardada.trim(), new Date().toISOString());
      if (ok) {
        setAviso(TEXTOS.preguntaGuardada(experto));
        setPreguntaGuardada('');
        setHoja('ninguna');
      } else {
        setProblema({ texto: TEXTOS.noSeGuardo });
      }
    } catch {
      setProblema({ texto: TEXTOS.noSeGuardo });
    }
  }

  /* --- Vista --- */

  if (carga.fase === 'error') {
    return (
      <div className="expertos">
        <FranjaDeSeguridad />
        <p className="expertos__problema-texto" role="alert">
          {TEXTOS.noSeCargo}
        </p>
      </div>
    );
  }

  const listo = carga.fase === 'lista' && comprobado;
  const ia = carga.fase === 'lista' ? carga.ia : null;
  const avisoDeGasto = ia !== null && gasto !== null ? ia.textoDeGasto(gasto) : undefined;
  const ocultarPropuestas = proteccion === null || proteccion.ningunaPropuesta;
  const estadoAvatar = !listo ? 'normal' : enviando ? 'pensando' : motivo !== undefined ? 'sin-conexion' : 'normal';

  return (
    <div className="expertos" data-dominio={dominio}>
      <div className="expertos__cabecera">
        <div className="expertos__conmutador" role="group" aria-label={TEXTOS.selector}>
          {EXPERTOS_EN_ORDEN.map((e) => (
            <button
              key={e}
              type="button"
              className="expertos__experto"
              data-dominio={DOMINIO[e]}
              aria-pressed={experto === e}
              onClick={() => {
                setExperto(e);
                setBotonera(null);
                setProblema(null);
              }}
            >
              <AvatarExperto experto={AVATAR[e]} tamano="s" estado={experto === e ? estadoAvatar : 'normal'} decorativo />
              <span>{NOMBRE[e]}</span>
            </button>
          ))}
        </div>
        {ia !== null && gasto !== null && gasto.topeEur !== undefined && (
          <p className="expertos__gasto" aria-label={TEXTOS.gastoAccesible(ia.euros(gasto.gastadoEur), ia.euros(gasto.topeEur))}>
            {TEXTOS.gasto(ia.euros(gasto.gastadoEur), ia.euros(gasto.topeEur))}
          </p>
        )}
        {mensajes.length > 0 && (
          <Boton
            variante="icono"
            etiqueta={BOTONES.borrarConversacion}
            icono={<TrashIcon className="icono icono--s" aria-hidden="true" />}
            onClick={() => setHoja('borrar')}
          />
        )}
      </div>

      <FranjaDeSeguridad />

      {listo && ia !== null && motivo !== undefined && motivo !== 'sin-clave' && gasto !== null && (
        <p className="expertos__franja" role="status">
          {ia.avisoSinIA(motivo, gasto)}
        </p>
      )}
      {avisoDeGasto !== undefined && (
        <div className="expertos__franja" role="status">
          <p className="expertos__franja-titulo">{avisoDeGasto.titulo}</p>
          <p>{avisoDeGasto.texto}</p>
        </div>
      )}

      {!listo ? (
        <div className="expertos__cargando">
          <IndicadorGiratorio etiqueta={TEXTOS.cargando} />
        </div>
      ) : (
        <div className="expertos__chat" role="log" aria-live="polite" aria-relevant="additions" aria-label={BOTONES.preguntarA(experto)}>
          {mensajes.length === 0 && (
            <div className="expertos__vacio">
              <AvatarExperto experto={AVATAR[experto]} tamano="l" estado={estadoAvatar} decorativo />
              <p className="expertos__vacio-titulo">{VACIO[experto].titulo}</p>
              <p className="expertos__vacio-texto">{conIA ? VACIO[experto].texto : VACIO_SIN_IA[experto]}</p>
              {motivo === 'sin-clave' && (
                <div className="expertos__sin-clave">
                  <p className="expertos__franja-titulo">{SIN_CLAVE.titulo}</p>
                  <p>{SIN_CLAVE.texto}</p>
                  {alAnadirClave !== undefined && (
                    <Boton variante="secundario" dominio={dominio} onClick={alAnadirClave}>
                      {SIN_CLAVE.boton}
                    </Boton>
                  )}
                </div>
              )}
              {motivo !== undefined && motivo !== 'sin-clave' && ia !== null && (
                <BurbujaChat autor="experto" avatar={<AvatarExperto experto={AVATAR[experto]} tamano="m" estado="sin-conexion" decorativo />} etiqueta={ETIQUETA_PREPARADA}>
                  {ia.PRIMER_MENSAJE_SIN_IA[experto]}
                </BurbujaChat>
              )}
            </div>
          )}

          {mensajes.map((mensaje, i) => (
            <div key={`${mensaje.fecha}-${i}`} className="expertos__mensaje">
              <BurbujaChat
                autor={mensaje.rol === 'usuario' ? 'usuario' : 'experto'}
                avatar={mensaje.rol === 'experto' ? <AvatarExperto experto={AVATAR[experto]} tamano="m" decorativo /> : undefined}
                etiqueta={mensaje.preparada === true ? ETIQUETA_PREPARADA : undefined}
              >
                {mensaje.texto}
              </BurbujaChat>
              {(mensaje.avisos ?? []).map((a) => (
                <p key={a} className="expertos__aviso-salud" role="note">
                  {a}
                </p>
              ))}
              {!ocultarPropuestas &&
                (mensaje.propuestas ?? []).map((p, j) => {
                  const clave = claveDePropuesta(i, j);
                  const problemaDeEsta = problemas[clave];
                  return (
                    <TarjetaDePropuesta
                      key={clave}
                      propuesta={p}
                      dominio={dominio}
                      aplicando={aplicando === clave}
                      desactivada={aplicando !== null && aplicando !== clave}
                      {...(problemaDeEsta !== undefined && problemaDeEsta !== '' ? { problema: problemaDeEsta } : {})}
                      alAplicar={() => void aplicar(i, j, p)}
                      alDescartar={() => void descartar(i, j)}
                    />
                  );
                })}
              {mensaje.pasarA !== undefined && mensaje.pasarA !== experto && (
                <div className="expertos__pasar">
                  <p>{TEXTOS.cambiaA(mensaje.pasarA)}</p>
                  <Boton variante="texto" tamano="compacto" dominio={DOMINIO[mensaje.pasarA]} onClick={() => setExperto(mensaje.pasarA ?? experto)}>
                    {BOTONES.preguntarA(mensaje.pasarA)}
                  </Boton>
                </div>
              )}
            </div>
          ))}

          {enviando && <IndicadorEscribiendo experto={AVATAR[experto]} />}

          {botonera !== null && (
            <div className="expertos__fichas" role="group" aria-label={botonera.peticion.titulo}>
              {botonera.botones.map((b) => (
                <Chip key={b} dominio={dominio} onClick={() => void pulsarBoton(b)}>
                  {b}
                </Chip>
              ))}
            </div>
          )}
          <div ref={finDelChat} />
        </div>
      )}

      {problema !== null && (
        <div className="expertos__problema" role="alert">
          {problema.titulo !== undefined && <p className="expertos__problema-titulo">{problema.titulo}</p>}
          <p className="expertos__problema-texto">{problema.texto}</p>
        </div>
      )}

      {listo && peticiones.length > 0 && (
        <div className="expertos__peticiones" role="group" aria-label={TEXTOS.peticiones}>
          {peticiones.map((p) => (
            <Chip key={p.id} dominio={dominio} disabled={enviando} onClick={() => void pedir(p)}>
              {p.titulo}
            </Chip>
          ))}
        </div>
      )}

      {listo && conIA && (
        <form className="expertos__campo" onSubmit={(e) => void enviar(e)}>
          <AreaDeTexto
            rotulo={TEXTOS.campo(experto)}
            rotuloOculto
            placeholder={TEXTOS.campo(experto)}
            valor={texto}
            alCambiar={setTexto}
            dominio={dominio}
            rows={2}
            maxLength={2000}
            enterKeyHint="send"
          />
          <Boton
            variante="icono"
            type="submit"
            etiqueta={BOTONES.enviar}
            dominio={dominio}
            conFondo
            disabled={enviando || texto.trim() === ''}
            icono={<PaperPlaneRightIcon className="icono icono--s" aria-hidden="true" />}
          />
        </form>
      )}
      {listo && (
        <Boton variante={conIA ? 'texto' : 'secundario'} dominio={dominio} anchoCompleto onClick={() => setHoja('avanzada')}>
          {BOTONES.consultaAvanzada}
        </Boton>
      )}

      {carga.fase === 'lista' && ia !== null && (
        <HojaConsultaAvanzada
          abierta={hoja === 'avanzada'}
          alCerrar={() => setHoja('ninguna')}
          ia={ia}
          experto={experto}
          dominio={dominio}
          conIA={conIA}
          entorno={entorno}
          datos={pedirDatos}
          almacen={carga.almacen}
          alResponder={tratarResultado}
          alImportar={importar}
          alAvisar={setAviso}
        />
      )}

      <HojaInferior
        abierta={hoja === 'borrar'}
        alCerrar={() => setHoja('ninguna')}
        titulo={BORRAR_CONVERSACION.titulo}
        pie={
          <div className="expertos__hoja-botones">
            <Boton variante="destructivo" anchoCompleto onClick={() => void borrarConversacion()}>
              {BOTONES.borrar}
            </Boton>
            <Boton variante="texto" anchoCompleto onClick={() => setHoja('ninguna')}>
              {BOTONES.cancelar}
            </Boton>
          </div>
        }
      >
        <p className="expertos__hoja-texto">{BORRAR_CONVERSACION.texto(experto)}</p>
      </HojaInferior>

      <HojaInferior
        abierta={hoja === 'pregunta'}
        alCerrar={() => setHoja('ninguna')}
        titulo={TEXTOS.tuPregunta}
        pie={
          <div className="expertos__hoja-botones">
            <Boton dominio={dominio} anchoCompleto disabled={preguntaGuardada.trim() === ''} onClick={() => void guardarPreguntaPendiente()}>
              {BOTONES.guardarPregunta}
            </Boton>
            <Boton variante="texto" anchoCompleto onClick={() => setHoja('ninguna')}>
              {BOTONES.cancelar}
            </Boton>
          </div>
        }
      >
        <AreaDeTexto rotulo={TEXTOS.tuPregunta} rotuloOculto valor={preguntaGuardada} alCambiar={setPreguntaGuardada} dominio={dominio} maxLength={2000} />
      </HojaInferior>

      <Aviso abierto={aviso !== null} variante="informativo" texto={aviso ?? ''} alCerrar={() => setAviso(null)} />
    </div>
  );
}

/** Siempre visible, nunca se cierra y nunca en texto terciario (A10). */
function FranjaDeSeguridad() {
  return (
    <p className="expertos__seguridad" role="note">
      {FRANJA_DE_SEGURIDAD}
    </p>
  );
}
