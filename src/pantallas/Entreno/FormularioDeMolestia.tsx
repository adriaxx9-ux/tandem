import { useState } from 'react';
import { GRUPOS_CON_OBJETIVO, ZONAS, type GrupoMuscular, type Zona } from '../../motor/entreno';
import type { Molestia } from '../../datos/entreno/esquemas';
import { Boton } from '../../ui/Boton';
import { Chip } from '../../ui/Chip';
import { NOMBRE_DEL_GRUPO, NOMBRE_DE_ZONA, TEXTOS } from './textosDeEntreno';

type Tipo = Molestia['tipo'];

const TIPOS: readonly { tipo: Tipo; texto: string }[] = [
  { tipo: 'agujetas', texto: TEXTOS.molestiaAgujetas },
  { tipo: 'molestia', texto: TEXTOS.molestiaMolestia },
  { tipo: 'dolor', texto: TEXTOS.molestiaDolor },
];

type Sitio = { zona: Zona } | { grupo: GrupoMuscular };

function mismoSitio(a: Sitio | null, b: Sitio): boolean {
  if (a === null) return false;
  if ('zona' in a && 'zona' in b) return a.zona === b.zona;
  if ('grupo' in a && 'grupo' in b) return a.grupo === b.grupo;
  return false;
}

interface FormularioDeMolestiaProps {
  /** En el modo sesión los controles miden 64 (02-interfaz.md, 1.5). */
  enSesion?: boolean;
  alGuardar: (molestia: Molestia) => void;
  alCancelar: () => void;
}

/**
 * «¿Alguna molestia?» (04-voz-y-expertos.md, petición 17): cómo es y dónde. Las agujetas se
 * sitúan en un grupo muscular; la molestia y el dolor, en una de las zonas que entiende el motor.
 */
export function FormularioDeMolestia({ enSesion = false, alGuardar, alCancelar }: FormularioDeMolestiaProps) {
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [sitio, setSitio] = useState<Sitio | null>(null);
  const sitios: { sitio: Sitio; texto: string }[] =
    tipo === 'agujetas'
      ? GRUPOS_CON_OBJETIVO.map((grupo) => ({ sitio: { grupo }, texto: NOMBRE_DEL_GRUPO[grupo] }))
      : ZONAS.map((zona) => ({ sitio: { zona }, texto: NOMBRE_DE_ZONA[zona] }));
  const claseDeChip = enSesion ? 'molestia__chip molestia__chip--sesion' : 'molestia__chip';
  const tamano = enSesion ? 'sesion' : 'normal';

  return (
    <div className="molestia">
      <fieldset className="molestia__grupo">
        <legend className="molestia__pregunta">{TEXTOS.molestiaComoEs}</legend>
        <div className="molestia__opciones">
          {TIPOS.map((t) => (
            <Chip
              key={t.tipo}
              variante="seleccion"
              dominio="entreno"
              className={claseDeChip}
              seleccionado={tipo === t.tipo}
              onClick={() => {
                if (tipo !== t.tipo) setSitio(null);
                setTipo(t.tipo);
              }}
            >
              {t.texto}
            </Chip>
          ))}
        </div>
      </fieldset>
      {tipo !== null && (
        <fieldset className="molestia__grupo">
          <legend className="molestia__pregunta">{TEXTOS.molestiaDonde}</legend>
          <div className="molestia__opciones">
            {sitios.map((s) => (
              <Chip
                key={s.texto}
                variante="seleccion"
                dominio="entreno"
                className={claseDeChip}
                seleccionado={mismoSitio(sitio, s.sitio)}
                onClick={() => setSitio(s.sitio)}
              >
                {s.texto}
              </Chip>
            ))}
          </div>
        </fieldset>
      )}
      <div className="molestia__acciones">
        <Boton
          dominio="entreno"
          tamano={tamano}
          anchoCompleto
          disabled={tipo === null || sitio === null}
          onClick={() => {
            if (tipo !== null && sitio !== null) alGuardar({ tipo, ...sitio });
          }}
        >
          {TEXTOS.guardar}
        </Boton>
        <Boton variante="texto" tamano={tamano} anchoCompleto onClick={alCancelar}>
          {TEXTOS.cancelar}
        </Boton>
      </div>
    </div>
  );
}

/** Lo que dice Tomás después de apuntar una molestia (04, petición 17, adaptada). SALUD. */
export function respuestaAMolestia(tipo: Tipo): string {
  if (tipo === 'agujetas') return TEXTOS.respuestaAgujetas;
  if (tipo === 'molestia') return TEXTOS.respuestaMolestia;
  return TEXTOS.respuestaDolor;
}
