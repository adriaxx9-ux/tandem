# Motor de dietas

Documento del arquitecto. Explica cómo compone el motor los menús de la dieta, qué reglas sigue y por qué. Código en `src/motor/dieta/`.

Estado: primera versión, 28 de noviembre de 2026. **Nada de esto se enseña al usuario hasta que lo apruebe el revisor científico** (lista al final).

## En pocas palabras

1. El motor de la Fase 1 calcula cuántas calorías, proteína, grasa e hidratos necesita el usuario al día (`calcularPlanBase`). Eso no cambia aquí.
2. El motor de dietas reparte ese objetivo entre las comidas del día, elige alimentos de la base de USDA que el usuario puede y quiere comer, y ajusta los gramos hasta que el día cuadra con el objetivo dentro de un margen pequeño.
3. Repite eso para 28 días (cuatro semanas) cuidando que no se repita siempre lo mismo.
4. Permite cambiar un alimento por otro equivalente, cambiar una comida entera y reajustar el resto del día cuando el usuario come otra cosa.
5. Saca la lista de la compra de una semana.
6. Si no hay manera de hacer un plan que cumpla todas las reglas, no da un plan malo: dice que no hay plan y por qué.

Las cifras las calcula siempre el código: calorías y macros salen de multiplicar los gramos por los valores de la base (campo `kcal` tal cual viene de USDA, sin recalcular con 4-4-9; ver `docs/datos-alimentos.md`).

El motor es código puro: no lee el reloj, no usa azar real, no toca la red ni el almacenamiento. Las fechas y una **semilla** (un número) entran como datos; con la misma entrada y la misma semilla sale siempre el mismo plan, y con otra semilla, otro plan.

## Qué es criterio propio y qué viene de fuentes

| Qué | De dónde |
|---|---|
| Objetivo diario de calorías y macros | Motor de la Fase 1, aprobado (`docs/referencias.md`, apartados 1 a 9) |
| Mínimo de 130 g de hidratos al día | `docs/referencias.md`, apartado 15 (se reutiliza `CARBOHIDRATOS_MIN_G`) |
| Grasa nunca por encima del 35 % de las calorías | `docs/referencias.md`, apartado 8 (se reutiliza `GRASA.pctKcalMax`) |
| Mínimo calórico de 1200 kcal (mujer) y 1500 kcal (hombre) | `docs/referencias.md`, apartado 6 (se reutiliza `MINIMO_KCAL`) |
| Calorías y macros de cada alimento | USDA FoodData Central, copiado en la base |
| Reparto de calorías entre comidas | **Criterio propio** |
| Estructura de cada comida (plantillas) | **Criterio propio** |
| Tolerancias del día y de cada comida | **Criterio propio** |
| Cantidades mínimas, máximas y saltos de cada alimento | **Criterio propio** |
| Reglas de variedad | **Criterio propio** |
| Criterio de equivalencia al sustituir | **Criterio propio** |
| Coste y tiempo de cocina de cada alimento | **Criterio propio sin revisar**: la base no trae precios ni tiempos y no se han inventado cifras; es una clasificación ordinal (bajo, medio, alto; rápida, media, larga) |

## Piezas del código

| Archivo | Qué hace |
|---|---|
| `tipos.ts` | Tipos: componente (alimento, gramos, papel), comida, día, semana, plan mensual y resultado «sin plan» |
| `texto.ts` | Compara lo que escribe el usuario («kiwi», «marisco», «legumbres») con los alimentos |
| `fichas.ts` | Los alimentos con los que el generador compone menús, con su papel y sus cantidades |
| `plantillas.ts` | Cómo es cada comida del día según el número de comidas |
| `despensa.ts` | Aplica alergias, dieta y gustos: qué alimentos quedan para cada hueco |
| `tolerancia.ts` | Márgenes del día y de cada comida |
| `ajuste.ts` | Busca los gramos que hacen cuadrar el día |
| `azar.ts` | Azar reproducible a partir de una semilla |
| `generador.ts` | Día, semana y mes |
| `cambios.ts` | Sustituir un alimento, sustituir una comida, reajustar el día |
| `compra.ts` | Lista de la compra |
| `garantias.ts` | Comprueba que un día cumple todas las garantías (sirve también para validar un plan que llegue de fuera, por ejemplo de la IA) |
| `index.ts` | Punto de entrada y `objetivoDiarioDesdePlan` |

