# Base de alimentos incluida en la app

Documento del desarrollador de datos. Explica de dónde sale cada cifra de la base de alimentos, qué es dato copiado y qué es clasificación nuestra, cómo se regenera y qué límites tiene.

Estado: primera versión, 28 de noviembre de 2026. **Pendiente de revisión científica** (raciones, dietas y alérgenos) y de anotar la fuente en `docs/licencias.md` (lo hace el director de proyecto; este encargo no toca ese archivo).

## Resumen

- 491 alimentos básicos, en `src/datos/alimentos/alimentos.json` (171 791 bytes; tope fijado: 300 000).
- Todas las cifras nutricionales (kcal, proteína, grasa, carbohidratos y fibra por 100 g) están **copiadas** de USDA FoodData Central, con sus decimales. No hay ninguna cifra inventada, estimada ni redondeada.
- Categoría, estado, nombre en español, raciones, dietas compatibles y alérgenos son **clasificación de este proyecto**, no datos de USDA.
- Son datos de Estados Unidos. Sirven bien para alimentos básicos, pero no son idénticos a los españoles (ver "Limitaciones").

| Categoría | Alimentos |
|---|---|
| Verduras y hortalizas | 92 |
| Patatas y tubérculos | 9 |
| Frutas | 46 |
| Legumbres (incluye tofu, tempeh, hummus y miso) | 30 |
| Cereales, pasta y pan | 53 |
| Carnes (incluye fiambres básicos) | 68 |
| Pescados y mariscos | 45 |
| Huevos | 9 |
| Lácteos | 35 |
| Frutos secos y semillas | 29 |
| Aceites y grasas | 12 |
| Despensa | 43 |
| Bebidas | 20 |

## De dónde sale cada cosa

| Qué | De dónde |
|---|---|
| `kcal`, `proteinaG`, `grasaG`, `carbohidratosG`, `fibraG` | Copiados de USDA FoodData Central |
| `origen.fdcId`, `origen.conjunto` | Número del alimento en USDA y conjunto de datos del que sale |
| `id`, `nombre` | Nuestros: identificador estable y nombre en español de España |
| `categoria`, `estado` | Clasificación nuestra, leyendo la descripción de USDA (raw, cooked, canned…) |
| `raciones` | Clasificación nuestra: raciones caseras habituales en España. No son las porciones de USDA |
| `dietas` | Clasificación nuestra |
| `alergenos` | Clasificación nuestra, prudente |

### Conjuntos de datos usados

Los dos archivos están en `datos-crudos/` (fuera del repositorio, descargados con permiso del propietario):

- **SR Legacy**, publicación de abril de 2018: `datos-crudos/usda-sr-legacy/FoodData_Central_sr_legacy_food_json_2018-04.json`. De aquí salen 483 de los 491 alimentos. Es un conjunto cerrado (ya no se actualiza) pero completo y homogéneo.
- **Foundation Foods**, publicación del 24 de abril de 2025: `datos-crudos/usda-foundation/FoodData_Central_foundation_food_json_2025-04-24.json`. De aquí salen 8 alimentos, elegidos porque no están en SR Legacy o porque encajan mejor con España: harina de trigo, harina integral y harina de arroz **sin enriquecer**, cebolla morada, tomate cherry, aceitunas rellenas de pimiento, setas de cardo y bebida de avena.

Foundation Foods se usa poco a propósito: a muchos de sus alimentos les falta la energía, la grasa total o la fibra, o traen carbohidratos negativos (se calculan por diferencia). Mezclarlo más habría obligado a completar datos, y eso está prohibido.

### Nutrientes que se copian

