import { useState } from 'react';
import { ExportIcon, PlusSquareIcon } from '@phosphor-icons/react';
import { elegirArchivoDeCopia } from '../../datos/archivoCopia';
import { bd } from '../../datos/bd';
import { importarCopia, leerCopia } from '../../datos/copia';
import { AvatarExperto } from '../../ui/AvatarExperto';
import type { Experto } from '../../ui/AvatarExperto';
import { Boton } from '../../ui/Boton';
import { Casilla } from '../../ui/Casilla';
import { SimboloTandem } from '../../ui/SimboloTandem';
import {
  ARCHIVO_NO_VALIDO,
  COPIA_SIN_PERFIL,
  NO_SE_PUDO_RESTAURAR,
  problemaDe,
  type Problema,
} from '../Perfil/textosDeCopia';
import { TITULO_DEL_AVISO, TextoDelAvisoDeSalud } from '../Plan/AvisoDeSalud';
import { ControlSiNo } from './Controles';
import { Recuadro, Titulo } from './Piezas';
import type { Respuestas } from './respuestas';

/* Los pasos que no son preguntas del cuestionario (01-identidad-y-flujos.md, 7.1, pasos 0 a 3). */

/** Paso 0: abierta en Safari y sin instalar. Solo la guía; aquí no se empieza el cuestionario. */
export function GuiaDeInstalacion() {
  return (
    <div className="arranque__lienzo">
      <div className="arranque__cuerpo arranque__cuerpo--centrado">
        <span className="arranque__icono-app">
          <SimboloTandem variante="icono" />
        </span>
        <p className="arranque__logotipo arranque__logotipo--menor">Tándem</p>
        <Titulo centrado>Instala Tándem en tu iPhone</Titulo>
        <p className="arranque__apoyo arranque__apoyo--centrado">
          Se abre a pantalla completa y funciona sin conexión. Instálala antes de empezar: lo que hicieras aquí, en
          Safari, no pasaría a la app.
        </p>
        <ol className="guia-instalacion">
          <li className="guia-instalacion__paso">
            <span className="guia-instalacion__dibujo">
              <ExportIcon className="icono icono--m" aria-hidden="true" />
            </span>
            <span className="guia-instalacion__texto">
              <strong>1. Toca «Compartir»</strong> en Safari. Si no lo ves, está en el menú de los tres puntos.
            </span>
          </li>
          <li className="guia-instalacion__paso">
            <span className="guia-instalacion__dibujo">
              <PlusSquareIcon className="icono icono--m" aria-hidden="true" />
            </span>
            <span className="guia-instalacion__texto">
              <strong>2. Elige «Añadir a pantalla de inicio»</strong> y confirma con «Añadir».
            </span>
          </li>
          <li className="guia-instalacion__paso">
            <span className="guia-instalacion__dibujo guia-instalacion__dibujo--icono">
              <SimboloTandem variante="icono" />
            </span>
            <span className="guia-instalacion__texto">
              <strong>3. Abre Tándem desde su icono</strong> en la pantalla de inicio.
            </span>
          </li>
        </ol>
      </div>
    </div>
  );
}

interface BienvenidaProps {
  alEmpezar: () => void;
  /** Se llama tras restaurar una copia con perfil, para que la app vuelva a leer lo guardado y entre directamente. */
  alRestaurarCopia?: () => void;
}

