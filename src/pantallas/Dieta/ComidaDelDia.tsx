import { m } from 'motion/react';
import { SwapIcon } from '@phosphor-icons/react';
import { ETIQUETA_ESTADO } from '../../datos/alimentos/tipos';
import type { CatalogoDeAlimentos } from '../../datos/alimentos/base';
import type { Comida, Componente } from '../../motor/dieta';
import { Boton } from '../../ui/Boton';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearCifra } from '../../ui/formato';
import { usePulsacion } from '../../ui/movimiento';
import { NOMBRE_DEL_MOMENTO, TEXTOS } from './textosDeDieta';

/**
 * Nombre del alimento y estado en que se pesa («en seco, sin cocer», «crudo»), de la base.
 * «Tal cual se compra» no se escribe: es lo normal y repetido en cada fila solo estorba.
 */
export function nombreYEstado(catalogo: CatalogoDeAlimentos, alimentoId: string, nombre: string): { nombre: string; estado?: string } {
  const alimento = catalogo.porId(alimentoId);
  if (!alimento) return { nombre };
  return alimento.estado === 'listo' ? { nombre: alimento.nombre } : { nombre: alimento.nombre, estado: ETIQUETA_ESTADO[alimento.estado] };
}

interface ComidaDelDiaProps {
  comida: Comida;
  catalogo: CatalogoDeAlimentos;
  cambiada: boolean;
  /** Mientras el motor busca otra comida. */
  cambiando: boolean;
  alCambiarAlimento: (componente: number) => void;
  alCambiarComida: () => void;
}

/** Tarjeta de una comida (01-identidad-y-flujos.md, 6.2, punto 4): alimentos, gramos y totales frente al objetivo. */
export function ComidaDelDia({ comida, catalogo, cambiada, cambiando, alCambiarAlimento, alCambiarComida }: ComidaDelDiaProps) {
  const nombre = NOMBRE_DEL_MOMENTO[comida.momento];
  const { totales, objetivo } = comida;
  const kcal = formatearCifra(totales.kcal);
  return (
    <Tarjeta className="dieta-comida">
      <div className="dieta-comida__cabecera">
        <h3 className="dieta-comida__titulo">{nombre}</h3>
        {cambiada && (
          <EtiquetaEstado variante="dominio" dominio="nutricion" icono={<SwapIcon className="icono icono--xs" aria-hidden="true" />}>
            {TEXTOS.cambiada}
          </EtiquetaEstado>
        )}
        <span className="dieta-comida__kcal">
          <Cifra valor={totales.kcal} nivel="fila" unidad="kcal" contar={false} lectura={`${nombre}: ${kcal} kilocalorías`} />
        </span>
      </div>
      {/* Cada dato va entero en su línea: la cifra no se separa de su rótulo ni de su unidad. */}
      <p className="dieta-comida__apoyo">
        <span>Objetivo:&nbsp;{formatearCifra(objetivo.kcal)}&nbsp;kcal</span>
        <span>Proteína&nbsp;{formatearCifra(totales.proteinaG)}&nbsp;g</span>
        <span>Carbohidratos&nbsp;{formatearCifra(totales.carbohidratosG)}&nbsp;g</span>
        <span>Grasa&nbsp;{formatearCifra(totales.grasaG)}&nbsp;g</span>
      </p>
      <ul className="dieta-alimentos" aria-label={`Alimentos de ${nombre.toLocaleLowerCase('es-ES')}`}>
        {comida.componentes.map((c, i) => (
          <li key={`${i}-${c.alimentoId}`}>
            <FilaDeAlimento componente={c} catalogo={catalogo} alPulsar={() => alCambiarAlimento(i)} />
          </li>
        ))}
      </ul>
      <Boton
        variante="secundario"
        tamano="compacto"
        dominio="nutricion"
        className="dieta-comida__cambiar"
        icono={<SwapIcon className="icono icono--s" aria-hidden="true" />}
        cargando={cambiando}
        onClick={alCambiarComida}
        aria-label={`${TEXTOS.cambiarComida}: ${nombre.toLocaleLowerCase('es-ES')}`}
      >
        {TEXTOS.cambiarComida}
      </Boton>
    </Tarjeta>
  );
}

function FilaDeAlimento({ componente, catalogo, alPulsar }: { componente: Componente; catalogo: CatalogoDeAlimentos; alPulsar: () => void }) {
  const pulsacion = usePulsacion<HTMLButtonElement>('tarjeta');
  const { nombre, estado } = nombreYEstado(catalogo, componente.alimentoId, componente.nombre);
  const gramos = formatearCifra(componente.gramos);
  return (
    <m.button
      {...pulsacion}
      type="button"
      className="dieta-alimento"
      onClick={alPulsar}
      aria-label={`${TEXTOS.cambiarAlimento}: ${nombre}${estado ? `, ${estado}` : ''}, ${gramos} g`}
    >
      <span className="dieta-alimento__textos">
        <span className="dieta-alimento__nombre">{nombre}</span>
        {estado && <span className="dieta-alimento__estado">{estado}</span>}
      </span>
      <Cifra valor={componente.gramos} nivel="fila" unidad="g" contar={false} />
      <SwapIcon className="icono icono--s dieta-alimento__icono" aria-hidden="true" />
    </m.button>
  );
}
