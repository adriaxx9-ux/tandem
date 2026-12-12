import { m } from 'motion/react';
import { ArrowsClockwiseIcon, CheckIcon, PencilSimpleIcon, SwapIcon } from '@phosphor-icons/react';
import { ETIQUETA_ESTADO } from '../../datos/alimentos/tipos';
import type { CatalogoDeAlimentos } from '../../datos/alimentos/base';
import type { EstadoDeComida, FilaComidaRegistrada } from '../../datos/registro/esquemas';
import { consumidoEn } from '../../datos/registro/totalesDelDia';
import type { Comida, Componente } from '../../motor/dieta';
import { Boton } from '../../ui/Boton';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearCifra } from '../../ui/formato';
import { usePulsacion } from '../../ui/movimiento';
import { NOMBRE_DEL_MOMENTO, TEXTOS, TEXTOS_DEL_REGISTRO as R, etiquetaDeHecha } from './textosDeDieta';

/**
 * Nombre del alimento y estado en que se pesa («en seco, sin cocer», «crudo»), de la base.
 * «Tal cual se compra» no se escribe: es lo normal y repetido en cada fila solo estorba.
 */
export function nombreYEstado(catalogo: CatalogoDeAlimentos, alimentoId: string, nombre: string): { nombre: string; estado?: string } {
  const alimento = catalogo.porId(alimentoId);
  if (!alimento) return { nombre };
  return alimento.estado === 'listo' ? { nombre: alimento.nombre } : { nombre: alimento.nombre, estado: ETIQUETA_ESTADO[alimento.estado] };
}

const ETIQUETA_DEL_REGISTRO: Record<EstadoDeComida, string> = {
  'segun-plan': R.hecha,
  'con-cambios': R.conCambios,
  fuera: R.fueraDelPlan,
  saltada: R.saltada,
  extra: R.fueraDelPlan,
};

interface ComidaDelDiaProps {
  comida: Comida;
  catalogo: CatalogoDeAlimentos;
  cambiada: boolean;
  /** Mientras el motor busca otra comida. */
  cambiando: boolean;
  /** Lo registrado de esta comida, si lo hay. */
  registro?: FilaComidaRegistrada | undefined;
  /** Los gramos son los del reajuste del día que ha aceptado el usuario. */
  reajustada?: boolean;
  /** El día ya ha llegado: se puede registrar lo comido. */
  sePuedeRegistrar: boolean;
  alCambiarAlimento: (componente: number) => void;
  alCambiarComida: () => void;
  alMarcarHecha: () => void;
  alEditar: () => void;
}

/**
 * Tarjeta de una comida (01-identidad-y-flujos.md, 6.2, punto 4; 02-interfaz.md, tarjeta de
 * comida con sus estados): alimentos, gramos y totales frente al objetivo, «Hecha» de un toque
 * y «Cambiar». Ya registrada, enseña lo comido y se edita tocando «Editar».
 */
