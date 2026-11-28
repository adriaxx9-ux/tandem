# Referencias científicas del motor

Fuente de cada fórmula, constante y rango de `src/motor/`, con el valor que dice la fuente, el valor del código y el veredicto del revisor científico.

- **Primera pasada:** 27 de noviembre de 2026. Alcance: `tipos.ts`, `validacion.ts`, `energia.ts`, `objetivo.ts`, `macros.ts`, `hidratacion.ts` y sus pruebas (commit `634fd3e`). Los apartados 1 a 14 describen el código de esa pasada.
- **Segunda pasada:** 27 de noviembre de 2026, sobre el motor corregido, con `seguridad.ts`, `plan.ts` y `plazo.ts` nuevos. El estado actual de cada cambio exigido y los veredictos nuevos están en el **apartado 15**, que manda sobre lo anterior donde difieran.
- **Veredictos:** *respaldado* (el valor coincide con la fuente y se usa para lo que la fuente lo propone), *aceptable con matices* (se puede usar, pero con las condiciones que se indican) y *no respaldado*.
- **Regla:** una fuente que no se ha podido leer no cuenta como verificada. Lo que queda sin verificar está en el apartado 14.

## Cómo se ha accedido a cada fuente

Toda la lectura se ha hecho en la web con una herramienta de extracción automática; las cifras que aquí figuran son las que esa lectura devolvió. PubMed y la revista de la EFSA bloquean la lectura directa, así que los resúmenes se han obtenido por el servicio oficial de datos de PubMed (E-utilities) y los textos completos abiertos por Europe PMC.

| Marca | Significado |
|---|---|
| **[C]** | Texto completo leído entero |
| **[P]** | Texto completo abierto, leída solo la primera parte (unos 100 000 caracteres); las tablas finales no se han visto |
| **[R]** | Solo el resumen (abstract) |
| **[S]** | Solo una fuente secundaria o un fragmento de buscador que cita la fuente; **no cuenta como verificada** |
| **[N]** | No se ha podido leer; **no verificada** |

---

## 1. Mifflin-St Jeor (`energia.ts`, `tmbMifflinStJeor`)

**Fuente [R].** Mifflin MD, St Jeor ST, Hill LA, Scott BJ, Daugherty SA, Koh YO. A new predictive equation for resting energy expenditure in healthy individuals. *Am J Clin Nutr.* 1990;51(2):241-7. DOI: 10.1093/ajcn/51.2.241. PMID 2305711.

| | Fuente | Código |
|---|---|---|
| Hombres | 10 × peso (kg) + 6,25 × altura (cm) − 5 × edad (años) + 5 | igual |
| Mujeres | 10 × peso (kg) + 6,25 × altura (cm) − 5 × edad (años) − 161 | igual |

Muestra del estudio: 498 personas sanas (247 mujeres, 251 hombres) de 19 a 78 años, con peso normal y con obesidad. Mide gasto en reposo (kcal/día).

**Apoyo [R].** Frankenfield D, Roth-Yousey L, Compher C. Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. *J Am Diet Assoc.* 2005;105(5):775-89. DOI: 10.1016/j.jada.2005.02.005. De las cuatro ecuaciones más usadas, Mifflin-St Jeor fue la que acertó dentro del ±10 % del valor medido en más personas.

**Veredicto: respaldado.** Matices que la app debe decir: es una estimación (error individual habitual de hasta un ±10 %) y la muestra original no incluía a nadie de más de 78 años.

## 2. "Katch-McArdle" (`energia.ts`, `tmbKatchMcArdle`)

**Fuente real de los números [R].** Cunningham JJ. Body composition as a determinant of energy expenditure: a synthetic review and a proposed general prediction equation. *Am J Clin Nutr.* 1991;54(6):963-9. DOI: 10.1093/ajcn/54.6.963. PMID 1957828. El resumen propone una ecuación general de gasto en reposo a partir de la masa libre de grasa con las constantes 370 y 21,6, que explica entre el 65 % y el 90 % de la variación. Es una síntesis de estudios de la década anterior, no una regresión sobre una muestra propia.

- Aviso de lectura: en el registro de PubMed la frase aparece escrita «REE = 370 +/- 21.6 x FFM». Todo indica que es una errata de transcripción del signo «+», pero no se ha podido abrir el artículo para confirmarlo.
- La atribución a "Katch-McArdle" (el manual *Exercise Physiology* de McArdle, Katch y Katch) **no se ha podido comprobar [N]**: el libro no es accesible. En la documentación debería llamarse "Cunningham (1991)".

**Antecedente [C].** Cunningham JJ. A reanalysis of the factors influencing basal metabolic rate in normal adults. *Am J Clin Nutr.* 1980;33(11):2372-4. DOI: 10.1093/ajcn/33.11.2372. Regresión: 501,6 + 21,6 × masa magra; ecuación propuesta: 500 + 22 × masa magra. Datos de 223 personas del estudio de Harris y Benedict de 1919; la masa magra **no se midió**, se estimó a partir de sexo, edad y peso. El propio autor da un error de predicción individual del 10 %.

| | Fuente | Código |
|---|---|---|
| Ecuación | 370 + 21,6 × masa libre de grasa (kg) | `370 + 21.6 * masaMagraKg` |

Contraste entre ecuaciones publicadas, para 64 kg de masa magra: Cunningham 1991 da 1752 kcal; Cunningham 1980, 1884 kcal; la ecuación de masa libre de grasa del propio artículo de Mifflin (19,7 × MLG + 413), 1674 kcal. Una dispersión del 12 % entre fuentes serias.

