# Motor de progreso

Documento del arquitecto. Explica cómo saca el motor la tendencia del peso, cómo prepara la revisión semanal, cómo mide el cumplimiento y las rachas, qué hace con las medidas corporales y con los imprevistos de la dieta, y qué le da a la pantalla Hoy. Código en `src/motor/progreso/`.

Estado: segunda versión, 12 de diciembre de 2026 (Fase 4), solo lógica y sin pantallas. El revisor científico lo revisó en su novena pasada (`docs/referencias.md`, apartado 22) y pidió los cambios P1 a P9 y las recomendaciones RP1 a RP5. **Están aplicados en el código, con pruebas** (apartado 14 de este documento). La revisión semanal puede enseñarse ya (el revisor lo condicionaba a P1, P2, P3 y P5 con pruebas que reprodujeran sus casos); los textos de los avisos están en `src/motor/progreso/textos.ts` y el revisor debe leerlos cuando existan en pantalla. Lo escrito en los apartados 1 a 13 es la primera versión, con notas donde ha cambiado; la lista del apartado 12 ya tiene respuesta en el apartado 22 de las referencias.

## En pocas palabras

1. **Peso.** Un pesaje suelto no dice nada: el peso sube y baja de un día a otro por el agua, la sal o la hora. La tendencia se saca con una recta robusta sobre las últimas cuatro semanas, que un día raro no mueve. El ritmo real es la pendiente de esa recta, en kilos y en % del peso por semana. Solo se opina con cinco días de pesaje repartidos en al menos dos semanas y con un pesaje de esta semana; si falta algo, se dice cuánto.
2. **Revisión semanal.** Con el peso de tendencia se vuelve a pedir el plan a `calcularPlanBase`, y solo a él; sus paradas por IMC (18,5 y 16) se comprueban con el menor entre la tendencia y la mediana de la última semana, y no se deshacen solas. Si se pierde o se gana más deprisa que el máximo admitido, se avisa; con 21 días de pesajes, además, se afloja. Si no se avanza, **no se aprieta**: lo único que la revisión puede hacer es deshacer un afloje anterior, sin pasar nunca del ritmo del perfil. Con una pérdida de peso no buscada no baja las calorías, y un cambio de menos de 50 kcal no se propone. No mira lo comido ni la fecha deseada: no compensa. Es una propuesta con su antes, su después y su motivo; los avisos van aparte.
3. **Cumplimiento.** Porcentajes del día frente al objetivo (calorías, macros, agua, sesión) y resumen de la semana. Un día solo se juzga si su registro está completo. La semana no lleva ninguna cuenta de calorías que pasen de un día a otro.
4. **Rachas.** Días seguidos con registro y semanas seguidas con las sesiones hechas. Un día en blanco aislado no rompe la racha (como mucho uno cada siete días); el día en curso nunca rompe nada. El motor da números, no mensajes.
5. **Medidas.** Cambio de cintura, cadera, pecho, brazo y muslo entre dos fechas, con un filtro de erratas. No se clasifica ninguna medida como buena o mala.
6. **Vida real en la dieta.** Tras una comida fuera o una comida saltada, dice cuánto conviene que sume lo que queda del día (entre el 60 % y el 140 % de lo previsto) y cómo acabará. Lo que sobra o falta se queda en ese día.
7. **Hoy.** Una función junta lo que la pantalla debe enseñar: siguiente comida, sesión o descanso, agua que falta, vigencia del objetivo y si toca revisión, pesarse o copia de seguridad.
8. **Plan que rige y pesaje.** `planQueRige` dice qué plan enseñar hoy: el de siempre, o el de mantener tras una parada por IMC o tras 28 días sin pesarse perdiendo peso. A los 14 días sin pesaje hay aviso fijo.
9. **Textos de seguridad.** Los avisos tienen su texto, literal del revisor, en `textos.ts`.

El motor es código puro: no lee el reloj, no usa azar, no toca la red ni el almacenamiento y no importa nada de `src/datos/`. Las fechas (`AAAA-MM-DD`) y lo registrado entran como datos, con tipos propios.

## Qué viene de fuentes y qué es criterio propio

| Qué | De dónde |
|---|---|
| Todo recálculo pasa por `calcularPlanBase` | Revisor, `docs/referencias.md`, apartado 15 (N2) y apartado 19 (F3) |
| Perder más del máximo dos semanas seguidas: comer más | Revisor, apartado 15 (N3) y apartado 19 (F1). El máximo es el de `ritmoMaximoPct` (apartado 5: Helms 2014, Garthe 2011; cambio C2) |
| Con salud delicada o 65 años o más, el máximo es el ritmo recomendado | Revisor, apartados 15 y 16 (N4). Mismo criterio que `evaluarPlazo` |
| Paradas por IMC 18,5 y 16 | OMS, apartado 11. Las aplica `calcularPlanBase`, no este motor |
| Mínimos de 1200 y 1500 kcal | Apartado 6. Los aplica `calcularPlanBase` |
| Día reajustado sin culpa y sin compensar al día siguiente; bajo el mínimo, comer algo más | Revisor, apartado 17 (T4) |
| Margen de cumplimiento del 10 % | Es el error del gasto estimado, apartados 1 y 16 (T5). Usarlo como margen de cumplimiento es **criterio propio** |
| Avisos de vigencia del objetivo | `vigenciaDelObjetivo`, apartado 19 (F2 y F4) |
| Lo pendiente del día entre el 60 % y el 140 % | Los mismos límites del motor de dietas; el revisor los dejó «sin fuente leída; criterio de prudencia» (apartado 17) |
| Recta robusta de Theil-Sen | Theil (1950) y Sen (1968), **sin verificar** (citadas de memoria; no leídas) |
| Ventana de 28 días, 5 pesajes, 14 días, pesaje de menos de 7 días | **Criterio propio.** Los 14 días se han hecho coincidir con las «dos semanas seguidas» de N3 |
| Umbrales de «según lo previsto», «sin avance» y «estable» | **Criterio propio** |
| Fórmula del afloje y suelo del 0,05 % | **Criterio propio** |
| Reglas de las rachas | **Criterio propio** |
| Rangos de las medidas y margen de la cinta (1 cm) | **Criterio propio** (filtro de erratas) |
| Avisos semanales (4 días sin cumplir, 2 días bajo el mínimo) | **Criterio propio** |
| Revisión cada 7 días | Encargo del propietario («revisión semanal») |
| Paradas con el menor entre tendencia y mediana de 7 días; 21 días para cambiar el plan; corte de 1,5 × con ritmo prudente; pérdida no buscada (0,25 % semanal y 5 % en 6 meses); parada que no se deshace; 14 y 28 días sin pesaje; avisos aparte; 50 kcal | Revisor, apartado 22 (P1 a P9, RP1). Los cortes (21 días, 1,5 ×, 14 y 28 días, 50 kcal) son criterio del revisor, sin fuente. El 5 % sale de Gaddey y Holder 2021 [C], definido para mayores de 65 |

## Piezas del código

