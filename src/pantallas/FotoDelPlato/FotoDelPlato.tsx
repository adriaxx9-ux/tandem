import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { CameraIcon, InfoIcon, TrashIcon, WarningIcon } from '@phosphor-icons/react';
import type { AlmacenDeAjustes, AlimentoParaFoto, PropuestaDePlato } from '../../ia';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { Chip } from '../../ui/Chip';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { HojaInferior } from '../../ui/HojaInferior';
import { IndicadorGiratorio } from '../../ui/IndicadorGiratorio';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { alergiasQueChocan } from '../Dieta/registroDelDia';
import type { PropsDeFotoDelPlato } from '../Dieta/fotoDelPlato';
import { cargarAjustesDeIA, cargarIA, type ModuloDeIA } from '../Expertos/cargaDeIA';
import { alimentosDeLaPropuesta, leerGramos } from './confirmar';
import { FOTO, avisoSinIAEnLaFoto, kcalAproximadas, proteinaAproximada } from './textosDeFoto';
import './FotoDelPlato.css';

/**
 * Lo mínimo para usarla: `<FotoDelPlato catalogo alConfirmar alCerrar />`. Cumple además el
 * contrato de la pestaña Dieta (`PropsDeFotoDelPlato`, src/pantallas/Dieta/fotoDelPlato.ts),
 * así que se le puede pasar tal cual con `lazy(() => import(...))`.
 */
export type PropsDeLaFoto = Pick<PropsDeFotoDelPlato, 'catalogo' | 'alConfirmar' | 'alCerrar'> &
  Partial<Pick<PropsDeFotoDelPlato, 'abierta' | 'fecha' | 'momento' | 'alergias'>>;

type Paso =
  | { tipo: 'inicio' }
  | { tipo: 'sin-ia'; aviso: string }
  | { tipo: 'mirando' }
  | { tipo: 'propuesta'; propuesta: PropuestaDePlato }
  | { tipo: 'no-reconocido'; texto: string }
  | { tipo: 'error'; titulo?: string; texto: string };

interface Ia {
  modulo: ModuloDeIA;
  ajustes: AlmacenDeAjustes;
}

/**
 * Foto del plato (CLAUDE.md, «Foto del plato»; 04-voz-y-expertos.md, 7). La IA reconoce los
 * alimentos y estima los gramos; las calorías y los macros los calcula el código con la base
 * incluida; el usuario corrige línea a línea y confirma. Todo queda marcado «Aproximado».
 * No guarda nada: entrega los alimentos a quien la abre (la pestaña Dieta los registra).
 */