**Veredicto: aceptable con matices.** Las constantes coinciden con el resumen de Cunningham (1991). Solidez moderada: no es mejor que Mifflin-St Jeor salvo que el porcentaje de grasa esté bien medido; un error de 10 puntos en el porcentaje de grasa de una persona de 80 kg desplaza el resultado 173 kcal. **Cambio exigido C5** (apartado 13).

## 3. Factores de actividad (`energia.ts`, `FACTOR_ACTIVIDAD`)

| Nivel | Código |
|---|---|
| sedentario / ligero / moderado / alto / muy alto | 1,2 / 1,375 / 1,55 / 1,725 / 1,9 |

**Origen: no verificado [N].** Circulan como "factores de Harris-Benedict", pero no se ha encontrado ninguna fuente primaria que los derive ni que los valide; una fuente secundaria comercial los atribuye a un manual de fisiología del ejercicio de 1996 y afirma que no están en el estudio de 1919. No se ha localizado ninguna validación de estos cinco números aplicados sobre Mifflin-St Jeor.

**Referencia reconocida con la que compararlos [C].** FAO/OMS/UNU. *Human energy requirements. Report of a Joint FAO/WHO/UNU Expert Consultation, Rome, 17-24 October 2001.* FAO Food and Nutrition Technical Report Series 1. Roma: FAO; 2004. Capítulo 5: https://www.fao.org/4/y5686e/y5686e07.htm. Gasto total = metabolismo basal × nivel de actividad física (PAL). Estilo de vida sedentario o ligero: 1,40-1,69; activo o moderadamente activo: 1,70-1,99; vigoroso: 2,00-2,40; por encima de 2,40 es difícil de mantener; por debajo de 1,40 no es compatible con una vida normal a largo plazo.

**Veredicto: aceptable con matices.** Están dentro del rango fisiológico posible, pero su origen no se puede documentar y los dos niveles bajos (1,2 y 1,375) quedan por debajo del mínimo de la FAO para una persona que hace vida normal, es decir, tienden a infravalorar el gasto. Con objetivo de perder grasa eso significa un déficit real mayor que el planificado. Condiciones: el gasto diario se presenta como estimación de partida y se corrige con el peso real de las primeras semanas (recálculo semanal de la Fase 4). **Recomendado:** valorar subir "sedentario" a 1,4 (FAO). La prueba no debe decir que son "los cinco publicados".

## 4. 7700 kcal por kilo de peso (`objetivo.ts`, `KCAL_POR_KG_DE_PESO`)

**Origen [N].** Wishnofsky M. Caloric equivalents of gained or lost weight. *Am J Clin Nutr.* 1958;6(5):542-6. DOI: 10.1093/ajcn/6.5.542. Sin resumen disponible; no leído.

**Análisis de sus límites [C].** Hall KD. What is the required energy deficit per unit weight loss? *Int J Obes (Lond).* 2008;32(3):573-6. DOI: 10.1038/sj.ijo.0803720. La regla (3500 kcal por libra = 32,2 MJ/kg ≈ 7700 kcal/kg) supone que solo se pierde tejido adiposo con un 87 % de grasa. Se cumple aproximadamente en personas con más de 30 kg de grasa corporal; en personas más delgadas sobrestima el déficit necesario, porque parte de lo perdido es masa magra, mucho menos energética (unos 7,6 MJ/kg frente a 39,5 MJ/kg de la grasa). No sirve para predecir la pérdida a lo largo del tiempo porque no cuenta con la adaptación del gasto.

**[R]** Thomas DM, Martin CK, Lettieri S, et al. Can a weight loss of one pound a week be achieved with a 3500-kcal deficit? *Int J Obes (Lond).* 2013;37(12):1611-3. DOI: 10.1038/ijo.2013.51. La regla sobrestima mucho la pérdida real.
**[R]** Hall KD, Sacks G, Chandramohan D, et al. Quantification of the effect of energy imbalance on bodyweight. *Lancet.* 2011;378(9793):826-37. DOI: 10.1016/S0140-6736(11)60812-X. El peso responde despacio: la mitad del cambio final tarda alrededor de un año.

**Para ganar músculo [P].** Slater GJ, Dieter BP, Marsh DJ, Helms ER, Shaw G, Iraki J. Is an energy surplus required to maximize skeletal muscle hypertrophy associated with resistance training. *Front Nutr.* 2019;6:131. DOI: 10.3389/fnut.2019.00131. Un kilo de músculo almacena unos 5000-5200 kJ (unas 1200 kcal) y depositarlo cuesta entre 6050 y 7440 kJ (1450-1780 kcal): entre cuatro y seis veces menos que 7700 kcal. No existe una cifra de superávit basada en evidencia; se sugiere empezar con prudencia en 1500-2000 kJ/día (unas 360-480 kcal/día) y ajustar.

| Uso | Resultado del código (80 kg) | Lo que dicen las fuentes |
|---|---|---|
| Déficit al 0,5 %/sem | 440 kcal/día | Coherente como punto de partida |
| Superávit al 0,25 %/sem | 220 kcal/día | Slater: 360-480 kcal/día para empezar; Iraki: 10-20 % del gasto |
| Superávit al 0,5 %/sem | 440 kcal/día | Dentro de ambos intervalos |

**Veredicto: aceptable con matices.** Como regla para fijar el déficit o el superávit inicial vale; como predicción del peso futuro, no. Para ganar músculo el 7700 no tiene base fisiológica, pero el resultado que produce es prudente (igual o menor que lo publicado), que es el lado seguro. Condiciones: la app no promete kilos ni fechas, llama "orientativo" al ritmo y recalibra con el peso real.

