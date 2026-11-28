# Motor de entrenamiento

Documento del arquitecto. Explica cómo prepara el motor la prueba de nivel, el plan semanal, la progresión, el ajuste por recuperación y los cambios de la vida real, qué reglas sigue y de dónde sale cada cifra. Código en `src/motor/entreno/`.

Estado: primera versión, 28 de noviembre de 2026 (Fase 3). **Nada de esto se enseña al usuario hasta que lo apruebe el revisor científico** (lista al final). **Ninguna fuente se ha consultado durante este encargo**: todas se citan de memoria y el revisor debe comprobarlas (autores, año, título y que digan lo que aquí se les atribuye).

## En pocas palabras

1. Antes de nada, la seguridad: con «requiere profesional» no hay plan ni prueba. Con salud delicada, 65 años o más, o una limitación que el motor no entiende, todo pasa a **modo prudente** (menos volumen, cargas más ligeras, más repeticiones en reserva, solo ejercicios de principiante).
2. Lo que el usuario escribe como material y como limitaciones se traduce a listas cerradas. Los ejercicios que no se pueden hacer con su material o que tocan una zona limitada quedan fuera, de forma conservadora. Lo que no se reconoce se devuelve aparte para avisar.
3. **Prueba de nivel**: unas pocas series submáximas (nunca al fallo) estiman la repetición máxima (1RM) con la fórmula de Brzycki; una prueba de resistencia moderada con tope de 20 minutos y cuatro comprobaciones de movilidad. La prueba puede **bajar** el nivel declarado, nunca subirlo.
4. **Plan semanal**: se eligen los días de fuerza lo más separados posible, una plantilla según cuántos son (cuerpo completo, torso y pierna, empuje-tirón-pierna), un ejercicio por hueco y se reparten las series para que cada grupo muscular llegue a su volumen semanal sin pasar del máximo ni salirse de los minutos de cada sesión.
5. **Progresión**: doble progresión (primero repeticiones, después carga) a partir de lo registrado; la subida es siempre el salto mínimo del material y nunca más de un 10 % (5 % en modo prudente). Bloques de cuatro semanas: tres de carga y una de descarga.
6. **Recuperación**: dormir poco o tener poca energía reduce la sesión del día; nunca la aumenta.
7. **Vida real**: cambiar un ejercicio por un equivalente, sesión reducida (viaje, poco tiempo, sin material, enfermedad) y mover una sesión de día.

El motor es código puro: no lee el reloj, no usa azar real, no toca la red ni el almacenamiento ni importa nada de `src/datos/`. El catálogo de ejercicios, el perfil, las fechas, la **semilla** y lo registrado entran como datos: misma entrada, mismo plan.

## Qué viene de fuentes y qué es criterio propio

| Qué | De dónde |
|---|---|
| Fórmula del 1RM estimado | Brzycki (1993) |
| Escala de repeticiones en reserva (RIR) | Zourdos y otros (2016); Helms y otros (2016) |
| No programar series al fallo | Refalo y otros (2023) |
| Volumen semanal de 10 o más series por grupo para intermedios | Schoenfeld, Ogborn y Krieger (2017); Baz-Valle y otros (2022) |
| Cada grupo al menos dos veces por semana | Schoenfeld, Ogborn y Krieger (2016) |
| Repeticiones por nivel, días por nivel, descansos, subida del 2-10 % | ACSM (2009) |
| Adultos mayores y modo prudente: 2-3 días, cargas moderadas | Chodzko-Zajko y otros (2009); Fragala y otros (2019) |
| Descargas cada 4-8 semanas, bajando el volumen un 30-50 % | Bell y otros (2023) |
| Recuento fraccionado (secundario = 0,5) | Pelland y otros (2024), **fuente dudosa**: no recuerdo con certeza si está publicada o es un preprint |
| 7 horas o más de sueño | Watson y otros (2015) |
| Estiramientos de 10-30 s | Garber y otros (2011) |
| Cortes concretos por nivel, tablas de exclusión, plantillas, tiempos, factores de ajuste | **Criterio propio** |

## Piezas del código

| Archivo | Qué hace |
|---|---|
| `tipos.ts` | Tipos y listas cerradas (copiadas de la base; una prueba vigila que sean idénticas) |
| `contexto.ts` | `prepararEntreno`: seguridad, modo prudente, nivel efectivo, material, limitaciones y lista de ejercicios permitidos |
| `material.ts` | Interpretar el material, saber si un ejercicio se puede hacer, redondeo de kilos |
| `limitaciones.ts` | Interpretar limitaciones, qué excluye cada zona, ejercicios de riesgo |
| `rm.ts` | 1RM estimado y carga para unas repeticiones |
| `prueba.ts` | Protocolo de la prueba de nivel y valoración de resultados |
| `prescripcion.ts` | Todas las constantes de volumen, repeticiones, RIR, descansos, descarga y progresión |
| `plantillas.ts` | Huecos de cada sesión y divisiones de la semana |
| `generador.ts` | `generarSemana`: días, ejercicios, reparto de series, prescripción y carga |
| `progresion.ts` | `sugerirCarga` y `siguienteSemanaDelBloque` |
| `recuperacion.ts` | `ajustarPorRecuperacion` |
| `vidaReal.ts` | `equivalentesDe`, `cambiarEjercicio`, `sesionAlternativa`, `moverSesion` |
| `tiempos.ts` | Modelo de tiempos de una sesión |
| `volumen.ts` | Recuento de series por grupo |
| `garantias.ts` | `problemasDeLaSemana`: comprueba una semana (sirve también para validar un plan de la IA o importado) |
| `fechas.ts` | Fechas sin reloj |
| `index.ts` | Punto de entrada (el uso típico está en su cabecera) |

