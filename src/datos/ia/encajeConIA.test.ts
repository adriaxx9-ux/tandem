/**
 * Lo que la capa de datos y la capa de IA tienen que llamar igual, comprobado contra los valores
 * de verdad de src/ia/ (no contra copias): los expertos y los prefijos de los ajustes que la copia
 * de seguridad trata aparte (`secreto.` nunca sale del dispositivo; `ia.gasto.` nunca baja al
 * restaurar). Si alguien cambia uno de los dos lados, esto falla.
 *
 * Es la única prueba de src/datos/ que importa de src/ia/ algo más que memoria.ts: lo justo para
 * poder comparar (tipos.ts y ajustes.ts).
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { AJUSTE, PREFIJO_SECRETO as PREFIJO_SECRETO_DE_LA_IA } from '../../ia/ajustes';
import { esquemaDeConversacion, esquemaDeMensajeGuardado, esquemaDeNota, esquemaDePendiente, esquemaDeRevisionGuardada } from '../../ia/expertos/memoria';
import { EXPERTOS, PROVEEDORES } from '../../ia/tipos';
import { BaseTandem, PREFIJO_DE_GASTO_DE_IA, PREFIJO_SECRETO, esAjusteSecreto, esContadorDeGastoDeIA, guardarAjuste, leerAjuste } from '../bd';
import { crearCopia, importarCopia, serializarCopia } from '../copia';
import { AHORA_DE_PRUEBA } from '../datosDePrueba';
import { CLAVE_DE_NOTAS, CLAVE_DE_PENDIENTES, CLAVES_DE_MEMORIA, EXPERTOS_GUARDADOS } from './esquemas';

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`encaje-ia-${contador}`);
}

describe('los expertos', () => {
  it('son los mismos, y en el mismo orden, que `EXPERTOS` de src/ia/tipos.ts', () => {
    expect([...EXPERTOS_GUARDADOS]).toEqual([...EXPERTOS]);
  });

  it('son los que aceptan los esquemas de la memoria de la IA', () => {
    expect(esquemaDeConversacion.shape.experto.options).toEqual([...EXPERTOS_GUARDADOS]);
    expect(esquemaDeMensajeGuardado.shape.pasarA.unwrap().options).toEqual([...EXPERTOS_GUARDADOS]);
    expect(esquemaDeNota.shape.experto.options).toEqual([...EXPERTOS_GUARDADOS]);
    expect(esquemaDePendiente.shape.experto.options).toEqual([...EXPERTOS_GUARDADOS]);
    expect(esquemaDeRevisionGuardada.shape.experto.options).toEqual([...EXPERTOS_GUARDADOS]);
  });

  it('cada uno tiene su fila de memoria, y las de notas y pendientes no chocan con ningún experto', () => {
    expect([...CLAVES_DE_MEMORIA]).toEqual([...EXPERTOS, CLAVE_DE_NOTAS, CLAVE_DE_PENDIENTES]);
    expect(new Set(CLAVES_DE_MEMORIA).size).toBe(CLAVES_DE_MEMORIA.length);
  });
});

describe('los ajustes que la copia de seguridad trata aparte', () => {
  it('el prefijo de lo secreto es el mismo, y la clave de cada proveedor es secreta', () => {
    expect(PREFIJO_SECRETO).toBe(PREFIJO_SECRETO_DE_LA_IA);
    for (const proveedor of PROVEEDORES) {
      expect(esAjusteSecreto(AJUSTE.clave(proveedor)), proveedor).toBe(true);
      expect(esContadorDeGastoDeIA(AJUSTE.clave(proveedor)), proveedor).toBe(false);
    }
  });

  it('el contador de gasto de cada mes empieza por el prefijo que protege la copia', () => {
    for (const mes of ['2026-01', '2026-12', '2027-06']) {
      expect(AJUSTE.gastoDelMes(mes)).toBe(`${PREFIJO_DE_GASTO_DE_IA}${mes}`);
      expect(esContadorDeGastoDeIA(AJUSTE.gastoDelMes(mes)), mes).toBe(true);
      expect(esAjusteSecreto(AJUSTE.gastoDelMes(mes)), mes).toBe(false);
    }
  });

  it('los demás ajustes de la IA son corrientes: viajan en la copia y se restauran (también el tope)', () => {
    for (const clave of [AJUSTE.proveedor, AJUSTE.topeEur, AJUSTE.eurPorUsd, AJUSTE.geminiGratuito]) {
      expect(esAjusteSecreto(clave), clave).toBe(false);
      expect(esContadorDeGastoDeIA(clave), clave).toBe(false);
    }
  });

  it('de punta a punta, con las claves que escribe la IA: la clave no sale, el gasto del mes no baja y el tope se restaura', async () => {
    const origen = baseNueva();
    await guardarAjuste(AJUSTE.clave('claude'), 'clave-inventada-del-origen-0000000', origen);
    await guardarAjuste(AJUSTE.gastoDelMes('2026-12'), JSON.stringify({ eur: 0.1, peticiones: 2 }), origen);
    await guardarAjuste(AJUSTE.gastoDelMes('2026-11'), JSON.stringify({ eur: 0.8, peticiones: 30 }), origen);
    await guardarAjuste(AJUSTE.topeEur, 2, origen);
    await guardarAjuste(AJUSTE.proveedor, 'claude', origen);
    const texto = serializarCopia(await crearCopia(origen, AHORA_DE_PRUEBA));
    expect(texto).not.toContain('clave-inventada-del-origen');
    expect(texto).toContain(AJUSTE.gastoDelMes('2026-12'));

    const dispositivo = baseNueva();
    await guardarAjuste(AJUSTE.clave('gemini'), 'clave-inventada-del-dispositivo-00', dispositivo);
    await guardarAjuste(AJUSTE.gastoDelMes('2026-12'), JSON.stringify({ eur: 1.9, peticiones: 60 }), dispositivo);
    await guardarAjuste(AJUSTE.topeEur, 5, dispositivo);

    expect((await importarCopia(dispositivo, texto)).ok).toBe(true);

    expect(await leerAjuste(AJUSTE.clave('gemini'), dispositivo)).toBe('clave-inventada-del-dispositivo-00');
    expect(await leerAjuste(AJUSTE.clave('claude'), dispositivo)).toBeUndefined();
    expect(await leerAjuste(AJUSTE.gastoDelMes('2026-12'), dispositivo)).toBe(JSON.stringify({ eur: 1.9, peticiones: 60 }));
    expect(await leerAjuste(AJUSTE.gastoDelMes('2026-11'), dispositivo)).toBe(JSON.stringify({ eur: 0.8, peticiones: 30 }));
    expect(await leerAjuste(AJUSTE.topeEur, dispositivo)).toBe(2);
    expect(await leerAjuste(AJUSTE.proveedor, dispositivo)).toBe('claude');
  });
});
