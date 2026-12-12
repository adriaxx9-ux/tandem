/**
 * Aplicar una propuesta que el usuario ha aceptado. Antes de guardar nada se vuelve a validar
 * con el motor y con el plan de ese momento (docs/ia.md, apartado 13): lo que se enseñó pudo
 * dejar de valer. Se guarda con las funciones de la capa de datos y de cada pestaña.
 *
 * Lo que este archivo no sabe aplicar todavía se dice, no se finge:
 * - «Sesión más corta» (`sesion-reducida`): guardarla en la semana exige recalcular el volumen,
 *   y esa función de Entreno (`conSesiones`) no está exportada.
 * - «Ajustar plan» con un ritmo que el perfil no puede guardar: el perfil solo tiene peso
 *   deseado y fecha, no ritmo. Solo se aplica si el perfil da las mismas cifras que se enseñaron.
 */
import { guardarPerfil } from '../../datos/bd';
import type { Perfil } from '../../datos/perfil';
import type { AccionPlana, ProteccionDeAcciones } from '../../ia';
import { guardarCambio } from '../Dieta/planGuardado';
import { cambiarEnLaSemana } from '../Entreno/entrenoDePerfil';
import { guardarSemanaCambiada } from '../Entreno/guardadoDeEntreno';
import { planDePerfil } from '../Plan/planDePerfil';
import type { ModuloDeIA } from './cargaDeIA';
import { cargarDatosDeExpertos, entornoParaLaPropuesta, type DatosDeExpertos, type PlanesVisibles } from './datosDeExpertos';
import { cambioDeComidaEntre, cambioDeEjercicioEn, mismoPlan, perfilConObjetivo } from './propuestas';

export type ResultadoDeAplicar =
  | { ok: true; resumen: string; perfil?: Perfil }
  /** El motor ya no la admite con el plan de ahora. `explicacion`: la del motor. */
  | { ok: false; motivo: 'ya-no-vale'; explicacion: string }
  /** Válida, pero esta pantalla aún no sabe guardarla. */
  | { ok: false; motivo: 'no-aqui'; tipo: 'sesion' | 'plan' }
  | { ok: false; motivo: 'no-se-pudo-guardar' };

/** «Pasar a mantenimiento»: la propuesta que protege (src/ia/acciones.ts, `esProtectora`). */
export const ACCION_MANTENER: AccionPlana = { tipo: 'ajustar-plan', dia: '', comida: '', de: '', a: 'mantener', motivo: 'enfermedad', cantidad: 0 };

export interface EntornoDeAplicar {
  ia: ModuloDeIA;
  perfil: Perfil;
  hoy: string;
  ahora: Date;
  /**
   * La protección que piden ahora las conversaciones (IA3, IA4, IA6), con los datos de ese
   * momento. En la pantalla: `ia.proteccionActual(almacen, ia.perfilExigeProfesional(datos.datos))`.
   */
  proteccion: (datos: DatosDeExpertos) => Promise<ProteccionDeAcciones>;
  planes: PlanesVisibles;
  /** Para las pruebas: de dónde salen los planes de ese momento. */
  cargar?: (perfil: Perfil, hoy: string, ahora: Date, planes: PlanesVisibles) => Promise<DatosDeExpertos>;
}

/** `json`: la acción tal como se guardó con el mensaje. Se vuelve a leer y a validar entera. */
export async function aplicarPropuesta(entorno: EntornoDeAplicar, json: unknown): Promise<ResultadoDeAplicar> {
  const { ia, perfil, hoy, ahora, planes } = entorno;
  const datos = await (entorno.cargar ?? cargarDatosDeExpertos)(perfil, hoy, ahora, planes);
  const proteccion = await entorno.proteccion(datos);
  // Con TCA, crisis o urgencia no se aplica nada (IA4). `conProteccion` también lo rechaza; aquí se corta antes.
  if (proteccion.ningunaPropuesta) return { ok: false, motivo: 'ya-no-vale', explicacion: ia.TEXTO_DE_DERIVACION };
  // Solo protectoras con derivación (IA6) y el aviso de embarazo o lactancia en el mantenimiento (IA3).
  const validada = ia.validarAccion(json, ia.conProteccion(entornoParaLaPropuesta(datos, json), proteccion));
  if (validada.estado === 'rechazada') return { ok: false, motivo: 'ya-no-vale', explicacion: validada.explicacion };
  const { efecto, resumen, accion } = validada;

  switch (efecto.tipo) {
    case 'dia-de-dieta': {
      const dieta = datos.dieta;
      const antes = dieta?.dias.find((d) => d.indice === efecto.dia.indice);
      const fecha = efecto.dia.fecha ?? antes?.fecha;
      if (dieta === undefined || antes === undefined || fecha === undefined || (accion.tipo !== 'cambiar-alimento' && accion.tipo !== 'cambiar-comida')) {
        return { ok: false, motivo: 'no-se-pudo-guardar' };
      }
      const cambio = cambioDeComidaEntre(accion.tipo, antes, efecto.dia, dieta.plan.semilla);
      if (cambio === null) return { ok: false, motivo: 'no-se-pudo-guardar' };
      const guardado = await guardarCambio({ fecha, plan: dieta.plan, comida: cambio.comida, cambio: cambio.cambio, dia: efecto.dia }).catch(() => false);
      return guardado ? { ok: true, resumen } : { ok: false, motivo: 'no-se-pudo-guardar' };
    }
    case 'semana': {
      const e = datos.entreno;
      if (e === undefined) return { ok: false, motivo: 'no-se-pudo-guardar' };
      const guardado = await guardarSemanaCambiada({ ...e.entreno, semana: efecto.semana }, e.pruebaId, ahora);
      return guardado ? { ok: true, resumen } : { ok: false, motivo: 'no-se-pudo-guardar' };
    }
    case 'sesion': {
      const e = datos.entreno;
      if (accion.tipo !== 'cambiar-ejercicio') return { ok: false, motivo: 'no-aqui', tipo: 'sesion' };
      if (e === undefined) return { ok: false, motivo: 'no-se-pudo-guardar' };
      const cambio = cambioDeEjercicioEn(e.entreno.semana, efecto.sesion);
      if (cambio === null) return { ok: false, motivo: 'no-se-pudo-guardar' };
      const semana = cambiarEnLaSemana(e.entreno.contexto, e.entreno.semana, cambio.dia, cambio.indice, cambio.nuevoId);
      if (!semana.ok) return { ok: false, motivo: 'ya-no-vale', explicacion: ia.TEXTO_DE_PROPUESTA_NO_APLICADA.texto };
      const guardado = await guardarSemanaCambiada({ ...e.entreno, semana: semana.semana }, e.pruebaId, ahora);
      return guardado ? { ok: true, resumen } : { ok: false, motivo: 'no-se-pudo-guardar' };
    }
    case 'plan': {
      const nuevo = perfilConObjetivo(perfil, efecto.objetivo, hoy);
      let coincide = false;
      try {
        const calculado = planDePerfil(nuevo, hoy);
        coincide = calculado.ok && mismoPlan(calculado.plan, efecto.plan);
      } catch {
        coincide = false;
      }
      if (!coincide) return { ok: false, motivo: 'no-aqui', tipo: 'plan' };
      if (nuevo === perfil) return { ok: true, resumen };
      try {
        await guardarPerfil(nuevo, ahora);
      } catch {
        return { ok: false, motivo: 'no-se-pudo-guardar' };
      }
      return { ok: true, resumen, perfil: nuevo };
    }
  }
}