Para el frontend: `persona = { edad, pesoKg, saludDelicada, requiereProfesional }` (la edad, con `datosFisicosDe(perfil, hoy)`), `preferencias = perfil.entreno`. `prepararEntreno({ catalogo, preferencias, persona, valoracion? })` y, si sale bien, `generarSemana(contexto, { semilla, semanaDelBloque, fechaLunes, historial, anterior })`. Cualquier ejercicio de la base cumple la forma que pide el motor. El azar reproducible se reutiliza de `src/motor/dieta/azar.ts` y la normalización de textos de `src/motor/dieta/texto.ts` (los dos son código puro).

## 1. Seguridad

| Regla | Valor | Fuente |
|---|---|---|
| `requiereProfesional` | Sin plan y sin prueba (`requiere-profesional`), sea cual sea el resto del perfil | Petición del revisor en la Fase 1 (`docs/estado.md`) |
| Edad válida | 18 a 90 años, los límites del perfil | `src/motor/validacion.ts` |
| Modo prudente | Salud delicada; 65 años o más (`EDAD_MODO_PRUDENTE`, el mismo umbral que el ritmo prudente de la dieta); una limitación con palabras de salud («corazón», «hipertensión», «operado», «dolor», «lesión»…); o una limitación que no se reconoce | Edad: `docs/referencias.md` (Fase 1). El resto, **criterio propio**: ante lo que no se entiende, lo más prudente |
| En modo prudente | Nivel de ejercicios «principiante», volumen 4-8 series, 10-15 repeticiones, RIR 3 siempre, 3 series como mucho por ejercicio, 3 días de fuerza, tope de subida del 5 %, sin cardio de impacto | Ver apartados 6 a 9 |
| Limitaciones | Cada zona reconocida excluye ejercicios (apartado 3) y genera el aviso `consultar-profesional` | **Criterio propio** |
| Sin fallo | Ninguna serie programada tiene RIR 0; el comprobador exige RIR 1 o más | Refalo y otros (2023) |

El motor nunca diagnostica: no distingue entre una molestia leve y una lesión. Por eso cualquier limitación pide consultar a un profesional y las exclusiones son amplias.

## 2. Material (`material.ts`)

- **Gimnasio**: se da por hecho todo el material de la base. Motivo: el cuestionario pregunta el material sin distinguir lugar, y un gimnasio normal lo tiene; si al suyo le falta algo, el usuario cambia ese ejercicio por un equivalente. **Criterio propio.**
- **Casa o aire libre**: solo lo que el usuario escribe, más el propio cuerpo. Se reconocen las sugerencias del cuestionario y sinónimos habituales (pesa rusa, gomas, smith, jaula, escalón, toalla…). «Barra de dominadas» no cuenta como barra de pesas. «Barra» añade barra y discos, pero no soporte: sin soporte no se proponen sentadillas ni press de banca con barra.
- Lo que no se reconoce (por ejemplo «TRX») se devuelve aparte para que la pantalla avise.
- **Kilos**: se miden en kilos los ejercicios cuyo material principal es barra, barra Z, discos, mancuernas, kettlebell, máquina, multipower o polea. Con mancuernas y kettlebells, los kilos son **por pieza**. Bandas, fitball y similares no se miden en kilos (`sin-kg`); el peso corporal, tampoco.
- **Saltos de carga** (criterio propio, lo habitual en gimnasios españoles): barra, barra Z, discos y multipower 2,5 kg; mancuernas 1 kg hasta 10 kg y 2 kg por encima; kettlebell 4 kg; máquina 5 kg; polea 2,5 kg. El redondeo es **siempre hacia abajo**.

## 3. Limitaciones y riesgo (`limitaciones.ts`)

Se reconocen ocho zonas por palabras (comienzo de palabra, sin tildes; las palabras de menos de cuatro letras, como «pie», solo cuentan enteras para que «piernas» no se lea como «pie»):

| Zona | Palabras (resumen) | Excluye |
|---|---|---|
| Rodilla | rodilla, menisco, rótula, cruzado | Cuádriceps como principal; patrón dominante de rodilla; sentadillas, zancadas, saltos, extensión de rodilla, curl femoral; estiramientos de rodillas |
| Tobillo | tobillo, pie, Aquiles, talón, fascitis, esguince | Gemelos como principal; dominante de rodilla; acarreo; zancadas, saltos, gemelos |
| Cadera | cadera, ingle, pubis | Glúteos, aductores y abductores como principales; dominantes de cadera y de rodilla; zancadas, saltos, elevaciones de piernas |
| Lumbar | lumbar, lumbago, espalda, ciática, hernia, disco, columna | Zona lumbar como principal **o secundaria**; dominante de cadera; acarreo; bisagras, extensiones lumbares, giros y flexiones laterales; barra sobre la espalda, remo con barra, press militar de pie, rueda abdominal, remoergómetro |
| Hombro | hombro, manguito, rotador, clavícula | Hombros como principal; empuje y tracción verticales; fondos, pullover, aperturas, remo al mentón; press con barra o multipower |
| Codo | codo, epicondilitis, tenista, golfista | Bíceps, tríceps y antebrazos como principales; press cerrado, fondos, curls y extensiones |
| Muñeca | muñeca, mano, carpiano, dedo | Antebrazos como principal; flexiones y apoyos en las manos; press con barra; curl con barra recta |
| Cuello | cuello, cervical, latigazo, nuca | Cuello y trapecios como principales; encogimientos, crunch, estiramientos de cuello; barra sobre la espalda, press militar con barra |

