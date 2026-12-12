import { useState } from 'react';
import type { Perfil } from '../../datos/perfil';
import { Boton } from '../../ui/Boton';
import { Cabecera } from '../../ui/Cabecera';
import { HojaInferior } from '../../ui/HojaInferior';
import { Tarjeta } from '../../ui/Tarjeta';
import { inicialDe } from '../../ui/inicial';
import { AjustesDeIA } from './AjustesDeIA';
import { Apariencia, EntradaAvisoDeSalud } from './AparienciaYAviso';
import { BorrarDatos } from './BorrarDatos';
import { CopiaDeSeguridad } from './CopiaDeSeguridad';
import { SaludYAtajos } from './SaludYAtajos';
import './PantallaPerfil.css';

interface PantallaPerfilProps {
  perfil: Perfil;
  alVolver: () => void;
  /** Abre la página de muestra del sistema de diseño. */
  alAbrirMuestra: () => void;
  alRepetirCuestionario: () => void;
  /** Tras restaurar una copia: la app vuelve a leer lo guardado. */
  alRestaurar: () => void;
  /** Tras borrar todos los datos. Por defecto, la página se recarga y vuelve a la bienvenida. */
  alBorrarTodo?: () => void;
}

/**
 * Perfil (01-identidad-y-flujos.md, 6.6): expertos con IA, Apple Health, apariencia y sonido,
 * copia de seguridad, repetir el cuestionario, aviso de salud, borrar datos y la muestra del
 * sistema de diseño. Para llevar al usuario a la clave de IA: el bloque tiene `id="ajustes-ia"`.
 */
export function PantallaPerfil({ perfil, alVolver, alAbrirMuestra, alRepetirCuestionario, alRestaurar, alBorrarTodo }: PantallaPerfilProps) {
  const [confirmando, setConfirmando] = useState(false);

  return (
    <div className="perfil">
      <Cabecera variante="detalle" titulo="Perfil" fija={false} alVolver={alVolver} />

      <div className="perfil__desplazable">
        <div className="perfil__identidad">
          <span className="perfil__inicial" aria-hidden="true">
            {inicialDe(perfil.nombre)}
          </span>
          <div className="perfil__textos">
            <h2 className="perfil__nombre">{perfil.nombre}</h2>
            <p className="perfil__apoyo">Tus datos, tus metas y los ajustes</p>
          </div>
        </div>

        <AjustesDeIA />

        <SaludYAtajos perfil={perfil} />

        <Apariencia />

        <CopiaDeSeguridad alRestaurar={alRestaurar} />

        <Tarjeta
          titulo="Tus respuestas"
          apoyo="Puedes repetir el cuestionario para cambiar tus datos, tu objetivo o tus preferencias. El plan se calcula otra vez al terminar."
        >
          <Boton variante="secundario" anchoCompleto className="perfil__accion" onClick={() => setConfirmando(true)}>
            Repetir cuestionario
          </Boton>
        </Tarjeta>

        <EntradaAvisoDeSalud />

        <BorrarDatos {...(alBorrarTodo !== undefined ? { alBorrarTodo } : {})} />

        {/* Herramienta del equipo: al final, y diciendo que no toca nada (05-revision-de-textos.md, cambio 17). */}
        <Tarjeta
          titulo="Muestra de diseño"
          apoyo="Página de pruebas del equipo: colores, tipografía y animaciones. No cambia nada de tus datos."
          alPulsar={alAbrirMuestra}
        />
      </div>

      <HojaInferior
        abierta={confirmando}
        alCerrar={() => setConfirmando(false)}
        titulo="¿Repetir el cuestionario?"
        pie={
          <div className="perfil__botones">
            <Boton
              anchoCompleto
              onClick={() => {
                setConfirmando(false);
                alRepetirCuestionario();
              }}
            >
              Repetir cuestionario
            </Boton>
            <Boton variante="texto" anchoCompleto onClick={() => setConfirmando(false)}>
              Cancelar
            </Boton>
          </div>
        }
      >
        <p className="perfil__confirmacion">
          Empieza con tus respuestas actuales. No cambia nada hasta que calcules el plan otra vez.
        </p>
      </HojaInferior>
    </div>
  );
}
