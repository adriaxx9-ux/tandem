/**
 * DATOS DE EJEMPLO de la página de muestra.
 *
 * Ninguna de estas cifras es real ni sale del motor: son valores inventados
 * para enseñar el sistema de diseño. En la app, toda cifra la calcula el motor.
 * La página lo avisa con el rótulo «Datos de ejemplo».
 */
export const EJEMPLO = {
  kcal: { objetivo: 2300, registradas: 1240, quedan: 1060 },
  proteina: { valor: 92, objetivo: 140 },
  carbohidratos: { valor: 148, objetivo: 260 },
  grasa: { valor: 38, objetivo: 70 },
  agua: { vasos: 6, objetivoVasos: 8, litros: 1.5, objetivoLitros: 2 },
  pesoKg: 82.4,
  pasos: 12400,
  cinturaCm: 84.5,
  sesion: {
    nombre: 'Pierna',
    ejerciciosHechos: 3,
    ejercicios: 6,
    duracionMin: 55,
    ejercicio: 'Sentadilla',
    series: 4,
    repeticiones: 8,
    cargaKg: 60,
    descansoSegundos: 8,
  },
  comida: { momento: 'Comida', plato: 'Pollo con arroz', kcal: 620, proteinaG: 41 },
  resumenSesion: { duracionMin: 52, volumenKg: 4860, series: 22 },
  record: { cargaKg: 62.5, repeticiones: 8, anteriorKg: 60, fechaAnterior: '8 nov' },
  fotoPlatoKcal: 480,
} as const;
