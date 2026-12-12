import { useMemo, useState } from 'react';
import { m } from 'motion/react';
import type { CatalogoDeAlimentos } from '../../datos/alimentos/base';
import { equivalentes, sustituirAlimento, type ContextoDeDieta, type DiaDeDieta } from '../../motor/dieta';
import { Boton } from '../../ui/Boton';
import { Cifra } from '../../ui/Cifra';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { HojaInferior } from '../../ui/HojaInferior';
import { formatearCifra } from '../../ui/formato';
import { usePulsacion } from '../../ui/movimiento';
import { SwapIcon } from '@phosphor-icons/react';
import { nombreYEstado } from './ComidaDelDia';
import { LIMITES_DE_LOS_CAMBIOS } from './dietaDePerfil';
import { TEXTOS, introDelCambio } from './textosDeDieta';

/** Alternativas que se enseñan de entrada (01-identidad-y-flujos.md, 6.2: de 3 a 5). */
const ALTERNATIVAS_VISIBLES = 5;

export interface PosicionDeAlimento {
  comida: number;
  componente: number;
}

interface HojaCambiarAlimentoProps {
  abierta: boolean;
  alCerrar: () => void;
  contexto: ContextoDeDieta;
  dia: DiaDeDieta;
  /** Los días del plan, para que el cambio respete los límites de cada 7 días (carne roja, fiambres…). */
  entorno: readonly DiaDeDieta[];
  posicion: PosicionDeAlimento;
  catalogo: CatalogoDeAlimentos;
  /** Recibe el día ya cambiado por el motor y el alimento elegido. */
  alElegir: (dia: DiaDeDieta, alimentoId: string) => void;
}

interface Alternativa {
  alimentoId: string;
  nombre: string;
  estado?: string;
  dia: DiaDeDieta;
  gramos?: number;
}

/**
 * Hoja «Cambiar alimento»: los equivalentes que da el motor, del más parecido al menos, con
 * los gramos que tendría cada uno tras reajustar la comida. Todo lo calcula el motor.
 */
export function HojaCambiarAlimento({ abierta, alCerrar, contexto, dia, entorno, posicion, catalogo, alElegir }: HojaCambiarAlimentoProps) {
  const [todas, setTodas] = useState(false);
  const original = dia.comidas[posicion.comida]?.componentes[posicion.componente];

  const opciones = useMemo((): Alternativa[] => {
    const lista = equivalentes(contexto, dia, posicion, entorno, LIMITES_DE_LOS_CAMBIOS);
    if (!Array.isArray(lista)) return [];
    return lista.flatMap((e): Alternativa[] => {
      const r = sustituirAlimento(contexto, dia, { ...posicion, alimentoId: e.alimentoId }, entorno, LIMITES_DE_LOS_CAMBIOS);
      if (!r.ok) return [];
      const nuevo = r.dia.comidas[posicion.comida]?.componentes.find((c) => c.alimentoId === e.alimentoId);
      const { nombre, estado } = nombreYEstado(catalogo, e.alimentoId, e.nombre);
      return [{ alimentoId: e.alimentoId, nombre, ...(estado ? { estado } : {}), dia: r.dia, ...(nuevo ? { gramos: nuevo.gramos } : {}) }];
    });
  }, [contexto, dia, entorno, posicion, catalogo]);

  const visibles = todas ? opciones : opciones.slice(0, ALTERNATIVAS_VISIBLES);
  const actual = original ? nombreYEstado(catalogo, original.alimentoId, original.nombre) : undefined;

  return (
    <HojaInferior abierta={abierta} alCerrar={alCerrar} titulo={TEXTOS.cambiarAlimento}>
      <div className="dieta-hoja">
        {actual && original && (
          <p className="dieta-hoja__intro">
            {introDelCambio(`${actual.nombre.toLocaleLowerCase('es-ES')} (${formatearCifra(original.gramos)} g)`)}
          </p>
        )}
        {opciones.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<SwapIcon className="icono icono--m" aria-hidden="true" />}
            titulo="Sin alternativas"
            texto={TEXTOS.alternativasVacias}
          />
        ) : (
          <ul className="dieta-opciones" aria-label="Alternativas">
            {visibles.map((o) => (
              <li key={o.alimentoId}>
                <Opcion alternativa={o} alElegir={() => alElegir(o.dia, o.alimentoId)} />
              </li>
            ))}
          </ul>
        )}
        {!todas && opciones.length > ALTERNATIVAS_VISIBLES && (
          <Boton variante="texto" tamano="compacto" className="dieta-hoja__mas" onClick={() => setTodas(true)}>
            {TEXTOS.verMas}
          </Boton>
        )}
      </div>
    </HojaInferior>
  );
}

function Opcion({ alternativa, alElegir }: { alternativa: Alternativa; alElegir: () => void }) {
  const pulsacion = usePulsacion<HTMLButtonElement>('tarjeta');
  const { nombre, estado, gramos } = alternativa;
  return (
    <m.button
      {...pulsacion}
      type="button"
      className="dieta-alimento dieta-alimento--opcion"
      onClick={alElegir}
      aria-label={`${nombre}${estado ? `, ${estado}` : ''}${gramos !== undefined ? `, ${formatearCifra(gramos)} g` : ''}`}
    >
      <span className="dieta-alimento__textos">
        <span className="dieta-alimento__nombre">{nombre}</span>
        {estado && <span className="dieta-alimento__estado">{estado}</span>}
      </span>
      {gramos !== undefined && <Cifra valor={gramos} nivel="fila" unidad="g" contar={false} />}
    </m.button>
  );
}
