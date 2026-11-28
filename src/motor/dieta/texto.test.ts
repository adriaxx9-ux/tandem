import { describe, expect, it } from 'vitest';
import datos from '../../datos/alimentos/alimentos.json';
import { crearCatalogo } from '../../datos/alimentos/base';
import { coincide, normalizar, variantes } from './texto';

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