| Campo | Nutriente de USDA (número) | Nota |
|---|---|---|
| `kcal` | Energy (1008) | Si un alimento de Foundation no lo trae, se usa "Energy (Atwater General Factors)" (2047). Ocurre en 2 alimentos: setas de cardo y bebida de avena |
| `proteinaG` | Protein (1003) | |
| `grasaG` | Total lipid (fat) (1004) | |
| `carbohidratosG` | Carbohydrate, by difference (1005) | Incluye la fibra |
| `fibraG` | Fiber, total dietary (1079) | Opcional: 7 alimentos no la traen y el campo se omite. No se usa el nutriente 2033 (otro método de análisis, cifras no comparables) |

Si a un alimento de la selección le falta energía, proteína, grasa o carbohidratos, o trae un valor negativo, el guion se detiene y lo dice. No se rellena nada.

**Importante para quien sume menús:** las `kcal` de la fuente no son exactamente 4 × proteína + 4 × carbohidratos + 9 × grasa. USDA aplica factores propios de cada alimento, y el alcohol y el ácido acético aportan energía sin ser macros. El motor debe sumar el campo `kcal`, no recalcularlo. La base no trae los gramos de alcohol.

## Condiciones de uso de USDA FoodData Central

Leído el 27 de noviembre de 2026 en la página oficial <https://fdc.nal.usda.gov/api-guide/>, apartado "Licensing". La lectura se hizo con una herramienta automática que devolvió el apartado en fragmentos literales; son estos:

- "USDA FoodData Central data are in the public domain and they are not copyrighted."
- "They are published under CC0 1.0 Universal (CC0 1.0)"
- "No permission is needed for their use, but we request that users list FoodData Central as the source of the data"
- "when possible, notify us of the product that uses the data"
- Cita sugerida: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov."

Lo que significa para la app: se pueden incluir y redistribuir sin pedir permiso; USDA pide (no obliga) que se cite la fuente. Propuesta: citarla en `docs/licencias.md` y en la pantalla de créditos de la app.

Lo que **no** se ha podido comprobar:

- Las páginas <https://fdc.nal.usda.gov/download-datasets/> y <https://fdc.nal.usda.gov/faq/> también se consultaron y no contienen texto de licencia; la única fuente es el apartado citado.
- No se ha abierto la página con un navegador ni se ha leído el texto legal completo de CC0 1.0. Conviene que una persona abra el enlace y confirme las frases antes de dar la licencia por anotada.
- La página de descargas indica que hay una publicación de Foundation Foods más reciente (10/2026) que la descargada (04/2025). No afecta a la licencia, pero sí a lo actuales que son esos 8 alimentos.

## Criterios de selección

1. Alimentos básicos y habituales en la compra en España, sin procesar o poco procesados.
2. Fuera marcas y platos preparados estadounidenses. De los procesados solo entra lo imprescindible de despensa (pan, pasta, conservas básicas, fiambres comunes, chocolate, salsas básicas).
3. Cada alimento importante aparece en los estados en que se pesa de verdad: crudo o en seco y cocinado (arroz, pasta, legumbres, carnes, pescados, verduras), y en conserva cuando es habitual.
4. Para las descripciones de USDA con varias variantes se elige la genérica ("all grades", "all commercial varieties", "mixed species") y la versión sin sal.
5. Si el alimento de USDA no se parece lo bastante al español, **queda fuera** (ver "Alimentos que faltan").
6. Un alimento de USDA no se usa dos veces.

## Estados

`crudo`, `seco` (grano, legumbre, pasta o harina sin cocer), `cocido` (hervido, al vapor o guisado), `asado` (horno; en pescados es el "dry heat" de USDA, que incluye horno y plancha sin grasa), `plancha`, `frito`, `tostado`, `conserva`, `congelado`, `curado`, `ahumado`, `desecado` y `listo` (tal cual se compra: pan, lácteos, aceites, bebidas).

El nombre no repite el estado; para mostrarlo junto se usa `nombreConEstado()` ("Arroz integral (cocido)").

## Raciones, dietas y alérgenos: clasificación nuestra

**Nada de esto viene de USDA.** Lo ha clasificado el desarrollador de datos y debe revisarlo el revisor científico antes de que la app lo use para decidir qué puede comer alguien.

