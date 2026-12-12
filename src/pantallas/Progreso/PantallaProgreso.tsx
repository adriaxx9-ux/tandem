import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScalesIcon, TrashIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { guardarPerfil } from '../../datos/bd';
import type { Perfil } from '../../datos/perfil';
import type { FilaFoto, FilaMedidas } from '../../datos/progreso/esquemas';
import { borrarPesaje } from '../../datos/progreso/pesajes';
import { leerAvisosAnteriores, registrarRevision } from '../../datos/progreso/revisiones';
import { revisionSemanal, tendenciaDePeso } from '../../motor/progreso';
import type { IdDeAvisoDeRevision } from '../../motor/progreso';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { Cifra } from '../../ui/Cifra';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { HojaInferior } from '../../ui/HojaInferior';
import { SelectorSegmentado } from '../../ui/SelectorSegmentado';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearFecha, sumarDias } from '../../ui/fecha';
import { kg } from './cifras';
import { diasRegistrados } from './constancia';
import { GraficoDePeso } from './GraficoDePeso';
import { RANGOS, serieDelGrafico } from './serieDelGrafico';
import type { RangoDelGrafico } from './serieDelGrafico';
import { HojaPeso } from './HojaPeso';
import { guardarRachasOcultas, leerBaseDeProgreso, leerDatosDeConstancia, leerMedidasYFotos, leerRachasOcultas } from './lectura';
import type { BaseDeProgreso, DatosDeConstancia } from './lectura';
import { ajusteVigente, entradaBaseDePerfil, planQueRigeDePerfil } from './planQueRigeDePerfil';
import {
  estadoDeLaRevision,
  EXPERTO_DE_LA_REVISION,
  perfilAlMantener,
  periodoDeRevision,
  revisionAGuardar,
  TIPO_DE_LA_REVISION,
  ultimaRevisionQueCuenta,
} from './revisionDeLaSemana';
import type { Respuesta } from './revisionDeLaSemana';
import { SeccionConstancia } from './SeccionConstancia';
import { SeccionFotos } from './SeccionFotos';
import { SeccionMedidas } from './SeccionMedidas';
import { TarjetaRevision } from './TarjetaRevision';
import { cambiosAplicados, T } from './textosDeProgreso';
import './Progreso.css';

/** Días hacia atrás que se leen para las rachas: un año. */
const DIAS_DE_CONSTANCIA = 364;
/** Pesajes que se listan bajo el gráfico, del más reciente al más antiguo. */
const PESAJES_EN_LISTA = 5;

interface Datos {
  base: BaseDeProgreso;
  avisosAnteriores: IdDeAvisoDeRevision[];
  rachasOcultas: boolean;
  constancia: DatosDeConstancia;
  medidas: FilaMedidas[];
  fotos: FilaFoto[];
}

type Toast = { texto: string; variante: 'informativo' | 'error'; clave: number };

interface PantallaProgresoProps {
  perfil: Perfil;
  hoy: string;
  /** Tras cambiar el perfil (al pasar a mantener): la app vuelve a leerlo. */
  alCambiarPerfil: () => void;
}

/**
 * Progreso (01-identidad-y-flujos.md, 6.4): peso con su tendencia y sus pesajes, revisión
 * semanal, constancia, medidas y fotos. Todas las cifras salen del motor de progreso.
 */