/** Paso 1: bienvenida. El anillo se dibuja, una frase, «Empezar» y la opción de restaurar una copia. */
export function Bienvenida({ alEmpezar, alRestaurarCopia }: BienvenidaProps) {
  const [restaurando, setRestaurando] = useState(false);
  const [problema, setProblema] = useState<Problema | null>(null);

  async function restaurar() {
    if (!alRestaurarCopia) return;
    setProblema(null);
    setRestaurando(true);
    try {
      const archivo = await elegirArchivoDeCopia();
      if (!archivo.ok) {
        if (archivo.motivo !== 'cancelado') setProblema(ARCHIVO_NO_VALIDO);
        return;
      }
      // Se valida antes de tocar nada: una copia sin perfil no sustituye lo que haya a medias.
      const lectura = leerCopia(archivo.texto);
      if (!lectura.ok) {
        setProblema(problemaDe(lectura.motivo));
        return;
      }
      if (lectura.copia.datos.perfil === null) {
        setProblema(COPIA_SIN_PERFIL);
        return;
      }
      const importada = await importarCopia(bd, archivo.texto);
      if (!importada.ok) {
        setProblema(problemaDe(importada.motivo));
        return;
      }
      alRestaurarCopia();
    } catch {
      // La restauración va en una sola transacción: si falla, no se ha cambiado nada.
      // A este punto solo llega un fallo inesperado: el archivo no válido ya se trata arriba.
      setProblema(NO_SE_PUDO_RESTAURAR);
    } finally {
      setRestaurando(false);
    }
  }

  return (
    <div className="arranque__lienzo">
      <div className="arranque__cuerpo arranque__cuerpo--centrado arranque__cuerpo--medio">
        <span className="arranque__simbolo">
          <SimboloTandem dibujar />
        </span>
        <h1 className="arranque__logotipo">Tándem</h1>
        <p className="arranque__lema">Tu nutricionista y tu entrenador, en un solo lugar.</p>
      </div>
      <div className="arranque__pie">
        {problema && (
          <Recuadro estado="mal">
            <strong>{problema.titulo}.</strong> {problema.cuerpo}
          </Recuadro>
        )}
        <Boton anchoCompleto disabled={restaurando} onClick={alEmpezar}>
          Empezar
        </Boton>
        {alRestaurarCopia && (
          <Boton variante="secundario" anchoCompleto cargando={restaurando} onClick={() => void restaurar()}>
            Restaurar una copia
          </Boton>
        )}
      </div>
    </div>
  );
}

const PREGUNTA_PROFESIONAL = '¿Te encuentras en alguna de estas situaciones?';
/** Las situaciones en las que la dieta debe pautarla un profesional: lista fijada por el revisor científico. */
const SITUACIONES_DE_PROFESIONAL = [
  'Embarazo o lactancia',
  'Enfermedad renal',
  'Trastorno de la conducta alimentaria, actual o pasado',
  'Diabetes tratada con insulina o con fármacos que pueden causar hipoglucemia',
  'Insuficiencia cardiaca, enfermedad hepática o cualquier restricción de líquidos o de dieta pautada por un médico',
  'Cirugía bariátrica',
] as const;
const PREGUNTA_SALUD = '¿Tienes alguna otra enfermedad crónica, tomas medicación habitual o tienes una lesión seria?';

/** Cómo se nombran las dos preguntas de salud en el resumen. */
export const ROTULOS_DE_SALUD = {
  requiereProfesional: 'Situación en la que la dieta debe pautarla un profesional',
  saludDelicada: 'Otra enfermedad crónica, medicación habitual o lesión seria',
} as const;

/** El aviso de seguridad está completo: las dos preguntas respondidas y la casilla marcada. */
export function avisoCompleto(respuestas: Respuestas, leido: boolean): boolean {
  return leido && respuestas.requiereProfesional !== undefined && respuestas.saludDelicada !== undefined;
}

interface AvisoDeSeguridadProps {
  respuestas: Respuestas;
  leido: boolean;
  alResponder: (campo: 'requiereProfesional' | 'saludDelicada', valor: boolean) => void;
  alLeer: (leido: boolean) => void;
  alContinuar: () => void;
}