Todas las exclusiones son **criterio propio** y deliberadamente amplias: con «rodilla» o «cadera» desaparece casi todo el trabajo de pierna, y con «lumbar» desaparecen también las sentadillas (la base las marca con zona lumbar como secundaria). El plan lo avisa (`volumen-bajo` con causa `sin-ejercicios`).

**Ejercicios de riesgo** (de los 45 casos dudosos de `herramientas/ejercicios/seleccion.txt`):

- **Nunca se proponen**: flexiones en pino, remo al mentón con barra y con banda, tirón alto sumo con kettlebell, fondos en banco, pullover con mancuerna, estiramiento de cuello tirando con las manos, sentadilla con salto, salto al cajón, escaladores y los dos isométricos de cuello.
- **Solo desde intermedio y nunca en modo prudente**: peso muerto convencional, buenos días con barra, curl nórdico, rueda abdominal, fondos en paralelas (pecho y tríceps), sentadilla frontal con barra, elevación de piernas colgado.
- El resto de casos dudosos son sobre todo de redacción de las instrucciones o de nivel y no se excluyen; el usuario puede registrar cualquier ejercicio aunque el motor no lo proponga.

## 4. Nivel efectivo

El nivel con que se eligen ejercicios es el declarado, rebajado por la prueba de nivel si procede, y «principiante» en modo prudente. Un ejercicio se propone solo si su nivel (el de la fuente, sin revisar) es igual o menor. Los niveles de experiencia del cuestionario (menos de 6 meses, de 6 meses a 2 años, más de 2 años) siguen sin verificar (pendiente de la Fase 1).

## 5. Prueba de nivel (`prueba.ts`, `rm.ts`)

### Protocolo

- **Fuerza**: un ejercicio por patrón (empuje, tracción, rodilla, cadera y núcleo), el primero permitido de una lista por preferencia: máquinas y mancuernas antes que barra (son más fáciles de hacer bien y de soltar con seguridad), y al final las versiones con el propio cuerpo. Por ejemplo, en el gimnasio: press de pecho en máquina, remo en polea baja, prensa, hip thrust con barra y plancha. En casa sin material: flexiones, sentadilla sin peso, puente de glúteos y plancha (no hay prueba de tracción posible).
  - Con kilos: dos series de calentamiento; una serie con una carga para **5 a 10 repeticiones**, parando con **al menos 1 en reserva** o cuando la técnica empiece a fallar. Se apuntan kilos, repeticiones y cuántas más se podrían haber hecho. En modo prudente: **5 a 7 repeticiones con 3 en reserva**.
  - Con el propio cuerpo: repeticiones con buena técnica hasta quedar a 1 de la reserva (3 en prudente), con **tope de 30**; plancha hasta que se deshaga la postura, con **tope de 90 s**.
- **Resistencia**: bicicleta estática, elíptica o cinta en el gimnasio; andar fuera. Ritmo moderado («puedes hablar con frases cortas, pero no cantar»), **tope de 20 minutos**, y parar enseguida con dolor en el pecho, mareo o falta de aire. No estima el VO2máx: sin pulsómetro no hay una prueba validada sencilla. Con reloj, la de la milla de Rockport (Kline y otros, 1987) sería una opción.
- **Movilidad**: sentadilla profunda con los talones en el suelo, tocar la punta de los pies, brazos arriba contra la pared y manos a la espalda (esta última se parece a la del Senior Fitness Test de Rikli y Jones, pero la puntuación aquí es cualitativa: bien, limitada o molestia). Se salta la que toca una zona ya limitada.
- Todas las cifras del protocolo (5-10 repeticiones, 30 repeticiones, 90 s, 20 minutos) son **criterio propio**.

### Fórmula del 1RM

**Brzycki (1993)**: 1RM = kg × 36 / (37 − r), con r las repeticiones hasta el fallo = hechas + en reserva.

- Se suman como mucho **3 repeticiones en reserva** (`RIR_MAXIMO_CONTADO`): la estimación del RIR es menos fiable lejos del fallo (Zourdos y otros, 2016).
- Por encima de **10 repeticiones** hasta el fallo se calcula con 10 y se marca como subestimada (la fórmula pierde precisión con muchas repeticiones; LeSuer y otros, 1997; Reynolds, Gordon y Robergs, 2006).
- Se prefiere a la de Epley (1RM = kg × (1 + r/30)) porque por debajo de 10 repeticiones da un 1RM algo menor, más prudente; en 10 coinciden. Ejemplo: 100 kg × 5 → Brzycki 112,5 kg, Epley 116,7 kg.
- Al revés, la carga para r repeticiones con RIR en reserva: kg = 1RM × (37 − (r + RIR)) / 36. Con 10 repeticiones al fallo sale el 75 % del 1RM y con 5, el 88,9 %.

### Valoración

- **Nivel**: el declarado, o «principiante» si hubo **molestias** en cualquier prueba o **no pudo hacer** alguna. Nunca sube. Se guarda la fuerza relativa (1RM / peso corporal) para cuando el revisor decida si deben usarse estándares de fuerza; hoy no decide nada.
- **Molestias**: la zona se trata como una limitación (empuje y tracción → hombro; rodilla → rodilla; cadera y núcleo → lumbar; sentadilla profunda → rodilla, cadera y tobillo; tocar los pies → lumbar; las de hombro → hombro).
- **Movilidad limitada**: añade estiramientos de esa zona a la vuelta a la calma.
- **Minutos de cardio** de partida: los de la prueba, entre 5 y 30; sin prueba, 15 (10 en modo prudente). Criterio propio.
- **Cargas de partida**: para el mínimo del rango con el RIR de la semana, redondeadas hacia abajo. Ejemplo: 1RM de 80 kg en press de máquina, intermedio, primera semana (6 repeticiones con 3 en reserva): 80 × 28 / 36 = 62,2 → **60 kg**.
- **Sin prueba ni registros**: carga provisional «a elegir» con **al menos 3 repeticiones en reserva** (`RIR_CARGA_PROVISIONAL`), marcada como tal (aviso `cargas-provisionales`). No se inventa ninguna cifra de kilos; lo que el usuario registre esa sesión es la referencia de la siguiente.
- La prueba conviene repetirla al empezar un bloque nuevo (`siguienteSemanaDelBloque` devuelve `nuevoBloque`). Cada cuánto exactamente: pendiente del revisor.