### Raciones

Una o dos por alimento, en gramos de parte comestible y en el estado del alimento. Orientativas, pensadas para registrar rápido ("1 yogur = 125 g", "1 cucharada sopera de aceite = 10 g", "1 ración de legumbre en seco = 70 g"). No tienen fuente documentada: están pendientes de contraste con una guía de raciones reconocida.

### Dietas

Cada alimento lleva la lista de dietas que lo admiten. En la selección se escribe solo la más estricta y las demás se deducen (vegana implica las cuatro). Reglas:

- Carnes, caldos de carne, manteca de cerdo y gelatina: solo omnívora.
- Pescados y mariscos: omnívora y pescetariana.
- Huevos, lácteos, miel y lo que los lleve o pueda llevarlos: hasta vegetariana.
- Lo demás: vegana.

### Alérgenos

De la lista de 14 del Reglamento (UE) 1169/2011 (`ALERGENOS` en `src/datos/perfil.ts`). Criterio prudente: **ante la duda se declara**, y si se declara leche o huevo el alimento deja de figurar como vegano, para no contradecirse. Esto hace que algunos alimentos aparezcan como no aptos cuando muchas marcas sí lo serían; la etiqueta del producto manda siempre.

- La avena se declara como gluten (figura entre los cereales con gluten del Reglamento).
- Los sulfitos se declaran cuando USDA dice "sulfured" o cuando es habitual añadirlos en España.

### Casos dudosos para el revisor científico

Hay 72 alimentos marcados con "DUDOSO" en la columna `nota` de `herramientas/alimentos/seleccion.txt` (y en `correspondencias.tsv`), cada uno con su motivo. Agrupados:

| Grupo | Qué se ha hecho | Duda |
|---|---|---|
| Pan de molde blanco e integral, pan multicereales, galletas María | Se declaran leche y soja (y sésamo en el multicereales); figuran como vegetarianos, no veganos | Muchas marcas no los llevan |
| Pan de centeno, pan rallado, biscotes | Solo gluten | Algunas marcas llevan leche o soja |
| Chocolate negro (dos) | Leche y soja declaradas; vegetariano | Muchos no llevan leche y serían veganos |
| Margarina | Leche y soja declaradas; vegetariana | Muchas son 100 % vegetales |
| Fiambres (jamón cocido, pavo, salami, mortadela, salchicha Frankfurt) | Leche y soja declaradas (y mostaza en la Frankfurt) | Depende de la marca |
| Salchicha fresca, gambas y langostinos | Sulfitos declarados | No siempre |
| Pasas, ciruelas pasas, higos secos, tomate seco, pepinillos, alcaparras, mostaza, vinagre de manzana | Sulfitos declarados | No siempre |
| Dátiles, mosto, cerveza | Sulfitos **no** declarados | Algunos los llevan |
| Piñones y castañas | Frutos secos declarados | No figuran en la lista del Reglamento |
| Coco (fresco, rallado, leche de coco) | Frutos secos **no** declarados | No figura en la lista del Reglamento, pero hay quien lo evita |
| Brotes de soja y judía mungo ("soja verde") | Soja **no** declarada | Son judía mungo, no soja; el nombre confunde |
| Miso | Gluten declarado | Solo lo lleva el de cebada |
| Caldos, curry, mayonesa, huevo revuelto, calamar frito, palitos de surimi | Se declaran apio, mostaza, leche, gluten, etc. según el caso | Depende de la receta o la marca |
| Kétchup | Apio **no** declarado | Algunas marcas llevan extracto de apio |
| Atún en aceite | Soja **no** declarada | El aceite de la conserva de USDA suele ser de soja (refinado, exento) |
| Quesos, sobre todo parmesano, y pesto | Figuran como vegetarianos | Muchos quesos llevan cuajo animal; el parmesano auténtico, siempre |
| Vino y cerveza | Figuran como veganos | Algunos se clarifican con productos animales |
| Destilados | Gluten **no** declarado | Los de cereal se consideran sin gluten tras destilar |
| Aceitunas rellenas | Son las de pimiento | Las de anchoa (más habituales en España) llevan pescado y **no** son este alimento |