Para el frontend: `prepararDieta({ catalogo, preferencias: perfil.comida, objetivo: objetivoDiarioDesdePlan(plan, perfil.sexo) })` y, si sale bien, `generarPlanMensual(contexto, { semilla, fechaInicio })`. El motor no importa nada de `src/datos/`: recibe el catálogo como parámetro y cualquier alimento de la base cumple su forma.

## 1. Papeles y contextos

Cada alimento de un plato tiene un **papel**: proteína, hidrato, verdura, fruta, grasa o lácteo. Lo registrado a mano por el usuario puede tener el papel «otro» (una bebida, un dulce).

Y un **contexto**, que dice en qué tipo de hueco va:

- **principal**: el plato de la comida y la cena.
- **ligero**: desayuno, tentempiés y postres.
- **acompañamiento**: el pan de la comida o la cena (opcional).
- **complemento**: una segunda proteína pequeña en la comida o la cena (huevo duro, atún en la ensalada, tofu, edamame, claras), opcional.

## 2. Alimentos que usa el generador (`fichas.ts`)

No se usa la base entera, sino una selección de 126 alimentos habituales en España, para que los menús sean cocinables: nada de sal, especias, harinas, gelatina, bacalao sin desalar ni platos raros. Lo que no está en la selección no lo propone el generador, pero el usuario sí puede registrarlo como comido.

Todos están en el estado en que se compran y se pesan: **crudo, en seco, en conserva o tal cual** (más el huevo duro y el edamame, que se compran ya cocidos, y el salmón ahumado y los frutos secos tostados). Así los gramos del plan son también los de la lista de la compra. Se cocinan sin grasa añadida: el aceite va aparte, como un componente más.

Cada alimento lleva un **rango**: mínimo, máximo y salto (los gramos van de `min` a `max` de `paso` en `paso`). El punto de partida del ajuste es la primera ración habitual del alimento en la base, metida dentro del rango.

| Rango | Mín. | Máx. | Salto | Por qué (criterio propio) |
|---|---|---|---|---|
| Carne o pescado en crudo | 80 | 250 | 10 | De una ración pequeña a una grande |
| Pescado en conserva, escurrido | 50 | 160 | 10 | De una lata pequeña a dos latas |
| Huevos como plato | 100 | 200 | 50 | De 2 a 4 huevos medianos (50 g comestibles cada uno) |
| Huevo en desayuno o tentempié | 50 | 100 | 50 | 1 o 2 huevos |
| Claras de huevo | 66 | 198 | 33 | De 2 a 6 claras |
| Legumbre en seco | 50 | 120 | 10 | Plato de cuchara de pequeño a grande |
| Legumbre en conserva, escurrida | 120 | 300 | 10 | Medio bote a un bote grande |
| Tofu o tempeh | 80 | 250 | 10 | Como la carne |
| Arroz, pasta y otros granos en seco | 40 | 150 | 10 | Guarnición pequeña a plato grande |
| Patata o boniato en crudo | 100 | 400 | 10 | |
| Verdura de plato, en crudo | 100 | 300 | 10 | |
| Hojas de ensalada | 50 | 200 | 10 | |
| Aceite de oliva en comida y cena | 5 | 30 | 5 | De una cucharadita a tres cucharadas |
| Aceite en el desayuno | 5 | 15 | 5 | Tostada |
| Aguacate | 30 | 140 | 10 | |
| Fruta de pieza | 80 | 250 | 10 | |
| Melón, sandía, piña | 150 | 400 | 10 | Se comen en tajadas grandes |
| Leche o bebida vegetal | 150 | 300 | 25 | De una taza pequeña a un vaso grande |
| Yogures | 125 | 250 | 125 | Uno o dos envases |
| Queso fresco tipo cottage | 50 | 200 | 25 | |
| Pan | 30 | 120 | 10 | De una rebanada a un cuarto de barra largo |
| Copos de avena | 30 | 90 | 10 | |
| Tortitas de arroz o maíz | 18 | 54 | 9 | De 2 a 6 tortitas |
| Frutos secos | 15 | 40 | 5 | De un puñado pequeño a uno generoso |
| Cremas de frutos secos | 10 | 30 | 5 | |
| Fiambre o ahumado en lonchas | 20 | 80 | 20 | De 1 a 4 lonchas |
| Hummus | 30 | 100 | 10 | |
| Complemento en conserva (atún) | 40 | 80 | 20 | Media lata a una lata |
| Complemento de tofu o edamame | 50 | 150 | 25 | |

