import { AvatarExperto, EXPERTOS } from '../../ui/AvatarExperto';
import type { EstadoExperto, Experto } from '../../ui/AvatarExperto';
import { BurbujaChat } from '../../ui/BurbujaChat';
import { Tarjeta } from '../../ui/Tarjeta';
import { Bloque, Seccion } from './Bloques';

/* Carácter y mensaje de ejemplo de cada experto: textos de 04-voz-y-expertos.md, propuesta B. */
const PRESENTACION: Record<Experto, { caracter: string; mensaje: string }> = {
  nutricionista: {
    caracter: 'Práctica, curiosa y tranquila. Pregunta antes de proponer.',
    mensaje: 'Comer fuera no es salirse del plan, es tener vida. Dime qué has tomado y ajusto la cena.',
  },
  entrenador: {
    caracter: 'Directo y observador, de humor seco. Propone una cosa y calla.',
    mensaje: 'Hoy no toca nada. Está en el plan, lo he puesto yo.',
  },
};

const ORDEN: readonly Experto[] = ['nutricionista', 'entrenador'];

const ESTADOS: readonly { estado: EstadoExperto; nombre: string }[] = [
  { estado: 'normal', nombre: 'Normal' },
  { estado: 'pensando', nombre: 'Escribiendo' },
  { estado: 'sin-conexion', nombre: 'Sin conexión' },
  { estado: 'revision', nombre: 'Revisión lista' },
];

/** Los dos expertos, con su emblema y su voz (01, apartado 8; 04, apartados 2 y 3). */
export function SeccionExpertos() {
  return (
    <Seccion
      id="expertos"
      titulo="Los dos expertos"
      apoyo="No son caras: son emblemas. Ángulos y rectas para el entrenamiento; curvas para la nutrición."
    >
      {ORDEN.map((experto) => {
        const { nombre, oficio } = EXPERTOS[experto];
        const { caracter, mensaje } = PRESENTACION[experto];
        return (
          <Tarjeta key={experto} className="experto">
            <div className="experto__cabecera">
              <AvatarExperto experto={experto} tamano="l" decorativo />
              <div className="pila pila--minima">
                <h3 className="experto__nombre">{nombre}</h3>
                <p className="experto__oficio">{oficio}</p>
              </div>
            </div>
            <p className="texto-apoyo">{caracter}</p>
            <BurbujaChat autor="experto" animada={false} avatar={<AvatarExperto experto={experto} />}>
              {mensaje}
            </BurbujaChat>
          </Tarjeta>
        );
      })}

      <Bloque titulo="Estados del avatar">
        <Tarjeta>
          <ul className="estados">
            {ESTADOS.map(({ estado, nombre }) => (
              <li key={estado} className="estados__uno">
                <span className="estados__pareja">
                  <AvatarExperto experto="nutricionista" estado={estado} />
                  <AvatarExperto experto="entrenador" estado={estado} />
                </span>
                <span className="nota" aria-hidden="true">
                  {nombre}
                </span>
              </li>
            ))}
          </ul>
        </Tarjeta>
        <p className="nota">El disco de contorno es la señal de que responde el motor, sin IA.</p>
      </Bloque>

      <Bloque titulo="Tamaños y sello">
        <div className="fila fila--base">
          <AvatarExperto experto="entrenador" tamano="s" />
          <AvatarExperto experto="entrenador" tamano="m" />
          <AvatarExperto experto="entrenador" tamano="l" />
        </div>
        <div className="sello">
          <span className="sello__discos" aria-hidden="true">
            <AvatarExperto experto="nutricionista" tamano="s" decorativo />
            <span className="sello__encima">
              <AvatarExperto experto="entrenador" tamano="s" decorativo />
            </span>
          </span>
          <span className="sello__texto">Acordado entre los dos</span>
        </div>
        <p className="nota">El sello acompaña a los cambios que afectan a la comida y al entrenamiento a la vez.</p>
      </Bloque>
    </Seccion>
  );
}
