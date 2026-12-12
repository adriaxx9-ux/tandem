import { useState, type FormEvent } from 'react';
import { DropIcon, PlusIcon } from '@phosphor-icons/react';
import { ML_MAXIMOS_POR_REGISTRO } from '../../datos/registro/esquemas';
import { BarraMacro } from '../../ui/BarraMacro';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { Chip } from '../../ui/Chip';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearCifra } from '../../ui/formato';
import { leerCantidad } from './registroDelDia';
import { TEXTOS_DEL_REGISTRO as R } from './textosDeDieta';

/** Un vaso de agua, en mililitros (04-voz-y-expertos.md: «+1 vaso · 250 ml»). */
export const ML_POR_VASO = 250;

/** Decimales con que se escriben los litros de agua. */
const DECIMALES_DE_LITROS = 2;

/** Mililitros en litros, solo para escribirlos (la cifra la da el motor o la base). */
function enLitros(ml: number): number {
  return ml / 1000;
}

interface TarjetaAguaProps {
  /** Lo bebido ese día, sumado por la capa de datos (`totalDeAgua`). */
  registradoMl: number;
  /** Objetivo del día, del motor de la Fase 1. */
  objetivoMl: number;
  /** Ese día toca el objetivo con sesión. */
  conEntreno: boolean;
  /** El día ya ha llegado: se puede añadir agua. */
  sePuedeRegistrar: boolean;
  guardando: boolean;
  alAnadir: (ml: number) => void;
}

/**
 * Agua del día (01-identidad-y-flujos.md, 6.2): objetivo, registrado y «+1 vaso» de un toque,
 * con «Deshacer» (lo pone la pantalla). Azul hielo solo en el dato, nunca en los botones.
 */
export function TarjetaAgua({ registradoMl, objetivoMl, conEntreno, sePuedeRegistrar, guardando, alAnadir }: TarjetaAguaProps) {
  const [otra, setOtra] = useState(false);
  const [escrito, setEscrito] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  // Dos decimales: un vaso (250 ml) se lee «0,25 L», no «0,3 L».
  const litros = formatearCifra(enLitros(registradoMl), DECIMALES_DE_LITROS);
  const objetivo = formatearCifra(enLitros(objetivoMl), DECIMALES_DE_LITROS);

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const leida = leerCantidad(escrito, ML_MAXIMOS_POR_REGISTRO);
    if (!leida.ok || !Number.isInteger(leida.valor)) {
      setError(R.aguaErrores[leida.ok ? 'no-es-cifra' : leida.motivo]);
      return;
    }
    setError(undefined);
    setEscrito('');
    setOtra(false);
    alAnadir(leida.valor);
  };

  return (
    <Tarjeta className="dieta-agua">
      <div className="dieta-agua__cabecera">
        <DropIcon className="icono icono--m dieta-agua__icono" aria-hidden="true" />
        <h3 className="dieta-comida__titulo">{R.aguaTitulo}</h3>
      </div>
      <BarraMacro
        etiqueta="Bebida"
        valor={enLitros(registradoMl)}
        objetivo={enLitros(objetivoMl)}
        unidad="L"
        decimales={DECIMALES_DE_LITROS}
        dominio="cuerpo"
        lectura={`Agua: ${litros} litros de ${objetivo}`}
      />
      {conEntreno && <p className="dieta__apoyo">{R.aguaConEntreno}</p>}
      {sePuedeRegistrar && (
        <div className="dieta-agua__acciones">
          <Chip
            variante="accion"
            dominio="cuerpo"
            icono={<PlusIcon className="icono icono--s" weight="bold" aria-hidden="true" />}
            cargando={guardando}
            onClick={() => alAnadir(ML_POR_VASO)}
            aria-label={`Añadir un vaso de agua, ${ML_POR_VASO} mililitros`}
          >
            {R.aguaVaso}
          </Chip>
          {!otra && (
            <Boton variante="texto" tamano="compacto" onClick={() => setOtra(true)}>
              {R.aguaOtra}
            </Boton>
          )}
        </div>
      )}
      {sePuedeRegistrar && otra && (
        <form className="dieta-agua__otra" onSubmit={enviar} noValidate>
          <CampoTexto
            rotulo={R.aguaRotulo}
            valor={escrito}
            alCambiar={(valor) => {
              setEscrito(valor);
              setError(undefined);
            }}
            ayuda={R.aguaAyuda}
            error={error}
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="done"
            maxLength={5}
          />
          <Boton type="submit" variante="secundario" anchoCompleto disabled={guardando}>
            {R.aguaAnadir}
          </Boton>
        </form>
      )}
    </Tarjeta>
  );
}