export function FotoDelPlato({ catalogo, alConfirmar, alCerrar, abierta = true, alergias = [] }: PropsDeLaFoto) {
  const hoy = useFechaDeHoy();
  const [ia, setIa] = useState<Ia | null>(null);
  const [paso, setPaso] = useState<Paso>({ tipo: 'inicio' });
  const [explicacion, setExplicacion] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!abierta) return;
    let vigente = true;
    setPaso({ tipo: 'inicio' });
    Promise.all([cargarIA(), cargarAjustesDeIA()]).then(
      async ([modulo, ajustes]) => {
        const motivo = await modulo.motivoSinIA({ ajustes, hoy });
        if (!vigente) return;
        setIa({ modulo, ajustes });
        if (motivo !== undefined) setPaso({ tipo: 'sin-ia', aviso: avisoSinIAEnLaFoto(modulo.avisoSinIA(motivo, await modulo.estadoDeGasto(ajustes, hoy))) });
      },
      () => {
        if (vigente) setPaso({ tipo: 'error', texto: FOTO.noSePudo });
      },
    );
    return () => {
      vigente = false;
    };
  }, [abierta, hoy]);

  async function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (archivo === undefined || ia === null) return;
    setPaso({ tipo: 'mirando' });
    try {
      const { modulo, ajustes } = ia;
      const imagen = await modulo.prepararImagen(archivo);
      const r = await modulo.estimarPlato({ ajustes, hoy }, imagen, catalogo);
      if (r.tipo === 'propuesta') setPaso({ tipo: 'propuesta', propuesta: r.propuesta });
      else if (r.tipo === 'no-reconocido') setPaso({ tipo: 'no-reconocido', texto: modulo.TEXTO_DE_FOTO_NO_RECONOCIDA });
      else if (r.tipo === 'sin-ia') setPaso({ tipo: 'sin-ia', aviso: avisoSinIAEnLaFoto(modulo.avisoSinIA(r.motivo, r.gasto)) });
      else {
        const activo = await modulo.proveedorActivo(ajustes);
        const aviso = modulo.textoDeError(r.error, activo?.proveedor);
        setPaso({ tipo: 'error', ...(aviso !== undefined ? { titulo: aviso.titulo } : {}), texto: aviso?.texto ?? FOTO.noSePudo });
      }
    } catch {
      setPaso({ tipo: 'error', texto: FOTO.noSePudo });
    }
  }

  function elegirFoto() {
    entrada.current?.click();
  }

  function cambiar(propuesta: PropuestaDePlato) {
    setPaso({ tipo: 'propuesta', propuesta });
  }

  function confirmar(propuesta: PropuestaDePlato) {
    alConfirmar(alimentosDeLaPropuesta(propuesta));
    alCerrar();
  }

  const propuesta = paso.tipo === 'propuesta' ? paso.propuesta : null;

  const pie =
    propuesta !== null && ia !== null ? (
      <div className="foto__botones">
        <Boton dominio="nutricion" anchoCompleto disabled={propuesta.lineas.length === 0} onClick={() => confirmar(propuesta)}>
          {FOTO.guardar}
        </Boton>
        <Boton variante="texto" anchoCompleto onClick={alCerrar}>
          {FOTO.descartar}
        </Boton>
      </div>
    ) : (
      <div className="foto__botones">
        {(paso.tipo === 'inicio' || paso.tipo === 'no-reconocido' || paso.tipo === 'error') && ia !== null && (
          <Boton dominio="nutricion" anchoCompleto icono={<CameraIcon className="icono icono--s" aria-hidden="true" />} onClick={elegirFoto}>
            {paso.tipo === 'inicio' ? FOTO.hacerFoto : FOTO.otraFoto}
          </Boton>
        )}
        <Boton variante="texto" anchoCompleto onClick={alCerrar}>
          {FOTO.aMano}
        </Boton>
      </div>
    );

  return (
    <HojaInferior abierta={abierta} alCerrar={alCerrar} titulo={FOTO.titulo} pie={pie}>
      <div className="foto" data-dominio="nutricion">
        {/* Sin `capture`: el iPhone ofrece hacer la foto o elegirla de la fototeca. */}
        <input ref={entrada} type="file" accept="image/*" className="solo-lector" tabIndex={-1} aria-hidden="true" onChange={(e) => void alElegir(e)} />

        {paso.tipo === 'inicio' && <p className="foto__texto">{ia?.modulo.TEXTO_ANTES_DE_LA_FOTO ?? ''}</p>}
        {paso.tipo === 'inicio' && ia === null && <IndicadorGiratorio etiqueta={FOTO.titulo} />}
        {paso.tipo === 'sin-ia' && (
          <p className="foto__franja" role="status">
            {paso.aviso}
          </p>
        )}
        {paso.tipo === 'mirando' && (
          <div className="foto__mirando" role="status">
            <IndicadorGiratorio etiqueta={FOTO.mirando} />
            <p className="foto__texto">{FOTO.mirando}</p>
          </div>
        )}
        {paso.tipo === 'no-reconocido' && (
          <p className="foto__franja" role="status">
            {paso.texto}
          </p>
        )}
        {paso.tipo === 'error' && (
          <div className="foto__problema" role="alert">
            {paso.titulo !== undefined && <p className="foto__problema-titulo">{paso.titulo}</p>}
            <p>{paso.texto}</p>
          </div>
        )}

        {propuesta !== null && ia !== null && (
          <Propuesta
            ia={ia.modulo}
            propuesta={propuesta}
            catalogo={catalogo}
            alergias={alergias}
            explicacion={explicacion}
            alExplicar={() => setExplicacion((v) => !v)}
            alCambiar={cambiar}
          />
        )}
      </div>
    </HojaInferior>
  );
}