## 6. Volumen semanal (`prescripcion.ts`, `volumen.ts`)

Series efectivas por semana de cada grupo con objetivo (pecho, espalda, hombros, bíceps, tríceps, cuádriceps, isquiotibiales, glúteos, gemelos y abdomen):

| Perfil | Mínimo | Objetivo | Máximo |
|---|---|---|---|
| Prudente | 4 | 6 | 8 |
| Principiante | 6 | 8 | 10 |
| Intermedio | 10 | 12 | 16 |
| Avanzado | 12 | 15 | 20 |

- Fuentes: Schoenfeld, Ogborn y Krieger (2017) encontraron más ganancia con 10 o más series semanales por grupo; Baz-Valle y otros (2022) proponen 12-20 en entrenados. El modo prudente sigue a ACSM (2009) y Fragala y otros (2019). **Los cortes por nivel son criterio propio.**
- **Recuento**: una serie cuenta 1 para los grupos de los músculos principales del ejercicio y **0,5** para los secundarios, una sola vez por grupo (un remo cuenta 1 para la espalda aunque trabaje dorsales y espalda media). La espalda junta dorsales y espalda media.
- Los demás grupos (trapecios, zona lumbar, antebrazos, aductores, abductores, cuello) solo reciben trabajo indirecto y solo tienen máximo (el del perfil).
- Un grupo sin ningún ejercicio posible (por material o limitaciones) no tiene mínimo, pero se avisa.
- **Topes** (criterio propio): series del mismo grupo en una sesión, 6 (prudente), 8 (principiante) o 10; series por ejercicio, 3 (prudente), 4 (principiante) o 5; series de base al abrir un ejercicio, 2 (prudente) o 3; mínimo 2 por ejercicio (1 en descarga o en planes reducidos); 8 ejercicios por sesión como mucho.
- **Garantía**: el volumen nunca pasa del máximo; si en una semana de carga un grupo queda por debajo del mínimo, el plan lo dice (`volumen-bajo`, causa `tiempo-o-topes` o `sin-ejercicios`).

## 7. Intensidad, descansos y días

**Repeticiones por serie** (ACSM 2009: 8-12 en principiantes, 1-12 periodizado en avanzados; Fragala y otros 2019 para mayores; los rangos concretos son criterio propio):

| Perfil | Compuestos | Aislamiento | Peso corporal | Isométricos |
|---|---|---|---|---|
| Prudente | 10-15 | 12-15 | 5-15 | 15-30 s |
| Principiante | 8-12 | 10-15 | 5-20 | 20-45 s |
| Intermedio | 6-10 | 10-15 | 5-20 | 20-60 s |
| Avanzado | 5-8 | 8-12 | 5-20 | 20-60 s |

Compuesto es cualquier ejercicio de patrón de empuje, tracción, dominante de rodilla o de cadera, o acarreo.

**Repeticiones en reserva por semana del bloque** (escala de Zourdos y otros, 2016, y Helms y otros, 2016; nunca 0, Refalo y otros, 2023; los valores son criterio propio): prudente 3-3-3; principiante 3-2-2; intermedio 3-2-1; avanzado 2-1-1; descarga 4 o más. La intensidad sube a lo largo del bloque acercándose al fallo sin llegar.

**Descansos** (ACSM 2009: 2-3 min en multiarticulares pesados, 1-2 min en el resto; Grgic y otros, 2018): compuestos 120 s (150 s en avanzado); aislamiento 75 s (90 s en prudente y avanzado); isométricos 60 s.

**Series de aproximación**: una, en los dos primeros ejercicios compuestos con kilos de cada sesión. Criterio propio.

**Días de fuerza por semana** (ACSM 2009; Chodzko-Zajko y otros, 2009): principiante 3, intermedio 4, avanzado 6, prudente 3. Si el usuario marca más días, los sobrantes son de **cardio suave** (andar, bicicleta… a ritmo moderado, con estiramientos al final), dejando siempre **al menos un día sin nada** (criterio propio). El cardio empieza con los minutos de la prueba y sube 5 minutos por semana del bloque, con tope de 60 (criterio propio; la OMS, Bull y otros 2020, recomienda 150-300 minutos semanales de actividad moderada). Correr no se propone en modo prudente ni con limitaciones de rodilla, tobillo, cadera o zona lumbar; con ellas queda andar.

**Elección de días**: entre los disponibles, la combinación con más separación mínima entre sesiones, menos días seguidos y menos dispersión; a igualdad, la más temprana. Si dos sesiones que cargan los mismos grupos quedan en días seguidos (inevitable, por ejemplo, con solo sábado y domingo), se avisa (`dias-seguidos`).

## 8. Plantillas y reparto de series (`plantillas.ts`, `generador.ts`)

