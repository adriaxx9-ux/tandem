import { useRef, useState } from 'react';
import { AnimatePresence, m, useTransform } from 'motion/react';
import { AvatarPerfil } from '../../ui/AvatarPerfil';
import type { Pestana } from '../../ui/BarraNavegacion';
import { Cabecera } from '../../ui/Cabecera';
import { Tarjeta } from '../../ui/Tarjeta';
import { useArrastre, usePanelDeslizante } from '../../ui/arrastre';
import { useMovimiento } from '../../ui/movimiento';
import { useMuestra } from './contexto';

/* Datos de ejemplo: lo que enseña el escenario en cada pestaña. */
const CONTENIDO: Record<Pestana, { titulo: string; tarjeta: string; apoyo: string }> = {
  hoy: { titulo: 'Buenas tardes', tarjeta: 'Comida · Pollo con arroz', apoyo: '620 kcal · 41 g de proteína' },
  dieta: { titulo: 'Dieta', tarjeta: 'Cena · Merluza con verduras', apoyo: '540 kcal · 38 g de proteína' },
  entreno: { titulo: 'Entrenamiento', tarjeta: 'Pierna', apoyo: '6 ejercicios · unos 55 min' },
  progreso: { titulo: 'Progreso', tarjeta: 'Peso de tendencia', apoyo: '82,4 kg · −0,4 kg esta semana' },
  expertos: { titulo: 'Expertos', tarjeta: 'Revisión de la semana', apoyo: 'Tomás la tiene lista' },
};

/**
 * Animación 2: cambio de pestaña (fundido en el mismo plano) y entrada a un
 * detalle (desde la derecha, con vuelta por gesto). 03-movimiento.md, 3.2 y 3.3.
 */
export function DemoNavegacion() {
  const { pestana } = useMuestra();
  const mov = useMovimiento();
  const [abierto, setAbierto] = useState(false);
  const detalle = useRef<HTMLDivElement>(null);
  const panel = usePanelDeslizante(abierto, detalle, 'x');
  const cerrar = (): void => setAbierto(false);

  const arrastre = useArrastre({
    eje: 'x',
    posicion: panel.posicion,
    recorrido: panel.recorrido,
    alSoltar: (completar, velocidad) => panel.soltar(completar, velocidad, cerrar),
  });

  // La pantalla anterior se desplaza y se atenúa según lo que asoma el detalle.
  const { paralajeDetalle } = mov.t.dist;
  const { atenuado } = mov.t.opacidad;
  const cubierto = useTransform([panel.posicion, panel.presencia], (valores: number[]) => {
    const total = panel.recorrido();
    const [posicion = 0, presencia = 1] = valores;
    if (total <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - posicion / total)) * presencia;
  });
  const xAnterior = useTransform(cubierto, (c) => `${paralajeDetalle * c}%`);
  const opacidadAnterior = useTransform(cubierto, (c) => 1 - (1 - atenuado) * c);

  const actual = CONTENIDO[pestana];

  return (
    <div className="escenario">
      <m.div className="escenario__pantalla" style={{ x: xAnterior, opacity: opacidadAnterior }} inert={abierto}>
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={pestana}
            className="escenario__contenido"
            initial={{ opacity: 0, y: mov.t.dist.corta }}
            animate={{ opacity: 1, y: 0, transition: mov.curva('rapida', 'entrar') }}
            exit={{ opacity: 0, transition: { duration: mov.t.dur.toque, ease: 'linear' } }}
          >
            <Cabecera titulo={actual.titulo} fija={false} avatar={<AvatarPerfil inicial="A" etiqueta="Perfil de ejemplo" />} />
            <div className="escenario__cuerpo">
              <Tarjeta titulo={actual.tarjeta} apoyo={actual.apoyo} alPulsar={() => setAbierto(true)} />
              <p className="nota">Toca la tarjeta para entrar al detalle, o cambia de pestaña en la barra de abajo.</p>
            </div>
          </m.div>
        </AnimatePresence>
      </m.div>

      {panel.montado && (
        <m.div
          ref={detalle}
          className="escenario__detalle"
          style={{ x: panel.posicion, opacity: panel.presencia }}
          {...arrastre}
        >
          <Cabecera variante="detalle" titulo={actual.tarjeta} fija={false} alVolver={cerrar} />
          <div className="escenario__cuerpo">
            <p className="texto-apoyo">{actual.apoyo}</p>
            <p className="nota">Vuelve con el botón de atrás o arrastrando la pantalla hacia la derecha.</p>
          </div>
        </m.div>
      )}
    </div>
  );
}
