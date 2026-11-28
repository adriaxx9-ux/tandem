/**
 * Material disponible: traduce lo que escribe el usuario a la lista cerrada de la base,
 * dice si un ejercicio se puede hacer y cómo se redondean los kilos de cada material.
 */
import { normalizar } from '../dieta/texto';
import { MATERIALES, type EjercicioDelMotor, type Lugar, type Material } from './tipos';

/**
 * En un gimnasio se da por hecho el material habitual: todo el de la base. El usuario puede
 * cambiar cualquier ejercicio por un equivalente si a su gimnasio le falta algo.
 * Criterio propio (docs/motor-entreno.md, apartado 3).
 */
export const MATERIAL_DE_GIMNASIO: readonly Material[] = MATERIALES;

/**
 * Palabras que reconocen cada material. Se comparan normalizadas (sin tildes ni mayúsculas) y
 * por orden: las frases largas primero, para que "barra de dominadas" no cuente como "barra".
 * Las sugerencias del cuestionario están todas aquí.
 */
const PALABRAS_DE_MATERIAL: readonly (readonly [string, readonly Material[]])[] = [
  ['barra de dominadas', ['barra-dominadas']],
  ['barra dominadas', ['barra-dominadas']],
  ['barra de dominada', ['barra-dominadas']],
  ['dominadas', ['barra-dominadas']],
  ['barra z', ['barra-z']],
  ['barra ez', ['barra-z']],
  ['banco inclinable', ['banco-inclinable', 'banco']],
  ['banco inclinado', ['banco-inclinable', 'banco']],
  ['banco scott', ['banco-scott']],
  ['banco de lumbares', ['banco-lumbares']],
  ['banco lumbares', ['banco-lumbares']],
  ['bandas elasticas', ['bandas']],
  ['banda elastica', ['bandas']],
  ['bandas', ['bandas']],
  ['banda', ['bandas']],
  ['gomas', ['bandas']],
  ['goma', ['bandas']],
  ['pesa rusa', ['kettlebell']],
  ['pesas rusas', ['kettlebell']],
  ['kettlebell', ['kettlebell']],
  ['silla romana', ['paralelas']],
  ['paralelas', ['paralelas']],
  ['multipower', ['multipower']],
  ['smith', ['multipower']],
  ['rueda abdominal', ['rueda-abdominal']],
  ['rueda', ['rueda-abdominal']],
  ['rodillo', ['rodillo']],
  ['foam', ['rodillo']],
  ['fitball', ['fitball']],
  ['pelota', ['fitball']],
  ['comba', ['comba']],
  ['cuerda de saltar', ['comba']],
  ['cajon', ['cajon']],
  ['escalon', ['cajon']],
  ['step', ['cajon']],
  ['palo', ['palo']],
  ['pica', ['palo']],
  ['correa', ['correa']],
  ['cinturon', ['correa']],
  ['toalla', ['correa']],
  ['jaula', ['rack']],
  ['rack', ['rack']],
  ['soporte', ['rack']],
  ['discos', ['discos']],
  ['disco', ['discos']],
  ['barra', ['barra', 'discos']],
  ['mancuernas', ['mancuernas']],
  ['mancuerna', ['mancuernas']],
  ['maquinas', ['maquina']],
  ['maquina', ['maquina']],
  ['poleas', ['polea']],
  ['polea', ['polea']],
  ['banco', ['banco']],
];

/** Se reconocen pero no añaden material: con ellas se entrena con el propio cuerpo. */
const SIN_MATERIAL = ['esterilla', 'colchoneta', 'nada', 'ninguno', 'ninguna', 'sin material', 'peso corporal'];

export interface MaterialInterpretado {
  disponible: Material[];
  /** Textos que no se han reconocido: la pantalla debe avisar. */
  sinReconocer: string[];
}

