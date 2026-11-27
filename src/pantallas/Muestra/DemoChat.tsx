import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AvatarExperto, EXPERTOS } from '../../ui/AvatarExperto';
import type { Experto } from '../../ui/AvatarExperto';
import { Boton } from '../../ui/Boton';
import { BurbujaChat } from '../../ui/BurbujaChat';
import { Chip } from '../../ui/Chip';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { IndicadorEscribiendo } from '../../ui/IndicadorEscribiendo';
import { SelectorSegmentado } from '../../ui/SelectorSegmentado';
import type { OpcionSegmentada } from '../../ui/SelectorSegmentado';
import { useMovimiento } from '../../ui/movimiento';
import { EJEMPLO } from './datosEjemplo';

const CONMUTADOR: readonly OpcionSegmentada<Experto>[] = (['nutricionista', 'entrenador'] as const).map((experto) => ({
  valor: experto,
  etiqueta: EXPERTOS[experto].nombre,
  dominio: EXPERTOS[experto].dominio,
  adorno: <AvatarExperto experto={experto} tamano="s" decorativo />,
}));

const { proteina, sesion, comida } = EJEMPLO;
/** Espacio sin corte entre la cifra y su unidad. */
const E = ' ';

/*
 * Textos de 04-voz-y-expertos.md (estados vacíos del chat y respuestas
 * preparadas 2 y 10), con los huecos rellenos con datos de ejemplo.
 */
const GUION: Record<Experto, { saludo: string; apoyo: string; pregunta: string; respuesta: string }> = {
  nutricionista: {
    saludo: 'Soy Nuria, tu nutricionista',
    apoyo: 'Pregúntame lo que quieras sobre tu dieta o empieza por una de estas.',
    pregunta: '¿Cómo voy de proteína?',
    respuesta: `Llevas ${proteina.valor}${E}g de ${proteina.objetivo}${E}g. Te faltan ${proteina.objetivo - proteina.valor}${E}g, y con la ${comida.momento.toLowerCase()} sumas ${comida.proteinaG}${E}g.`,
  },
  entrenador: {
    saludo: 'Soy Tomás. Me ocupo de tus entrenos',
    apoyo: 'Dime qué necesitas o elige una de estas.',
    pregunta: '¿Qué toca hoy?',
    respuesta: `${sesion.nombre}: ${sesion.ejercicios} ejercicios, unos ${sesion.duracionMin}${E}min. Empiezas con ${sesion.ejercicio.toLowerCase()}: ${sesion.series}${E}×${E}${sesion.repeticiones} con ${sesion.cargaKg}${E}kg.`,
  },
};

type Fase = 'vacio' | 'enviado' | 'escribiendo' | 'respondido';

/**
 * Animación 8: mensaje de un experto con «escribiendo» (03-movimiento.md, 3.18).
 * La respuesta es simulada: no hay IA detrás.
 */
export function DemoChat() {
  const mov = useMovimiento();
  const [experto, setExperto] = useState<Experto>('entrenador');
  const [fase, setFase] = useState<Fase>('vacio');
  const [envio, setEnvio] = useState(0);
  const esperas = useRef<number[]>([]);

  const limpiar = (): void => {
    esperas.current.forEach((espera) => window.clearTimeout(espera));
    esperas.current = [];
  };
  useEffect(() => limpiar, []);

  const reiniciar = (): void => {
    limpiar();
    setFase('vacio');
  };

  const enviar = (): void => {
    limpiar();
    setFase('enviado');
    setEnvio((n) => n + 1);
    const { esperaEscribiendo, ciclo } = mov.t.dur;
    // «Escribiendo» aparece 300 ms después de enviar; la respuesta simulada tarda un ciclo de los puntos.
    esperas.current = [
      window.setTimeout(() => setFase('escribiendo'), esperaEscribiendo * 1000),
      window.setTimeout(() => setFase('respondido'), (esperaEscribiendo + ciclo) * 1000),
    ];
  };

  const guion = GUION[experto];
  const dominio = EXPERTOS[experto].dominio;

  return (
    <>
      <SelectorSegmentado
        etiqueta="Experto"
        opciones={CONMUTADOR}
        valor={experto}
        alCambiar={(nuevo) => {
          reiniciar();
          setExperto(nuevo);
        }}
      />

      <div className="chat" aria-live="polite">
        {fase === 'vacio' ? (
          <div className="chat__vacio">
            <AvatarExperto experto={experto} decorativo />
            <p className="tarjeta__titulo">{guion.saludo}</p>
            <p className="tarjeta__apoyo">{guion.apoyo}</p>
          </div>
        ) : (
          <>
            <BurbujaChat key={envio} autor="usuario">
              {guion.pregunta}
            </BurbujaChat>
            <AnimatePresence mode="wait">
              {fase === 'escribiendo' && <IndicadorEscribiendo key="escribiendo" experto={experto} />}
              {fase === 'respondido' && (
                <BurbujaChat
                  key="respuesta"
                  autor="experto"
                  avatar={<AvatarExperto experto={experto} />}
                  etiqueta={<EtiquetaEstado>Respuesta preparada</EtiquetaEstado>}
                >
                  {guion.respuesta}
                </BurbujaChat>
              )}
            </AnimatePresence>
          </>
        )}
      </div>

      <div className="fila fila--entre">
        <Chip dominio={dominio} onClick={enviar} disabled={fase === 'enviado' || fase === 'escribiendo'}>
          {guion.pregunta}
        </Chip>
        <Boton variante="secundario" tamano="compacto" onClick={reiniciar} disabled={fase === 'vacio'}>
          Repetir
        </Boton>
      </div>
    </>
  );
}