| Archivo | Qué hace |
|---|---|
| `tipos.ts` | Tipos propios de lo registrado (`DiaRegistrado`, `ComidaDelDia`, `Cantidades`, `ObjetivoDelDia`) |
| `fechas.ts` | Fechas: reutiliza las del motor de entrenamiento y añade la semana de lunes a domingo |
| `estadistica.ts` | Mediana y recta robusta |
| `peso.ts` | Pesajes por día, tendencia, peso para las paradas (P1), ritmo real, corte del ritmo excesivo (P3) y comparación con el previsto |
| `revision.ts` | Revisión semanal y entrada del plan vigente |
| `salvaguardas.ts` | Parada por IMC que no se deshace (P6), pérdida no buscada acumulada (P4) y estado del pesaje (P7) |
| `vigente.ts` | `planQueRige`: el plan que deben enseñar las pantallas (P1, P6, P7) |
| `textos.ts` | Textos de los avisos de seguridad del revisor, con un identificador cada uno |
| `cumplimiento.ts` | Cumplimiento del día y resumen de la semana |
| `rachas.ts` | Rachas de registro y de semanas |
| `medidas.ts` | Validación y cambio de medidas |
| `vidaReal.ts` | Día tras un imprevisto de la dieta |
| `hoy.ts` | Lo que enseña la pantalla Hoy |
| `index.ts` | Punto de entrada |

Importa de `src/motor/`: `plan.ts`, `objetivo.ts`, `plazo.ts`, `validacion.ts`, `tipos.ts` y `entreno/fechas.ts`. No importa nada del motor de dietas (solo las pruebas: una compara dos constantes y otra usa su azar con semilla para simular el vaivén del peso).

## 1. Reglas de fondo

- **Ninguna cifra del plan nace aquí.** Calorías, macros y agua salen siempre de `calcularPlanBase`. Este motor solo decide dos datos de su entrada: el peso (el de tendencia) y el ritmo pedido (el del perfil o uno más flojo). Una prueba comprueba, en 576 combinaciones, que el plan propuesto es exactamente el que devuelve `calcularPlanBase` con la entrada que se entrega.
- **Ante la duda, el lado de comer más.** Un falso aviso de «demasiado rápido» sube las calorías; un falso «sin avance» no cambia nada. Ningún error de medida puede bajar las calorías por debajo de lo que el perfil ya pedía.
- **Sin deudas.** Ninguna función recibe lo que sobró o faltó otro día, ni devuelve nada para el día siguiente.
- **Sin mensajes.** El motor devuelve estados y avisos con nombre (`'sin-avance'`, `'varios-dias-sin-cumplir'`…). Los textos son del redactor y deben ser sin reproches.
- **Datos imposibles.** Una fecha que no existe lanza `RangeError`, como en `plazo.ts`. Los pesajes y medidas fuera de rango no rompen nada: se apartan y se devuelven en `descartados` para poder avisar.

## 2. Peso: tendencia y ritmo (`peso.ts`, `estadistica.ts`)

### Preparación

`pesosPorDia` ordena los pesajes y deja uno por día (la media, si hay varios). Aparta los que tienen una fecha que no existe, una fecha posterior a hoy o un peso fuera de los límites del motor (35-300 kg, `LIMITES.pesoKg`).

### Tendencia

Para cada día con pesaje se miran los pesajes de los 28 días anteriores (incluido el de hace 28, para que quien se pesa una vez por semana tenga cinco):

- Si hay **al menos 5 días de pesaje** y **al menos 14 días** entre el primero y el último, la tendencia es el valor de la recta robusta en ese día (`metodo: 'recta'`). No se extrapola: se lee en el último pesaje, no en «hoy».
- Si no, es la **mediana de los pesajes de los últimos 7 días** (`metodo: 'mediana'`); con un solo pesaje, ese pesaje.

La recta robusta (Theil-Sen) toma como pendiente la mediana de las pendientes de todos los pares de pesajes, y como altura la mediana de lo que le falta a cada pesaje para estar en la recta. Frente a otras opciones:

- La media móvil exponencial, habitual en las aplicaciones de peso, va con retraso cuando el peso baja de forma sostenida (marca más peso del real). Para la parada de IMC 18,5 ese retraso juega en contra: por eso no se usa.
- La recta de mínimos cuadrados no tiene retraso, pero un solo pesaje raro al final la tuerce.

Cada punto de la serie se calcula solo con lo que se sabía hasta ese día, así que el gráfico no cambia hacia atrás al añadir pesajes.

### Ritmo real

`ritmoDePeso(pesajes, hoy, { desde })` da la pendiente de la recta sobre los pesajes de los últimos 28 días, en kg por semana y en % del peso de tendencia por semana (negativo si se baja). Condiciones para opinar:

| Condición | Valor | Si no se cumple |
|---|---|---|
| Último pesaje reciente | 7 días o menos | `sin-pesaje-reciente` |
| Días distintos con pesaje | 5 o más | `faltan-datos`, con cuántos pesajes faltan |
| Días entre el primero y el último | 14 o más | `faltan-datos`, con cuántos días faltan |

Con 14 días ya se opina (avisos), pero el plan solo cambia por el ritmo con **21 días** entre el primer pesaje y el último (P2, apartado 14).

`desde` es el día desde el que rige el ritmo del plan actual (el día en que se fijó el objetivo o el de la última revisión que cambió el ritmo). Los pesajes anteriores no cuentan: son de otro plan. Sin esto, una revisión que afloja volvería a aflojar la semana siguiente con los mismos pesajes.

### Comparación con el ritmo previsto

`compararRitmo` clasifica el ritmo real (visto en el sentido del objetivo: perder al perder, ganar al ganar):

| Estado | Cuándo |
|---|---|
| `por-encima-del-maximo` | Más que el corte de `umbralDeRitmoExcesivoPct`: el máximo general (el menor entre el 1 % y 1 kg por semana al perder, el 0,5 % al ganar) y, con ritmo prudente, una vez y media el recomendado (0,75 % al perder, 0,375 % al ganar) sin pasar del general (P3). Justo en el corte no lo supera |
| `en-sentido-contrario` | Más de un 0,1 % por semana hacia el lado contrario |
| `segun-lo-previsto` | Entre la mitad y una vez y media del previsto |
| `mas-rapido-de-lo-previsto` | Por encima de eso, sin pasar del máximo |
| `sin-avance` | Hasta un 0,1 % por semana en cualquier sentido |
| `mas-lento-de-lo-previsto` | Entre el 0,1 % y la mitad del previsto |
| `estable`, `bajando`, `subiendo` | Solo al mantener: estable hasta un 0,25 % por semana |

El margen de «según lo previsto» es ancho a propósito: el ritmo del plan es orientativo (apartado 4 de las referencias: la regla de 7700 kcal no predice el peso) y la medida tiene ruido (apartado 10 de este documento).

## 3. Revisión semanal (`revision.ts`)

### Entrada y salida

```ts
revisionSemanal({ hoy, base, ajuste?, pesajes, inicioDelObjetivo?, avisosAnteriores? })
```

- `base`: la entrada de `calcularPlanBase` tal como la prepara hoy `planDePerfil` (edad de hoy, peso del perfil y ritmo fijado el día del cuestionario).
- `ajuste`: lo guardado de la última revisión aceptada (`AjusteDeRevision`: fecha, peso, y el ritmo pedido y su fecha solo si alguna revisión aflojó).
- `avisosAnteriores`: los identificadores de los avisos de la revisión anterior, aceptada o rechazada (P9).
- Devuelve siempre `avisos` **aparte de la propuesta** (P9), y además `{ ok: true, revision }` con `antes`, `despues`, `motivo`, `planSigueIgual`, `cambios`, `hayCambios`, `entradaDespues` y el `ajuste` que hay que guardar si el usuario acepta; o `{ ok: false, motivo }`.

