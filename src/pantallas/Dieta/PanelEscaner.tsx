/**
 * Escáner de códigos dentro de «Registrar comida». Se descarga con `import()` solo al abrirlo
 * (HojaRegistrar.tsx): con él viene todo `src/escaner` (y el lector, que el propio escáner
 * descarga aún más tarde, al encender la cámara).
 *
 * Enseña SIEMPRE los alérgenos del producto, avisa si choca con las alergias del perfil, pide
 * los gramos y guarda el producto como alimento propio antes de ponerlo en la bandeja. La
 * atribución de Open Food Facts se ve junto a cualquier dato que venga de allí.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowCounterClockwiseIcon, MagnifyingGlassIcon, PencilSimpleIcon, WarningIcon } from '@phosphor-icons/react';
import type { AlimentoPropio, FilaAlimentoPropio } from '../../datos/dieta/esquemas';
import type { AlimentoComido } from '../../datos/registro/esquemas';
import { alimentoPropioComido } from '../../datos/dieta/alimentosPropios';
import { aporteDe } from '../../datos/registro/totalesDelDia';
import {
  ATRIBUCION_DE_OPEN_FOOD_FACTS,
  AlergenosDelProducto,
  EscanerDeCodigos,
  NOMBRE_DE_DATO,
  TEXTOS_DE_ESCANER,
  buscarProducto,
  type InformacionDeAlergenos,
  type ResultadoDeBusqueda,
} from '../../escaner';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { IndicadorGiratorio } from '../../ui/IndicadorGiratorio';
import { ElegirGramos } from './ElegirGramos';
import {
  alergenosAGuardar,
  alergiasDelProducto,
  alimentoPropioDelEscaneado,
  leerEtiqueta,
  type CampoDeEtiqueta,
  type EtiquetaEscrita,
} from './escanerDeDieta';
import { TEXTOS_DEL_REGISTRO as R, TEXTO_ALERGIAS_SIN_SABER, textoDeAlergiaQueChoca } from './textosDeDieta';

export interface PanelEscanerProps {
  hoy: string;
  alergias: readonly string[];
  /** Guarda el producto como alimento propio; `null` si no se ha podido. */
  alGuardarPropio: (entrada: AlimentoPropio) => Promise<FilaAlimentoPropio | null>;
  /** Lo que se ha comido del producto, ya con sus gramos: va a la bandeja. */
  alAnadir: (alimento: AlimentoComido) => void;
  alBuscarPorNombre: () => void;
}

type Paso =
  | { paso: 'leyendo' }
  | { paso: 'buscando'; codigo: string }
  | { paso: 'resultado'; codigo: string; resultado: ResultadoDeBusqueda }
  | { paso: 'a-mano'; codigo: string; alergenos?: InformacionDeAlergenos | undefined; nombre?: string | undefined; marca?: string | undefined }
  | { paso: 'gramos'; fila: FilaAlimentoPropio; alergenos?: InformacionDeAlergenos | undefined };

/**
 * Lo que el perfil debe saber de sus alergias ante este producto. Con alergias en el perfil, ningún
 * producto escaneado se queda sin aviso (C2 bis del revisor, apartado 24 de docs/referencias.md).
 */
function AvisoDeAlergias({ alergias, nombre, marca, alergenos }: { alergias: readonly string[]; nombre?: string | undefined; marca?: string | undefined; alergenos: InformacionDeAlergenos }) {
  const r = alergiasDelProducto(alergias, { nombre, marca, alergenos });
  if (r.estado === 'sin-alergias') return null;
  return (
    <p className="dieta-aviso" data-dominio="peligro" role="alert">
      <WarningIcon className="icono icono--s dieta-aviso__icono" weight="bold" aria-hidden="true" />
      <span className="dieta-aviso__texto">{r.estado === 'choca' ? textoDeAlergiaQueChoca(r.alergias) : TEXTO_ALERGIAS_SIN_SABER}</span>
    </p>
  );
}