export function ComidaDelDia(props: ComidaDelDiaProps) {
  const { comida, catalogo, cambiada, cambiando, registro, reajustada = false, sePuedeRegistrar } = props;
  const nombre = NOMBRE_DEL_MOMENTO[comida.momento];
  const enMinuscula = nombre.toLocaleLowerCase('es-ES');

  if (registro !== undefined) {
    const consumido = consumidoEn(registro);
    const kcal = formatearCifra(consumido.kcal);
    return (
      <Tarjeta className="dieta-comida" atenuada={registro.estado === 'segun-plan'}>
        <div className="dieta-comida__cabecera">
          <h3 className="dieta-comida__titulo">{nombre}</h3>
          <EtiquetaEstado
            variante={registro.estado === 'saltada' ? 'neutra' : 'dominio'}
            dominio="nutricion"
            icono={registro.estado === 'segun-plan' ? <CheckIcon className="icono icono--xs" weight="bold" aria-hidden="true" /> : undefined}
          >
            {ETIQUETA_DEL_REGISTRO[registro.estado]}
          </EtiquetaEstado>
          {registro.aproximada && <EtiquetaEstado variante="neutra">{R.aproximado}</EtiquetaEstado>}
          {registro.estado !== 'saltada' && (
            <span className="dieta-comida__kcal">
              <Cifra
                valor={consumido.kcal}
                nivel="fila"
                unidad="kcal"
                contar={false}
                aproximado={registro.aproximada}
                lectura={`${nombre}: ${registro.aproximada ? 'unas ' : ''}${kcal} kilocalorías comidas`}
              />
            </span>
          )}
        </div>
        {registro.alimentos.length > 0 && (
          <ul className="dieta-alimentos" aria-label={`Lo comido en ${enMinuscula}`}>
            {registro.alimentos.map((a, i) => (
              <li key={`${i}-${a.alimentoId}`} className="dieta-alimento dieta-alimento--fijo">
                <span className="dieta-alimento__textos">
                  <span className="dieta-alimento__nombre">{a.nombre}</span>
                </span>
                <Cifra valor={a.gramos} nivel="fila" unidad="g" contar={false} aproximado={a.aproximado === true} />
              </li>
            ))}
          </ul>
        )}
        <div className="dieta-comida__acciones">
          <Boton
            variante="secundario"
            tamano="compacto"
            dominio="nutricion"
            icono={<PencilSimpleIcon className="icono icono--s" aria-hidden="true" />}
            onClick={props.alEditar}
            aria-label={`${R.editar}: ${enMinuscula}`}
          >
            {R.editar}
          </Boton>
        </div>
      </Tarjeta>
    );
  }

  const { totales, objetivo } = comida;
  const kcal = formatearCifra(totales.kcal);
  return (
    <Tarjeta className="dieta-comida">
      <div className="dieta-comida__cabecera">
        <h3 className="dieta-comida__titulo">{nombre}</h3>
        {sePuedeRegistrar && <EtiquetaEstado variante="neutra">{R.pendiente}</EtiquetaEstado>}
        {cambiada && (
          <EtiquetaEstado variante="dominio" dominio="nutricion" icono={<SwapIcon className="icono icono--xs" aria-hidden="true" />}>
            {TEXTOS.cambiada}
          </EtiquetaEstado>
        )}
        {reajustada && (
          <EtiquetaEstado variante="dominio" dominio="nutricion" icono={<ArrowsClockwiseIcon className="icono icono--xs" aria-hidden="true" />}>
            {R.reajustada}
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
      <ul className="dieta-alimentos" aria-label={`Alimentos de ${enMinuscula}`}>
        {comida.componentes.map((c, i) => (
          <li key={`${i}-${c.alimentoId}`}>
            {reajustada ? (
              <FilaFija componente={c} catalogo={catalogo} />
            ) : (
              <FilaDeAlimento componente={c} catalogo={catalogo} alPulsar={() => props.alCambiarAlimento(i)} />
            )}
          </li>
        ))}
      </ul>
      <div className="dieta-comida__acciones">
        {sePuedeRegistrar && (
          <Boton
            variante="secundario"
            tamano="compacto"
            dominio="nutricion"
            icono={<CheckIcon className="icono icono--s" weight="bold" aria-hidden="true" />}
            onClick={props.alMarcarHecha}
            aria-label={etiquetaDeHecha(comida.momento)}
          >
            {R.hecha}
          </Boton>
        )}
        {!reajustada && (
          <Boton
            variante="secundario"
            tamano="compacto"
            dominio="nutricion"
            icono={<SwapIcon className="icono icono--s" aria-hidden="true" />}
            cargando={cambiando}
            onClick={props.alCambiarComida}
            aria-label={`${TEXTOS.cambiarComida}: ${enMinuscula}`}
          >
            {TEXTOS.cambiarComida}
          </Boton>
        )}
      </div>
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

/** Fila sin cambio de alimento: los gramos del reajuste no se tocan a mano. */
function FilaFija({ componente, catalogo }: { componente: Componente; catalogo: CatalogoDeAlimentos }) {
  const { nombre, estado } = nombreYEstado(catalogo, componente.alimentoId, componente.nombre);
  return (
    <span className="dieta-alimento dieta-alimento--fijo">
      <span className="dieta-alimento__textos">
        <span className="dieta-alimento__nombre">{nombre}</span>
        {estado && <span className="dieta-alimento__estado">{estado}</span>}
      </span>
      <Cifra valor={componente.gramos} nivel="fila" unidad="g" contar={false} />
    </span>
  );
}
