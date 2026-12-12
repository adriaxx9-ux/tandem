import type { TotalesDelDia } from '../../datos/registro/totalesDelDia';
import type { DiaDeDieta, Totales } from '../../motor/dieta';
import { BarraMacro } from '../../ui/BarraMacro';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearCifra } from '../../ui/formato';
import { useMovimiento } from '../../ui/movimiento';
import { excesoDelDia } from './registroDelDia';
import { TEXTOS, TEXTOS_DEL_REGISTRO as R } from './textosDeDieta';

interface ResumenDelDiaProps {
  dia: DiaDeDieta;
  /** Totales con lo registrado (capa de datos). `null` en los días que aún no han llegado: se enseña el plan. */
  totales: TotalesDelDia | null;
  esHoy: boolean;
}

/**
 * Resumen del día (01-identidad-y-flujos.md, 6.2, puntos 2 y 3): la cifra héroe son las kcal
 * que quedan y debajo van las tres barras de macros. Si el día se pasa del objetivo, la cifra
 * lleva signo («+120») y nunca va en rojo. Los días que aún no han llegado enseñan el plan.
 * Todas las cifras llegan hechas: aquí solo se escriben.
 */
export function ResumenDelDia({ dia, totales, esHoy }: ResumenDelDiaProps) {
  if (totales === null) {
    return <Resumen titulo={TEXTOS.calorias} heroe={dia.totales.kcal} valores={dia.totales} objetivo={dia.objetivo} conSigno={false} aproximado={false} deQue="en el plan" />;
  }
  const exceso = excesoDelDia(totales);
  const pasado = exceso.kcal > 0;
  return (
    <Resumen
      titulo={pasado ? R.porEncima : esHoy ? R.quedanHoy : R.quedaron}
      heroe={pasado ? exceso.kcal : totales.queda.kcal}
      valores={totales.consumido}
      objetivo={totales.objetivo}
      conSigno={pasado}
      aproximado={totales.aproximado}
      deQue="comidos"
      comido={totales.consumido.kcal}
    />
  );
}

interface ResumenProps {
  titulo: string;
  heroe: number;
  valores: Totales;
  objetivo: Totales;
  conSigno: boolean;
  aproximado: boolean;
  /** Para la lectura de las barras: «en el plan» o «comidos». */
  deQue: string;
  comido?: number;
}

function Resumen({ titulo, heroe, valores, objetivo, conSigno, aproximado, deQue, comido }: ResumenProps) {
  const mov = useMovimiento();
  const lecturaHeroe = `${titulo}: ${aproximado ? 'unas ' : ''}${formatearCifra(heroe, 0, conSigno)} kilocalorías, objetivo ${formatearCifra(objetivo.kcal)}`;
  return (
    <Tarjeta className="dieta-resumen">
      <div className="dieta-resumen__heroe">
        {aproximado && (
          <span className="dieta-resumen__aproximado">
            <EtiquetaEstado variante="neutra">{R.aproximado}</EtiquetaEstado>
          </span>
        )}
        <Cifra valor={heroe} nivel="heroe" unidad="kcal" etiqueta={titulo} centrada conSigno={conSigno} aproximado={aproximado} lectura={lecturaHeroe} />
        <span className="dieta-resumen__objetivo" aria-hidden="true">
          {comido !== undefined && (
            <>
              {R.comido}: {aproximado ? '≈' : ''}
              {formatearCifra(comido)}&nbsp;kcal ·{' '}
            </>
          )}
          Objetivo: {formatearCifra(objetivo.kcal)}&nbsp;kcal
        </span>
      </div>
      <div className="dieta-resumen__barras">
        <BarraMacro
          etiqueta="Proteína"
          valor={valores.proteinaG}
          objetivo={objetivo.proteinaG}
          unidad="g"
          dominio="nutricion"
          lectura={`Proteína: ${formatearCifra(valores.proteinaG)} g ${deQue}, objetivo ${formatearCifra(objetivo.proteinaG)} g`}
        />
        <BarraMacro
          etiqueta="Carbohidratos"
          valor={valores.carbohidratosG}
          objetivo={objetivo.carbohidratosG}
          unidad="g"
          dominio="nutricion"
          retardo={mov.t.dur.escalonLargo}
          lectura={`Carbohidratos: ${formatearCifra(valores.carbohidratosG)} g ${deQue}, objetivo ${formatearCifra(objetivo.carbohidratosG)} g`}
        />
        <BarraMacro
          etiqueta="Grasa"
          valor={valores.grasaG}
          objetivo={objetivo.grasaG}
          unidad="g"
          dominio="nutricion"
          retardo={mov.t.dur.escalonLargo * 2}
          lectura={`Grasa: ${formatearCifra(valores.grasaG)} g ${deQue}, objetivo ${formatearCifra(objetivo.grasaG)} g`}
        />
      </div>
    </Tarjeta>
  );
}
