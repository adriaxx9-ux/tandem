import { TrophyIcon } from '@phosphor-icons/react';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearCifra } from '../../ui/formato';
import { Bloque, Seccion } from './Bloques';
import { EJEMPLO } from './datosEjemplo';

const ESCALA = [
  { clase: 'titulo-1', nombre: 'Título 1', texto: 'Entrenamiento' },
  { clase: 'titulo-2', nombre: 'Título 2', texto: 'Semana 3 de 4' },
  { clase: 'cuerpo-fuerte', nombre: 'Cuerpo fuerte', texto: 'Registrar comida' },
  { clase: 'cuerpo', nombre: 'Cuerpo', texto: 'Hoy toca pierna. Unos 55 min.' },
  { clase: 'secundario', nombre: 'Secundario', texto: 'Texto de apoyo y chips' },
  { clase: 'nota', nombre: 'Nota', texto: 'El tamaño más pequeño que se usa' },
  { clase: 'etiqueta', nombre: 'Etiqueta', texto: 'Quedan hoy' },
] as const;

/** Tipografía y cifras (02-interfaz.md, apartado 2). Las cifras son datos de ejemplo. */
export function SeccionTipografia() {
  const { sesion } = EJEMPLO;
  return (
    <Seccion
      id="tipografia"
      titulo="Tipografía y cifras"
      apoyo="Una cifra manda en cada pantalla. Las cifras van en Barlow Condensed, siempre tabulares; el texto, en la fuente del iPhone."
    >
      <Bloque titulo="Cifra de temporizador">
        <span className="cifra-temporizador" role="img" aria-label="Cuenta atrás: 1 minuto y 30 segundos">
          1:30
        </span>
      </Bloque>

      <Bloque titulo="Cifra héroe">
        <Cifra valor={EJEMPLO.pesoKg} decimales={1} nivel="heroe" unidad="kg" etiqueta="Peso" contar={false} />
      </Bloque>

      <Bloque titulo="Cifras de bloque">
        <div className="trio">
          <Cifra valor={EJEMPLO.proteina.valor} unidad="g" etiqueta="Proteína" contar={false} />
          <Cifra valor={EJEMPLO.agua.litros} decimales={1} unidad="L" etiqueta="Agua" contar={false} />
          <Cifra valor={sesion.duracionMin} unidad="min" etiqueta="Sesión" contar={false} />
        </div>
      </Bloque>

      <Bloque titulo="Cifras de fila">
        <Tarjeta>
          <ul className="filas">
            <li className="filas__una">
              <span className="filas__titulo">{sesion.ejercicio}</span>
              <Cifra valor={sesion.cargaKg} nivel="fila" unidad="kg" lectura={`${sesion.cargaKg} kilos`} />
            </li>
            <li className="filas__una">
              <span className="filas__titulo">Cintura</span>
              <Cifra valor={EJEMPLO.cinturaCm} decimales={1} nivel="fila" unidad="cm" />
            </li>
            <li className="filas__una">
              <span className="filas__titulo">Pasos</span>
              <Cifra valor={EJEMPLO.pasos} nivel="fila" />
            </li>
          </ul>
        </Tarjeta>
      </Bloque>

      <Bloque titulo="Logro y aproximado">
        <div className="trio trio--dos">
          <div className="pila pila--corta">
            <Cifra
              valor={EJEMPLO.record.cargaKg}
              decimales={1}
              unidad="kg"
              logro="entreno"
              iconoLogro={<TrophyIcon className="icono icono--m" weight="fill" aria-hidden="true" />}
              contar={false}
            />
            <p className="nota">Una cifra solo toma el acento cuando es un logro</p>
          </div>
          <div className="pila pila--corta">
            <Cifra valor={EJEMPLO.fotoPlatoKcal} unidad="kcal" aproximado contar={false} />
            <EtiquetaEstado icono={<span aria-hidden="true">≈</span>}>Aproximado</EtiquetaEstado>
          </div>
        </div>
      </Bloque>

      <Bloque titulo="Escala de texto">
        <Tarjeta>
          <ul className="escala">
            {ESCALA.map(({ clase, nombre, texto }) => (
              <li key={clase} className="escala__nivel">
                <span className="escala__nombre">{nombre}</span>
                <span className={`escala__muestra escala__muestra--${clase}`}>{texto}</span>
              </li>
            ))}
          </ul>
        </Tarjeta>
        <p className="nota">
          Escritura de cifras: coma decimal ({formatearCifra(EJEMPLO.pesoKg, 1)}), sin separador hasta cuatro cifras (
          {formatearCifra(EJEMPLO.kcal.objetivo)}) y espacio fino a partir de cinco ({formatearCifra(EJEMPLO.pasos)}).
        </p>
      </Bloque>
    </Seccion>
  );
}
