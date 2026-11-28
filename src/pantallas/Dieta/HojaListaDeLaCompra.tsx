import { BasketIcon } from '@phosphor-icons/react';
import { CATEGORIAS, ETIQUETA_CATEGORIA, type Categoria } from '../../datos/alimentos/tipos';
import type { CatalogoDeAlimentos } from '../../datos/alimentos/base';
import type { GrupoDeCompra } from '../../motor/dieta';
import { Casilla } from '../../ui/Casilla';
import { Cifra } from '../../ui/Cifra';
import { EstadoVacio } from '../../ui/EstadoVacio';
import { HojaInferior } from '../../ui/HojaInferior';
import { formatearCifra } from '../../ui/formato';
import { nombreYEstado } from './ComidaDelDia';
import { TEXTOS } from './textosDeDieta';

/** A partir de un kilo, la cantidad se enseña en kg con un decimal: solo cambia la unidad. */
const GRAMOS_POR_KILO = 1000;

function nombreDeCategoria(categoria: string): string {
  const conocida = CATEGORIAS.find((c): c is Categoria => c === categoria);
  return conocida ? ETIQUETA_CATEGORIA[conocida] : categoria;
}

interface HojaListaDeLaCompraProps {
  abierta: boolean;
  alCerrar: () => void;
  /** «Semana 2 · 16-22 nov». */
  subtitulo: string;
  grupos: readonly GrupoDeCompra[];
  catalogo: CatalogoDeAlimentos;
  comprados: ReadonlySet<string>;
  alMarcar: (alimentoId: string, marcado: boolean) => void;
}

/** Lista de la compra de la semana (01-identidad-y-flujos.md, 6.2, punto 6), por secciones y con casillas. */
export function HojaListaDeLaCompra({ abierta, alCerrar, subtitulo, grupos, catalogo, comprados, alMarcar }: HojaListaDeLaCompraProps) {
  return (
    <HojaInferior abierta={abierta} alCerrar={alCerrar} titulo={TEXTOS.compraTitulo}>
      <div className="dieta-hoja">
        <p className="dieta-hoja__subtitulo">{subtitulo}</p>
        {grupos.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<BasketIcon className="icono icono--m" aria-hidden="true" />}
            titulo={TEXTOS.compraVacia}
            texto={TEXTOS.compraVaciaTexto}
          />
        ) : (
          <>
            <p className="dieta-hoja__intro">{TEXTOS.compraNota}</p>
            {grupos.map((grupo) => (
              <section key={grupo.categoria} className="dieta-compra__grupo" aria-label={nombreDeCategoria(grupo.categoria)}>
                <h3 className="dieta-compra__titulo">{nombreDeCategoria(grupo.categoria)}</h3>
                <ul className="dieta-compra__lista">
                  {grupo.articulos.map((a) => {
                    const { nombre, estado } = nombreYEstado(catalogo, a.alimentoId, a.nombre);
                    const enKilos = a.gramos >= GRAMOS_POR_KILO;
                    const cantidad = enKilos ? a.gramos / GRAMOS_POR_KILO : a.gramos;
                    const unidad = enKilos ? 'kg' : 'g';
                    const marcado = comprados.has(a.alimentoId);
                    return (
                      <li key={a.alimentoId} className="dieta-compra__fila" data-marcado={marcado || undefined}>
                        <Casilla
                          marcada={marcado}
                          alCambiar={(valor) => alMarcar(a.alimentoId, valor)}
                          etiqueta={`Comprado: ${nombre}, ${formatearCifra(cantidad, enKilos ? 1 : 0)} ${unidad}`}
                          dominio="nutricion"
                        />
                        <span className="dieta-alimento__textos">
                          <span className="dieta-alimento__nombre">{nombre}</span>
                          {estado && <span className="dieta-alimento__estado">{estado}</span>}
                        </span>
                        <Cifra valor={cantidad} nivel="fila" unidad={unidad} decimales={enKilos ? 1 : 0} contar={false} />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </HojaInferior>
  );
}