## 5. Ritmos semanales (`objetivo.ts`, `RITMO_SEMANAL_PCT`)

**Pérdida: 0,5 % por defecto, 1 % máximo.**
- **[P]** Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. *J Int Soc Sports Nutr.* 2014;11:20. DOI: 10.1186/1550-2783-11-20. Recomienda perder entre el 0,5 % y el 1 % del peso por semana para conservar músculo, y más despacio cuanto más delgada esté la persona.
- **[R]** Garthe I, Raastad T, Refsnes PE, Koivisto A, Sundgot-Borgen J. Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes. *Int J Sport Nutr Exerc Metab.* 2011;21(2):97-104. DOI: 10.1123/ijsnem.21.2.97. Perder un 0,7 % semanal conservó (y aumentó) la masa magra mejor que un 1,4 %; los autores recomiendan el 0,7 %. El resumen parte del consejo general de perder de 0,5 a 1 kg por semana.

**Ganancia: 0,25 % por defecto, 0,5 % máximo.**
- **[P]** Iraki J, Fitschen P, Espinar S, Helms E. Nutrition recommendations for bodybuilders in the off-season: a narrative review. *Sports (Basel).* 2019;7(7):154. DOI: 10.3390/sports7070154. Entre el 0,25 % y el 0,5 % del peso por semana para principiantes e intermedios; más despacio en avanzados. Es una revisión narrativa; el cuerpo del texto escribe en un punto "kg" donde el resumen dice "%".

**Veredicto: respaldado** para personas sanas que entrenan fuerza. **Matiz:** las dos fuentes de pérdida estudian a personas delgadas o deportistas; en una persona de mucho peso, el 1 % supera el kilo semanal. **Cambio exigido C2.**

## 6. Mínimos calóricos (`objetivo.ts`, `MINIMO_KCAL`: 1200 mujer, 1500 hombre)

**Fuente [P].** Jensen MD, Ryan DH, Apovian CM, et al. 2013 AHA/ACC/TOS guideline for the management of overweight and obesity in adults. *Circulation.* 2014;129(25 Suppl 2):S102-38. DOI: 10.1161/01.cir.0000437739.71477.ee. Leídas las declaraciones de evidencia; la tabla de recomendaciones solo por fragmento de buscador **[S]**. Para crear el déficit se prescriben habitualmente 1200-1500 kcal/día en mujeres y 1500-1800 kcal/día en hombres, ajustadas al peso y la actividad, o un déficit de 500 o 750 kcal/día, o del 30 %. Las dietas de menos de 800 kcal/día se describen siempre con supervisión médica.

| | Fuente | Código |
|---|---|---|
| Mujer | 1200 es el extremo inferior de la prescripción habitual | 1200 |
| Hombre | 1500 es el extremo inferior de la prescripción habitual | 1500 |

**Veredicto: aceptable con matices.** Las cifras coinciden con el límite inferior de la guía, pero la guía es para adultos con sobrepeso u obesidad y no las presenta como "mínimo seguro". Como suelo absoluto de una app sin supervisión son adecuadas y no deben bajarse. No bastan por sí solas: para una persona delgada y activa, 1200 o 1500 kcal pueden ser demasiado poco. Lo que protege de verdad es el ritmo máximo, el tope absoluto (C2) y el bloqueo por peso bajo (C1). El umbral de disponibilidad energética del consenso del COI sobre deficiencia energética en el deporte no se ha podido leer (apartado 14).

## 7. Proteína (`macros.ts`, `PROTEINA_G_POR_KG`)

| Objetivo | Código (mín - por defecto - máx, g/kg) | Fuente |
|---|---|---|
| Mantener | 1,4 - 1,6 - 2,0 | ISSN 2017: 1,4-2,0 g/kg/día |
| Ganar músculo | 1,6 - 1,8 - 2,2 | Iraki 2019: 1,6-2,2; Morton 2018: sin beneficio adicional por encima de 1,62 |
| Perder grasa | 1,6 - 2,0 - 2,4 | ISSN 2017 y Helms 2014: 2,3-3,1 g por kg de **masa magra** |

- **[P]** Jäger R, Kerksick CM, Campbell BI, et al. International Society of Sports Nutrition Position Stand: protein and exercise. *J Int Soc Sports Nutr.* 2017;14:20. DOI: 10.1186/s12970-017-0177-8. 1,4-2,0 g/kg/día bastan para la mayoría de personas que entrenan; en déficit calórico, personas entrenadas en fuerza pueden necesitar 2,3-3,1.
- **[R]** Aragon AA, Schoenfeld BJ, Wildman R, et al. International society of sports nutrition position stand: diets and body composition. *J Int Soc Sports Nutr.* 2017;14:16. DOI: 10.1186/s12970-017-0174-y. Precisa que ese 2,3-3,1 es por kilo de masa libre de grasa y para personas delgadas y entrenadas.
- **[R]** Morton RW, Murphy KT, McKellar SR, et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. *Br J Sports Med.* 2018;52(6):376-384. DOI: 10.1136/bjsports-2017-097608. 49 estudios, 1863 participantes.
- Helms 2014 **[P]** e Iraki 2019 **[P]**, ya citados.
- **[R]** Bauer J, Biolo G, Cederholm T, et al. Evidence-based recommendations for optimal dietary protein intake in older people: a position paper from the PROT-AGE Study Group. *J Am Med Dir Assoc.* 2013;14(8):542-59. DOI: 10.1016/j.jamda.2013.05.021. Mayores de 65: al menos 1,0-1,2 g/kg/día, más si entrenan; con enfermedad renal grave puede haber que limitarla.

