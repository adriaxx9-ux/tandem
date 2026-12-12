import { useState } from 'react';
import { CaretRightIcon, HeartbeatIcon } from '@phosphor-icons/react';
import type { FilaChequeo, Molestia } from '../../datos/entreno/esquemas';
import { ESCALA_DE_ENERGIA } from '../../motor/entreno';
import { Boton } from '../../ui/Boton';
import { Chip } from '../../ui/Chip';
import { HojaInferior } from '../../ui/HojaInferior';
import { Tarjeta } from '../../ui/Tarjeta';
import { chequeoApartado, chequeoCompleto, filaDeChequeo, respuestasDe, type RespuestasDelChequeo } from './chequeoYCalendario';
import { FormularioDeMolestia, respuestaAMolestia } from './FormularioDeMolestia';
import { OPCIONES_DE_SUENO, TEXTOS, resumenDeChequeo } from './textosDeEntreno';

const ESCALA: readonly number[] = Array.from({ length: ESCALA_DE_ENERGIA.max - ESCALA_DE_ENERGIA.min + 1 }, (_, i) => ESCALA_DE_ENERGIA.min + i);

interface TarjetaDeChequeoProps {
  fecha: string;
  chequeo: FilaChequeo | null;
  /** Guarda el chequeo; la pantalla actualiza el ajuste de la sesión con él. */
  alGuardar: (chequeo: FilaChequeo) => void;
}

/**
 * Chequeo del día (01-identidad-y-flujos.md, 7.5): tres filas de cinco pasos y ningún botón de
 * guardar. Al responder la tercera se guarda solo y se pliega en una línea, que se toca para
 * corregir. «Ahora no» lo aparta y queda como ficha. Las respuestas son del usuario; el ajuste
 * de la sesión lo hace el motor.
 */