Dudas sobre las cifras, no sobre la clasificación (también marcadas): tofu firme, yogur griego, yogures semidesnatado y desnatado, mozzarella, salmón ahumado, filete de ternera, cordero y pimiento rojo en conserva. Ver "Limitaciones".

## Limitaciones conocidas

- **Son datos de Estados Unidos.** Variedades, razas, cortes y recetas difieren de los españoles:
  - Vacuno: USDA analiza vacuno adulto; la "ternera" española es un animal más joven y, en general, más magro. Los cortes no coinciden exactamente (tapa ≈ *top round*, entrecot ≈ *rib eye*).
  - Cordero: el de EE. UU. es más grande y graso que el lechal o el recental.
  - Lácteos: la semidesnatada de USDA tiene 2 % de grasa (la española, 1,5-1,8 %); los yogures desnatados llevan sólidos lácteos añadidos; el yogur griego de USDA es colado (5 % de grasa) y el "griego" español suele llevar nata (unos 10 %); la mozzarella es más seca y grasa que la fresca.
  - Pescados: el salmón ahumado es de salmón real del Pacífico; "lenguado" agrupa varios peces planos; el cangrejo es cangrejo azul.
  - Tofu: varía muchísimo entre marcas.
- **Enriquecimientos.** En EE. UU. se enriquecen con vitaminas y hierro la pasta, la sémola, parte del arroz y la leche (vitaminas A y D). No cambia las calorías ni los macros, que es lo único que guarda la base; por eso para harinas y arroz largo se han elegido las versiones sin enriquecer cuando existían.
- **Carbohidratos por diferencia.** Incluyen la fibra. La base no distingue azúcares ni almidón.
- **Sin micronutrientes, sin sal, sin alcohol.** Solo kcal, macros y fibra.
- **Cocinados.** Los estados cocinados son sin sal y, salvo que el nombre lo diga (huevo frito, tortilla francesa, calamar frito), sin grasa añadida. El aceite de cocinar se registra aparte.
- **SR Legacy es de 2018** y no se actualizará.

### Alimentos importantes en España que faltan

No están en los datos de USDA, o lo que hay no se parece lo bastante:

- **Pescados:** merluza, lubina, dorada, sardina fresca, bonito fresco, gallo, berberechos. ("Whiting" de USDA es de la familia del bacalao, no merluza; "sea bass" es otra especie.)
- **Embutidos y curados:** jamón serrano e ibérico, chorizo curado (el "chorizo" de USDA es el fresco mexicano), lomo embuchado, fuet, salchichón, morcilla, cecina.
- **Lácteos:** queso manchego, queso fresco tipo Burgos (el "queso fresco" de USDA es mexicano y mucho más graso), queso fresco batido, cuajada, kéfir (solo de marca).
- **Legumbres y derivados:** lentejas en conserva, soja texturizada, seitán.
- **Conservas y despensa:** tomate frito, espárragos blancos en conserva (el dato de USDA es de espárrago verde), corazones de alcachofa en conserva, pimientos del piquillo (hay un pimiento rojo en conserva aproximado), mejillones en escabeche.
- **Cereales:** copos de maíz y muesli (solo de marca), arroz basmati y bomba.
- **Otros:** proteína de suero en polvo (el dato de USDA no se parece a los productos actuales).

Estos huecos son el motivo para estudiar BEDCA y para que el escáner con Open Food Facts cubra los productos envasados.

## Cómo regenerar la base

Hace falta Node.js (sin instalar nada más) y los dos JSON en `datos-crudos/`.

```
node herramientas/alimentos/generar.mjs
```

