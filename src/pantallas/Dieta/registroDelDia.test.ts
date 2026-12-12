import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCatalogo, type CatalogoDeAlimentos } from '../../datos/alimentos/base';
import { alimentoPropioComido } from '../../datos/dieta/alimentosPropios';
import type { FilaAlimentoPropio } from '../../datos/dieta/esquemas';
import { ALIMENTO_DE_FOTO, ALIMENTO_ESCANEADO } from '../../datos/datosDePrueba';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import { alimentoComido, comidaSegunPlan } from '../../datos/registro/comidas';
import { esquemaComidaRegistrada, type ComidaRegistrada, type FilaComidaRegistrada } from '../../datos/registro/esquemas';
import { totalesDelDia } from '../../datos/registro/totalesDelDia';
import type { ContextoDeDieta, DiaDeDieta } from '../../motor/dieta';
import { diasDelPlan, dietaDePerfil } from './dietaDePerfil';
import {
  alergiasDeOpcion,
  alergiasQueChocan,
  alergiasQueChocanConProducto,
  aporteDeLaBandeja,
  bandejaDelPlan,
  buscarAlimentos,
  diaReajustado,
  estadoDelDia,
  excesoDelDia,
  extrasDelDia,
  leerCantidad,
  leerGramos,
  reajusteDelDia,
  registroDeBandeja,
  registroDeComida,
  registroHecha,
  registroSaltada,
} from './registroDelDia';

let catalogo: CatalogoDeAlimentos;
let contexto: ContextoDeDieta;
let dia: DiaDeDieta;
let fecha: string;

beforeAll(async () => {
  catalogo = await cargarCatalogo();
  const dieta = dietaDePerfil(PERFIL_DE_PRUEBA, '2026-11-28', catalogo);
  if (!dieta.ok) throw new Error('Sin plan');
  contexto = dieta.contexto;
  dia = diasDelPlan(dieta.plan)[dieta.indiceDeHoy]!;
  fecha = dia.fecha!;
});

let siguienteId = 1;
function fila(registro: ComidaRegistrada): FilaComidaRegistrada {
  const valida = esquemaComidaRegistrada.safeParse(registro);
  if (!valida.success) throw new Error(`Registro no válido: ${valida.error.message}`);
  return { ...valida.data, id: siguienteId++ };
}

const propio = (id: number, datos = ALIMENTO_ESCANEADO): FilaAlimentoPropio => ({ ...datos, id });

describe('lo que se guarda al registrar', () => {
  it('«Hecha»: la comida del plan tal cual, válida para la base', () => {
    const r = registroHecha(fecha, 0, dia.comidas[0]!, catalogo);
    expect(r).toEqual(comidaSegunPlan(fecha, 0, dia.comidas[0]!, (id) => catalogo.porId(id)));
    expect(r?.estado).toBe('segun-plan');
    expect(esquemaComidaRegistrada.safeParse(r).success).toBe(true);
  });

  it('saltada: sin alimentos y válida', () => {
    const r = registroSaltada(fecha, 1, dia.comidas[1]!.momento);
    expect(r).toMatchObject({ estado: 'saltada', alimentos: [], aproximada: false, fuente: 'usuario' });
    expect(esquemaComidaRegistrada.safeParse(r).success).toBe(true);
  });

  it('partir del plan sin tocar nada es «según el plan»; cambiando gramos, «con cambios»', () => {
    const comida = dia.comidas[0]!;
    const bandeja = bandejaDelPlan(comida, catalogo)!;
    expect(bandeja.map((a) => a.alimentoId)).toEqual(comida.componentes.map((c) => c.alimentoId));
    const igual = registroDeBandeja(fecha, { indice: 0, comida }, bandeja, 'plan');
    expect(igual).toMatchObject({ estado: 'segun-plan', fuente: 'plan', comida: 0, momento: comida.momento });
    const otra = bandeja.map((a, i) => (i === 0 ? { ...a, gramos: a.gramos + 50 } : a));
    const cambiada = registroDeBandeja(fecha, { indice: 0, comida }, otra, 'plan');
    expect(cambiada).toMatchObject({ estado: 'con-cambios', fuente: 'usuario' });
    for (const r of [igual, cambiada]) expect(esquemaComidaRegistrada.safeParse(r).success).toBe(true);
  });

  it('lo añadido a mano a una comida es «fuera del plan»; fuera de las comidas, un extra', () => {
    const pan = alimentoComido(catalogo.porId('pan-de-barra')!, 60);
    const fuera = registroDeBandeja(fecha, { indice: 2, comida: dia.comidas[2]! }, [pan], 'libre');
    expect(fuera).toMatchObject({ estado: 'fuera', comida: 2, fuente: 'usuario', aproximada: false });
    const extra = registroDeBandeja(fecha, 'extra', [pan], 'libre');
    expect(extra).toMatchObject({ estado: 'extra', comida: null, momento: null });
    for (const r of [fuera, extra]) expect(esquemaComidaRegistrada.safeParse(r).success).toBe(true);
  });

  it('con un alimento aproximado o de la foto del plato, la comida queda aproximada', () => {
    const deFoto = alimentoPropioComido(propio(7, ALIMENTO_DE_FOTO), 250);
    const r = registroDeBandeja(fecha, 'extra', [deFoto], 'foto');
    expect(r).toMatchObject({ aproximada: true, fuente: 'foto-ia' });
    expect(esquemaComidaRegistrada.safeParse(r).success).toBe(true);
    // Una comida del plan que trae la foto nunca queda «según el plan».
    const comida = dia.comidas[0]!;
    const conFoto = registroDeBandeja(fecha, { indice: 0, comida }, bandejaDelPlan(comida, catalogo)!, 'foto');
    expect(conFoto).toMatchObject({ estado: 'fuera', fuente: 'foto-ia', aproximada: true });
  });

  it('lo que aporta la bandeja lo suma la capa de datos', () => {
    const comida = dia.comidas[0]!;
    const bandeja = bandejaDelPlan(comida, catalogo)!;
    const registro = fila(registroDeBandeja(fecha, { indice: 0, comida }, bandeja, 'plan'));
    expect(aporteDeLaBandeja(bandeja).kcal).toBeCloseTo(totalesDelDia(fecha, dia, [registro]).consumido.kcal, 9);
  });
});

