import { describe, expect, it } from 'vitest';
import { MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS, PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS } from '../../motor/dieta';
// El código fuente de las otras pantallas, como texto: aquí solo se lee, para comprobar que los
// avisos de salud dicen lo mismo en todas (no se pueden importar sus frases: no las exportan).
import resumenDePlan from '../Plan/ResumenDePlan.tsx?raw';
import pantallaDePregunta from '../PrimerArranque/PantallaDePregunta.tsx?raw';
import {
  CIERRE_SIN_PLAN_BASE,
  TEXTO_PLAN_NO_VALIDO,
  TEXTO_PLAN_POCO_VARIADO,
  TITULO_SIN_PLAN_BASE,
  textoAlergiasSinReconocer,
  textoSinDieta,
  textoSinPlanBase,
} from './textosDeDieta';

/** Un archivo fuente sin saltos de línea ni sangrías, para buscar frases que el formato parte. */
const enUnaLinea = (fuente: string): string => fuente.replace(/\s+/g, ' ');

describe('avisos de salud con una sola redacción (docs/referencias.md, apartado 19, S4)', () => {
  const plan = enUnaLinea(resumenDePlan);
  const cuestionario = enUnaLinea(pantallaDePregunta);

  it('peso actual bajo: la misma frase que el cuestionario y el plan', () => {
    const frase = textoSinPlanBase('perder-con-peso-bajo').parrafos[0]!;
    expect(frase).toBe('Tu peso actual ya es bajo para tu altura. En ese caso la app no planifica una pérdida de peso.');
    expect(plan).toContain(frase);
    expect(cuestionario).toContain(frase);
  });

  it('peso deseado bajo: la misma frase que el plan y el mismo comienzo que el cuestionario', () => {
    const frase = textoSinPlanBase('peso-deseado-bajo').parrafos[0]!;
    expect(frase).toBe('El peso deseado es bajo para tu altura. La app no planifica una pérdida de peso hasta ahí.');
    expect(plan).toContain(frase);
    expect(cuestionario).toContain('El peso deseado es bajo para tu altura.');
  });

  it('las otras dos situaciones empiezan como en el plan y acaban con lo que pasa en esta pantalla', () => {
    for (const [motivo, comienzo] of [
      ['requiere-profesional', 'Has indicado una situación en la que la dieta debe pautarla un profesional.'],
      ['peso-muy-bajo', 'Tu peso es muy bajo para tu altura.'],
    ] as const) {
      const frase = textoSinPlanBase(motivo).parrafos[0]!;
      expect(frase.startsWith(comienzo), motivo).toBe(true);
      expect(plan).toContain(comienzo);
      expect(frase.endsWith('la app no prepara menús.'), motivo).toBe(true);
    }
  });

  it('el título y la derivación al profesional son los del plan', () => {
    expect(plan).toContain(TITULO_SIN_PLAN_BASE);
    expect(plan).toContain(CIERRE_SIN_PLAN_BASE);
    for (const motivo of ['requiere-profesional', 'peso-muy-bajo', 'perder-con-peso-bajo', 'peso-deseado-bajo'] as const) {
      expect(textoSinPlanBase(motivo)).toMatchObject({ titulo: TITULO_SIN_PLAN_BASE, parrafos: [expect.any(String), CIERRE_SIN_PLAN_BASE] });
    }
  });
});

describe('sin menú por poca variedad (docs/referencias.md, apartado 20, D10)', () => {
  const todo = (t: { titulo: string; parrafos: string[] }) => [t.titulo, ...t.parrafos].join(' ');

  it('el plan poco variado se explica como falta de alimentos, no como un fallo', () => {
    expect(TEXTO_PLAN_POCO_VARIADO.titulo).toBe('Faltan alimentos para un menú variado');
    const texto = todo(TEXTO_PLAN_POCO_VARIADO);
    expect(texto).toContain(`más de ${PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS} veces en una semana`);
    expect(texto).toContain('Las alergias no se quitan para cuadrar el plan.');
    for (const palabra of ['fallo', 'comprobaciones', 'error']) expect(texto).not.toContain(palabra);
    // No es el texto del fallo de la app.
    expect(TEXTO_PLAN_POCO_VARIADO).not.toEqual(TEXTO_PLAN_NO_VALIDO);
  });

  it('el techo del huevo da «faltan alimentos», con la cifra del motor', () => {
    const texto = textoSinDieta('variedad-insuficiente', undefined, []);
    expect(texto.titulo).toBe(textoSinDieta('catalogo-insuficiente', undefined, []).titulo);
    expect(todo(texto)).toContain(`más de ${MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS} platos de huevo en una semana`);
    expect(todo(texto)).toContain('Las alergias no se quitan para cuadrar el plan.');
  });

  it('ninguno de los dos presenta la cifra como un límite de salud', () => {
    for (const texto of [todo(TEXTO_PLAN_POCO_VARIADO), todo(textoSinDieta('variedad-insuficiente', undefined, []))]) {
      for (const palabra of ['salud', 'peligro', 'daño', 'riesgo', 'recomienda']) expect(texto.toLowerCase()).not.toContain(palabra);
    }
  });
});

describe('alergias sin reconocer (R8)', () => {
  it('nombra el polen junto a LTP, látex y anisakis, y deriva al alergólogo', () => {
    const texto = textoAlergiasSinReconocer(['polen']).parrafos.join(' ');
    expect(texto).toContain('«polen»');
    expect(texto).toContain('como LTP, polen, látex o anisakis');
    expect(texto).toContain('pregunta a tu alergólogo');
  });
});
