# Motor de dietas

Documento del arquitecto. Explica cómo compone el motor los menús de la dieta, qué reglas sigue y por qué. Código en `src/motor/dieta/`.

Estado: segunda versión, 28 de noviembre de 2026, con los cambios que exige el revisor científico en la cuarta pasada (`docs/referencias.md`, apartado 17): D1 a D9, T1 a T5 y los recomendados R1 a R5. Resumen en el apartado 15. **Las pantallas de Dieta siguen ocultas en la versión publicada hasta que el revisor dé el visto bueno.**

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
| `frecuencias.ts` | Límites de salud de cada 7 días (carne roja, fiambres y ahumados, atún y bonito, huevo como plato) y mínimos semanales de legumbre y pescado |
| `cambios.ts` | Sustituir un alimento, sustituir una comida, reajustar el día |
| `compra.ts` | Lista de la compra |
| `garantias.ts` | Comprueba que un día (`problemasDelDia`) o un plan entero (`problemasDelPlan`) cumple todas las garantías (sirve también para validar un plan que llegue de fuera, por ejemplo de la IA) |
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

No se usa la base entera, sino una selección de 125 alimentos habituales en España (el pez espada se retiró en la cuarta pasada del revisor, D4: es de las cuatro especies con más mercurio; el usuario puede seguir registrándolo como comido), para que los menús sean cocinables: nada de sal, especias, harinas, gelatina, bacalao sin desalar ni platos raros. Lo que no está en la selección no lo propone el generador, pero el usuario sí puede registrarlo como comido.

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

Cada alimento tiene además una **familia de proteína** si es proteína (pollo, pavo, cerdo, ternera, cordero, conejo, pescado blanco, pescado azul, marisco, huevo, legumbre, soja, lácteo, fiambre), un **peso de preferencia** (1 si no se dice; por ejemplo, el aceite de oliva pesa 6 frente al aguacate 0,7, porque es la grasa habitual en España; fiambres y ahumados pesan 0,5 como mucho, D5) y la clasificación de **coste** y **tiempo de cocina**.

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

1. **Alergia.** Cada texto de `alergias` se **parte** antes por comas, punto y coma, barras y las palabras «y», «e», «o» y «u» («pescado y marisco» → «pescado» y «marisco»; `trozos` en `texto.ts`). Cada trozo se comprueba de tres maneras a la vez, porque no se sabe si se eligió de la lista o se escribió a mano:
   - como alérgeno: si el alimento lo declara (`gluten`, `leche`…), fuera;
   - como texto: si el nombre o el identificador del alimento lo contienen, ignorando mayúsculas, tildes y plurales, fuera. «Kiwi», «KIWI», «Kiwí» y «kiwis» excluyen el kiwi.
   - como **palabras de grupo**, que traducen lo que no está en los nombres. En las alergias se buscan también dentro de la frase («alergia a la leche», «intolerancia al trigo»); en los gustos se exige la frase entera.
   - Palabras de grupo (Reglamento (UE) 1169/2011, anexo II, y D2 del revisor): «marisco» (crustáceos y moluscos), «cefalópodos» (moluscos), «pescado», «lactosa», «lácteos», «caseína», «proteína de leche», «leche de vaca», «APLV» (todo lo que lleva leche), «gluten», «trigo», «celíaco», «celíaca», «celiaquía», «cereales», «cebada», «centeno», «espelta», «kamut», «khorasan», «avena» (todo lo que lleva gluten), «frutos secos», «frutos de cáscara», «nuez» (frutos de cáscara), «cacahuete», «cacahuate», «maní», «soja», «soya», «sésamo», «ajonjolí», «altramuz», «lupino», «apio», «mostaza», «sulfitos»; «melocotón», «nectarina» y «paraguayo» se excluyen juntos (misma especie); «legumbres» quita además los alérgenos cacahuete, soja y altramuces; y «carne», «carne roja», «cerdo», «pescado azul», «pescado blanco», «casquería», «verdura», «fruta».
   - Es **conservador a propósito**: «pollo» también excluye el «repollo», y «huevo» la pasta al huevo. Sobra excluir de más; nunca de menos. «Cacahuete» deja los frutos de cáscara: son alérgenos distintos en el anexo II, y la pantalla lo avisa (T2).
   - Un texto de menos de 3 letras solo coincide con palabras enteras («té» no excluye el aguacate).