Comprobación del rango de pérdida: 2,0 g por kg de peso equivalen a 2,35-2,67 g por kg de masa magra con un 15-25 % de grasa, dentro del 2,3-3,1 publicado.

**Veredicto: respaldado** para adultos sanos que entrenan fuerza. Matices: (a) son cifras de nutrición deportiva, muy por encima del mínimo poblacional; la app debe derivar a un profesional si hay enfermedad renal; (b) con pocas calorías, la proteína por kilo puede comerse más de la mitad de la energía del día: **cambio exigido C4**.

## 8. Grasa (`macros.ts`, `GRASA`)

| | Fuente | Código |
|---|---|---|
| Rango | 20-35 % de la energía | 20-35 % |
| Por defecto | dentro del rango | 25 % |
| Suelo | 0,5 g/kg/día (extremo inferior de Iraki 2019) | 0,5 g/kg de peso de referencia |

- **[S]** EFSA Panel on Dietetic Products, Nutrition and Allergies. Scientific Opinion on Dietary Reference Values for fats. *EFSA Journal* 2010;8(3):1461. Intervalo de referencia para adultos: 20-35 % de la energía. Visto solo en fragmentos que citan el dictamen; DOI no comprobado.
- Institute of Medicine. *Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids.* Washington, DC: The National Academies Press; 2005. Grasa 20-35 %, carbohidratos 45-65 %, proteína 10-35 % de la energía. El informe no se ha podido leer **[N]**; las cifras se han leído en la nota oficial de la propia institución **[C]** (segunda pasada, apartado 15).
- **[P]** Iraki 2019: 0,5-1,5 g/kg/día, que el artículo equipara a un 20-35 % de la energía.
- **[P]** Helms 2014: 15-30 % en preparación de competición; bajar del 20 % solo si hace falta para no recortar proteína o carbohidratos.

**Veredicto: respaldado** (rango y valor por defecto, con la salvedad de que las dos guías se han visto por vía secundaria y coinciden con una fuente leída). **Suelo de 0,5 g/kg: aceptable con matices** (es el extremo inferior de un intervalo, no un mínimo de seguridad establecido). Nota: `pctKcalMin` y `pctKcalMax` están declarados pero ninguna función los aplica.

## 9. Peso de referencia con IMC de 30 o más (`macros.ts`, `pesoDeReferenciaKg`)

**Fuente [C].** Weijs PJM. Protein requirement in obesity. *Curr Opin Clin Nutr Metab Care.* 2025;28(1):27-32. DOI: 10.1097/MCO.0000000000001087. La necesidad de proteína depende sobre todo de la masa libre de grasa; expresarla por kilo de masa magra es lo más correcto y ajustar el peso es lo más práctico. Propone calcular con el peso real **con un máximo del peso correspondiente a IMC 30**. Describe un ensayo (PROMISS) que usó como máximo el peso a IMC 25 hasta los 70 años y a IMC 27 después. Conclusión del autor: el conocimiento sobre la proteína en la obesidad es muy limitado.

| | Fuente | Código |
|---|---|---|
| Criterio | peso real, limitado al peso a IMC 30 (o a IMC 25 en un ensayo) | peso real si IMC < 30; peso a IMC 25 si IMC ≥ 30 |

**Veredicto: aceptable con matices.** La idea (no calcular sobre el peso graso) está respaldada; la forma no: tal como está hay un escalón en IMC 30. Con 175 cm, pasar de 91,5 a 92 kg baja la proteína de 183 g a 153 g. **Cambio exigido C3.** Evidencia débil y con desacuerdo: la app debe decirlo si explica este cálculo.

## 10. Agua (`hidratacion.ts`)

**Fuente [R].** EFSA Panel on Dietetic Products, Nutrition and Allergies. Scientific Opinion on Dietary Reference Values for water. *EFSA Journal* 2010;8(3):1459. DOI: 10.2903/j.efsa.2010.1459. Ingesta adecuada de agua total: 2,5 L/día en hombres y 2,0 L/día en mujeres. Incluye agua de bebida, bebidas de todo tipo y la humedad de los alimentos. Vale solo para temperatura moderada y actividad física moderada (PAL 1,6). El texto completo no se pudo abrir.

**Fuente [R].** Sawka MN, Burke LM, Eichner ER, Maughan RJ, Montain SJ, Stachenfeld NS. American College of Sports Medicine position stand. Exercise and fluid replacement. *Med Sci Sports Exerc.* 2007;39(2):377-90. DOI: 10.1249/mss.0b013e31802ca597. No da una cifra fija por hora: el objetivo es no perder más del 2 % del peso por deshidratación, con un plan individual porque el sudor varía mucho; se estima pesándose antes y después.

| | Fuente | Código | Veredicto |
|---|---|---|---|
| Agua total | 2,5 L hombre, 2,0 L mujer | 2500 / 2000 ml | **Respaldado** |
| Parte bebida | la EFSA asume un 20-30 % del agua en los alimentos, es decir, un 70-80 % bebido **[S]** | 80 % | **Aceptable con matices**: extremo alto del intervalo; dato visto solo por vía secundaria |
| Por hora de entreno | sin cifra fija; sudor habitual de 0,5 a 2,0 L/h **[S]** | +500 ml | **Aceptable con matices**: mínimo orientativo; puede quedarse corto con calor o sesiones largas |

Condiciones: presentarlo como orientación ("bebe según la sed; con calor o sesiones largas, más"). La función no limita los minutos de entrenamiento: con un dato absurdo devuelve litros absurdos (recomendación R2).

