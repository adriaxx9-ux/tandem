import { useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { MinusIcon, PlusIcon } from '@phosphor-icons/react';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { Chip } from '../../ui/Chip';
import type { Dominio } from '../../ui/dominio';
import { formatearCifra } from '../../ui/formato';
import type { Limites, Opcion } from './preguntas';

/* Los controles genéricos del cuestionario: no saben nada de ninguna pregunta en concreto. */

interface FichaDeSiNo {
  etiqueta: string;
  descripcion?: string;
}

interface ControlSiNoProps {
  /** Nombre accesible del grupo: la pregunta. */
  etiqueta: string;
  valor: boolean | undefined;
  alCambiar: (valor: boolean) => void;
  si?: FichaDeSiNo;
  no?: FichaDeSiNo;
  dominio?: Dominio;
}

/** Pregunta de sí o no con dos fichas grandes. */
export function ControlSiNo({
  etiqueta,
  valor,
  alCambiar,
  si = { etiqueta: 'Sí' },
  no = { etiqueta: 'No' },
  dominio = 'neutro',
}: ControlSiNoProps) {
  return (
    <div className="control-fichas" role="group" aria-label={etiqueta}>
      <Chip
        variante="seleccion"
        grande
        dominio={dominio}
        descripcion={si.descripcion}
        seleccionado={valor === true}
        onClick={() => alCambiar(true)}
      >
        {si.etiqueta}
      </Chip>
      <Chip
        variante="seleccion"
        grande
        dominio={dominio}
        descripcion={no.descripcion}
        seleccionado={valor === false}
        onClick={() => alCambiar(false)}
      >
        {no.etiqueta}
      </Chip>
    </div>
  );
}

interface ControlDeOpcionProps {
  etiqueta: string;
  opciones: readonly Opcion[];
  valor: string | undefined;
  alCambiar: (valor: string) => void;
  dominio?: Dominio;
}

/** Opción única con fichas grandes, una por línea. */
export function ControlDeOpcion({ etiqueta, opciones, valor, alCambiar, dominio = 'neutro' }: ControlDeOpcionProps) {
  return (
    <div className="control-fichas" role="group" aria-label={etiqueta}>
      {opciones.map((opcion) => (
        <Chip
          key={opcion.valor}
          variante="seleccion"
          grande
          dominio={dominio}
          descripcion={opcion.descripcion}
          seleccionado={valor === opcion.valor}
          onClick={() => alCambiar(opcion.valor)}
        >
          {opcion.etiqueta}
        </Chip>
      ))}
    </div>
  );
}

interface ControlDeListaProps {
  etiqueta: string;
  opciones: readonly Opcion[];
  valor: readonly string[];
  alCambiar: (valor: string[]) => void;
  /** Con el campo «Algo más» para añadir lo que no esté entre las fichas. */
  conOtro: boolean;
  longitudMaxima: number;
  dominio?: Dominio;
}

function mismaPalabra(a: string, b: string): boolean {
  return a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0;
}

/** Opción múltiple con fichas. Lo escrito en «Algo más» aparece como una ficha más, ya marcada. */
export function ControlDeLista({
  etiqueta,
  opciones,
  valor,
  alCambiar,
  conOtro,
  longitudMaxima,
  dominio = 'neutro',
}: ControlDeListaProps) {
  const [otro, setOtro] = useState('');
  const propias = valor.filter((elegida) => !opciones.some((opcion) => opcion.valor === elegida));

  const alternar = (elegida: string): void => {
    if (valor.includes(elegida)) {
      alCambiar(valor.filter((una) => una !== elegida));
      return;
    }
    // Se guardan en el orden de las fichas (los días, de lunes a domingo) y lo propio, al final.
    const marcadas = new Set([...valor, elegida]);
    alCambiar([...opciones.map((opcion) => opcion.valor).filter((una) => marcadas.has(una)), ...propias]);
  };

  const limpio = otro.trim();
  const anadir = (): void => {
    if (limpio === '') return;
    const conocida = opciones.find((opcion) => mismaPalabra(opcion.etiqueta, limpio) || mismaPalabra(opcion.valor, limpio));
    const repetida = valor.some((una) => mismaPalabra(una, limpio));
    if (conocida) {
      if (!valor.includes(conocida.valor)) alternar(conocida.valor);
    } else if (!repetida) {
      alCambiar([...valor, limpio]);
    }
    setOtro('');
  };

  const alTeclear = (evento: KeyboardEvent<HTMLInputElement>): void => {
    if (evento.key !== 'Enter') return;
    // Intro añade lo escrito; no envía la pregunta.
    evento.preventDefault();
    anadir();
  };

  return (
    <div className="control-lista">
      <div className="control-lista__fichas" role="group" aria-label={etiqueta}>
        {opciones.map((opcion) => (
          <Chip
            key={opcion.valor}
            variante="seleccion"
            dominio={dominio}
            seleccionado={valor.includes(opcion.valor)}
            onClick={() => alternar(opcion.valor)}
            aria-label={opcion.lectura}
          >
            {opcion.etiqueta}
          </Chip>
        ))}
        {propias.map((propia) => (
          <Chip
            key={propia}
            variante="seleccion"
            dominio={dominio}
            seleccionado
            onClick={() => alternar(propia)}
            aria-label={`${propia}. Toca para quitarlo`}
          >
            {propia}
          </Chip>
        ))}
      </div>

      {conOtro && (
        <div className="control-lista__otro">
          <CampoTexto
            // «Algo más» vale para todas las listas: «Otro» no concuerda con «alergia» ni con «zona» (05, cambio 29).
            rotulo="Algo más"
            valor={otro}
            alCambiar={setOtro}
            dominio={dominio}
            maxLength={longitudMaxima}
            autoCapitalize="none"
            autoComplete="off"
            enterKeyHint="done"
            onKeyDown={alTeclear}
            // Lo escrito se añade también al salir del campo: si se pulsa «Continuar» sin «Añadir», no se pierde.
            onBlur={anadir}
          />
          <Boton variante="secundario" disabled={limpio === ''} onClick={anadir}>
            Añadir
          </Boton>
        </div>
      )}
    </div>
  );
}

interface ControlDeNumeroProps {
  /** Nombre accesible: qué se mide («Peso»). */
  etiqueta: string;
  valor: number;
  alCambiar: (valor: number) => void;
  limites: Limites;
  /** Lo que suman y restan los botones − y +. */
  paso: number;
  /** El paso de la regla deslizante. */
  pasoDeRegla: number;
  decimales: number;
  unidad: string;
  dominio?: Dominio;
  /**
   * Avisa de si lo tecleado es una cifra válida. Mientras no lo sea, quien usa el control
   * no debe dejar continuar: el valor aceptado sería otro distinto del que se ve escrito.
   */
  alValidar?: (valida: boolean) => void;
}

/**
 * Número con regla deslizante y botones − y + (7.1). La cifra se puede tocar
 * para escribirla con el teclado numérico.
 */
export function ControlDeNumero({
  etiqueta,
  valor,
  alCambiar,
  limites,
  paso,
  pasoDeRegla,
  decimales,
  unidad,
  dominio = 'neutro',
  alValidar,
}: ControlDeNumeroProps) {
  const { min, max } = limites;
  /**
   * Mientras se escribe, manda lo tecleado. Al salir del campo vuelve a mostrarse el valor
   * aceptado, salvo que lo escrito no valga: entonces se queda a la vista con su aviso.
   */
  const [escrito, setEscrito] = useState<string | null>(null);

  const ajustar = (numero: number): number => Number(Math.min(max, Math.max(min, numero)).toFixed(decimales));
  const numeroDe = (texto: string): number => Number(texto.replace(',', '.'));
  const noVale = (texto: string): boolean => {
    const numero = numeroDe(texto);
    return texto.trim() === '' || !Number.isFinite(numero) || numero < min || numero > max;
  };
  const escritoNoVale = escrito !== null && noVale(escrito);
  const mostrado = escrito ?? formatearCifra(valor, decimales);
  const pasoEnTexto = formatearCifra(paso, decimales);

  const alEscribir = (texto: string): void => {
    setEscrito(texto);
    const mal = noVale(texto);
    alValidar?.(!mal);
    if (mal) return;
    alCambiar(ajustar(numeroDe(texto)));
  };

  /** Con la regla o con los botones − y +: manda ese valor y se olvida lo que hubiera escrito. */
  const fijar = (numero: number): void => {
    setEscrito(null);
    alValidar?.(true);
    alCambiar(ajustar(numero));
  };

  // Posición del mando, para pintar la parte recorrida de la regla.
  const recorrido = max > min ? ((valor - min) / (max - min)) * 100 : 0;
  const estilo = { '--_recorrido': `${recorrido}%`, '--_cifras': Math.max(mostrado.length, 1) } as CSSProperties;

  return (
    <div className="control-numero" data-dominio={dominio} style={estilo}>
      <label className="control-numero__cifra">
        <span className="solo-lector">{`${etiqueta}, en ${unidad}`}</span>
        <input
          className="control-numero__entrada"
          type="text"
          inputMode={decimales > 0 ? 'decimal' : 'numeric'}
          autoComplete="off"
          enterKeyHint="done"
          value={mostrado}
          aria-invalid={escritoNoVale || undefined}
          onChange={(evento) => alEscribir(evento.target.value)}
          onFocus={(evento) => {
            if (escrito === null) setEscrito(formatearCifra(valor, decimales));
            evento.target.select();
          }}
          onBlur={() => {
            if (!escritoNoVale) setEscrito(null);
          }}
        />
        <span className="control-numero__unidad" aria-hidden="true">
          {unidad}
        </span>
      </label>

      <div className="control-numero__regla">
        <Boton
          variante="icono"
          conFondo
          etiqueta={`Restar ${pasoEnTexto}`}
          icono={<MinusIcon className="icono icono--m" weight="bold" aria-hidden="true" />}
          disabled={valor <= min}
          onClick={() => fijar(valor - paso)}
        />
        <input
          className="control-numero__deslizante"
          type="range"
          aria-label={etiqueta}
          aria-valuetext={`${formatearCifra(valor, decimales)} ${unidad}`}
          min={min}
          max={max}
          step={pasoDeRegla}
          value={valor}
          onChange={(evento) => fijar(Number(evento.target.value))}
        />
        <Boton
          variante="icono"
          conFondo
          etiqueta={`Sumar ${pasoEnTexto}`}
          icono={<PlusIcon className="icono icono--m" weight="bold" aria-hidden="true" />}
          disabled={valor >= max}
          onClick={() => fijar(valor + paso)}
        />
      </div>

      {escritoNoVale ? (
        <p className="control-numero__limites control-numero__limites--error" role="alert">
          Escribe una cifra entre {formatearCifra(min, decimales)} y {formatearCifra(max, decimales)}&nbsp;{unidad}.
        </p>
      ) : (
        <p className="control-numero__limites">
          Entre {formatearCifra(min, decimales)} y {formatearCifra(max, decimales)}&nbsp;{unidad}. Toca la cifra para
          escribirla.
        </p>
      )}
    </div>
  );
}
