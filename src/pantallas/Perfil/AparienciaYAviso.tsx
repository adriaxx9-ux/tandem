import { useState } from 'react';
import { Boton } from '../../ui/Boton';
import { Chip } from '../../ui/Chip';
import { HojaInferior } from '../../ui/HojaInferior';
import { Interruptor } from '../../ui/Interruptor';
import { fijarSonidoActivado, useSonidoActivado } from '../../ui/sonido';
import { Tarjeta } from '../../ui/Tarjeta';
import { fijarTema, useTema, type Tema } from '../../ui/tema';
import { TextoDelAvisoDeSalud } from '../Plan/AvisoDeSalud';
import { APARIENCIA, AVISO } from './textosDePerfil';
import './SeccionesDePerfil.css';

const TEMAS: readonly { valor: Tema; etiqueta: string }[] = [
  { valor: 'oscuro', etiqueta: APARIENCIA.oscuro },
  { valor: 'claro', etiqueta: APARIENCIA.claro },
  { valor: 'auto', etiqueta: APARIENCIA.auto },
];

/**
 * Perfil > Apariencia y sonido, con las mismas preferencias que ya usa la app (src/ui/tema.ts y
 * src/ui/sonido.ts). El tema va en fichas que pasan a otra línea con texto grande, no en el
 * selector segmentado (reserva de QA de la Fase 0 a 375 px).
 */
export function Apariencia() {
  const tema = useTema();
  const sonido = useSonidoActivado();
  return (
    <Tarjeta titulo={APARIENCIA.titulo}>
      <div className="ajustes">
        <div className="ajustes__grupo" role="group" aria-label={APARIENCIA.tema}>
          <p className="ajustes__rotulo" aria-hidden="true">
            {APARIENCIA.tema}
          </p>
          <div className="ajustes__opciones">
            {TEMAS.map((t) => (
              <Chip key={t.valor} variante="seleccion" seleccionado={tema === t.valor} onClick={() => fijarTema(t.valor)}>
                {t.etiqueta}
              </Chip>
            ))}
          </div>
          <p className="ajustes__nota">{APARIENCIA.autoAyuda}</p>
        </div>
        <Interruptor etiqueta={APARIENCIA.sonido} descripcion={APARIENCIA.sonidoAyuda} activado={sonido} alCambiar={fijarSonidoActivado} />
      </div>
    </Tarjeta>
  );
}

/** Perfil > Aviso de salud: vuelve a enseñar el aviso completo (S11). */
export function EntradaAvisoDeSalud() {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Tarjeta titulo={AVISO.titulo} apoyo={AVISO.apoyo} alPulsar={() => setAbierto(true)} />
      <HojaInferior
        abierta={abierto}
        alCerrar={() => setAbierto(false)}
        titulo={AVISO.titulo}
        pie={
          <Boton anchoCompleto onClick={() => setAbierto(false)}>
            {AVISO.cerrar}
          </Boton>
        }
      >
        <TextoDelAvisoDeSalud />
      </HojaInferior>
    </>
  );
}