## 11. Límites de entrada (`validacion.ts`, `LIMITES`)

| Campo | Código | Comentario |
|---|---|---|
| Edad | 18-90 | Solo adultos: correcto. Mifflin-St Jeor se obtuvo con personas de 19 a 78 años; de 79 a 90 es una extrapolación |
| Peso | 35-300 kg | Filtro de erratas, sin base científica propia |
| Altura | 120-230 cm | Filtro de erratas |
| Grasa | 3-60 % | Filtro de erratas |

**Clasificación del IMC en adultos [C].** Organización Mundial de la Salud, Nutrition Landscape Information System: https://www.who.int/data/nutrition/nlis/info/malnutrition-in-women. Peso bajo: IMC < 18,5; delgadez: < 17,0; un IMC < 16,0 se asocia a un riesgo muy aumentado para la salud; normal 18,5-24,9; sobrepeso ≥ 25; obesidad ≥ 30. (Sobrepeso y obesidad confirmados también en la nota descriptiva de la OMS "Obesity and overweight".)

**Veredicto: aceptable con matices.** Los rangos sirven como filtro, pero no protegen: admiten combinaciones como 35 kg y 180 cm, y el motor planificaría un déficit a una persona con peso bajo. **Cambio exigido C1.**

## 12. Las pruebas

Todos los valores esperados de las pruebas se han recalculado de forma independiente y son correctos. Casos de contraste, uno por ecuación:

| Ecuación | Caso | Cálculo independiente | Prueba |
|---|---|---|---|
| Mifflin-St Jeor, hombre | 80 kg, 180 cm, 30 años | 800 + 1125 − 150 + 5 = 1780 | 1780 |
| Mifflin-St Jeor, mujer | 60 kg, 165 cm, 30 años | 600 + 1031,25 − 150 − 161 = 1320,25 | 1320,25 |
| Cunningham 1991 | 80 kg, 20 % de grasa (64 kg magros) | 370 + 1382,4 = 1752,4 | 1752,4 |
| Gasto diario | 1780 × 1,55 | 2759 | 2759 |
| Déficit | 80 kg al 0,5 %: 0,4 × 7700 / 7 | 440 | 440 |
| Mínimo | 1329,3 − 550 = 779,3 → 1200; ritmo real 0,2351 % | coincide | coincide |
| Macros | 2319 kcal, 80 kg: 160 / 64 / 276 g = 2320 kcal | coincide | coincide |
| Peso de referencia | 25 × 1,75² | 76,5625 | 76,5625 |
| Agua | 2500 × 0,8 + 166,7 → 2150 | 2150 | 2150 |

**Veredicto: aprobado con cambios.** Coeficientes de Mifflin-St Jeor y constantes de Cunningham contrastados con los resúmenes publicados. Faltan pruebas de los límites nuevos (C1-C4) y hay que corregir el comentario "los factores de actividad son los cinco publicados".

## 13. Cambios exigidos y recomendaciones

**Exigidos antes de que la app muestre un plan al usuario**

| | Dónde | Cambio | Fuente |
|---|---|---|---|
| C1 | `validacion.ts`, `objetivo.ts` | Con IMC < 18,5 no se permite el objetivo de perder grasa, y ningún plan de pérdida apunta por debajo de ese IMC. Con IMC < 16 no se calcula ningún plan y se deriva a un profesional | OMS (apartado 11) |
| C2 | `objetivo.ts` | Ritmo máximo de pérdida: el menor entre el 1 % del peso y 1 kg por semana | Garthe 2011; AHA/ACC/TOS 2013 (déficit de 500-750 kcal/día) |
| C3 | `macros.ts` | Peso de referencia sin escalón: `min(peso, peso a IMC 30)`. Alternativa válida: `min(peso, peso a IMC 25)` aplicado desde IMC 25 | Weijs 2025 |
| C4 | `macros.ts` | Nunca entregar un plan con 0 g de carbohidratos ni con más calorías que el objetivo. Si no caben, bajar primero la proteína hasta el mínimo de su rango; si aun así no caben, el plan no es válido y se sube el objetivo calórico. Los umbrales (carbohidratos mínimos, proteína máxima como % de la energía) quedan pendientes de verificar | IOM y EFSA, solo por vía secundaria (apartado 14) |
| C5 | `energia.ts` | No cambiar de ecuación solo porque exista un porcentaje de grasa. Mifflin-St Jeor por defecto; la ecuación de masa magra solo si el usuario declara una medición fiable. En textos y documentación, "Cunningham (1991)" | Frankenfield 2005; Cunningham 1991 |
| C6 | pruebas | Pruebas para C1-C5 y corregir el comentario de los factores de actividad | — |
| C7 | cuestionario y textos | Preguntar y derivar a un profesional en embarazo, lactancia, enfermedad renal, trastornos de la conducta alimentaria, medicación o enfermedad crónica. Decir que el gasto es una estimación (±10 %), que el ritmo es orientativo, que los mínimos no son una recomendación y que por encima de 78 años las fórmulas se extrapolan | Apartados 1, 4, 6, 7 y 10 |

**Recomendados**

- R1. Subir el factor "sedentario" de 1,2 a 1,4 (FAO/OMS/UNU), o documentar por escrito qué significa cada nivel.
- R2. Limitar los minutos de entrenamiento admitidos en `objetivoDeAguaMl` (por ejemplo, rechazar más de 300) y rechazar valores no finitos.
- R3. Mayores de 65 años: ritmo de pérdida por defecto, sin opción al máximo, y proteína nunca por debajo de 1,2 g/kg (PROT-AGE).
- R4. Aplicar de verdad los límites de grasa del 20-35 % o retirar las constantes que no se usan.

