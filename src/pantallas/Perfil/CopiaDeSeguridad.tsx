import { useCallback, useEffect, useState } from 'react';
import { elegirArchivoDeCopia, guardarEnArchivos } from '../../datos/archivoCopia';
import { bd, leerAjuste } from '../../datos/bd';
import {
  AJUSTE_ULTIMA_COPIA,
  diasDesdeUltimaCopia,
  exportarCopia,
  importarCopia,
  leerCopia,
  tocaHacerCopia,
} from '../../datos/copia';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { fechaLocalDeHoy, formatearFecha } from '../../ui/fecha';
import { HojaInferior } from '../../ui/HojaInferior';
import { Interruptor } from '../../ui/Interruptor';
import { Tarjeta } from '../../ui/Tarjeta';
import {
  ARCHIVO_NO_VALIDO,
  COPIA_DEMASIADO_GRANDE,
  COPIA_NO_VALIDA,
  COPIA_SIN_PERFIL,
  NO_SE_PUDO_GUARDAR,
  NO_SE_PUDO_RESTAURAR,
  problemaDe,
  type Problema,
} from './textosDeCopia';
import { COPIA } from './textosDePerfil';
import './CopiaDeSeguridad.css';

interface CopiaDeSeguridadProps {
  /** Se llama después de restaurar una copia, para que la app vuelva a leer lo guardado. */
  alRestaurar: () => void;
}

/** Copia elegida y validada, a la espera de que el usuario confirme que quiere restaurarla. */
interface CopiaPendiente {
  texto: string;
  fecha: string;
}

type Tarea = 'ninguna' | 'exportando' | 'eligiendo' | 'restaurando';

/**
 * Bloque de copia de seguridad de la pantalla Perfil: fecha de la última copia,
 * exportar y restaurar. Los cálculos y la validación los hace `src/datos/copia.ts`.
 */
