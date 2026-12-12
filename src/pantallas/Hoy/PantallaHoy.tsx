import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { WarningCircleIcon } from '@phosphor-icons/react';
import { guardarEnArchivos } from '../../datos/archivoCopia';
import { bd, guardarAjuste, leerAjuste } from '../../datos/bd';
import { AJUSTE_ULTIMA_COPIA, DIAS_ENTRE_COPIAS, exportarCopia } from '../../datos/copia';
import type { Perfil } from '../../datos/perfil';
import type { FilaVidaReal } from '../../datos/vidaReal/esquemas';
import { borrarVidaReal, leerVidaRealDelDia, registrarVidaReal } from '../../datos/vidaReal/vidaReal';
import { vigenciaDelObjetivo } from '../../motor/plazo';
import type { VigenciaDelObjetivo } from '../../motor/plazo';
import { resumenDeHoy } from '../../motor/progreso';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { HojaInferior } from '../../ui/HojaInferior';
import { NotaDeAviso } from '../../ui/NotaDeAviso';
import { SimboloTandem } from '../../ui/SimboloTandem';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearDiaDeHoy, sumarDias } from '../../ui/fecha';
import { COPIA_DEMASIADO_GRANDE, COPIA_NO_VALIDA, NO_SE_PUDO_GUARDAR } from '../Perfil/textosDeCopia';
import type { Problema } from '../Perfil/textosDeCopia';
import { ResumenDePlan } from '../Plan/ResumenDePlan';
import { kg } from '../Progreso/cifras';
import { HojaPeso } from '../Progreso/HojaPeso';
import { leerBaseDeProgreso } from '../Progreso/lectura';
import type { BaseDeProgreso } from '../Progreso/lectura';
import { ajusteVigente, planQueRigeDePerfil } from '../Progreso/planQueRigeDePerfil';
import { ultimaRevisionQueCuenta } from '../Progreso/revisionDeLaSemana';
import type { FinDeComidaFuera } from './ComidaFuera';
import type { DiaDePlanes } from './diaDePlanes';
import { AJUSTE_RECORDAR_COPIA, copiaPospuesta, notasDeHoy, primerDato, textoDelPesaje, tituloDelPlan } from './hoy';
import type { AccionDeNota } from './hoy';
import { T_HOY, textoDeUltimoPesaje } from './textosDeHoy';
import './Hoy.css';

// Lo que depende de los planes de dieta y entrenamiento se carga aparte (motores con el visto bueno del
// revisor científico, docs/referencias.md, apartados 20 y 21).
const TuDia = lazy(() => import('./TuDia'));
const ComidaFuera = lazy(() => import('./ComidaFuera'));
const BotonComidaFuera = lazy(() => import('./ComidaFuera').then((m) => ({ default: m.BotonComidaFuera })));

/** Pestañas a las que Hoy enlaza en vez de repetir lo que hacen. */
export type DestinoDeHoy = 'dieta' | 'entreno' | 'progreso';

interface DatosDeHoy {
  base: BaseDeProgreso;
  copiaUltima: string | undefined;
  /** «Recordar mañana»: el día desde el que vuelve a recordarse la copia. */
  recordarCopiaDesde: unknown;
  vidaReal: FilaVidaReal[];
  /** Solo en desarrollo: los planes de dieta y entrenamiento guardados. `null` en la versión publicada. */
  planes: DiaDePlanes | null;
}

type Paso = 'opciones' | 'saltado' | 'fuera';

interface PantallaHoyProps {
  perfil: Perfil;
  hoy: string;
  alRepetirCuestionario: () => void;
  alIrA: (destino: DestinoDeHoy) => void;
}

/**
 * Hoy (01-identidad-y-flujos.md, 6.1): lo que toca hoy, los avisos que no pueden esperar, el
 * registro rápido de peso, el plan B de la vida real y el plan que rige (`planQueRige`). Lo que ya
 * hacen Dieta, Entreno y Progreso no se repite: se enlaza. Las cifras las da el motor.
 */