Cada alimento tiene además una **familia de proteína** si es proteína (pollo, pavo, cerdo, ternera, cordero, conejo, pescado blanco, pescado azul, marisco, huevo, legumbre, soja, lácteo, fiambre), un **peso de preferencia** (1 si no se dice; por ejemplo, el aceite de oliva pesa 6 frente al aguacate 0,7, porque es la grasa habitual en España) y la clasificación de **coste** y **tiempo de cocina**.

## 3. Plantillas de comida (`plantillas.ts`)

Reparto de las calorías del día. Criterio propio pensado para hábitos españoles: comida fuerte a mediodía, cena algo más ligera.

| Comidas al día | Reparto (% de las calorías) |
|---|---|
| 2 | Comida 55, cena 45 (quien hace dos suele saltarse el desayuno) |
| 3 | Desayuno 25, comida 40, cena 35 |
| 4 | Desayuno 20, comida 35, merienda 15, cena 30 |
| 5 | Desayuno 20, media mañana 10, comida 30, merienda 10, cena 30 |
| 6 | Desayuno 20, media mañana 10, comida 30, merienda 10, cena 25, antes de dormir 5 |

El mismo porcentaje se aplica a la proteína, la grasa y los hidratos de cada comida. El reparto **orienta** el ajuste pero cede ante el total del día: si una merienda no llega a su parte porque sus alimentos tienen un máximo, la diferencia pasa a otras comidas.

Forma de cada comida (entre corchetes, lo opcional):

- **Desayuno**: [lácteo] + [hidrato: pan, avena o tortitas] + [grasa: aceite, aguacate, frutos secos o crema] + fruta + [proteína ligera: fiambre, huevo, queso fresco, salmón ahumado, claras, hummus o tofu]. El hidrato es opcional para que una alergia al gluten no deje el día sin desayuno.
- **Media mañana y merienda**, una de tres formas: lácteo y fruta; fruta y frutos secos; o bocadillo (pan y proteína ligera).
- **Comida**: proteína de plato + hidrato (arroz, pasta, cuscús, quinoa, bulgur, patata o boniato) + verdura + grasa (aceite o aguacate) + [complemento de proteína] + [pan] + fruta de postre.
- **Cena**: proteína de plato + verdura + [hidrato] + grasa + [complemento de proteína] + [pan] + postre (fruta o lácteo).
- **Antes de dormir**: lácteo o fruta.

Un hueco opcional se omite si no queda ningún alimento permitido para él, y el ajuste puede dejarlo en 0 g. Si un hueco imprescindible se queda sin alimentos (por ejemplo, alguien a quien no le gusta ninguna fruta), no hay plan: `catalogo-insuficiente`, con la comida y el papel que faltan.

## 4. Restricciones duras (`despensa.ts`, `texto.ts`)

Nunca se rompen. Un alimento queda fuera del plan si:

