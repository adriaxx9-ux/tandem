import type { ReactNode } from 'react';
import type { FilaRevision } from '../../datos/progreso/esquemas';
import { DIAS_ENTRE_REVISIONES, rellenarTexto, textoDeParada } from '../../motor/progreso';
import type { ResultadoDeRevision } from '../../motor/progreso';
import type { PlanBase } from '../../motor/plan';
import type { Objetivo } from '../../motor/tipos';
import { Boton } from '../../ui/Boton';
import { NotaDeAviso } from '../../ui/NotaDeAviso';
import { Tarjeta } from '../../ui/Tarjeta';
import { sumarDias } from '../../ui/fecha';
import { formatearCifra } from '../../ui/formato';
import { kg, litros } from './cifras';
import { ConsejoDePesaje } from './HojaPeso';
import { detalleGuardado, frasesDeAvisos, kcalALaVista } from './revisionDeLaSemana';
import type { FraseDeAviso, Respuesta } from './revisionDeLaSemana';
import { T, textoDeProximaRevision, textoDelMotivo, textoDelRitmoEsperado, textoDeUltimaRevision } from './textosDeProgreso';

/** Los avisos de la revisión, siempre completos y a la vista (P9 y A10). */
export function AvisosDeRevision({ frases }: { frases: readonly FraseDeAviso[] }) {
  if (frases.length === 0) return null;
  return (
    <div className="progreso-avisos" role="group" aria-label="Avisos de la revisión">
      {frases.map((f) => (
        <NotaDeAviso key={f.id} variante={f.grave ? 'seguridad' : 'neutra'}>
          <p>{f.texto}</p>
        </NotaDeAviso>
      ))}
    </div>
  );
}

function filaDePlan(rotulo: string, antes: string | null, despues: string, unidad: string): ReactNode {
  return (
    <tr>
      <th scope="row">{rotulo}</th>
      {antes !== null && (
        <td>
          {antes} <span className="progreso-tabla__unidad">{unidad}</span>
        </td>
      )}
      <td>
        {despues} <span className="progreso-tabla__unidad">{unidad}</span>
      </td>
    </tr>
  );
}

/** Antes y después de la propuesta. Las cifras son las del motor, redondeadas como en el resto de la app. */
function TablaAntesYDespues({ antes, despues }: { antes: PlanBase | null; despues: PlanBase }) {
  const cifra = (v: number): string => formatearCifra(Math.round(v));
  return (
    <table className="progreso-tabla">
      <caption className="solo-lector">{T.tablaRevision}</caption>
      <thead>
        <tr>
          <td />
          {antes !== null && <th scope="col">{T.ahora}</th>}
          <th scope="col">{T.propuesta}</th>
        </tr>
      </thead>
      <tbody>
        {filaDePlan(T.calorias, antes && cifra(kcalALaVista(antes.calorias.kcalObjetivo)), cifra(kcalALaVista(despues.calorias.kcalObjetivo)), 'kcal')}
        {filaDePlan(T.proteina, antes && cifra(antes.macros.proteinaG), cifra(despues.macros.proteinaG), 'g')}
        {filaDePlan(T.carbohidratos, antes && cifra(antes.macros.carbohidratosG), cifra(despues.macros.carbohidratosG), 'g')}
        {filaDePlan(T.grasa, antes && cifra(antes.macros.grasaG), cifra(despues.macros.grasaG), 'g')}
        {filaDePlan(T.agua, antes && litros(antes.aguaMl), litros(despues.aguaMl), 'L')}
      </tbody>
    </table>
  );
}

interface TarjetaRevisionProps {
  objetivo: Objetivo;
  /** La revisión de hoy, si toca. */
  resultado: ResultadoDeRevision | null;
  /** La última revisión respondida del objetivo actual, para volver a enseñar sus avisos. */
  ultima: FilaRevision | null;
  /** Día desde el que se cuenta la próxima revisión (la última o el inicio del objetivo). */
  referencia: string | undefined;
  respondiendo: boolean;
  alResponder: (respuesta: Respuesta) => void;
  alPesarse: () => void;
}

/**
 * La revisión semanal: propuesta con antes y después y su motivo, aceptar o rechazar, y los
 * avisos del motor a la vista también después de responder (P9). Sin cambios, solo dice que el
 * plan sigue igual (RP1).
 */