`entradaVigente(base, ajuste)` da la entrada del plan vigente. Para enseñar el plan del día, las pantallas deben usar `planQueRige` (apartado 14), que parte de ella y aplica P1, P6 y P7.

### Pasos

1. **Peso.** Tendencia en el último pesaje, redondeada a 100 g. Si no hay un pesaje de los últimos 7 días: `sin-pesaje-reciente` (primero hay que pesarse). Un solo pesaje reciente basta para recalcular: es lo mismo que el cuestionario, que también parte de un único peso.
2. **Paradas.** Se pide a `calcularPlanBase` el plan del perfil con el **peso para las paradas**: el menor entre la tendencia y la mediana de los pesajes de los últimos 7 días (P1). Si no da plan, o si ya saltó una parada por IMC desde que se fijó el objetivo de perder (P6), la revisión devuelve `parada-de-seguridad` con el motivo (`perder-con-peso-bajo`, `peso-muy-bajo`, `peso-deseado-bajo`, `requiere-profesional`), el día desde el que rige, el plan anterior y, si existe, el plan de **mantener** que sí se puede ofrecer, calculado con la tendencia. El plan vigente deja de valer.
3. **Peso deseado alcanzado.** Si la tendencia ha llegado al peso deseado, propone el plan de mantener (`objetivo-alcanzado`). Responde a F2: hoy la app no sabía si se había llegado.
4. **Ritmo.** Si hay datos para opinar, se compara con el ritmo del perfil y se decide (el plan solo cambia por el ritmo con 21 días de datos, P2):

| Situación | Qué hace | Motivo y avisos |
|---|---|---|
| Por encima del máximo, con 21 días o más | Afloja: pide un ritmo más bajo | `ritmo-por-encima-del-maximo` |
| Por encima del máximo, con 14 a 20 días | Nada: solo actualiza el peso | aviso `ritmo-rapido-por-confirmar` (P2) |
| Por encima del máximo y ya en el suelo, o sin déficit posible | No puede aflojar más | aviso `sin-margen-para-aflojar`; si la revisión anterior también lo tuvo, `repetido: true` y texto de consulta (P9) |
| Más lento, parado o en sentido contrario, **con un afloje anterior** y 21 días | Deshace el afloje en lo que falte, sin pasar del ritmo del perfil | `ritmo-recuperado` |
| Parado o en sentido contrario, sin afloje (o con menos de 21 días) | Nada: solo actualiza el peso | aviso `sin-avance` |
| Más lento, sin afloje | Nada: solo actualiza el peso | — |
| Según lo previsto o más rápido sin pasar del máximo | Solo actualiza el peso (y mantiene el afloje que hubiera) | — |
| Al mantener o al ganar, se pierde más de un 0,25 % por semana | No baja las calorías (P5) | aviso `perdida-no-buscada` |
| Al mantener o al ganar, un 5 % o más perdido en unos 6 meses | No baja las calorías (P5) | aviso `perdida-no-buscada-acumulada` (P4) |

5. **Plan que sigue igual.** Con una pérdida no buscada, si el plan nuevo trajera menos calorías que el vigente, se propone el vigente tal cual (P5). Y si el único cambio es el peso y la diferencia es de menos de 50 kcal, también (RP1). En los dos casos `motivo: 'sin-cambios'` y `planSigueIgual` dice por qué.

### Cómo afloja

Sea `p0` el ritmo del perfil tal como lo deja `calcularPlanBase` con el peso de hoy, `q` el ritmo teórico vigente (igual a `p0` si nunca se aflojó) y `real` el ritmo medido. El ritmo que se pide es:

```
pedido = q + (p0 − real),  nunca por debajo de 0,05 % ni por encima de p0
```

Es decir: lo que la realidad se pasa de lo planeado se descuenta del ritmo pedido. La misma fórmula sirve para deshacer un afloje cuando el peso se frena, y el tope `p0` garantiza que la revisión nunca pide más ritmo que el perfil. Con el ritmo recomendado (0,5 %) y el máximo general (1 %), cualquier exceso lleva al suelo: el plan queda prácticamente en mantenimiento (ejemplo B del apartado 9).

El suelo es del 0,05 % porque `calcularPlanBase` no admite un ritmo de 0, y cambiar el objetivo a «mantener» bajaría la proteína (de 2,0 a 1,6 g/kg) justo cuando se está perdiendo deprisa.

Tras un afloje, el ritmo teórico del plan (`despues.calorias.ritmoPctSemana`) ya no es lo que se espera en la realidad. Lo que se espera es `revision.ritmoPrevistoPctSemana` (el del perfil): **la pantalla debe enseñar ese**.

### Por qué no aprieta

El encargo dice «no apretar más allá de lo que `calcularPlanBase` permite». La lectura más prudente es que la revisión no baja nunca las calorías por su cuenta: si el peso no se mueve, la causa más probable no es el plan (registro incompleto, comidas fuera, agua) y recortar comida sin saberlo es el lado peligroso. Quien quiera ir más deprisa puede cambiar su plazo o su nivel de actividad en el Perfil, y eso pasa por `calcularPlanBase` con todos sus límites. El aviso `sin-avance` sirve para que los expertos busquen la causa, sin reproches.

### Sin compensar

La revisión no mira lo comido ni cuánto falta para la fecha deseada. El ritmo del perfil es el fijado el día del cuestionario (apartado 19 de las referencias): ir con retraso no lo sube. Una prueba comprueba que el plan propuesto no depende de lo que pasó antes de las últimas cuatro semanas.

## 4. Cumplimiento del día y de la semana (`cumplimiento.ts`)

`cumplimientoDelDia(dia, hoy)` recibe un `DiaRegistrado` (objetivo del día, comidas previstas, comidas registradas con sus calorías y macros ya calculados, agua, sesión) y devuelve:

- Calorías y cada macro como `{ objetivo, real, pct }` (el porcentaje no se recorta: puede pasar de 100).
- Agua igual, con `cumplida` desde el 90 %.
- Comidas: previstas, registradas, saltadas, fuera, extras y si el registro está completo.
- Sesión: `descanso`, `pendiente`, `hecha` o `no-hecha`.
- `estadoDeCalorias`:

| Estado | Cuándo |
|---|---|
| `sin-plan` | No hay plan de dieta |
| `saltado` | El usuario dijo que ese día no seguía el plan. No se juzga |
| `en-curso` | Es hoy y quedan comidas por registrar |
| `sin-registro`, `registro-incompleto` | El día pasó sin registro o con comidas sin apuntar. No se juzga |
| `bajo-el-minimo` | Registro completo y menos calorías que el mínimo (1200 o 1500): se devuelve cuántas faltan, para proponer comer algo más (T4) |
| `por-debajo`, `dentro`, `por-encima` | Registro completo: dentro es entre el 90 % y el 110 % del objetivo |

