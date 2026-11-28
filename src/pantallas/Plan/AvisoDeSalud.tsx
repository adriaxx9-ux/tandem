import { useState } from 'react';
import { Boton } from '../../ui/Boton';
import { HojaInferior } from '../../ui/HojaInferior';
import './Plan.css';

/** Título del aviso largo en el primer arranque (04-voz-y-expertos.md, 6.1). */
export const TITULO_DEL_AVISO = 'Antes de empezar';

/** Título del aviso largo cuando se abre desde «Aviso completo»: ya se ha empezado (05-revision-de-textos.md, S11). */
export const TITULO_DEL_AVISO_COMPLETO = 'Aviso de salud';

/** Aviso legal y de salud, versión larga (04-voz-y-expertos.md, 6.1). */
export function TextoDelAvisoDeSalud() {
  return (
    <div className="aviso-salud">
      <p>Esta app te ayuda a organizar lo que comes y cómo entrenas. Conviene que sepas hasta dónde llega.</p>
      <p>
        <strong>No es un médico ni un dietista.</strong> Nuria y Tomás son asistentes de IA, no profesionales
        sanitarios. Lo que proponen es orientación general: no diagnostican, no tratan y no sustituyen a un médico ni a
        un dietista-nutricionista colegiado.
      </p>
      <p>
        <strong>Habla antes con un profesional si</strong> estás embarazada o dando el pecho, tienes una enfermedad,
        tomas medicación, arrastras una lesión, has tenido problemas con la alimentación o llevas mucho tiempo sin hacer
        ejercicio. En esos casos la app
        no te propondrá planes exigentes y te pedirá que sigas las indicaciones de quien te trata.
      </p>
      <p>
        <strong>Para y pide ayuda si</strong> al entrenar notas dolor en el pecho, mareo, falta de aire o un dolor
        agudo. Ante una urgencia, llama al 112.
      </p>
      <p>
        <strong>Las cifras son estimaciones.</strong> Calorías, cargas y ritmos salen de fórmulas publicadas y de uso
        habitual, pero ningún cálculo conoce tu cuerpo mejor que tú. Si algo no te sienta bien, hazte caso y
        cambia el plan.
      </p>
      <p>
        <strong>La IA puede equivocarse.</strong> Por eso las cifras las calcula la app y no la IA, y toda propuesta se
        comprueba antes de aplicarse. Aun así, usa tu criterio.
      </p>
      <p>
        <strong>Tus datos se quedan aquí.</strong> Se guardan solo en este iPhone. Cuando hablas con los expertos o
        envías la foto de un plato, la app manda lo necesario para responderte al proveedor de IA que elijas en Perfil.
        Nada más sale del teléfono.
      </p>
      <p>Usas la app bajo tu responsabilidad.</p>
    </div>
  );
}

/** Versión corta, para el pie de las pantallas de plan (6.2), con acceso al aviso completo. */
export function AvisoCortoDeSalud() {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="aviso-corto">
      <p className="aviso-corto__texto">
        Orientación general, no consejo médico. Si tienes una enfermedad, tomas medicación o tienes una lesión, consulta
        antes con un profesional.
      </p>
      <Boton variante="texto" tamano="compacto" onClick={() => setAbierto(true)}>
        Aviso completo
      </Boton>
      <HojaInferior abierta={abierto} alCerrar={() => setAbierto(false)} titulo={TITULO_DEL_AVISO_COMPLETO}>
        <TextoDelAvisoDeSalud />
      </HojaInferior>
    </div>
  );
}