export function TarjetaRevision({ objetivo, resultado, ultima, referencia, respondiendo, alResponder, alPesarse }: TarjetaRevisionProps) {
  if (resultado === null) {
    // No toca: la última respuesta con sus avisos, y cuándo será la próxima.
    const detalle = ultima === null ? null : detalleGuardado(ultima.detalle);
    const frases = detalle === null ? [] : frasesDeAvisos(detalle.avisos, detalle.objetivo, detalle.kcalPropuesta);
    if (ultima === null && referencia === undefined) return null;
    return (
      <section className="progreso-seccion" aria-labelledby="progreso-revision">
        <h2 id="progreso-revision" className="progreso__titulo">
          {T.tituloRevision}
        </h2>
        <Tarjeta>
          {ultima !== null && <p className="progreso-texto">{textoDeUltimaRevision(ultima.fecha, ultima.estado, detalle?.resultado === 'propuesta')}</p>}
          {referencia !== undefined && <p className="progreso-texto progreso-texto--apoyo">{textoDeProximaRevision(sumarDias(referencia, DIAS_ENTRE_REVISIONES))}</p>}
        </Tarjeta>
        <AvisosDeRevision frases={frases} />
      </section>
    );
  }

  let contenido: ReactNode;
  let acciones: ReactNode = null;
  let kcalPropuesta: number | null = null;

  if (!resultado.ok && resultado.motivo === 'sin-pesaje-reciente') {
    contenido = (
      <>
        <p className="progreso-texto">{T.faltaPesaje}</p>
        <ConsejoDePesaje />
      </>
    );
    acciones = (
      <Boton dominio="nutricion" anchoCompleto onClick={alPesarse}>
        {T.registrarPeso}
      </Boton>
    );
  } else if (!resultado.ok) {
    const id = textoDeParada(resultado.parada);
    contenido = (
      <NotaDeAviso variante="seguridad">
        {id === null ? <p>{T.sinPlanEnParada}</p> : <p>{rellenarTexto(id)}</p>}
        {id === 'parada-imc-18-5' && <p>{rellenarTexto('parada-sin-volver-a-perder')}</p>}
      </NotaDeAviso>
    );
    acciones = (
      <Boton variante="secundario" anchoCompleto cargando={respondiendo} onClick={() => alResponder('aceptada')}>
        {T.entendido}
      </Boton>
    );
  } else {
    const r = resultado.revision;
    kcalPropuesta = kcalALaVista(r.despues.calorias.kcalObjetivo);
    const sinCambios = r.motivo === 'sin-cambios' || !r.hayCambios;
    const aflojado = r.motivo === 'ritmo-por-encima-del-maximo' || r.motivo === 'ritmo-recuperado';
    contenido = (
      <>
        <p className="progreso-texto progreso-texto--fuerte">{sinCambios ? T.planSigueIgual : textoDelMotivo(r.motivo, objetivo)}</p>
        {sinCambios && r.planSigueIgual === 'cambio-pequeno' && <p className="progreso-texto">{T.cambioPequeno}</p>}
        <p className="progreso-texto progreso-texto--apoyo">
          {T.pesoDeTendencia}: {kg(r.pesoDeTendenciaKg)} kg
        </p>
        {!sinCambios && <TablaAntesYDespues antes={r.antes} despues={r.despues} />}
        {!sinCambios && aflojado && <p className="progreso-texto progreso-texto--apoyo">{textoDelRitmoEsperado(r.ritmoPrevistoPctSemana)}</p>}
      </>
    );
    acciones = sinCambios ? (
      <Boton variante="secundario" anchoCompleto cargando={respondiendo} onClick={() => alResponder('aceptada')}>
        {T.entendido}
      </Boton>
    ) : (
      <div className="progreso-acciones">
        <Boton dominio="nutricion" anchoCompleto cargando={respondiendo} onClick={() => alResponder('aceptada')}>
          {T.aceptarCambios}
        </Boton>
        <Boton variante="texto" anchoCompleto disabled={respondiendo} onClick={() => alResponder('rechazada')}>
          {T.dejarComoEsta}
        </Boton>
      </div>
    );
  }

  return (
    <section className="progreso-seccion" aria-labelledby="progreso-revision">
      <h2 id="progreso-revision" className="progreso__titulo">
        {T.tituloRevision}
      </h2>
      <Tarjeta>
        <div className="progreso-revision">
          {contenido}
          {acciones}
        </div>
      </Tarjeta>
      <AvisosDeRevision frases={frasesDeAvisos(resultado.avisos, objetivo, kcalPropuesta)} />
    </section>
  );
}