Por qué solo se juzga con el registro completo: con media jornada apuntada, «has comido poco» sería falso, y «estás por debajo del mínimo» asustaría sin motivo.

`resumenSemanal(dias, fechaDeLaSemana, hoy)` resume la semana de lunes a domingo hasta hoy: días con registro, completos y saltados; reparto de los días completos (dentro, por debajo, por encima, bajo el mínimo); media diaria y porcentaje medio **solo de los días completos**; agua de los días ya terminados; sesiones previstas en toda la semana y hechas. Avisos:

- `varios-dias-sin-cumplir`: 4 o más días cerrados que no están «dentro» (incluye los días sin registro o saltados). Es la señal del encargo para que los expertos replanteen el plan y busquen la causa.
- `dias-bajo-el-minimo`: 2 o más días completos por debajo del mínimo calórico.

No hay ningún total de calorías acumuladas ni «saldo» de la semana: es a propósito, para que nada invite a compensar.

## 5. Rachas (`rachas.ts`)

**Racha de registro** (`rachaDeRegistro(diasConRegistro, hoy)`): días seguidos en los que el usuario apuntó algo. `diasConRegistroDe` dice qué días cuentan: una comida apuntada (también una saltada), agua, una sesión hecha o el aviso de «hoy no sigo el plan». Decir «hoy no» también es registrar: así nadie tiene motivo para callárselo.

Reglas:

1. Un día en blanco **aislado** (con registro el día anterior y el siguiente) no rompe la racha, pero no suma.
2. Como mucho se perdona **uno cada siete días**. Sin este límite, apuntar un día sí y otro no mantendría la racha para siempre.
3. Dos días en blanco seguidos la cierran.
4. Hoy nunca rompe: el día no ha terminado. Si ayer quedó en blanco y aún se puede perdonar, la racha sigue viva a la espera de hoy (`pendiente: true`).

**Racha de semanas** (`rachaDeSemanas(semanas, hoy)`): semanas seguidas con todas las sesiones previstas hechas. Mismas reglas: una semana incompleta aislada no rompe (como mucho una cada cuatro) y la semana en curso no rompe mientras no termine. Las semanas sin sesiones previstas (viaje, enfermedad) ni suman ni rompen: las sesiones previstas se cuentan **después** de los cambios de la vida real del motor de entrenamiento (`sesionAlternativa` convierte una sesión por enfermedad en descanso). Además, un día marcado como descanso por enfermedad, dolor o viaje (`DiaRegistrado.sesion.descansoPor`) no cuenta como sesión prevista, ni en la racha ni en el cumplimiento (P8). Así nadie entrena enfermo, con dolor o de viaje por no perder una racha, y la frase que debe acompañar a la racha de semanas («un descanso por enfermedad, dolor o viaje no la rompe») es cierta.

El resultado es `{ actual, desde, perdonados, pendiente, mejor }`. No existe «racha perdida»: una racha que se cierra vuelve a 0 y queda la mejor marca.

## 6. Medidas corporales (`medidas.ts`)

`validarMedidas` usa estos límites, que son un filtro de erratas como `LIMITES` (sin base científica propia):

| Medida | Mínimo | Máximo |
|---|---|---|
| Cintura | 40 cm | 200 cm |
| Cadera | 50 cm | 200 cm |
| Pecho | 50 cm | 200 cm |
| Brazo | 15 cm | 70 cm |
| Muslo | 25 cm | 110 cm |

`cambioDeMedidas(registros, desde, hasta)` da, para cada medida con al menos dos mediciones en el intervalo, la inicial, la final, el cambio en cm y en % y los días entre ambas. Si la diferencia es de 1 cm o menos, marca `dentroDelMargen: true`: puede ser solo cómo se colocó la cinta, y la pantalla no debería celebrarlo ni lamentarlo.

El motor no dice si una medida es buena o mala ni calcula índices (cintura-altura, cintura-cadera): haría falta fuente y revisión.

## 7. Vida real en la dieta (`vidaReal.ts`)

`diaTrasImprevisto({ objetivo, consumido, macrosDesconocidos?, pendiente })` recibe lo registrado hoy (incluida la comida de fuera o el picoteo) y lo que suman en el plan las comidas que aún faltan. Devuelve:

- `factor` y `paraLoPendiente`: lo que conviene que sume lo que queda, cifra a cifra, **entre el 60 % y el 140 % de lo previsto**. Tras un exceso, la cena se aligera como mucho un 40 %: nunca se quita. Tras una comida saltada, lo que queda sube como mucho un 40 %.
- `previsto` y `estado`: cómo acabará el día (`dentro`, `por-encima`, `por-debajo`, `bajo-el-minimo`), con las calorías que faltan para el mínimo cuando toca.
- `diferenciaKcal`: lo que sobra o falta. Se queda en ese día.
- `diasSiguientes: 'sin-cambios'`: valor fijo, para que ni una pantalla ni la IA lo den por supuesto al revés.

Si de la comida de fuera no se sabe un macro, lo pendiente de ese macro se deja como estaba.

**Día saltado.** El usuario puede decir que hoy no sigue el plan (`DiaRegistrado.saltado`). Ese día no se juzga, no entra en las medias de la semana, cuenta como día con registro para la racha y el día siguiente tiene su plan de siempre.

Esta función solo hace cuentas con calorías y macros (sirve también cuando la comida de fuera es una estimación a ojo). Cambiar los gramos de los alimentos de las comidas pendientes es cosa de `reajustarDia` del motor de dietas, que usa los mismos límites; una prueba comprueba que las dos parejas de constantes siguen iguales.

## 8. Hoy (`hoy.ts`)

`resumenDeHoy(entrada)` recibe el plan de dieta de hoy (objetivo y comidas), lo registrado, la sesión prevista (o `null` si hoy se descansa), el agua bebida y sus dos objetivos (día de descanso y día con sesión, que da `calcularPlanBase`), el objetivo del perfil y las fechas de la última revisión, del último pesaje y de la última copia. Devuelve:

- `dieta`: siguiente comida (la primera del plan sin registro), comidas previstas y registradas, calorías y macros con su porcentaje, lo que queda y el estado del día. `null` si no hay plan de dieta.
- `sesion`: `descanso`, o `pendiente` / `hecha` con su tipo y sus minutos.
- `agua`: objetivo (el del día con sesión si hoy hay sesión), bebido, lo que falta y porcentaje.
- `vigencia`: el resultado de `vigenciaDelObjetivo` (F2 y F4).
- `revision`: si toca (7 días desde la última o desde el inicio; sin ninguna fecha, cuanto antes) y si falta un pesaje de esta semana.
- `pesaje`: días sin pesaje y su aviso (P7): perdiendo, `falta-pesaje` a los 14 días y `plan-de-mantener-hasta-pesarse` a los 28.
- `copia`: si toca, con los días entre copias que le pase la capa de datos (`DIAS_ENTRE_COPIAS`, hoy 14).
- `avisos`, por orden: el de pesaje (P7), vigencia del objetivo, `toca-revision`, `toca-copia`.

No calcula ninguna cifra nueva: reúne las del plan y las de lo registrado.

## 9. Ejemplos con cifras

Hombre de 80 kg, 180 cm y 30 años, actividad moderada, perder grasa al ritmo recomendado. Plan de partida: 2319 kcal, 160 g de proteína, 64 g de grasa, 275 g de hidratos. Pesajes diarios durante cuatro semanas. Cifras sacadas del motor.