export function CopiaDeSeguridad({ alRestaurar }: CopiaDeSeguridadProps) {
  const [ultima, setUltima] = useState<string | undefined>(undefined);
  const [cargada, setCargada] = useState(false);
  const [tarea, setTarea] = useState<Tarea>('ninguna');
  const [pendiente, setPendiente] = useState<CopiaPendiente | null>(null);
  const [problema, setProblema] = useState<Problema | null>(null);
  const [recienGuardada, setRecienGuardada] = useState(false);
  const [avisoRestaurada, setAvisoRestaurada] = useState(false);
  const [conFotos, setConFotos] = useState(false);

  const leerUltima = useCallback(async () => {
    const valor = await leerAjuste(AJUSTE_ULTIMA_COPIA);
    setUltima(typeof valor === 'string' ? valor : undefined);
    setCargada(true);
  }, []);

  useEffect(() => {
    void leerUltima();
  }, [leerUltima]);

  const hoy = fechaLocalDeHoy();
  const dias = diasDesdeUltimaCopia(ultima, hoy);
  const toca = cargada && tocaHacerCopia(ultima, hoy);
  const ocupado = tarea !== 'ninguna';

  async function exportar() {
    setProblema(null);
    setRecienGuardada(false);
    setTarea('exportando');
    try {
      const resultado = await exportarCopia(bd, new Date(), hoy, guardarEnArchivos, { fotos: conFotos });
      if (resultado === 'guardada') {
        setRecienGuardada(true);
        await leerUltima();
      } else if (resultado === 'demasiado-grande') {
        setProblema(COPIA_DEMASIADO_GRANDE);
      } else if (resultado === 'copia-no-valida') {
        setProblema(COPIA_NO_VALIDA);
      }
    } catch {
      setProblema(NO_SE_PUDO_GUARDAR);
    } finally {
      setTarea('ninguna');
    }
  }

  async function elegir() {
    setProblema(null);
    setRecienGuardada(false);
    setTarea('eligiendo');
    try {
      const archivo = await elegirArchivoDeCopia();
      if (!archivo.ok) {
        if (archivo.motivo !== 'cancelado') setProblema(ARCHIVO_NO_VALIDO);
        return;
      }
      const lectura = leerCopia(archivo.texto);
      if (!lectura.ok) {
        setProblema(problemaDe(lectura.motivo));
        return;
      }
      // Una copia sin perfil borraría el que hay: no se restaura, igual que en la bienvenida.
      if (lectura.copia.datos.perfil === null) {
        setProblema(COPIA_SIN_PERFIL);
        return;
      }
      setPendiente({ texto: archivo.texto, fecha: lectura.copia.creada.slice(0, 10) });
    } finally {
      setTarea('ninguna');
    }
  }

  async function restaurar() {
    if (!pendiente) return;
    setTarea('restaurando');
    try {
      const lectura = await importarCopia(bd, pendiente.texto);
      setPendiente(null);
      if (!lectura.ok) {
        setProblema(problemaDe(lectura.motivo));
        return;
      }
      await leerUltima();
      setAvisoRestaurada(true);
      alRestaurar();
    } catch {
      // La restauración va en una sola transacción: si falla, no se ha cambiado nada.
      // El archivo ya estaba validado: el fallo no es suyo.
      setPendiente(null);
      setProblema(NO_SE_PUDO_RESTAURAR);
    } finally {
      setTarea('ninguna');
    }
  }

  let titulo = 'Copia de seguridad';
  let apoyo = 'Tus datos solo están en este iPhone. Una copia en Archivos te permite recuperarlos.';
  if (cargada && ultima === undefined) {
    titulo = 'Aún no tienes copia de seguridad';
    apoyo = 'Todo lo que registras vive solo en este iPhone. Guardar una copia en Archivos lleva un momento.';
  } else if (toca && dias !== undefined) {
    titulo = 'Toca guardar una copia';
    apoyo = `Hace ${dias} días de la última. Tus datos solo están en este iPhone: si lo pierdes o borras la app, se van con él.`;
  }

  return (
    <>
      <div id="copia-de-seguridad">
      <Tarjeta titulo={titulo} apoyo={apoyo}>
        <div className="copia">
          {ultima !== undefined && dias !== undefined && (
            <p className="copia__ultima">Última copia: {formatearFecha(ultima)}</p>
          )}

          {recienGuardada && (
            <p className="copia__nota" role="status">
              Copia guardada. Si puedes, déjala en iCloud Drive para tenerla fuera del iPhone.
            </p>
          )}

          {problema && (
            <div className="copia__problema" role="alert">
              <p className="copia__problema-titulo">{problema.titulo}</p>
              <p className="copia__problema-cuerpo">{problema.cuerpo}</p>
            </div>
          )}

          <Interruptor etiqueta={COPIA.conFotos} descripcion={COPIA.conFotosAyuda} activado={conFotos} alCambiar={setConFotos} desactivado={ocupado} />

          <div className="copia__acciones">
            <Boton
              variante={toca ? 'principal' : 'secundario'}
              anchoCompleto
              cargando={tarea === 'exportando'}
              disabled={ocupado}
              onClick={() => void exportar()}
            >
              Guardar copia
            </Boton>
            <Boton
              variante="secundario"
              anchoCompleto
              cargando={tarea === 'eligiendo'}
              disabled={ocupado}
              onClick={() => void elegir()}
            >
              {problema === ARCHIVO_NO_VALIDO ? 'Elegir otro archivo' : 'Restaurar copia'}
            </Boton>
          </div>
        </div>
      </Tarjeta>
      </div>

      <HojaInferior
        abierta={pendiente !== null}
        alCerrar={() => {
          if (tarea !== 'restaurando') setPendiente(null);
        }}
        titulo="¿Restaurar esta copia?"
        pie={
          <div className="copia__acciones">
            <Boton anchoCompleto cargando={tarea === 'restaurando'} onClick={() => void restaurar()}>
              Restaurar copia
            </Boton>
            <Boton
              variante="texto"
              anchoCompleto
              disabled={tarea === 'restaurando'}
              onClick={() => setPendiente(null)}
            >
              Cancelar
            </Boton>
          </div>
        }
      >
        <p className="copia__confirmacion">
          {pendiente ? `Es del ${formatearFecha(pendiente.fecha)}. ` : ''}
          Sustituirá todos los datos que hay ahora en este iPhone.
        </p>
        <p className="copia__confirmacion">{COPIA.restaurarDetalle}</p>
      </HojaInferior>

      <Aviso
        abierto={avisoRestaurada}
        variante="informativo"
        texto="Copia restaurada"
        alCerrar={() => setAvisoRestaurada(false)}
      />
    </>
  );
}