| Días de fuerza | Sesiones |
|---|---|
| 1 | Cuerpo completo A |
| 2 | Cuerpo completo A, B |
| 3 | Cuerpo completo A, B, A |
| 4 | Torso A, pierna A, torso B, pierna B |
| 5 | Torso A, pierna A, torso B, pierna B, cuerpo completo A |
| 6 | Empuje, tirón, pierna A, empuje, tirón, pierna B |

Con 2 días o más cada grupo se trabaja al menos dos veces por semana (Schoenfeld, Ogborn y Krieger, 2016). Cada plantilla es una lista de **huecos** por orden de prioridad (primero los compuestos grandes, al final aislamientos y abdomen). Cuerpo completo A: sentadilla, press de pecho, remo, bisagra, press de hombro, bíceps, tríceps, gemelos, abdomen. Cuerpo completo B: puente, jalón, press inclinado, zancada, elevación lateral, femoral, tríceps, bíceps, abdomen. El resto, en el código. **Criterio propio.**

**Elección del ejercicio de cada hueco**: entre los permitidos de su patrón y grupo (y de sus familias, si hay alguno), con un azar reproducible por semilla. Pesos (criterio propio): lo que coincide con algo que le gusta ×3; lo que ya tiene carga de referencia ×4; máquinas y poleas ×1,5 para principiantes y en modo prudente; en el gimnasio, peso corporal ×0,5 y bandas o fitball ×0,2. No se repite un ejercicio en dos huecos si hay alternativa. Con la semana anterior (`anterior`) se **conservan los mismos ejercicios** mientras sigan permitidos, para poder progresar; la semilla debería cambiar solo al empezar un bloque.

**Reparto de las series**, en dos pasos:

1. **Estructura**: los huecos se abren por orden de prioridad, alternando sesiones, con sus series de base (o con 2 si no caben) mientras el grupo principal no haya llegado a su objetivo. Lo que no cabe se queda fuera.
2. **Relleno**: series sueltas en los ejercicios ya abiertos cuyo grupo principal aún necesite volumen, por orden de prioridad y empezando por la sesión menos llena; primero hasta el mínimo de cada grupo y después hasta el objetivo.

En los dos pasos se respetan el máximo semanal de cada grupo, el tope por sesión, el tope por ejercicio, el número de ejercicios y los minutos. La descarga es la misma semana con la mitad de las series (redondeando; mínimo 1).

## 9. Progresión y periodización (`progresion.ts`)

**Bloques** de 4 semanas: semanas 0, 1 y 2 de carga y semana 3 de **descarga** (Bell y otros, 2023: descargas cada 4-8 semanas). En descarga: series × 0,5 (Bell y otros: bajar el volumen un 30-50 %), carga × 0,9 sobre la última semana de carga y RIR 4 o más (criterio propio).

**Carga sugerida** con la última sesión que no fue de descarga (doble progresión; los umbrales son criterio propio salvo el tope):

| Lo registrado | Siguiente sesión |
|---|---|
| Todas las series previstas en lo alto del rango, sin quedar más cerca del fallo de lo previsto | **Sube el salto mínimo** del material, si no pasa del **10 %** (**5 %** en modo prudente); objetivo, el mínimo del rango. Si el salto pasa del tope (de 10 a 12 kg en mancuernas es un 20 %), se mantiene la carga y se busca el máximo del rango |
| Dentro del rango | Misma carga, una repetición más que la peor serie |
| La mitad o más de las series por debajo del mínimo | Carga × 0,9 |
| Menos series de las previstas | Misma carga, mismas repeticiones (sin reproches: no se recupera lo perdido) |
| 14 días o más sin hacerlo | Carga × 0,9; 28 días o más, × 0,8 |
| Peso corporal o bandas | Progresa por repeticiones (+1) o segundos (+5); en lo alto del rango sugiere una variante más difícil |

- **Tope de subida**: ACSM (2009) recomienda subir un 2-10 % al superar las repeticiones previstas; se toma el 10 % como techo que nunca se pasa. La subida real es siempre el salto mínimo disponible. El 5 % en modo prudente y los factores de bajada y de vuelta tras un parón (en la línea de Mujika y Padilla, 2000, sobre la pérdida lenta de fuerza en las primeras semanas) son criterio propio.
- **Garantía** (probada con 3000 registros al azar): la carga nunca supera la última registrada por más del tope.
- **Semana del bloque** (`siguienteSemanaDelBloque`): si se hizo menos de la mitad de las sesiones previstas, se **repite la semana** en vez de avanzar (criterio propio); la descarga no se repite nunca. Al acabar la descarga empieza un bloque nuevo.

## 10. Tiempos (`tiempos.ts`)

Criterio propio, a propósito holgado: 3 s por repetición (contando las del máximo del rango), 10 s para preparar cada serie, el descanso después de cada serie (también de la última, que sirve para cambiar de ejercicio), 60 s para cambiar de ejercicio y la serie de aproximación con 60 s de descanso. Calentamiento general de 5 minutos y vuelta a la calma de 3 (4 y 1 en sesiones de menos de 30 minutos), con dos ejercicios de movilidad de 45 s y dos estiramientos de 30 s. **Garantía**: ninguna sesión pasa de sus minutos.

## 11. Recuperación (`recuperacion.ts`)

Entradas: horas dormidas anoche (de Salud o a mano) y **energía del día de 1 a 5** (1 muy baja, 2 baja, 3 normal, 4 buena, 5 muy buena).

