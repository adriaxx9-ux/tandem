import { describe, expect, it } from 'vitest';
import datos from '../../datos/alimentos/alimentos.json';
import { crearCatalogo } from '../../datos/alimentos/base';
import { coincide, normalizar, trozos, variantes } from './texto';

const catalogo = crearCatalogo(datos);
const alimento = (id: string) => {
  const a = catalogo.porId(id);
  if (!a) throw new Error(`Falta ${id} en la base`);
  return a;
};
const queCoinciden = (texto: string) => catalogo.alimentos.filter((a) => coincide(a, texto)).map((a) => a.id);

describe('normalizar y variantes', () => {
  it('quita mayúsculas, tildes y signos', () => {
    expect(normalizar('  Kiwí, ÑORA!  ')).toBe('kiwi nora');
  });

  it('da la frase y sus singulares posibles, palabra a palabra', () => {
    expect(variantes('Nueces')).toEqual(['nueces', 'nuece', 'nuez']);
    expect(variantes('kiwis')).toEqual(['kiwis', 'kiwi']);
    expect(variantes('legumbres')).toContain('legumbre');
    expect(variantes('Pescados azules')).toContain('pescado azul');
    expect(variantes('   ')).toEqual([]);
  });
});

describe('coincidencias con alimentos', () => {
  it('"kiwi" escrito a mano excluye el kiwi, con mayúsculas, tildes o en plural', () => {
    for (const texto of ['kiwi', 'KIWI', 'Kiwí', 'kiwis']) expect(coincide(alimento('kiwi'), texto)).toBe(true);
    expect(coincide(alimento('manzana-con-piel'), 'kiwi')).toBe(false);
  });

  it('un texto coincide con todo alimento cuyo nombre lo contenga', () => {
    // "pollo" está dentro de "repollo": excluir de más es lo prudente.
    expect(coincide(alimento('col-repollo-cruda'), 'pollo')).toBe(true);
    expect(queCoinciden('tomate')).toContain('tomate-cherry');
    expect(queCoinciden('tomates')).toContain('tomate-triturado-conserva');
  });

  it('un identificador de alérgeno coincide con los alimentos que lo declaran', () => {
    expect(coincide(alimento('pan-de-barra'), 'gluten')).toBe(true);
    expect(coincide(alimento('crema-de-cacahuete'), 'cacahuete')).toBe(true);
    expect(coincide(alimento('gambas-crudas'), 'crustaceos')).toBe(true);
    expect(coincide(alimento('almendras'), 'frutos-secos')).toBe(true);
    expect(coincide(alimento('altramuces-cocidos'), 'altramuces')).toBe(true);
    expect(coincide(alimento('arroz-blanco-redondo-seco'), 'gluten')).toBe(false);
  });

  it('las palabras de grupo abarcan lo que no está en el nombre', () => {
    expect(coincide(alimento('mejillones-crudos'), 'marisco')).toBe(true);
    expect(coincide(alimento('gambas-crudas'), 'Mariscos')).toBe(true);
    expect(coincide(alimento('bacalao-fresco-crudo'), 'pescado')).toBe(true);
    expect(coincide(alimento('salmon-crudo'), 'pescado azul')).toBe(true);
    expect(coincide(alimento('bacalao-fresco-crudo'), 'pescado azul')).toBe(false);
    expect(coincide(alimento('lentejas-secas'), 'legumbres')).toBe(true);
    expect(coincide(alimento('queso-mozzarella'), 'queso')).toBe(true);
    expect(coincide(alimento('yogur-natural'), 'lactosa')).toBe(true);
    expect(coincide(alimento('pollo-higado'), 'casquería')).toBe(true);
    expect(coincide(alimento('beicon-crudo'), 'cerdo')).toBe(true);
    expect(coincide(alimento('platano'), 'fruta')).toBe(true);
  });

  it('un texto muy corto solo coincide con palabras enteras', () => {
    expect(coincide(alimento('aguacate'), 'te')).toBe(false);
    expect(coincide(alimento('te-verde'), 'té')).toBe(true);
  });

  it('un texto que no es ningún alimento no coincide con nada', () => {
    expect(queCoinciden('xyzzy')).toEqual([]);
  });
});

