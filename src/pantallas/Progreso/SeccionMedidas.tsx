import { useEffect, useMemo, useState } from 'react';
import { RulerIcon } from '@phosphor-icons/react';
import type { FilaMedidas } from '../../datos/progreso/esquemas';
import { guardarMedidas, medidasParaElMotor } from '../../datos/progreso/medidas';
import { cambioDeMedidas, LIMITES_DE_MEDIDA_CM, MEDIDAS, validarMedidas } from '../../motor/progreso';
import type { Medida, RegistroDeMedidas } from '../../motor/progreso';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { HojaInferior } from '../../ui/HojaInferior';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearCifra } from '../../ui/formato';
import { cm, leerCifra } from './cifras';
import { errorDeMedida, T_MEDIDAS, textoDesde } from './textosDeProgreso';

type Campos = Record<Medida, string>;
const VACIOS: Campos = { cintura: '', cadera: '', pecho: '', brazo: '', muslo: '' };

function HojaMedidas({
  abierta,
  alCerrar,
  hoy,
  deHoy,
  alGuardar,
}: {
  abierta: boolean;
  alCerrar: () => void;
  hoy: string;
  /** Lo ya medido hoy: guardar de nuevo el mismo día sustituye el juego entero, así que se conserva. */
  deHoy: FilaMedidas['cm'] | undefined;
  alGuardar: () => void;
}) {
  const [campos, setCampos] = useState<Campos>(VACIOS);
  const [errores, setErrores] = useState<Partial<Record<Medida, string>>>({});
  const [general, setGeneral] = useState<string | undefined>(undefined);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!abierta) return;
    setCampos(VACIOS);
    setErrores({});
    setGeneral(undefined);
  }, [abierta]);

  async function guardar(): Promise<void> {
    const registro: RegistroDeMedidas = { fecha: hoy };
    const nuevos: Partial<Record<Medida, string>> = {};
    for (const m of MEDIDAS) {
      if (campos[m].trim() === '') continue;
      const { min, max } = LIMITES_DE_MEDIDA_CM[m];
      const leido = leerCifra(campos[m], min, max);
      if (leido.ok) registro[m] = leido.valor;
      else nuevos[m] = errorDeMedida(min, max);
    }
    // La validación de rangos es la del motor: aquí solo se traduce a mensajes.
    for (const e of validarMedidas(registro)) {
      if (e.campo !== 'fecha' && e.motivo !== 'sin-medidas') nuevos[e.campo] = errorDeMedida(LIMITES_DE_MEDIDA_CM[e.campo].min, LIMITES_DE_MEDIDA_CM[e.campo].max);
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;
    const cmGuardados = Object.fromEntries(MEDIDAS.filter((m) => registro[m] !== undefined).map((m) => [m, registro[m]]));
    if (Object.keys(cmGuardados).length === 0) {
      setGeneral(T_MEDIDAS.faltaAlguna);
      return;
    }
    setGuardando(true);
    try {
      const r = await guardarMedidas({ fecha: hoy, cm: { ...(deHoy ?? {}), ...cmGuardados } });
      if (r.ok) alGuardar();
      else setGeneral(T_MEDIDAS.faltaAlguna);
    } catch {
      setGeneral('No se ha podido guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <HojaInferior
      abierta={abierta}
      alCerrar={alCerrar}
      titulo={T_MEDIDAS.anadir}
      pie={
        <Boton anchoCompleto cargando={guardando} onClick={() => void guardar()}>
          {T_MEDIDAS.guardar}
        </Boton>
      }
    >
      <form
        className="progreso-hoja"
        onSubmit={(evento) => {
          evento.preventDefault();
          void guardar();
        }}
      >
        <p className="progreso-texto progreso-texto--apoyo">{T_MEDIDAS.ayuda}</p>
        {MEDIDAS.map((m) => (
          <CampoTexto
            key={m}
            rotulo={`${T_MEDIDAS.nombres[m]} (cm)`}
            valor={campos[m]}
            alCambiar={(valor) => {
              setCampos((previos) => ({ ...previos, [m]: valor }));
              setErrores((previos) => ({ ...previos, [m]: undefined }));
              setGeneral(undefined);
            }}
            inputMode="decimal"
            autoComplete="off"
            error={errores[m]}
          />
        ))}
        {general !== undefined && (
          <p className="progreso-error" role="alert">
            {general}
          </p>
        )}
      </form>
    </HojaInferior>
  );
}

/** Medidas: la última de cada zona y su cambio desde la primera, según el motor. */
export function SeccionMedidas({ hoy, medidas, alGuardar }: { hoy: string; medidas: readonly FilaMedidas[]; alGuardar: () => void }) {
  const [hoja, setHoja] = useState(false);
  const registros = useMemo(() => medidasParaElMotor(medidas), [medidas]);
  const cambios = useMemo(() => {
    const primera = registros[0]?.fecha;
    if (primera === undefined || primera > hoy) return null;
    const r = cambioDeMedidas(registros, primera, hoy);
    return r.ok ? r.cambios : null;
  }, [registros, hoy]);
  const ultimas = MEDIDAS.map((m) => {
    const ultimo = [...registros].reverse().find((r) => r[m] !== undefined);
    return ultimo === undefined ? null : { medida: m, cm: ultimo[m]!, fecha: ultimo.fecha };
  }).filter((x): x is { medida: Medida; cm: number; fecha: string } => x !== null);

  return (
    <section className="progreso-seccion" aria-labelledby="progreso-medidas">
      <h2 id="progreso-medidas" className="progreso__titulo">
        {T_MEDIDAS.titulo}
      </h2>
      <Tarjeta>
        {ultimas.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<RulerIcon className="icono icono--l" aria-hidden="true" />}
            titulo={T_MEDIDAS.vacioTitulo}
            texto={T_MEDIDAS.vacioTexto}
          />
        ) : (
          <div className="progreso-filas">
            {ultimas.map(({ medida, cm: valor }) => {
              const cambio = cambios?.[medida];
              return (
                <div key={medida} className="progreso-fila">
                  <span className="progreso-fila__rotulo">{T_MEDIDAS.nombres[medida]}</span>
                  <span className="progreso-fila__valor">
                    {cm(valor)} cm
                    {cambio !== undefined && (
                      <span className="progreso-fila__apoyo">
                        {cambio.dentroDelMargen ? T_MEDIDAS.dentroDelMargen : `${formatearCifra(cambio.cambioCm, 1, true)} cm ${textoDesde(cambio.inicial.fecha)}`}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        <Boton variante="secundario" anchoCompleto onClick={() => setHoja(true)}>
          {T_MEDIDAS.anadir}
        </Boton>
      </Tarjeta>
      <HojaMedidas
        abierta={hoja}
        alCerrar={() => setHoja(false)}
        hoy={hoy}
        deHoy={medidas.find((m) => m.fecha === hoy)?.cm}
        alGuardar={() => {
          setHoja(false);
          alGuardar();
        }}
      />
    </section>
  );
}