1. **Alergia.** Cada texto de `alergias` se comprueba de dos maneras a la vez, porque no se sabe si se eligió de la lista o se escribió a mano:
   - como alérgeno: si el alimento lo declara (`gluten`, `leche`…), fuera;
   - como texto: si el nombre o el identificador del alimento lo contienen, ignorando mayúsculas, tildes y plurales, fuera. «Kiwi», «KIWI», «Kiwí» y «kiwis» excluyen el kiwi.
   - Además, una lista de **palabras de grupo** traduce lo que no está en los nombres: «marisco» excluye crustáceos y moluscos, «pescado» todo pescado, «lactosa» o «lácteos» todo lo que lleva leche, «trigo» o «celiaquía» el gluten, «frutos secos», «legumbres», «carne», «carne roja», «cerdo», «pescado azul», «pescado blanco», «casquería», «verdura», «fruta».
   - Es **conservador a propósito**: «pollo» también excluye el «repollo», y «huevo» la pasta al huevo. Sobra excluir de más; nunca de menos.
   - Un texto de menos de 3 letras solo coincide con palabras enteras («té» no excluye el aguacate).
2. **Dieta.** El alimento debe figurar como compatible con la dieta del perfil en la base.
3. **No me gusta.** Mismo método que las alergias (texto y palabras de grupo). «Legumbres» excluye también tofu, tempeh, hummus, edamame, guisantes y habas, porque así están clasificados.

Los textos que no coinciden con ningún alimento de la base se devuelven aparte (`despensa.sinCoincidencia`) para que la pantalla pueda avisar: «No hemos reconocido "zarzaparrilla"; revisa que esté bien escrito». Es especialmente importante en las alergias.

## 5. Preferencias blandas

Influyen en qué se elige, pero ceden antes que dejar al usuario sin plan.

- **Me gusta**: un alimento que coincide con algo de `gustan` pesa el triple al elegir (`FACTOR_GUSTA = 3`).
- **Presupuesto** (`FACTOR_COSTE`): con «ajustado», lo de coste alto queda apartado y lo de coste medio pesa la mitad; con «medio», lo de coste alto pesa 0,3; con «holgado», todo igual. Coste alto: solomillo de ternera, cordero, rape, rodaballo, gambas, salmón ahumado, pistachos, arándanos, frambuesas.
- **Tiempo de cocina** (minutos al día): con menos de 45, se apartan los de cocina larga (legumbre seca, guisos, arroz integral, boniato); con menos de 20, los de cocina media pesan un cuarto.
- Si apartar por coste o tiempo deja un hueco sin alimentos, vuelve todo lo apartado.

## 6. Variedad (`generador.ts`)

Criterio propio. Las reglas «duras» se relajan solo si no queda ninguna alternativa (por ejemplo, un vegano sin soja tiene pocas familias de proteína).

| Regla | Valor | Por qué |
|---|---|---|
| Comida y cena con familias de proteína distintas | — | No comer pollo a mediodía y pollo por la noche |
| La misma proteína de plato no tres días seguidos | `DIAS_SEGUIDOS_MAXIMOS_MISMA_PROTEINA = 2` | Que no se repita el mismo plato demasiados días |
| Cada familia de proteína, como mucho 3 veces en 7 días | `MAXIMO_POR_GRUPO_EN_7_DIAS = 3` | Repartir entre carnes, pescados, huevos y legumbres. **No es una recomendación de salud**: ver la lista de revisión |
| Peso de una proteína ya usada en los 7 días anteriores | ×0,4 por cada vez | Rotar |
| Hidrato o verdura de plato: no el mismo en comida y cena | — | |
| Peso de un hidrato o verdura usado en los 3 días anteriores | ×0,6 por cada vez | |
| Lo ligero (desayuno, tentempié, postre) ya presente hoy | ×0,2 | No repetir fruta en el desayuno y el postre |
| Lo ligero usado en los 2 días anteriores | ×0,7 por cada vez | |
| El complemento de proteína, de otra familia que la principal | — | Nada de huevo con huevo duro |

La memoria cruza las semanas: el mes entero es una sola secuencia de 28 días.

## 7. Ajuste de gramos (`ajuste.ts`)

Para cada día, con los alimentos ya elegidos, se buscan los gramos que dejan las calorías y los macros lo más cerca posible del **centro** del margen del día (para quedar holgados por los dos lados). Método:

1. Mínimos cuadrados con límites, cantidad a cantidad (cada paso es exacto porque el error es cuadrático).
2. Redondeo de cada cantidad a su rejilla (múltiplos del salto, entre el mínimo y el máximo).
3. Búsqueda local en la rejilla: subir o bajar un alimento uno o dos saltos, o subir uno y bajar otro a la vez, mientras el error baje.
4. Si alguna cifra del día sigue fuera de margen, se le da cuatro veces más peso y se repite el paso 3 (hasta 4 veces).