## 14. Sin verificar

| Punto | Por qué |
|---|---|
| Origen de los factores de actividad 1,2-1,9 | No se ha encontrado fuente primaria |
| Atribución de la ecuación a "Katch-McArdle" | Manual no accesible |
| Signo de la ecuación en el artículo de Cunningham (1991) | Solo el resumen, que muestra «+/-» |
| Wishnofsky (1958), origen del 7700 | Sin resumen; conocido por Hall (2008) |
| Parte del agua que aportan los alimentos (20-30 %) según la EFSA | Texto completo bloqueado; dato secundario |
| Sudor de 0,5-2,0 L/h según el ACSM | Solo fragmento de una copia de terceros |
| EFSA grasas (20-35 %) y EFSA carbohidratos (45-60 %) | Solo fragmentos de buscador |
| Informe completo del IOM (2005) | No leído; sus cifras (rangos de macronutrientes y 130 g/día de carbohidratos) sí se han leído en la nota oficial de la institución (apartado 15) |
| Categorías de nivel de actividad del IOM, que podrían respaldar factores "sedentarios" por debajo de 1,40 | No leídas; queda como pista para cerrar el desacuerdo del apartado 3 |
| Redacción exacta de la recomendación calórica de la guía AHA/ACC/TOS | Tabla no leída; sí las declaraciones de evidencia |
| Umbral de disponibilidad energética (consenso del COI, Mountjoy et al., *Br J Sports Med* 2014 y 2018) | Los resúmenes no dan cifras |
| Posición conjunta ACSM/AND/DC de 2016 sobre nutrición y rendimiento (Thomas, Erdman, Burke) | El resumen no da cifras |
| Seguridad renal de las ingestas altas de proteína en personas sanas (ISSN 2017) | La sección no entró en la parte leída |
| Clasificación del IMC en el informe técnico original de la OMS (TRS 894) | Leída la página de la OMS que la reproduce, no el informe |

## 15. Segunda pasada: estado de los cambios y veredictos nuevos

Releído entero `src/motor/` (10 archivos y sus pruebas). Los valores esperados de las pruebas nuevas de `plan`, `plazo`, `macros`, `objetivo` y `seguridad` se han recalculado de forma independiente y son correctos.

### Cambios exigidos en la primera pasada

| | Veredicto | Comprobación |
|---|---|---|
| C1 | **Aprobado** | `seguridad.ts`: 18,5 y 16 (OMS). `plan.ts` no da cifras con IMC < 16, ni al perder con IMC < 18,5, ni hacia un peso deseado con IMC < 18,5. `plazo.ts` marca lo mismo como no saludable. Queda la condición N2 |
| C2 | **Aprobado** | `ritmoMaximoPct`: el menor entre el 1 % y 1 kg por semana, usado por las calorías y por el plazo. Con 150 kg el déficit máximo pasa de 1650 a 1100 kcal/día |
| C3 | **Aprobado** | `min(peso, peso a IMC 30)`. Con 175 cm: 183 g a 91,5 kg y 184 g a 92 kg; el escalón ha desaparecido |
| C4 | **Aprobado** | Nunca menos de 130 g de carbohidratos ni más calorías que el objetivo; baja la proteína hasta el mínimo de su rango y, si no cabe, sube las calorías (el lado seguro) y el plan calórico se rehace |
| C5 | **Aprobado** | Mifflin-St Jeor por defecto; Cunningham solo con `grasaMedidaFiable` |
| C6 | **Aprobado** | Pruebas de cada límite con valores hechos a mano; comentario de los factores de actividad corregido |
| C7 | **En curso** | Ver "Reparto de situaciones" más abajo |

Recomendaciones: R2 y R4 aplicadas y correctas. R3 aplicada en lo esencial (ritmo recomendado desde los 65 años). R1 no aplicada: ver más abajo.

### Mínimo de carbohidratos: 130 g/día (`macros.ts`, `CARBOHIDRATOS_MIN_G`)

**Fuente [C] (nota oficial; el informe en sí, [N]).** The National Academies, Institute of Medicine, Food and Nutrition Board. *Report offers new eating and physical activity targets to reduce chronic disease risk.* Nota de prensa, 5 de septiembre de 2002. https://www.nationalacademies.org/news/2002/09/report-offers-new-eating-and-physical-activity-targets-to-reduce-chronic-disease-risk. Adultos y niños deben tomar al menos 130 g de carbohidratos al día, cifra basada en la cantidad mínima necesaria para producir la glucosa que usa el cerebro; la mayoría toma bastante más. Rangos para adultos: 45-65 % de la energía de carbohidratos, 20-35 % de grasa y 10-35 % de proteína. Proteína recomendada para la población general: 0,8 g/kg.

| | Fuente | Código |
|---|---|---|
| Carbohidratos mínimos | al menos 130 g/día | 130 g/día |

**Veredicto: respaldado** como suelo de una app sin supervisión. Matiz para los textos: no es un umbral por debajo del cual esté demostrado un daño (existen dietas muy bajas en carbohidratos pautadas por profesionales); es la referencia mínima del organismo que la fija, y la app sencillamente no planifica por debajo. El comentario "PROVISIONAL" del código puede retirarse.

### Tope de proteína como porcentaje de la energía

