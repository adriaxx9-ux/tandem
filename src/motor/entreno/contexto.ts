/**
 * Contexto de entrenamiento: todo lo que no cambia de una semana a otra. Aplica la seguridad
 * (requiere profesional, modo prudente), interpreta material y limitaciones y deja la lista de
 * ejercicios permitidos.
 */
import { afectaA, interpretarLimitaciones, permitidoPorRiesgo, type Zona } from './limitaciones';
import { normalizar } from './texto';
import { interpretarMaterial, sePuedeHacer } from './material';
import { EDAD_MODO_PRUDENTE, type PerfilDeCarga } from './prescripcion';
import type { ValoracionDePrueba } from './prueba';
import {
  DIAS,
  NIVELES,
  type AvisoDeEntreno,
  type CatalogoDeEntreno,
  type EjercicioDelMotor,
  type Material,
  type Nivel,
  type PersonaDeEntreno,
  type PreferenciasDeEntreno,
  type SinPlan,
} from './tipos';

/** Límites de edad del perfil (src/motor/validacion.ts). */
export const EDAD_MINIMA = 18;
export const EDAD_MAXIMA = 90;
/** Límites de minutos por sesión del perfil (src/datos/perfil.ts). */
export const MINUTOS_MINIMOS = 15;
export const MINUTOS_MAXIMOS = 180;

export interface ContextoDeEntreno {
  readonly preferencias: PreferenciasDeEntreno;
  readonly persona: PersonaDeEntreno;
  /** Nivel con que se eligen ejercicios: el declarado, rebajado por la prueba o por prudencia. */
  readonly nivel: Nivel;
  readonly prudente: boolean;
  /** Tabla de rangos que se aplica: el nivel, o `prudente`. */
  readonly perfil: PerfilDeCarga;
  readonly material: readonly Material[];
  readonly zonas: readonly Zona[];
  /** Todo el catálogo, para validar lo que llega de fuera. */
  readonly porId: ReadonlyMap<string, EjercicioDelMotor>;
  /** Ejercicios que el motor puede proponer (cualquier tipo). */
  readonly permitidos: readonly EjercicioDelMotor[];
  readonly esPermitido: (ejercicio: EjercicioDelMotor) => boolean;
  /** El ejercicio coincide con algo que el usuario dijo que le gusta. */
  readonly esFavorito: (ejercicio: EjercicioDelMotor) => boolean;
  readonly valoracion?: ValoracionDePrueba;
  readonly avisos: readonly AvisoDeEntreno[];
  /**
   * Por cada zona limitada, los ejercicios de fuerza que se habrían podido proponer (material,
   * nivel y riesgo) y que quedan fuera por esa zona. Para enseñar qué se ha quitado (TE4).
   */
  readonly quitadosPorZona: readonly { zona: Zona; ejercicios: readonly EjercicioDelMotor[] }[];
}

export type ResultadoDeContexto = { ok: true; contexto: ContextoDeEntreno } | SinPlan;

function nivelMenor(a: Nivel, b: Nivel): Nivel {
  return NIVELES.indexOf(a) <= NIVELES.indexOf(b) ? a : b;
}

/** Comparación sencilla de lo que le gusta con el nombre: "sentadillas" encuentra "Sentadilla con barra". */
function coincideNombre(ejercicio: EjercicioDelMotor, texto: string): boolean {
  const t = normalizar(texto);
  if (t.length < 4) return false;
  const nombre = ` ${normalizar(ejercicio.nombre)} ${normalizar(ejercicio.id)} `;
  const singular = t.endsWith('s') ? t.slice(0, -1) : t;
  return nombre.includes(` ${t}`) || nombre.includes(` ${singular}`);
}

/**
 * Prepara el contexto. Sin plan si la persona requiere un profesional, si los datos no son
 * válidos o si no queda ningún ejercicio de fuerza posible. La valoración de la prueba de
 * nivel, si la hay, puede rebajar el nivel y añadir zonas con molestias; nunca sube nada.
 */