2. **Dieta.** El alimento debe figurar como compatible con la dieta del perfil en la base.
3. **No me gusta.** Mismo método que las alergias (trozos, texto y palabras de grupo, pero sin buscarlas dentro de la frase). «Legumbres» excluye también tofu, tempeh, hummus, edamame, guisantes, habas y cacahuetes.

Los **trozos** que no coinciden con ningún alimento de la base se devuelven aparte (`despensa.sinCoincidencia`): en «pescado y anisakis», solo «anisakis». En las alergias eso **bloquea el plan** (D1): la pantalla no enseña menús y explica que ese texto no quita nada; el usuario lo corrige en el cuestionario o confirma que no es un alimento. Por ahora la confirmación vive solo en memoria. Además, `despensa.quitadosPorAlergia` dice, por cada alergia, qué alimentos de los menús quita y con cuántos de la base coincide, y la pantalla lo enseña (D3).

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

### 6 bis. Frecuencias de salud (`frecuencias.ts`)

A diferencia de la variedad, estos límites vienen del revisor científico (`docs/referencias.md`, apartado 17) y los **duros no se relajan nunca**, ni en los últimos intentos que olvidan la variedad: si un alimento no cabe, no se propone. Se cuentan en **cualquier tramo de 7 días seguidos** del plan, en todos los contextos (plato, complemento, desayuno o tentempié).

| Límite | Alimentos | Máximo en 7 días | Tipo | Fuente |
|---|---|---|---|---|
| Carne roja (D6) | Ternera, cerdo y cordero, juntos | 3 platos y 700 g en crudo | Duro | WCRF |
| Fiambres y ahumados (D5) | Pechuga de pavo en lonchas, jamón cocido, salmón ahumado | 1 vez | Duro | IARC 2015, WCRF; la cifra es del revisor |
| Atún y bonito (R4) | Atún y bonito, en plato o como complemento | 3 veces | Duro | Prudencia del revisor, sin fuente leída |
| Huevo como plato (R3, D10) | Huevos de plato (no el huevo duro del complemento ni las claras) | 2 veces recomendadas; 7 como techo | Blando con techo: las 2 veces ceden solo si no queda otra proteína para ese hueco; el techo de 7 no cede nunca (apartado 16) | Criterio de prudencia del revisor, sin fuente de daño leída; la AESAN admite hasta 4 huevos por semana |

Los gramos de la carne roja se controlan en el ajuste: cada carne roja del día recibe como tope lo que queda en los 6 días anteriores, y al final se comprueba la suma.

**Mínimos de cada semana del plan** (R4): al menos 2 platos de legumbre y 2 de pescado (blanco o azul; el marisco no cuenta) en cada una de las cuatro semanas, cuando la despensa los tiene (un vegetariano no recibe pescado; a quien no le gustan las legumbres no se le piden). Mientras falten, esos grupos pesan ×1,5; y cuando ya no quedan días para ellos, se eligen de esos grupos. Se cuentan por semana del plan (lunes a domingo), no en tramos móviles.

Si con estos límites una comida no se puede componer (por ejemplo, el bocadillo de la merienda sin fiambre ni otra proteína ligera), se prueba otra forma de esa comida, y si ninguna sirve, otro intento del día.

## 7. Ajuste de gramos (`ajuste.ts`)

Para cada día, con los alimentos ya elegidos, se buscan los gramos que dejan las calorías y los macros lo más cerca posible del **objetivo**, metido dentro de su margen (`puntoDeMira`). Antes se apuntaba al centro del margen, y como el de calorías es asimétrico (−5 % / +3 %) la media quedaba por debajo del objetivo (R2). Además:

- **Fruta y verdura (D8).** Antes de ajustar, los mínimos de las frutas y verduras imprescindibles del día se suben de salto en salto (primero la verdura, que aporta menos calorías, repartiendo entre los platos) hasta que entre todas sumen al menos **400 g** (OMS). Si ni con todo al máximo se llega, ese intento no vale. El aguacate cuenta como grasa y la patata como hidrato: no suman.
- **Proteína por comida (R1).** El objetivo de cada comida lleva, en desayuno, comida y cena, al menos 0,25 g de proteína por kilo de peso de referencia y nunca menos de 20 g (ISSN 2017), quitándosela a las comidas que tienen más (sobre todo la cena), sin cambiar la del día. Es una preferencia del ajuste, no una garantía.