/** Material disponible según el lugar y lo que ha escrito el usuario. El peso corporal siempre está. */
export function interpretarMaterial(lugar: Lugar, textos: readonly string[]): MaterialInterpretado {
  const disponible = new Set<Material>(['peso-corporal']);
  if (lugar === 'gimnasio') for (const m of MATERIAL_DE_GIMNASIO) disponible.add(m);
  const sinReconocer: string[] = [];
  for (const texto of textos) {
    let resto = ` ${normalizar(texto)} `;
    let reconocido = false;
    for (const palabra of SIN_MATERIAL) {
      if (resto.includes(` ${palabra} `)) {
        reconocido = true;
        resto = resto.replace(` ${palabra} `, ' ');
      }
    }
    for (const [frase, materiales] of PALABRAS_DE_MATERIAL) {
      if (resto.includes(` ${frase} `)) {
        reconocido = true;
        for (const m of materiales) disponible.add(m);
        resto = resto.split(` ${frase} `).join(' ');
      }
    }
    if (!reconocido) sinReconocer.push(texto);
  }
  return { disponible: MATERIALES.filter((m) => disponible.has(m)), sinReconocer };
}

/** ¿Se puede hacer el ejercicio con este material? El peso corporal no exige nada. */
export function sePuedeHacer(ejercicio: EjercicioDelMotor, disponible: readonly Material[]): boolean {
  return ejercicio.material.every((m) => m === 'peso-corporal' || disponible.includes(m));
}

/** Materiales en los que la carga se mide en kilos. */
const MATERIAL_CON_KG: ReadonlySet<Material> = new Set<Material>([
  'barra',
  'barra-z',
  'discos',
  'mancuernas',
  'kettlebell',
  'maquina',
  'multipower',
  'polea',
]);

export type ModoDeCarga = 'kg' | 'peso-corporal' | 'sin-kg';

/** Cómo se mide la carga de un ejercicio, según su material principal (el primero de la lista). */
export function modoDeCarga(ejercicio: EjercicioDelMotor): ModoDeCarga {
  const principal = ejercicio.material[0];
  if (principal === undefined || principal === 'peso-corporal') return 'peso-corporal';
  return MATERIAL_CON_KG.has(principal) ? 'kg' : 'sin-kg';
}

/**
 * Salto mínimo de carga de cada material, en kg. Criterio propio, tomado de lo habitual en
 * gimnasios españoles: discos de 1,25 kg por lado en barra (2,5 kg en total), mancuernas de
 * 1 en 1 kg hasta 10 kg y de 2 en 2 kg después, kettlebells de 4 en 4 kg, placas de 5 kg en
 * máquina y de 2,5 kg en polea. Ante la duda, salto mayor: el redondeo es siempre hacia abajo.
 */
export const SALTO_KG: Readonly<Partial<Record<Material, number>>> = {
  barra: 2.5,
  'barra-z': 2.5,
  discos: 2.5,
  multipower: 2.5,
  kettlebell: 4,
  maquina: 5,
  polea: 2.5,
};
/** Mancuernas: 1 kg hasta este peso; 2 kg por encima. */
export const MANCUERNAS_SALTO_FINO_HASTA_KG = 10;

const EPSILON = 1e-9;

/** Pesos posibles con un material, de menor a mayor, hasta `hastaKg`. */
function rejilla(material: Material, hastaKg: number): number[] {
  const pesos: number[] = [];
  if (material === 'mancuernas') {
    for (let kg = 1; kg <= Math.min(hastaKg, MANCUERNAS_SALTO_FINO_HASTA_KG) + EPSILON; kg += 1) pesos.push(kg);
    for (let kg = MANCUERNAS_SALTO_FINO_HASTA_KG + 2; kg <= hastaKg + EPSILON; kg += 2) pesos.push(kg);
    return pesos;
  }
  const salto = SALTO_KG[material] ?? 5;
  for (let n = 1; n * salto <= hastaKg + EPSILON; n++) pesos.push(Math.round(n * salto * 100) / 100);
  return pesos;
}

/** El mayor peso posible con ese material que no pasa de `kg`. `undefined` si ni el más ligero cabe. */
export function redondearAbajo(material: Material, kg: number): number | undefined {
  if (!(kg > 0)) return undefined;
  const pesos = rejilla(material, kg);
  return pesos[pesos.length - 1];
}

/** El menor peso posible con ese material que es mayor que `kg`. */
export function siguientePeso(material: Material, kg: number): number {
  const pesos = rejilla(material, kg + 10);
  const siguiente = pesos.find((p) => p > kg + EPSILON);
  return siguiente ?? kg + (SALTO_KG[material] ?? 5);
}
