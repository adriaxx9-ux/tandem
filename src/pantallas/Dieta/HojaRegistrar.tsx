import { lazy, Suspense, useMemo, useState } from 'react';
import { m } from 'motion/react';
import { BarcodeIcon, CameraIcon, CheckIcon, MagnifyingGlassIcon, TrashIcon, WarningIcon } from '@phosphor-icons/react';
import type { CatalogoDeAlimentos } from '../../datos/alimentos/base';
import type { AlimentoPropio, FilaAlimentoPropio } from '../../datos/dieta/esquemas';
import type { AlimentoComido, ComidaRegistrada, FilaComidaRegistrada } from '../../datos/registro/esquemas';
import { aporteDe } from '../../datos/registro/totalesDelDia';
import type { DiaDeDieta } from '../../motor/dieta';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { Chip } from '../../ui/Chip';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { HojaInferior } from '../../ui/HojaInferior';
import { IndicadorGiratorio } from '../../ui/IndicadorGiratorio';
import { formatearCifra } from '../../ui/formato';
import { usePulsacion } from '../../ui/movimiento';
import { ElegirGramos } from './ElegirGramos';
import type { FotoDelPlato } from './fotoDelPlato';
import {
  alergiasDeOpcion,
  alimentoComidoDe,
  aporteDeLaBandeja,
  bandejaDelPlan,
  buscarAlimentos,
  nombreDeOpcion,
  racionesDeOpcion,
  registroDeBandeja,
  registroDeComida,
  registroHecha,
  registroSaltada,
  type DestinoDelRegistro,
  type OpcionDeAlimento,
  type OrigenDeLaBandeja,
} from './registroDelDia';
import { NOMBRE_DEL_MOMENTO, TEXTOS_DEL_REGISTRO as R, nombreDelDestino, textoDeAlergiaQueChoca } from './textosDeDieta';

// El escáner (y con él src/escaner) solo se descarga al pulsar «Escanear código».
const PanelEscaner = lazy(() => import('./PanelEscaner'));

/** Con qué se abre la hoja: la comida a la que va y, si se corrige, el registro. */
export interface AperturaDelRegistro {
  destino: number | 'extra';
  editando: FilaComidaRegistrada | null;
}

interface HojaRegistrarProps {
  abierta: boolean;
  alCerrar: () => void;
  apertura: AperturaDelRegistro;
  fecha: string;
  hoy: string;
  /** El día tal como se enseña (con el reajuste, si se aceptó). */
  dia: DiaDeDieta;
  delDia: readonly FilaComidaRegistrada[];
  catalogo: CatalogoDeAlimentos;
  propios: readonly FilaAlimentoPropio[];
  alergias: readonly string[];
  fotoDelPlato?: FotoDelPlato | undefined;
  guardando: boolean;
  alGuardar: (registro: ComidaRegistrada, editando: FilaComidaRegistrada | null) => void;
  alBorrar: (registro: FilaComidaRegistrada) => void;
  alGuardarPropio: (entrada: AlimentoPropio) => Promise<FilaAlimentoPropio | null>;
}

type Modo = 'inicio' | 'buscar' | 'escaner' | 'foto';

function origenDe(registro: FilaComidaRegistrada | null): OrigenDeLaBandeja {
  if (registro === null) return 'libre';
  if (registro.fuente === 'foto-ia') return 'foto';
  return registro.estado === 'segun-plan' || registro.estado === 'con-cambios' ? 'plan' : 'libre';
}

/**
 * «Registrar comida» (01-identidad-y-flujos.md, 7.3): la comida del plan va elegida; «Como en
 * el plan» de un toque, partir del plan y cambiar cantidades, buscar, escanear o (cuando exista)
 * la foto del plato. Lo elegido se junta en «Esta comida» y se guarda con «Guardar comida».
 * Las calorías las calcula la capa de datos; aquí solo se escriben.
 */