Método:

1. Mínimos cuadrados con límites, cantidad a cantidad (cada paso es exacto porque el error es cuadrático).
2. Redondeo de cada cantidad a su rejilla (múltiplos del salto, entre el mínimo y el máximo).
3. Búsqueda local en la rejilla: subir o bajar un alimento uno o dos saltos, o subir uno y bajar otro a la vez, mientras el error baje.
4. Si alguna cifra del día sigue fuera de margen, se le da cuatro veces más peso y se repite el paso 3 (hasta 4 veces).

Pesos del error: en el día, calorías 100, proteína 60, grasa 30, hidratos 30 (las calorías mandan; luego la proteína). En cada comida, calorías 1, proteína 0,3, grasa 0,1, hidratos 0,1: el reparto entre comidas orienta pero cede. Además, una preferencia pequeña (0,01) por no alejarse de la ración habitual.

Si con esos alimentos el día no cuadra, se prueba otra combinación de alimentos (hasta 16 intentos; los 4 últimos olvidan la memoria de variedad). Si ninguna cuadra: `objetivo-no-cuadra`. Si en ningún intento se han podido llenar las comidas porque los límites de frecuencia dejan un hueco sin alimentos: `variedad-insuficiente` (apartado 16).

## 8. Tolerancias (`tolerancia.ts`)

Criterio propio. Motivo general: los gramos se redondean a cantidades de cocina y la base tiene su propio error, así que exigir el objetivo exacto no tiene sentido; pero el margen debe ser pequeño frente al error del cálculo del gasto (10 % o más, `docs/referencias.md`, apartado 1).

**Del día** (todo día planificado cumple esto; las pruebas lo comprueban):

| Cifra | Por debajo | Por encima | Además |
|---|---|---|---|
| Calorías | −5 % | +3 % | Nunca por debajo del mínimo calórico (1200 / 1500). Arriba más estrecho porque pasarse erosiona el déficit pactado |
| Proteína | −5 % | +10 % | Quedarse corto importa más que pasarse un poco |
| Hidratos | −10 % | +10 % | Nunca por debajo de 130 g, salvo que el objetivo ya sea menor |
| Grasa | −10 % | +10 % | Nunca por encima del 35 % de las calorías, salvo que el objetivo ya lo esté. Nunca por debajo del 20 % de las calorías del objetivo, salvo que el objetivo ya lo esté: mínimo = máx(objetivo × 0,9; mín(objetivo; 20 % de las kcal / 9)) (D7) |

Además, todo día planificado lleva **al menos 400 g de fruta y verdura** (D8) y respeta los límites de frecuencia del apartado 6 bis. `kcalMinimo` es ahora obligatorio en el objetivo del día (R5): ningún llamador puede quedarse sin suelo calórico por olvido.

Ejemplo: objetivo de 2000 kcal, 150 g de proteína, 60 g de grasa y 200 g de hidratos → calorías de 1900 a 2060, proteína de 142,5 a 165 g, grasa de 54 a 66 g, hidratos de 180 a 220 g. Con 46 g de grasa, el mínimo sería 44,4 g (el 20 % de 2000 kcal) en vez de 41,4 g.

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

**Límites al cambiar.** Los dos cambios anteriores aceptan el resto del plan (`entorno`): el día cambiado debe seguir teniendo 400 g de fruta y verdura y no romper ningún límite duro de frecuencia en los tramos de 7 días que lo contienen (`problemasDelCambio`). Sin entorno, solo se mira el propio día. La pantalla pasa siempre los 28 días del plan. Los mínimos semanales de legumbre y pescado no se exigen al cambiar: es el usuario quien elige.

**Reajustar el día con lo comido de verdad.** El usuario indica qué comidas hizo tal cual y en cuáles comió otra cosa (alimentos de la base y gramos). Las comidas pendientes conservan sus alimentos y cambian solo los gramos: lo que falta (o sobra) para el centro del margen del día se reparte en proporción a lo planificado, con dos límites por comida pendiente:

- nunca por debajo del **60 %** de lo que tenía (`FRACCION_MINIMA_PENDIENTE`), para no dejar comidas ridículas tras un exceso;
- nunca por encima del **140 %** (`FRACCION_MAXIMA_PENDIENTE`), para no empujar a comer de más después de saltarse algo.

