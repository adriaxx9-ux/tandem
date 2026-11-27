import { useState } from 'react';
import {
  BasketIcon,
  CaretDoubleUpIcon,
  CheckIcon,
  DropIcon,
  MinusIcon,
  PlusIcon,
  ScalesIcon,
  SealCheckIcon,
  SwapIcon,
  TrophyIcon,
} from '@phosphor-icons/react';
import { Anillo } from '../../ui/Anillo';
import { AnilloDia } from '../../ui/AnilloDia';
import { AvatarPerfil } from '../../ui/AvatarPerfil';
import { BarraMacro } from '../../ui/BarraMacro';
import { Boton } from '../../ui/Boton';
import { Cabecera } from '../../ui/Cabecera';
import { Casilla } from '../../ui/Casilla';
import { Chip } from '../../ui/Chip';
import { Cifra } from '../../ui/Cifra';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { Interruptor } from '../../ui/Interruptor';
import { Relevo } from '../../ui/Relevo';
import { SelectorSegmentado } from '../../ui/SelectorSegmentado';
import type { OpcionSegmentada } from '../../ui/SelectorSegmentado';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearCifra } from '../../ui/formato';
import { useMovimiento } from '../../ui/movimiento';
import { Bloque, Seccion } from './Bloques';
import { useMuestra } from './contexto';
import { EJEMPLO } from './datosEjemplo';

type Rango = '4s' | '3m' | '1a' | 'todo';
const RANGOS: readonly OpcionSegmentada<Rango>[] = [
  { valor: '4s', etiqueta: '4 semanas' },
  { valor: '3m', etiqueta: '3 meses' },
  { valor: '1a', etiqueta: '1 año' },
  { valor: 'todo', etiqueta: 'Todo' },
];

const MATERIAL = ['Mancuernas', 'Barra', 'Sin material'] as const;
const HORAS_DE_SUENO = [
  { texto: '≤5', lectura: '5 horas o menos' },
  { texto: '6', lectura: '6 horas' },
  { texto: '7', lectura: '7 horas' },
  { texto: '8', lectura: '8 horas' },
  { texto: '≥9', lectura: '9 horas o más' },
] as const;
/** Paso de carga de los botones − y + (dato de ejemplo). */
const PASO_KG = 2.5;
/** Tope de la demostración, para que la cifra héroe quepa entre los dos botones a 375 px de ancho. */
const CARGA_MAXIMA_KG = 97.5;