| Estado | Cuándo | Ajuste |
|---|---|---|
| Normal | 6 horas o más y energía 3 o más | La sesión no cambia (nunca se sube nada) |
| Reducir | Menos de 6 horas o energía 2 | Una serie menos por ejercicio (mínimo 1), carga × 0,9, una repetición más en reserva, una repetición menos de objetivo, cardio × 0,75 |
| Suave | Menos de 5 horas o energía 1 | La mitad de las series, carga × 0,8, dos repeticiones más en reserva, objetivo en el mínimo del rango, cardio × 0,5 |

El consenso de la AASM y la SRS (Watson y otros, 2015) recomienda 7 horas o más; la falta de sueño empeora el rendimiento (Craven y otros, 2022). Los cortes de 6 y 5 horas, la escala de energía y los factores son **criterio propio**. **Garantía** (probada con 400 combinaciones): ninguna serie, carga, objetivo ni minuto de cardio sube y el RIR no baja. El pulso en reposo de Salud todavía no se usa: falta decidir con el revisor cuánto debe subir sobre lo habitual para reducir.

## 12. Vida real (`vidaReal.ts`)

- **Equivalentes** de un ejercicio: primero sus alternativas de la base, después los de su familia, después los que encajan en su hueco y por último los de su patrón; todos permitidos y con algún músculo principal en común.
- **Cambiar un ejercicio**: solo por un equivalente que no esté ya en la sesión; mantiene las series (o las baja hasta que quepa) y calcula su prescripción y su carga (por elegir si no tiene registros).
- **Sesión alternativa**: *enfermedad*, descanso; *viaje*, el material que diga (por defecto ninguno) y 30 minutos como mucho; *sin material*, solo el propio cuerpo; *poco tiempo*, los minutos que diga (10 como mínimo). Cada ejercicio se sustituye por un equivalente posible o se quita (se devuelve aparte); nunca hay más series que las previstas. Para caber: primero todo a 2 series, después se quitan ejercicios del final, después series del último. Criterio propio.
- **Mover una sesión**: a un día libre, o se intercambian si el día ya tenía sesión; se avisa (sin impedirlo) si quedan seguidas dos sesiones de los mismos grupos.

## 13. Ejemplo real

Hombre de 35 años, 80 kg, intermedio, gimnasio, lunes, miércoles y viernes, 60 minutos, sin limitaciones ni prueba hecha. Semilla 7, primera semana del bloque. Todo con RIR 3; compuestos 6-10 repeticiones y 120 s de descanso; aislamiento 10-15 y 75 s; cargas a elegir con al menos 3 en reserva.

| Día | Sesión (minutos estimados) | Ejercicios (series) |
|---|---|---|
| Lunes | Cuerpo completo A (59,0) | Sentadilla con mancuernas 3, press de banca con mancuernas 4, remo con mancuernas apoyado en banco inclinado 3, peso muerto rumano con barra 3, press Arnold 3 |
| Miércoles | Cuerpo completo B (59,0) | Hip thrust con barra 3, jalón al pecho con agarre ancho 4, flexiones con los pies elevados 3 (5-20), zancada con barra 3, extensión de tríceps en polea alta 3 |
| Viernes | Cuerpo completo A (59,7) | Sentadilla con mancuernas 4, press de banca con mancuernas 3, remo 3, peso muerto rumano 3, curl con barra Z y bandas 4 |

Volumen: pecho 10, espalda 10, hombros 13, bíceps 9, tríceps 9,5, cuádriceps 10, isquiotibiales 12,5, glúteos 11, gemelos 9,5 (todo indirecto) y abdomen 0. Avisos: bíceps, tríceps, gemelos y abdomen por debajo de 10; 13 cargas provisionales. Con 75 minutos solo queda corto el abdomen. La descarga de esa semana: 2 series de cada ejercicio con RIR 4. Con 5,5 horas de sueño, el lunes queda en 2-3 series por ejercicio con RIR 4. Sin material, el lunes queda en sentadilla sin peso y flexiones (remo, peso muerto rumano y press Arnold no tienen equivalente sin material en la base).

## 14. Resultados medidos

- **Pruebas**: 107 en `src/motor/entreno/` (8 archivos). Casos calculados a mano (1RM, carga de partida, redondeos, cada regla de progresión, semáforo, ajustes) y garantías recorriendo 150 perfiles al azar (nivel, días, minutos de 15 a 120, lugar, siete combinaciones de material, diez de limitaciones, gustos, edades de 19 a 80, salud delicada) con dos semillas y las cuatro semanas del bloque: cumplen el comprobador, nunca hay ejercicio sin material ni excluido por una limitación, cada sesión cabe, el volumen no pasa del máximo y avisa si no llega al mínimo, la descarga baja el volumen, el modo prudente respeta sus límites, misma entrada da el mismo plan, «requiere profesional» nunca tiene plan, las subidas no pasan del tope y la recuperación nunca sube nada.
- **Rendimiento** en el PC de desarrollo: preparar el contexto, menos de 1 ms; la primera semana, unos 4 ms; después, 0,5-0,7 ms por semana de media. Las pruebas fijan topes de 200 ms para una semana y 3 s para cien. No medido en un iPhone.

## 15. Limitaciones conocidas y lo que falta en la base