Pesos del error: en el día, calorías 100, proteína 60, grasa 30, hidratos 30 (las calorías mandan; luego la proteína). En cada comida, calorías 1, proteína 0,3, grasa 0,1, hidratos 0,1: el reparto entre comidas orienta pero cede. Además, una preferencia pequeña (0,01) por no alejarse de la ración habitual.

Si con esos alimentos el día no cuadra, se prueba otra combinación de alimentos (hasta 16 intentos; los 4 últimos olvidan la memoria de variedad). Si ninguna cuadra: `objetivo-no-cuadra`.

## 8. Tolerancias (`tolerancia.ts`)

Criterio propio. Motivo general: los gramos se redondean a cantidades de cocina y la base tiene su propio error, así que exigir el objetivo exacto no tiene sentido; pero el margen debe ser pequeño frente al error del cálculo del gasto (10 % o más, `docs/referencias.md`, apartado 1).

**Del día** (todo día planificado cumple esto; las pruebas lo comprueban):

| Cifra | Por debajo | Por encima | Además |
|---|---|---|---|
| Calorías | −5 % | +3 % | Nunca por debajo del mínimo calórico (1200 / 1500). Arriba más estrecho porque pasarse erosiona el déficit pactado |
| Proteína | −5 % | +10 % | Quedarse corto importa más que pasarse un poco |
| Hidratos | −10 % | +10 % | Nunca por debajo de 130 g, salvo que el objetivo ya sea menor |
| Grasa | −10 % | +10 % | Nunca por encima del 35 % de las calorías, salvo que el objetivo ya lo esté |

Ejemplo: objetivo de 2000 kcal, 150 g de proteína, 60 g de grasa y 200 g de hidratos → calorías de 1900 a 2060, proteína de 142,5 a 165 g, grasa de 54 a 66 g, hidratos de 180 a 220 g.

**De una comida** (al sustituir un alimento o una comida, frente a como estaba): el valor de partida más o menos el mayor de una fracción y un mínimo absoluto.

| Cifra | Fracción | Mínimo |
|---|---|---|
| Calorías | ±10 % | ±30 kcal |
| Proteína | ±15 % | ±4 g |
| Grasa | ±20 % | ±4 g |
| Hidratos | ±20 % | ±8 g |

El mínimo absoluto existe para que una merienda pequeña no quede imposible de cambiar.

## 9. Cambios (`cambios.ts`)

**Sustituir un alimento.** Criterio de equivalencia: el nuevo debe poder hacer el **mismo papel en el mismo contexto** (una proteína de plato por otra proteína de plato, una fruta de postre por otra fruta…); en las grasas se exige además la misma categoría de la base, para no cambiar unas nueces por aceite. Debe estar permitido. Primero se reajustan solo los gramos de esa comida; si así no cuadra, los de todo el día. El resultado mantiene la comida dentro de su tolerancia y el día dentro de la suya; si no se puede, `cambio-no-cuadra` y el día no cambia. `equivalentes(...)` devuelve la lista de alimentos por los que se puede cambiar (ya comprobados), del más parecido al menos parecido según cómo reparten su energía entre proteína, grasa e hidratos.

**Sustituir una comida entera.** Se vuelve a componer esa comida con su plantilla, evitando los alimentos que tenía (si hay alternativa) y respetando la variedad con el resto del día. Mismas garantías que al sustituir un alimento. Una comida con algo registrado no se sustituye.

**Reajustar el día con lo comido de verdad.** El usuario indica qué comidas hizo tal cual y en cuáles comió otra cosa (alimentos de la base y gramos). Las comidas pendientes conservan sus alimentos y cambian solo los gramos: lo que falta (o sobra) para el centro del margen del día se reparte en proporción a lo planificado, con dos límites por comida pendiente:

