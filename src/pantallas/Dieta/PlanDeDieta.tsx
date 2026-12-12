import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BasketIcon, CaretLeftIcon, CaretRightIcon, InfoIcon, PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react';
import type { CatalogoDeAlimentos } from '../../datos/alimentos/base';
import { guardarAlimentoPropio, leerAlimentosPropios } from '../../datos/dieta/alimentosPropios';
import type { AlimentoPropio, FilaAlimentoPropio } from '../../datos/dieta/esquemas';
import { finDelPlanDeDieta } from '../../datos/dieta/planDeDieta';
import { borrarAgua, leerAguaEntre, registrarAgua, totalDeAgua } from '../../datos/registro/agua';
import { borrarComida, corregirComida, leerComidasEntre, registrarComida } from '../../datos/registro/comidas';
import type { CambioDeDieta, ComidaRegistrada, FilaAgua, FilaComidaRegistrada } from '../../datos/registro/esquemas';
import { consumidoEn, totalesDelDia } from '../../datos/registro/totalesDelDia';
import { listaDeLaCompra, problemasDelCambio, problemasDelDia, type Comida, type DiaDeDieta } from '../../motor/dieta';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { Tarjeta } from '../../ui/Tarjeta';
import { AlergiasDelPlan } from './AlergiasDelPlan';
import {
  cargarCompraMarcada,
  cargarDecisionDeReajuste,
  compradosDeLaSemana,
  decisionVigente,
  guardarCompraMarcada,
  guardarDecisionDeReajuste,
  huellaDelRegistro,
  identidadDelPlan,
  marcarComprado,
  type CompraMarcada,
  type DecisionDeReajuste,
} from './ajustesDeDieta';
import { AvisosDeTextos } from './AvisosDeTextos';
import { ComidaDelDia } from './ComidaDelDia';
import {
  DIAS_POR_SEMANA,
  LIMITES_DE_LOS_CAMBIOS,
  SEMANAS_DEL_PLAN,
  SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS,
  aguaDelDia,
  limitesBlandosCedidos,
  otraComida,
} from './dietaDePerfil';
import { conMayuscula, diaCorto, diaLargo, diaYMes, mesDe, numeroDelDia } from './fechasDeDieta';
import type { FotoDelPlato } from './fotoDelPlato';
import { HojaCambiarAlimento, type PosicionDeAlimento } from './HojaCambiarAlimento';
import { HojaListaDeLaCompra } from './HojaListaDeLaCompra';
import { HojaRegistrar, type AperturaDelRegistro } from './HojaRegistrar';
import { NotaDeNuria } from './NotaDeNuria';
import { claveDeComida, deshacerCambio, guardarCambio, type PlanAbierto } from './planGuardado';
import {
  diaReajustado,
  estadoDelDia,
  extrasDelDia,
  reajusteDelDia,
  registroDeComida,
  registroHecha,
  registrosDelDia,
  type ReajusteDelDia,
} from './registroDelDia';
import { ResumenDelDia } from './ResumenDelDia';
import { TarjetaAgua } from './TarjetaAgua';
import { TEXTOS, TEXTOS_DEL_REGISTRO as R, TEXTO_HUEVO_POR_ENCIMA, lineaDeApoyo, textoDeReajuste } from './textosDeDieta';

type PlanConDias = Extract<PlanAbierto, { ok: true }>;

interface AvisoAbierto {
  texto: string;
  variante: 'deshacer' | 'informativo' | 'error';
  clave: number;
  deshacer?: () => void;
}

interface HojaDeRegistro {
  abierta: boolean;
  apertura: AperturaDelRegistro;
  /** Cambia en cada apertura: la hoja empieza de cero. */
  clave: number;
}

/** Bebidas vegetales de la base: «bebida-de-soja», «bebida-de-avena»… (T3). */
const PREFIJO_BEBIDA_VEGETAL = 'bebida-de-';

const SIN_REAJUSTE: ReadonlyMap<number, Comida> = new Map();

