import { useState } from 'react';
import { guardarEnArchivos } from '../../datos/archivoCopia';
import { bd } from '../../datos/bd';
import { borrarFotos, borrarTodo } from '../../datos/borrado';
import { exportarCopia } from '../../datos/copia';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { HojaInferior } from '../../ui/HojaInferior';
import { Tarjeta } from '../../ui/Tarjeta';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { BORRAR } from './textosDePerfil';
import './SeccionesDePerfil.css';

interface BorrarDatosProps {
  /** Tras borrar todo: la app vuelve a la bienvenida. Por defecto, se recarga la página. */
  alBorrarTodo?: () => void;
}

type Hoja = 'ninguna' | 'fotos' | 'todo';

/**
 * Perfil > Borrar datos. Las dos acciones piden confirmación con lo que se pierde y no se
 * pueden deshacer sin una copia (src/datos/borrado.ts). Borrar todo también borra las claves de IA.
 */
export function BorrarDatos({ alBorrarTodo = () => window.location.reload() }: BorrarDatosProps) {
  const hoy = useFechaDeHoy();
  const [hoja, setHoja] = useState<Hoja>('ninguna');
  const [ocupado, setOcupado] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  function cerrar() {
    if (!ocupado) {
      setHoja('ninguna');
      setProblema(null);
    }
  }

  async function quitarFotos() {
    setOcupado(true);
    try {
      const habia = await borrarFotos();
      setHoja('ninguna');
      setAviso(BORRAR.fotosBorradas(habia));
    } catch {
      setProblema(BORRAR.noSeBorro);
    } finally {
      setOcupado(false);
    }
  }

  async function exportarAntes() {
    setOcupado(true);
    try {
      // Con fotos: si se va a borrar todo, la copia debe poder devolverlo todo.
      const r = await exportarCopia(bd, new Date(), hoy, guardarEnArchivos, { fotos: true });
      if (r === 'demasiado-grande') {
        const sinFotos = await exportarCopia(bd, new Date(), hoy, guardarEnArchivos);
        if (sinFotos === 'copia-no-valida') setProblema(BORRAR.noSeBorro);
      } else if (r === 'copia-no-valida') setProblema(BORRAR.noSeBorro);
    } catch {
      setProblema(BORRAR.noSeBorro);
    } finally {
      setOcupado(false);
    }
  }

  async function quitarTodo() {
    setOcupado(true);
    try {
      await borrarTodo();
      alBorrarTodo();
    } catch {
      setProblema(BORRAR.noSeBorro);
      setOcupado(false);
    }
  }

  return (
    <>
      <Tarjeta titulo={BORRAR.titulo} apoyo={BORRAR.apoyo}>
        <div className="ajustes">
          <div className="ajustes__acciones">
            <Boton variante="secundario" anchoCompleto onClick={() => setHoja('fotos')}>
              {BORRAR.fotos}
            </Boton>
            <Boton variante="destructivo" anchoCompleto onClick={() => setHoja('todo')}>
              {BORRAR.todoBoton}
            </Boton>
          </div>
        </div>
      </Tarjeta>

      <HojaInferior
        abierta={hoja === 'fotos'}
        alCerrar={cerrar}
        titulo={BORRAR.fotosTitulo}
        pie={
          <div className="ajustes__acciones">
            <Boton variante="destructivo" anchoCompleto cargando={ocupado} disabled={ocupado} onClick={() => void quitarFotos()}>
              {BORRAR.borrar}
            </Boton>
            <Boton variante="texto" anchoCompleto disabled={ocupado} onClick={cerrar}>
              {BORRAR.cancelar}
            </Boton>
          </div>
        }
      >
        <div className="ajustes__hoja">
          <p className="ajustes__hoja-texto">{BORRAR.fotosTexto}</p>
          {problema !== null && (
            <p className="ajustes__problema" role="alert">
              {problema}
            </p>
          )}
        </div>
      </HojaInferior>

      <HojaInferior
        abierta={hoja === 'todo'}
        alCerrar={cerrar}
        titulo={BORRAR.todoTitulo}
        pie={
          <div className="ajustes__acciones">
            <Boton variante="secundario" anchoCompleto disabled={ocupado} onClick={() => void exportarAntes()}>
              {BORRAR.exportarAntes}
            </Boton>
            <Boton variante="destructivo" anchoCompleto cargando={ocupado} disabled={ocupado} onClick={() => void quitarTodo()}>
              {BORRAR.borrarTodo}
            </Boton>
            <Boton variante="texto" anchoCompleto disabled={ocupado} onClick={cerrar}>
              {BORRAR.cancelar}
            </Boton>
          </div>
        }
      >
        <div className="ajustes__hoja">
          <p className="ajustes__hoja-texto">{BORRAR.todoTexto}</p>
          <p className="ajustes__hoja-detalle">{BORRAR.todoDetalle}</p>
          {problema !== null && (
            <p className="ajustes__problema" role="alert">
              {problema}
            </p>
          )}
        </div>
      </HojaInferior>

      <Aviso abierto={aviso !== null} variante="informativo" texto={aviso ?? ''} alCerrar={() => setAviso(null)} />
    </>
  );
}