- nunca por debajo del **60 %** de lo que tenía (`FRACCION_MINIMA_PENDIENTE`), para no dejar comidas ridículas tras un exceso;
- nunca por encima del **140 %** (`FRACCION_MAXIMA_PENDIENTE`), para no empujar a comer de más después de saltarse algo.

Si con esos límites el día no puede volver a su margen, se dice (`por-encima-del-objetivo` o `por-debajo-del-objetivo`) y no se fuerza nada. Si el ajuste no lograra respetar los límites, las pendientes se quedan como estaban (`pendientes-sin-cambios`). Lo registrado no tiene por qué cumplir las restricciones (es lo que se comió) y no se puede sustituir.

## 10. Lista de la compra (`compra.ts`)

Gramos totales de cada alimento en los días pedidos, agrupados por categoría en el orden de la tienda (fruta, verdura, patatas, carne, pescado, huevos, lácteos, legumbres, cereales, frutos secos, aceites, despensa, bebidas). Los gramos son de **parte comestible** en el estado del plan: no incluyen piel, huesos, espinas ni lo que se tira al limpiar, así que en la tienda hay que comprar algo más. Lo registrado como ya comido no cuenta.

## 11. Ejemplo real

Hombre de 35 años, 85 kg, 180 cm, actividad moderada, perder grasa. `calcularPlanBase` da 2330 kcal, 170 g de proteína, 65 g de grasa y 266 g de hidratos; márgenes del día: 2214-2400 kcal, 161,5-187 g de proteína, 58,5-71,5 g de grasa y 239,4-292,6 g de hidratos. Omnívoro, 4 comidas, sin alergias, presupuesto medio, 30 minutos. Semilla 7, primer día (7 de diciembre de 2026):

| Comida | kcal (objetivo) | Alimentos |
|---|---|---|
| Desayuno | 497 (461) | Leche semidesnatada 300 g, pan de molde integral 90 g, nectarina 80 g, pechuga de pavo en lonchas 80 g |
| Comida | 793 (807) | Huevo 200 g, arroz blanco redondo 40 g, judías verdes 300 g, aceite de oliva 5 g, atún al natural 80 g, pan integral 50 g, naranja 80 g |
| Merienda | 246 (346) | Yogur natural desnatado 250 g, ciruela 230 g |
| Cena | 758 (692) | Mejillones 250 g, coliflor 300 g, aguacate 30 g, edamame 150 g, pan blanco 50 g, bebida de avena 150 g |
| **Total** | **2294** | Proteína 164,8 g, grasa 65,5 g, hidratos 273,3 g: todo dentro de margen |

Se ve el efecto de una proteína alta (170 g): el generador recurre a los complementos (atún, edamame) y a la proteína ligera del desayuno. La merienda no llega a su parte porque yogures y fruta tienen un máximo; lo compensa la cena.

## 12. Resultados medidos

- Rendimiento: un mes (28 días) tarda unos 50 ms en el PC de desarrollo. La prueba fija un tope de 1500 ms. No se ha medido en un iPhone.
- 65 perfiles habituales (omnívoros de 3 a 5 comidas con siete físicos distintos; omnívoros con cada grupo de alergias; pescetarianos y vegetarianos de 3 a 5 comidas): todos tienen plan mensual.
- 80 combinaciones al azar, incluidas muy restrictivas (vegano sin soja, vegetariano sin lácteos ni huevo, alergias combinadas con cosas que no gustan): 59 con plan (74 %). Las que no lo tienen son veganas o vegetarianas sin lácteos ni huevo con mucha proteína (30 % o más de la energía), objetivos de más de 4000 kcal en 2 a 4 comidas, y combinaciones que vacían un papel (vegetariano sin huevo, sin lácteos y sin legumbres).

## 13. Limitaciones conocidas

