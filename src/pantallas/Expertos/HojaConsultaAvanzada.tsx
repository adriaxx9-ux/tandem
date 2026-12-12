import { useState } from 'react';
import type { AccionValidada, AlmacenDeIA, EntornoDeChat, Experto, ResultadoDeChat } from '../../ia';
import { AreaDeTexto } from '../../ui/AreaDeTexto';
import { Boton } from '../../ui/Boton';
import type { Dominio } from '../../ui/dominio';
import { HojaInferior } from '../../ui/HojaInferior';
import type { ModuloDeIA } from './cargaDeIA';
import type { DatosDeExpertos } from './datosDeExpertos';
import { AYUDA_CONSULTA_AVANZADA, BOTONES, RESUMEN_COPIADO, TEXTOS } from './textosDeExpertos';

interface HojaConsultaAvanzadaProps {
  abierta: boolean;
  alCerrar: () => void;
  ia: ModuloDeIA;
  experto: Experto;
  dominio: Dominio;
  /** Se puede usar la IA ahora: la consulta se envía desde aquí, con aviso previo del coste. */
  conIA: boolean;
  entorno: () => EntornoDeChat;
  datos: () => Promise<DatosDeExpertos>;
  /** Las conversaciones: de ahí sale la protección justo antes de comprobar un plan pegado. */
  almacen: AlmacenDeIA;
  /** Con IA: la respuesta, ya guardada en la conversación. */
  alResponder: (resultado: ResultadoDeChat) => void;
  /** Sin IA: las propuestas del plan pegado, ya comprobadas por el motor. */
  alImportar: (propuestas: AccionValidada[]) => Promise<void>;
  alAvisar: (texto: string) => void;
}

interface Confirmacion {
  texto: string;
  maximoEur: number;
}

type Problema = { titulo?: string; texto: string };

/**
 * Consulta avanzada (01-identidad-y-flujos.md, 6.5; docs/ia.md, apartado 13).
 * - Con IA: se escribe la pregunta, la app dice cuánto puede costar como máximo y solo se envía
 *   si el usuario lo acepta.
 * - Sin IA: se prepara un resumen para pegarlo en la app de Claude y después se pega su
 *   respuesta. Cada propuesta pasa por el motor; con señales de derivación, solo las que protegen.
 */
