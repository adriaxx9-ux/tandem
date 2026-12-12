import guia from '../../../docs/guia-atajos-salud.md?raw';
import { describe, expect, it } from 'vitest';
import { bloquesDe } from '../../ui/TextoConFormato';


describe('guía de atajos dentro de la app', () => {
  const bloques = bloquesDe(guia);

  it('se lee entera: títulos, listas y tablas, sin perder los nombres de los atajos', () => {
    const titulos = bloques.filter((b) => b.tipo === 'titulo').map((b) => (b.tipo === 'titulo' ? b.texto : ''));
    expect(titulos.some((t) => t.includes('Tandem leer Salud'))).toBe(true);
    expect(titulos.some((t) => t.includes('Tandem guardar en Salud'))).toBe(true);
    expect(bloques.some((b) => b.tipo === 'lista')).toBe(true);
    expect(bloques.some((b) => b.tipo === 'tabla')).toBe(true);
  });

  it('las tablas conservan sus columnas (sin la fila separadora)', () => {
    for (const b of bloques) {
      if (b.tipo !== 'tabla') continue;
      expect(b.cabecera.length).toBeGreaterThan(1);
      expect(b.filas.every((f) => !f.every((c) => /^:?-{2,}:?$/.test(c)))).toBe(true);
    }
  });

  it('no convierte nada en HTML: el texto con etiquetas queda como texto', () => {
    const [b] = bloquesDe('<img src=x onerror=alert(1)> y **negrita**');
    expect(b).toEqual({ tipo: 'parrafo', texto: '<img src=x onerror=alert(1)> y **negrita**' });
  });
});