- **Pocos alimentos proteicos veganos.** La base no tiene seitán, soja texturizada, yogur de soja ni proteína en polvo. Un vegano con el objetivo de proteína por defecto de la Fase 1 (hasta 2 g/kg) a menudo no tiene plan. Habría que añadir esos alimentos (BEDCA u Open Food Facts) o que el revisor decida si para veganos se usa el mínimo del rango.
- **Objetivos muy altos con pocas comidas** (más de 4000 kcal en 2 a 4 comidas) no caben en los máximos de ración. La pantalla debería sugerir más comidas al día.
- **Faltan alimentos españoles** (merluza, jamón serrano, queso fresco de Burgos, tomate frito…): ver `docs/datos-alimentos.md`. Los menús se parecen a los españoles en la forma, no siempre en los ingredientes.
- **No hay recetas.** Un plato es una lista de alimentos y gramos («pechuga de pollo 150 g, arroz 70 g, calabacín 200 g, aceite 10 g»), no una receta con pasos.
- **Combinaciones raras.** Se eligen alimentos por papel, no platos: pueden salir combinaciones poco habituales (bebida de avena de postre en la cena, mejillones con edamame). No hay reglas de qué casa con qué.
- **Coste y tiempo** son una clasificación aproximada propia, sin precios ni tiempos reales.
- **Gramos de parte comestible.** La lista de la compra no suma desperdicios.
- **La comprobación de textos** no entiende frases («todo lo que lleve leche de vaca»): busca palabras. Ante textos no reconocidos se devuelven aparte para avisar.
- Si cambian las preferencias, un plan ya generado puede contener alimentos que ahora no se permiten: los cambios no los tocan. Hay que **regenerar el plan** al cambiar alergias, dieta o gustos (lo decide la pantalla).

## 14. Lista para el revisor científico

1. **Reparto de calorías entre comidas** según el número de comidas (apartado 3). ¿Es razonable que el mismo porcentaje se aplique a la proteína de cada comida, o conviene un mínimo de proteína por comida principal?
2. **Plantillas**: ¿es aceptable que el hidrato del desayuno y de la cena sean opcionales, y que la cena pueda no llevar hidrato?
3. **Tolerancia del día**: −5 % / +3 % en calorías, −5 % / +10 % en proteína, ±10 % en grasa e hidratos, con los suelos y techos de la Fase 1.
4. **Tolerancia de comida al sustituir**: ±10 % / 30 kcal, ±15 % / 4 g de proteína, ±20 % / 4 g de grasa, ±20 % / 8 g de hidratos.
5. **Límites del reajuste del día**: cada comida pendiente entre el 60 % y el 140 % de lo planificado. ¿Es prudente subir hasta un 40 % una comida tras saltarse otra?
6. **Tamaños mínimos y máximos de ración** de la tabla del apartado 2, sobre todo los máximos de proteína (250 g de carne o pescado crudos, 4 huevos, 6 claras) y de cereal (150 g en seco por plato).
7. **Pesos de proteína alta**: con 2 g/kg el generador llena la cena de proteína (250 g de pescado más 150 g de edamame). ¿Aceptable?
8. **Criterio de equivalencia al sustituir**: mismo papel y contexto; en grasas, misma categoría. ¿Debe exigirse también parecido en proteína (por ejemplo, no cambiar pechuga de pollo por legumbre en conserva)?
9. **Frecuencias de grupos de alimentos**: la regla de 3 veces por familia en 7 días es solo de variedad. ¿Deben añadirse recomendaciones de salud (raciones semanales de pescado, legumbre, carne roja, huevos) y con qué fuente?
10. **Pescados con mercurio** (pez espada, atún rojo): están en la selección para adultos sanos; quien requiere profesional (embarazo, lactancia) no recibe plan. ¿Hace falta algún límite más?
11. **Alimentos elegidos** para cada papel (apartado 2 y `fichas.ts`): por ejemplo, fiambres, queso cottage, hummus o tofu en el desayuno, y la bebida vegetal como «lácteo».
12. **Palabras de grupo** de alergias y gustos (`GRUPOS_DE_TEXTO` en `texto.ts`): ¿falta alguna habitual? ¿«Lactosa» debe excluir todo lo que lleva leche, como hace ahora?
13. **Mínimo calórico**: el motor usa `MINIMO_KCAL` como suelo de cada día. Confirmar que debe aplicarse también a los días reajustados (ahora el reajuste avisa si se queda por debajo, pero no obliga a comer más de un 40 % extra).
