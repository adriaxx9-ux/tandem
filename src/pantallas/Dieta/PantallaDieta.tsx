import { useEffect, useState } from 'react';
import { BowlFoodIcon, WarningCircleIcon, WarningIcon } from '@phosphor-icons/react';
import { cargarCatalogo, type CatalogoDeAlimentos } from '../../datos/alimentos/base';
import type { Perfil } from '../../datos/perfil';
import { Boton } from '../../ui/Boton';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { IndicadorGiratorio } from '../../ui/IndicadorGiratorio';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { AvisoCortoDeSalud } from '../Plan/AvisoDeSalud';
import { AvisosDeTextos } from './AvisosDeTextos';
import { dietaDePerfil, type DietaDePerfil } from './dietaDePerfil';
import { PlanDeDieta } from './PlanDeDieta';
import {
  TEXTOS,
  TEXTO_DATOS_FUERA_DE_RANGO,
  textoSinDieta,
  textoSinPlanBase,
  type TextoSinDieta,
} from './textosDeDieta';
import './Dieta.css';

type Estado =
  | { fase: 'cargando' }
  | { fase: 'error' }
  | { fase: 'lista'; catalogo: CatalogoDeAlimentos; dieta: DietaDePerfil };

interface PantallaDietaProps {
  perfil: Perfil;
  alRepetirCuestionario: () => void;
}

/**
 * Pestaña Dieta (01-identidad-y-flujos.md, 6.2). PANTALLA OCULTA: Armazon.tsx solo la monta en
 * el servidor de desarrollo hasta que el revisor científico apruebe el motor de dietas.
 * Carga el catálogo, pide el plan al motor (a través de dietaDePerfil.ts) y enseña el plan o
 * por qué no lo hay. Aquí no se calcula ninguna cifra.
 */
export function PantallaDieta({ perfil, alRepetirCuestionario }: PantallaDietaProps) {
  const hoy = useFechaDeHoy();
  const [intento, setIntento] = useState(0);
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' });

  useEffect(() => {
    let vigente = true;
    let temporizador: number | undefined;
    setEstado({ fase: 'cargando' });
    cargarCatalogo().then(
      (catalogo) => {
        // Se deja pintar el indicador antes de componer el mes (unos 50 ms en el PC; más en el iPhone).
        temporizador = window.setTimeout(() => {
          if (vigente) setEstado({ fase: 'lista', catalogo, dieta: dietaDePerfil(perfil, hoy, catalogo) });
        }, 0);
      },
      () => {
        if (vigente) setEstado({ fase: 'error' });
      },
    );
    return () => {
      vigente = false;
      window.clearTimeout(temporizador);
    };
  }, [perfil, hoy, intento]);

  return (
    <div className="dieta">
      <AvisoDeRevision />
      {estado.fase === 'cargando' && (
        <div className="dieta-carga" role="status">
          <IndicadorGiratorio />
          <span>{TEXTOS.cargando}</span>
        </div>
      )}
      {estado.fase === 'error' && (
        <EstadoVacio
          icono={<WarningCircleIcon className="icono icono--l" aria-hidden="true" />}
          titulo={TEXTOS.errorTitulo}
          texto={TEXTOS.errorTexto}
          accion={<Boton onClick={() => setIntento((n) => n + 1)}>{TEXTOS.reintentar}</Boton>}
        />
      )}
      {estado.fase === 'lista' && (
        <>
          {estado.dieta.ok ? (
            <PlanDeDieta key={estado.dieta.inicio} dieta={estado.dieta} catalogo={estado.catalogo} />
          ) : (
            <SinDieta dieta={estado.dieta} alRepetirCuestionario={alRepetirCuestionario} />
          )}
          <p className="dieta__fuente">{TEXTOS.fuente}</p>
          <AvisoCortoDeSalud />
        </>
      )}
    </div>
  );
}

/** Aviso fijo arriba: el motor de dietas está pendiente de revisión científica. */
function AvisoDeRevision() {
  return (
    <div className="dieta-revision" role="note" data-dominio="peligro">
      <WarningIcon className="icono icono--s dieta-revision__icono" weight="bold" aria-hidden="true" />
      <div className="dieta-revision__texto">
        <strong>{TEXTOS.revisionTitulo}</strong>
        <span>{TEXTOS.revisionTexto}</span>
      </div>
    </div>
  );
}

function textoDe(dieta: Exclude<DietaDePerfil, { ok: true }>): TextoSinDieta {
  if (dieta.causa === 'datos-fuera-de-rango') return TEXTO_DATOS_FUERA_DE_RANGO;
  if (dieta.causa === 'plan-base') return textoSinPlanBase(dieta.motivo);
  return textoSinDieta(dieta.motivo, dieta.hueco, dieta.culpables);
}

function SinDieta({
  dieta,
  alRepetirCuestionario,
}: {
  dieta: Exclude<DietaDePerfil, { ok: true }>;
  alRepetirCuestionario: () => void;
}) {
  const texto = textoDe(dieta);
  return (
    <section className="dieta-sin-plan" aria-labelledby="dieta-sin-plan-titulo">
      <BowlFoodIcon className="icono icono--l dieta-sin-plan__icono" aria-hidden="true" />
      <h2 id="dieta-sin-plan-titulo" className="dieta-sin-plan__titulo">
        {texto.titulo}
      </h2>
      {texto.parrafos.map((parrafo) => (
        <p key={parrafo} className="dieta-sin-plan__texto">
          {parrafo}
        </p>
      ))}
      {dieta.causa === 'dieta' && <AvisosDeTextos textos={dieta.sinCoincidencia} />}
      <div className="dieta-sin-plan__accion">
        <Boton variante="secundario" anchoCompleto onClick={alRepetirCuestionario}>
          {TEXTOS.repetirCuestionario}
        </Boton>
      </div>
    </section>
  );
}