function horaDe(fecha: Date): string {
  return fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function sinId(fila: FilaComidaRegistrada): ComidaRegistrada {
  const { id: _id, ...resto } = fila;
  return resto;
}

interface PlanDeDietaProps {
  dieta: PlanConDias;
  catalogo: CatalogoDeAlimentos;
  /** Hoy (AAAA-MM-DD). */
  hoy: string;
  /** Alergias del perfil, para avisar al registrar algo que choque. */
  alergias: readonly string[];
  fotoDelPlato?: FotoDelPlato | undefined;
}

/**
 * El plan del mes: tira de la semana, resumen del día con lo registrado, comidas con sus
 * cambios y su registro, agua y lista de la compra. Todo se guarda en el dispositivo
 * (IndexedDB) al momento; las cifras las dan el motor y la capa de datos.
 */
export function PlanDeDieta({ dieta, catalogo, hoy, alergias, fotoDelPlato }: PlanDeDietaProps) {
  const identidad = identidadDelPlan(dieta.inicio, dieta.plan.semilla);
  const plan = useMemo(() => ({ inicio: dieta.inicio, semilla: dieta.plan.semilla }), [dieta.inicio, dieta.plan.semilla]);
  const fin = finDelPlanDeDieta(dieta.inicio);

  const [dias, setDias] = useState<DiaDeDieta[]>(dieta.dias);
  const [cambiadas, setCambiadas] = useState<ReadonlySet<string>>(dieta.cambiadas);
  const [seleccion, setSeleccion] = useState(dieta.indiceDeHoy);
  const [registros, setRegistros] = useState<FilaComidaRegistrada[]>([]);
  const [agua, setAgua] = useState<FilaAgua[]>([]);
  const [propios, setPropios] = useState<FilaAlimentoPropio[]>([]);
  const [compra, setCompra] = useState<CompraMarcada>({ plan: identidad, semanas: {} });
  const [decision, setDecision] = useState<DecisionDeReajuste | null>(null);
  const [cargado, setCargado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [hoja, setHoja] = useState<HojaDeRegistro | null>(null);
  const [cambio, setCambio] = useState<PosicionDeAlimento | null>(null);
  const [hojaCambio, setHojaCambio] = useState(false);
  const [hojaCompra, setHojaCompra] = useState(false);
  const [cambiando, setCambiando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<AvisoAbierto | null>(null);
  const intentos = useRef(new Map<string, number>());
  const contador = useRef(0);
  // Las escrituras van de una en una, en el orden en que se piden.
  const cola = useRef<Promise<unknown>>(Promise.resolve());

  const enCola = useCallback(<T,>(tarea: () => Promise<T>): Promise<T> => {
    const siguiente = cola.current.then(tarea, tarea);
    cola.current = siguiente.catch(() => undefined);
    return siguiente;
  }, []);

  const abrirAviso = useCallback((nuevo: Omit<AvisoAbierto, 'clave'>): void => {
    contador.current += 1;
    setAviso({ ...nuevo, clave: contador.current });
  }, []);

  const recargar = useCallback(async () => {
    const [comidas, bebida] = await Promise.all([leerComidasEntre(dieta.inicio, fin), leerAguaEntre(dieta.inicio, fin)]);
    setRegistros(comidas);
    setAgua(bebida);
  }, [dieta.inicio, fin]);

  useEffect(() => {
    let vigente = true;
    Promise.all([
      leerComidasEntre(dieta.inicio, fin),
      leerAguaEntre(dieta.inicio, fin),
      leerAlimentosPropios(),
      cargarCompraMarcada(identidad),
      cargarDecisionDeReajuste(),
    ]).then(
      ([comidas, bebida, guardados, marcada, decidida]) => {
        if (!vigente) return;
        setRegistros(comidas);
        setAgua(bebida);
        setPropios(guardados);
        setCompra(marcada);
        setDecision(decidida);
        setCargado(true);
      },
      () => {
        if (vigente) abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' });
      },
    );
    return () => {
      vigente = false;
    };
  }, [dieta.inicio, fin, identidad, abrirAviso]);

  const semana = Math.floor(seleccion / DIAS_POR_SEMANA);
  const diasDeLaSemana = useMemo(() => dias.slice(semana * DIAS_POR_SEMANA, (semana + 1) * DIAS_POR_SEMANA), [dias, semana]);
  const grupos = useMemo(() => listaDeLaCompra(diasDeLaSemana, catalogo), [diasDeLaSemana, catalogo]);
  const comprados = compradosDeLaSemana(compra, semana);
  const productos = grupos.flatMap((g) => g.articulos);
  const pendientesDeCompra = productos.filter((a) => !comprados.has(a.alimentoId)).length;
  const hayBebidaVegetal = diasDeLaSemana.some((d) => d.comidas.some((c) => c.componentes.some((x) => x.alimentoId.startsWith(PREFIJO_BEBIDA_VEGETAL))));
  // D10: los 7 días seguidos que tocan esta semana (también los que empiezan en la anterior).
  const huevoPorEncima = useMemo(
    () => SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS && limitesBlandosCedidos(dias.slice(Math.max(0, semana * DIAS_POR_SEMANA - (DIAS_POR_SEMANA - 1)), (semana + 1) * DIAS_POR_SEMANA)).length > 0,
    [dias, semana],
  );

  const dia = dias[seleccion];
  const fecha = dia?.fecha ?? dieta.inicio;
  const esHoy = fecha === hoy;
  const haLlegado = fecha <= hoy;
  // Un día pasado de un plan rehecho tras una revisión se cambia y se comprueba con su objetivo.
  const contextoDia = dia !== undefined ? dieta.contextoDelDia(dia) : dieta.contexto;
  const delDia = useMemo(() => registrosDelDia(registros, fecha), [registros, fecha]);
  const huella = huellaDelRegistro(delDia);
  const reajuste: ReajusteDelDia | null = useMemo(
    () => (dia !== undefined && esHoy && cargado ? reajusteDelDia(contextoDia, dia, delDia) : null),
    [dia, esHoy, cargado, contextoDia, delDia],
  );
  const decidido = decisionVigente(decision, fecha, huella);
  const reajustadas = reajuste?.estado === 'listo' && decidido === 'reajustar' ? reajuste.reajustadas : SIN_REAJUSTE;

  if (dia === undefined) return null;
  const diaMostrado = diaReajustado(dia, reajustadas);
  const totales = haLlegado && (esHoy || delDia.length > 0) ? totalesDelDia(fecha, diaMostrado, delDia) : null;
  const extras = extrasDelDia(dia, delDia);
  const aguaDeHoy = totalDeAgua(agua.filter((f) => f.fecha === fecha));
  const objetivoDeAgua = aguaDelDia(dieta.agua, fecha);

  const primero = diasDeLaSemana[0]?.fecha ?? fecha;
  const ultimo = diasDeLaSemana[diasDeLaSemana.length - 1]?.fecha ?? fecha;
  const rango = `${diaYMes(primero)} – ${diaYMes(ultimo)}`;
  const etiquetaSemana = `Semana ${semana + 1} de ${SEMANAS_DEL_PLAN}`;

  /* --- Cambios del menú (se guardan) --- */

  const aplicar = (diaNuevo: DiaDeDieta, comida: number, texto: string, detalle: CambioDeDieta['cambio']): void => {
    // El motor ya lo garantiza; se comprueba otra vez antes de enseñarlo y guardarlo (D3 y D10).
    if (problemasDelDia(contextoDia, diaNuevo).length > 0 || problemasDelCambio(diaNuevo, dias, LIMITES_DE_LOS_CAMBIOS).length > 0) {
      abrirAviso({ texto: TEXTOS.avisoCambioNoValido, variante: 'error' });
      return;
    }
    const indice = seleccion;
    const antes = { dias, cambiadas };
    setGuardando(true);
    void enCola(() => guardarCambio({ fecha, plan, comida, cambio: detalle, dia: diaNuevo })).then(
      (guardado) => {
        setGuardando(false);
        if (!guardado) {
          abrirAviso({ texto: R.avisoCambioNoGuardado, variante: 'error' });
          return;
        }
        setDias((actuales) => actuales.map((d, i) => (i === indice ? diaNuevo : d)));
        setCambiadas((actuales) => new Set([...actuales, claveDeComida(indice, comida)]));
        abrirAviso({
          texto,
          variante: 'deshacer',
          deshacer: () => {
            void enCola(() => deshacerCambio(fecha)).then((deshecho) => {
              if (!deshecho) {
                abrirAviso({ texto: R.avisoCambioNoGuardado, variante: 'error' });
                return;
              }
              setDias(antes.dias);
              setCambiadas(antes.cambiadas);
            });
          },
        });
      },
      () => {
        setGuardando(false);
        abrirAviso({ texto: R.avisoCambioNoGuardado, variante: 'error' });
      },
    );
  };

  const cambiarComida = (comida: number): void => {
    const clave = claveDeComida(seleccion, comida);
    const intento = (intentos.current.get(clave) ?? 0) + 1;
    intentos.current.set(clave, intento);
    setCambiando(clave);
    // Se deja pintar el indicador del botón antes de pedir la comida al motor.
    window.setTimeout(() => {
      const r = otraComida(contextoDia, dias, { dia: seleccion, comida }, dieta.plan.semilla, intento);
      setCambiando(null);
      if (r.ok) aplicar(r.dia, comida, TEXTOS.avisoComida, { tipo: 'comida', semilla: dieta.plan.semilla + intento });
      else abrirAviso({ texto: TEXTOS.avisoSinOtraComida, variante: 'error' });
    }, 0);
  };

  /* --- Registro del día --- */

  const guardarRegistro = async (registro: ComidaRegistrada, editando: FilaComidaRegistrada | null): Promise<void> => {
    if (guardando) return;
    setGuardando(true);
    try {
      const r = await enCola(() => (editando ? corregirComida(editando.id, registro) : registrarComida(registro)));
      await recargar();
      if (!r.ok) {
        abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' });
        return;
      }
      setHoja((h) => (h ? { ...h, abierta: false } : h));
      const anterior = editando ? sinId(editando) : null;
      abrirAviso({
        texto: R.avisoRegistrada,
        variante: 'deshacer',
        deshacer: () => {
          void enCola(() => (anterior && editando ? corregirComida(editando.id, anterior) : borrarComida(r.valor.id))).then(() => recargar());
        },
      });
    } catch {
      abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' });
    } finally {
      setGuardando(false);
    }
  };

  const borrarRegistro = async (fila: FilaComidaRegistrada): Promise<void> => {
    setGuardando(true);
    try {
      const r = await enCola(() => borrarComida(fila.id));
      await recargar();
      if (!r.ok) {
        abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' });
        return;
      }
      setHoja((h) => (h ? { ...h, abierta: false } : h));
      abrirAviso({ texto: R.avisoBorrada, variante: 'informativo' });
    } catch {
      abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' });
    } finally {
      setGuardando(false);
    }
  };

  const marcarHecha = (m: number): void => {
    const comida = diaMostrado.comidas[m];
    const registro = comida ? registroHecha(fecha, m, comida, catalogo) : null;
    if (registro === null) {
      abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' });
      return;
    }
    void guardarRegistro(registro, null);
  };

  const anadirAgua = async (ml: number): Promise<void> => {
    if (guardando) return;
    setGuardando(true);
    try {
      const r = await enCola(() => registrarAgua({ fecha, hora: horaDe(new Date()), ml }));
      await recargar();
      if (!r.ok) {
        abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' });
        return;
      }
      abrirAviso({
        texto: R.avisoAgua,
        variante: 'deshacer',
        deshacer: () => {
          void enCola(() => borrarAgua(r.valor.id)).then(() => recargar());
        },
      });
    } catch {
      abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' });
    } finally {
      setGuardando(false);
    }
  };

  const guardarPropio = async (entrada: AlimentoPropio): Promise<FilaAlimentoPropio | null> => {
    try {
      const r = await enCola(() => guardarAlimentoPropio(entrada));
      if (!r.ok) return null;
      setPropios(await leerAlimentosPropios());
      return r.valor.fila;
    } catch {
      return null;
    }
  };

  const decidir = (eleccion: DecisionDeReajuste['decision']): void => {
    const nueva: DecisionDeReajuste = { fecha, huella, decision: eleccion };
    setDecision(nueva);
    void enCola(() => guardarDecisionDeReajuste(nueva)).catch(() => abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' }));
  };

  const abrirRegistro = (apertura: AperturaDelRegistro): void => {
    contador.current += 1;
    setHoja({ abierta: true, apertura, clave: contador.current });
  };

  const primeraPendiente = diaMostrado.comidas.findIndex((_, m) => registroDeComida(diaMostrado, delDia, m) === undefined);

  return (
    <>
      <p className="dieta__apoyo">{lineaDeApoyo(mesDe(fecha), semana + 1)}</p>

      <AvisosDeTextos textos={dieta.sinCoincidencia} />
      <AlergiasDelPlan alergias={dieta.alergias} />
      <NotasDelPlan dieta={dieta} />

      <div className="dieta-semana">
        <Boton
          variante="icono"
          etiqueta={TEXTOS.semanaAnterior}
          icono={<CaretLeftIcon className="icono icono--m" aria-hidden="true" />}
          disabled={semana === 0}
          onClick={() => setSeleccion((semana - 1) * DIAS_POR_SEMANA + (seleccion % DIAS_POR_SEMANA))}
        />
        <p className="dieta-semana__texto" aria-live="polite">
          <span className="dieta-semana__titulo">{etiquetaSemana}</span>
          <span className="dieta-semana__rango">{rango}</span>
        </p>
        <Boton
          variante="icono"
          etiqueta={TEXTOS.semanaSiguiente}
          icono={<CaretRightIcon className="icono icono--m" aria-hidden="true" />}
          disabled={semana === SEMANAS_DEL_PLAN - 1}
          onClick={() => setSeleccion((semana + 1) * DIAS_POR_SEMANA + (seleccion % DIAS_POR_SEMANA))}
        />
      </div>

      <div className="dieta-tira" role="group" aria-label={TEXTOS.diasDeLaSemana}>
        {diasDeLaSemana.map((d, i) => {
          const indice = semana * DIAS_POR_SEMANA + i;
          const f = d.fecha ?? '';
          const hoyEs = f === hoy;
          const estado = estadoDelDia(d, registrosDelDia(registros, f));
          const lecturaDelEstado = estado === 'completo' ? ', todo registrado' : estado === 'parcial' ? ', registrado en parte' : '';
          return (
            <button
              key={indice}
              type="button"
              className="dieta-tira__dia"
              aria-pressed={indice === seleccion}
              aria-label={`${diaLargo(f)}${hoyEs ? ', hoy' : ''}${lecturaDelEstado}`}
              data-hoy={hoyEs || undefined}
              data-registro={estado === 'pendiente' ? undefined : estado}
              onClick={() => setSeleccion(indice)}
            >
              <span className="dieta-tira__semana" aria-hidden="true">
                {hoyEs ? 'hoy' : diaCorto(f)}
              </span>
              <span className="dieta-tira__numero" aria-hidden="true">
                {numeroDelDia(f)}
              </span>
              <span className="dieta-tira__marca" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <h2 className="dieta__dia">{esHoy ? `Hoy, ${diaLargo(fecha).replace(',', '')}` : conMayuscula(diaLargo(fecha))}</h2>

      <ResumenDelDia dia={diaMostrado} totales={totales} esHoy={esHoy} />

      {esHoy && cargado && delDia.length === 0 && aguaDeHoy === 0 && (
        <p className="dieta__apoyo">
          {R.vacioTitulo}. {R.vacioTexto}
        </p>
      )}
      {!haLlegado && <p className="dieta__apoyo">{R.diaFuturo}</p>}

      {reajuste && (
        <NotaDelReajuste
          reajuste={reajuste}
          decidido={decidido}
          quedanComidas={totales !== null && totales.comidasPendientes.length > 0}
          alDecidir={decidir}
        />
      )}

      {diaMostrado.comidas.map((comida, m) => (
        <ComidaDelDia
          key={`${seleccion}-${m}`}
          comida={comida}
          catalogo={catalogo}
          cambiada={cambiadas.has(claveDeComida(seleccion, m))}
          cambiando={cambiando === claveDeComida(seleccion, m)}
          registro={cargado ? registroDeComida(diaMostrado, delDia, m) : undefined}
          reajustada={reajustadas.has(m)}
          sePuedeRegistrar={haLlegado && cargado}
          alCambiarAlimento={(componente) => {
            setCambio({ comida: m, componente });
            setHojaCambio(true);
          }}
          alCambiarComida={() => cambiarComida(m)}
          alMarcarHecha={() => marcarHecha(m)}
          alEditar={() => {
            const registro = registroDeComida(diaMostrado, delDia, m);
            if (registro) abrirRegistro({ destino: m, editando: registro });
          }}
        />
      ))}

      {extras.length > 0 && (
        <Tarjeta className="dieta-comida" titulo={R.extrasTitulo}>
          <ul className="dieta-alimentos" aria-label={R.extrasTitulo}>
            {extras.map((r) => {
              const kcal = consumidoEn(r).kcal;
              return (
                <li key={r.id} className="dieta-registro__extra">
                  <span className="dieta-alimento__textos">
                    <span className="dieta-alimento__nombre">{r.alimentos.map((a) => a.nombre).join(', ')}</span>
                    {r.aproximada && (
                      <span>
                        <EtiquetaEstado variante="neutra">{R.aproximado}</EtiquetaEstado>
                      </span>
                    )}
                  </span>
                  <Cifra valor={kcal} nivel="fila" unidad="kcal" contar={false} aproximado={r.aproximada} />
                  <Boton
                    variante="icono"
                    etiqueta={`${R.editar}: ${r.alimentos.map((a) => a.nombre).join(', ')}`}
                    icono={<PencilSimpleIcon className="icono icono--s" aria-hidden="true" />}
                    onClick={() => abrirRegistro({ destino: 'extra', editando: r })}
                  />
                </li>
              );
            })}
          </ul>
        </Tarjeta>
      )}

      <TarjetaAgua
        registradoMl={aguaDeHoy}
        objetivoMl={objetivoDeAgua}
        conEntreno={objetivoDeAgua !== dieta.agua.descansoMl}
        sePuedeRegistrar={haLlegado && cargado}
        guardando={guardando}
        alAnadir={(ml) => void anadirAgua(ml)}
      />

      {[
        ...(huevoPorEncima ? [TEXTO_HUEVO_POR_ENCIMA] : []),
        TEXTOS.notaGramos,
        ...(dieta.vegana ? [TEXTOS.notaVegana] : []),
        ...(hayBebidaVegetal ? [TEXTOS.notaBebidaVegetal] : []),
        TEXTOS.notaCosteYTiempo,
      ].map((nota) => (
        <p key={nota} className="dieta__nota">
          <InfoIcon className="icono icono--xs" aria-hidden="true" />
          <span>{nota}</span>
        </p>
      ))}

      <Tarjeta etiqueta={`${TEXTOS.compraTitulo}, semana ${semana + 1}, ${pendientesDeCompra} por comprar de ${productos.length}`} alPulsar={() => setHojaCompra(true)}>
        <span className="dieta-compra">
          <BasketIcon className="icono icono--m dieta-compra__icono" aria-hidden="true" />
          <span className="dieta-compra__textos">
            <span className="tarjeta__titulo">{TEXTOS.compraTitulo}</span>
            <span className="tarjeta__apoyo">
              Semana {semana + 1} · {pendientesDeCompra} {pendientesDeCompra === 1 ? 'producto' : 'productos'} por comprar
            </span>
          </span>
        </span>
      </Tarjeta>

      {haLlegado && (
        <div className="dieta-registrar">
          <Boton
            variante="principal"
            dominio="nutricion"
            anchoCompleto
            disabled={!cargado}
            icono={<PlusIcon className="icono icono--s" weight="bold" aria-hidden="true" />}
            onClick={() => abrirRegistro({ destino: primeraPendiente >= 0 ? primeraPendiente : 'extra', editando: null })}
          >
            {R.registrarComida}
          </Boton>
        </div>
      )}

      {hoja && (
        <HojaRegistrar
          key={hoja.clave}
          abierta={hoja.abierta}
          alCerrar={() => setHoja({ ...hoja, abierta: false })}
          apertura={hoja.apertura}
          fecha={fecha}
          hoy={hoy}
          dia={diaMostrado}
          delDia={delDia}
          catalogo={catalogo}
          propios={propios}
          alergias={alergias}
          fotoDelPlato={fotoDelPlato}
          guardando={guardando}
          alGuardar={(registro, editando) => void guardarRegistro(registro, editando)}
          alBorrar={(fila) => void borrarRegistro(fila)}
          alGuardarPropio={guardarPropio}
        />
      )}

      {cambio && (
        <HojaCambiarAlimento
          key={`${seleccion}-${cambio.comida}-${cambio.componente}`}
          abierta={hojaCambio}
          alCerrar={() => setHojaCambio(false)}
          contexto={contextoDia}
          dia={dia}
          entorno={dias}
          posicion={cambio}
          catalogo={catalogo}
          alElegir={(nuevo, alimentoNuevo) => {
            setHojaCambio(false);
            const alimentoAnterior = dia.comidas[cambio.comida]?.componentes[cambio.componente]?.alimentoId;
            if (alimentoAnterior === undefined) return;
            aplicar(nuevo, cambio.comida, TEXTOS.avisoAlimento, { tipo: 'alimento', componente: cambio.componente, alimentoAnterior, alimentoNuevo });
          }}
        />
      )}

      <HojaListaDeLaCompra
        abierta={hojaCompra}
        alCerrar={() => setHojaCompra(false)}
        subtitulo={`${etiquetaSemana} · ${rango}`}
        grupos={grupos}
        catalogo={catalogo}
        comprados={comprados}
        alMarcar={(id, marcado) => {
          const nueva = marcarComprado(compra, semana, id, marcado);
          setCompra(nueva);
          void enCola(() => guardarCompraMarcada(nueva)).catch(() => abrirAviso({ texto: R.avisoNoGuardado, variante: 'error' }));
        }}
      />

      <Aviso
        abierto={aviso !== null}
        variante={aviso?.variante ?? 'deshacer'}
        texto={aviso?.texto ?? ''}
        dominio="nutricion"
        clave={aviso?.clave}
        alCerrar={() => setAviso(null)}
        {...(aviso?.deshacer ? { alDeshacer: aviso.deshacer } : {})}
      />
    </>
  );
}

/** Lo que hay que saber del plan mismo: nuevo por un cambio del perfil, sin guardar o con cambios que ya no encajan. */
function NotasDelPlan({ dieta }: { dieta: PlanConDias }) {
  const notas = [
    ...(dieta.motivoDeNuevo === 'perfil-cambiado' ? [R.planNuevoPorPerfil] : []),
    ...(dieta.motivoDeNuevo === 'plan-revisado' ? [R.planRevisado] : []),
    ...(dieta.enLaBase ? [] : [R.planSinGuardar]),
    ...(dieta.cambiosSinAplicar > 0 ? [R.cambiosSinAplicar] : []),
  ];
  return notas.map((nota) => (
    <p key={nota} className="dieta__nota">
      <InfoIcon className="icono icono--xs" aria-hidden="true" />
      <span>{nota}</span>
    </p>
  ));
}

/**
 * Nota de Nuria sobre el resto del día (01-identidad-y-flujos.md, 7.3, punto 4): si lo
 * registrado se aparta del plan, pregunta «¿Reajusto lo que queda del día?». Con la respuesta,
 * los textos T4 (sin «compensar» nada mañana). Solo hoy.
 */
function NotaDelReajuste({
  reajuste,
  decidido,
  quedanComidas,
  alDecidir,
}: {
  reajuste: ReajusteDelDia;
  decidido: DecisionDeReajuste['decision'] | null;
  quedanComidas: boolean;
  alDecidir: (decision: DecisionDeReajuste['decision']) => void;
}) {
  if (reajuste.estado === 'segun-el-plan') return null;
  if (reajuste.estado === 'sin-reajuste') {
    if (!quedanComidas) return null;
    return <NotaDeNuria>{reajuste.motivo === 'alimentos-de-fuera' ? R.reajusteSinDatos : R.reajusteNoPosible}</NotaDeNuria>;
  }
  const { aviso, bajoElMinimo, reajustadas } = reajuste;
  const textoT4 = aviso === null || aviso === 'sin-comidas-pendientes' ? null : textoDeReajuste(aviso, bajoElMinimo);
  if (decidido === null && reajustadas.size > 0) {
    return (
      <NotaDeNuria
        acciones={
          <>
            <Boton variante="texto" dominio="nutricion" tamano="compacto" onClick={() => alDecidir('reajustar')}>
              {R.reajustar}
            </Boton>
            <Boton variante="texto" dominio="nutricion" tamano="compacto" onClick={() => alDecidir('dejarlo')}>
              {R.dejarloAsi}
            </Boton>
          </>
        }
      >
        {R.reajustePregunta}
      </NotaDeNuria>
    );
  }
  // «Dejarlo así»: solo se insiste si el día se queda por debajo del mínimo (T4).
  if (decidido === 'dejarlo' && !(aviso === 'por-debajo-del-objetivo' && bajoElMinimo)) return null;
  if (textoT4 === null) return null;
  return <NotaDeNuria>{textoT4}</NotaDeNuria>;
}

