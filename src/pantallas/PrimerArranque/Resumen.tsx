import { PencilSimpleIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { AvatarExperto } from '../../ui/AvatarExperto';
import type { Experto } from '../../ui/AvatarExperto';
import { Boton } from '../../ui/Boton';
import { formatearFecha } from '../../ui/fecha';
import { formatearCifra } from '../../ui/formato';
import { ROTULOS_DE_SALUD } from './Pasos';
import { Titulo } from './Piezas';
import { NOMBRE_DE_TRAMO, TRAMOS, estaCompleta, preguntasVisibles } from './preguntas';
import type { Pregunta, Tramo } from './preguntas';
import type { Campo, CampoDeSalud, Respuestas } from './respuestas';

const SIN_RESPONDER = 'Sin responder';
const SIN_INDICAR = 'Sin indicar';

const EXPERTO_DE_TRAMO: Partial<Record<Tramo, Experto>> = { comida: 'nutricionista', entreno: 'entrenador' };

/** La respuesta a una pregunta tal como se lee en el resumen. */
function enTexto(pregunta: Pregunta, respuestas: Respuestas): string {
  switch (pregunta.tipo) {
    case 'texto':
      return respuestas[pregunta.campo]?.trim() || SIN_RESPONDER;
    case 'sino': {
      const valor = respuestas[pregunta.campo];
      if (valor === undefined) return SIN_RESPONDER;
      return valor ? pregunta.si.etiqueta : pregunta.no.etiqueta;
    }
    case 'opcion': {
      const valor = respuestas[pregunta.campo];
      return pregunta.opciones.find((opcion) => opcion.valor === valor)?.etiqueta ?? SIN_RESPONDER;
    }
    case 'lista': {
      const valor = respuestas[pregunta.campo];
      if (valor === undefined) return pregunta.opcional ? pregunta.vacia : SIN_RESPONDER;
      if (valor.length === 0) return pregunta.vacia;
      return valor
        .map((una) => {
          const opcion = pregunta.opciones.find((otra) => otra.valor === una);
          return opcion?.lectura ?? opcion?.etiqueta ?? una;
        })
        .join(', ');
    }
    case 'numero': {
      const valor = respuestas[pregunta.campo];
      if (valor === undefined) return pregunta.opcional ? SIN_INDICAR : SIN_RESPONDER;
      return `${formatearCifra(valor, pregunta.decimales)} ${pregunta.unidad}`;
    }
    case 'fecha': {
      const valor = respuestas[pregunta.campo];
      return valor === undefined ? SIN_RESPONDER : formatearFecha(valor);
    }
  }
}

interface FilaProps {
  rotulo: string;
  valor: string;
  pendiente: boolean;
  alEditar: () => void;
}

function Fila({ rotulo, valor, pendiente, alEditar }: FilaProps) {
  return (
    <li>
      <button
        type="button"
        className="resumen__fila"
        data-pendiente={pendiente || undefined}
        onClick={alEditar}
        aria-label={`${rotulo}: ${valor}. Editar`}
      >
        <span className="resumen__textos">
          <span className="resumen__rotulo">{rotulo}</span>
          <span className="resumen__valor">{valor}</span>
        </span>
        {pendiente ? (
          <WarningCircleIcon className="icono icono--s resumen__icono" weight="fill" aria-hidden="true" />
        ) : (
          <PencilSimpleIcon className="icono icono--s resumen__icono" aria-hidden="true" />
        )}
      </button>
    </li>
  );
}

function siONo(valor: boolean | undefined): string {
  if (valor === undefined) return SIN_RESPONDER;
  return valor ? 'Sí' : 'No';
}

const SALUD: readonly CampoDeSalud[] = ['requiereProfesional', 'saludDelicada'];

interface ResumenProps {
  respuestas: Respuestas;
  hoy: string;
  /** El aviso de seguridad está completo (las dos preguntas y la casilla). */
  avisoHecho: boolean;
  calculando: boolean;
  alEditar: (campo: Campo) => void;
  alEditarSalud: () => void;
  alCalcular: () => void;
}

/**
 * Paso 5: «Revisa tus respuestas». Una tarjeta por tramo; cada dato se toca para corregirlo.
 * Lo dice la interfaz, no un experto: sin primera persona (05-revision-de-textos.md, cambio 6).
 */
export function Resumen({ respuestas, hoy, avisoHecho, calculando, alEditar, alEditarSalud, alCalcular }: ResumenProps) {
  const preguntas = preguntasVisibles(respuestas);
  const pendientes = new Set(
    preguntas.filter((pregunta) => !estaCompleta(pregunta, respuestas, hoy)).map((pregunta) => pregunta.campo),
  );
  const listo = pendientes.size === 0 && avisoHecho;

  return (
    <div className="arranque__lienzo">
      <div className="arranque__cuerpo">
        <Titulo>Revisa tus respuestas</Titulo>
        <p className="arranque__apoyo">Toca cualquier dato para corregirlo.</p>

        <section className="resumen__tarjeta" aria-labelledby="resumen-salud">
          <h2 id="resumen-salud" className="resumen__titulo">
            Salud
          </h2>
          <ul>
            {SALUD.map((campo) => (
              <Fila
                key={campo}
                rotulo={ROTULOS_DE_SALUD[campo]}
                valor={siONo(respuestas[campo])}
                pendiente={respuestas[campo] === undefined}
                alEditar={alEditarSalud}
              />
            ))}
          </ul>
        </section>

        {TRAMOS.map((tramo) => {
          const experto = EXPERTO_DE_TRAMO[tramo];
          return (
            <section key={tramo} className="resumen__tarjeta" aria-labelledby={`resumen-${tramo}`}>
              <h2 id={`resumen-${tramo}`} className="resumen__titulo">
                {experto && <AvatarExperto experto={experto} tamano="s" decorativo />}
                {NOMBRE_DE_TRAMO[tramo]}
              </h2>
              <ul>
                {preguntas
                  .filter((pregunta) => pregunta.tramo === tramo)
                  .map((pregunta) => (
                    <Fila
                      key={pregunta.campo}
                      rotulo={pregunta.rotulo}
                      valor={enTexto(pregunta, respuestas)}
                      pendiente={pendientes.has(pregunta.campo)}
                      alEditar={() => alEditar(pregunta.campo)}
                    />
                  ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="arranque__pie arranque__pie--filete">
        {!listo && (
          <p className="arranque__nota arranque__nota--centrada">Hay datos por revisar: están marcados con un aviso.</p>
        )}
        <Boton anchoCompleto disabled={!listo} cargando={calculando} onClick={alCalcular}>
          Calcular plan
        </Boton>
      </div>
    </div>
  );
}
