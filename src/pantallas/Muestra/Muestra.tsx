import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import { XIcon } from '@phosphor-icons/react';
import { AvatarPerfil } from '../../ui/AvatarPerfil';
import { Aviso } from '../../ui/Aviso';
import { BarraNavegacion } from '../../ui/BarraNavegacion';
import type { Pestana } from '../../ui/BarraNavegacion';
import { Boton } from '../../ui/Boton';
import { Cabecera } from '../../ui/Cabecera';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { FondoDeHoja } from '../../ui/HojaInferior';
import { useMovimiento } from '../../ui/movimiento';
import { AvisoInstalacion } from './AvisoInstalacion';
import { ContadorFotogramas } from './ContadorFotogramas';
import { Controles } from './Controles';
import { ContextoDeMuestra } from './contexto';
import type { DatosAviso } from './contexto';
import { SeccionAnimaciones } from './SeccionAnimaciones';
import { SeccionColor } from './SeccionColor';
import { SeccionComponentes } from './SeccionComponentes';
import { SeccionExpertos } from './SeccionExpertos';
import { SeccionIdentidad } from './SeccionIdentidad';
import { SeccionSonidos } from './SeccionSonidos';
import { SeccionTipografia } from './SeccionTipografia';
import './Muestra.css';

/**
 * Página de muestra del sistema de diseño, para juzgar el carácter visual y de
 * movimiento. Se abre desde Perfil. No es una pantalla de la app: todas sus
 * cifras son datos de ejemplo.
 */
export function Muestra({ alVolver }: { alVolver?: () => void }) {
  const mov = useMovimiento();
  const [pestana, setPestana] = useState<Pestana>('hoy');
  const [aviso, setAviso] = useState<(DatosAviso & { clave: number }) | null>(null);
  const [avisoAbierto, setAvisoAbierto] = useState(false);
  const [fotogramas, setFotogramas] = useState(false);
  const [elevada, setElevada] = useState(false);
  const desplazable = useRef<HTMLDivElement>(null);
  const centinela = useRef<HTMLSpanElement>(null);
  const numeroDeAviso = useRef(0);

  // La cabecera gana fondo cuando pasa contenido por debajo. Se detecta con un
  // centinela, sin escuchar el desplazamiento fotograma a fotograma.
  useEffect(() => {
    const raiz = desplazable.current;
    const marca = centinela.current;
    if (!raiz || !marca) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        const entrada = entradas[0];
        if (entrada) setElevada(!entrada.isIntersecting);
      },
      { root: raiz },
    );
    observador.observe(marca);
    return () => observador.disconnect();
  }, []);

  const mostrarAviso = useCallback((datos: DatosAviso): void => {
    numeroDeAviso.current += 1;
    setAviso({ ...datos, clave: numeroDeAviso.current });
    setAvisoAbierto(true);
  }, []);

  const contexto = useMemo(
    () => ({ pestana, irAPestana: setPestana, mostrarAviso }),
    [pestana, mostrarAviso],
  );

  // Tocar la pestaña ya activa sube arriba del todo.
  const subir = (): void => {
    desplazable.current?.scrollTo({ top: 0, behavior: mov.reducido ? 'auto' : 'smooth' });
  };

  return (
    <ContextoDeMuestra.Provider value={contexto}>
      <FondoDeHoja className="muestra">
        <Cabecera
          titulo="Sistema de diseño"
          elevada={elevada}
          avatar={
            alVolver ? (
              <Boton
                variante="icono"
                etiqueta="Cerrar la muestra"
                icono={<XIcon className="icono icono--m" aria-hidden="true" />}
                onClick={alVolver}
              />
            ) : (
              <AvatarPerfil etiqueta="Perfil (de muestra)" />
            )
          }
        />

        {/* `layoutScroll` permite a Motion medir bien las animaciones de maquetación dentro de un contenedor con scroll. */}
        <m.div ref={desplazable} layoutScroll className="muestra__desplazable">
          <span ref={centinela} className="muestra__centinela" aria-hidden="true" />

          <AvisoInstalacion />

          <div className="muestra__intro">
            <p className="texto-apoyo">
              Así se verá y se moverá la app. Toca, arrastra y prueba los dos temas antes de que se construya ninguna
              pantalla.
            </p>
            <EtiquetaEstado>Datos de ejemplo</EtiquetaEstado>
          </div>

          <Controles fotogramas={fotogramas} alCambiarFotogramas={setFotogramas} />

          <SeccionIdentidad />
          <SeccionColor />
          <SeccionTipografia />
          <SeccionComponentes />
          <SeccionAnimaciones />
          <SeccionSonidos />
          <SeccionExpertos />

          <p className="nota nota--centrada">Datos de ejemplo: ninguna cifra de esta página es real.</p>
        </m.div>

        <BarraNavegacion activa={pestana} alCambiar={setPestana} alRepetir={subir} avisos={{ expertos: true }} />
      </FondoDeHoja>

      <Aviso
        abierto={avisoAbierto}
        variante={aviso?.variante}
        texto={aviso?.texto ?? ''}
        dominio={aviso?.dominio}
        clave={aviso?.clave}
        alCerrar={() => setAvisoAbierto(false)}
        alDeshacer={aviso?.alDeshacer}
        alReintentar={aviso?.alReintentar}
      />

      {fotogramas && <ContadorFotogramas />}
    </ContextoDeMuestra.Provider>
  );
}