export function PantallaProgreso({ perfil, hoy, alCambiarPerfil }: PantallaProgresoProps) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [fallo, setFallo] = useState(false);
  const [version, setVersion] = useState(0);
  const [rango, setRango] = useState<RangoDelGrafico>('4-semanas');
  const [hojaPeso, setHojaPeso] = useState(false);
  const [aBorrar, setABorrar] = useState<{ id: number; fecha: string; pesoKg: number } | null>(null);
  const [respondiendo, setRespondiendo] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const avisar = useCallback((texto: string, variante: Toast['variante'] = 'informativo') => setToast({ texto, variante, clave: Date.now() }), []);

  useEffect(() => {
    let vigente = true;
    const leer = async (): Promise<Datos> => {
      const periodo = periodoDeRevision(hoy);
      const [base, avisosAnteriores, rachasOcultas, constancia, mf] = await Promise.all([
        leerBaseDeProgreso(hoy),
        leerAvisosAnteriores(EXPERTO_DE_LA_REVISION, TIPO_DE_LA_REVISION, periodo.desde),
        leerRachasOcultas(),
        leerDatosDeConstancia(sumarDias(hoy, -DIAS_DE_CONSTANCIA), hoy),
        leerMedidasYFotos(),
      ]);
      return { base, avisosAnteriores, rachasOcultas, constancia, ...mf };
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

  // Todo lo que se enseña sale del motor; si algún dato del perfil queda fuera de sus límites, no hay cálculo.
  const calculo = useMemo(() => {
    if (datos === null) return null;
    try {
      const { base } = datos;
      const ajuste = ajusteVigente(base.ajusteLeido, base.perfilActualizado);
      const plan = planQueRigeDePerfil({ perfil, hoy, ajuste, pesajes: base.pesos });
      const inicio = perfil.objetivo.fechaInicio;
      const ultimaFecha = ultimaRevisionQueCuenta(base.revisiones, inicio);
      const estado = estadoDeLaRevision({
        hoy,
        hayPlan: plan.rige.plan.ok,
        objetivo: perfil.objetivo,
        ultima: ultimaFecha,
        ultimoPesaje: base.pesos.filter((p) => p.fecha <= hoy).at(-1)?.fecha,
      });
      const resultado = estado.toca
        ? revisionSemanal({
            hoy,
            base: entradaBaseDePerfil(perfil, hoy),
            pesajes: base.pesos,
            avisosAnteriores: datos.avisosAnteriores,
            ...(ajuste !== undefined ? { ajuste } : {}),
            ...(inicio !== undefined ? { inicioDelObjetivo: inicio } : {}),
          })
        : null;
      const ultimaFila =
        ultimaFecha === undefined
          ? null
          : (base.revisiones.filter((r) => r.experto === EXPERTO_DE_LA_REVISION && r.tipo === TIPO_DE_LA_REVISION && r.fecha === ultimaFecha).at(-1) ?? null);
      const dias = diasRegistrados({
        desde: sumarDias(hoy, -DIAS_DE_CONSTANCIA),
        hasta: hoy,
        ...datos.constancia,
        agua: plan.resumen.ok ? { descanso: plan.resumen.plan.aguaMl, conEntreno: plan.resumen.aguaConEntrenoMl } : null,
      });
      return {
        estado,
        resultado,
        ultimaFila,
        referencia: ultimaFecha ?? inicio,
        tendencia: tendenciaDePeso(base.pesos, hoy),
        dias,
      };
    } catch (error) {
      if (import.meta.env.DEV) console.error('Progreso: no se ha podido calcular', error);
      return null;
    }
  }, [datos, perfil, hoy]);

  const objetivoKg = perfil.objetivo.tipo !== 'mantener' ? (perfil.objetivo.pesoDeseadoKg ?? null) : null;
  const serie = useMemo(
    () => (calculo?.tendencia.ok ? serieDelGrafico(calculo.tendencia.tendencia, rango, hoy, objetivoKg) : null),
    [calculo, rango, hoy, objetivoKg],
  );

  async function responder(respuesta: Respuesta): Promise<void> {
    const resultado = calculo?.resultado;
    if (resultado === null || resultado === undefined) return;
    setRespondiendo(true);
    try {
      const fila = revisionAGuardar({ resultado, respuesta, objetivo: perfil.objetivo.tipo, hoy, ahora: new Date() });
      const r = await registrarRevision(fila);
      if (!r.ok) {
        avisar(r.motivo === 'ya-existe' ? T.yaRespondida : T.noSePudoGuardar, 'error');
        recargar();
        return;
      }
      const conCambios = resultado.ok && respuesta === 'aceptada' && resultado.revision.hayCambios && resultado.revision.motivo !== 'sin-cambios';
      if (resultado.ok && respuesta === 'aceptada' && resultado.revision.motivo === 'objetivo-alcanzado') {
        // Al pasar a mantener se actualiza el perfil: objetivo fijado hoy y peso de la revisión (apartado 14).
        const nuevo = perfilAlMantener(perfil, hoy, resultado.revision.ajuste.pesoKg);
        if (nuevo === null) {
          avisar(T.noSePudoMantener, 'error');
        } else {
          await guardarPerfil(nuevo, new Date());
          alCambiarPerfil();
        }
      }
      avisar(respuesta === 'rechazada' ? T.planComoEstaba : conCambios ? cambiosAplicados(hoy) : T.guardado);
      recargar();
    } catch {
      avisar(T.noSePudoGuardar, 'error');
    } finally {
      setRespondiendo(false);
    }
  }

  async function confirmarBorrado(): Promise<void> {
    if (aBorrar === null) return;
    const r = await borrarPesaje(aBorrar.id).catch(() => null);
    setABorrar(null);
    if (r?.ok) {
      avisar(T.borrado);
      recargar();
    } else {
      avisar(T.noSePudoGuardar, 'error');
    }
  }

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
  if (datos === null) return null;
  if (calculo === null) {
    // Con algún dato del perfil fuera de los límites del motor no hay cifras que enseñar (mismo texto que Hoy).
    return (
      <EstadoVacio
        icono={<WarningCircleIcon className="icono icono--l" aria-hidden="true" />}
        titulo="No se ha podido calcular el plan"
        texto="Algún dato de tu perfil queda fuera de lo que la app admite. Repite el cuestionario desde Perfil para revisarlo."
      />
    );
  }

  const { tendencia } = calculo;
  const pesajes = datos.base.pesajes;
  const ultimoKg = pesajes.at(-1)?.pesoKg ?? null;
  const recientes = [...pesajes].reverse().slice(0, PESAJES_EN_LISTA);
  const revision = (
    <TarjetaRevision
      objetivo={perfil.objetivo.tipo}
      resultado={calculo.resultado}
      ultima={calculo.ultimaFila}
      referencia={calculo.referencia}
      respondiendo={respondiendo}
      alResponder={(respuesta) => void responder(respuesta)}
      alPesarse={() => setHojaPeso(true)}
    />
  );

  return (
    <div className="progreso">
      {calculo.resultado !== null && revision}

      <section className="progreso-seccion" aria-labelledby="progreso-peso">
        <h2 id="progreso-peso" className="progreso__titulo">
          {T.tituloPeso}
        </h2>
        {tendencia.ok ? (
          <>
            <div className="progreso__heroe">
              <Cifra
                valor={tendencia.tendencia.actual.pesoKg}
                nivel="heroe"
                unidad="kg"
                decimales={1}
                etiqueta={T.tendencia}
                centrada
                lectura={`${T.tendencia}: ${kg(tendencia.tendencia.actual.pesoKg)} kilos`}
              />
            </div>
            {/* Fuera de la tarjeta: más ancho para «4 semanas» a 375 px. Afecta a todos los gráficos (01, 6.4). */}
            <SelectorSegmentado opciones={RANGOS} valor={rango} alCambiar={setRango} etiqueta={T.rango} />
            <Tarjeta>
              {serie === null ? <p className="progreso-texto progreso-texto--apoyo">{T.sinPesajesEnRango}</p> : <GraficoDePeso serie={serie} />}
            </Tarjeta>
          </>
        ) : (
          <Tarjeta>
            <EstadoVacio compacto icono={<ScalesIcon className="icono icono--l" aria-hidden="true" />} titulo={T.sinPesajesTitulo} texto={T.sinPesajesTexto} />
          </Tarjeta>
        )}
        <Boton anchoCompleto onClick={() => setHojaPeso(true)}>
          {T.registrarPeso}
        </Boton>
        {recientes.length > 0 && (
          <Tarjeta titulo={T.ultimosPesajes}>
            <ul className="progreso-filas">
              {recientes.map((p) => (
                <li key={p.id} className="progreso-fila">
                  <span className="progreso-fila__rotulo">{formatearFecha(p.fecha)}</span>
                  <span className="progreso-fila__valor">{kg(p.pesoKg)} kg</span>
                  <Boton
                    variante="icono"
                    icono={<TrashIcon className="icono icono--s" aria-hidden="true" />}
                    etiqueta={`${T.borrarPesaje}: ${formatearFecha(p.fecha)}, ${kg(p.pesoKg)} kg`}
                    onClick={() => setABorrar(p)}
                  />
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}
      </section>

      {calculo.resultado === null && revision}

      <SeccionConstancia
        hoy={hoy}
        dias={calculo.dias}
        rachasOcultas={datos.rachasOcultas}
        alCambiarRachas={(ocultas) => {
          setDatos((previos) => (previos === null ? previos : { ...previos, rachasOcultas: ocultas }));
          void guardarRachasOcultas(ocultas).catch(() => avisar(T.noSePudoGuardar, 'error'));
        }}
      />

      <SeccionMedidas
        hoy={hoy}
        medidas={datos.medidas}
        alGuardar={() => {
          avisar(T.guardado);
          recargar();
        }}
      />

      <SeccionFotos
        hoy={hoy}
        fotos={datos.fotos}
        alCambiar={(texto) => {
          avisar(texto);
          recargar();
        }}
        alFallar={(texto) => avisar(texto, 'error')}
      />

      <HojaPeso
        abierta={hojaPeso}
        alCerrar={() => setHojaPeso(false)}
        hoy={hoy}
        ultimoKg={ultimoKg}
        alGuardar={() => {
          setHojaPeso(false);
          avisar(T.pesoRegistrado);
          recargar();
        }}
      />

      <HojaInferior
        abierta={aBorrar !== null}
        alCerrar={() => setABorrar(null)}
        titulo={T.borrarTitulo}
        pie={
          <div className="progreso-acciones">
            <Boton variante="destructivo" anchoCompleto onClick={() => void confirmarBorrado()}>
              {T.borrar}
            </Boton>
            <Boton variante="texto" anchoCompleto onClick={() => setABorrar(null)}>
              {T.cancelar}
            </Boton>
          </div>
        }
      >
        <p className="progreso-texto">
          {aBorrar !== null && `${formatearFecha(aBorrar.fecha)}: ${kg(aBorrar.pesoKg)} kg. `}
          {T.borrarTexto}
        </p>
      </HojaInferior>

      <Aviso abierto={toast !== null} variante={toast?.variante ?? 'informativo'} texto={toast?.texto ?? ''} clave={toast?.clave} alCerrar={() => setToast(null)} />
    </div>
  );
}