/** Atribución de Open Food Facts (ODbL). Con datos de un producto, también de dónde salen. */
function Atribucion({ conOrigen = false }: { conOrigen?: boolean }) {
  return (
    <div className="dieta-escaner__atribucion">
      {conOrigen && <p>{TEXTOS_DE_ESCANER.origenDeLosDatos}</p>}
      <p>{ATRIBUCION_DE_OPEN_FOOD_FACTS}</p>
    </div>
  );
}

const SIN_ALERGENOS_CONOCIDOS: InformacionDeAlergenos = { estado: 'sin-datos', contiene: [], trazas: [], otros: [] };

export default function PanelEscaner({ hoy, alergias, alGuardarPropio, alAnadir, alBuscarPorNombre }: PanelEscanerProps) {
  const [paso, setPaso] = useState<Paso>({ paso: 'leyendo' });
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const busqueda = useRef<AbortController | null>(null);

  // Al cerrar el panel, se cancela la consulta en curso.
  useEffect(() => () => busqueda.current?.abort(), []);

  const buscar = (codigo: string) => {
    busqueda.current?.abort();
    const control = new AbortController();
    busqueda.current = control;
    setPaso({ paso: 'buscando', codigo });
    void buscarProducto(codigo, { senal: control.signal }).then((resultado) => {
      if (control.signal.aborted) return;
      setPaso({ paso: 'resultado', codigo, resultado });
    });
  };

  const guardarYPedirGramos = async (entrada: AlimentoPropio, alergenos: InformacionDeAlergenos | undefined) => {
    setGuardando(true);
    setFallo(false);
    const fila = await alGuardarPropio(entrada);
    setGuardando(false);
    if (fila === null) {
      setFallo(true);
      return;
    }
    setPaso({ paso: 'gramos', fila, alergenos });
  };

  const otroCodigo = (
    <Boton variante="texto" tamano="compacto" icono={<ArrowCounterClockwiseIcon className="icono icono--s" aria-hidden="true" />} onClick={() => setPaso({ paso: 'leyendo' })}>
      {R.leerOtro}
    </Boton>
  );
  const errorAlGuardar = fallo && (
    <p className="dieta-aviso" data-dominio="peligro" role="alert">
      <span className="dieta-aviso__texto">{R.productoNoGuardado}</span>
    </p>
  );

  if (paso.paso === 'leyendo') {
    return (
      <div className="dieta-escaner">
        <EscanerDeCodigos dominio="nutricion" alLeer={(codigo) => buscar(codigo)} />
        <Atribucion />
      </div>
    );
  }

  if (paso.paso === 'buscando') {
    return (
      <div className="dieta-escaner dieta-carga" role="status">
        <IndicadorGiratorio />
        <span>{TEXTOS_DE_ESCANER.busqueda.buscando}</span>
      </div>
    );
  }

  if (paso.paso === 'gramos') {
    const { fila } = paso;
    return (
      <div className="dieta-escaner">
        <FichaDelProducto nombre={fila.nombre} marca={fila.marca} kcal={fila.por100g.kcal} aproximado={fila.aproximado} />
        <AlergenosDelProducto alergenos={paso.alergenos ?? SIN_ALERGENOS_CONOCIDOS} />
        <AvisoDeAlergias alergias={alergias} nombre={fila.nombre} marca={fila.marca} alergenos={paso.alergenos ?? SIN_ALERGENOS_CONOCIDOS} />
        <ElegirGramos
          raciones={fila.raciones}
          kcalDe={(gramos) => aporteDe(alimentoPropioComido(fila, gramos)).kcal}
          aproximado={fila.aproximado}
          alAnadir={(gramos) => alAnadir(alimentoPropioComido(fila, gramos))}
        />
        {fila.origen === 'open-food-facts' && <Atribucion conOrigen />}
        {otroCodigo}
      </div>
    );
  }

  if (paso.paso === 'a-mano') {
    return (
      <div className="dieta-escaner">
        <AlergenosDelProducto alergenos={paso.alergenos ?? SIN_ALERGENOS_CONOCIDOS} />
        <AvisoDeAlergias alergias={alergias} nombre={paso.nombre} marca={paso.marca} alergenos={paso.alergenos ?? SIN_ALERGENOS_CONOCIDOS} />
        <FormularioDeEtiqueta
          nombreInicial={paso.nombre ?? ''}
          guardando={guardando}
          alGuardar={(escrita, marcarErrores) => {
            const leida = leerEtiqueta(escrita, { hoy, codigoDeBarras: paso.codigo, marca: paso.marca, alergenos: alergenosAGuardar(paso.alergenos) });
            if (!leida.ok) {
              marcarErrores(leida.errores);
              return;
            }
            void guardarYPedirGramos(leida.alimento, paso.alergenos);
          }}
        />
        {errorAlGuardar}
        {otroCodigo}
      </div>
    );
  }

  const { resultado, codigo } = paso;
  const aMano = (extra: Omit<Extract<Paso, { paso: 'a-mano' }>, 'paso' | 'codigo'> = {}) => (
    <Boton variante="secundario" dominio="nutricion" anchoCompleto icono={<PencilSimpleIcon className="icono icono--s" aria-hidden="true" />} onClick={() => setPaso({ paso: 'a-mano', codigo, ...extra })}>
      {R.anadirAMano}
    </Boton>
  );

  if (resultado.estado === 'completo') {
    const { alimento, alergenos, avisos } = resultado;
    return (
      <div className="dieta-escaner">
        <FichaDelProducto nombre={alimento.nombre} marca={alimento.marca} kcal={alimento.por100g.kcal} aproximado={alimento.aproximado} base={resultado.base} />
        <AlergenosDelProducto alergenos={alergenos} />
        <AvisoDeAlergias alergias={alergias} nombre={alimento.nombre} marca={alimento.marca} alergenos={alergenos} />
        {avisos.map((aviso) => (
          <p key={aviso} className="dieta__nota">
            {TEXTOS_DE_ESCANER.avisos[aviso]}
          </p>
        ))}
        <Boton variante="principal" dominio="nutricion" anchoCompleto cargando={guardando} onClick={() => void guardarYPedirGramos(alimentoPropioDelEscaneado(alimento, hoy), alergenos)}>
          {R.anadir}
        </Boton>
        {errorAlGuardar}
        <Atribucion conOrigen />
        {otroCodigo}
      </div>
    );
  }

  if (resultado.estado === 'incompleto') {
    return (
      <div className="dieta-escaner">
        {resultado.nombre && <FichaDelProducto nombre={resultado.nombre} marca={resultado.marca} />}
        <AlergenosDelProducto alergenos={resultado.alergenos} />
        <AvisoDeAlergias alergias={alergias} nombre={resultado.nombre} marca={resultado.marca} alergenos={resultado.alergenos} />
        <p className="dieta-hoja__intro">
          {resultado.cifrasImposibles ? TEXTOS_DE_ESCANER.cifrasImposibles : TEXTOS_DE_ESCANER.incompleto}{' '}
          {resultado.faltan.length > 0 && `Falta: ${resultado.faltan.map((d) => NOMBRE_DE_DATO[d]).join(', ')}.`}
        </p>
        {aMano({ alergenos: resultado.alergenos, nombre: resultado.nombre, marca: resultado.marca })}
        <Atribucion conOrigen />
        {otroCodigo}
      </div>
    );
  }

  const textoDelFallo =
    resultado.estado === 'codigo-no-valido' ? TEXTOS_DE_ESCANER.errorDeCodigo[resultado.motivo] : TEXTOS_DE_ESCANER.busqueda[resultado.estado];
  const sePuedeAMano = resultado.estado === 'no-encontrado' || resultado.estado === 'respuesta-no-valida';
  const sePuedeReintentar = resultado.estado === 'sin-conexion' || resultado.estado === 'limite' || resultado.estado === 'error-del-servicio';
  return (
    <div className="dieta-escaner">
      <p className="dieta-hoja__intro" role="status">
        {textoDelFallo}
      </p>
      {sePuedeReintentar && (
        <Boton variante="secundario" dominio="nutricion" anchoCompleto onClick={() => buscar(codigo)}>
          {TEXTOS_DE_ESCANER.reintentar}
        </Boton>
      )}
      {sePuedeAMano && aMano()}
      <Boton variante="secundario" anchoCompleto icono={<MagnifyingGlassIcon className="icono icono--s" aria-hidden="true" />} onClick={alBuscarPorNombre}>
        {R.buscarAlimento}
      </Boton>
      {otroCodigo}
    </div>
  );
}

