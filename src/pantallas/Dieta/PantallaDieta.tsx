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
import { claveDeAlergia, type DietaDePerfil } from './dietaDePerfil';
import type { FotoDelPlato } from './fotoDelPlato';
import { abrirPlanDeDieta, type PlanAbierto } from './planGuardado';
import { PlanDeDieta } from './PlanDeDieta';
import {
  TEXTOS,
  TEXTO_DATOS_FUERA_DE_RANGO,
  TEXTO_PLAN_NO_VALIDO,
  TEXTO_PLAN_POCO_VARIADO,
  botonConfirmarAlergias,
  textoAlergiasSinReconocer,
  textoSinDieta,
  textoSinPlanBase,
  type TextoSinDieta,
} from './textosDeDieta';
import './Dieta.css';

type Estado =
  | { fase: 'cargando' }
  | { fase: 'error' }
  | { fase: 'lista'; catalogo: CatalogoDeAlimentos; dieta: PlanAbierto };

interface PantallaDietaProps {
  perfil: Perfil;
  alRepetirCuestionario: () => void;
  /**
   * Foto del plato (la hará la capa de IA; contrato en fotoDelPlato.ts). Sin ella, el botón
   * «Foto del plato» no aparece al registrar.
   */
  fotoDelPlato?: FotoDelPlato | undefined;
}

/**
 * Pestaña Dieta (01-identidad-y-flujos.md, 6.2). PANTALLA OCULTA: Armazon.tsx solo la monta en
 * el servidor de desarrollo hasta que el revisor científico apruebe el motor de dietas.
 * Carga el catálogo y el plan guardado (o genera uno y lo guarda: planGuardado.ts) y enseña el
 * plan con el registro del día, o por qué no hay plan. Aquí no se calcula ninguna cifra.
 */
export function PantallaDieta({ perfil, alRepetirCuestionario, fotoDelPlato }: PantallaDietaProps) {
  const hoy = useFechaDeHoy();
  const [intento, setIntento] = useState(0);
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' });
  // D1: alergias escritas a mano que el usuario confirma que no son un alimento. Por ahora
  // solo viven en memoria: al cerrar la app se vuelve a preguntar.
  const [confirmadas, setConfirmadas] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    let vigente = true;
    let temporizador: number | undefined;
    // Cada cambio del perfil (alergias, dieta, gustos, objetivo) se comprueba contra el plan
    // guardado: si no encaja, se genera otro y se guarda. Nunca se enseña un plan hecho con
    // otras restricciones (D3).
    setEstado({ fase: 'cargando' });
    cargarCatalogo().then(
      (catalogo) => {
        // Si la pantalla ya se ha desmontado (o React la monta dos veces en desarrollo), no se
        // abre ni se guarda nada desde aquí.
        if (!vigente) return;
        // Se deja pintar el indicador antes de componer el mes (unos 50 ms en el PC; más en el iPhone).
        temporizador = window.setTimeout(() => {
          if (!vigente) return;
          abrirPlanDeDieta(perfil, hoy, catalogo, { alergiasConfirmadas: confirmadas, ahora: new Date() }).then(
            (dieta) => {
              if (vigente) setEstado({ fase: 'lista', catalogo, dieta });
            },
            () => {
              if (vigente) setEstado({ fase: 'error' });
            },
          );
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
  }, [perfil, hoy, intento, confirmadas]);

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
            <PlanDeDieta
              key={`${estado.dieta.inicio}|${estado.dieta.plan.semilla}|${hoy}|${JSON.stringify(perfil)}`}
              dieta={estado.dieta}
              catalogo={estado.catalogo}
              hoy={hoy}
              alergias={perfil.comida.alergias}
              fotoDelPlato={fotoDelPlato}
            />
          ) : estado.dieta.causa === 'alergias-sin-reconocer' ? (
            <RevisarAlergias
              textos={estado.dieta.textos}
              alRepetirCuestionario={alRepetirCuestionario}
              alConfirmar={(textos) => setConfirmadas(new Set([...confirmadas, ...textos.map(claveDeAlergia)]))}
            />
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

type SinPlan = Exclude<DietaDePerfil, { ok: true } | { causa: 'alergias-sin-reconocer' }>;

function textoDe(dieta: SinPlan): TextoSinDieta {
  if (dieta.causa === 'datos-fuera-de-rango') return TEXTO_DATOS_FUERA_DE_RANGO;
  if (dieta.causa === 'plan-base') return textoSinPlanBase(dieta.motivo);
  // Poca variedad no es un fallo de la app: se explica como «faltan alimentos» (D10).
  if (dieta.causa === 'plan-no-valido') return dieta.fallo === 'poca-variedad' ? TEXTO_PLAN_POCO_VARIADO : TEXTO_PLAN_NO_VALIDO;
  return textoSinDieta(dieta.motivo, dieta.hueco, dieta.culpables);
}

/**
 * D1: alguna alergia escrita a mano no coincide con ningún alimento. No hay menús hasta que
 * el usuario la corrija en el cuestionario o confirme que no es un alimento.
 */
function RevisarAlergias({
  textos,
  alRepetirCuestionario,
  alConfirmar,
}: {
  textos: string[];
  alRepetirCuestionario: () => void;
  alConfirmar: (textos: string[]) => void;
}) {
  const texto = textoAlergiasSinReconocer(textos);
  return (
    <section className="dieta-sin-plan" aria-labelledby="dieta-alergias-titulo" data-dominio="peligro">
      <WarningIcon className="icono icono--l dieta-sin-plan__icono" weight="bold" aria-hidden="true" />
      <h2 id="dieta-alergias-titulo" className="dieta-sin-plan__titulo">
        {texto.titulo}
      </h2>
      {texto.parrafos.map((parrafo) => (
        <p key={parrafo} className="dieta-sin-plan__texto">
          {parrafo}
        </p>
      ))}
      <div className="dieta-sin-plan__acciones">
        <Boton anchoCompleto onClick={alRepetirCuestionario}>
          {TEXTOS.corregirAlergias}
        </Boton>
        <Boton variante="secundario" anchoCompleto onClick={() => alConfirmar(textos)}>
          {botonConfirmarAlergias(textos)}
        </Boton>
      </div>
      <p className="dieta-sin-plan__texto">{TEXTOS.notaConfirmacion}</p>
    </section>
  );
}

function SinDieta({ dieta, alRepetirCuestionario }: { dieta: SinPlan; alRepetirCuestionario: () => void }) {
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