/** Componentes en sus estados (02-interfaz.md, apartado 6). */
export function SeccionComponentes() {
  const { irAPestana, mostrarAviso } = useMuestra();
  const mov = useMovimiento();
  const { kcal, proteina, carbohidratos, grasa, agua, sesion } = EJEMPLO;

  const [guardando, setGuardando] = useState(false);
  const [carga, setCarga] = useState<number>(sesion.cargaKg);
  const [rango, setRango] = useState<Rango>('4s');
  const [avisos, setAvisos] = useState(true);
  const [calendario, setCalendario] = useState(false);
  const [material, setMaterial] = useState<ReadonlySet<string>>(new Set(['Mancuernas']));
  const [sueno, setSueno] = useState<string | null>(null);
  const [compra, setCompra] = useState(true);

  const guardar = (): void => {
    setGuardando(true);
    // Espera simulada para enseñar el estado «cargando»: dura un ciclo del indicador.
    window.setTimeout(() => setGuardando(false), mov.t.dur.ciclo * 1000);
  };

  const alternarMaterial = (nombre: string): void => {
    setMaterial((actual) => {
      const siguiente = new Set(actual);
      if (siguiente.has(nombre)) siguiente.delete(nombre);
      else siguiente.add(nombre);
      return siguiente;
    });
  };

  return (
    <Seccion
      id="componentes"
      titulo="Componentes"
      apoyo="Las piezas con las que se construirán las pantallas, en sus estados. Todas se pueden tocar."
    >
      <Bloque titulo="Botón principal">
        <div className="pila">
          <Boton dominio="entreno" anchoCompleto>
            Empezar sesión
          </Boton>
          <Boton dominio="nutricion" anchoCompleto>
            Registrar comida
          </Boton>
          <Boton anchoCompleto>Registrar peso</Boton>
        </div>
        <p className="nota">Lima si es de entrenamiento, naranja si es de nutrición y blanco en pantallas neutras.</p>
      </Bloque>

      <Bloque titulo="Otros botones">
        <div className="fila">
          <Boton variante="secundario">Cambiar comida</Boton>
          <Boton variante="secundario" dominio="entreno">
            Adelantar sesión
          </Boton>
        </div>
        <div className="fila">
          <Boton variante="texto">Ahora no</Boton>
          <Boton variante="texto" dominio="nutricion">
            Reajustar
          </Boton>
          <Boton variante="destructivo">Borrar</Boton>
        </div>
        <div className="fila">
          <Boton tamano="compacto" dominio="nutricion">
            Hecha
          </Boton>
          <Boton
            tamano="compacto"
            variante="secundario"
            icono={<SwapIcon className="icono icono--s" aria-hidden="true" />}
          >
            Cambiar
          </Boton>
          <Boton
            variante="icono"
            conFondo
            etiqueta="Ver lista de la compra"
            icono={<BasketIcon className="icono icono--m" aria-hidden="true" />}
          />
        </div>
      </Bloque>

      <Bloque titulo="Cargando y desactivado">
        <div className="fila">
          <Boton cargando={guardando} onClick={guardar}>
            Guardar
          </Boton>
          <Boton disabled>Escanear código</Boton>
        </div>
        <p className="nota">El escáner necesita conexión. Toca «Guardar» para ver el estado de espera.</p>
      </Bloque>

      <Bloque titulo="Modo sesión">
        <div className="carga">
          <Boton
            variante="icono"
            tamano="sesion"
            etiqueta={`Restar ${formatearCifra(PASO_KG, 1)} kilos`}
            icono={<MinusIcon className="icono icono--l" weight="bold" aria-hidden="true" />}
            onClick={() => setCarga((actual) => Math.max(0, actual - PASO_KG))}
          />
          <span className="carga__cifra" aria-live="polite">
            <span className="carga__valor">
              <Relevo valor={carga} texto={formatearCifra(carga, Number.isInteger(carga) ? 0 : 1)} />
            </span>
            <span className="carga__unidad">kg</span>
          </span>
          <Boton
            variante="icono"
            tamano="sesion"
            etiqueta={`Sumar ${formatearCifra(PASO_KG, 1)} kilos`}
            icono={<PlusIcon className="icono icono--l" weight="bold" aria-hidden="true" />}
            onClick={() => setCarga((actual) => Math.min(CARGA_MAXIMA_KG, actual + PASO_KG))}
          />
        </div>
        <Boton dominio="entreno" tamano="sesion" anchoCompleto>
          Serie hecha
        </Boton>
      </Bloque>

      <Bloque titulo="Tarjeta">
        <div className="pila">
          <Tarjeta titulo="Lista de la compra" apoyo="12 productos pendientes" />
          <Tarjeta
            titulo="Cena · Merluza con verduras"
            apoyo="540 kcal · 38 g de proteína"
            alPulsar={() => mostrarAviso({ variante: 'informativo', texto: 'Aquí se abriría el detalle' })}
          />
          <Tarjeta atenuada>
            <div className="comida-hecha">
              <CheckIcon className="icono icono--s" weight="bold" aria-hidden="true" />
              <div className="pila pila--minima">
                <span className="tarjeta__titulo">Desayuno · Avena con fruta</span>
                <span className="tarjeta__apoyo">Hecha · 480 kcal</span>
              </div>
            </div>
          </Tarjeta>
        </div>
      </Bloque>

      <Bloque titulo="Anillo del día">
        <div className="centrado">
          <AnilloDia
            sesion={sesion.ejerciciosHechos / sesion.ejercicios}
            calorias={kcal.registradas / kcal.objetivo}
            halo="nutricion"
            lectura={`Calorías: ${kcal.registradas} de ${kcal.objetivo}. Sesión: ${sesion.ejerciciosHechos} de ${sesion.ejercicios} ejercicios`}
            alTocarEntreno={() => irAPestana('entreno')}
            alTocarDieta={() => irAPestana('dieta')}
          >
            <Cifra
              valor={kcal.quedan}
              nivel="heroe"
              etiqueta="kcal quedan"
              etiquetaDebajo
              centrada
              retardo={mov.t.dur.retardoCorto}
              lectura={`Quedan ${kcal.quedan} kilocalorías`}
            />
          </AnilloDia>
        </div>
        <p className="nota nota--centrada">
          La mitad lima es la sesión; la naranja, las calorías. Al tocar una mitad se va a su pestaña.
        </p>
      </Bloque>

      <Bloque titulo="Anillo de progreso">
        <div className="fila fila--repartida">
          <Anillo tamano="s" dominio="cuerpo" valor={0} lectura="Agua: 0 de 8 vasos" />
          <Anillo tamano="s" dominio="cuerpo" valor={agua.vasos / agua.objetivoVasos} lectura={`Agua: ${agua.vasos} de ${agua.objetivoVasos} vasos`}>
            <DropIcon className="icono icono--s icono-cuerpo" weight="fill" aria-hidden="true" />
          </Anillo>
          <Anillo tamano="s" dominio="entreno" valor={1} lectura="Sesión completada">
            <CheckIcon className="icono icono--s icono-entreno" weight="bold" aria-hidden="true" />
          </Anillo>
          <Anillo tamano="s" dominio="entreno" valor={0.5} desactivado lectura="Hoy es día de descanso" />
        </div>
        <div className="fila fila--repartida">
          <Anillo dominio="nutricion" valor={proteina.valor / proteina.objetivo} lectura={`Proteína: ${proteina.valor} de ${proteina.objetivo} gramos`}>
            <Cifra valor={proteina.valor} unidad="g" etiqueta="Proteína" etiquetaDebajo centrada retardo={mov.t.dur.retardoCorto} />
          </Anillo>
          <Anillo dominio="entreno" valor={1} lectura="Series de la semana: 22 de 22">
            <Cifra valor={22} etiqueta="Series" etiquetaDebajo centrada retardo={mov.t.dur.retardoCorto} />
          </Anillo>
        </div>
        <div className="fila fila--repartida">
          <Anillo dominio="nutricion" valor={(kcal.objetivo + 120) / kcal.objetivo} lectura={`Calorías: 120 por encima de ${kcal.objetivo}`}>
            <Cifra valor={120} conSigno etiqueta="kcal" etiquetaDebajo centrada contar={false} />
          </Anillo>
          <p className="nota nota--lateral">Pasarse del objetivo no es un error: una marca en el arco y la cifra con signo. Sin rojo.</p>
        </div>
      </Bloque>

      <Bloque titulo="Barra de macros">
        <Tarjeta>
          <div className="pila pila--barras">
            <BarraMacro etiqueta="Proteína" dominio="nutricion" valor={proteina.valor} objetivo={proteina.objetivo} unidad="g" />
            <BarraMacro
              etiqueta="Carbohidratos"
              dominio="nutricion"
              valor={carbohidratos.valor}
              objetivo={carbohidratos.objetivo}
              unidad="g"
              retardo={mov.t.dur.escalonLargo}
            />
            <BarraMacro
              etiqueta="Grasa"
              dominio="nutricion"
              valor={grasa.objetivo}
              objetivo={grasa.objetivo}
              unidad="g"
              retardo={mov.t.dur.escalonLargo * 2}
            />
            <BarraMacro etiqueta="Fibra" dominio="nutricion" valor={0} objetivo={30} unidad="g" />
            <BarraMacro etiqueta="Agua" dominio="cuerpo" valor={2.4} objetivo={agua.objetivoLitros} unidad="L" decimales={1} />
          </div>
        </Tarjeta>
        <p className="nota">En marcha, cumplido, vacío y por encima del objetivo.</p>
      </Bloque>

      <Bloque titulo="Selector segmentado">
        <SelectorSegmentado etiqueta="Rango" opciones={RANGOS} valor={rango} alCambiar={setRango} />
      </Bloque>

      <Bloque titulo="Interruptor">
        <Tarjeta>
          <div className="filas-interruptor">
            <Interruptor etiqueta="Avisos al abrir la app" activado={avisos} alCambiar={setAvisos} />
            <Interruptor
              etiqueta="Aceptar el ajuste"
              descripcion="Sentadilla: de 60 kg a 62,5 kg"
              dominio="entreno"
              activado={calendario}
              alCambiar={setCalendario}
            />
            <Interruptor
              etiqueta="Sincronizar con Salud"
              descripcion="Necesita el atajo de Salud"
              activado={false}
              alCambiar={() => undefined}
              desactivado
            />
          </div>
        </Tarjeta>
      </Bloque>

      <Bloque titulo="Chips">
        <div className="fila">
          <Chip
            dominio="cuerpo"
            icono={<DropIcon className="icono icono--s" aria-hidden="true" />}
            onClick={() => mostrarAviso({ variante: 'deshacer', texto: 'Agua añadida', dominio: 'cuerpo', alDeshacer: () => undefined })}
          >
            +1 vaso
          </Chip>
          <Chip icono={<ScalesIcon className="icono icono--s" aria-hidden="true" />}>Peso</Chip>
          <Chip disabled>Chequeo</Chip>
        </div>
        <div className="fila" role="group" aria-label="Material disponible">
          {MATERIAL.map((nombre) => (
            <Chip
              key={nombre}
              variante="seleccion"
              dominio="entreno"
              seleccionado={material.has(nombre)}
              onClick={() => alternarMaterial(nombre)}
            >
              {nombre}
            </Chip>
          ))}
        </div>
        <Tarjeta>
          <div className="chequeo">
            <span className="chequeo__titulo">Sueño</span>
            <div className="chequeo__pasos" role="group" aria-label="Horas de sueño">
              {HORAS_DE_SUENO.map(({ texto, lectura }) => (
                <Chip
                  key={texto}
                  variante="paso"
                  seleccionado={sueno === texto}
                  habitual={texto === '7'}
                  onClick={() => setSueno(texto)}
                  aria-label={lectura}
                >
                  {texto}
                </Chip>
              ))}
            </div>
            <p className="nota">El contorno marca tu hora habitual, sin estar elegida.</p>
          </div>
        </Tarjeta>
      </Bloque>

      <Bloque titulo="Casilla y etiquetas de estado">
        <Tarjeta>
          <div className="fila-casilla">
            <Casilla marcada={compra} alCambiar={setCompra} dominio="nutricion" etiqueta="Arroz integral, 1 kg" />
            <span className="filas__titulo" aria-hidden="true">
              Arroz integral, 1 kg
            </span>
          </div>
        </Tarjeta>
        <div className="fila">
          <EtiquetaEstado icono={<span aria-hidden="true">≈</span>}>Aproximado</EtiquetaEstado>
          <EtiquetaEstado>Respuesta preparada</EtiquetaEstado>
          <EtiquetaEstado
            variante="dominio"
            dominio="entreno"
            icono={<CaretDoubleUpIcon className="icono icono--xs" weight="bold" aria-hidden="true" />}
          >
            Entreno · Pierna
          </EtiquetaEstado>
          <EtiquetaEstado
            variante="dominio"
            dominio="nutricion"
            icono={<SealCheckIcon className="icono icono--xs" weight="bold" aria-hidden="true" />}
          >
            Comprobado
          </EtiquetaEstado>
          <EtiquetaEstado
            variante="logro"
            dominio="entreno"
            icono={<TrophyIcon className="icono icono--xs" weight="bold" aria-hidden="true" />}
          >
            Récord
          </EtiquetaEstado>
        </div>
      </Bloque>

      <Bloque titulo="Cabecera y avatar de perfil">
        <div className="marco">
          <Cabecera titulo="Progreso" fija={false} avatar={<AvatarPerfil inicial="A" pendiente />} />
        </div>
        <div className="marco">
          <Cabecera
            variante="detalle"
            titulo="Sentadilla"
            fija={false}
            alVolver={() => undefined}
            accion={<AvatarPerfil etiqueta="Perfil, sin foto" />}
          />
        </div>
        <p className="nota">El punto del avatar avisa de algo pendiente, como una copia de seguridad atrasada.</p>
      </Bloque>

      <Bloque titulo="Avisos">
        <div className="fila">
          <Boton
            variante="secundario"
            tamano="compacto"
            onClick={() =>
              mostrarAviso({ variante: 'deshacer', texto: 'Comida registrada', dominio: 'nutricion', alDeshacer: () => undefined })
            }
          >
            Con «Deshacer»
          </Boton>
          <Boton
            variante="secundario"
            tamano="compacto"
            onClick={() => mostrarAviso({ variante: 'informativo', texto: 'Copia guardada en Archivos' })}
          >
            Informativo
          </Boton>
          <Boton
            variante="secundario"
            tamano="compacto"
            onClick={() =>
              mostrarAviso({ variante: 'error', texto: 'No se ha podido guardar', alReintentar: () => undefined })
            }
          >
            De error
          </Boton>
        </div>
        <p className="nota">Lo de cada día se hace de un toque y se puede deshacer durante 5 segundos, sin pedir confirmación.</p>
      </Bloque>
    </Seccion>
  );
}
