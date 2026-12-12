import type { CSSProperties } from 'react';
import { formatearFecha } from '../../ui/fecha';
import { fechaCorta, kg } from './cifras';
import { posicionDeFecha, posicionDePeso } from './serieDelGrafico';
import type { SerieDelGrafico } from './serieDelGrafico';

/** Coordenadas del dibujo de la línea: el SVG se estira a su caja y los trazos no se deforman. */
const LADO = 1000;

function enPorcentaje(valor: number): string {
  return `${(valor * 100).toFixed(3)}%`;
}

/** Resumen en texto del gráfico, el que lee VoiceOver (02-interfaz.md, 6.9). NUEVO: pendiente del redactor. */
export function resumenDelGrafico(serie: SerieDelGrafico): string {
  const pesos = serie.puntos.map((p) => p.pesoKg);
  const ultimo = serie.puntos[serie.puntos.length - 1]!;
  const primero = serie.puntos[0]!;
  const n = serie.puntos.length;
  const cuantos = n === 1 ? 'Un pesaje' : `${n} pesajes`;
  const tramo = n === 1 ? `el ${formatearFecha(primero.fecha)}` : `entre el ${formatearFecha(primero.fecha)} y el ${formatearFecha(ultimo.fecha)}`;
  const extremos = n === 1 ? `: ${kg(ultimo.pesoKg)} kg` : `. El más alto, ${kg(Math.max(...pesos))} kg; el más bajo, ${kg(Math.min(...pesos))} kg`;
  const tendencia = `Tendencia el último día: ${kg(ultimo.tendenciaKg)} kg.`;
  const objetivo = serie.objetivoKg === null ? '' : ` Objetivo: ${kg(serie.objetivoKg)} kg.`;
  return `${cuantos} ${tramo}${extremos}. ${tendencia}${objetivo}`;
}

/**
 * Gráfico de peso (02-interfaz.md, 6.9): los pesajes como puntos, la tendencia como línea y el
 * objetivo como línea discontinua. Las líneas se dibujan en SVG; los puntos, las marcas y la
 * rejilla son cajas con los tamaños de tokens.css. El dibujo es decorativo para los lectores de
 * pantalla: debajo va siempre el resumen en texto.
 */
export function GraficoDePeso({ serie }: { serie: SerieDelGrafico }) {
  const coordenadas = serie.puntos.map((p) => ({
    x: posicionDeFecha(serie, p.fecha) * LADO,
    yTendencia: (1 - posicionDePeso(serie, p.tendenciaKg)) * LADO,
  }));
  const linea = coordenadas.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.yTendencia.toFixed(1)}`).join(' ');
  const primera = coordenadas[0];
  const ultima = coordenadas[coordenadas.length - 1];
  const area = primera && ultima && coordenadas.length > 1 ? `${linea} L${ultima.x.toFixed(1)} ${LADO} L${primera.x.toFixed(1)} ${LADO} Z` : '';
  const ultimoPunto = serie.puntos[serie.puntos.length - 1];

  return (
    <figure className="grafico">
      <div className="grafico__rejilla-general" aria-hidden="true">
        <div className="grafico__dibujo">
          {serie.marcasKg.map((marca) => (
            <span key={marca} className="grafico__guia" style={{ insetBlockStart: enPorcentaje(1 - posicionDePeso(serie, marca)) }} />
          ))}
          {serie.objetivoKg !== null && (
            <span className="grafico__objetivo" style={{ insetBlockStart: enPorcentaje(1 - posicionDePeso(serie, serie.objetivoKg)) }} />
          )}
          {coordenadas.length > 1 && (
            <svg className="grafico__svg" viewBox={`0 0 ${LADO} ${LADO}`} preserveAspectRatio="none" focusable="false">
              <path className="grafico__area" d={area} />
              <path className="grafico__linea" d={linea} />
            </svg>
          )}
          {serie.puntos.map((p, i) => {
            const estilo: CSSProperties = {
              insetInlineStart: enPorcentaje(posicionDeFecha(serie, p.fecha)),
              insetBlockStart: enPorcentaje(1 - posicionDePeso(serie, p.pesoKg)),
            };
            return <span key={p.fecha} className={`grafico__punto${i === serie.puntos.length - 1 ? ' grafico__punto--ultimo' : ''}`} style={estilo} />;
          })}
        </div>
        <div className="grafico__eje-y">
          {serie.marcasKg.map((marca) => (
            <span key={marca} className="grafico__marca" style={{ insetBlockStart: enPorcentaje(1 - posicionDePeso(serie, marca)) }}>
              {kg(marca)}
            </span>
          ))}
        </div>
        <div className="grafico__eje-x">
          {serie.marcasFecha.map((fecha, i) => (
            <span key={`${fecha}-${i}`} className={`grafico__marca-fecha grafico__marca-fecha--${i === 0 ? 'inicio' : i === serie.marcasFecha.length - 1 ? 'fin' : 'medio'}`}>
              {fechaCorta(fecha)}
            </span>
          ))}
        </div>
      </div>
      {/* NUEVO: leyenda y explicación de la línea, pendientes del redactor. La recta no se presenta como método validado. */}
      <ul className="grafico__leyenda" aria-hidden="true">
        <li>
          <span className="grafico__clave grafico__clave--punto" /> Pesajes
        </li>
        <li>
          <span className="grafico__clave grafico__clave--linea" /> Tendencia
        </li>
        {serie.objetivoKg !== null && (
          <li>
            <span className="grafico__clave grafico__clave--objetivo" /> Objetivo
          </li>
        )}
      </ul>
      <figcaption className="grafico__resumen">
        {resumenDelGrafico(serie)}
        {ultimoPunto && serie.puntos.length > 1 && ' La tendencia es una media de tus pesajes que suaviza los altibajos de cada día.'}
      </figcaption>
    </figure>
  );
}
