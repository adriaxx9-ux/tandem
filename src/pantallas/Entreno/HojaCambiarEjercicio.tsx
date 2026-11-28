import { useMemo, useState } from 'react';
import { m } from 'motion/react';
import { SwapIcon } from '@phosphor-icons/react';
import { ETIQUETA_MATERIAL, ETIQUETA_MUSCULO } from '../../datos/ejercicios/tipos';
import type { ContextoDeEntreno, EjercicioDelMotor, SesionDeEntreno } from '../../motor/entreno';
import { Boton } from '../../ui/Boton';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { HojaInferior } from '../../ui/HojaInferior';
import { usePulsacion } from '../../ui/movimiento';
import { opcionesDeCambio } from './entrenoDePerfil';
import { TEXTOS, introDelCambio } from './textosDeEntreno';

/** Alternativas que se enseñan de entrada, como en Dieta (de 3 a 5). */
const ALTERNATIVAS_VISIBLES = 5;

interface HojaCambiarEjercicioProps {
  abierta: boolean;
  alCerrar: () => void;
  contexto: ContextoDeEntreno;
  sesion: SesionDeEntreno;
  indice: number;
  alElegir: (ejercicioId: string) => void;
}

/**
 * Hoja «Cambiar ejercicio»: los equivalentes que da el motor, del más parecido al menos, ya
 * comprobados con el material, las limitaciones, el nivel y la lista de riesgo.
 */
export function HojaCambiarEjercicio({ abierta, alCerrar, contexto, sesion, indice, alElegir }: HojaCambiarEjercicioProps) {
  const [todas, setTodas] = useState(false);
  const actual = sesion.ejercicios[indice];
  const opciones = useMemo(() => opcionesDeCambio(contexto, sesion, indice), [contexto, sesion, indice]);
  const visibles = todas ? opciones : opciones.slice(0, ALTERNATIVAS_VISIBLES);

  return (
    <HojaInferior abierta={abierta} alCerrar={alCerrar} titulo={TEXTOS.cambiarEjercicio}>
      <div className="entreno-hoja">
        {actual && <p className="entreno-hoja__intro">{introDelCambio(actual.nombre.toLocaleLowerCase('es-ES'))}</p>}
        {opciones.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<SwapIcon className="icono icono--m" aria-hidden="true" />}
            titulo={TEXTOS.sinAlternativasTitulo}
            texto={TEXTOS.sinAlternativas}
          />
        ) : (
          <ul className="entreno-opciones" aria-label={TEXTOS.fichaAlternativas}>
            {visibles.map((e) => (
              <li key={e.id}>
                <Opcion ejercicio={e} alElegir={() => alElegir(e.id)} />
              </li>
            ))}
          </ul>
        )}
        {!todas && opciones.length > ALTERNATIVAS_VISIBLES && (
          <Boton variante="texto" tamano="compacto" className="entreno-hoja__mas" onClick={() => setTodas(true)}>
            {TEXTOS.verMas}
          </Boton>
        )}
      </div>
    </HojaInferior>
  );
}

function Opcion({ ejercicio, alElegir }: { ejercicio: EjercicioDelMotor; alElegir: () => void }) {
  const pulsacion = usePulsacion<HTMLButtonElement>('tarjeta');
  const material = ejercicio.material.map((x) => ETIQUETA_MATERIAL[x]).join(', ');
  const musculos = ejercicio.musculosPrincipales.map((x) => ETIQUETA_MUSCULO[x]).join(', ');
  return (
    <m.button {...pulsacion} type="button" className="entreno-fila entreno-fila--opcion" onClick={alElegir}>
      <span className="entreno-ejercicio__textos">
        <span className="entreno-ejercicio__nombre">{ejercicio.nombre}</span>
        <span className="entreno-ejercicio__apoyo">
          {musculos} · {material}
        </span>
      </span>
    </m.button>
  );
}