Si con esos límites el día no puede volver a su margen, se dice (`por-encima-del-objetivo` o `por-debajo-del-objetivo`) y no se fuerza nada. Si el ajuste no lograra respetar los límites, las pendientes se quedan como estaban (`pendientes-sin-cambios`). Lo registrado no tiene por qué cumplir las restricciones (es lo que se comió) y no se puede sustituir. Un día con algo registrado tampoco tiene que cumplir los 400 g de fruta y verdura. Los textos de estos avisos (T4: sin culpa, sin «compensar» al día siguiente y, si queda bajo el mínimo, proponer comer algo más hoy) están en `textoDeReajuste` de `textosDeDieta.ts`, listos para cuando la pantalla tenga registro.

## 10. Lista de la compra (`compra.ts`)

Gramos totales de cada alimento en los días pedidos, agrupados por categoría en el orden de la tienda (fruta, verdura, patatas, carne, pescado, huevos, lácteos, legumbres, cereales, frutos secos, aceites, despensa, bebidas). Los gramos son de **parte comestible** en el estado del plan: no incluyen piel, huesos, espinas ni lo que se tira al limpiar, así que en la tienda hay que comprar algo más. Lo registrado como ya comido no cuenta.

## 11. Ejemplo real

Ejemplo de la primera versión, antes de la cuarta pasada del revisor: con los cambios del apartado 15 el mismo perfil y la misma semilla dan otro menú (por ejemplo, el fiambre del desayuno ya no sale cada pocos días y el día lleva al menos 400 g de fruta y verdura). Se deja para ilustrar el método.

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

- Rendimiento: un mes (28 días) de un perfil de 5 comidas tarda unos 76 ms en el PC de desarrollo (49 ms antes de los cambios de la cuarta pasada). La prueba fija un tope de 1500 ms. No se ha medido en un iPhone.
- 65 perfiles habituales (omnívoros de 3 a 5 comidas con siete físicos distintos; omnívoros con cada grupo de alergias; pescetarianos y vegetarianos de 3 a 5 comidas), con la semilla de la prueba: todos tienen plan mensual, antes y después.
- Los mismos 65 con tres semillas cada uno (195 planes): 193 con plan antes y 193 después. Los dos que fallan son siempre el mismo perfil (mujer de 60 kg, vegetariana, 1485 kcal y 120 g de proteína, con 3, 4 o 5 comidas), con semillas distintas antes y después.
- 80 combinaciones al azar, incluidas muy restrictivas, con una misma semilla: 62 con plan antes y 59 después (74 %). Las tres que se pierden son vegetarianas: dos con alergia al gluten y 4123 kcal en 4 comidas, y una sin lácteos ni huevo con 2135 kcal y 152 g de proteína en 3 comidas. Las que no tienen plan siguen siendo veganas o vegetarianas sin lácteos ni huevo con mucha proteína, objetivos de más de 4000 kcal en 2 a 4 comidas y combinaciones que vacían un papel.
- Medido en esos 195 + 80 planes, antes → después: carne roja, como mucho 6 platos y 1460 g en 7 días → 3 platos y 700 g; fiambre o ahumado, hasta 12 veces en 7 días → 1; atún y bonito, hasta 16 veces → 3; pez espada, hasta 2 veces y 500 g → nunca; fruta y verdura, mínimo de 280 g en un día y 191 días por debajo de 400 g → mínimo de 400 g y ninguno por debajo; semanas con al menos 2 platos de legumbre, 777 de 960 → 948 de 948 (las que la despensa permite); con al menos 2 de pescado, 738 de 740 → 740 de 740; desayunos con la proteína mínima de R1, 77 % antes y después (R1 apenas cambia nada: ver apartado 13); calorías medias frente al objetivo, 0,983 → 0,986 (habituales) y 0,980 → 0,983 (al azar). La grasa no bajó de su suelo en ningún día, ni antes ni después de D7.
- Huevo como plato (límite blando): en los habituales nunca pasa de 2 en 7 días; en combinaciones muy restrictivas (vegetarianos sin legumbre ni soja) cede y llega a 14, igual que antes. **Ya no es así desde D10: ver el apartado 16.**

## 13. Limitaciones conocidas