- **Huecos de la base** que dejan grupos sin trabajar: no hay tracción sin barra (remo con banda o con toalla), así que **sin barra de dominadas ni máquinas no se entrena la espalda** y la prueba de tracción no se puede hacer; no hay bisagra ni isquiotibiales sin material; el press de hombro con mancuernas y la elevación de talones con mancuernas están marcados como intermedio, así que un principiante en casa no tiene hombro ni gemelos directos; no hay bíceps, tríceps ni gemelos sin material; faltan plancha lateral, bird dog y antirrotación sin polea; la elíptica y el remoergómetro están como intermedio; no existen andar, correr, bicicleta de exterior ni nadar (el motor los propone como texto, sin ficha).
- **Clasificación de la base sin revisar**: niveles, patrones y familias son de la fuente o nuestros; las exclusiones y los huecos dependen de ellos.
- **La base no dice qué carga cada articulación** (impacto, carga axial, apoyo en manos): por eso las reglas de zona usan listas de identificadores. Añadir esos campos a la base haría las reglas más limpias.
- **Volumen con poco tiempo**: con el modelo de tiempos holgado, tres sesiones de 60 minutos dejan a un intermedio justo en el mínimo de los grupos grandes y por debajo en los pequeños. Se avisa; no se recortan descansos.
- **El recuento fraccionado infla los hombros** (los press y los remos cuentan como secundario) y su máximo frena a veces otras series.
- **Elección al azar**: a veces sale algo raro (curl con bandas en el gimnasio) aunque pese menos; se puede cambiar.
- **Sin estándares de fuerza**: el nivel solo se rebaja por molestias o pruebas no completadas.
- **El texto de los pasos de la prueba** es provisional, para el redactor; no se ha pasado por él.
- Las palabras de salud («dolor», «lesión») activan el modo prudente con casi cualquier frase que las lleve. Es a propósito, pero puede ser demasiado.

## 16. Fuentes (todas citadas de memoria; ninguna consultada en este encargo)