/** Paso 2: aviso de seguridad, con las dos preguntas de salud. */
export function AvisoDeSeguridad({ respuestas, leido, alResponder, alLeer, alContinuar }: AvisoDeSeguridadProps) {
  const completo = avisoCompleto(respuestas, leido);
  return (
    <div className="arranque__lienzo">
      <div className="arranque__cuerpo">
        <Titulo>{TITULO_DEL_AVISO}</Titulo>
        <TextoDelAvisoDeSalud />

        <div className="arranque__pregunta-salud">
          <h2 id="pregunta-profesional" className="arranque__subtitulo">
            {PREGUNTA_PROFESIONAL}
          </h2>
          <ul id="situaciones-profesional" className="arranque__situaciones">
            {SITUACIONES_DE_PROFESIONAL.map((situacion) => (
              <li key={situacion}>{situacion}</li>
            ))}
          </ul>
          <ControlSiNo
            etiqueta={`${PREGUNTA_PROFESIONAL} ${SITUACIONES_DE_PROFESIONAL.join('. ')}`}
            valor={respuestas.requiereProfesional}
            alCambiar={(valor) => alResponder('requiereProfesional', valor)}
          />
          {respuestas.requiereProfesional === true && (
            <Recuadro estado="nota">
              En estas situaciones la dieta debe pautarla un profesional. Puedes seguir con el cuestionario, pero la app
              no te dará cifras de dieta. Habla con tu médico o con un dietista-nutricionista colegiado.
            </Recuadro>
          )}
        </div>

        <div className="arranque__pregunta-salud">
          <h2 className="arranque__subtitulo">{PREGUNTA_SALUD}</h2>
          <ControlSiNo
            etiqueta={PREGUNTA_SALUD}
            valor={respuestas.saludDelicada}
            alCambiar={(valor) => alResponder('saludDelicada', valor)}
          />
          {respuestas.saludDelicada === true && (
            <Recuadro estado="nota">
              {/* Texto del revisor científico (docs/referencias.md, apartado 19, S6). */}
              Conviene que tu médico vea el plan antes de seguirlo. La app irá con más prudencia: no pasará del ritmo
              de cambio de peso recomendado y pondrá una proteína más moderada.
            </Recuadro>
          )}
        </div>

        <div className="arranque__casilla">
          <Casilla marcada={leido} alCambiar={alLeer} etiqueta="Lo he leído y lo entiendo" />
          <span className="arranque__casilla-texto" aria-hidden="true" onClick={() => alLeer(!leido)}>
            Lo he leído y lo entiendo
          </span>
        </div>
      </div>
      <div className="arranque__pie arranque__pie--filete">
        {!completo && (
          <p className="arranque__nota arranque__nota--centrada">
            Responde a las dos preguntas y marca la casilla para continuar.
          </p>
        )}
        <Boton anchoCompleto disabled={!completo} onClick={alContinuar}>
          Continuar
        </Boton>
      </div>
    </div>
  );
}

/** Lo que dice cada experto al presentarse y al abrir su tramo del cuestionario. */
export const VOZ: Record<Experto, { saludo: string; presentacion: string; tramo: string }> = {
  nutricionista: {
    saludo: 'Soy Nuria, tu nutricionista',
    presentacion: 'Me importa que el plan quepa en tu semana real: tu compra, tu tiempo y tus ganas.',
    // Texto del redactor (05-revision-de-textos.md, cambio 4): no promete un plan, porque quien ha indicado
    // una situación que requiere un profesional acaba de leer que la app no le dará cifras de dieta.
    tramo: 'Ahora me toca a mí. Cuéntame cómo comes: qué te gusta, qué no y cuánto tiempo tienes para cocinar.',
  },
  entrenador: {
    saludo: 'Soy Tomás. Me ocupo de tus entrenos',
    presentacion: 'Prefiero una sesión corta hecha a una perfecta pendiente.',
    tramo: 'Mi turno. Dime cuánto tiempo tienes y con qué cuentas. Del resto me ocupo yo.',
  },
};

const ORDEN: readonly Experto[] = ['nutricionista', 'entrenador'];

/** Paso 3: los dos expertos, con su avatar y una línea de cada uno. */
export function PresentacionDeExpertos({ alContinuar }: { alContinuar: () => void }) {
  return (
    <div className="arranque__lienzo">
      <div className="arranque__cuerpo">
        <Titulo>Tu equipo</Titulo>
        <p className="arranque__apoyo">Nuria y Tomás trabajan con los mismos datos. Las cifras las calcula la app.</p>
        <ul className="arranque__expertos">
          {ORDEN.map((experto) => (
            <li key={experto} className="arranque__experto">
              <AvatarExperto experto={experto} tamano="l" decorativo />
              <div className="arranque__experto-textos">
                <h2 className="arranque__subtitulo">{VOZ[experto].saludo}</h2>
                <p className="arranque__apoyo">{VOZ[experto].presentacion}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="arranque__pie">
        <Boton anchoCompleto onClick={alContinuar}>
          Continuar
        </Boton>
      </div>
    </div>
  );
}
