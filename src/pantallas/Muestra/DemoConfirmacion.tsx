import { useRef, useState } from 'react';
import { m } from 'motion/react';
import { DropIcon } from '@phosphor-icons/react';
import { Anillo } from '../../ui/Anillo';
import { BarraMacro } from '../../ui/BarraMacro';
import { Boton } from '../../ui/Boton';
import { Casilla } from '../../ui/Casilla';
import { Chip } from '../../ui/Chip';
import { Relevo } from '../../ui/Relevo';
import { Tarjeta } from '../../ui/Tarjeta';
import { pulso, useMovimiento } from '../../ui/movimiento';
import { programar, reproducir } from '../../ui/sonido';
import { useMuestra } from './contexto';
import { EJEMPLO } from './datosEjemplo';

/** Como máximo 6 escalones entre elementos consecutivos (03-movimiento.md, 2.1). */
const MAXIMO_ESCALONES = 6;

/**
 * Animación 5: marcar una comida como hecha y sumar un vaso de agua
 * (03-movimiento.md, 3.10 y 3.11), con `confirmacion` y `agua`.
 * Un toque, sin confirmación: se ofrece «Deshacer» durante 5 segundos.
 */
export function DemoConfirmacion() {
  const { mostrarAviso } = useMuestra();
  const mov = useMovimiento();
  const { kcal, proteina, comida, agua } = EJEMPLO;
  const [hecha, setHecha] = useState(false);
  const [vasos, setVasos] = useState<number>(agua.vasos);
  const filaDeVasos = useRef<HTMLDivElement>(null);

  const kcalRegistradas = kcal.registradas + (hecha ? comida.kcal : 0);
  const proteinaRegistrada = proteina.valor + (hecha ? comida.proteinaG : 0);

  const marcarComida = (marcada: boolean): void => {
    setHecha(marcada);
    // Desmarcar es lo inverso, sin sonido.
    if (marcada) reproducir('confirmacion');
  };

  const sumarVaso = (): void => {
    if (vasos >= agua.objetivoVasos) return;
    const total = vasos + 1;
    setVasos(total);
    reproducir('agua');
    mostrarAviso({
      variante: 'deshacer',
      texto: 'Agua añadida',
      dominio: 'cuerpo',
      alDeshacer: () => setVasos((actual) => Math.max(0, actual - 1)),
    });

    if (total === agua.objetivoVasos) {
      // Objetivo del día: los vasos hacen una ola y suena `confirmacion` 120 ms después.
      programar('confirmacion', mov.t.dur.retardoCorto);
      const elementos = filaDeVasos.current?.children ?? [];
      Array.from(elementos).forEach((vaso, i) => {
        const escalon = Math.min(i, MAXIMO_ESCALONES) * mov.t.dur.escalon;
        window.setTimeout(() => pulso(vaso, mov.t.escala.ola, 'vivo'), escalon * 1000);
      });
    }
  };

  const reiniciar = (): void => {
    setHecha(false);
    setVasos(agua.vasos);
  };

  return (
    <>
      <Tarjeta atenuada={hecha} className="demo__interior">
        <div className="fila-casilla">
          <Casilla
            marcada={hecha}
            alCambiar={marcarComida}
            dominio="nutricion"
            etiqueta={`${comida.momento} hecha: ${comida.plato}`}
          />
          <div className="pila pila--minima" aria-hidden="true">
            <span className="tarjeta__titulo">
              {comida.momento} · {comida.plato}
            </span>
            <span className="tarjeta__apoyo">
              {hecha ? 'Hecha' : 'Pendiente'} · {comida.kcal}&nbsp;kcal
            </span>
          </div>
        </div>
      </Tarjeta>

      <div className="fila-anillo">
        <Anillo
          tamano="s"
          dominio="nutricion"
          valor={kcalRegistradas / kcal.objetivo}
          lectura={`Calorías: ${kcalRegistradas} de ${kcal.objetivo}`}
        />
        <BarraMacro
          etiqueta="Proteína"
          dominio="nutricion"
          valor={proteinaRegistrada}
          objetivo={proteina.objetivo}
          unidad="g"
        />
      </div>

      <div className="agua">
        <div ref={filaDeVasos} className="agua__vasos" aria-hidden="true">
          {Array.from({ length: agua.objetivoVasos }, (_, i) => (
            <span key={i} className="agua__vaso">
              <m.span
                className="agua__relleno"
                initial={false}
                animate={mov.reducido ? { y: '0%', opacity: i < vasos ? 1 : 0 } : { y: i < vasos ? '0%' : '100%', opacity: 1 }}
                // El rebote del muelle `vivo` hace de chapoteo.
                transition={mov.muelle('vivo')}
              />
            </span>
          ))}
        </div>
        <p className="agua__cuenta" aria-live="polite">
          <span className="agua__cifra">
            <Relevo valor={vasos} texto={String(vasos)} />
          </span>{' '}
          de {agua.objetivoVasos} vasos
        </p>
      </div>

      <div className="fila fila--entre">
        <Chip
          dominio="cuerpo"
          icono={<DropIcon className="icono icono--s" aria-hidden="true" />}
          onClick={sumarVaso}
          disabled={vasos >= agua.objetivoVasos}
        >
          +1 vaso
        </Chip>
        <Boton variante="secundario" tamano="compacto" onClick={reiniciar}>
          Repetir
        </Boton>
      </div>
      {vasos >= agua.objetivoVasos && <p className="nota">Objetivo de agua cumplido. Toca «Repetir» para volver a empezar.</p>}
    </>
  );
}
