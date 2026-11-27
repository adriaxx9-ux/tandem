import { useState } from 'react';
import { Anillo } from '../../ui/Anillo';
import { BarraMacro } from '../../ui/BarraMacro';
import { Boton } from '../../ui/Boton';
import { Cifra } from '../../ui/Cifra';
import { useMovimiento } from '../../ui/movimiento';
import { EJEMPLO } from './datosEjemplo';

/**
 * Animación 4: un anillo lima y uno naranja que se llenan con su cifra
 * contando, y tres barras de macros escalonadas (03-movimiento.md, 3.6 a 3.8).
 */
export function DemoDatos() {
  const mov = useMovimiento();
  const [vuelta, setVuelta] = useState(0);
  const { kcal, proteina, carbohidratos, grasa, sesion } = EJEMPLO;
  const { retardoCorto, escalonLargo } = mov.t.dur;
  const porcentajeSesion = Math.round((sesion.ejerciciosHechos / sesion.ejercicios) * 100);

  return (
    <>
      {/* Al repetir se vuelve a montar todo: los datos se llenan desde cero, como en un día nuevo. */}
      <div key={vuelta} className="pila pila--amplia">
        <div className="fila fila--repartida">
          <Anillo
            dominio="entreno"
            valor={sesion.ejerciciosHechos / sesion.ejercicios}
            lectura={`Sesión: ${sesion.ejerciciosHechos} de ${sesion.ejercicios} ejercicios`}
          >
            <Cifra valor={porcentajeSesion} unidad="%" etiqueta="Sesión" etiquetaDebajo centrada retardo={retardoCorto} />
          </Anillo>
          <Anillo
            dominio="nutricion"
            valor={kcal.registradas / kcal.objetivo}
            lectura={`Calorías: ${kcal.registradas} de ${kcal.objetivo}`}
          >
            <Cifra valor={kcal.registradas} etiqueta="kcal" etiquetaDebajo centrada retardo={retardoCorto} />
          </Anillo>
        </div>
        <div className="pila pila--barras">
          <BarraMacro
            etiqueta="Proteína"
            dominio="nutricion"
            valor={proteina.valor}
            objetivo={proteina.objetivo}
            unidad="g"
            retardo={retardoCorto}
          />
          <BarraMacro
            etiqueta="Carbohidratos"
            dominio="nutricion"
            valor={carbohidratos.valor}
            objetivo={carbohidratos.objetivo}
            unidad="g"
            retardo={retardoCorto + escalonLargo}
          />
          <BarraMacro
            etiqueta="Grasa"
            dominio="nutricion"
            valor={grasa.valor}
            objetivo={grasa.objetivo}
            unidad="g"
            retardo={retardoCorto + escalonLargo * 2}
          />
        </div>
      </div>
      <Boton variante="secundario" tamano="compacto" onClick={() => setVuelta((v) => v + 1)}>
        Repetir
      </Boton>
    </>
  );
}