| | Tendencia | Ritmo real | Qué propone |
|---|---|---|---|
| A. Según lo previsto | 78,0 kg | 0,5 % por semana | Con RP1, el plan sigue igual (2319 kcal): bajar a 2299 son 20 kcal, menos de 50. Motivo: `sin-cambios` (`cambio-pequeno`). Con 74 kg, 2259 kcal: `peso-actualizado` |
| B. Demasiado rápido | 78,0 kg | 1,54 % por semana (máximo: 1 %) | 2685 kcal (156 / 75 / 346 g). Motivo: `ritmo-por-encima-del-maximo`. Ritmo pedido: 0,05 % |
| C. Parado | 80,0 kg | 0 | 2319 kcal, sin cambios. Motivo: `sin-cambios`. Aviso: `sin-avance` |
| D. Tres semanas después de B, con el peso parado | 78,0 kg | 0 | Vuelve a 2299 kcal. Motivo: `ritmo-recuperado` |
| E. Mujer de 165 cm que pierde sin peso deseado y llega a 50,0 kg (IMC 18,4) | 50,0 kg | — | `parada-de-seguridad` (`perder-con-peso-bajo`), con el plan de mantener como alternativa |

Vida real, con objetivo de 2000 kcal y mínimo de 1500: tras un desayuno de 400 y una comida fuera de 1200, quedaban 900 kcal previstas; se proponen 540 (el 60 %) y el día acaba en 2140, dentro del margen. Mañana, 2000 otra vez.

## 10. Resultados medidos

Simulación propia (2000 repeticiones por caso, con el motor real y un azar con semilla; el guion no se guarda en el proyecto). Persona de 80 kg con un ritmo de fondo conocido y un vaivén diario al azar. **Las dos cifras del vaivén (0,4 y 0,7 kg de desviación típica) son supuestas: no salen de ninguna fuente**, y el vaivén real no es independiente de un día a otro (la retención de agua dura varios días), así que la realidad será algo peor.

Desviación típica del ritmo medido, en % del peso por semana:

| Pesajes | Vaivén 0,4 kg | Vaivén 0,7 kg |
|---|---|---|
| 28 días, a diario | 0,08 | 0,15 |
| 28 días, tres por semana | 0,12 | 0,21 |
| 28 días, uno por semana | 0,17 | 0,30 |
| 14 días, a diario | 0,23 | 0,40 |
| 14 días, cinco pesajes (el mínimo) | 0,34 | 0,59 |

El ritmo medio medido coincide con el de fondo en todos los casos (sin sesgo).

Falsos avisos de «por encima del máximo» cuando en realidad se pierde el 0,5 % previsto:

| Pesajes | Vaivén 0,4 kg | Vaivén 0,7 kg |
|---|---|---|
| 28 días, a diario | 0,0 % | 0,1 % |
| 28 días, uno por semana | 0,1 % | 4,5 % |
| 14 días, a diario | 1,8 % | 10,5 % |
| 14 días, cinco pesajes | 6,6 % | 19,1 % |

Cuando de verdad se pierde el 1,2 % por semana, se detecta entre el 74 % y el 99 % de las veces con 28 días, y entre el 62 % y el 80 % con 14.

Lectura: con cuatro semanas de pesajes el método es fiable; con el mínimo de dos semanas y pocos pesajes hay bastantes falsos avisos. Un falso aviso sube las calorías (el lado prudente) y se deshace solo en la siguiente revisión con datos (`ritmo-recuperado`), pero cuesta unas semanas de avance. Subir los mínimos reduciría los falsos avisos a cambio de tardar más en detectar una pérdida demasiado rápida de verdad: es el punto 3 de la lista del revisor.

## 11. Limitaciones conocidas y lo que no se ha hecho

- **Si el usuario no se pesa, las paradas no saltan.** La revisión necesita un pesaje de esta semana; sin él devuelve `sin-pesaje-reciente`. Desde P7, quien pierde peso recibe un aviso fijo a los 14 días sin pesaje y, a los 28, `planQueRige` enseña el plan de mantener hasta que haya un pesaje. Al mantener o al ganar no se fuerza nada.
- **Las primeras semanas.** Al empezar una dieta parte de lo perdido es agua y glucógeno (Heymsfield 2011 y Kreitzman 1992, leídos por el revisor, apartado 22). Desde P2 el plan no cambia por el ritmo hasta tener 21 días de datos; entre 14 y 20 hay solo un aviso. El caso medido por el revisor (1,5 kg de agua con vida media de 4 días y un 0,5 % real) da con este motor un ritmo medido de 1,27 % el día 14 (solo aviso), 0,97 % el 21, 0,79 % el 28 y 0,54 % el 42.
- **No se calcula el «gasto real».** El encargo habla de recalcular el gasto con la tendencia de peso, lo registrado y los datos de Salud. N2 prohíbe que el plan use una cifra que no salga de `calcularPlanBase`, así que no se ha hecho. El afloje por ritmo cumple en parte esa función por el lado seguro.
- **Los datos de Salud (calorías activas, pasos) no entran** en ninguna función de este motor.
- **Tras un afloje, el ritmo teórico del plan no es el esperado.** Hay que enseñar `ritmoPrevistoPctSemana` (apartado 3).
- **El peso del perfil no se toca.** La revisión aceptada se guarda aparte (`AjusteDeRevision`). Si se cambiara el peso del perfil, `planDePerfil` recalcularía el ritmo del plazo con otro peso y la misma fecha de inicio, que es justo lo que F1-F4 querían evitar.
- **Varios pesajes el mismo día** se promedian; no se distingue la mañana de la noche.
- **Fotos, récords e hitos** del encargo no están en este motor: las fotos son cosa de datos y pantallas, y los récords, del motor de entrenamiento.
- **Revisión mensual del nutricionista**: no hay una función aparte; la revisión semanal sirve para las dos.

## 12. Lista para el revisor científico

Respondida en `docs/referencias.md`, apartado 22 (novena pasada). Lo que se ha cambiado por esa respuesta está en el apartado 14.