- **Pocos alimentos proteicos veganos.** La base no tiene seitán, soja texturizada, yogur de soja ni proteína en polvo. Un vegano con el objetivo de proteína por defecto de la Fase 1 (hasta 2 g/kg) a menudo no tiene plan. Habría que añadir esos alimentos (BEDCA u Open Food Facts) o que el revisor decida si para veganos se usa el mínimo del rango.
- **Objetivos muy altos con pocas comidas** (más de 4000 kcal en 2 a 4 comidas) no caben en los máximos de ración. La pantalla debería sugerir más comidas al día.
- **Faltan alimentos españoles** (merluza, jamón serrano, queso fresco de Burgos, tomate frito…): ver `docs/datos-alimentos.md`. Los menús se parecen a los españoles en la forma, no siempre en los ingredientes.
- **No hay recetas.** Un plato es una lista de alimentos y gramos («pechuga de pollo 150 g, arroz 70 g, calabacín 200 g, aceite 10 g»), no una receta con pasos.
- **Combinaciones raras.** Se eligen alimentos por papel, no platos: pueden salir combinaciones poco habituales (bebida de avena de postre en la cena, mejillones con edamame). No hay reglas de qué casa con qué.
- **Coste y tiempo** son una clasificación aproximada propia, sin precios ni tiempos reales.
- **Gramos de parte comestible.** La lista de la compra no suma desperdicios.
- **La comprobación de textos** no entiende frases: busca palabras. En las alergias busca palabras de grupo dentro de la frase y parte por «y», «o» y comas; un trozo que no reconoce bloquea el plan. No sabe nada de reactividad cruzada (LTP, polen, látex, anisakis): esos textos se bloquean y la pantalla manda preguntar al alergólogo. Para dar una alergia por reconocida se exige la palabra entera (apartado 16, R8).
- El plan **no se guarda**: se genera de cero cada vez que cambia el perfil, y la pantalla lo comprueba con `problemasDelPlan` antes de enseñarlo. Cuando se guarde, habrá que invalidarlo al cambiar alergias, dieta o gustos.
- **Los límites de frecuencia no cruzan de un plan al siguiente**: el día 1 de un bloque de cuatro semanas no ve los días 22 a 28 del bloque anterior. En el cambio de bloque podrían juntarse, en 7 días, hasta el doble de lo permitido.
- **R1 casi no se nota.** La proteína mínima por comida es un peso pequeño del ajuste; el desayuno depende de que haya proteína ligera (opcional en la plantilla). Para que se cumpla de verdad habría que hacer obligatoria la proteína del desayuno o subir su peso, y eso cambia la plantilla: queda para decidir con el revisor.
- **El sesgo de calorías persiste (R2).** Apuntar al objetivo solo sube la media de 0,983 a 0,986. Lo probable es que choquen las calorías de USDA con los macros del objetivo (calculados con 4-4-9): cuadrar proteína, grasa e hidratos deja las kcal algo por debajo. Sin verificar.
- **No aplicado de R2:** invertir la asimetría de las calorías con el objetivo de ganar músculo. `ObjetivoDiario` no lleva el tipo de objetivo y cambiar la tolerancia por objetivo es una decisión de salud que conviene ver con el revisor.
- **No aplicado: R6** (mínimo de proteína del día no inferior al mínimo del rango): el objetivo diario no trae el rango y el −5 % actual lo aprobó el revisor como aceptable. **R7** (nota sobre cuajo y clarificantes en quesos, vino y cerveza): ninguno entra en el generador salvo el queso cottage; queda para cuando haya registro de comidas.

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

Veredicto de estos 13 puntos: `docs/referencias.md`, apartado 17.

## 15. Cambios de la cuarta pasada del revisor (apartado 17 de `docs/referencias.md`)

