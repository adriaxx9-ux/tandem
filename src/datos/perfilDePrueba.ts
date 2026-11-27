import type { Perfil } from './perfil';

/** Perfil inventado para las pruebas: no corresponde a ninguna persona real. La app no lo usa. */
export const PERFIL_DE_PRUEBA: Perfil = {
  nombre: 'Prueba',
  sexo: 'hombre',
  fechaNacimiento: '1994-06-15',
  alturaCm: 180,
  pesoKg: 80,
  actividad: 'moderado',
  saludDelicada: false,
  requiereProfesional: false,
  objetivo: { tipo: 'perder-grasa', pesoDeseadoKg: 75, fechaLimite: '2027-03-01' },
  comida: {
    alergias: ['frutos-secos'],
    dieta: 'omnivora',
    comidasAlDia: 4,
    gustan: ['pollo', 'arroz'],
    noGustan: ['coliflor'],
    presupuesto: 'medio',
    minutosDeCocina: 30,
  },
  entreno: {
    experiencia: 'intermedio',
    dias: ['lun', 'mie', 'vie'],
    minutosPorSesion: 60,
    lugar: 'gimnasio',
    material: ['barra', 'mancuernas'],
    preferencias: [],
    limitaciones: [],
  },
};
