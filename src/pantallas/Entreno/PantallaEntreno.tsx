import { useEffect, useMemo, useState } from 'react';
import { BarbellIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { cargarCatalogo, type CatalogoDeEjercicios } from '../../datos/ejercicios/base';
import type { AvanceDeSesion, FilaChequeo, FilaSesionEnCurso, PruebaDeNivel as PruebaGuardable } from '../../datos/entreno/esquemas';
import type { Perfil } from '../../datos/perfil';
import type { SemanaDeEntreno, Semaforo, SesionDeEntreno } from '../../motor/entreno';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { IndicadorGiratorio } from '../../ui/IndicadorGiratorio';
import { Tarjeta } from '../../ui/Tarjeta';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { AvisoCortoDeSalud } from '../Plan/AvisoDeSalud';
import { AvisoDeRevision, AvisosDeEntreno } from './AvisosDeEntreno';
import type { EntrenoDePerfil } from './entrenoDePerfil';
import {
  cargarPlan,
  descartarLaSesion,
  empezarLaSesion,
  guardarChequeoDelDia,
  guardarLaPrueba,
  guardarSemanaCambiada,
  registrarCardio,
  terminarLaSesion,
  type EntrenoConPlan,
  type PlanCargado,
} from './guardadoDeEntreno';
import { ModoSesion, type SalidaDeSesion } from './ModoSesion';
import { PlanDeEntreno } from './PlanDeEntreno';
import { PruebaDeNivel } from './PruebaDeNivel';
import { cierreDe, seriesApuntadas } from './sesionEnCurso';
import { TEXTOS, avisosSinPlan, nombreDeSesion, sesionAMediasTexto, textoSinPlan } from './textosDeEntreno';
import './Entreno.css';

type Estado =
  | { fase: 'cargando' }
  | { fase: 'error' }
  /** `carga` cuenta las lecturas: el plan se vuelve a montar con cada una. */
  | { fase: 'lista'; catalogo: CatalogoDeEjercicios; plan: PlanCargado; carga: number };

type Abierto = { tipo: 'sesion'; avance: AvanceDeSesion } | { tipo: 'prueba' } | null;

interface AvisoDePantalla {
  texto: string;
  variante: 'informativo' | 'error';
  clave: number;
}

interface PantallaEntrenoProps {
  perfil: Perfil;
  alRepetirCuestionario: () => void;
}

function sinId(fila: FilaSesionEnCurso): AvanceDeSesion {
  const { id: _id, ...avance } = fila;
  return avance;
}

/**
 * Pestaña Entrenamiento (01-identidad-y-flujos.md, 6.3). PANTALLA OCULTA: Armazon.tsx solo la
 * monta en el servidor de desarrollo hasta que el revisor científico apruebe el motor de
 * entrenamiento. Carga la base de ejercicios y lo guardado en el dispositivo, pide la semana al
 * motor (guardadoDeEntreno.ts → entrenoDePerfil.ts) y enseña el plan o por qué no lo hay. Aquí
 * no se calcula ninguna cifra. Desde aquí se abren el modo sesión y la prueba de nivel, y se
 * ofrece seguir una sesión a medias.
 */
export function PantallaEntreno({ perfil, alRepetirCuestionario }: PantallaEntrenoProps) {
  const hoy = useFechaDeHoy();
  const [intento, setIntento] = useState(0);
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' });
  const [abierto, setAbierto] = useState<Abierto>(null);
  const [aviso, setAviso] = useState<AvisoDePantalla | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vigente = true;
    let temporizador: number | undefined;
    cargarCatalogo().then(
      (catalogo) => {
        // Se deja pintar el indicador antes de componer la semana (unos ms en el PC; más en el iPhone).
        temporizador = window.setTimeout(() => {
          cargarPlan(perfil, hoy, catalogo, new Date()).then(
            (plan) => {
              if (vigente) setEstado((e) => ({ fase: 'lista', catalogo, plan, carga: e.fase === 'lista' ? e.carga + 1 : 0 }));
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
  }, [perfil, hoy, intento]);

  const recargar = (): void => setIntento((n) => n + 1);
  const avisar = (texto: string, variante: AvisoDePantalla['variante'] = 'informativo'): void =>
    setAviso((a) => ({ texto, variante, clave: (a?.clave ?? 0) + 1 }));

  const plan = estado.fase === 'lista' ? estado.plan : null;
  const entreno = plan?.entreno;
  const conPlan: EntrenoConPlan | null = entreno?.ok === true ? entreno : null;

  // TE3: con barra libre en press o sentadilla, topes de seguridad o ayudante (lo recuerda el modo sesión).
  const conBarraLibre = useMemo(() => {
    const ids = new Set<string>();
    if (conPlan === null) return ids;
    for (const e of conPlan.contexto.porId.values()) {
      if (e.material[0] === 'barra' && ['empuje-horizontal', 'empuje-vertical', 'dominante-rodilla'].includes(e.patron)) ids.add(e.id);
    }
    return ids;
  }, [conPlan]);

  const empezar = async (sesion: SesionDeEntreno, semaforo: Semaforo | undefined): Promise<void> => {
    if (ocupado) return;
    setOcupado(true);
    const r = await empezarLaSesion(sesion, hoy, new Date(), semaforo).catch(() => null);
    setOcupado(false);
    if (r?.ok === true) {
      setAbierto({ tipo: 'sesion', avance: r.valor });
      return;
    }
    if (r?.ok === false && r.motivo === 'ya-existe') {
      // Hay otra a medias (otra pestaña, otro momento): se recarga para ofrecer seguirla.
      recargar();
      return;
    }
    avisar(TEXTOS.errorGuardar, 'error');
  };

  const alSalirDeLaSesion = (como: SalidaDeSesion): void => {
    setAbierto(null);
    if (como === 'terminada') avisar(TEXTOS.sesionGuardada);
    if (como === 'descartada') avisar(TEXTOS.sesionDescartada);
    recargar();
  };

  const terminarAqui = async (fila: FilaSesionEnCurso): Promise<void> => {
    if (ocupado) return;
    setOcupado(true);
    const avance = sinId(fila);
    // Sin ninguna serie no hay sesión que contar: se descarta.
    const ok = seriesApuntadas(avance) === 0 ? await descartarLaSesion() : await terminarLaSesion(cierreDe(avance, new Date()));
    setOcupado(false);
    if (!ok) {
      avisar(TEXTOS.errorGuardar, 'error');
      return;
    }
    avisar(seriesApuntadas(avance) === 0 ? TEXTOS.sesionDescartada : TEXTOS.sesionGuardada);
    recargar();
  };

  const descartarNoValida = async (): Promise<void> => {
    if (ocupado) return;
    setOcupado(true);
    const ok = await descartarLaSesion();
    setOcupado(false);
    avisar(ok ? TEXTOS.sesionDescartada : TEXTOS.errorGuardar, ok ? 'informativo' : 'error');
    if (ok) recargar();
  };

  const guardarSemana = (semana: SemanaDeEntreno): Promise<boolean> =>
    conPlan === null ? Promise.resolve(false) : guardarSemanaCambiada({ ...conPlan, semana }, plan?.prueba?.id, new Date());

  const guardarChequeo = (fila: FilaChequeo): void => {
    if (estado.fase !== 'lista') return;
    setEstado({ ...estado, plan: { ...estado.plan, chequeo: fila } });
    void guardarChequeoDelDia(fila).then((ok) => {
      if (!ok) avisar(TEXTOS.errorGuardar, 'error');
    });
  };

  const apuntarCardio = async (sesion: SesionDeEntreno, fecha: string, minutos: number): Promise<void> => {
    const ok = await registrarCardio(sesion, fecha, new Date(), minutos);
    avisar(ok ? TEXTOS.sesionRegistrada : TEXTOS.errorGuardar, ok ? 'informativo' : 'error');
    if (ok) recargar();
  };

  const terminarPrueba = async (prueba: PruebaGuardable): Promise<boolean> => {
    const ok = await guardarLaPrueba(prueba);
    if (!ok) return false;
    setAbierto(null);
    avisar(TEXTOS.pruebaGuardada);
    recargar();
    return true;
  };

  const enCurso = plan?.enCurso;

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
          accion={<Boton onClick={recargar}>{TEXTOS.reintentar}</Boton>}
        />
      )}
      {estado.fase === 'lista' && entreno !== undefined && (
        <>
          {enCurso?.estado === 'ok' && abierto === null && (
            <Tarjeta
              className="entreno-a-medias"
              titulo={TEXTOS.sesionAMediasTitulo}
              apoyo={sesionAMediasTexto(nombreDeSesion(enCurso.sesion.sesion), seriesApuntadas(enCurso.sesion))}
            >
              <div className="entreno-a-medias__acciones">
                <Boton dominio="entreno" anchoCompleto onClick={() => setAbierto({ tipo: 'sesion', avance: sinId(enCurso.sesion) })}>
                  {TEXTOS.seguirSesion}
                </Boton>
                <Boton variante="secundario" anchoCompleto cargando={ocupado} onClick={() => void terminarAqui(enCurso.sesion)}>
                  {TEXTOS.terminarAqui}
                </Boton>
              </div>
            </Tarjeta>
          )}
          {enCurso?.estado === 'no-valida' && (
            <Tarjeta className="entreno-a-medias" titulo={TEXTOS.sesionNoValidaTitulo} apoyo={TEXTOS.sesionNoValidaTexto}>
              <div className="entreno-a-medias__acciones">
                <Boton variante="destructivo" anchoCompleto cargando={ocupado} onClick={() => void descartarNoValida()}>
                  {TEXTOS.descartar}
                </Boton>
              </div>
            </Tarjeta>
          )}
          {plan?.sinGuardar === true && (
            <AvisosDeEntreno avisos={[{ clave: 'plan-sin-guardar', titulo: TEXTOS.errorGuardar, texto: TEXTOS.planSinGuardar, seguridad: false }]} />
          )}
          {conPlan !== null && plan !== null ? (
            <PlanDeEntreno
              key={`${conPlan.bloque.fechaLunes}-${conPlan.semana.semilla}-${estado.carga}`}
              entreno={conPlan}
              catalogo={estado.catalogo}
              chequeo={plan.chequeo}
              hechas={plan.hechasEstaSemana}
              prueba={plan.prueba}
              sesionAMedias={plan.enCurso.estado !== 'ninguna'}
              alGuardarSemana={guardarSemana}
              alGuardarChequeo={guardarChequeo}
              alEmpezarSesion={(sesion, semaforo) => void empezar(sesion, semaforo)}
              alRegistrarCardio={(sesion, fecha, minutos) => void apuntarCardio(sesion, fecha, minutos)}
              alHacerPrueba={() => setAbierto({ tipo: 'prueba' })}
            />
          ) : entreno.ok ? null : (
            <SinPlan entreno={entreno} alRepetirCuestionario={alRepetirCuestionario} />
          )}
          <p className="entreno__fuente">{TEXTOS.fuente}</p>
          <AvisoCortoDeSalud />
        </>
      )}

      {abierto?.tipo === 'sesion' && conPlan !== null && (
        <ModoSesion
          avance={abierto.avance}
          materialDe={(id) => conPlan.contexto.porId.get(id)?.material[0]}
          conBarraLibre={conBarraLibre}
          alSalir={alSalirDeLaSesion}
        />
      )}
      {abierto?.tipo === 'prueba' && estado.fase === 'lista' && (
        <PruebaDeNivel perfil={perfil} hoy={hoy} catalogo={estado.catalogo} alTerminar={terminarPrueba} alSalir={() => setAbierto(null)} />
      )}

      <Aviso
        abierto={aviso !== null}
        variante={aviso?.variante ?? 'informativo'}
        texto={aviso?.texto ?? ''}
        dominio="entreno"
        clave={aviso?.clave}
        alCerrar={() => setAviso(null)}
      />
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