1. **Método de la tendencia.** Recta robusta de Theil-Sen sobre 28 días, leída en el último pesaje, y mediana de 7 días cuando faltan datos. ¿Es aceptable como «peso actual» para `calcularPlanBase` y, en concreto, para la parada de IMC 18,5? (Theil 1950 y Sen 1968, sin verificar.)
2. **Ventana de 28 días.** Criterio propio: cuatro semanas enteras para que el vaivén semanal no sesgue. Que el peso suba el fin de semana y baje entre semana se cita de memoria (Orsama y otros, *Obesity Facts*, 2014), **sin verificar**.
3. **Mínimos para opinar**: 5 días de pesaje, 14 días entre el primero y el último, último pesaje de hace 7 días o menos. Los 14 días salen de las «dos semanas seguidas» de N3. Con ese mínimo hay entre un 2 % y un 19 % de falsos avisos en la simulación (apartado 10). ¿Se mantienen, o se sube a 21 días u 8 pesajes?
4. **Lectura de N3.** «Dos semanas seguidas por encima del máximo» se ha traducido como «el ritmo medido sobre al menos 14 días supera el máximo», sin margen de tolerancia. ¿Es la lectura correcta?
5. **Afloje**: `pedido = q + (p0 − real)`, con suelo del 0,05 %. Con el ritmo recomendado, cualquier exceso lleva el plan prácticamente a mantenimiento (ejemplo B: de 2319 a 2685 kcal). ¿Es proporcionado, o conviene un paso más corto?
6. **Mantener el objetivo «perder grasa» con ritmo del 0,05 %** en vez de pasar a «mantener», para no bajar la proteína de 2,0 a 1,6 g/kg mientras se pierde deprisa.
7. **No apretar nunca.** Si no se avanza, la revisión no baja las calorías; solo deshace un afloje anterior, sin pasar del ritmo del perfil. ¿Debe la app proponer algo más (por ejemplo, revisar el nivel de actividad) y con qué límites?
8. **Volver al ritmo del perfil tras un afloje** cuando el ritmo real cae por debajo de la mitad del previsto: ¿de una vez, como ahora, o por pasos?
9. **Umbrales de la comparación**: «según lo previsto» entre el 50 % y el 150 % del ritmo previsto; «sin avance» hasta un 0,1 % por semana; al mantener, «estable» hasta un 0,25 % por semana. Criterio propio.
10. **Peso deseado alcanzado**: se propone mantener en cuanto la tendencia llega al peso deseado, sin margen. Al ganar músculo, lo mismo por arriba.
11. **Parada con alternativa**: al llegar a IMC 18,5 perdiendo, se ofrece el plan de mantener calculado por `calcularPlanBase`. Con IMC por debajo de 16 no se ofrece nada. ¿Correcto?
12. **Pérdida no buscada** (al mantener, más de un 0,25 % por semana a la baja; al ganar músculo, más de un 0,1 %): hoy es solo un aviso con nombre. ¿Qué debe decir el texto y a partir de cuánto debe recomendar consultar a un médico? No se ha puesto ninguna cifra clínica.
13. **Primeras semanas** (agua y glucógeno): ¿se deja como está (puede aflojar de más al principio y deshacerlo después) o se excluyen las dos primeras semanas del ritmo? Sin fuente leída.
14. **Frecuencia de pesaje.** El método funciona mejor con dos o más pesajes por semana. ¿Puede la app pedirlo? Las personas con trastorno de la conducta alimentaria actual o pasado ya quedan fuera por `requiereProfesional`. Sin fuente leída sobre pesarse a diario.
15. **Margen de cumplimiento del 10 %** para calorías (igual por arriba y por abajo) y agua «cumplida» desde el 90 %. Criterio propio, apoyado en el error del gasto (T5).
16. **Solo se juzga un día con el registro completo**, y solo entonces se avisa de `bajo-el-minimo`. Riesgo: quien come muy poco y no lo apunta todo no recibe el aviso.
17. **Avisos semanales**: 4 días cerrados sin cumplir para replantear el plan; 2 días completos bajo el mínimo para avisar. Criterio propio.
18. **Vida real**: límites del 60 % y el 140 % (ya vistos en el apartado 17 de las referencias, sin fuente) y que cada macro se ajuste por separado. Confirmar que cumple T4.
19. **Día saltado**: no se juzga, no entra en las medias y cuenta como registro para la racha.
20. **Rachas**: un día en blanco perdonado cada siete, una semana incompleta cada cuatro, y que las semanas sin sesiones previstas no cuenten. ¿Algún riesgo de que una racha empuje a entrenar o a registrar de forma poco sana? Sin fuente leída.
21. **Medidas**: rangos de entrada (filtro de erratas) y margen de la cinta de 1 cm. Sin fuente leída. ¿Debe añadirse algún índice (cintura-altura) con su fuente?
22. **Revisión cada 7 días** con ventana de 28: ¿es razonable recalcular cada semana aunque el cambio sea de pocas calorías (ejemplo A: 20 kcal), o conviene un cambio mínimo para proponerlo?

## 13. Fuentes

Leídas por el revisor y recogidas en `docs/referencias.md` (este motor no añade ninguna lectura nueva): apartados 4 (7700 kcal), 5 (ritmos), 6 (mínimos), 11 (IMC), 15 (N2, N3), 16 (T5), 17 (T4), 19 (F1 a F4) y 22 (novena pasada: Orsama 2014, Turicchi 2020, Heymsfield 2011, Kreitzman 1992, Gaddey y Holder 2021, Zheng 2015, Benn 2016, Pacanowski 2015, Simpson 2017, Levinson 2017; de todas, solo el resumen salvo Gaddey).

**Sin verificar** (citadas de memoria; ninguna se ha leído para este documento y ninguna cifra del código depende de ellas):

- Theil H. A rank-invariant method of linear and polynomial regression analysis. *Proc K Ned Akad Wet.* 1950;53:386-392.
- Sen PK. Estimates of the regression coefficient based on Kendall's tau. *J Am Stat Assoc.* 1968;63(324):1379-1389.
- Orsama AL y otros. Weight rhythms: weight increases during weekends and decreases during weekdays. *Obes Facts.* 2014;7(1):36-47.
- Pérdida inicial de agua y glucógeno al empezar una dieta: se recuerda como conocimiento general; no se cita ningún artículo concreto porque no se ha leído ninguno.

## 14. Cambios exigidos por el revisor (novena pasada) y cómo se han aplicado

12 de diciembre de 2026. Veredicto en `docs/referencias.md`, apartado 22. Todo lo de esta tabla tiene pruebas en `src/motor/progreso/*.test.ts`.