export function HojaConsultaAvanzada({ abierta, alCerrar, ia, experto, dominio, conIA, entorno, datos, almacen, alResponder, alImportar, alAvisar }: HojaConsultaAvanzadaProps) {
  const [pregunta, setPregunta] = useState('');
  const [resumen, setResumen] = useState<string | null>(null);
  const [pegado, setPegado] = useState('');
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [problema, setProblema] = useState<Problema | null>(null);

  function cerrar() {
    if (ocupado) return;
    setConfirmacion(null);
    setProblema(null);
    setResumen(null);
    alCerrar();
  }

  async function peticion() {
    const d = await datos();
    return { experto, texto: pregunta.trim(), datos: d.datos, acciones: d.acciones };
  }

  async function consultar(costeAceptadoEur?: number) {
    if (pregunta.trim() === '') return;
    setOcupado(true);
    setProblema(null);
    try {
      const r = await ia.consultaAvanzada(entorno(), await peticion(), costeAceptadoEur);
      if (r.tipo === 'confirmar-coste') {
        setConfirmacion({ texto: r.texto, maximoEur: r.estimacion.maximoEur });
        return;
      }
      setConfirmacion(null);
      if (r.tipo === 'respuesta') {
        setPregunta('');
        alResponder(r);
        setOcupado(false);
        alCerrar();
        return;
      }
      alResponder(r);
      setProblema(r.tipo === 'sin-ia' ? { texto: r.aviso } : { titulo: r.aviso?.titulo, texto: r.aviso?.texto ?? TEXTOS.noSeGuardo });
    } catch {
      setProblema({ texto: TEXTOS.noSeGuardo });
    } finally {
      setOcupado(false);
    }
  }

  async function prepararResumen() {
    if (pregunta.trim() === '') return;
    const d = await datos();
    setResumen(ia.exportarConsulta({ ...d.datos }, experto, pregunta.trim()));
  }

  async function copiar() {
    if (resumen === null) return;
    try {
      await navigator.clipboard.writeText(resumen);
      alAvisar(RESUMEN_COPIADO);
    } catch {
      setProblema({ texto: TEXTOS.noCopiado });
    }
  }

  async function pegarDelPortapapeles() {
    try {
      const texto = await navigator.clipboard.readText();
      setPegado(texto);
      await comprobar(texto);
    } catch {

      // Sin permiso para leer el portapapeles: se pega a mano en el campo, que está a la vista.
      setProblema({ texto: TEXTOS.pegaAMano });
    }
  }

  async function comprobar(texto = pegado) {
    setProblema(null);
    setOcupado(true);
    try {
      const d = await datos();
      // IA6: la protección se calcula justo antes, con las dos conversaciones y la pregunta exportada.
      // Con derivación (o si el perfil exige un profesional), solo pasan las que protegen; con TCA,
      // crisis o urgencia, ninguna.
      const proteccion = await ia.proteccionActual(almacen, ia.perfilExigeProfesional(d.datos), pregunta);
      if (proteccion.ningunaPropuesta) {
        setProblema({ texto: ia.TEXTO_DE_DERIVACION });
        return;
      }
      const r = ia.importarPlanPegado(texto, d.acciones, proteccion);
      if (!r.ok) {
        setProblema({ titulo: r.aviso.titulo, texto: r.aviso.texto });
        return;
      }
      if (r.propuestas.length === 0) {
        setProblema({ texto: TEXTOS.sinPropuestasEnElPlan });
        return;
      }
      await alImportar(r.propuestas);
      setPegado('');
      setOcupado(false);
      alCerrar();
    } catch {
      setProblema({ texto: TEXTOS.noSeGuardo });
    } finally {
      setOcupado(false);
    }
  }

  const pie = conIA ? (
    <div className="expertos__hoja-botones">
      {confirmacion === null ? (
        <Boton anchoCompleto dominio={dominio} cargando={ocupado} disabled={ocupado || pregunta.trim() === ''} onClick={() => void consultar()}>
          {BOTONES.consultaAvanzada}
        </Boton>
      ) : (
        <Boton anchoCompleto dominio={dominio} cargando={ocupado} disabled={ocupado} onClick={() => void consultar(confirmacion.maximoEur)}>
          {BOTONES.enviarConsulta}
        </Boton>
      )}
      <Boton variante="texto" anchoCompleto disabled={ocupado} onClick={cerrar}>
        {BOTONES.cancelar}
      </Boton>
    </div>
  ) : (
    <div className="expertos__hoja-botones">
      <Boton variante="texto" anchoCompleto disabled={ocupado} onClick={cerrar}>
        {BOTONES.cancelar}
      </Boton>
    </div>
  );

  return (
    <HojaInferior abierta={abierta} alCerrar={cerrar} titulo={BOTONES.consultaAvanzada} pie={pie}>
      <div className="expertos__hoja">
        {!conIA && <p className="expertos__hoja-texto">{AYUDA_CONSULTA_AVANZADA}</p>}

        <AreaDeTexto
          rotulo={TEXTOS.tuPregunta}
          valor={pregunta}
          alCambiar={(v) => {
            setPregunta(v);
            setConfirmacion(null);
            setResumen(null);
          }}
          dominio={dominio}
          maxLength={2000}
          disabled={ocupado}
        />

        {conIA && confirmacion !== null && (
          <p className="expertos__hoja-coste" role="status">
            {confirmacion.texto}
          </p>
        )}

        {!conIA && (
          <>
            <Boton variante="secundario" anchoCompleto disabled={ocupado || pregunta.trim() === ''} onClick={() => void prepararResumen()}>
              {BOTONES.prepararResumen}
            </Boton>
            {resumen !== null && (
              <>
                <AreaDeTexto rotulo={BOTONES.copiarResumen} rotuloOculto valor={resumen} alCambiar={() => undefined} readOnly rows={6} />
                <Boton dominio={dominio} anchoCompleto onClick={() => void copiar()}>
                  {BOTONES.copiarResumen}
                </Boton>
              </>
            )}

            <AreaDeTexto rotulo={TEXTOS.pegaAqui} valor={pegado} alCambiar={setPegado} rows={4} disabled={ocupado} />
            <div className="expertos__hoja-fila">
              <Boton variante="secundario" anchoCompleto disabled={ocupado} onClick={() => void pegarDelPortapapeles()}>
                {BOTONES.pegarPlan}
              </Boton>
              <Boton dominio={dominio} anchoCompleto cargando={ocupado} disabled={ocupado || pegado.trim() === ''} onClick={() => void comprobar()}>
                {BOTONES.comprobarPlan}
              </Boton>
            </div>
          </>
        )}

        {problema !== null && (
          <div className="expertos__problema" role="alert">
            {problema.titulo !== undefined && <p className="expertos__problema-titulo">{problema.titulo}</p>}
            <p className="expertos__problema-texto">{problema.texto}</p>
          </div>
        )}
      </div>
    </HojaInferior>
  );
}