interface PropuestaProps {
  ia: ModuloDeIA;
  propuesta: PropuestaDePlato;
  catalogo: PropsDeFotoDelPlato['catalogo'];
  alergias: readonly string[];
  explicacion: boolean;
  alExplicar: () => void;
  alCambiar: (p: PropuestaDePlato) => void;
}

function Propuesta({ ia, propuesta, catalogo, alergias, explicacion, alExplicar, alCambiar }: PropuestaProps) {
  return (
    <div className="foto__propuesta">
      <div className="foto__cabecera">
        <button type="button" className="foto__etiqueta" aria-expanded={explicacion} onClick={alExplicar}>
          <EtiquetaEstado variante="dominio" dominio="nutricion" icono={<InfoIcon className="icono icono--xs" aria-hidden="true" />}>
            {FOTO.aproximado}
          </EtiquetaEstado>
        </button>
        <p className="foto__total">
          <span className="solo-lector">{FOTO.total}: </span>
          {kcalAproximadas(propuesta.totales.kcal)} · {proteinaAproximada(propuesta.totales.proteinaG)}
        </p>
      </div>
      {explicacion && <p className="foto__texto">{FOTO.explicacion}</p>}

      {propuesta.lineas.length === 0 && <p className="foto__texto">{FOTO.vacia}</p>}
      <ul className="foto__lineas">
        {propuesta.lineas.map((linea, i) => (
          <Linea
            key={`${linea.nombreDeLaIA}-${i}`}
            linea={linea}
            alergias={alergiasQueChocan(alergias, linea.alimento)}
            alGramos={(gramos) => alCambiar(ia.editarLinea(propuesta, i, { gramos }))}
            alAlimento={(alimento) => alCambiar(ia.editarLinea(propuesta, i, { alimento }))}
            alQuitar={() => alCambiar(ia.quitarLinea(propuesta, i))}
          />
        ))}
      </ul>

      {propuesta.sinCasar.length > 0 && (
        <SinCasar
          catalogo={catalogo}
          sinCasar={propuesta.sinCasar}
          alAnadir={(alimento, gramos) => alCambiar(ia.anadirLinea(propuesta, alimento, gramos))}
        />
      )}
      {propuesta.descartados.length > 0 && <p className="foto__nota">{FOTO.descartados}</p>}

      <p className="foto__texto">{ia.TEXTO_BAJO_LA_FOTO}</p>
      {alergias.length > 0 && <p className="foto__nota">{FOTO.sinAlergenos}</p>}
    </div>
  );
}

interface LineaProps {
  linea: PropuestaDePlato['lineas'][number];
  alergias: readonly string[];
  alGramos: (gramos: number) => void;
  alAlimento: (alimento: AlimentoParaFoto) => void;
  alQuitar: () => void;
}