| | Qué pide | Qué se ha hecho | Dónde |
|---|---|---|---|
| P1 | Paradas por IMC con el menor entre la tendencia y la mediana de 7 días, por `calcularPlanBase` | `pesosParaParadas` da, para cada día con pesaje, la tendencia, la mediana de los 7 días que acaban ese día y el menor de los dos. La revisión comprueba las paradas con ese peso; el plan (y el de mantener que se ofrece en una parada) se sigue calculando con la tendencia. `planQueRige` hace la misma comprobación con el pesaje más reciente, sin esperar a la revisión | `peso.ts`, `revision.ts`, `vigente.ts` |
| P2 | Cambiar el plan por el ritmo solo con 21 días y 5 pesajes; entre 14 y 20, aviso sin cambio | `DIAS_MINIMOS_PARA_CAMBIAR_EL_PLAN = 21`. Afloje y deshacer el afloje solo con 21 días (los 5 pesajes ya los exige `ritmoDePeso`). Entre 14 y 20 días, si pasa del corte: aviso `ritmo-rapido-por-confirmar` y el plan no cambia | `revision.ts` |
| P3 | Con ritmo prudente, el corte es 1,5 × el recomendado (0,75 % al perder, 0,375 % al ganar), sin pasar del máximo general | `umbralDeRitmoExcesivoPct` y `MARGEN_DEL_RITMO_PRUDENTE = 1,5`. El plan sigue sin pedir más que el recomendado (N4 no cambia) | `peso.ts` |
| P4 | Al mantener o al ganar, aviso de consulta médica con un 5 % o más perdido en 6 meses (o desde que se fijó el objetivo, si hace menos) | `perdidaNoBuscadaAcumulada`: compara la tendencia de hoy con **el peso más alto** del periodo (las tendencias de los días con pesaje de los últimos 183 días o, si el objetivo es más reciente, desde ese día, más el peso del cuestionario). Usar el más alto y no solo el de hace 6 meses justos es lo prudente: no se escapa una pérdida que empezó más tarde. Aviso `perdida-no-buscada-acumulada` con `pct`, `desde`, `dias` y `meses` | `salvaguardas.ts`, `revision.ts` |
| P5 | `perdida-no-buscada` al ganar con el corte del 0,25 %; mientras esté activo, nunca menos calorías | `CORTE_DE_PERDIDA_NO_BUSCADA_PCT` (0,25 %) para mantener y ganar. Con ese aviso o con el de P4, si el plan nuevo trae menos calorías que el vigente, se propone el vigente tal cual (`planSigueIgual: 'perdida-no-buscada'`) | `revision.ts` |
| P6 | Tras una parada por IMC, no volver a ofrecer perder sin repetir el cuestionario | `primeraParadaPorImc` busca, desde la fecha de inicio del objetivo, el primer día en que el peso para las paradas hizo saltar una parada por IMC al perder. Si lo hubo, la revisión devuelve la parada con `desde` y `planQueRige` enseña el plan de mantener. Repetir el cuestionario mueve la fecha de inicio y la parada deja de contar. Se deduce de los pesajes: **no hace falta guardar nada nuevo** | `salvaguardas.ts`, `revision.ts`, `vigente.ts` |
| P7 | Perdiendo: aviso fijo a los 14 días sin pesaje; a los 28, plan de mantener hasta que haya pesaje | `estadoDelPesaje` (el peso del cuestionario cuenta como pesaje del día de inicio). `resumenDeHoy` lo devuelve (`pesaje`) y pone su aviso el primero. `planQueRige` devuelve `estado: 'mantener-hasta-pesarse'` con la entrada de mantener. Sin ninguna fecha (ni pesajes ni inicio) se trata como 28 días: **decisión prudente propia**, basta con pesarse | `salvaguardas.ts`, `hoy.ts`, `vigente.ts` |
| P8 | Rachas sin «vas a perder la racha»; nada que celebre comer menos ni el peso; el descanso por enfermedad, dolor o viaje no rompe la de semanas | El motor no tenía ni tiene mensajes de rachas ni celebraciones. `Racha.pendiente` queda documentado como dato, no como aviso. Nuevo `DiaRegistrado.sesion.descansoPor` (`enfermedad`, `dolor`, `viaje`): ese día no cuenta como sesión prevista, ni en la racha ni en el cumplimiento, para que la frase de la racha de semanas sea cierta. Una prueba comprueba que ningún texto de seguridad culpa ni celebra | `tipos.ts`, `rachas.ts`, `cumplimiento.ts` |
| P9 | Los avisos de la revisión siguen visibles aunque se rechace; `sin-margen-para-aflojar` dos veces seguidas, texto de consulta | Los avisos salen en `ResultadoDeRevision.avisos`, fuera de `revision` y también en las paradas, ordenados (primero lo que pide consulta). Cada aviso lleva sus datos para el texto. `sin-margen-para-aflojar` lleva `repetido`, que se calcula con `avisosAnteriores` | `revision.ts` |
| RP1 | No presentar como cambio menos de unas 50 kcal | `CAMBIO_MINIMO_KCAL = 50`: si el único cambio es el peso y la diferencia es menor, el plan sigue igual (`motivo: 'sin-cambios'`, `planSigueIgual: 'cambio-pequeno'`). Los cambios de ritmo y de objetivo se proponen siempre | `revision.ts` |
| RP2 | Avisar a quien elige el plazo más corto de que recibirá el aviso a menudo | **Para el agente de pantallas** (abajo) | — |
| RP3 | Consejo de pesaje junto al botón | **Para el agente de pantallas** (abajo) | — |
| RP4 | Media semanal y su % solo al acabar la semana o como dato pasado | **Para el agente de pantallas** (abajo). `resumenSemanal` no cambia | — |
| RP5 | Exportar `ritmoMaximoAdmitidoPct` desde `plazo.ts` | Exportado desde `plazo.ts` y usado por `evaluarPlazo` (mismas cifras: sus pruebas pasan sin tocarlas) y por progreso, que lo reexporta | `plazo.ts`, `peso.ts` |
| Textos | Los textos de seguridad del apartado 22, tal cual | `textos.ts`: `TEXTOS_DE_SEGURIDAD`, uno por identificador, con su origen (`revisor` o `provisional`), sus huecos y notas; `rellenarTexto` falla si falta o sobra un hueco. Una prueba comprueba que cada texto del revisor sigue apareciendo tal cual en el apartado 22 | `textos.ts` |

### Los casos del revisor, reproducidos en las pruebas

| Caso del apartado 22 | Antes | Ahora |
|---|---|---|
| Tres semanas en 52 kg y 2 kg perdidos en la última, un pesaje por semana (mujer de 165 cm, corte en 50,37 kg) | Tendencia 52,0 kg: sin parada | La parada usa 50,0 kg (la mediana) y salta; el plan de mantener se calcula con 52,0 |
| Lo mismo a diario | Tendencia 52,0 kg | La parada usa 50,86 kg (mediana). Con 167 cm (corte 51,6 kg) salta; con la tendencia sola no saltaría |
| Ritmo prudente perdiendo justo el 0,5 % previsto, vaivén diario de 0,4 kg (supuesto) | «Por encima del máximo» en la mitad de las revisiones | Medido con este motor (1000 repeticiones): 0,1 % a diario en 28 días, 8 % con un pesaje por semana, 11 % con 21 días y 8 pesajes; con el corte antiguo, 51-53 %. La prueba lo comprueba con 200 repeticiones |
| Al mantener, perdiendo el 1 % por semana (80 a 76,8 kg) | Aviso y el plan bajaba de 2759 a 2709 kcal | Aviso y el plan se queda en 2759 kcal |
| Al ganar músculo perdiendo peso | El plan bajaba | El plan se queda igual |
| Día 14 de una dieta con 1,5 kg de agua y un 0,5 % real | Ritmo medido 1,27 %: aflojaba | Solo aviso `ritmo-rapido-por-confirmar`; el día 21 mide 0,97 % y no hay aviso |

### Textos

Los del revisor están literales. Son **provisionales** (propios, con frases del revisor; pendientes del redactor y del revisor): `sin-margen-para-aflojar-repetido` (P9), `parada-sin-volver-a-perder` (P6), `plan-de-mantener-hasta-pesarse` (P7) y `racha-de-semanas` (P8). Los de ritmo (`ritmo-por-encima-del-maximo`, `ritmo-rapido-por-confirmar`) solo valen al perder (`soloAlPerder`): para ganar músculo deprisa no hay texto revisado. El de IMC por debajo de 16 es solo «Consulta a tu médico.»; la frase completa es del redactor.

### Para el agente de pantallas