function FichaDelProducto({ nombre, marca, kcal, aproximado = false, base = 'g' }: { nombre: string; marca?: string | undefined; kcal?: number; aproximado?: boolean; base?: 'g' | 'ml' }) {
  return (
    <div className="dieta-escaner__ficha">
      <p className="dieta-escaner__nombre">
        <span className="dieta-alimento__nombre">{nombre}</span>
        {marca && <span className="dieta-alimento__estado">{marca}</span>}
      </p>
      {kcal !== undefined && (
        <span className="dieta-escaner__kcal">
          <Cifra valor={kcal} nivel="fila" unidad={`kcal / 100 ${base}`} contar={false} aproximado={aproximado} />
          {aproximado && <EtiquetaEstado variante="neutra">{R.aproximado}</EtiquetaEstado>}
        </span>
      )}
    </div>
  );
}

const CAMPOS: readonly { campo: CampoDeEtiqueta; rotulo: string; numerico: boolean }[] = [
  { campo: 'nombre', rotulo: R.nombreDelProducto, numerico: false },
  { campo: 'kcal', rotulo: R.kcalPor100, numerico: true },
  { campo: 'proteina', rotulo: R.proteinaPor100, numerico: true },
  { campo: 'grasa', rotulo: R.grasaPor100, numerico: true },
  { campo: 'carbohidratos', rotulo: R.carbohidratosPor100, numerico: true },
];