| | Qué se ha hecho | Dónde |
|---|---|---|
| D1 | Una alergia escrita que no coincide con ningún alimento bloquea el plan. Pantalla «Revisa tus alergias» con «Corregir alergias» (cuestionario) y «No es un alimento»; la confirmación vive en memoria | `dietaDePerfil.ts`, `PantallaDieta.tsx` |
| D2 | Palabras de grupo nuevas, búsqueda dentro de la frase en las alergias, textos partidos por comas, «y», «o» y «/», melocotón y nectarina juntos, «legumbres» con cacahuete, soja y altramuz | `texto.ts`, `despensa.ts` |
| D3 | Por cada alergia, la lista de alimentos de los menús que quita. El plan se genera de cero en cada cambio del perfil y no se enseña si no pasa `problemasDelPlan`; cada cambio de alimento o de comida se vuelve a comprobar | `AlergiasDelPlan.tsx`, `dietaDePerfil.ts`, `PlanDeDieta.tsx` |
| D4 | Sin pez espada en el generador | `fichas.ts` |
| D5 | Fiambres y ahumados: una familia, 1 vez cada 7 días, peso 0,5 | `fichas.ts`, `frecuencias.ts` |
| D6 | Carne roja: 3 platos y 700 g en crudo cada 7 días | `frecuencias.ts`, `generador.ts` |
| D7 | Suelo de grasa con la fórmula del revisor | `tolerancia.ts` |
| D8 | Al menos 400 g de fruta y verdura al día, al generar y al cambiar | `generador.ts`, `cambios.ts`, `garantias.ts` |
| D9 | Sulfitos en mosto, cerveza y dátiles; apio en kétchup; leche y soja en pan de centeno, pan rallado y biscotes (que dejan de figurar como veganos, como el pan de molde) | `herramientas/alimentos/seleccion.txt`, `alimentos.json` regenerado |
| T1-T5 | Gramos en crudo y cocinar siempre lo de origen animal y la legumbre; etiqueta, trazas y cacahuete; B12 en dieta vegana y bebidas vegetales; textos del reajuste sin culpa; coste y tiempo aproximados | `textosDeDieta.ts` |
| R1 | Proteína mínima blanda por comida (0,25 g/kg, al menos 20 g) | `generador.ts`, `index.ts` |
| R2 | El ajuste apunta al objetivo, no al centro del margen (sin invertir la asimetría al ganar músculo) | `tolerancia.ts`, `generador.ts`, `cambios.ts` |
| R3 | Huevo como plato, 2 veces en 7 días, límite blando | `frecuencias.ts` |
| R4 | 2 platos de legumbre y 2 de pescado por semana del plan cuando la dieta lo permite; atún y bonito, 3 veces en 7 días | `frecuencias.ts`, `generador.ts` |
| R5 | `kcalMinimo` obligatorio | `tipos.ts` |
| R6, R7 | No aplicados (apartado 13) | — |

## 16. Cambios de la séptima pasada del revisor (apartado 20 de `docs/referencias.md`)

| | Qué se ha hecho | Dónde |
|---|---|---|
| Condición del visto bueno | Un plan con más de 2 platos de huevo en cualquier tramo de 7 días no se enseña: `dietaDePerfil` devuelve `plan-no-valido` con `fallo: 'poca-variedad'` si `problemasDeFrecuencia(dias, { incluirBlandos: true })` devuelve algo (función `reparosDelPlan`). La pantalla lo explica como «Faltan alimentos para un menú variado», no como un fallo de la app. Los cambios de alimento y de comida siguen la misma regla: en el motor, un cambio no deja ceder los límites blandos salvo que se pida con `blandosCeden`, así que el huevo no se ofrece como cambio si sería el tercero en 7 días, lo pida la pantalla o cualquier otro código (por ejemplo, una propuesta de la IA) | `dietaDePerfil.ts`, `PantallaDieta.tsx`, `PlanDeDieta.tsx`, `HojaCambiarAlimento.tsx`, `textosDeDieta.ts`, `cambios.ts` |
| D10 | Techo que no cede: como mucho 7 platos de huevo en 7 días seguidos (`MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS`; lo recomendado sigue en 2, `PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS`). El límite del huevo lleva `techoVeces`; el generador, las garantías (`problemasDelPlan`) y los cambios (`problemasDelCambio`) lo tratan como un límite duro. Si los límites de frecuencia dejan una comida sin alimentos en todos los intentos del día, el motivo es el nuevo `variedad-insuficiente` y la pantalla dice «Faltan alimentos para tu dieta» (antes habría dicho que las cifras no cuadraban) | `frecuencias.ts`, `generador.ts`, `tipos.ts`, `textosDeDieta.ts` |
| R8 | Para dar una alergia escrita por reconocida se exige la palabra entera, plurales aparte, en el nombre o el identificador (`reconoceTrozo`). «polen» ya no vale por «polenta», ni «nada» por «granada», ni «sol» por «girasol». Las palabras que solo dicen cómo viene el alimento («polvo», «piel», «crudo», «natural»…) no lo nombran: «polvo» no vale por «cacao en polvo». «polen» no se reconoce nunca, aunque la base tuviera un alimento con ese nombre: bloquea el plan como «LTP». Para excluir sigue valiendo el trozo de palabra (`coincide`), que quita de más. En lo que gusta y no gusta no cambia nada | `texto.ts`, `despensa.ts`, `textosDeDieta.ts` |
| S4 (apartado 19) | Los dos avisos de peso bajo dicen lo mismo que el cuestionario y el plan. El título y la derivación al profesional ya coincidían. Una prueba lee el código de esas pantallas y falla si las frases dejan de coincidir | `textosDeDieta.ts`, `textosDeDieta.test.ts` |