describe('partir lo escrito en trozos (docs/referencias.md, 17, D2)', () => {
  it('por comas, punto y coma, barras, «y», «e», «o» y «u»', () => {
    expect(trozos('pescado y marisco')).toEqual(['pescado', 'marisco']);
    expect(trozos('kiwi, fresa / piña o mango')).toEqual(['kiwi', 'fresa', 'piña', 'mango']);
    expect(trozos('Soja e higos; ostras u otros')).toEqual(['Soja', 'higos', 'ostras', 'otros']);
    expect(trozos('leche de vaca')).toEqual(['leche de vaca']);
    expect(trozos(' , ')).toEqual([]);
  });

  it('basta con que coincida un trozo', () => {
    expect(coincide(alimento('gambas-crudas'), 'pescado y marisco')).toBe(true);
    expect(coincide(alimento('bacalao-fresco-crudo'), 'pescado y marisco')).toBe(true);
    expect(coincide(alimento('kiwi'), 'fresas/kiwi')).toBe(true);
  });
});

describe('fugas de alergias encontradas por el revisor (docs/referencias.md, 17)', () => {
  // Cada texto debe quitar estos alimentos de los menús. Antes de D2 no quitaban nada o casi nada.
  const casos: [string, string[]][] = [
    ['nuez', ['nueces', 'almendras', 'avellanas', 'anacardos', 'pistachos', 'bebida-de-almendra']],
    ['Nueces', ['nueces', 'almendras']],
    ['melocotón', ['melocoton', 'nectarina']],
    ['nectarina', ['melocoton', 'nectarina']],
    ['cereales', ['pan-de-barra', 'pasta-seca', 'copos-de-avena', 'cuscus-seco', 'bulgur-seco']],
    ['celíaca', ['pan-de-barra', 'pasta-seca', 'bebida-de-avena']],
    ['frutos de cáscara', ['nueces', 'almendras', 'pistachos']],
    ['caseína', ['leche-semidesnatada', 'yogur-natural', 'queso-cottage']],
    ['proteína de leche', ['leche-semidesnatada', 'yogur-griego-2']],
    ['leche de vaca', ['leche-entera', 'yogur-natural-desnatado']],
    ['APLV', ['leche-desnatada', 'queso-cottage-desnatado']],
    ['pescado y marisco', ['bacalao-fresco-crudo', 'salmon-crudo', 'gambas-crudas', 'mejillones-crudos', 'calamar-crudo']],
    ['cefalópodos', ['calamar-crudo', 'sepia-cruda']],
    ['lupino', ['altramuces-cocidos']],
    ['cacahuate', ['cacahuetes-tostados', 'crema-de-cacahuete']],
    ['soya', ['tofu-firme', 'bebida-de-soja', 'edamame-cocido']],
    ['ajonjolí', ['hummus']],
    ['cebada', ['pan-de-barra']],
    ['espelta', ['pasta-seca']],
    ['avena', ['copos-de-avena', 'bebida-de-avena', 'pan-de-barra']],
    ['legumbres', ['lentejas-secas', 'cacahuetes-tostados', 'tofu-firme', 'altramuces-cocidos']],
  ];
  for (const [texto, esperados] of casos) {
    it(`«${texto}» quita ${esperados.join(', ')}`, () => {
      const quitados = queCoinciden(texto);
      for (const id of esperados) expect(quitados, id).toContain(id);
    });
  }

  it('el cacahuete no quita los frutos de cáscara: son alérgenos distintos (anexo II)', () => {
    expect(coincide(alimento('nueces'), 'cacahuete')).toBe(false);
    expect(coincide(alimento('almendras'), 'cacahuete')).toBe(false);
  });

  it('con «por palabras», una frase con una palabra de grupo dentro también coincide', () => {
    expect(coincide(alimento('yogur-natural'), 'alergia a la leche', { porPalabras: true })).toBe(true);
    expect(coincide(alimento('pan-de-barra'), 'intolerancia al trigo', { porPalabras: true })).toBe(true);
    // Para los gustos se exige la frase: así «no me gusta la leche condensada» no quita todo lo lácteo.
    expect(coincide(alimento('yogur-natural'), 'alergia a la leche')).toBe(false);
  });
});
