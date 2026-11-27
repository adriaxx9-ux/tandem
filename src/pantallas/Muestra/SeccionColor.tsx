import type { CSSProperties } from 'react';
import { CaretDoubleUpIcon, DropIcon, LeafIcon, ScalesIcon, WarningIcon } from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';
import type { DominioCompleto } from '../../ui/dominio';
import { Tarjeta } from '../../ui/Tarjeta';
import { Bloque, Seccion } from './Bloques';

/** Variable CSS local con la que cada muestra recibe su token de color. */
type EstiloConColor = CSSProperties & { '--_color': string };
const color = (token: string): EstiloConColor => ({ '--_color': `var(--color-${token})` });

const SUPERFICIES = [
  { token: 'fondo', nombre: 'Fondo' },
  { token: 'superficie-1', nombre: 'Superficie 1' },
  { token: 'superficie-2', nombre: 'Superficie 2' },
  { token: 'superficie-3', nombre: 'Superficie 3' },
] as const;

const TEXTOS = [
  { token: 'texto', nombre: 'Texto principal', uso: 'Cifras, títulos y texto' },
  { token: 'texto-2', nombre: 'Texto secundario', uso: 'Etiquetas, unidades y apoyo' },
  { token: 'texto-3', nombre: 'Texto terciario', uso: 'Marcas de eje y texto desactivado' },
] as const;

interface Acento {
  dominio: DominioCompleto;
  nombre: string;
  uso: string;
  Icono: Icon;
}

const ACENTOS: readonly Acento[] = [
  { dominio: 'entreno', nombre: 'Lima', uso: 'Todo lo del entrenamiento y de Tomás', Icono: CaretDoubleUpIcon },
  { dominio: 'nutricion', nombre: 'Naranja', uso: 'Todo lo de la comida y de Nuria', Icono: LeafIcon },
  { dominio: 'neutro', nombre: 'Neutro', uso: 'Lo compartido: peso, medidas, constancia', Icono: ScalesIcon },
  { dominio: 'cuerpo', nombre: 'Azul hielo', uso: 'Solo agua y recuperación. Nunca en botones', Icono: DropIcon },
  { dominio: 'peligro', nombre: 'Rojo', uso: 'Solo errores, borrado y avisos de seguridad', Icono: WarningIcon },
];

/** Paleta de color en uso (02-interfaz.md, apartado 1). Todo sale de los tokens del tema activo. */
export function SeccionColor() {
  return (
    <Seccion
      id="color"
      titulo="Color"
      apoyo="El color dice de quién es cada cosa: lima si es de entrenamiento, naranja si es de nutrición y blanco si no es de ninguno."
    >
      <Bloque titulo="Fondo y superficies">
        <ul className="superficies">
          {SUPERFICIES.map(({ token, nombre }) => (
            <li key={token} className="superficies__una">
              <span className="superficies__muestra" style={color(token)} />
              <span className="nota">{nombre}</span>
            </li>
          ))}
        </ul>
      </Bloque>

      <Bloque titulo="Texto">
        <Tarjeta>
          <ul className="textos">
            {TEXTOS.map(({ token, nombre, uso }) => (
              <li key={token} className="textos__uno" style={color(token)}>
                <span className="textos__nombre">{nombre}</span>
                <span className="textos__uso">{uso}</span>
              </li>
            ))}
          </ul>
        </Tarjeta>
      </Bloque>

      <Bloque titulo="Acentos">
        <p className="nota">Cada acento tiene cuatro variantes: relleno con texto negro encima, trazo, tenue y sobre.</p>
        {ACENTOS.map(({ dominio, nombre, uso, Icono }) => (
          <Tarjeta key={dominio}>
            <div className="acento" data-dominio={dominio}>
              <div className="acento__cabecera">
                <Icono className="icono icono--s acento__glifo" weight="bold" aria-hidden="true" />
                <span className="acento__nombre">{nombre}</span>
              </div>
              <p className="acento__uso">{uso}</p>
              <div className="acento__variantes" aria-hidden="true">
                <span className="acento__relleno">Relleno</span>
                <span className="acento__trazo">Trazo</span>
                <span className="acento__tenue">
                  <span className="acento__barra" />
                </span>
              </div>
            </div>
          </Tarjeta>
        ))}
      </Bloque>
    </Seccion>
  );
}
