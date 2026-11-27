import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';
import { TrophyIcon } from '@phosphor-icons/react';
import { AvatarExperto } from '../../ui/AvatarExperto';
import { Boton } from '../../ui/Boton';
import { BurbujaChat } from '../../ui/BurbujaChat';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { MarcaVisto } from '../../ui/MarcaVisto';
import { Particulas } from '../../ui/Particulas';
import { formatearCifra } from '../../ui/formato';
import { useMovimiento } from '../../ui/movimiento';
import { programar, reproducir } from '../../ui/sonido';
import { EJEMPLO } from './datosEjemplo';

interface SecuenciaProps {
  /** Estado final directo: tras un toque que salta la secuencia, o con movimiento reducido. */
  final: boolean;
  alCerrar: () => void;
}

/**
 * Entrenamiento completado (03-movimiento.md, 3.15): anillo lima que se dibuja,
 * marca, partículas, título y cifras del resumen que cuentan. 1600 ms.
 */
function Secuencia({ final, alCerrar }: SecuenciaProps) {
  const mov = useMovimiento();
  const d = mov.t.dur;
  const { resumenSesion } = EJEMPLO;
  const [particulas, setParticulas] = useState(false);
  const retardo = (segundos: number): number => (final ? 0 : segundos);

  useEffect(() => {
    if (final) return;
    const espera = window.setTimeout(() => setParticulas(true), d.celebracionMarca * 1000);
    return () => window.clearTimeout(espera);
  }, [final, d.celebracionMarca]);

  const cifras = [
    { etiqueta: 'Duración', valor: resumenSesion.duracionMin, unidad: 'min' },
    { etiqueta: 'Volumen', valor: resumenSesion.volumenKg, unidad: 'kg' },
    { etiqueta: 'Series', valor: resumenSesion.series, unidad: undefined },
  ];

  return (
    <>
      <div className="celebracion__anillo">
        <svg className="celebracion__svg" aria-hidden="true" focusable="false">
          <m.circle
            className="celebracion__trazo"
            cx="50%"
            cy="50%"
            r="50%"
            initial={final ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={mov.curva('lenta', 'entrar', retardo(d.celebracionAnillo))}
          />
        </svg>
        <span className="celebracion__marca">
          <MarcaVisto visible retardo={retardo(d.celebracionMarca)} sinAnimarAlMontar={final} />
        </span>
        {particulas && !final && <Particulas cantidad={24} dominio="entreno" alTerminar={() => setParticulas(false)} />}
      </div>

      <m.h2
        className="celebracion__titulo"
        initial={final ? false : { scale: mov.t.escala.titulo, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ ...mov.muelle('celebracion'), delay: retardo(d.celebracionTitulo) }}
      >
        Sesión completada
      </m.h2>

      <div className="celebracion__cifras">
        {cifras.map(({ etiqueta, valor, unidad }, i) => {
          const espera = retardo(d.celebracionCifras + i * d.escalonLargo);
          return (
            <m.div
              key={etiqueta}
              initial={final ? false : { opacity: 0, y: mov.t.dist.media }}
              animate={{ opacity: 1, y: 0 }}
              transition={mov.curva('media', 'entrar', espera)}
            >
              <Cifra valor={valor} unidad={unidad} etiqueta={etiqueta} etiquetaDebajo centrada contar={!final} retardo={espera} />
            </m.div>
          );
        })}
      </div>

      <m.div
        className="celebracion__boton"
        initial={final ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: d.rapida, ease: 'linear', delay: retardo(d.celebracionBoton) }}
      >
        <Boton dominio="entreno" anchoCompleto onClick={alCerrar}>
          Hecho
        </Boton>
      </m.div>
    </>
  );
}

interface CelebracionProps {
  alCerrar: () => void;
}

function Celebracion({ alCerrar }: CelebracionProps) {
  const mov = useMovimiento();
  const [saltada, setSaltada] = useState(false);
  const final = saltada || mov.reducido;

  return (
    <m.div
      className="capa-sesion celebracion"
      data-tema="oscuro"
      role="dialog"
      aria-modal="true"
      aria-label="Sesión completada"
      // Un toque en cualquier momento salta al estado final.
      onClick={() => setSaltada(true)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: mov.reducido ? mov.t.dur.media : mov.t.dur.rapida, ease: 'linear' }}
    >
      <div className="capa-sesion__columna celebracion__columna">
        <Secuencia key={final ? 'final' : 'secuencia'} final={final} alCerrar={alCerrar} />
      </div>
    </m.div>
  );
}

/**
 * Animación 7: entrenamiento completado, con la variante de récord personal
 * (03-movimiento.md, 3.15 y 3.16). Es el techo de energía de la app.
 */
export function DemoCelebracion() {
  const mov = useMovimiento();
  const { sesion, record } = EJEMPLO;
  const [celebrando, setCelebrando] = useState(false);
  const [vecesRecord, setVecesRecord] = useState(0);

  const terminar = (): void => {
    setCelebrando(true);
    // El sonido arranca a los 120 ms, con el anillo, programado sobre el reloj del audio.
    programar('entreno-completado', mov.t.dur.celebracionAnillo);
  };

  const batirRecord = (): void => {
    setVecesRecord((veces) => veces + 1);
    reproducir('record');
  };

  const carga = formatearCifra(record.cargaKg, 1);

  return (
    <>
      <div className="record">
        <div className="record__fila">
          <div className="pila pila--minima">
            <span className="tarjeta__titulo">{sesion.ejercicio}</span>
            <span className="tarjeta__apoyo">
              {carga}&nbsp;kg × {record.repeticiones}
            </span>
          </div>
          {vecesRecord > 0 && (
            <m.span
              key={vecesRecord}
              className="record__sello"
              initial={mov.reducido ? { opacity: 0, scale: 1 } : { opacity: 1, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={mov.muelle('celebracion')}
            >
              <EtiquetaEstado
                variante="logro"
                dominio="entreno"
                conBrillo
                icono={<TrophyIcon className="icono icono--xs" weight="bold" aria-hidden="true" />}
              >
                Récord
              </EtiquetaEstado>
              <Particulas cantidad={12} dominio="entreno" pequenas />
            </m.span>
          )}
        </div>
        {vecesRecord > 0 && (
          <BurbujaChat key={vecesRecord} autor="experto" avatar={<AvatarExperto experto="entrenador" />}>
            Récord en {sesion.ejercicio.toLowerCase()}: {carga}&nbsp;kg × {record.repeticiones}. El anterior era de{' '}
            {record.anteriorKg}&nbsp;kg, del {record.fechaAnterior}. Apuntado en Progreso. No suelo aplaudir. Hoy sí.
          </BurbujaChat>
        )}
      </div>

      <div className="pila">
        <Boton variante="secundario" anchoCompleto onClick={batirRecord}>
          Serie con récord
        </Boton>
        <Boton dominio="entreno" anchoCompleto onClick={terminar}>
          Terminar sesión
        </Boton>
      </div>
      <p className="nota">Las celebraciones se reservan a logros reales. Un toque salta la secuencia.</p>

      {createPortal(
        <AnimatePresence>{celebrando && <Celebracion alCerrar={() => setCelebrando(false)} />}</AnimatePresence>,
        document.body,
      )}
    </>
  );
}