export function HojaRegistrar(props: HojaRegistrarProps) {
  const { abierta, alCerrar, apertura, fecha, hoy, dia, delDia, catalogo, propios, alergias, fotoDelPlato: Foto, guardando } = props;
  const editando = apertura.editando;
  const [destino, setDestino] = useState<number | 'extra'>(apertura.destino);
  const [bandeja, setBandeja] = useState<AlimentoComido[]>(() => (editando ? [...editando.alimentos] : []));
  const [origen, setOrigen] = useState<OrigenDeLaBandeja>(() => origenDe(editando));
  const [modo, setModo] = useState<Modo>('inicio');
  const [texto, setTexto] = useState('');
  const [elegido, setElegido] = useState<OpcionDeAlimento | null>(null);
  const [corrigiendo, setCorrigiendo] = useState<number | null>(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [sinAlimento, setSinAlimento] = useState(false);

  const comida = destino === 'extra' ? undefined : dia.comidas[destino];
  const destinoDelRegistro: DestinoDelRegistro | null = destino === 'extra' ? 'extra' : comida ? { indice: destino, comida } : null;
  const pendientes = dia.comidas.flatMap((c, i) => (registroDeComida(dia, delDia, i) === undefined ? [{ indice: i, comida: c }] : []));
  const resultados = useMemo(() => buscarAlimentos(texto, catalogo, propios), [texto, catalogo, propios]);
  const total = aporteDeLaBandeja(bandeja);
  const aproximada = origen === 'foto' || bandeja.some((a) => a.aproximado === true);

  const anadir = (alimento: AlimentoComido) => {
    // Si se partió del plan, la comida queda «con cambios»; si no, «fuera del plan» (registroDeBandeja).
    setBandeja([...bandeja, alimento]);
    setElegido(null);
    setTexto('');
    setModo('inicio');
  };

  const guardar = () => {
    if (destinoDelRegistro === null || bandeja.length === 0) return;
    props.alGuardar(registroDeBandeja(fecha, destinoDelRegistro, bandeja, origen), editando);
  };

  const pie = (
    <Boton variante="principal" dominio="nutricion" anchoCompleto disabled={bandeja.length === 0} cargando={guardando} onClick={guardar}>
      {R.guardarComida}
    </Boton>
  );

  return (
    <HojaInferior abierta={abierta} alCerrar={alCerrar} titulo={editando ? nombreDelDestino(editando.momento) : R.registrarComida} pie={pie}>
      <div className="dieta-hoja">
        {!editando && (
          <div className="dieta-registro__destinos" role="group" aria-label={R.queComida}>
            <p className="dieta-hoja__subtitulo">{R.queComida}</p>
            <div className="dieta-registro__chips">
              {pendientes.map(({ indice, comida: c }) => (
                <Chip key={indice} variante="seleccion" dominio="nutricion" seleccionado={destino === indice} onClick={() => setDestino(indice)}>
                  {NOMBRE_DEL_MOMENTO[c.momento]}
                </Chip>
              ))}
              <Chip variante="seleccion" dominio="nutricion" seleccionado={destino === 'extra'} onClick={() => setDestino('extra')}>
                {R.fueraDeLasComidas}
              </Chip>
            </div>
          </div>
        )}

        {!editando && comida && destino !== 'extra' && bandeja.length === 0 && modo === 'inicio' && (
          <div className="dieta-registro__plan">
            <p className="dieta-registro__plan-texto">
              <span>{NOMBRE_DEL_MOMENTO[comida.momento]} del plan</span>
              <Cifra valor={comida.totales.kcal} nivel="fila" unidad="kcal" contar={false} />
            </p>
            <Boton
              variante="principal"
              dominio="nutricion"
              anchoCompleto
              cargando={guardando}
              icono={<CheckIcon className="icono icono--s" weight="bold" aria-hidden="true" />}
              onClick={() => {
                const registro = registroHecha(fecha, destino, comida, catalogo);
                if (registro === null) setSinAlimento(true);
                else props.alGuardar(registro, null);
              }}
            >
              {R.comoEnElPlan}
            </Boton>
            <div className="dieta-registro__fila-botones">
              <Boton
                variante="secundario"
                dominio="nutricion"
                onClick={() => {
                  const desdeElPlan = bandejaDelPlan(comida, catalogo);
                  if (desdeElPlan === null) {
                    setSinAlimento(true);
                    return;
                  }
                  setBandeja(desdeElPlan);
                  setOrigen('plan');
                }}
              >
                {R.partirDelPlan}
              </Boton>
              <Boton variante="texto" onClick={() => props.alGuardar(registroSaltada(fecha, destino, comida.momento), null)}>
                {R.laHeSaltado}
              </Boton>
            </div>
            {sinAlimento && <p className="dieta-hoja__intro">{R.avisoNoGuardado}.</p>}
          </div>
        )}

        <div className="dieta-registro__modos" role="group" aria-label="Añadir alimentos">
          <Chip variante="accion" dominio="nutricion" icono={<MagnifyingGlassIcon className="icono icono--s" aria-hidden="true" />} onClick={() => setModo('buscar')}>
            {R.buscarAlimento}
          </Chip>
          <Chip variante="accion" dominio="nutricion" icono={<BarcodeIcon className="icono icono--s" aria-hidden="true" />} onClick={() => setModo('escaner')}>
            {R.escanearCodigo}
          </Chip>
          {Foto && (
            <Chip variante="accion" dominio="nutricion" icono={<CameraIcon className="icono icono--s" aria-hidden="true" />} onClick={() => setModo('foto')}>
              {R.fotoDelPlato}
            </Chip>
          )}
        </div>

        {modo === 'buscar' && (
          <div className="dieta-registro__buscar">
            <CampoTexto
              rotulo={R.buscarRotulo}
              valor={texto}
              alCambiar={(valor) => {
                setTexto(valor);
                setElegido(null);
              }}
              ayuda={R.buscarAyuda}
              dominio="nutricion"
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              maxLength={60}
            />
            {elegido ? (
              <AlimentoElegido opcion={elegido} alergias={alergias} alAnadir={(gramos) => anadir(alimentoComidoDe(elegido, gramos))} />
            ) : (
              texto.trim() !== '' &&
              (resultados.length === 0 ? (
                <p className="dieta-hoja__intro">{R.sinResultados}</p>
              ) : (
                <ul className="dieta-opciones" aria-label="Resultados">
                  {resultados.map((opcion) => (
                    <li key={opcion.tipo === 'base' ? opcion.alimento.id : `propio-${opcion.fila.id}`}>
                      <Resultado opcion={opcion} alergias={alergias} alElegir={() => setElegido(opcion)} />
                    </li>
                  ))}
                </ul>
              ))
            )}
          </div>
        )}

        {modo === 'escaner' && (
          <Suspense fallback={<Cargando />}>
            <PanelEscaner hoy={hoy} alergias={alergias} alGuardarPropio={props.alGuardarPropio} alAnadir={anadir} alBuscarPorNombre={() => setModo('buscar')} />
          </Suspense>
        )}

        {modo === 'foto' && Foto && (
          <Suspense fallback={<Cargando />}>
            <Foto
              abierta
              alCerrar={() => setModo('inicio')}
              fecha={fecha}
              momento={comida?.momento ?? null}
              catalogo={catalogo}
              alergias={alergias}
              alConfirmar={(alimentos) => {
                setBandeja([...bandeja, ...alimentos.map((a) => ({ ...a, aproximado: true as const }))]);
                setOrigen('foto');
                setModo('inicio');
              }}
            />
          </Suspense>
        )}

        <section className="dieta-registro__bandeja" aria-labelledby="dieta-bandeja-titulo">
          <div className="dieta-comida__cabecera">
            <h3 id="dieta-bandeja-titulo" className="dieta-hoja__subtitulo">
              {R.estaComida} · {nombreDelDestino(comida?.momento ?? null)}
            </h3>
            {aproximada && <EtiquetaEstado variante="neutra">{R.aproximado}</EtiquetaEstado>}
            {bandeja.length > 0 && (
              <span className="dieta-comida__kcal">
                <Cifra valor={total.kcal} nivel="fila" unidad="kcal" contar={false} aproximado={aproximada} />
              </span>
            )}
          </div>
          {origen === 'foto' && <p className="dieta-hoja__intro">{R.fotoAproximada}</p>}
          {bandeja.length === 0 ? (
            <p className="dieta-hoja__intro">{R.bandejaVacia}</p>
          ) : (
            <ul className="dieta-alimentos" aria-label={R.estaComida}>
              {bandeja.map((a, i) => (
                <li key={`${i}-${a.alimentoId}`}>
                  {corrigiendo === i ? (
                    <div className="dieta-registro__corregir">
                      <p className="dieta-alimento__nombre">{a.nombre}</p>
                      <ElegirGramos
                        raciones={a.origen === 'base' ? (catalogo.porId(a.alimentoId)?.raciones ?? []) : []}
                        gramosIniciales={a.gramos}
                        kcalDe={(gramos) => aporteDe({ ...a, gramos }).kcal}
                        aproximado={a.aproximado === true}
                        textoDelBoton={R.anadir}
                        alAnadir={(gramos) => {
                          setBandeja(bandeja.map((x, k) => (k === i ? { ...x, gramos } : x)));
                          setCorrigiendo(null);
                        }}
                      />
                    </div>
                  ) : (
                    <FilaDeLaBandeja
                      alimento={a}
                      alCorregir={() => setCorrigiendo(i)}
                      alQuitar={() => {
                        setBandeja(bandeja.filter((_, k) => k !== i));
                        setCorrigiendo(null);
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {editando && (
          <div className="dieta-registro__borrar">
            {confirmarBorrado ? (
              <>
                <p className="dieta-hoja__intro" role="alert">
                  {R.confirmarBorrado}
                </p>
                <div className="dieta-registro__fila-botones">
                  <Boton variante="destructivo" cargando={guardando} onClick={() => props.alBorrar(editando)}>
                    {R.borrar}
                  </Boton>
                  <Boton variante="texto" onClick={() => setConfirmarBorrado(false)}>
                    {R.cancelar}
                  </Boton>
                </div>
              </>
            ) : (
              <Boton variante="texto" icono={<TrashIcon className="icono icono--s" aria-hidden="true" />} onClick={() => setConfirmarBorrado(true)}>
                {R.borrarRegistro}
              </Boton>
            )}
          </div>
        )}
      </div>
    </HojaInferior>
  );
}

function Cargando() {
  return (
    <div className="dieta-carga" role="status">
      <IndicadorGiratorio />
    </div>
  );
}

function AvisoDeAlergia({ alergias }: { alergias: readonly string[] }) {
  if (alergias.length === 0) return null;
  return (
    <p className="dieta-aviso" data-dominio="peligro" role="alert">
      <WarningIcon className="icono icono--s dieta-aviso__icono" weight="bold" aria-hidden="true" />
      <span className="dieta-aviso__texto">{textoDeAlergiaQueChoca(alergias)}</span>
    </p>
  );
}

function AlimentoElegido({ opcion, alergias, alAnadir }: { opcion: OpcionDeAlimento; alergias: readonly string[]; alAnadir: (gramos: number) => void }) {
  const choca = alergiasDeOpcion(alergias, opcion);
  return (
    <div className="dieta-registro__elegido">
      <p className="dieta-alimento__nombre">{nombreDeOpcion(opcion)}</p>
      <AvisoDeAlergia alergias={choca} />
      <ElegirGramos
        raciones={racionesDeOpcion(opcion)}
        kcalDe={(gramos) => aporteDe(alimentoComidoDe(opcion, gramos)).kcal}
        aproximado={opcion.tipo === 'propio' && opcion.fila.aproximado}
        alAnadir={alAnadir}
      />
    </div>
  );
}

function Resultado({ opcion, alergias, alElegir }: { opcion: OpcionDeAlimento; alergias: readonly string[]; alElegir: () => void }) {
  const pulsacion = usePulsacion<HTMLButtonElement>('tarjeta');
  const nombre = nombreDeOpcion(opcion);
  const kcal = opcion.tipo === 'base' ? opcion.alimento.kcal : opcion.fila.por100g.kcal;
  const choca = alergiasDeOpcion(alergias, opcion).length > 0;
  return (
    <m.button {...pulsacion} type="button" className="dieta-alimento dieta-alimento--opcion" onClick={alElegir} aria-label={`${nombre}, ${formatearCifra(kcal)} kilocalorías por 100 gramos${choca ? ', puede chocar con tus alergias' : ''}`}>
      <span className="dieta-alimento__textos">
        <span className="dieta-alimento__nombre">{nombre}</span>
        <span className="dieta-alimento__estado">
          {formatearCifra(kcal)}&nbsp;kcal por 100&nbsp;g{opcion.tipo === 'propio' ? ` · ${R.escaneado}` : ''}
        </span>
      </span>
      {choca && <WarningIcon className="icono icono--s dieta-registro__alerta" weight="bold" aria-hidden="true" />}
    </m.button>
  );
}

function FilaDeLaBandeja({ alimento, alCorregir, alQuitar }: { alimento: AlimentoComido; alCorregir: () => void; alQuitar: () => void }) {
  const pulsacion = usePulsacion<HTMLButtonElement>('tarjeta');
  const gramos = formatearCifra(alimento.gramos, alimento.gramos % 1 === 0 ? 0 : 1);
  return (
    <div className="dieta-registro__fila">
      <m.button {...pulsacion} type="button" className="dieta-alimento" onClick={alCorregir} aria-label={`Cambiar los gramos de ${alimento.nombre}, ahora ${gramos} g`}>
        <span className="dieta-alimento__textos">
          <span className="dieta-alimento__nombre">{alimento.nombre}</span>
        </span>
        <Cifra valor={alimento.gramos} nivel="fila" unidad="g" contar={false} decimales={alimento.gramos % 1 === 0 ? 0 : 1} aproximado={alimento.aproximado === true} />
      </m.button>
      <Boton variante="icono" etiqueta={`${R.quitar} ${alimento.nombre}`} icono={<TrashIcon className="icono icono--s" aria-hidden="true" />} onClick={alQuitar} />
    </div>
  );
}
