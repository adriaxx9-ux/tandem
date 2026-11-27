import { useState } from 'react';
import { Boton } from '../../ui/Boton';
import { Chip } from '../../ui/Chip';
import { HojaInferior } from '../../ui/HojaInferior';
import { reproducir } from '../../ui/sonido';
import { useMuestra } from './contexto';

/* Datos de ejemplo: alternativas equivalentes a la comida prevista. */
const ALTERNATIVAS = [
  { id: 'pollo', plato: 'Pollo con arroz', kcal: 620 },
  { id: 'salmon', plato: 'Salmón con patata', kcal: 640 },
  { id: 'tortilla', plato: 'Tortilla con ensalada', kcal: 600 },
] as const;

/** Animación 3: hoja inferior con arrastre (03-movimiento.md, 3.4). */
export function DemoHoja() {
  const { mostrarAviso } = useMuestra();
  const [abierta, setAbierta] = useState(false);
  const [elegida, setElegida] = useState<string>(ALTERNATIVAS[0].id);

  const guardar = (): void => {
    setAbierta(false);
    reproducir('confirmacion');
    mostrarAviso({ variante: 'informativo', texto: 'Comida cambiada', dominio: 'nutricion' });
  };

  return (
    <>
      <Boton variante="secundario" anchoCompleto onClick={() => setAbierta(true)}>
        Cambiar comida
      </Boton>
      <p className="nota">Ábrela, arrástrala desde arriba, suéltala a medias y ciérrala. También se cierra tocando fuera.</p>

      <HojaInferior
        abierta={abierta}
        alCerrar={() => setAbierta(false)}
        titulo="Cambiar comida"
        pie={
          <Boton dominio="nutricion" anchoCompleto onClick={guardar}>
            Guardar
          </Boton>
        }
      >
        <div className="hoja-demo">
          <p className="texto-apoyo">Alternativas con la misma proteína, carbohidratos y grasa.</p>
          <div className="pila" role="group" aria-label="Alternativas">
            {ALTERNATIVAS.map(({ id, plato, kcal }) => (
              <Chip
                key={id}
                variante="seleccion"
                grande
                dominio="nutricion"
                seleccionado={elegida === id}
                onClick={() => setElegida(id)}
              >
                {plato} · {kcal}&nbsp;kcal
              </Chip>
            ))}
          </div>
          <Boton variante="texto" dominio="nutricion">
            Pedir otra cosa a Nuria
          </Boton>
        </div>
      </HojaInferior>
    </>
  );
}