function Linea({ linea, alergias, alGramos, alAlimento, alQuitar }: LineaProps) {
  const [texto, setTexto] = useState(String(Math.round(linea.gramos)));
  useEffect(() => setTexto(String(Math.round(linea.gramos))), [linea.gramos]);
  const opciones = [linea.alimento, ...linea.alternativas.filter((a) => a.id !== linea.alimento.id)];

  function aplicarGramos() {
    const gramos = leerGramos(texto);
    if (gramos === undefined) setTexto(String(Math.round(linea.gramos)));
    else if (gramos !== linea.gramos) alGramos(gramos);
  }

  return (
    <li className="foto__linea" data-revisar={linea.revisar || undefined}>
      <div className="foto__linea-cabecera">
        {opciones.length > 1 ? (
          <label className="foto__alimento">
            <span className="solo-lector">{FOTO.alimento(linea.nombreDeLaIA)}</span>
            <select
              className="foto__selector"
              value={linea.alimento.id}
              onChange={(e) => {
                const elegido = opciones.find((a) => a.id === e.target.value);
                if (elegido !== undefined) alAlimento(elegido);
              }}
            >
              {opciones.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="foto__nombre">{linea.alimento.nombre}</p>
        )}
        <span className="foto__kcal">{kcalAproximadas(linea.aporte.kcal)}</span>
      </div>
      <div className="foto__linea-fila">
        <div className="foto__gramos">
          <CampoTexto
            rotulo={FOTO.gramos(linea.alimento.nombre)}
            rotuloOculto
            inputMode="decimal"
            valor={texto}
            alCambiar={setTexto}
            onBlur={aplicarGramos}
            onKeyDown={(e) => {
              if (e.key === 'Enter') aplicarGramos();
            }}
            dominio="nutricion"
          />
          <span className="foto__unidad" aria-hidden="true">
            g
          </span>
        </div>
        <Boton variante="icono" etiqueta={FOTO.quitar(linea.alimento.nombre)} icono={<TrashIcon className="icono icono--s" aria-hidden="true" />} onClick={alQuitar} />
      </div>
      {linea.revisar && (
        <p className="foto__aviso">
          <WarningIcon className="icono icono--xs" aria-hidden="true" /> {FOTO.revisar}
        </p>
      )}
      {alergias.length > 0 && (
        <p className="foto__aviso" role="note">
          <WarningIcon className="icono icono--xs" aria-hidden="true" /> {FOTO.alergia(alergias)}
        </p>
      )}
    </li>
  );
}

interface SinCasarProps {
  catalogo: PropsDeFotoDelPlato['catalogo'];
  sinCasar: PropuestaDePlato['sinCasar'];
  alAnadir: (alimento: AlimentoParaFoto, gramos: number) => void;
}

/** Lo que la IA vio y no está en la base: se busca a mano y se añade con los gramos estimados. */
function SinCasar({ catalogo, sinCasar, alAnadir }: SinCasarProps) {
  const [buscando, setBuscando] = useState<number | null>(null);
  const [anadidos, setAnadidos] = useState<ReadonlySet<number>>(new Set());
  const [texto, setTexto] = useState('');
  const resultados = buscando === null || texto.trim().length < 2 ? [] : catalogo.buscar(texto, { limite: 5 });
  const elegido = buscando === null ? undefined : sinCasar[buscando];

  return (
    <div className="foto__sin-casar">
      <p className="foto__nota">{FOTO.sinCasar}</p>
      <div className="foto__fichas">
        {sinCasar.map((s, i) => anadidos.has(i) ? null : (
          <Chip
            key={`${s.nombreDeLaIA}-${i}`}
            variante="seleccion"
            seleccionado={buscando === i}
            dominio="nutricion"
            onClick={() => {
              setBuscando(i);
              setTexto(s.nombreDeLaIA);
            }}
          >
            {s.nombreDeLaIA}
          </Chip>
        ))}
      </div>
      {elegido !== undefined && (
        <>
          <CampoTexto rotulo={FOTO.buscar} valor={texto} alCambiar={setTexto} dominio="nutricion" autoComplete="off" />
          <div className="foto__fichas">
            {resultados.map((a) => (
              <Chip
                key={a.id}
                dominio="nutricion"
                onClick={() => {
                  alAnadir(a, elegido.gramos);
                  setAnadidos((previos) => new Set([...previos, buscando ?? -1]));
                  setBuscando(null);
                  setTexto('');
                }}
              >
                {a.nombre}
              </Chip>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default FotoDelPlato;
