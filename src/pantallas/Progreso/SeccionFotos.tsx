import { useEffect, useMemo, useRef, useState } from 'react';
import { CameraIcon } from '@phosphor-icons/react';
import type { FilaFoto } from '../../datos/progreso/esquemas';
import { borrarFoto, guardarFoto, leerImagenDeFoto } from '../../datos/progreso/fotos';
import { Boton } from '../../ui/Boton';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { HojaInferior } from '../../ui/HojaInferior';
import { SelectorSegmentado } from '../../ui/SelectorSegmentado';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearFecha } from '../../ui/fecha';
import { prepararFoto } from './imagen';
import { T, T_FOTOS } from './textosDeProgreso';

type Vista = 'frente' | 'perfil' | 'espalda';
const VISTAS: readonly { valor: Vista; etiqueta: string }[] = [
  { valor: 'frente', etiqueta: T_FOTOS.vistas.frente },
  { valor: 'perfil', etiqueta: T_FOTOS.vistas.perfil },
  { valor: 'espalda', etiqueta: T_FOTOS.vistas.espalda },
];

function nombreDeFoto(f: Pick<FilaFoto, 'fecha' | 'vista'>): string {
  return `${formatearFecha(f.fecha)} · ${T_FOTOS.vistas[f.vista]}`;
}

/** Direcciones temporales de las miniaturas; se liberan al dejar de usarlas. */
function useMiniaturas(fotos: readonly FilaFoto[]): Map<number, string> {
  const urls = useMemo(() => {
    const mapa = new Map<number, string>();
    for (const f of fotos) {
      if (f.miniatura !== undefined) mapa.set(f.id, URL.createObjectURL(new Blob([f.miniatura], { type: 'image/jpeg' })));
    }
    return mapa;
  }, [fotos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  return urls;
}

/** La imagen grande de una foto, leída de la base solo cuando se enseña. */
function useImagen(id: number | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (id === null) {
      setUrl(null);
      return;
    }
    let vigente = true;
    let creada: string | null = null;
    void leerImagenDeFoto(id).then((leida) => {
      if (!vigente || leida === null) return;
      creada = URL.createObjectURL(new Blob([leida.imagen], { type: leida.tipo }));
      setUrl(creada);
    });
    return () => {
      vigente = false;
      if (creada !== null) URL.revokeObjectURL(creada);
    };
  }, [id]);
  return url;
}

function ImagenDeFoto({ foto, rotulo }: { foto: FilaFoto; rotulo: string }) {
  const url = useImagen(foto.id);
  return (
    <figure className="progreso-foto">
      <div className="progreso-foto__marco" style={{ aspectRatio: `${foto.ancho} / ${foto.alto}` }}>
        {url !== null && <img className="progreso-foto__imagen" src={url} alt={`${rotulo}: ${nombreDeFoto(foto)}`} />}
      </div>
      <figcaption className="progreso-foto__pie">
        <span className="progreso-foto__rotulo">{rotulo}</span> {nombreDeFoto(foto)}
      </figcaption>
    </figure>
  );
}

interface SeccionFotosProps {
  hoy: string;
  fotos: readonly FilaFoto[];
  /** Tras guardar o borrar: la pantalla vuelve a leer y avisa. */
  alCambiar: (aviso: string) => void;
  alFallar: (aviso: string) => void;
}

/**
 * Fotos de progreso: se reducen y se recodifican antes de guardarlas (sin ubicación), se ven en
 * miniatura y se comparan dos fechas una junto a otra. No salen del dispositivo.
 */