**Veredicto: no hace falta; aprobado sin tope.** El rango del 10-35 % está pensado para la población general en equilibrio energético; en déficit, el porcentaje sube aunque los gramos no cambien. Lo que acota el riesgo son los gramos por kilo, que no pasan del valor por defecto de cada objetivo (ISSN 2017) sobre un peso limitado a IMC 30, y la enfermedad renal queda fuera por `requiereProfesional`. Peor caso realista calculado: hombre de 100 kg y 183 cm con 1788 kcal, 200 g de proteína, el 45 % de la energía. Condición de texto: cuando `proteinaPctKcal` pase de 35, explicar que es más alto que el rango general porque es una dieta de déficit con entrenamiento de fuerza.

### Otros elementos nuevos

| Elemento | Veredicto |
|---|---|
| Modo prudente (`saludDelicada`): ritmo no superior al recomendado | **Aprobado con un cambio (N1)** |
| Ritmo prudente desde los 65 años | **Aprobado.** Es un criterio de prudencia del revisor, coherente con PROT-AGE; no hay una fuente que fije los 65 como umbral de ritmo |
| Aviso `deficit-no-viable` | **Aprobado.** Es honesto: con los mínimos no queda déficit. El texto debe proponer moverse más o consultar, nunca comer menos |
| Aviso `formula-extrapolada-por-edad` (más de 78 años) | **Aprobado** (Mifflin 1990: muestra de 19 a 78 años) |
| Tolerancias de redondeo (`1e-9` en `plazo.ts` y `macros.ts`; carbohidratos hacia abajo, hasta 4 kcal sin repartir) | **Aprobado.** Sin efecto nutricional |
| Factores de actividad sin cambiar (R1) | **Aceptable para la primera versión**, con la condición N3 mientras no exista el recálculo semanal |

### Reparto de situaciones entre `requiereProfesional` y `saludDelicada` (C7)

La separación es correcta. Deben pasar además a `requiereProfesional` (sin cifras de dieta ni de agua):

- diabetes tratada con insulina o con fármacos que pueden causar hipoglucemia (un déficit con ejercicio cambia la pauta);
- insuficiencia cardiaca, enfermedad hepática o cualquier restricción de líquidos o de dieta pautada por un médico (el objetivo de agua podría ir en contra);
- antecedente de trastorno de la conducta alimentaria, no solo el actual;
- cirugía bariátrica.

Esto es un criterio de prudencia del revisor, en línea con la regla 9 del proyecto; no procede de una fuente leída en esta revisión. El resto de enfermedades crónicas, medicación y lesiones puede seguir en `saludDelicada`, siempre que la pantalla diga que el plan debe verlo antes su médico.

### Cambios nuevos

| | Tipo | Cambio | Fuente |
|---|---|---|---|
| N1 | Exigido antes de cerrar la Fase 1 | En modo prudente (`saludDelicada`), la proteína parte del mínimo del rango de cada objetivo (1,6 / 1,4 / 1,6 g/kg) en lugar del valor por defecto | ISSN 2017 (1,4-2,0 g/kg bastan); Morton 2018 (sin beneficio adicional por encima de 1,62); PROT-AGE 2013 (cautela renal) |
| N2 | Exigido en la Fase 4 | Todo recálculo pasa por `calcularPlanBase`, para que una pérdida sin peso deseado se detenga al llegar a IMC 18,5. Hoy, sin `pesoDeseadoKg`, nada impide planificar un déficit a una persona con IMC 18,6 | OMS (apartado 11) |
| N3 | Exigido en los textos mientras no exista el recálculo semanal | La pantalla del plan dice que, si se pierde más del 1 % del peso por semana dos semanas seguidas, hay que comer más | Apartados 3 y 5 |
| N4 | Recomendado | `evaluarPlazo` no conoce el modo prudente ni la edad: puede dar por saludable un plazo al 1 % que el plan luego no seguirá. Pasarle el mismo límite | — |

### Visto bueno

**Sí: el motor puede mostrar un plan al usuario**, con las condiciones de texto indicadas (C7, N3, proteína por encima del 35 %, `deficit-no-viable`). N1 debe estar hecho y revisado antes de cerrar la Fase 1.

## 16. Tercera pasada: textos de salud de la Fase 1 y licencia de USDA (28 de noviembre de 2026)

Leídos `Pasos.tsx`, `AvisoDeSalud.tsx`, `ResumenDePlan.tsx`, `preguntas.ts`, la parte de plazos de `PantallaDePregunta.tsx` y `planDePerfil.ts` (commit `9df2939`), además de los cambios N1 y N4 del motor.

**Resultado general: nada de lo publicado es incorrecto ni peligroso; no hay que retirar nada.** Las condiciones C7 y N3 se cumplen. Hay una corrección de fondo (punto 5) y cuatro retoques de redacción, ninguno urgente.

### N1 y N4

| | Veredicto | Comprobación |
|---|---|---|
| N1 | **Aprobado** | Con `saludDelicada`, la proteína parte del mínimo del rango. Caso recalculado: 2319 kcal y 80 kg dan 128 g de proteína, 64 g de grasa y 307 g de carbohidratos. La edad sola no baja la proteína, que es lo correcto (PROT-AGE pide más proteína, no menos, a los mayores) |
| N4 | **Aprobado** | `evaluarPlazo` con `prudente` usa el ritmo recomendado como máximo; el cuestionario y el plan le pasan el mismo criterio (`ritmoPrudente`), así que el plazo ya no promete lo que el plan no hará |

### Los cinco puntos

