import { Fragment, useMemo } from 'react';
import type { ReactNode } from 'react';
import './TextoConFormato.css';

/**
 * Texto con formato sencillo (un subconjunto de Markdown) convertido en elementos de React,
 * sin `dangerouslySetInnerHTML`: lo escrito nunca se interpreta como HTML. Sirve para enseñar
 * dentro de la app guías escritas en Markdown (por ejemplo, docs/guia-atajos-salud.md).
 *
 * Entiende: títulos (#, ##, ###), párrafos, listas con «-» o «1.», citas con «>», tablas con «|»,
 * bloques de código con ``` y, dentro de una línea, **negrita**, `código` y [enlaces](https://…).
 * Los enlaces solo se convierten si empiezan por https://; el resto queda como texto.
 */

type Bloque =
  | { tipo: 'titulo'; nivel: 1 | 2 | 3; texto: string }
  | { tipo: 'parrafo'; texto: string }
  | { tipo: 'lista'; ordenada: boolean; elementos: string[] }
  | { tipo: 'cita'; texto: string }
  | { tipo: 'tabla'; cabecera: string[]; filas: string[][] }
  | { tipo: 'codigo'; texto: string };

const LISTA = /^\s*(?:[-*]|\d+\.)\s+(.*)$/;
const ORDENADA = /^\s*\d+\.\s+/;

function celdas(linea: string): string[] {
  return linea
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

/** Divide el texto en bloques. Código puro: exportado para las pruebas. */
export function bloquesDe(texto: string): Bloque[] {
  const lineas = texto.replace(/\r\n?/g, '\n').split('\n');
  const bloques: Bloque[] = [];
  let i = 0;
  while (i < lineas.length) {
    const linea = lineas[i] ?? '';
    if (linea.trim() === '' || /^\s*(-{3,}|\*{3,})\s*$/.test(linea)) {
      i += 1;
      continue;
    }
    if (linea.trimStart().startsWith('```')) {
      const codigo: string[] = [];
      i += 1;
      while (i < lineas.length && !(lineas[i] ?? '').trimStart().startsWith('```')) codigo.push(lineas[i++] ?? '');
      i += 1;
      bloques.push({ tipo: 'codigo', texto: codigo.join('\n') });
      continue;
    }
    const titulo = /^(#{1,6})\s+(.*)$/.exec(linea);
    if (titulo) {
      const nivel = Math.min(3, titulo[1]?.length ?? 1) as 1 | 2 | 3;
      bloques.push({ tipo: 'titulo', nivel, texto: titulo[2] ?? '' });
      i += 1;
      continue;
    }
    if (linea.trimStart().startsWith('|')) {
      const filas: string[][] = [];
      while (i < lineas.length && (lineas[i] ?? '').trimStart().startsWith('|')) filas.push(celdas(lineas[i++] ?? ''));
      const [cabecera = [], separador, ...resto] = filas;
      const conSeparador = separador !== undefined && separador.every((c) => /^:?-{2,}:?$/.test(c));
      bloques.push({ tipo: 'tabla', cabecera, filas: conSeparador ? resto : filas.slice(1) });
      continue;
    }
    if (linea.trimStart().startsWith('>')) {
      const cita: string[] = [];
      while (i < lineas.length && (lineas[i] ?? '').trimStart().startsWith('>')) cita.push((lineas[i++] ?? '').replace(/^\s*>\s?/, ''));
      bloques.push({ tipo: 'cita', texto: cita.join(' ') });
      continue;
    }
    if (LISTA.test(linea)) {
      const ordenada = ORDENADA.test(linea);
      const elementos: string[] = [];
      while (i < lineas.length) {
        const actual = lineas[i] ?? '';
        const m = LISTA.exec(actual);
        if (m) elementos.push(m[1] ?? '');
        else if (actual.trim() !== '' && /^\s+/.test(actual) && elementos.length > 0) elementos[elementos.length - 1] += ` ${actual.trim()}`;
        else break;
        i += 1;
      }
      bloques.push({ tipo: 'lista', ordenada, elementos });
      continue;
    }
    const parrafo: string[] = [];
    while (i < lineas.length) {
      const actual = lineas[i] ?? '';
      if (actual.trim() === '' || /^(#{1,6})\s/.test(actual) || actual.trimStart().startsWith('|') || actual.trimStart().startsWith('```') || actual.trimStart().startsWith('>') || LISTA.test(actual)) break;
      parrafo.push(actual.trim());
      i += 1;
    }
    bloques.push({ tipo: 'parrafo', texto: parrafo.join(' ') });
  }
  return bloques;
}

const EN_LINEA = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

/** Negrita, código y enlaces dentro de una línea. */
function enLinea(texto: string): ReactNode[] {
  return texto.split(EN_LINEA).map((trozo, i) => {
    if (trozo.startsWith('**') && trozo.endsWith('**') && trozo.length > 4) return <strong key={i}>{trozo.slice(2, -2)}</strong>;
    if (trozo.startsWith('`') && trozo.endsWith('`') && trozo.length > 2) return <code key={i}>{trozo.slice(1, -1)}</code>;
    const enlace = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(trozo);
    if (enlace) {
      const [, rotulo = '', destino = ''] = enlace;
      return destino.startsWith('https://') ? (
        <a key={i} href={destino} target="_blank" rel="noopener noreferrer">
          {rotulo}
        </a>
      ) : (
        <Fragment key={i}>{rotulo}</Fragment>
      );
    }
    return <Fragment key={i}>{trozo}</Fragment>;
  });
}

interface TextoConFormatoProps {
  texto: string;
  /** Nivel de título HTML del primer nivel del texto (por defecto, h2: la hoja ya tiene su título). */
  nivelBase?: 2 | 3;
}

export function TextoConFormato({ texto, nivelBase = 2 }: TextoConFormatoProps) {
  const bloques = useMemo(() => bloquesDe(texto), [texto]);
  return (
    <div className="formato">
      {bloques.map((b, i) => {
        switch (b.tipo) {
          case 'titulo': {
            const nivel = Math.min(6, nivelBase + b.nivel - 1);
            const Etiqueta = (`h${nivel}` as 'h2' | 'h3' | 'h4' | 'h5');
            return (
              <Etiqueta key={i} className={`formato__titulo formato__titulo--${b.nivel}`}>
                {enLinea(b.texto)}
              </Etiqueta>
            );
          }
          case 'parrafo':
            return <p key={i}>{enLinea(b.texto)}</p>;
          case 'cita':
            return <blockquote key={i}>{enLinea(b.texto)}</blockquote>;
          case 'codigo':
            return (
              <pre key={i} className="formato__codigo">
                <code>{b.texto}</code>
              </pre>
            );
          case 'lista': {
            const Lista = b.ordenada ? 'ol' : 'ul';
            return (
              <Lista key={i}>
                {b.elementos.map((e, j) => (
                  <li key={j}>{enLinea(e)}</li>
                ))}
              </Lista>
            );
          }
          case 'tabla':
            return (
              <div key={i} className="formato__tabla" role="region" aria-label={b.cabecera.join(', ')} tabIndex={0}>
                <table>
                  <thead>
                    <tr>
                      {b.cabecera.map((c, j) => (
                        <th key={j} scope="col">
                          {enLinea(c)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.filas.map((fila, j) => (
                      <tr key={j}>
                        {fila.map((c, k) => (
                          <td key={k}>{enLinea(c)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}