describe('qué hay registrado', () => {
  it('cada registro va a su comida; los extras y los que no encajan, aparte', () => {
    const hecha = fila(registroHecha(fecha, 0, dia.comidas[0]!, catalogo)!);
    const extra = fila(registroDeBandeja(fecha, 'extra', [alimentoComido(catalogo.porId('pan-de-barra')!, 40)], 'libre'));
    // Registro de la comida 1 con otro momento: el plan cambió de forma.
    const desfasado = fila({ ...registroSaltada(fecha, 1, dia.comidas[1]!.momento), momento: dia.comidas[1]!.momento === 'cena' ? 'comida' : 'cena' });
    const delDia = [hecha, extra, desfasado];
    expect(registroDeComida(dia, delDia, 0)).toBe(hecha);
    expect(registroDeComida(dia, delDia, 1)).toBeUndefined();
    expect(extrasDelDia(dia, delDia)).toEqual([extra, desfasado]);
  });

  it('estado del día para la tira de la semana', () => {
    expect(estadoDelDia(dia, [])).toBe('pendiente');
    const una = fila(registroHecha(fecha, 0, dia.comidas[0]!, catalogo)!);
    expect(estadoDelDia(dia, [una])).toBe('parcial');
    const todas = dia.comidas.map((c, m) => fila(registroSaltada(fecha, m, c.momento)));
    expect(estadoDelDia(dia, todas)).toBe('completo');
    const soloExtra = fila(registroDeBandeja(fecha, 'extra', [alimentoComido(catalogo.porId('pan-de-barra')!, 40)], 'libre'));
    expect(estadoDelDia(dia, [soloExtra])).toBe('parcial');
  });

  it('el exceso del día sale con signo positivo', () => {
    const exceso = excesoDelDia({ consumido: { kcal: 2450, proteinaG: 0, grasaG: 0, carbohidratosG: 0 }, objetivo: { kcal: 2330, proteinaG: 0, grasaG: 0, carbohidratosG: 0 } });
    expect(exceso.kcal).toBe(120);
  });
});

