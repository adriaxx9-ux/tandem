/**
 * Encaje con las capas que entregan datos de fuera: el lector de Salud (src/salud/) y el escáner
 * de Open Food Facts (src/escaner/). Lo que ellas dan ya convertido tiene que guardarse aquí sin
 * perder ningún campo. Si una de las dos cambia lo que entrega, estas pruebas avisan.
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { convertirProducto } from '../escaner/conversion';
import { CEREALES, NAPOLITANAS, NUTELLA, REFRESCO } from '../escaner/respuestasDeEjemplo';
import type { DatosDeSalud } from '../salud/lectura';
import { agruparPorDia } from '../salud/porDias';
import { BaseTandem } from './bd';
import { alimentoPropioComido, buscarPorCodigoDeBarras, guardarAlimentoPropio } from './dieta/alimentosPropios';
import { registrarComida } from './registro/comidas';
import type { DiaDeSalud } from './salud/esquemas';
import { importarSalud, leerSaludEntre } from './salud/salud';

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`encaje-${contador}`);
}

const AHORA = new Date('2026-12-09T20:00:00.000Z');

describe('lo que lee src/salud se guarda entero', () => {
  const LEIDO: DatosDeSalud = {
    peso: [
      { fecha: '2026-12-08', hora: '07:30', kg: 79.8 },
      { fecha: '2026-12-08', hora: '21:00', kg: 80.6 },
    ],
    pulso: [{ fecha: '2026-12-08', lpm: 58 }],
    activas: [{ fecha: '2026-12-08', kcal: 420 }],
    pasos: [{ fecha: '2026-12-08', pasos: 8300 }],
    sueno: [
      { fecha: '2026-12-08', minutos: 435, precision: 'dormido' },
      { fecha: '2026-12-09', minutos: 410, precision: 'en-cama' },
    ],
    entrenos: [
      { fecha: '2026-12-09', hora: '18:05', minutos: 52, tipo: 'Entrenamiento de fuerza', kcal: 310 },
      { fecha: '2026-12-09', hora: null, minutos: 20, tipo: '' },
    ],
  };

  it('cada día agrupado por el lector entra tal cual, con la marca de «solo en la cama»', async () => {
    const base = baseNueva();
    // Si el tipo que entrega el lector deja de caber en el que se guarda, esta línea no compila.
    const dias: DiaDeSalud[] = agruparPorDia(LEIDO);
    expect(await importarSalud(dias, AHORA, base)).toEqual({ ok: true, valor: { nuevos: 2, actualizados: 0, sinCambios: 0 } });

    const guardado = await leerSaludEntre('2026-12-01', '2026-12-31', base);
    // Ni un campo de menos: lo guardado es lo leído más la marca de importación (los entrenamientos, ordenados por hora).
    expect(guardado).toEqual(dias.map((d) => ({ ...d, importado: AHORA.toISOString() })));
    expect(guardado[0]).toMatchObject({ suenoHoras: 7.25, pesoKg: 79.8, pulsoEnReposo: 58, caloriasActivas: 420, pasos: 8300 });
    expect(guardado[0]).not.toHaveProperty('suenoSoloEnCama');
    expect(guardado[1]).toMatchObject({ suenoHoras: 6.83, suenoSoloEnCama: true });
    expect(guardado[1]!.entrenamientos).toEqual([
      { hora: '18:05', tipo: 'Entrenamiento de fuerza', minutos: 52, kcal: 310 },
      { tipo: 'Entrenamiento', minutos: 20 },
    ]);

    // Pegar otra vez lo mismo no cambia nada.
    expect(await importarSalud(agruparPorDia(LEIDO), new Date('2026-12-10T08:00:00.000Z'), base)).toEqual({ ok: true, valor: { nuevos: 0, actualizados: 0, sinCambios: 2 } });
  });

  it('si después llega el sueño medido de verdad (con reloj), la marca de «solo en la cama» desaparece', async () => {
    const base = baseNueva();
    await importarSalud(agruparPorDia(LEIDO), AHORA, base);
    const conReloj: DatosDeSalud = { peso: [], pulso: [], activas: [], pasos: [], entrenos: [], sueno: [{ fecha: '2026-12-09', minutos: 380, precision: 'dormido' }] };
    expect(await importarSalud(agruparPorDia(conReloj), AHORA, base)).toEqual({ ok: true, valor: { nuevos: 0, actualizados: 1, sinCambios: 0 } });
    const [, dia9] = await leerSaludEntre('2026-12-01', '2026-12-31', base);
    expect(dia9).toMatchObject({ suenoHoras: 6.33 });
    expect(dia9).not.toHaveProperty('suenoSoloEnCama');
    // Y una importación que no trae sueño conserva las horas y su marca.
    const base2 = baseNueva();
    await importarSalud(agruparPorDia(LEIDO), AHORA, base2);
    await importarSalud([{ fecha: '2026-12-09', pasos: 4000 }], AHORA, base2);
    expect((await leerSaludEntre('2026-12-09', '2026-12-09', base2))[0]).toMatchObject({ suenoHoras: 6.83, suenoSoloEnCama: true, pasos: 4000 });
  });

  it('la marca sin horas de sueño no se acepta', async () => {
    expect(await importarSalud([{ fecha: '2026-12-09', suenoSoloEnCama: true }], AHORA, baseNueva())).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
  });
});

describe('lo que convierte src/escaner se guarda entero', () => {
  it('cada producto de ejemplo de Open Food Facts entra como alimento propio con sus cifras copiadas, su origen y su código', async () => {
    const base = baseNueva();
    for (const [nombre, respuesta] of Object.entries({ NUTELLA, NAPOLITANAS, REFRESCO, CEREALES })) {
      const producto = convertirProducto(JSON.parse(respuesta));
      if (producto.estado !== 'completo') throw new Error(`${nombre}: ${producto.estado}`);
      const guardado = await guardarAlimentoPropio({ ...producto.alimento, obtenido: '2026-12-09' }, base);
      expect(guardado.ok, nombre).toBe(true);
      if (!guardado.ok) continue;
      // Lo guardado es exactamente lo que dio el escáner: ningún campo quitado ni cambiado.
      const { id, obtenido, ...resto } = guardado.valor.fila;
      expect(resto, nombre).toEqual(producto.alimento);
      expect(obtenido).toBe('2026-12-09');
      expect(await buscarPorCodigoDeBarras(producto.alimento.codigoDeBarras, base), nombre).toMatchObject({ id, origen: 'open-food-facts' });
    }
    expect(await base.alimentosPropios.count()).toBe(4);
  });

  it('un producto escaneado se registra como comido; si el escáner lo marca como aproximado, la comida también', async () => {
    const base = baseNueva();
    const comida = { fecha: '2026-12-09', comida: null, momento: null, estado: 'extra', estimacion: null, fuente: 'usuario' };
    for (const respuesta of [NUTELLA, NAPOLITANAS, REFRESCO]) {
      const producto = convertirProducto(JSON.parse(respuesta));
      if (producto.estado !== 'completo') throw new Error(producto.estado);
      const guardado = await guardarAlimentoPropio({ ...producto.alimento, obtenido: '2026-12-09' }, base);
      if (!guardado.ok) throw new Error(JSON.stringify(guardado));
      const comido = alimentoPropioComido(guardado.valor.fila, 30);
      expect(comido.por100g).toEqual(producto.alimento.por100g);
      expect(comido.aproximado === true).toBe(producto.alimento.aproximado);
      const registro = await registrarComida({ ...comida, alimentos: [comido], aproximada: producto.alimento.aproximado }, base);
      expect(registro.ok, producto.alimento.nombre).toBe(true);
      if (producto.alimento.aproximado) {
        expect(await registrarComida({ ...comida, alimentos: [comido], aproximada: false }, base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
      }
    }
  });
});
