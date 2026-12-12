import { useState, type FormEvent } from 'react';
import { PlusIcon } from '@phosphor-icons/react';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { Chip } from '../../ui/Chip';
import { Cifra } from '../../ui/Cifra';
import { formatearCifra } from '../../ui/formato';
import { leerGramos } from './registroDelDia';
import { TEXTOS_DEL_REGISTRO as R } from './textosDeDieta';

interface ElegirGramosProps {
  /** Raciones de la base o del envase («1 ración (30 g)»): un toque rellena los gramos. */
  raciones: readonly { nombre: string; gramos: number }[];
  gramosIniciales?: number | undefined;
  /** Calorías de esos gramos, calculadas por el código (capa de datos), o `null` si aún no hay gramos válidos. */
  kcalDe: (gramos: number) => number;
  /** Las cifras del alimento son aproximadas. */
  aproximado?: boolean;
  alAnadir: (gramos: number) => void;
  textoDelBoton?: string;
  ocupado?: boolean;
}

/** Gramos de un alimento: escritos o de una ración, con sus calorías al momento. */
export function ElegirGramos({ raciones, gramosIniciales, kcalDe, aproximado = false, alAnadir, textoDelBoton = R.anadir, ocupado = false }: ElegirGramosProps) {
  const [escrito, setEscrito] = useState(gramosIniciales === undefined ? '' : formatearCifra(gramosIniciales, gramosIniciales % 1 === 0 ? 0 : 1));
  const [error, setError] = useState<string | undefined>(undefined);
  const leida = leerGramos(escrito);

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    if (!leida.ok) {
      setError(R.errorGramos[leida.motivo]);
      return;
    }
    alAnadir(leida.valor);
  };

  return (
    <form className="dieta-gramos" onSubmit={enviar} noValidate>
      {raciones.length > 0 && (
        <div className="dieta-gramos__raciones" role="group" aria-label="Raciones">
          {raciones.map((r) => (
            <Chip
              key={`${r.nombre}-${r.gramos}`}
              variante="seleccion"
              dominio="nutricion"
              seleccionado={leida.ok && leida.valor === r.gramos}
              onClick={() => {
                setEscrito(formatearCifra(r.gramos, r.gramos % 1 === 0 ? 0 : 1));
                setError(undefined);
              }}
            >
              {r.nombre}
            </Chip>
          ))}
        </div>
      )}
      <div className="dieta-gramos__fila">
        <CampoTexto
          rotulo={R.gramos}
          valor={escrito}
          alCambiar={(valor) => {
            setEscrito(valor);
            setError(undefined);
          }}
          ayuda={R.gramosAyuda}
          error={error}
          dominio="nutricion"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={7}
        />
        <span className="dieta-gramos__kcal" aria-live="polite">
          {leida.ok && <Cifra valor={kcalDe(leida.valor)} nivel="fila" unidad="kcal" contar={false} aproximado={aproximado} />}
        </span>
      </div>
      <Boton type="submit" variante="secundario" dominio="nutricion" anchoCompleto cargando={ocupado} icono={<PlusIcon className="icono icono--s" weight="bold" aria-hidden="true" />}>
        {textoDelBoton}
      </Boton>
    </form>
  );
}