| | Veredicto | Detalle |
|---|---|---|
| 1. Aviso de seguridad (`Pasos.tsx`) | **Correcto** | Las seis situaciones de `requiereProfesional` son exactamente las pedidas; no falta ni sobra ninguna. Los dos mensajes de respuesta afirmativa cumplen C7 |
| 2. Aviso largo y corto (`AvisoDeSalud.tsx`) | **Correcto, con dos retoques (T1, T2)** | Dice que no sustituye a un profesional, cuándo consultar, cuándo parar y que las cifras son estimaciones |
| 3. Resumen del plan (`ResumenDePlan.tsx`) | **Correcto, con tres retoques (T3, T4, T5)** | Los ocho avisos, los cuatro motivos sin plan, el aviso del 1 % semanal (N3), la nota del agua y el texto de los 130 g son fieles al motor y a las fuentes |
| 4. Descripciones (`preguntas.ts`) | **Correcto, con un retoque (T6)** | Las cinco descripciones de actividad coinciden con las que acompañan habitualmente a los factores 1,2 a 1,9 y no empujan a elegir un nivel alto; «el ejercicio que ya haces» evita contar el ejercicio que aún no se hace. Las ayudas de peso, grasa y medición fiable son correctas. Los tres niveles de experiencia (6 meses, 2 años) son razonables pero **no están verificados** con ninguna fuente; hoy no cambian ninguna cifra y deben revisarse en la Fase 3 |
| 5. Botón «Usar el plazo seguro» | **Aprobado con cambios (T7)** | Ver abajo |

### Punto 5: el plazo que la app llama "seguro"

El ritmo máximo (hasta el 1 % semanal) está dentro de lo respaldado (Helms 2014), así que el plan que resulta no es peligroso. Pero la evidencia en la que se apoya ese techo muestra que ir más despacio conserva mejor la masa magra (Garthe 2011: 0,7 % frente a 1,4 %), y los factores de actividad pueden infravalorar el gasto (apartado 3), con lo que el déficit real puede ser mayor que el calculado. No es aceptable que la única salida de un toque sea la más rápida de las permitidas, ni que se llame "segura". La app debe proponer por defecto el plazo al ritmo recomendado y nombrar el otro como lo que es: el más corto que permite.

### Frases a cambiar

| | Archivo | Dice | Debe decir |
|---|---|---|---|
| T7 | `PantallaDePregunta.tsx` | Botón «Usar el plazo seguro», que aplica `semanasMinimas`; texto «El plazo seguro más corto son N semanas: hasta el F.» | Botón «Usar el plazo recomendado», que aplica `semanasRecomendadas`; texto «Al ritmo recomendado serían unas N semanas: hasta el F. El plazo más corto que la app permite son M semanas.» |
| T3 | `ResumenDePlan.tsx`, aviso `ritmo-recortado` | «Se ha ajustado al máximo seguro.» | «Se ha ajustado al ritmo máximo que la app permite.» |
| T4 | `ResumenDePlan.tsx`, proteína por encima del 35 % | «…aunque los gramos sean los normales para tu peso.» | «…aunque los gramos sean los habituales para quien entrena fuerza. Es más que el rango general (10-35 %).» |
| T5 | `ResumenDePlan.tsx`, «Cómo se calcula» y nota del gasto | «el error individual ronda el ±10 %, y se irá corrigiendo con tus registros» | «el error individual puede ser del 10 % o más; conviene corregirlo con la evolución real de tu peso». El ±10 % es el de la fórmula de reposo (apartado 1); el factor de actividad añade error, y el recálculo automático aún no existe |
| T1 | `AvisoDeSalud.tsx` | «salen de fórmulas contrastadas y de tus propios registros» | «salen de fórmulas publicadas y de uso habitual». No todas están validadas (apartados 3 y 4) |
| T2 | `AvisoDeSalud.tsx` | «Habla antes con un profesional si tienes una enfermedad, tomas medicación…» | Añadir «estás embarazada o dando el pecho» a esa lista. El cuestionario ya lo bloquea; es para que el aviso completo, que también se abre desde el plan, lo diga |
| T6 | `preguntas.ts`, nivel moderado | «Ejercicio de 3 a 5 días por semana» | «Ejercicio moderado de 3 a 5 días por semana», para distinguirlo del nivel ligero, con el que comparte los 3 días |

Recomendación menor: el aviso N3 habla del 1 % semanal; por encima de 100 kg el tope real del motor es 1 kg por semana. Puede decir «más del 1 % de tu peso (o más de 1 kg) por semana».

Para la Fase 3: quien responde sí a `requiereProfesional` sigue en el cuestionario y recibirá un plan de entrenamiento. Varias de esas situaciones (embarazo, insuficiencia cardiaca) también exigen criterio profesional para el ejercicio; habrá que decidirlo entonces.

### Licencia de USDA FoodData Central

**Fuente [C].** U.S. Department of Agriculture, FoodData Central, *API Guide*, apartado "Licensing": https://fdc.nal.usda.gov/api-guide/. Leído el 28 de noviembre de 2026.

**Confirmado.** Los datos de FoodData Central son de dominio público, no tienen derechos de autor y se publican bajo CC0 1.0 Universal. No hace falta permiso para usarlos. El USDA pide que se cite FoodData Central como fuente y, cuando sea posible, que se le avise de los productos que usan los datos. Cita sugerida:

> U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.

Compatible con la regla 4 del proyecto. Pendiente del director de proyecto: anotarlo en `docs/licencias.md` y mostrar la cita en la app. Esta confirmación cubre solo los datos de USDA; BEDCA, Open Food Facts y free-exercise-db siguen sin revisar, y la base de 491 alimentos (raciones, dietas, alérgenos) no se ha revisado.