type ErroresDeEtiqueta = Partial<Record<CampoDeEtiqueta, keyof typeof R.errorEtiqueta>>;

/** «Añadir a mano»: las cifras del envase, por 100 g. Las comprueba `leerEtiqueta`. */
function FormularioDeEtiqueta({
  nombreInicial,
  guardando,
  alGuardar,
}: {
  nombreInicial: string;
  guardando: boolean;
  alGuardar: (escrita: EtiquetaEscrita, marcarErrores: (errores: ErroresDeEtiqueta) => void) => void;
}) {
  const [escrita, setEscrita] = useState<EtiquetaEscrita>({ nombre: nombreInicial, kcal: '', proteina: '', grasa: '', carbohidratos: '' });
  const [errores, setErrores] = useState<ErroresDeEtiqueta>({});
  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    setErrores({});
    alGuardar(escrita, setErrores);
  };
  return (
    <form className="dieta-escaner__formulario" onSubmit={enviar} noValidate aria-label={R.datosDelEnvase}>
      <p className="dieta-hoja__subtitulo">{R.datosDelEnvase}</p>
      {CAMPOS.map(({ campo, rotulo, numerico }) => {
        const error = errores[campo];
        return (
          <CampoTexto
            key={campo}
            rotulo={rotulo}
            valor={escrita[campo]}
            alCambiar={(valor) => {
              setEscrita({ ...escrita, [campo]: valor });
              setErrores({ ...errores, [campo]: undefined });
            }}
            error={error === undefined ? undefined : R.errorEtiqueta[error]}
            dominio="nutricion"
            autoComplete="off"
            {...(numerico ? { inputMode: 'decimal' as const, maxLength: 6 } : { maxLength: 120 })}
          />
        );
      })}
      <Boton type="submit" variante="principal" dominio="nutricion" anchoCompleto cargando={guardando}>
        {R.guardarProducto}
      </Boton>
    </form>
  );
}
