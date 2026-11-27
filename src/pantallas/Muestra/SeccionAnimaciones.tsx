import { Boton } from '../../ui/Boton';
import { Tarjeta } from '../../ui/Tarjeta';
import { Demo, Seccion } from './Bloques';
import { DemoCelebracion } from './DemoCelebracion';
import { DemoChat } from './DemoChat';
import { DemoConfirmacion } from './DemoConfirmacion';
import { DemoDatos } from './DemoDatos';
import { DemoHoja } from './DemoHoja';
import { DemoNavegacion } from './DemoNavegacion';
import { DemoSerie } from './DemoSerie';

/** Las 8 animaciones de la página de muestra (03-movimiento.md, apartado 7). */
export function SeccionAnimaciones() {
  return (
    <Seccion
      id="animaciones"
      titulo="Movimiento"
      apoyo="Ocho animaciones para juzgar el carácter de la app. Todas se disparan con un toque y se pueden repetir."
    >
      <Demo numero={1} titulo="Pulsación" apoyo="La respuesta al toque: empieza al apoyar el dedo, no al soltarlo.">
        <div className="pila">
          <Boton dominio="entreno" anchoCompleto>
            Empezar sesión
          </Boton>
          <Boton dominio="nutricion" anchoCompleto>
            Registrar comida
          </Boton>
          <Tarjeta
            className="demo__interior"
            titulo="Cena · Merluza con verduras"
            apoyo="540 kcal · 38 g de proteína"
            alPulsar={() => undefined}
          />
        </div>
      </Demo>

      <Demo numero={2} titulo="Pestañas y detalle" apoyo="El mapa de la app: las pestañas se funden; el detalle entra por la derecha.">
        <DemoNavegacion />
      </Demo>

      <Demo numero={3} titulo="Hoja inferior" apoyo="Los gestos siguen al dedo y se pueden interrumpir a mitad.">
        <DemoHoja />
      </Demo>

      <Demo numero={4} titulo="Anillos, cifras y barras" apoyo="El ritmo de los datos: se llenan a la vez que cuenta su cifra.">
        <DemoDatos />
      </Demo>

      <Demo numero={5} titulo="Comida y agua" apoyo="Confirmación: un toque, un sonido corto y la opción de deshacer.">
        <DemoConfirmacion />
      </Demo>

      <Demo numero={6} titulo="Serie y descanso" apoyo="La frase sonora del descanso: tres notas iguales y una más aguda al final.">
        <DemoSerie />
      </Demo>

      <Demo numero={7} titulo="Sesión completada y récord" apoyo="El techo de energía de la app, reservado a logros reales.">
        <DemoCelebracion />
      </Demo>

      <Demo numero={8} titulo="Mensaje de un experto" apoyo="El tono del chat: «escribiendo» y una respuesta simulada.">
        <DemoChat />
      </Demo>
    </Seccion>
  );
}