export function prepararEntreno(entrada: {
  catalogo: CatalogoDeEntreno;
  preferencias: PreferenciasDeEntreno;
  persona: PersonaDeEntreno;
  valoracion?: ValoracionDePrueba;
}): ResultadoDeContexto {
  const { catalogo, preferencias, persona, valoracion } = entrada;
  if (persona.requiereProfesional) {
    return {
      ok: false,
      motivo: 'requiere-profesional',
      detalle: 'Embarazo, lactancia u otra situación que necesita criterio profesional: el motor no genera plan.',
    };
  }
  if (!Number.isFinite(persona.edad) || persona.edad < EDAD_MINIMA || persona.edad > EDAD_MAXIMA) {
    return { ok: false, motivo: 'edad-no-valida' };
  }
  const dias = preferencias.dias;
  const diasValidos = dias.length > 0 && dias.every((d) => DIAS.includes(d)) && new Set(dias).size === dias.length;
  const minutosValidos =
    Number.isInteger(preferencias.minutosPorSesion) &&
    preferencias.minutosPorSesion >= MINUTOS_MINIMOS &&
    preferencias.minutosPorSesion <= MINUTOS_MAXIMOS;
  if (!diasValidos || !minutosValidos || !(persona.pesoKg > 0) || !NIVELES.includes(preferencias.experiencia)) {
    return { ok: false, motivo: 'datos-no-validos' };
  }

  // E1: una limitación que habla de embarazo, corazón, cáncer, epilepsia, una operación reciente…
  // da lo mismo que `requiereProfesional`: sin plan.
  const limitaciones = interpretarLimitaciones(preferencias.limitaciones);
  if (limitaciones.profesional.length > 0) {
    return {
      ok: false,
      motivo: 'requiere-profesional',
      detalle: `Limitación que necesita criterio profesional: ${limitaciones.profesional.join('; ')}. El motor no genera plan.`,
      limitaciones: [...limitaciones.profesional],
    };
  }

  const avisos: AvisoDeEntreno[] = [];
  const material = interpretarMaterial(preferencias.lugar, preferencias.material);
  for (const texto of material.sinReconocer) avisos.push({ tipo: 'texto-no-reconocido', campo: 'material', texto });

  for (const texto of limitaciones.sinReconocer) avisos.push({ tipo: 'texto-no-reconocido', campo: 'limitaciones', texto });
  const zonas = new Set<Zona>([...limitaciones.zonas, ...(valoracion?.zonasConMolestia ?? [])]);

  // Modo prudente: salud delicada, edad, cualquier limitación (reconocida o no) o una molestia
  // en la prueba de nivel (E2: el motor no distingue una molestia de una lesión).
  if (persona.saludDelicada) avisos.push({ tipo: 'modo-prudente', motivo: 'salud-delicada' });
  if (persona.edad >= EDAD_MODO_PRUDENTE) avisos.push({ tipo: 'modo-prudente', motivo: 'edad' });
  if (limitaciones.salud.length > 0) avisos.push({ tipo: 'modo-prudente', motivo: 'condicion-de-salud' });
  if (limitaciones.zonas.length > 0) avisos.push({ tipo: 'modo-prudente', motivo: 'limitacion' });
  if (limitaciones.sinReconocer.length > 0) avisos.push({ tipo: 'modo-prudente', motivo: 'limitacion-no-reconocida' });
  const molestiaEnLaPrueba = (valoracion?.zonasConMolestia.length ?? 0) > 0 || (valoracion?.motivosDeNivel.includes('molestia-en-la-prueba') ?? false);
  if (molestiaEnLaPrueba) avisos.push({ tipo: 'modo-prudente', motivo: 'molestia-en-la-prueba' });
  const prudente = avisos.some((a) => a.tipo === 'modo-prudente');
  for (const zona of zonas) avisos.push({ tipo: 'consultar-profesional', zona });
  if (limitaciones.salud.length > 0 || limitaciones.sinReconocer.length > 0) {
    avisos.push({ tipo: 'consultar-profesional', zona: 'salud' });
  }

  let nivel: Nivel = preferencias.experiencia;
  if (valoracion !== undefined) nivel = nivelMenor(nivel, valoracion.nivel);
  if (prudente) nivel = 'principiante';
  const perfil: PerfilDeCarga = prudente ? 'prudente' : nivel;

  const sinZonas = (e: EjercicioDelMotor): boolean =>
    sePuedeHacer(e, material.disponible) && NIVELES.indexOf(e.nivel) <= NIVELES.indexOf(nivel) && permitidoPorRiesgo(e, nivel, prudente);
  const esPermitido = (e: EjercicioDelMotor): boolean => sinZonas(e) && ![...zonas].some((z) => afectaA(z, e));
  const permitidos = catalogo.ejercicios.filter(esPermitido);
  const quitadosPorZona = [...zonas].map((zona) => ({
    zona,
    ejercicios: catalogo.ejercicios.filter((e) => e.tipo === 'fuerza' && sinZonas(e) && afectaA(zona, e)),
  }));
  if (!permitidos.some((e) => e.tipo === 'fuerza')) {
    return { ok: false, motivo: 'sin-ejercicios', detalle: 'Con el material y las limitaciones no queda ningún ejercicio de fuerza.' };
  }
  const gustos = preferencias.preferencias;

  return {
    ok: true,
    contexto: {
      preferencias,
      persona,
      nivel,
      prudente,
      perfil,
      material: material.disponible,
      zonas: [...zonas],
      porId: new Map(catalogo.ejercicios.map((e) => [e.id, e])),
      permitidos,
      esPermitido,
      esFavorito: (e) => gustos.some((t) => coincideNombre(e, t)),
      ...(valoracion !== undefined ? { valoracion } : {}),
      avisos,
      quitadosPorZona,
    },
  };
}
