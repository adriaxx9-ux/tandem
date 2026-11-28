import { useEffect, useState } from 'react';
import { BarbellIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { cargarCatalogo, type CatalogoDeEjercicios } from '../../datos/ejercicios/base';
import type { Perfil } from '../../datos/perfil';
import { Boton } from '../../ui/Boton';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { IndicadorGiratorio } from '../../ui/IndicadorGiratorio';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { AvisoCortoDeSalud } from '../Plan/AvisoDeSalud';
import { AvisoDeRevision, AvisosDeEntreno } from './AvisosDeEntreno';
import { entrenoDePerfil, type EntrenoDePerfil } from './entrenoDePerfil';
import { PlanDeEntreno } from './PlanDeEntreno';
import { TEXTOS, avisosSinPlan, textoSinPlan } from './textosDeEntreno';
import './Entreno.css';

type Estado =
  | { fase: 'cargando' }
  | { fase: 'error' }
  | { fase: 'lista'; catalogo: CatalogoDeEjercicios; entreno: EntrenoDePerfil };

interface PantallaEntrenoProps {
  perfil: Perfil;
  alRepetirCuestionario: () => void;
}

/**
 * Pestaña Entrenamiento (01-identidad-y-flujos.md, 6.3). PANTALLA OCULTA: Armazon.tsx solo la
 * monta en el servidor de desarrollo hasta que el revisor científico apruebe el motor de
 * entrenamiento. Carga la base de ejercicios, pide la semana al motor (a través de
 * entrenoDePerfil.ts) y enseña el plan o por qué no lo hay. Aquí no se calcula ninguna cifra.
 */
export function PantallaEntreno({ perfil, alRepetirCuestionario }: PantallaEntrenoProps) {
  const hoy = useFechaDeHoy();
  const [intento, setIntento] = useState(0);
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' });

  useEffect(() => {
    let vigente = true;
    let temporizador: number | undefined;
    setEstado({ fase: 'cargando' });
    cargarCatalogo().then(
      (catalogo) => {
        // Se deja pintar el indicador antes de componer la semana (unos ms en el PC; más en el iPhone).
        temporizador = window.setTimeout(() => {
          if (vigente) setEstado({ fase: 'lista', catalogo, entreno: entrenoDePerfil(perfil, hoy, catalogo) });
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
    <div className="entreno">
      <AvisoDeRevision titulo={TEXTOS.revisionTitulo} texto={TEXTOS.revisionTexto} />
      {estado.fase === 'cargando' && (
        <div className="entreno-carga" role="status">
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
          {estado.entreno.ok ? (
            <PlanDeEntreno
              key={`${estado.entreno.bloque.fechaLunes}-${estado.entreno.semana.semilla}`}
              entreno={estado.entreno}
              catalogo={estado.catalogo}
            />
          ) : (
            <SinPlan entreno={estado.entreno} alRepetirCuestionario={alRepetirCuestionario} />
          )}
          <p className="entreno__fuente">{TEXTOS.fuente}</p>
          <AvisoCortoDeSalud />
        </>
      )}
    </div>
  );
}

function SinPlan({
  entreno,
  alRepetirCuestionario,
}: {
  entreno: Extract<EntrenoDePerfil, { ok: false }>;
  alRepetirCuestionario: () => void;
}) {
  const texto = textoSinPlan(entreno.motivo, entreno.limitacionesDeProfesional);
  // Con «requiere profesional» no se habla de material: el motivo es otro.
  const avisos = entreno.motivo === 'requiere-profesional' ? [] : avisosSinPlan(entreno.sinReconocer);
  return (
    <section className="entreno-sin-plan" aria-labelledby="entreno-sin-plan-titulo">
      <BarbellIcon className="icono icono--l entreno-sin-plan__icono" aria-hidden="true" />
      <h2 id="entreno-sin-plan-titulo" className="entreno-sin-plan__titulo">
        {texto.titulo}
      </h2>
      {texto.parrafos.map((parrafo) => (
        <p key={parrafo} className="entreno-sin-plan__texto">
          {parrafo}
        </p>
      ))}
      <AvisosDeEntreno avisos={avisos} />
      <div className="entreno-sin-plan__accion">
        <Boton variante="secundario" anchoCompleto onClick={alRepetirCuestionario}>
          {TEXTOS.repetirCuestionario}
        </Boton>
      </div>
    </section>
  );
}