Escribe `src/datos/alimentos/alimentos.json` y `herramientas/alimentos/correspondencias.tsv`. Con los mismos datos de partida y la misma selección el resultado es idéntico byte a byte (no incluye fechas). `node herramientas/alimentos/generar.mjs --comprobar` no escribe nada y falla si lo que hay en disco no coincide.

Para añadir o cambiar un alimento se edita `herramientas/alimentos/seleccion.txt` (una línea por alimento; el formato está explicado al principio del archivo), se ejecuta el guion y se pasan las pruebas. `correspondencias.tsv` es la tabla de revisión: enseña, para cada alimento de la app, la descripción original de USDA y las cifras copiadas. Se abre con una hoja de cálculo.

Los identificadores (`id`) no se cambian una vez publicados: los menús y registros guardados los usarán.

## Pruebas

En `src/datos/alimentos/`, con Vitest (`npm test`):

- `alimentos.test.ts`: el archivo entero cumple el esquema; el esquema rechaza campos desconocidos y cifras imposibles; al menos 350 alimentos y todas las categorías; peso menor de 300 KB; sin identificadores, alimentos de USDA ni nombre-estado repetidos; ningún valor ausente o negativo; macros que no suman más de 100 g; fibra no mayor que los carbohidratos; ocho alimentos comparados con cifras copiadas a mano de USDA; coherencia entre kcal y macros con margen del 15 % o 10 kcal y 26 excepciones justificadas una a una (alcohol, ácido acético y factores propios de USDA para alimentos con mucha fibra o ácidos); dietas encadenadas; veganos sin alérgenos de origen animal; vegetarianos sin pescado ni marisco; carnes, pescados, lácteos y huevos con la dieta y el alérgeno que les toca; y una red por nombre (si se llama "pan", declara gluten).
- `base.test.ts`: carga del catálogo, rechazo de datos inválidos o repetidos, y la búsqueda (mayúsculas, tildes, ñ, plurales, varias palabras, estado, filtros por categoría, dieta y alérgenos, límite).

## Antes de usar BEDCA y Open Food Facts

No se ha descargado nada de ninguna de las dos. Esto es lo que hay que comprobar, leyendo sus páginas oficiales, antes de incluir o consultar sus datos:

**BEDCA** (Base de Datos Española de Composición de Alimentos, <https://www.bedca.net>):

- Si las condiciones de uso permiten **copiar una selección y redistribuirla dentro de una app pública** (el repositorio es público en GitHub), o solo la consulta en su web. Que la consulta sea gratuita no significa que la licencia sea libre.
- Si exige registro, autorización previa o una cita concreta, y si prohíbe el uso comercial o las obras derivadas.
- Quién es el titular de los derechos (la red BEDCA y la AESAN) y si hay una licencia escrita con nombre (por ejemplo, Creative Commons) o solo un aviso legal.
- Si no hay una licencia clara que permita redistribuir, **no se incluye** (regla 4 de `CLAUDE.md`) y se avisa al propietario. En ese caso los huecos españoles se quedan como están o se cubren con el escáner.

**Open Food Facts** (<https://world.openfoodfacts.org>):

- La licencia de la base de datos (se anuncia como Open Database License, ODbL) y la de los contenidos individuales: qué obliga a **atribuir** y qué implica la cláusula de **compartir igual** si la app guardara o redistribuyera datos derivados. Consultar un producto en línea al escanear no es lo mismo que incluir una copia.
- La licencia de las **fotos** de productos, que es distinta de la de los datos, por si la app las muestra.
- Las condiciones de uso de la API: identificación de la app en las peticiones, límites de frecuencia y qué piden a las apps que la usan.
- Privacidad: al escáner solo debe salir el código de barras, nunca datos del usuario.
- Calidad: son datos aportados por voluntarios. Todo lo que llegue se valida con un esquema antes de guardarse y las cifras se marcan como "de la etiqueta, sin verificar".