export function PantallaHoy({ perfil, hoy, alRepetirCuestionario, alIrA }: PantallaHoyProps) {
  const [datos, setDatos] = useState<DatosDeHoy | null>(null);
  const [fallo, setFallo] = useState(false);
  const [version, setVersion] = useState(0);
  const [hojaPeso, setHojaPeso] = useState(false);
  const [hojaVidaReal, setHojaVidaReal] = useState(false);
  const [paso, setPaso] = useState<Paso>('opciones');
  const [guardando, setGuardando] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [copiaHecha, setCopiaHecha] = useState(false);
  const [problemaDeCopia, setProblemaDeCopia] = useState<Problema | null>(null);
  const [toast, setToast] = useState<{ texto: string; variante: 'informativo' | 'error'; clave: number } | null>(null);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const avisar = useCallback((texto: string, variante: 'informativo' | 'error' = 'informativo') => setToast({ texto, variante, clave: Date.now() }), []);

  useEffect(() => {
    let vigente = true;
    const leer = async (): Promise<DatosDeHoy> => {
      const [base, copia, recordarCopiaDesde, vidaReal, planes] = await Promise.all([
        leerBaseDeProgreso(hoy),
        leerAjuste(AJUSTE_ULTIMA_COPIA),
        leerAjuste(AJUSTE_RECORDAR_COPIA),
        leerVidaRealDelDia(hoy),
        import('./diaDePlanes').then((m) => m.leerDiaDePlanes(hoy)),
      ]);
      return { base, copiaUltima: typeof copia === 'string' ? copia : undefined, recordarCopiaDesde, vidaReal, planes };
    };
    leer()
      .then((leidos) => {
        if (!vigente) return;
        setDatos(leidos);
        setFallo(false);
      })
      .catch(() => {
        if (vigente) setFallo(true);
      });
    return () => {
      vigente = false;
    };
  }, [perfil, hoy, version]);

  // Si el objetivo ha caducado o el perfil es anterior a la fecha de inicio, lo dice el motor (F2 y F4).
  const vigencia = useMemo((): VigenciaDelObjetivo | undefined => {
    try {
      return vigenciaDelObjetivo(perfil.objetivo, hoy);
    } catch {
      return undefined;
    }
  }, [perfil, hoy]);

  // El plan que rige y el resumen del día, del motor. Con algún dato del perfil fuera de límites, no hay plan.
  const calculo = useMemo(() => {
    if (datos === null) return null;
    try {
      const { base, planes } = datos;
      const ajuste = ajusteVigente(base.ajusteLeido, base.perfilActualizado);
      const plan = planQueRigeDePerfil({ perfil, hoy, ajuste, pesajes: base.pesos });
      const ultimoPesaje = base.pesos.filter((p) => p.fecha <= hoy).at(-1)?.fecha;
      const saltado = datos.vidaReal.some((v) => v.tipo === 'dia-saltado');
      const resumen = resumenDeHoy({
        hoy,
        dieta: planes?.dieta ?? null,
        registrado: planes?.registrado ?? [],
        saltado,
        sesion: planes?.sesion ? { tipo: planes.sesion.tipo, minutos: planes.sesion.minutos, hecha: planes.sesion.hecha } : null,
        agua: {
          bebidoMl: planes?.aguaMl ?? 0,
          objetivoMl: plan.resumen.ok ? { descanso: plan.resumen.plan.aguaMl, conEntreno: plan.resumen.aguaConEntrenoMl } : null,
        },
        objetivo: { tipo: perfil.objetivo.tipo, fechaLimite: perfil.objetivo.fechaLimite, fechaInicio: perfil.objetivo.fechaInicio },
        revision: {
          hayPlan: plan.rige.plan.ok,
          ultima: ultimaRevisionQueCuenta(base.revisiones, perfil.objetivo.fechaInicio),
          inicio: perfil.objetivo.fechaInicio,
          ultimoPesaje,
        },
        copia: {
          ultima: datos.copiaUltima,
          primerDato: primerDato([perfil.objetivo.fechaInicio, base.pesajes[0]?.fecha, base.perfilActualizado?.slice(0, 10)]),
          cadaDias: DIAS_ENTRE_COPIAS,
        },
      });
      return { plan, resumen, conAjuste: ajuste !== undefined };
    } catch {
      return null;
    }
  }, [datos, perfil, hoy]);

  if (fallo && datos === null) {
    return (
      <EstadoVacio
        icono={<WarningCircleIcon className="icono icono--l" aria-hidden="true" />}
        titulo="Algo ha fallado"
        texto="No se han podido leer tus datos. La app no ha borrado nada. Inténtalo de nuevo."
        accion={<Boton onClick={recargar}>Reintentar</Boton>}
      />
    );
  }

  const fecha = <p className="hoy__fecha">{formatearDiaDeHoy(hoy)}</p>;
  if (datos === null) return fecha;
  if (calculo === null) {
    return (
      <>
        {fecha}
        <EstadoVacio
          icono={<WarningCircleIcon className="icono icono--l" aria-hidden="true" />}
          titulo="No se ha podido calcular el plan"
          texto="Algún dato de tu perfil queda fuera de lo que la app admite. Repite el cuestionario desde Perfil para revisarlo."
          accion={<Boton onClick={alRepetirCuestionario}>{T_HOY.repetirCuestionario}</Boton>}
        />
      </>
    );
  }

  const { plan, resumen, conAjuste } = calculo;
  const { planes } = datos;
  // «Recordar mañana» solo calla el recordatorio de la copia hasta el día siguiente.
  const notas = notasDeHoy(plan.rige, resumen).filter((n) => n.id !== 'copia' || !copiaPospuesta(datos.recordarCopiaDesde, hoy));
  const hayNotaDeRepetir = notas.some((n) => n.accion === 'repetir');
  const titulo = tituloDelPlan(plan.rige, conAjuste);
  const hayPesajes = datos.base.pesos.length > 0;
  const textoDePesaje = textoDelPesaje(resumen.pesaje.aviso, hayPesajes);
  const ultimoPesaje = datos.base.pesajes.at(-1);
  const saltado = datos.vidaReal.find((v) => v.tipo === 'dia-saltado' && v.desde === hoy) ?? null;
  const puedeComerFuera = planes !== null && planes.dieta !== null && planes.pendientes.length > 0;

  const accionDeNota = (accion: AccionDeNota) => {
    switch (accion) {
      case 'repetir':
        return (
          <Boton variante="secundario" tamano="compacto" onClick={alRepetirCuestionario}>
            {T_HOY.repetirCuestionario}
          </Boton>
        );
      case 'revision':
        return (
          <Boton variante="secundario" tamano="compacto" onClick={() => alIrA('progreso')}>
            {T_HOY.verRevision}
          </Boton>
        );
      case 'copia':
        return (
          <div className="hoy-botones">
            <Boton variante="secundario" tamano="compacto" cargando={exportando} onClick={() => void exportar()}>
              {T_HOY.exportarCopia}
            </Boton>
            <Boton variante="texto" tamano="compacto" disabled={exportando} onClick={() => void recordarManana()}>
              {T_HOY.recordarManana}
            </Boton>
          </div>
        );
    }
  };

  // La misma copia que «Exportar copia» de Perfil, sin fotos (las fotos se eligen allí).
  async function exportar(): Promise<void> {
    setProblemaDeCopia(null);
    setExportando(true);
    try {
      const resultado = await exportarCopia(bd, new Date(), hoy, guardarEnArchivos);
      if (resultado === 'guardada') {
        setCopiaHecha(true);
        recargar();
      } else if (resultado === 'demasiado-grande') {
        setProblemaDeCopia(COPIA_DEMASIADO_GRANDE);
      } else if (resultado === 'copia-no-valida') {
        setProblemaDeCopia(COPIA_NO_VALIDA);
      }
    } catch {
      setProblemaDeCopia(NO_SE_PUDO_GUARDAR);
    } finally {
      setExportando(false);
    }
  }

  async function recordarManana(): Promise<void> {
    try {
      await guardarAjuste(AJUSTE_RECORDAR_COPIA, sumarDias(hoy, 1));
      recargar();
    } catch {
      avisar(T_HOY.noSePudoGuardar, 'error');
    }
  }

  async function apuntarDiaSaltado(): Promise<void> {
    setGuardando(true);
    try {
      const r = await registrarVidaReal({ tipo: 'dia-saltado', desde: hoy, hasta: hoy, creado: new Date().toISOString() });
      if (!r.ok) throw new Error(r.motivo);
      cerrarVidaReal();
      avisar(T_HOY.apuntado);
      recargar();
    } catch {
      avisar(T_HOY.noSePudoGuardar, 'error');
    } finally {
      setGuardando(false);
    }
  }

  async function deshacerDiaSaltado(id: number): Promise<void> {
    const r = await borrarVidaReal(id).catch(() => null);
    if (r?.ok) recargar();
    else avisar(T_HOY.noSePudoGuardar, 'error');
  }

  function cerrarVidaReal(): void {
    setHojaVidaReal(false);
    setPaso('opciones');
  }

  function alTerminarComidaFuera(fin: FinDeComidaFuera): void {
    cerrarVidaReal();
    if (fin === 'apuntada') {
      avisar(T_HOY.apuntado);
      recargar();
    } else if (fin === 'fallo') {
      avisar(T_HOY.noSePudoGuardar, 'error');
    }
  }

  return (
    <div className="hoy">
      {fecha}

      {notas
        .filter((n) => n.id === 'parada')
        .map((n) => (
          <NotaDeAviso key={n.id} variante={n.variante} accion={accionDeNota(n.accion)}>
            {n.textos.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </NotaDeAviso>
        ))}

      {/* Con planes guardados, lo que toca hoy. El primer día aún no los hay: Dieta y Entreno los preparan al abrirse. */}
      {planes !== null && (planes.dieta !== null || planes.sesion !== undefined) ? (
        <Suspense fallback={null}>
          <TuDia planes={planes} resumen={resumen} alIrA={alIrA} />
        </Suspense>
      ) : (
        plan.resumen.ok && (
          <EstadoVacio
            compacto
            icono={<SimboloTandem variante="monocromo" />}
            titulo={T_HOY.tuDiaTitulo}
            texto={T_HOY.tuDiaTexto}
            accion={
              <div className="hoy-botones">
                <Boton variante="secundario" anchoCompleto onClick={() => alIrA('dieta')}>
                  {T_HOY.verMiDieta}
                </Boton>
                <Boton variante="secundario" anchoCompleto onClick={() => alIrA('entreno')}>
                  {T_HOY.verMiEntreno}
                </Boton>
              </div>
            }
          />
        )
      )}

      <Tarjeta titulo={T_HOY.peso}>
        {ultimoPesaje !== undefined ? (
          <p className="hoy-texto hoy-texto--apoyo">{textoDeUltimoPesaje(ultimoPesaje.fecha, kg(ultimoPesaje.pesoKg))}</p>
        ) : (
          // Sin ningún pesaje, el aviso de P7 ya lo dice: no se repite (apartado 24, añadido).
          textoDePesaje === null && <p className="hoy-texto hoy-texto--apoyo">{T_HOY.sinPesajes}</p>
        )}
        {textoDePesaje !== null && (
          <NotaDeAviso>
            <p>{textoDePesaje}</p>
          </NotaDeAviso>
        )}
        <Boton variante="secundario" anchoCompleto onClick={() => setHojaPeso(true)}>
          {T_HOY.registrarPeso}
        </Boton>
      </Tarjeta>

      {notas
        .filter((n) => n.id !== 'parada')
        .map((n) => (
          <NotaDeAviso key={n.id} variante={n.variante} {...(n.titulo !== undefined ? { titulo: n.titulo } : {})} accion={accionDeNota(n.accion)}>
            {n.textos.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </NotaDeAviso>
        ))}

      {copiaHecha && (
        <NotaDeAviso>
          <p role="status">{T_HOY.copiaGuardada}</p>
        </NotaDeAviso>
      )}
      {problemaDeCopia !== null && (
        <NotaDeAviso titulo={problemaDeCopia.titulo}>
          <p role="alert">{problemaDeCopia.cuerpo}</p>
        </NotaDeAviso>
      )}

      {/* Plan B de la vida real (7.7): sin compensar en otros días. */}
      {saltado !== null ? (
        <NotaDeAviso
          accion={
            <Boton variante="texto" tamano="compacto" onClick={() => void deshacerDiaSaltado(saltado.id)}>
              {T_HOY.deshacer}
            </Boton>
          }
        >
          <p>{T_HOY.diaSaltadoActivo}</p>
        </NotaDeAviso>
      ) : (
        plan.resumen.ok && (
          <Boton variante="texto" anchoCompleto onClick={() => setHojaVidaReal(true)}>
            {T_HOY.noPuedo}
          </Boton>
        )
      )}

      {titulo !== null && <h2 className="hoy__titulo">{titulo}</h2>}
      <ResumenDePlan
        resultado={plan.resumen}
        {...(vigencia ? { vigencia } : {})}
        {...(hayNotaDeRepetir
          ? {}
          : {
              accionDeRepetir: (
                <Boton variante="secundario" tamano="compacto" onClick={alRepetirCuestionario}>
                  {T_HOY.repetirCuestionario}
                </Boton>
              ),
            })}
        // Sin plan, el texto invita a revisar las respuestas: aquí está la forma de hacerlo.
        accionSinPlan={
          <Boton variante="secundario" anchoCompleto onClick={alRepetirCuestionario}>
            {T_HOY.repetirCuestionario}
          </Boton>
        }
      />

      <HojaPeso
        abierta={hojaPeso}
        alCerrar={() => setHojaPeso(false)}
        hoy={hoy}
        ultimoKg={ultimoPesaje?.pesoKg ?? null}
        alGuardar={() => {
          setHojaPeso(false);
          avisar(T_HOY.pesoRegistrado);
          recargar();
        }}
      />

      <HojaInferior abierta={hojaVidaReal} alCerrar={cerrarVidaReal} titulo={T_HOY.queHaCambiado}>
        {paso === 'opciones' && (
          <div className="hoy-hoja">
            {puedeComerFuera && (
              <Suspense fallback={null}>
                <BotonComidaFuera alPulsar={() => setPaso('fuera')} />
              </Suspense>
            )}
            <Boton variante="secundario" anchoCompleto onClick={() => setPaso('saltado')}>
              {T_HOY.diaSaltado}
            </Boton>
          </div>
        )}
        {paso === 'saltado' && (
          <div className="hoy-hoja">
            <p className="hoy-texto">{T_HOY.diaSaltadoExplica}</p>
            <div className="hoy-acciones">
              <Boton anchoCompleto cargando={guardando} onClick={() => void apuntarDiaSaltado()}>
                {T_HOY.apuntar}
              </Boton>
              <Boton variante="texto" anchoCompleto disabled={guardando} onClick={cerrarVidaReal}>
                {T_HOY.cancelar}
              </Boton>
            </div>
          </div>
        )}
        {paso === 'fuera' && planes !== null && (
          <Suspense fallback={null}>
            <ComidaFuera hoy={hoy} planes={planes} alTerminar={alTerminarComidaFuera} />
          </Suspense>
        )}
      </HojaInferior>

      <Aviso abierto={toast !== null} variante={toast?.variante ?? 'informativo'} texto={toast?.texto ?? ''} clave={toast?.clave} alCerrar={() => setToast(null)} />
    </div>
  );
}