1. Brzycki M. (1993). Strength testing: predicting a one-rep max from reps-to-fatigue. *Journal of Physical Education, Recreation & Dance*, 64(1), 88-90.
2. Epley B. (1985). *Poundage chart*. Boyd Epley Workout, Lincoln (Nebraska). Solo para comparar.
3. LeSuer D. A., McCormick J. H., Mayhew J. L., Wasserstein R. L. y Arnold M. D. (1997). The accuracy of prediction equations for estimating 1-RM performance in the bench press, squat, and deadlift. *Journal of Strength and Conditioning Research*, 11(4), 211-213.
4. Reynolds J. M., Gordon T. J. y Robergs R. A. (2006). Prediction of one repetition maximum strength from multiple repetition maximum testing and anthropometry. *Journal of Strength and Conditioning Research*, 20(3), 584-592.
5. Zourdos M. C. y otros (2016). Novel resistance training-specific rating of perceived exertion scale measuring repetitions in reserve. *Journal of Strength and Conditioning Research*, 30(1), 267-275.
6. Helms E. R., Cronin J., Storey A. y Zourdos M. C. (2016). Application of the repetitions in reserve-based rating of perceived exertion scale for resistance training. *Strength and Conditioning Journal*, 38(4), 42-49.
7. Refalo M. C., Helms E. R., Trexler E. T., Hamilton D. L. y Fyfe J. J. (2023). Influence of resistance training proximity-to-failure on skeletal muscle hypertrophy: a systematic review with meta-analysis. *Sports Medicine*, 53(3), 649-665.
8. American College of Sports Medicine (2009). Position stand: Progression models in resistance training for healthy adults. *Medicine & Science in Sports & Exercise*, 41(3), 687-708.
9. Schoenfeld B. J., Ogborn D. y Krieger J. W. (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass: a systematic review and meta-analysis. *Journal of Sports Sciences*, 35(11), 1073-1082.
10. Schoenfeld B. J., Ogborn D. y Krieger J. W. (2016). Effects of resistance training frequency on measures of muscle hypertrophy: a systematic review and meta-analysis. *Sports Medicine*, 46(11), 1689-1697.
11. Baz-Valle E., Balsalobre-Fernández C., Alix-Fages C. y Santos-Concejero J. (2022). A systematic review of the effects of different resistance training volumes on muscle hypertrophy. *Journal of Human Kinetics*, 81, 199-210.
12. Pelland J. C. y otros (2024). The resistance training dose response: meta-regressions exploring the effects of weekly volume and frequency on muscle hypertrophy and strength gains. **No sé si está publicada o es un preprint**: verificar.
13. Grgic J., Schoenfeld B. J., Skrepnik M., Davies T. B. y Mikulic P. (2018). Effects of rest interval duration in resistance training on measures of muscular strength: a systematic review. *Sports Medicine*, 48(1), 137-151.
14. Bell L., Strafford B. W., Coleman M., Androulakis Korakakis P. y Nolan D. (2023). Integrating deloading into strength and physique sports training programmes: an international Delphi consensus approach. *Sports Medicine - Open*, 9, 87.
15. Chodzko-Zajko W. J. y otros (2009). American College of Sports Medicine position stand: Exercise and physical activity for older adults. *Medicine & Science in Sports & Exercise*, 41(7), 1510-1530.
16. Fragala M. S. y otros (2019). Resistance training for older adults: position statement from the National Strength and Conditioning Association. *Journal of Strength and Conditioning Research*, 33(8), 2019-2052.
17. Garber C. E. y otros (2011). American College of Sports Medicine position stand: Quantity and quality of exercise for developing and maintaining cardiorespiratory, musculoskeletal, and neuromotor fitness in apparently healthy adults. *Medicine & Science in Sports & Exercise*, 43(7), 1334-1359.
18. Bull F. C. y otros (2020). World Health Organization 2020 guidelines on physical activity and sedentary behaviour. *British Journal of Sports Medicine*, 54(24), 1451-1462.
19. Watson N. F. y otros (2015). Recommended amount of sleep for a healthy adult: a joint consensus statement of the American Academy of Sleep Medicine and Sleep Research Society. *Sleep*, 38(6), 843-844.
20. Craven J. y otros (2022). Effects of acute sleep loss on physical performance: a systematic review and meta-analysis. *Sports Medicine*, 52(11), 2669-2690.
21. Mujika I. y Padilla S. (2000). Detraining: loss of training-induced physiological and performance adaptations. Part I. *Sports Medicine*, 30(2), 79-87.
22. Kline G. M. y otros (1987). Estimation of VO2max from a one-mile track walk, gender, age, and body weight. *Medicine & Science in Sports & Exercise*, 19(3), 253-259. Solo como opción futura.
23. Rikli R. E. y Jones C. J. (2001). *Senior Fitness Test Manual*. Human Kinetics. Solo como inspiración de una comprobación de movilidad.

## 17. Lista para el revisor científico

1. **Fórmula del 1RM**: Brzycki con tope de 10 repeticiones hasta el fallo y hasta 3 repeticiones en reserva sumadas. ¿Es aceptable estimar con RIR declarado en vez de ir al fallo?
2. **Protocolo de fuerza**: 5-10 repeticiones dejando 1 en reserva (5-7 dejando 3 en modo prudente), dos series de calentamiento, ejercicios por orden de preferencia (máquinas primero). ¿Es seguro para un principiante sin supervisión?
3. **Pruebas sin carga**: topes de 30 repeticiones y 90 s de plancha.
4. **Prueba de resistencia**: 20 minutos a ritmo moderado con la prueba del habla, sin estimar el VO2máx; avisos de parada (dolor en el pecho, mareo, falta de aire).
5. **Movilidad**: las cuatro comprobaciones y su lectura cualitativa; que una molestia se trate como limitación de esa zona.
6. **Nivel por la prueba**: solo se rebaja (molestia o prueba no completada). ¿Deben usarse estándares de fuerza relativa? ¿Con qué fuente?
7. **Volumen semanal por perfil** (4-6-8, 6-8-10, 10-12-16, 12-15-20) y el recuento fraccionado (secundario 0,5). ¿Mismos rangos para grupos pequeños (bíceps, gemelos, abdomen) que para grandes?
8. **Topes**: series por grupo y sesión (6, 8, 10), series por ejercicio (3, 4, 5), series de base (2 o 3), 8 ejercicios por sesión.
9. **Repeticiones por perfil** (tabla del apartado 7), en especial 5-8 en compuestos para avanzados y el rango ancho de 5-20 con peso corporal.
10. **RIR por semana** (3-2-1 en intermedios, 2-1-1 en avanzados, 3 siempre en prudente) y RIR 4 en descarga.
11. **Descansos**: 120 s compuestos, 75-90 s aislamiento, 150 s compuestos en avanzados.
12. **Días de fuerza** por nivel (3, 4, 6; 3 en prudente) y el resto como cardio suave, con un día de descanso mínimo.
13. **Plantillas y divisiones** (apartado 8): orden de prioridad de los huecos y que en cuerpo completo el press de hombro vaya en quinto lugar.
14. **Descarga**: cada 4 semanas, series × 0,5, carga × 0,9, RIR 4. ¿Igual para principiantes, que quizá no la necesiten tan a menudo?
15. **Progresión**: salto mínimo con tope del 10 % (5 % prudente); bajar un 10 % si la mitad de las series quedan cortas; repetir si se hacen menos series; retomar con −10 % a los 14 días y −20 % a los 28; repetir la semana si se hace menos de la mitad.
16. **Saltos de carga por material** y el redondeo siempre hacia abajo; kilos por mancuerna.
17. **Cargas provisionales sin prueba**: elegir con 3 repeticiones en reserva, sin cifra de kilos. ¿Hace falta dar una orientación numérica?
18. **Recuperación**: cortes de 6 y 5 horas de sueño, escala de energía de 1 a 5, factores de reducción. ¿Debe entrar el pulso en reposo de Salud y con qué umbral?
19. **Modo prudente**: activarlo también por limitaciones no reconocidas o con palabras como «dolor» o «lesión»; edad de 65 años.
20. **Tablas de exclusión por zona** (apartado 3): si son demasiado amplias (rodilla o cadera dejan casi sin pierna; lumbar quita sentadillas) o les falta algo.
21. **Ejercicios de riesgo**: la lista de excluidos y la de «solo desde intermedio» (apartado 3), y si alguno de los 45 casos dudosos debería añadirse.
22. **Cardio**: correr prohibido con limitaciones de rodilla, tobillo, cadera o zona lumbar y en modo prudente; bicicleta y elíptica también fuera con rodilla (la base las marca con cuádriceps como principal); andar siempre permitido; subida de 5 minutos por semana.
23. **Sesión reducida**: viaje de 30 minutos por defecto; orden de recorte (todo a 2 series, después quitar ejercicios del final).
24. **Calentamiento y vuelta a la calma**: 5 y 3 minutos (4 y 1 en sesiones cortas), una serie de aproximación en los dos primeros compuestos con kilos, estiramientos de 30 s.
25. **Las fuentes del apartado 16**, todas citadas de memoria.

## Propuestas para el director de proyecto (este encargo no puede tocar esos archivos)

- `CLAUDE.md`, tabla de decisiones: «Motor de entrenamiento | `src/motor/entreno/`, código puro con catálogo como parámetro; 1RM por Brzycki, bloques de 3 + 1 semanas, tope de subida del 10 % (5 % prudente); pendiente del revisor científico. Motivo: mismas reglas que el motor de dietas».
- `CLAUDE.md`: «Gimnasio = todo el material de la base. Motivo: el cuestionario no distingue el material del gimnasio; el usuario cambia lo que falte».
- `docs/referencias.md`: añadir las fuentes del apartado 16 cuando el revisor las verifique.
