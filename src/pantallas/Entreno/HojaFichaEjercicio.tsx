import { SwapIcon } from '@phosphor-icons/react';
import type { CatalogoDeEjercicios } from '../../datos/ejercicios/base';
import { ETIQUETA_MATERIAL, ETIQUETA_MUSCULO, ETIQUETA_NIVEL, ETIQUETA_PATRON } from '../../datos/ejercicios/tipos';
import type { ContextoDeEntreno } from '../../motor/entreno';
import { Boton } from '../../ui/Boton';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { HojaInferior } from '../../ui/HojaInferior';
import { TEXTOS } from './textosDeEntreno';

interface HojaFichaEjercicioProps {
  abierta: boolean;
  alCerrar: () => void;
  ejercicioId: string;
  catalogo: CatalogoDeEjercicios;
  contexto: ContextoDeEntreno;
  /** Si se abre desde un ejercicio del plan: botón «Cambiar ejercicio». */
  alCambiar?: () => void;
}

/**
 * Ficha de un ejercicio (01-identidad-y-flujos.md, 6.3): músculos, material, instrucciones
 * traducidas y alternativas. Sin demostración: las imágenes de la fuente no tienen una
 * licencia que permita incluirlas (docs/licencias.md).
 */
export function HojaFichaEjercicio({ abierta, alCerrar, ejercicioId, catalogo, contexto, alCambiar }: HojaFichaEjercicioProps) {
  const ejercicio = catalogo.porId(ejercicioId);
  if (ejercicio === undefined) return null;
  const alternativas = catalogo.alternativasDe(ejercicioId);
  const material = ejercicio.material.map((m) => ETIQUETA_MATERIAL[m]).join(', ');

  return (
    <HojaInferior
      abierta={abierta}
      alCerrar={alCerrar}
      titulo={TEXTOS.fichaTitulo}
      {...(alCambiar
        ? {
            pie: (
              <Boton
                variante="secundario"
                dominio="entreno"
                anchoCompleto
                icono={<SwapIcon className="icono icono--s" aria-hidden="true" />}
                onClick={alCambiar}
              >
                {TEXTOS.cambiarEjercicio}
              </Boton>
            ),
          }
        : {})}
    >
      <div className="entreno-hoja">
        {/* El título de la hoja va en una línea; el nombre, que puede ser largo, se lee entero aquí. */}
        <p className="entreno-ficha__nombre">{ejercicio.nombre}</p>
        <div className="entreno-ficha__etiquetas">
          <EtiquetaEstado>{ETIQUETA_NIVEL[ejercicio.nivel]}</EtiquetaEstado>
          <EtiquetaEstado>{ETIQUETA_PATRON[ejercicio.patron]}</EtiquetaEstado>
        </div>
        <p className="entreno-ficha__aviso">{TEXTOS.fichaSinDemostracion}</p>

        <dl className="entreno-ficha__datos">
          <div>
            <dt>{TEXTOS.fichaPrincipales}</dt>
            <dd>{ejercicio.musculosPrincipales.map((m) => ETIQUETA_MUSCULO[m]).join(', ')}</dd>
          </div>
          {ejercicio.musculosSecundarios.length > 0 && (
            <div>
              <dt>{TEXTOS.fichaSecundarios}</dt>
              <dd>{ejercicio.musculosSecundarios.map((m) => ETIQUETA_MUSCULO[m]).join(', ')}</dd>
            </div>
          )}
          <div>
            <dt>{TEXTOS.fichaMaterial}</dt>
            <dd>{material}</dd>
          </div>
        </dl>

        <h3 className="entreno-hoja__subtitulo">{TEXTOS.fichaComo}</h3>
        <ol className="entreno-ficha__pasos">
          {ejercicio.instrucciones.map((paso, i) => (
            <li key={i}>{paso}</li>
          ))}
        </ol>

        {alternativas.length > 0 && (
          <>
            <h3 className="entreno-hoja__subtitulo">{TEXTOS.fichaAlternativas}</h3>
            <ul className="entreno-ficha__alternativas">
              {alternativas.map((a) => {
                const posible = contexto.porId.has(a.id) && contexto.esPermitido(a);
                return (
                  <li key={a.id} data-posible={posible || undefined}>
                    <span className="entreno-ficha__alternativa">{a.nombre}</span>
                    {!posible && <span className="entreno-ficha__no-encaja">{TEXTOS.fichaNoEncaja}</span>}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </HojaInferior>
  );
}