describe('reajuste del resto del día con el motor', () => {
  it('si todo lo registrado es el plan tal cual, no hay nada que reajustar', () => {
    const hecha = fila(registroHecha(fecha, 0, dia.comidas[0]!, catalogo)!);
    expect(reajusteDelDia(contexto, dia, [hecha])).toEqual({ estado: 'segun-el-plan' });
    expect(reajusteDelDia(contexto, dia, [])).toEqual({ estado: 'segun-el-plan' });
  });

  it('si el desayuno fue mucho mayor, el motor reajusta lo pendiente o avisa con un texto T4', () => {
    const comida = dia.comidas[0]!;
    const doble = bandejaDelPlan(comida, catalogo)!.map((a) => ({ ...a, gramos: a.gramos * 2 }));
    const registro = fila(registroDeBandeja(fecha, { indice: 0, comida }, doble, 'plan'));
    const r = reajusteDelDia(contexto, dia, [registro]);
    if (r.estado !== 'listo') throw new Error(`Se esperaba reajuste: ${JSON.stringify(r)}`);
    expect(r.reajustadas.has(0)).toBe(false);
    expect(r.reajustadas.size > 0 || r.aviso !== null).toBe(true);
    for (const m of r.reajustadas.keys()) expect(m).toBeLessThan(dia.comidas.length);
    // El día reajustado solo cambia las comidas pendientes.
    const nuevo = diaReajustado(dia, r.reajustadas);
    expect(nuevo.comidas[0]).toBe(dia.comidas[0]);
    expect(nuevo.comidas).toHaveLength(dia.comidas.length);
  });

  it('un tentempié fuera de las comidas también cuenta para el reajuste', () => {
    const extra = fila(registroDeBandeja(fecha, 'extra', [alimentoComido(catalogo.porId('pan-de-barra')!, 200)], 'libre'));
    const r = reajusteDelDia(contexto, dia, [extra]);
    if (r.estado !== 'listo') throw new Error(`Se esperaba reajuste: ${JSON.stringify(r)}`);
    expect(r.reajustadas.size > 0 || r.aviso !== null).toBe(true);
    for (const m of r.reajustadas.keys()) expect(m).toBeLessThan(dia.comidas.length);
  });

  it('con un producto escaneado no se reajusta: se dice y lo pendiente queda como estaba', () => {
    const yogur = alimentoPropioComido(propio(3), 125);
    const extra = fila(registroDeBandeja(fecha, 'extra', [yogur], 'libre'));
    expect(reajusteDelDia(contexto, dia, [extra])).toEqual({ estado: 'sin-reajuste', motivo: 'alimentos-de-fuera' });
  });
});

describe('buscar alimentos y alergias', () => {
  it('salen primero los propios que coinciden y después la base', () => {
    const yogur = propio(3);
    const r = buscarAlimentos('yogur', catalogo, [yogur]);
    expect(r[0]).toEqual({ tipo: 'propio', fila: yogur });
    expect(r.slice(1).every((o) => o.tipo === 'base')).toBe(true);
    expect(buscarAlimentos('   ', catalogo, [yogur])).toEqual([]);
    // La marca también se busca.
    expect(buscarAlimentos('inventada', catalogo, [yogur])[0]).toEqual({ tipo: 'propio', fila: yogur });
  });

  it('avisa si un alimento de la base choca con una alergia del perfil, como al quitarlo de los menús', () => {
    const almendras = catalogo.porId('almendras')!;
    expect(alergiasQueChocan(['frutos-secos'], almendras)).toEqual(['frutos-secos']);
    expect(alergiasQueChocan(['nuez'], almendras)).toEqual(['nuez']);
    expect(alergiasQueChocan(['gluten'], almendras)).toEqual([]);
    expect(alergiasDeOpcion(['frutos-secos', 'huevo'], { tipo: 'base', alimento: almendras })).toEqual(['frutos-secos']);
  });

  it('un producto choca por sus alérgenos declarados, por el nombre o por otros textos', () => {
    expect(alergiasQueChocanConProducto(['lactosa'], { nombre: 'Galletas', alergenos: ['leche'] })).toEqual(['lactosa']);
    expect(alergiasQueChocanConProducto(['kiwi'], { nombre: 'Macedonia', alergenos: [], otros: ['kiwi'] })).toEqual(['kiwi']);
    expect(alergiasQueChocanConProducto(['gambas'], { nombre: 'Gambas al ajillo', alergenos: [] })).toEqual(['gambas']);
    expect(alergiasQueChocanConProducto(['gluten'], { nombre: 'Yogur', alergenos: ['leche'] })).toEqual([]);
    expect(alergiasDeOpcion(['leche'], { tipo: 'propio', fila: propio(3) })).toEqual(['leche']);
  });
});

describe('cantidades escritas', () => {
  it('admite coma o punto decimal y espacios', () => {
    expect(leerGramos('150')).toEqual({ ok: true, valor: 150 });
    expect(leerGramos('12,5')).toEqual({ ok: true, valor: 12.5 });
    expect(leerGramos(' 1 000 ')).toEqual({ ok: true, valor: 1000 });
  });

  it('rechaza lo vacío, lo que no es una cifra y lo que pasa de los límites de la capa de datos', () => {
    expect(leerGramos('')).toEqual({ ok: false, motivo: 'vacia' });
    expect(leerGramos('dos')).toEqual({ ok: false, motivo: 'no-es-cifra' });
    expect(leerGramos('-5')).toEqual({ ok: false, motivo: 'no-es-cifra' });
    expect(leerGramos('1,2,3')).toEqual({ ok: false, motivo: 'no-es-cifra' });
    expect(leerGramos('0')).toEqual({ ok: false, motivo: 'fuera-de-rango' });
    expect(leerGramos('3001')).toEqual({ ok: false, motivo: 'fuera-de-rango' });
    expect(leerCantidad('3000', 3000)).toEqual({ ok: true, valor: 3000 });
  });
});