export function TarjetaDeChequeo({ fecha, chequeo, alGuardar }: TarjetaDeChequeoProps) {
  const [respuestas, setRespuestas] = useState<RespuestasDelChequeo>(() => respuestasDe(chequeo));
  const [abierto, setAbierto] = useState(false);
  const [hoja, setHoja] = useState<'formulario' | Molestia['tipo'] | null>(null);
  const molestias = chequeo?.molestias ?? [];
  const completo = chequeoCompleto(respuestasDe(chequeo));

  const responder = (cambio: RespuestasDelChequeo): void => {
    const nuevas = { ...respuestas, ...cambio };
    setRespuestas(nuevas);
    // Con las tres respondidas se guarda solo; corregir una ya guardada también guarda.
    if (chequeoCompleto(nuevas)) {
      const fila = filaDeChequeo(fecha, nuevas, molestias, new Date());
      if (fila !== null) {
        alGuardar(fila);
        setAbierto(false);
      }
    }
  };

  const guardarMolestia = (molestia: Molestia): void => {
    const fila = filaDeChequeo(fecha, respuestas, [...molestias, molestia], new Date());
    if (fila !== null) alGuardar(fila);
    setHoja(molestia.tipo);
  };

  const hojaDeMolestia = (
    <HojaInferior abierta={hoja !== null} alCerrar={() => setHoja(null)} titulo={TEXTOS.molestiaTitulo}>
      {hoja === 'formulario' ? (
        <FormularioDeMolestia alGuardar={guardarMolestia} alCancelar={() => setHoja(null)} />
      ) : hoja !== null ? (
        <div className="entreno-hoja">
          <p className="entreno-hoja__intro">
            <span className="solo-lector">Tomás: </span>
            {respuestaAMolestia(hoja)}
          </p>
          <Boton dominio="entreno" anchoCompleto onClick={() => setHoja(null)}>
            {TEXTOS.entendido}
          </Boton>
        </div>
      ) : null}
    </HojaInferior>
  );

  // Plegado: una línea que se toca para corregir.
  if (!abierto && completo && chequeo !== null) {
    return (
      <>
        <button type="button" className="entreno-chequeo-linea" onClick={() => setAbierto(true)} aria-label={`${TEXTOS.corregirChequeo}: ${resumenDeChequeo(chequeo)}`}>
          <HeartbeatIcon className="icono icono--s" aria-hidden="true" />
          <span className="entreno-chequeo-linea__texto">{resumenDeChequeo(chequeo)}</span>
          <CaretRightIcon className="icono icono--s entreno-fila__flecha" aria-hidden="true" />
        </button>
        {hojaDeMolestia}
      </>
    );
  }

  // Apartado con «Ahora no»: queda como ficha, sin insistir.
  if (!abierto && chequeo?.apartado === true) {
    return (
      <div className="entreno-chequeo-ficha">
        <Chip variante="accion" dominio="cuerpo" icono={<HeartbeatIcon className="icono icono--s" aria-hidden="true" />} onClick={() => setAbierto(true)}>
          {TEXTOS.chequeo}
        </Chip>
      </div>
    );
  }

  return (
    <Tarjeta className="entreno-chequeo">
      <span className="tarjeta__titulo">{TEXTOS.chequeoTitulo}</span>
      <span className="tarjeta__apoyo">{TEXTOS.chequeoApoyo}</span>
      <FilaDePasos
        titulo={TEXTOS.sueno}
        opciones={OPCIONES_DE_SUENO.map((o) => ({ valor: o.horas, texto: o.texto, lectura: o.lectura }))}
        elegido={respuestas.horasDeSueno}
        alElegir={(horasDeSueno) => responder({ horasDeSueno })}
      />
      <FilaDePasos
        titulo={TEXTOS.energia}
        opciones={ESCALA.map((n) => ({ valor: n, texto: String(n), lectura: String(n) }))}
        extremos={[TEXTOS.energiaBaja, TEXTOS.energiaAlta]}
        elegido={respuestas.energia}
        alElegir={(energia) => responder({ energia })}
      />
      <FilaDePasos
        titulo={TEXTOS.sensaciones}
        opciones={ESCALA.map((n) => ({ valor: n, texto: String(n), lectura: String(n) }))}
        extremos={[TEXTOS.sensacionesCargado, TEXTOS.sensacionesFresco]}
        elegido={respuestas.sensaciones}
        alElegir={(sensaciones) => responder({ sensaciones })}
      />
      <div className="entreno-chequeo__acciones">
        <Boton variante="texto" dominio="entreno" tamano="compacto" onClick={() => setHoja('formulario')}>
          {TEXTOS.algunaMolestia}
        </Boton>
        {chequeo === null && (
          <Boton
            variante="texto"
            tamano="compacto"
            onClick={() => {
              alGuardar(chequeoApartado(fecha, new Date()));
              setAbierto(false);
            }}
          >
            {TEXTOS.ahoraNo}
          </Boton>
        )}
        {abierto && (
          <Boton variante="texto" tamano="compacto" onClick={() => setAbierto(false)}>
            {TEXTOS.cerrar}
          </Boton>
        )}
      </div>
      {hojaDeMolestia}
    </Tarjeta>
  );
}

interface Opcion {
  valor: number;
  texto: string;
  lectura: string;
}

function FilaDePasos({
  titulo,
  opciones,
  extremos,
  elegido,
  alElegir,
}: {
  titulo: string;
  opciones: readonly Opcion[];
  extremos?: readonly [string, string];
  elegido: number | undefined;
  alElegir: (valor: number) => void;
}) {
  return (
    <fieldset className="entreno-chequeo__fila">
      <legend className="entreno-chequeo__titulo">{titulo}</legend>
      <div className="entreno-chequeo__pasos">
        {opciones.map((o, i) => {
          const extremo = extremos === undefined ? undefined : i === 0 ? extremos[0] : i === opciones.length - 1 ? extremos[1] : undefined;
          return (
            <Chip
              key={o.valor}
              variante="paso"
              seleccionado={elegido === o.valor}
              aria-label={extremo === undefined ? o.lectura : `${o.lectura}, ${extremo.toLowerCase()}`}
              onClick={() => alElegir(o.valor)}
            >
              {o.texto}
            </Chip>
          );
        })}
      </div>
      {extremos !== undefined && (
        <div className="entreno-chequeo__extremos" aria-hidden="true">
          <span>{extremos[0]}</span>
          <span>{extremos[1]}</span>
        </div>
      )}
    </fieldset>
  );
}