**Medido** con el motor, antes y después de D10 (platos de huevo: `huevo-crudo` como proteína de plato, contados aparte de `frecuencias.ts`):

| Conjunto | Planes | Con plan antes → después | Máximo de platos de huevo en 7 días antes → después |
|---|---|---|---|
| 65 perfiles habituales, semilla de la prueba | 65 | 65 → 65 | 2 → 2 |
| Los mismos con 3 semillas | 195 | 194 → 194 (el que falla es por cifras, `objetivo-no-cuadra`) | 2 → 2 |
| 80 combinaciones al azar, semilla de la prueba | 80 | 57 → 55 | 14 → 2 |
| Las mismas con 3 semillas | 240 | 174 → 168 | 14 → 2 |
| Otras 300 combinaciones al azar | 300 | 205 → 195 | 14 → 2 |
| 96 perfiles que empujan al huevo (sin carne ni pescado y sin legumbres o sin soja), 3 semillas | 288 | 265 → 32 | 14 → 2 |

- Todos los planes que se pierden tenían 14 platos de huevo por semana. En las combinaciones al azar son siempre vegetarianos que han puesto «legumbres» en lo que no les gusta (eso quita también la soja): el huevo es su única proteína de plato. Ningún otro plan cambia.
- No ha salido ningún plan con 3 a 7 platos, ni antes ni después. Con la base y las plantillas de hoy no puede salir: cada día lleva dos platos de proteína (14 por semana); si queda cualquier otra proteína sin límite, el huevo no pasa de 2, y si solo quedan huevo, carne roja (3) y atún o bonito (3), no se llega a 14. La comprobación de `dietaDePerfil` es, hoy, un cinturón de seguridad.
- La prueba de las 80 combinaciones exigía un 70 % con plan; ahora mide un 69 % (55 de 80) y exige un 65 %.

**Decidido sin el revisor, por prudencia:**

- La condición de los 2 platos se aplica también a los cambios que hace el usuario en la pantalla, no solo al plan generado: el visto bueno habla de «ningún plan».
- El texto de «Revisa tus alergias» nombra el polen junto a LTP, látex y anisakis y dice «puede afectar a varios alimentos» en lugar de «afecta»: no toda alergia al polen da problemas con alimentos.
- Los textos de «faltan alimentos» dan las cifras (2 y 7, leídas del motor) como algo que «la app admite», sin presentarlas como límites de salud.

**Queda abierto:**

- El aviso en pantalla para cuando el huevo salga de 3 a 7 veces (segunda parte de D10) no está hecho. Mientras no exista, esos planes no se enseñan; cuando exista, basta con poner a `true` `SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS` en `dietaDePerfil.ts`.
- Con `variedad-insuficiente` la pantalla no dice qué restricción lo provoca: habría que generar un plan por cada una.
- Lo apartado por coste o por tiempo de cocina (por ejemplo, las legumbres secas con menos de 45 minutos) no vuelve cuando lo preferido choca con un límite de frecuencia: el resultado es «faltan alimentos», que es el lado prudente, aunque con más tiempo de cocina habría plan.
- D11 (los límites de 7 días no cruzan de un bloque al siguiente), R9 (suelo de grasa con 0,5 g/kg) y R10 (texto sobre un marisco concreto) siguen sin hacer.
- Los textos nuevos (`TEXTO_PLAN_POCO_VARIADO`, `variedad-insuficiente`, el polen en «Revisa tus alergias») están sin validar por el redactor ni por el revisor científico, y nada se ha visto en pantalla.