- **El plan que se enseña** sale de `planQueRige({ hoy, base, ajuste, pesajes, inicioDelObjetivo })`: usar `plan` y no volver a llamar a `calcularPlanBase` por su cuenta. Con `estado: 'mantener-tras-parada'`, textos `parada-imc-18-5` y `parada-sin-volver-a-perder`; con `'mantener-hasta-pesarse'`, `plan-de-mantener-hasta-pesarse`; con `'sin-plan'` y `peso-muy-bajo`, `parada-imc-16` y ninguna cifra.
- **Avisos de la revisión (P9):** enseñar `resultado.avisos` siempre, también si el usuario rechaza la propuesta o si hay parada, con `rellenarTexto(textoDeAvisoDeRevision(aviso), …)`. Las cifras de los huecos van en español (coma decimal) y `{meses}` con su unidad.
- **Plan que sigue igual:** con `motivo: 'sin-cambios'` decir «tu plan sigue igual» y no enseñar un antes y un después (RP1).
- **Ritmo tras un afloje:** enseñar `ritmoPrevistoPctSemana`, como «lo que se espera», nunca como promesa.
- **RP2:** al elegir un plazo cuyo ritmo es igual al máximo, decir que la app avisará a menudo y que irá aflojando el plan poco a poco, y que eso es lo prudente.
- **RP3:** junto al botón de pesarse: por la mañana, tras ir al baño y antes de desayunar, siempre igual; y los textos `pesaje-semanal`, `pesaje-mas-fiable` y `pesaje-suelto`. No pedir pesarse a diario.
- **RP4:** la media semanal de `resumenSemanal` y su porcentaje solo al acabar la semana o como dato pasado, nunca como «lo que te queda» de la semana.
- **P8:** las rachas se pueden ocultar desde Perfil; nada de «vas a perder la racha» (`pendiente` no es un aviso); ninguna celebración ligada a comer menos, a días «por debajo» ni al peso; junto a la racha de semanas, el texto `racha-de-semanas`. Al registrar un descanso por enfermedad, dolor o viaje, rellenar `descansoPor`.
- El gráfico de peso enseña también los pesajes, no solo la tendencia. `REGLAS_DE_LOS_TEXTOS` recoge estas reglas.

### Para el agente de datos

- `AjusteDeRevision` **no cambia de forma** (`AJUSTE_COMO_EL_MOTOR` sigue compilando). Cuando el plan sigue igual, el ajuste que se devuelve conserva el peso del plan vigente: guardarlo no cambia nada.
- Para P9 hay que guardar los identificadores de los avisos de cada revisión, aceptada o rechazada (cabe en `detalle`), y pasar los de la última en `avisosAnteriores`.
- P6 y P4 se deducen de los pesajes y de `perfil.objetivo.fechaInicio`: no hace falta tabla nueva. Pero al aceptar `objetivo-alcanzado` (pasa a «mantener») hay que poner `fechaInicio` de hoy y el peso del perfil al de la revisión, como hace el cuestionario; si no, P4 compararía con el peso de antes de adelgazar y daría un aviso falso.
- `DiaRegistrado.sesion.descansoPor` es opcional y nuevo: si el registro guarda un descanso con motivo, pasarlo.

### Cambios de tipos (para quien los importe)

| Tipo | Cambio |
|---|---|
| `AvisoDeRevision` | Era una lista de nombres; ahora es un objeto con `id` y sus datos. `IdDeAvisoDeRevision` es el nombre. Nuevos: `ritmo-rapido-por-confirmar`, `perdida-no-buscada-acumulada` |
| `ResultadoDeRevision` | `avisos` en todas sus variantes. La de parada añade `desde` y `pesoParaParadasKg` |
| `RevisionSemanal` | Sin `avisos` (salen fuera). Añade `pesoParaParadasKg` y `planSigueIgual` |
| `MotivoDeRevision` | Nuevo `'sin-cambios'` |
| `EntradaDeRevision` | Nuevo opcional `avisosAnteriores` |
| `ComparacionDeRitmo.maximoPctSemana` | Es el corte que se usa (con P3, distinto del máximo del plan con ritmo prudente) |
| `ResumenDeHoy` / `AvisoDeHoy` | Nuevo `pesaje`; nuevos avisos `falta-pesaje` y `plan-de-mantener-hasta-pesarse` |
| `DiaRegistrado` | Nuevo opcional `sesion.descansoPor` |

## Propuestas para el director de proyecto (este encargo no puede tocar esos archivos)

**Para `CLAUDE.md`, apartado «Estructura»:**

- `src/motor/progreso/` — tendencia de peso, revisión semanal, salvaguardas del revisor (paradas, pérdida no buscada, pesaje), plan que rige, cumplimiento, rachas, medidas, vida real de la dieta, resumen de Hoy y textos de seguridad (`textos.ts`). No importa nada de `src/datos/`: lo registrado entra como parámetro. Toda cifra del plan sale de `calcularPlanBase` (N2). Diseño y cambios del revisor en `docs/motor-progreso.md` (apartado 14); veredicto en `docs/referencias.md`, apartado 22.

**Para `CLAUDE.md`, «Decisiones tomadas»** (cada una con su motivo):

| Tema | Decisión |
|---|---|
| Tendencia de peso | Recta robusta (Theil-Sen) sobre 28 días para el plan; las paradas por IMC, con el menor entre la tendencia y la mediana de 7 días. Motivo: la recta no se asusta por un día, pero no ve una caída reciente (revisor, P1) |
| Revisión semanal | Nunca baja las calorías por su cuenta; solo afloja o deshace un afloje, y solo con 21 días de pesajes; con pérdida no buscada no baja nada, y menos de 50 kcal no es un cambio. Motivo: ante la duda, comer más (revisor, P2, P5, RP1) |
| Plan que se enseña | Siempre el de `planQueRige`: tras una parada por IMC, o perdiendo con 28 días sin pesaje, el de mantener. Motivo: sin pesajes las paradas no saltan, y una parada no debe deshacerse sola (revisor, P6, P7) |
| Textos de seguridad del progreso | Literales del revisor en `src/motor/progreso/textos.ts`, con una prueba que los compara con `docs/referencias.md`. Motivo: lo que afirman no puede cambiar al redactarlos |
| Revisión aceptada | Se guarda aparte del perfil (`AjusteDeRevision`) y se descarta si el perfil cambia. Motivo: el peso del perfil fija el ritmo del plazo |
| Rachas | Un hueco aislado no rompe (uno cada 7 días, una semana cada 4) y un descanso por enfermedad, dolor o viaje no cuenta. Motivo: que una racha no empuje a registrar o entrenar a toda costa (revisor, P8) |

**Para los agentes de datos y de pantallas** (además de lo del apartado 14):

- Hacen falta tablas para pesajes (`fecha`, `pesoKg`), medidas (`fecha` y las cinco medidas opcionales), sesiones hechas, días saltados y revisiones (`AjusteDeRevision` y los identificadores de sus avisos). Cada cambio de esquema, con su migración.
- El plan que se enseña sale de `planQueRige`. Al repetir el cuestionario o editar el perfil, el ajuste guardado se descarta.
- Al aceptar una revisión con `motivo: 'objetivo-alcanzado'`, el objetivo del perfil pasa a «mantener», con fecha de inicio de hoy y el peso de la revisión.
- Con `parada-de-seguridad`, el plan vigente no se puede seguir enseñando.
- `DIAS_ENTRE_COPIAS` vive en `src/datos/copia.ts`; el motor lo recibe como parámetro (`copia.cadaDias`).