export function SeccionFotos({ hoy, fotos, alCambiar, alFallar }: SeccionFotosProps) {
  const [hojaNueva, setHojaNueva] = useState(false);
  const [vista, setVista] = useState<Vista>('frente');
  const [guardando, setGuardando] = useState(false);
  const [abierta, setAbierta] = useState<FilaFoto | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const selector = useRef<HTMLInputElement>(null);
  const miniaturas = useMiniaturas(fotos);
  const ordenadas = useMemo(() => [...fotos].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id), [fotos]);
  const [antesId, setAntesId] = useState<number | null>(null);
  const [despuesId, setDespuesId] = useState<number | null>(null);
  const antes = ordenadas.find((f) => f.id === antesId) ?? ordenadas[0] ?? null;
  const despues = ordenadas.find((f) => f.id === despuesId) ?? ordenadas[ordenadas.length - 1] ?? null;

  async function alElegir(archivo: File | undefined): Promise<void> {
    if (archivo === undefined) return;
    setGuardando(true);
    try {
      const preparada = await prepararFoto(archivo);
      const r = await guardarFoto({ fecha: hoy, vista, ...preparada }, new Date());
      if (!r.ok) throw new Error(r.motivo);
      setHojaNueva(false);
      alCambiar(T_FOTOS.guardada);
    } catch {
      alFallar(T_FOTOS.noSePudo);
    } finally {
      setGuardando(false);
      if (selector.current) selector.current.value = '';
    }
  }

  async function borrar(): Promise<void> {
    if (abierta === null) return;
    const r = await borrarFoto(abierta.id);
    setConfirmar(false);
    setAbierta(null);
    if (r.ok) alCambiar(T.borrado);
    else alFallar(T.noSePudoGuardar);
  }

  return (
    <section className="progreso-seccion" aria-labelledby="progreso-fotos">
      <h2 id="progreso-fotos" className="progreso__titulo">
        {T_FOTOS.titulo}
      </h2>
      <Tarjeta>
        {ordenadas.length === 0 ? (
          <EstadoVacio compacto icono={<CameraIcon className="icono icono--l" aria-hidden="true" />} titulo={T_FOTOS.vacioTitulo} texto={T_FOTOS.vacioTexto} />
        ) : (
          <>
            <ul className="progreso-galeria" aria-label={T_FOTOS.titulo}>
              {ordenadas.map((f) => (
                <li key={f.id}>
                  <button type="button" className="progreso-galeria__boton" onClick={() => setAbierta(f)} aria-label={`${T_FOTOS.verFoto}: ${nombreDeFoto(f)}`}>
                    {miniaturas.has(f.id) && <img className="progreso-galeria__imagen" src={miniaturas.get(f.id)} alt="" />}
                  </button>
                </li>
              ))}
            </ul>
            <p className="progreso-texto progreso-texto--apoyo">{T_FOTOS.privacidad}</p>
          </>
        )}
        <Boton variante="secundario" anchoCompleto onClick={() => setHojaNueva(true)}>
          {T_FOTOS.anadir}
        </Boton>
      </Tarjeta>

      {ordenadas.length >= 2 && antes !== null && despues !== null && (
        <Tarjeta titulo={T_FOTOS.comparar}>
          <div className="progreso-comparar__selectores">
            {(
              [
                [T_FOTOS.antes, antes, setAntesId],
                [T_FOTOS.despues, despues, setDespuesId],
              ] as const
            ).map(([rotulo, elegida, fijar]) => (
              <label key={rotulo} className="progreso-selector">
                <span className="progreso-selector__rotulo">{rotulo}</span>
                <select className="progreso-selector__campo" value={elegida.id} onChange={(e) => fijar(Number(e.target.value))}>
                  {ordenadas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {nombreDeFoto(f)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="progreso-comparar">
            <ImagenDeFoto foto={antes} rotulo={T_FOTOS.antes} />
            <ImagenDeFoto foto={despues} rotulo={T_FOTOS.despues} />
          </div>
        </Tarjeta>
      )}

      <HojaInferior
        abierta={hojaNueva}
        alCerrar={() => setHojaNueva(false)}
        titulo={T_FOTOS.anadir}
        pie={
          <Boton anchoCompleto cargando={guardando} onClick={() => selector.current?.click()}>
            {T_FOTOS.elegir}
          </Boton>
        }
      >
        <div className="progreso-hoja">
          <SelectorSegmentado opciones={VISTAS} valor={vista} alCambiar={setVista} etiqueta={T_FOTOS.vista} />
          <p className="progreso-texto progreso-texto--apoyo">{T_FOTOS.privacidad}</p>
          <input
            ref={selector}
            className="solo-lector"
            type="file"
            accept="image/*"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => void alElegir(e.target.files?.[0])}
          />
        </div>
      </HojaInferior>

      <HojaInferior
        abierta={abierta !== null}
        alCerrar={() => {
          setAbierta(null);
          setConfirmar(false);
        }}
        titulo={abierta === null ? T_FOTOS.titulo : nombreDeFoto(abierta)}
        pie={
          confirmar ? (
            <div className="progreso-acciones">
              <Boton variante="destructivo" anchoCompleto onClick={() => void borrar()}>
                {T.borrar}
              </Boton>
              <Boton variante="texto" anchoCompleto onClick={() => setConfirmar(false)}>
                {T.cancelar}
              </Boton>
            </div>
          ) : (
            <Boton variante="destructivo" anchoCompleto onClick={() => setConfirmar(true)}>
              {T_FOTOS.borrarFoto}
            </Boton>
          )
        }
      >
        {abierta !== null && (
          <div className="progreso-hoja">
            <ImagenDeFoto foto={abierta} rotulo={T_FOTOS.titulo} />
            {confirmar && (
              <div role="alert">
                <p className="progreso-texto progreso-texto--fuerte">{T_FOTOS.borrarTitulo}</p>
                <p className="progreso-texto">{T.borrarTexto}</p>
              </div>
            )}
          </div>
        )}
      </HojaInferior>
    </section>
  );
}
