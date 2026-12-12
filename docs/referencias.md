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

## 17. Cuarta pasada: motor de dietas de la Fase 2 (28 de noviembre de 2026)

Leídos `docs/motor-dieta.md`, `docs/datos-alimentos.md`, los 72 casos «DUDOSO» de `herramientas/alimentos/seleccion.txt` y el código de `src/motor/dieta/` (`texto.ts`, `despensa.ts`, `tolerancia.ts`, `plantillas.ts`, `fichas.ts`, `generador.ts`, `cambios.ts`, `garantias.ts`, `index.ts`). Además de leer, se ha ejecutado el motor real (sin tocar `src/`) con 5 perfiles y 3 semillas cada uno (15 planes de 28 días) y con 56 textos de alergia; las cifras «medidas» de este apartado salen de ahí.

**Resultado general: visto bueno condicionado.** Los mínimos aprobados se respetan y la exclusión por alérgeno de la lista funciona. Pero hay cuatro defectos que impiden enseñar los menús tal como están: textos de alergia que no quitan nada y solo avisan, textos que quitan menos de lo que el usuario cree, pez espada en los menús y carne roja y procesada muy por encima de lo recomendado.

### Fuentes de esta pasada

- **[C]** Reglamento (UE) n.º 1169/2011, anexo II, leído en la copia oficial de legislation.gov.uk (https://www.legislation.gov.uk/eur/2011/1169/annex/II); la página de EUR-Lex no se dejó leer. Catorce grupos. Cereales con gluten: trigo (con espelta y khorasan), centeno, cebada, avena e híbridos. Frutos de cáscara: almendra, avellana, nuez, anacardo, pacana, nuez de Brasil, pistacho y macadamia. **No figuran** el coco, el piñón ni la castaña. Exenciones: aceite de soja totalmente refinado, cereales y frutos de cáscara usados en destilados, gelatina o cola de pescado usadas para clarificar cerveza y vino. Sulfitos: más de 10 mg/kg o 10 mg/l.
- **[R]** Jäger R, et al. ISSN Position Stand: protein and exercise. *J Int Soc Sports Nutr.* 2017;14:20. DOI: 10.1186/s12970-017-0177-8. Por toma: 0,25 g/kg de proteína de calidad o 20-40 g, repartidas cada 3-4 horas.
- **[R]** Schoenfeld BJ, Aragon AA. How much protein can the body use in a single meal for muscle-building? Implications for daily protein distribution. *J Int Soc Sports Nutr.* 2018;15. DOI: 10.1186/s12970-018-0215-1. Objetivo de 0,4 g/kg por comida en al menos cuatro comidas; máximo útil de 0,55 g/kg por comida.
- **[R]** Melina V, Craig W, Levin S. Position of the Academy of Nutrition and Dietetics: Vegetarian Diets. *J Acad Nutr Diet.* 2016;116(12):1970-1980. DOI: 10.1016/j.jand.2016.09.025. Los veganos necesitan fuentes fiables de vitamina B12: alimentos enriquecidos o suplementos.
- **[C]** World Cancer Research Fund, «Limit red and processed meat» (https://www.wcrf.org/research-policy/evidence-for-our-recommendations/limit-red-processed-meat/). Carne roja (vacuno, ternera, cerdo, cordero, caballo, cabra): no más de unas tres raciones por semana, 350-500 g en cocinado, que equivalen a 700-750 g en crudo. Carne procesada: muy poca o ninguna; no hay un consumo sin riesgo.
- **[C]** OMS, preguntas y respuestas sobre la carcinogenicidad de la carne roja y la procesada (IARC, 2015): procesada, grupo 1; roja, grupo 2A. Procesada es la transformada por salazón, curado, fermentación o ahumado (el jamón figura entre los ejemplos). La página no da cifras de riesgo por ración ni un nivel seguro.
- **[C]** Nota de prensa oficial del Gobierno, 19 de septiembre de 2022, sobre el «Informe del Comité Científico de la AESAN sobre recomendaciones dietéticas sostenibles y de actividad física para la población española»: hortalizas, al menos 3 raciones al día; fruta, 2-3 al día; legumbres, al menos 4 a la semana; pescado, al menos 3 a la semana; huevos, hasta 4 a la semana; carne, 0-3 a la semana, minimizando roja y procesada; lácteos, 0-3 al día. El informe en sí no se ha leído **[N]**.
- **[C]** OMS, nota descriptiva «Healthy diet»: al menos 400 g de fruta y verdura al día.
- **[C]** EFSA, nota oficial de 20 de diciembre de 2012 sobre su dictamen de mercurio (https://www.efsa.europa.eu/en/press/news/121220): ingesta semanal tolerable de metilmercurio, 1,3 µg por kg de peso; los consumidores frecuentes de pescado tienen más probabilidad de alcanzarla; atún, pez espada, bacalao, pescadilla y lucio son los que más aportan. El dictamen (DOI: 10.2903/j.efsa.2012.2985) no se pudo abrir **[N]**.
- **[C] parcial** AESAN, página de la campaña «pescado y mercurio»: las cuatro especies con más mercurio son pez espada (emperador), tiburón, atún rojo y lucio; población vulnerable: embarazo, lactancia y niños. Las cifras de 2019 (población general, 3-4 raciones por semana variando especies; niños de 10 a 14 años, 120 g al mes) solo se han visto en fragmentos de buscador **[S]**: el PDF no se pudo leer.

### Los 13 puntos del apartado 14 de `docs/motor-dieta.md`

| | Punto | Veredicto | Detalle |
|---|---|---|---|
| 1 | Reparto de calorías entre comidas | **Aceptable con matices** | No hay fuente que fije un reparto; lo que cuenta es el total del día. Medido: el desayuno baja a 8-17 g de proteína en varios planes. Recomendado (R1): objetivo blando de al menos 0,25 g/kg (20 g como mínimo) en desayuno, comida y cena (ISSN 2017) |
| 2 | Hidrato opcional en desayuno y cena | **Aceptable** | El suelo de 130 g al día se cumple en todos los días medidos. Sin fuente leída sobre el horario de los hidratos; es criterio del revisor |
| 3 | Tolerancia del día | **Aceptable con matices** | Calorías, proteína e hidratos, coherentes con lo aprobado. La grasa no: ver D7. El ajuste apunta al centro del margen y deja la media un 1-2 % por debajo del objetivo (2298 frente a 2330 kcal; 3148 frente a 3212): R2 |
| 4 | Tolerancia de comida al sustituir | **Aceptable** | Es una preferencia: tras cualquier cambio el día debe seguir dentro de su margen, que es lo que protege |
| 5 | Reajuste del día (60 %-140 %) | **Aceptable con matices** | Criterio de prudencia, sin fuente. Condición de texto (T4): nunca proponer compensar al día siguiente ni saltarse comidas |
| 6 | Tamaños de ración | **Aceptable con matices** | 250 g de carne o pescado crudos (unos 50-55 g de proteína) superan el máximo útil por toma (0,55 g/kg) pero no hay daño documentado en adultos sanos. Las raciones de la base no tienen fuente: sin verificar. El problema no es el tamaño sino la frecuencia: D5 y D6 |
| 7 | Cenas con mucha proteína | **Aceptable con matices** | Medido: hasta 83-93 g en una comida con 4 comidas al día y 112 g con 2. Sin beneficio por encima de 0,55 g/kg por toma; mejor repartir (R1) |
| 8 | Equivalencia al sustituir | **Respaldado** | No hace falta exigir parecido en proteína: ya lo impone la tolerancia de comida (±15 % o 4 g) y la del día |
| 9 | Frecuencias de grupos | **No respaldado tal como está** | Medido por semana: carne roja hasta 5 platos y 1210 g en crudo; fiambre o ahumado en 10-18 de 28 días (hasta 400 g por semana); huevo y claras hasta 1194 g; legumbre de plato de 0 a 5 veces. Cambios D5 y D6; R3 y R4 |
| 10 | Pescados con mercurio | **No respaldado** | El pez espada sale en los menús (hasta 250 g en una semana). Para un adulto de 80 kg la ingesta tolerable es de 104 µg de metilmercurio por semana. Cambio D4 |
| 11 | Alimentos de cada papel | **Aceptable con matices** | Fiambre en el desayuno: D5. Bebida vegetal como «lácteo»: las cifras las calcula el motor, pero no equivale en proteína ni en calcio; llamarlo «lácteo o bebida vegetal» (T3) |
| 12 | Palabras de grupo | **No respaldado tal como está** | «Lactosa» quita todo lo que lleva leche: correcto, es el lado seguro. Faltan palabras y hay fugas: D1 y D2 |
| 13 | Mínimo calórico en días reajustados | **Aprobado** | Lo planificado nunca baja del mínimo (medido: 1200-1205 kcal con objetivo 1200). En un día reajustado no se puede obligar a comer: basta el aviso, con el texto T4 |

### Alergias: lo comprobado

Correcto: los alérgenos elegidos de la lista quitan los alimentos del generador que los llevan (comprobado con diez de los catorce: gluten, leche, huevo, pescado, crustáceos, moluscos, soja, frutos secos, cacahuete y sésamo; apio, mostaza, sulfitos y altramuces apenas tienen alimentos en el generador); «frutos-secos» quita también cacahuetes y pipas; «marisco» quita crustáceos y moluscos; mayúsculas, tildes y plurales funcionan. Las cuatro bebidas vegetales, el hummus (sésamo), el edamame, el tofu y el tempeh (soja), la avena y la bebida de avena (gluten) están bien declarados.

Fugas encontradas ejecutando el código:

| Texto escrito como alergia | Qué pasa | Riesgo |
|---|---|---|
| «nuez» | Solo quita la nuez moscada. Las nueces siguen en el plan y **no hay aviso** | Alto |
| «melocotón» | No quita la nectarina, que es la misma especie | Alto |
| «cereales» | Solo quita el pan multicereales, sin aviso | Medio |
| «celíaca», «frutos de cáscara», «caseína», «proteína de leche», «leche de vaca», «pescado y marisco», «cefalópodos», «lupino», «cacahuate», «anisakis», «LTP», «látex» | No quitan nada. La pantalla avisa, pero enseña el plan igualmente | Alto |
| «cacahuete» | Deja los frutos de cáscara (correcto según el Reglamento) | Solo texto: T2 |

### Coherencia con los mínimos aprobados

| Mínimo | ¿Garantizado? |
|---|---|
| 1200 / 1500 kcal | Sí, en todo día planificado. `kcalMinimo` es opcional en el tipo: si un llamador lo omite, no hay suelo (R5) |
| 130 g de hidratos | Sí |
| Grasa: 20 % de la energía y 0,5 g/kg | **No**: el margen de −10 % puede dejar el día por debajo cuando el objetivo ya está en el suelo (D7). Medido en planes normales: 24-25 % |
| Proteína: mínimo del rango | No garantizado (−5 %: con 1,4 g/kg baja a 1,33). Medido: 0,95-1,02 del objetivo. Aceptable; R6 |

### Cambios exigidos antes de enseñar los menús

| | Dónde | Cambio | Fuente |
|---|---|---|---|
| D1 | `dietaDePerfil.ts`, pantallas de Dieta | Si un texto de alergia no coincide con ningún alimento, **no se enseña el plan** hasta que el usuario lo corrija o confirme expresamente que no es un alimento. Hoy solo se avisa | Regla 9; principio de prudencia |
| D2 | `texto.ts`, `GRUPOS_DE_TEXTO` | Añadir: `nuez` y `fruto de cascara` → frutos-secos; `celiaca` → gluten; `cereal`, `cebada`, `centeno`, `espelta`, `kamut`, `avena` → gluten; `caseina`, `proteina de leche`, `leche de vaca`, `aplv` → leche; `cefalopodo` → moluscos; `lupino` → altramuces; `cacahuate` → cacahuete; `soya` → soja; `ajonjoli` → sésamo; `melocoton` y `nectarina` se excluyen mutuamente; `legumbre` incluye además los alérgenos cacahuete, soja y altramuces. Partir cada texto por comas, «y», «o» y «/» antes de compararlo. Pruebas para cada caso | Reglamento 1169/2011, anexo II |
| D3 | Pantallas de Dieta | Enseñar, por cada alergia, la lista de alimentos que se han quitado, para que el usuario vea si falta alguno. Al cambiar las alergias, el plan guardado se invalida y se regenera siempre (hoy queda a criterio de la pantalla) y se valida con `problemasDelDia` | Regla 9 |
| D4 | `fichas.ts` | Retirar `pez-espada-crudo` del generador (el usuario puede seguir registrándolo) | AESAN (lista de cuatro especies); EFSA 2012 |
| D5 | `fichas.ts`, `generador.ts` | Fiambres y ahumados (`pavo-fiambre`, `jamon-cocido`, `salmon-ahumado`) como una sola familia con un máximo de 1 vez en 7 días y peso de preferencia no superior a 0,5. La cifra es criterio del revisor: las fuentes dicen «muy poca o ninguna» | WCRF; IARC 2015 |
| D6 | `generador.ts` | Ternera, cerdo y cordero cuentan juntos como carne roja: máximo 3 platos y 700 g en crudo en 7 días | WCRF (350-500 g cocinados, 700-750 g crudos) |

### Cambios exigidos antes de cerrar la Fase 2 (no bloquean enseñar los menús)

| | Dónde | Cambio | Fuente |
|---|---|---|---|
| D7 | `tolerancia.ts` | Mínimo de grasa del día: `max(objetivo × 0,9, min(objetivo, 20 % de las kcal del objetivo / 9))`, igual que se hace con los hidratos | Apartado 8 |
| D8 | `generador.ts`, `garantias.ts` | Fruta más verdura: al menos 400 g en cada día planificado. Medido: mínimos de 270 a 390 g en 9 de los 15 planes | OMS |
| D9 | `seleccion.txt` | Declarar, por el criterio «ante la duda se declara» de la propia base: sulfitos en mosto, cerveza y dátiles; apio en kétchup; leche y soja en pan de centeno, pan rallado y biscotes | Coherencia interna; anexo II |
| T1 | Pantallas | Decir que los gramos son en crudo o en seco y que carne, pescado, huevo y legumbre se cocinan siempre | — |
| T2 | Pantallas | Alergias: la app no sustituye a leer la etiqueta ni contempla trazas; quien es alérgico al cacahuete debe revisar los frutos secos | Anexo II |
| T3 | Pantallas | Dieta vegana: aviso de vitamina B12 (suplemento o alimentos enriquecidos); «lácteo o bebida vegetal», mejor enriquecida con calcio | AND 2016 |
| T4 | Pantallas | Día reajustado por debajo o por encima: sin culpa, sin compensar al día siguiente; si queda bajo el mínimo, proponer comer algo más | Apartado 6 |
| T5 | Pantallas | Decir que coste y tiempo de cocina son una clasificación aproximada propia | — |

### Recomendados

- R1. Proteína mínima blanda de 0,25 g/kg (al menos 20 g) en desayuno, comida y cena; dar más peso a la proteína del desayuno antes que llenar la cena.
- R2. Apuntar al objetivo y no al centro del margen; con objetivo de ganar músculo, invertir la asimetría de las calorías.
- R3. Huevo como plato, como mucho 2 veces en 7 días. Evidencia en desacuerdo: la AESAN dice hasta 4 huevos a la semana, en parte por sostenibilidad; la app no debe presentarlo como un límite de salud demostrado.
- R4. Al menos 2 platos de legumbre y 2 de pescado en 7 días cuando la dieta lo permita (AESAN: 4 y 3 raciones). Atún y bonito en conserva: como mucho 3 veces por semana entre plato y complemento (medido: hasta 560 g por semana); cifra de prudencia, sin fuente leída.
- R5. `kcalMinimo` obligatorio en `ObjetivoDiario`.
- R6. Mínimo de proteína del día no inferior al mínimo del rango del objetivo.
- R7. Quesos, pesto, vino y cerveza: nota «puede no ser apto para vegetarianos o veganos estrictos (cuajo, clarificantes)». Ninguno entra en el generador salvo el queso cottage.

### Casos «DUDOSO» de la base

- **Correctos según el anexo II leído:** coco sin declarar; atún en aceite sin soja (el aceite refinado está exento); destilados sin gluten (exentos); brotes de soja y judía mungo sin soja (además el nombre los excluye si se escribe «soja»).
- **Prudentes de más, aceptables:** piñones y castañas como frutos secos; leche y soja en pan de molde, fiambres, chocolate y margarina; sulfitos en pasas, encurtidos y gambas; gluten en el miso.
- **A corregir:** los de D9.
- **Cifras (tofu, yogures, ternera, cordero, salmón ahumado):** son diferencias reales entre el dato de EE. UU. y el producto español. No afectan a la seguridad; la app debe decir que las cifras son aproximadas.
- **Raciones:** no tienen fuente y no se han contrastado con ninguna guía. Sin verificar.

### Sin verificar en esta pasada

| Punto | Por qué |
|---|---|
| Cifras de la AESAN de 2019 sobre mercurio | PDF ilegible para la herramienta; solo fragmentos de buscador |
| Informe de la AESAN de 2022 | Leída la nota de prensa oficial, no el informe |
| Dictamen de la EFSA sobre mercurio (2012) | Leída la nota oficial de la EFSA, no el dictamen |
| Contenido de mercurio por especie (pez espada, bonito, atún claro) | No se ha leído ninguna tabla; por eso D4 retira la especie en vez de fijar gramos |
| Riesgo por ración de carne procesada (IARC) | La página leída no da la cifra |
| Texto del Reglamento en EUR-Lex | Leído en la copia de legislation.gov.uk |
| Raciones caseras de la base | Sin guía de referencia leída |
| Horario de los hidratos, límites del reajuste (60 %-140 %), reparto de calorías | Sin fuente leída; criterio de prudencia |
| Reactividad cruzada (LTP, látex, anisakis) | No revisada: esos textos quedan bloqueados por D1 |
| Coste y tiempo de cocina | No es materia científica; basta el texto T5 |

### Visto bueno

**No todavía.** Los menús pueden enseñarse al usuario cuando D1 a D6 estén hechos, con pruebas, y revisados. D7 a D9 y los textos T1 a T5 deben estar antes de cerrar la Fase 2.

## 18. Quinta pasada: motor de entrenamiento de la Fase 3 y base de ejercicios (28 de noviembre de 2026)

Leídos `docs/motor-entreno.md` entero, `docs/datos-ejercicios.md`, los 45 casos «DUDOSO» de `herramientas/ejercicios/seleccion.txt` y el código de `src/motor/entreno/` (`prescripcion.ts`, `rm.ts`, `contexto.ts`, `limitaciones.ts`, `progresion.ts`, `recuperacion.ts`, `prueba.ts`, `volumen.ts`, las partes de prescripción y cardio de `generador.ts`, `rm.test.ts`) y `bloqueDeHoy` de `src/pantallas/Entreno/entrenoDePerfil.ts`. Las 107 pruebas pasan. Además se ha ejecutado el motor real desde fuera del proyecto, sin tocar `src/`: 10 perfiles con las semanas 0 a 3 del bloque, 54 textos de limitación, 25 casos de progresión, 8 de recuperación y 4 protocolos de prueba. Las cifras «medidas» salen de ahí.

**Resultado general: visto bueno condicionado.** El armazón es prudente (nunca al fallo, volumen acotado, subida acotada, `requiereProfesional` sin plan ni prueba) y las fuentes existen casi todas. Pero el modo prudente no hace lo que promete en cuatro puntos, y varias citas atribuyen a la fuente cifras que la fuente no da.

### Fuentes de esta pasada

El agente que escribió el motor citó todo de memoria. Lo comprobado:

| Fuente | Acceso | ¿Existe? | ¿Dice lo que se le atribuye? |
|---|---|---|---|
| Brzycki M. Strength Testing — Predicting a One-Rep Max from Reps-to-Fatigue. *JOPERD.* 1993;64(1):88-90. DOI: 10.1080/07303084.1993.10606684 | Ficha de Crossref **[C]**; el artículo no se pudo leer (copia escaneada) **[N]** | Sí | La fórmula (peso / (1,0278 − 0,0278 × repeticiones), que es lo mismo que 36 / (37 − r)) solo se ha visto en fuentes secundarias **[S]**. Según esas fuentes es un artículo práctico sin estudio propio de validación |
| Reynolds JM, Gordon TJ, Robergs RA. *J Strength Cond Res.* 2006;20(3):584-592. DOI: 10.1519/R-15304.1 | **[R]** | Sí | Sí: no usar más de 10 repeticiones en ecuaciones lineales (press de pecho y prensa, 70 personas de 18 a 69 años) |
| LeSuer y otros. *J Strength Cond Res.* 1997;11(4):211-213 | No está en PubMed; solo secundarias, que se contradicen **[S]** | Probable | **No verificado** |
| Epley (1985); Rikli y Jones (2001) | **[N]** | Sin comprobar | No verificado. No deciden ninguna cifra |
| Zourdos MC y otros. *J Strength Cond Res.* 2016;30(1):267-275. DOI: 10.1519/JSC.0000000000001049 | **[R]** | Sí | La escala RIR, sí. **No** dice que el RIR sea menos fiable lejos del fallo: eso está en Helms 2016 y en Halperin 2022 |
| Helms ER, Cronin J, Storey A, Zourdos MC. *Strength Cond J.* 2016;38(4):42-49. DOI: 10.1519/SSC.0000000000000218 | **[C]** por Europe PMC (PMC4961270), por búsqueda de frases | Sí | Sí, y añade tres cosas que el motor no recoge: la estimación es más exacta cerca del fallo; los **principiantes** no deberían basar la intensidad ni la progresión solo en el RIR hasta que lo estimen bien; para los ejercicios principales propone trabajar sobre todo con **2 a 4 repeticiones en reserva**, y el fallo solo en la última serie de ejercicios sencillos |
| Halperin I y otros. *Sports Med.* 2022;52(2):377-390. DOI: 10.1007/s40279-021-01559-x (fuente nueva) | **[R]** | Sí | De media se predice 0,95 repeticiones menos de las que quedaban (desviación entre personas, 1,45); mejora cerca del fallo y con 12 repeticiones o menos; la experiencia no cambia la exactitud |
| Refalo MC y otros. *Sports Med.* 2023;53(3):649-665. DOI: 10.1007/s40279-022-01784-y | **[R]** | Sí | Sí: no hay evidencia de que llegar al fallo muscular sea superior para la hipertrofia. No habla de fuerza ni de seguridad |
| ACSM. Progression models in resistance training for healthy adults. *Med Sci Sports Exerc.* 2009;41(3):687-708. DOI: 10.1249/MSS.0b013e3181915670 | **[R]** y texto completo **[P]** (copia en PDF de una universidad, texto extraído con un guion propio; los guiones de rango se pierden y se han reconstruido: «23 d» es 2-3 días) | Sí | Ver la tabla siguiente |
| Schoenfeld BJ, Ogborn D, Krieger JW. *J Sports Sci.* 2017;35(11):1073-1082. DOI: 10.1080/02640414.2016.1210197 | **[R]** | Sí | Con matiz: relación gradual entre series y ganancia (significativa con las series como variable continua). La comparación en tres tramos (menos de 5, 5-9, 10 o más) fue solo una tendencia (P = 0,074) |
| Schoenfeld, Ogborn, Krieger. *Sports Med.* 2016;46(11):1689-1697. DOI: 10.1007/s40279-016-0543-8 | **[R]** | Sí | Sí: dos veces por semana mejor que una. **En desacuerdo** con su actualización (Schoenfeld, Grgic, Krieger. *J Sports Sci.* 2019;37(11):1286-1295, DOI: 10.1080/02640414.2018.1555906 **[R]**): con el mismo volumen, la frecuencia no cambia la hipertrofia de forma apreciable |
| Baz-Valle E y otros. *J Hum Kinet.* 2022;81:199-210. DOI: 10.2478/hukin-2022-0017 | **[R]** | Sí | Sí: 12-20 series semanales por grupo como recomendación para **hombres jóvenes entrenados** (7 estudios; solo cuádriceps, bíceps y tríceps) |
| Pelland JC, Remmert JF, Robinson ZP, Hinson SR, Zourdos MC. The Resistance Training Dose Response… *Sports Med.* 2026;56(2):481-505. DOI: 10.1007/s40279-025-02344-w | **[R]** | **Sí, está publicada** (en línea el 4 de diciembre de 2025). No es de 2024 | Sí: el recuento «fraccionado» (serie indirecta = 0,5) fue el mejor respaldado; más volumen, más ganancia, con rendimientos decrecientes |
| Grgic J y otros. *Sports Med.* 2018;48(1):137-151. DOI: 10.1007/s40279-017-0788-x | **[R]** | Sí | Sí: más de 2 minutos en entrenados; 60-120 s bastan en no entrenados |
| Bell L y otros. *Sports Med Open.* 2023;9(1):87. DOI: 10.1186/s40798-023-00633-0 | **[C]** por Europe PMC (PMC10511399), por búsqueda de frases | Sí | A medias. Sí: descargas planificadas «cada 4-8 semanas» (y «cada 4-6 semanas durante unos 7 días» en la introducción); el volumen puede reducirse; la intensidad puede subir o bajar. **No aparece** la cifra del 30-50 %. Es un consenso de 21-34 entrenadores, no un ensayo, y dice que hay poca evidencia de que la descarga planificada sea necesaria |
| Chodzko-Zajko WJ y otros. *Med Sci Sports Exerc.* 2009;41(7):1510-1530. DOI: 10.1249/MSS.0b013e3181a0c95c | **[R]** | Sí | El resumen no da cifras de días ni de cargas: **no verificado** para «2-3 días, cargas moderadas». Esa cifra sí está en ACSM 2009 (tabla siguiente) |
| Fragala MS y otros. *J Strength Cond Res.* 2019;33(8):2019-2052. DOI: 10.1519/JSC.0000000000003230 | **[R]**; la revista devuelve error de pago | Sí | El resumen no da cifras: **no verificado** para «10-15 repeticiones con cargas moderadas» |
| Garber CE y otros. *Med Sci Sports Exerc.* 2011;43(7):1334-1359. DOI: 10.1249/MSS.0b013e318213fefb | **[R]** | Sí | El resumen dice 60 s en total por ejercicio de flexibilidad, 2 o más días por semana; los «10-30 s» no están en el resumen. También: fuerza 2-3 días; las recomendaciones valen para personas con enfermedades crónicas **si las ha valorado y aconsejado un profesional sanitario**; conviene enseñar a reconocer los síntomas de enfermedad coronaria |
| Bull FC y otros. *Br J Sports Med.* 2020;54(24):1451-1462. DOI: 10.1136/bjsports-2020-102955 | **[R]** | Sí | Sí: 150-300 minutos semanales de actividad moderada |
| Watson NF y otros. *Sleep.* 2015;38(6):843-844. DOI: 10.5665/sleep.4716 | **[R]**; el texto no se pudo abrir | Sí | El resumen no trae la cifra: «7 horas o más» queda **[S]** |
| Craven J y otros. *Sports Med.* 2022;52(11):2669-2690. DOI: 10.1007/s40279-022-01706-y | **[R]** | Sí | Sí: define la falta de sueño como **6 horas o menos**; el rendimiento baja de media un 7,6 % |
| Mujika I, Padilla S. *Sports Med.* 2000;30(2):79-87. DOI: 10.2165/00007256-200030020-00002 | **[R]** | Sí | Sí, pero solo para parones de **menos de 4 semanas** (la fuerza baja poco). Nada sobre parones más largos |
| Kline GM y otros. *Med Sci Sports Exerc.* 1987;19(3):253-259 | **[R]** | Sí | Sí (prueba de la milla; necesita pulso). No se usa |
| ACOG Committee Opinion 804. *Obstet Gynecol.* 2020;135(4):e178-e188. DOI: 10.1097/AOG.0000000000003772 (fuente nueva) | **[R]** | Sí | El ejercicio en el embarazo es seguro y deseable **si no hay complicaciones ni contraindicaciones obstétricas o médicas**, y puede necesitar modificaciones |
| Fry AC, Smith JC, Schilling BK. *J Strength Cond Res.* 2003;17(4):629-633 (fuente nueva) | **[R]** | Sí | Impedir que las rodillas pasen de las puntas baja el momento en la rodilla (150 a 117 N·m) y multiplica el de la cadera (28 a 303 N·m) e inclina más el tronco; una carga adecuada puede exigir que las rodillas pasen algo de las puntas. Siete hombres entrenados |
| Kolber MJ y otros. *J Strength Cond Res.* 2010;24(6):1696-1704. DOI: 10.1519/JSC.0b013e3181dc4330 (fuente nueva) | **[R]** | Sí | Hasta el 36 % de las lesiones del entrenamiento de fuerza son de hombro; la mala técnica es un factor. El resumen no nombra ejercicios concretos |
| Pancar Z y otros. *Sci Rep.* 2026;16(1):10299. DOI: 10.1038/s41598-026-40612-5 (fuente nueva, encontrada al buscar otra) | **[R]** | Sí | En 19 hombres no entrenados, una descarga en las semanas 4 y 8 no perjudicó ni mejoró el resultado |

**ACSM 2009, texto completo, frente al código:**

| Tema | Dice la fuente (categoría de evidencia) | Código | Veredicto |
|---|---|---|---|
| Días, principiante | 2-3 por semana, cuerpo entero (A) | 3 como máximo | Respaldado |
| Días, intermedio | Igual, o 4 con división torso-pierna, cada grupo dos veces (B) | 4, torso-pierna | Respaldado |
| Días, avanzado | 4-6 (C). El resumen de PubMed dice 4-5 | 6 como máximo | Respaldado, con evidencia débil |
| Repeticiones, principiante | 8-12 con el 60-70 % del 1RM (A) | 8-12; con 3 en reserva, 72 % | Respaldado |
| Series por ejercicio, principiante | 1-3 al empezar (A) | Base 3, máximo 4 | Aceptable; ver RE1 |
| Descanso | Al menos 2-3 min en ejercicios principales con cargas altas (B); 1-2 min en los de asistencia (C); hipertrofia, 1-2 min en principiantes e intermedios (C) | 120-150 s y 75-90 s | Respaldado |
| Subida de carga | 2-10 % (menos en ejercicios de poca masa muscular, más en los de mucha) cuando se hacen 1-2 repeticiones más de las previstas **en dos sesiones seguidas** (B) | Salto mínimo, tope del 10 % (5 % prudente), tras **una** sesión con todas las series en lo alto del rango | Aceptable con matices; ver E11 |
| Mayores | 1-3 series por ejercicio, 60-80 % del 1RM, 8-12 repeticiones, 1-3 min de descanso, 2-3 días (A); peso libre y máquinas | Prudente: 2-3 series, 10-15 repeticiones con 3 en reserva (53-67 %), 120 s, 3 días | Aceptable: más ligero que la fuente |
| Orden | Grupos grandes antes que pequeños; multiarticulares antes que monoarticulares | Plantillas así | Respaldado |
| Supervisión | La conclusión pide que intervengan especialistas cualificados | La app no supervisa | Motivo de los cambios E3 y E7 |

### Los 25 puntos del apartado 17 de `docs/motor-entreno.md`

| | Punto | Veredicto | Detalle |
|---|---|---|---|
| 1 | Fórmula del 1RM | **Aceptable con matices** | Existe y el código la aplica bien (100 kg × 5 = 112,5 kg; 10 repeticiones = 75 %). El tope de 10 lo respalda Reynolds 2006. Estimar con RIR declarado añade un error de alrededor de una repetición (Halperin 2022), casi siempre hacia el lado prudente (se subestima). Debe presentarse como estimación, no como marca |
| 2 | Protocolo de fuerza | **Aprobado con cambios (E7)** | Parar a 1 repetición del fallo con una carga de 5-10 repeticiones no es adecuado para un principiante sin supervisión (Helms 2016; ACSM 2009). Medido: a una persona de 70 años se le propone como prueba de cadera el peso muerto con piernas rígidas con mancuernas, 5-7 repeticiones |
| 3 | Pruebas sin carga | **Aceptable** | Criterio propio, sin fuente. Riesgo bajo. Ver RE7 para la plancha en modo prudente |
| 4 | Prueba de resistencia | **Aceptable** | Avisos de parada correctos (Garber 2011 pide enseñar los síntomas). La «prueba del habla» no se ha contrastado con ninguna fuente. Bien no estimar el VO2máx |
| 5 | Movilidad | **Aceptable** | Lectura cualitativa propia; Rikli y Jones no verificado. Correcto que una molestia cuente como limitación |
| 6 | Nivel por la prueba | **Aprobado** | Solo rebajar es lo prudente. **No usar estándares de fuerza relativa**: no se ha encontrado ninguna fuente verificada |
| 7 | Volumen semanal y recuento | **Respaldado para intermedio y avanzado; aceptable el resto** | 10-12-16 y 12-15-20 caben en Schoenfeld 2017 y Baz-Valle 2022; el 0,5 lo respalda Pelland 2026. Principiante y prudente son criterio propio coherente con ACSM 2009. Ninguna fuente leída distingue grupos grandes de pequeños: mismos rangos, aceptable. Medido: máximo nunca superado (hombros llega a 20 en avanzado) |
| 8 | Topes por sesión y ejercicio | **Aceptable** | Criterio propio; ninguno supera lo que las fuentes describen |
| 9 | Repeticiones | **Respaldado** (principiante); **aceptable** (resto) | ACSM 2009: 8-12 en principiantes; 1-12 periodizado con énfasis en 6-12 en avanzados |
| 10 | RIR por semana | **Aprobado con cambios (E5)** | RIR 1 en ejercicios compuestos, con un error de estimación de una repetición o más, significa que parte de las series acaban en el fallo. Helms 2016 propone 2-4 en los ejercicios principales |
| 11 | Descansos | **Respaldado** | ACSM 2009 y Grgic 2018 |
| 12 | Días de fuerza y cardio | **Respaldado** | Ver tabla. El día de descanso garantizado y el cardio de 10-15 minutos con subida de 5 son criterio propio prudente |
| 13 | Plantillas | **Aceptable** | El orden cumple ACSM 2009. «Cada grupo dos veces» tiene evidencia en desacuerdo (2016 frente a 2019): la app no debe presentarlo como demostrado |
| 14 | Descarga | **Aceptable con matices** | Cada 4 semanas cabe en Bell 2023. La mitad de las series y el 90 % de la carga son criterio propio (el 30-50 % no está en la fuente). Evidencia débil; en no entrenados no perjudica (Pancar 2026). Ver RE5 |
| 15 | Progresión | **Aprobado con cambios (E8, E11)** | Medido: nunca sube más del tope (25 a 27,5 kg, justo el 10 %; 20 kg en barra no sube). Pero tras 200 días sin entrenar propone el 80 % de la última carga |
| 16 | Saltos y redondeo | **Aceptable** | Redondear hacia abajo es lo seguro. Medido: en modo prudente una máquina con saltos de 5 kg no sube hasta los 100 kg y las mancuernas hasta los 40 kg; el usuario se queda en lo alto del rango. Ver RE6 |
| 17 | Cargas provisionales | **Aceptable con texto (TE2)** | Correcto no inventar kilos. Un principiante no sabe estimar 3 repeticiones en reserva (Helms 2016): la primera sesión debe plantearse como toma de contacto con poco peso |
| 18 | Recuperación | **Aceptable con matices** | Nunca sube nada (medido). El corte de 6 horas coincide con la definición de Craven 2022, que incluye las 6 horas justas (RE3). Los factores son criterio propio. **Pulso en reposo: no usar**; no hay fuente verificada para un umbral |
| 19 | Modo prudente | **Aprobado con cambios (E1, E2, E3)** | Los 65 años y activarlo ante lo no reconocido, correcto. Los fallos, abajo |
| 20 | Exclusiones por zona | **Aceptable con cambios (E2)** | Amplias, que es el lado seguro. No hay fuente: criterio propio. Ver RE4 |
| 21 | Ejercicios de riesgo | **Aprobado con cambios (E9)** | Los 12 excluidos y los 8 «solo con experiencia» se cumplen en todos los planes medidos. Sin fuente leída para cada uno (Kolber 2010 es general): criterio de prudencia, aceptable |
| 22 | Cardio | **Aceptable** | Correr fuera en modo prudente y con limitaciones de pierna o espalda. Quitar la bicicleta con «rodilla» es prudente de más, aceptable mientras se pide consultar |
| 23 | Sesión reducida | **Aceptable** | Nunca añade series; enfermedad = descanso, correcto |
| 24 | Calentamiento y calma | **Aceptable** | 30 s por estiramiento, por debajo de los 60 s totales de Garber 2011 |
| 25 | Fuentes | Ver la primera tabla | Existen 20 de las 23; tres sin verificar (LeSuer, Epley, Rikli). Cuatro atribuciones incorrectas (E12) |

### Seguridad: lo medido

| Qué | Resultado |
|---|---|
| `requiereProfesional` | Sin plan y sin prueba. **Correcto** |
| «embarazo», «embarazada de 5 meses», «insuficiencia cardiaca», «infarto hace un año», «me operaron del corazón», «dolor en el pecho», «cáncer», «epilepsia», «recién operado» escritos como limitación | **Dan plan** (en modo prudente). Son las mismas situaciones que en el cuestionario bloquean. Riesgo alto |
| «marcapasos», «angina», «ictus», «aneurisma», «trombosis», «anticoagulantes», «quimioterapia», «desprendimiento de retina», «cesárea», «posparto» | No se reconocen: plan en modo prudente con aviso |
| «hernia discal», «ciática», «lumbalgia», «hernia inguinal», «esguince de tobillo», «túnel carpiano», «codo de tenista», «mano rota», «fascitis plantar» | Quitan los ejercicios de la zona pero el plan es **normal**: intermedio, hasta 1 repetición en reserva y subidas del 10 %. El propio documento dice que el motor no distingue una molestia de una lesión |
| «hernia de hiato», «hernia inguinal» | Se leen como zona lumbar (y cadera): no son eso |
| «sin lesiones» | Activa el modo prudente (por la palabra «lesión»). Inofensivo |
| Lista de ejercicios en modo prudente | **Idéntica** a la de un principiante sano (122 de fuerza en el gimnasio). Incluye dominadas, sentadilla con barra, press militar con barra, press de banca con barra, remo con barra, hiperextensiones y flexiones con los pies elevados. Medido: a una persona de 70 años le sale sentadilla con barra y press inclinado con barra; a una con salud delicada, flexiones con los pies elevados |
| Tope de subida | Cumplido en todos los casos |
| Retomar | 15 días, −10 %; 200 días, solo −20 %. Una prueba de nivel de hace 300 días sigue dando kilos (−20 %) |
| Margen con carga provisional | Confirmado: semana 2 de un intermedio, `rir: 1` y `carga.rirMinimo: 3` en la misma serie |
| Semana inicial | Confirmado: `bloqueDeHoy` cuenta desde `fechaInicio` o desde el 5 de enero de 2026; el primer plan puede ser de la semana 2 (1 en reserva) o de descarga, y avanza por calendario aunque no se entrene |
| Avanzado, 6 días | Medido: «buenos días» con barra a 5-8 repeticiones con 1-2 en reserva (hasta el 86 % del 1RM) |

### Cambios exigidos antes de enseñar el plan de entrenamiento

| | Dónde | Cambio | Fuente |
|---|---|---|---|
| E1 | `limitaciones.ts`, `contexto.ts` | Un texto de limitación con embarazo, posparto o cesárea, corazón (cardiaco, insuficiencia, infarto, angina, arritmia, marcapasos), ictus, aneurisma, trombosis o anticoagulantes, cáncer o quimioterapia, epilepsia, operación o cirugía recientes, o «dolor en el pecho», da **sin plan** (`requiere-profesional`), igual que el cuestionario. Con pruebas | Garber 2011 (valoración profesional previa); ACOG 804; apartado 16 |
| E2 | `contexto.ts` | Cualquier limitación reconocida (zona) o molestia en la prueba activa el **modo prudente**, no solo las palabras de salud. «Hernia» sin «discal» o «disco» se trata como salud, no como zona lumbar | Principio de prudencia; el motor no distingue molestia de lesión |
| E3 | `limitaciones.ts` | El modo prudente necesita lista propia. No proponer en él: barra libre sobre la espalda, sobre la cabeza o sobre el pecho (`sentadilla-barra`, `gemelos-barra`, `press-militar-barra`, `press-banca-barra`, `press-inclinado-barra`, `press-banca-agarre-cerrado`), `remo-barra`, `remo-barra-t`, `hiperextensiones`, `sentadilla-bulgara-mancuernas`. Y pasar a «solo con experiencia» `dominadas`, `dominadas-supinas` y `flexiones-pies-elevados` (la fuente los da como principiante) | Criterio de prudencia del revisor, sin fuente que los prohíba: ACSM 2009 admite peso libre en mayores, pero con especialistas; aquí no hay supervisión |
| E4 | `progresion.ts` o `generador.ts` | Un solo margen por serie: con carga «por elegir», `rir` = máximo entre el de la semana y `rirMinimo` | Coherencia; Helms 2016 |
| E5 | `prescripcion.ts` | En ejercicios compuestos, nunca menos de 2 repeticiones en reserva: intermedio 3-2-2, avanzado 2-2-2. El 1 queda solo para aislamiento en intermedio y avanzado | Helms 2016 (2-4 en ejercicios principales); Halperin 2022 (error de una repetición) |
| E6 | `entrenoDePerfil.ts` | El bloque empieza en la **semana 0** la primera vez que se enseña el plan, y mientras no haya sesiones registradas no avanza | Principio de prudencia; ACSM 2009 (progresión gradual) |
| E8 | `progresion.ts`, `prescripcion.ts` | Con 56 días o más sin registrar el ejercicio, o con una prueba de más de 56 días y sin registros, **no se da cifra**: carga «por elegir» con 3 en reserva. La cifra de 56 días es criterio del revisor | Mujika y Padilla 2000 solo cubre menos de 4 semanas |
| E9 | `limitaciones.ts`, base | `buenos-dias-barra` pasa a «nunca se propone» (hay equivalentes más seguros). `press-militar-kettlebells`, fuera hasta corregir su texto (acaba con las pesas detrás de la cabeza). `aduccion-cadera-polea` figura con cuádriceps como músculo principal: el motor le cuenta volumen de cuádriceps; corregir a aductores o sacarlo del generador, y lo mismo con `aduccion-cadera-banda`, cuyo texto describe una abducción | Criterio de prudencia; error de datos |
| E10 | Ficha `lenador-polea` | Quitar «Repite hasta el fallo» | Contradice la regla del motor; Refalo 2023 |

### Cambios exigidos antes de enseñar la prueba de nivel

| | Dónde | Cambio | Fuente |
|---|---|---|---|
| E7 | `prueba.ts` | Principiante y modo prudente: serie de 8-10 repeticiones dejando **3 o más** en reserva (el 1RM sale subestimado, que es el lado seguro). Nadie hace la prueba con bisagras con peso libre: quitar `peso-muerto-piernas-rigidas-mancuernas` y `peso-muerto-rumano` de los candidatos de cadera (quedan hip thrust, pull-through y puente) | ACSM 2009 (principiantes, 8-12 repeticiones al 60-70 %); Helms 2016; Reynolds 2006 |

### Cambios exigidos antes de cerrar la Fase 3

| | Dónde | Cambio | Fuente |
|---|---|---|---|
| E11 | `progresion.ts` | En principiante y modo prudente, subir la carga solo tras **dos sesiones seguidas** en lo alto del rango | ACSM 2009 |
| E12 | `docs/motor-entreno.md`, comentarios del código | Corregir las atribuciones: el 30-50 % de la descarga es criterio propio (no está en Bell 2023); la menor fiabilidad del RIR lejos del fallo es de Helms 2016 y Halperin 2022, no de Zourdos 2016; la regla del 2-10 % con su condición completa; Pelland es de 2026; Schoenfeld 2017 con su matiz; el desacuerdo sobre la frecuencia; Chodzko-Zajko, Fragala, los 10-30 s de Garber y las 7 horas de Watson, como no verificados | Este apartado |
| E13 | Fichas de ejercicios | Reescribir: «las rodillas no deben pasar de la punta de los pies» (8 fichas) por «rodillas en la línea de los pies, talones apoyados»; «arquear la zona lumbar» en dominadas y jalones por «espalda neutra, pecho arriba»; las cuatro respiraciones contradictorias; las manos a 90 cm en las flexiones; «lo más rápido posible» en el paseo del granjero; «como si vertieras agua» en las elevaciones laterales. Dejan de ser traducción fiel: marcarlas como texto propio | Fry 2003 (rodillas); el resto, errata o criterio de prudencia sin fuente leída |
| TE1 | Pantallas | Sin plan por `requiereProfesional`: decir que esas situaciones también necesitan criterio profesional para el ejercicio (el cuestionario solo habla de dieta) | Garber 2011; ACOG 804 |
| TE2 | Pantallas | Carga «por elegir»: empezar con poco peso, la primera sesión es de toma de contacto; explicar qué son las repeticiones en reserva | Helms 2016 |
| TE3 | Pantallas | Decir que el 1RM es una estimación; que con barra libre en press o sentadilla se usan topes de seguridad o ayudante; y repetir en las sesiones, no solo en la prueba, cuándo parar (dolor en el pecho, mareo, falta de aire) | Garber 2011 |
| TE4 | Pantallas | Por cada limitación, enseñar qué se ha quitado, y que el plan no trata la lesión | Regla 9 |

### Recomendados

- RE1. Principiante: 3 series por ejercicio como máximo (ACSM 2009: 1-3 al empezar).
- RE2. Niveles de la base: `press-hombro-mancuernas`, `eliptica`, `face-pull` y `gemelos-mancuernas` a principiante (hoy dejan sin hombro, gemelos ni elíptica a quien empieza). Criterio propio.
- RE3. Reducir la sesión con 6 horas o menos, no con menos de 6 (Craven 2022).
- RE4. Con limitación lumbar, quitar también las familias `crunch` y `elevacion-piernas` (quedan plancha, bicho muerto y press Pallof). Sin fuente leída.
- RE5. Descarga del principiante: mantenerla es inofensivo; no presentarla como necesaria (Bell 2023; Pancar 2026).
- RE6. Permitir al usuario indicar el salto de carga de su máquina o sus mancuernas; si no, en modo prudente casi nunca sube.
- RE7. Plancha de prueba en modo prudente: tope de 30-45 s.
- RE8. Abdomen y gemelos: no avisar de «volumen bajo» cada semana; con 3 sesiones de 60 minutos sale siempre (medido).
- RE9. La rueda abdominal recibe el rango de aislamiento (10-15); debería usar el de peso corporal (5-20).
- RE10. Añadir «sin lesiones» y «ninguna lesión» a los textos que significan «ninguna».

### Casos «DUDOSO» de la base de ejercicios

- **Retirar del generador:** `buenos-dias-barra` (E9); `press-militar-kettlebells` hasta corregir el texto.
- **Corregir datos:** músculos de `aduccion-cadera-polea` y texto de `aduccion-cadera-banda` (E9); nivel de `dominadas`, `dominadas-supinas` y `flexiones-pies-elevados` (E3).
- **Corregir texto:** los de E10 y E13.
- **Exclusiones del agente, aprobadas:** las 12 de «nunca» y las 8 de «solo con experiencia». La sentadilla frontal y la elevación de piernas colgado quedan como avanzado, correcto.
- **Sin cambio:** extensión de cuádriceps limitada a 90 grados (prudente de más, inofensivo); precaución del pullover; estiramiento con palo (ya excluido con «hombro»); patrones de fondos, remo alto y escaladores; aperturas como aislamiento (correcto).
- **Niveles incoherentes restantes:** RE2.

### Sin verificar en esta pasada

| Punto | Por qué |
|---|---|
| Texto de Brzycki 1993 y su fórmula | Copia escaneada ilegible; fórmula vista solo en secundarias |
| LeSuer 1997, Epley 1985, Rikli y Jones 2001 | No localizados o no leídos |
| Cifras de Chodzko-Zajko 2009 y de Fragala 2019 | Solo resumen, sin cifras |
| «7 horas o más» de Watson 2015 y «10-30 s» de Garber 2011 | No están en los resúmenes |
| ACSM 2009 | Leído por extracción propia de un PDF; rangos reconstruidos |
| Helms 2016 y Bell 2023 | Texto completo, pero por búsqueda de frases, no de corrido |
| Contraindicaciones concretas del embarazo (ACOG) y guía de cardiología deportiva (ESC 2020) | Solo el resumen de ACOG; la guía ESC no tiene resumen |
| Riesgo de cada ejercicio excluido; exclusiones por zona; prueba del habla | Sin fuente leída: criterio de prudencia |
| Topes de series, tiempos, factores de recuperación, saltos de carga, cortes de volumen por nivel | Criterio propio del motor, sin fuente |
| Niveles de experiencia del cuestionario (6 meses, 2 años) | ACSM 2009 llama intermedio a unos 6 meses de entrenamiento constante y avanzado a «años»: coherente, pero sin corte exacto |
| Licencia de free-exercise-db e instrucciones | No revisada en esta pasada (textos de origen dudoso, según `docs/datos-ejercicios.md`) |
| Pantallas de Entreno y sus textos | No revisados |

### Visto bueno

**No todavía.** El plan de entrenamiento puede enseñarse cuando E1 a E6 y E8 a E10 estén hechos, con pruebas, y revisados. La prueba de nivel, además, cuando lo esté E7. E11 a E13 y los textos TE1 a TE4 deben estar antes de cerrar la Fase 3.

## 19. Sexta pasada: textos de salud revisados por el redactor, ritmo fijo y textos de Entreno (28 de noviembre de 2026)

Leídos `docs/diseno/05-revision-de-textos.md` (apartado 3, S1 a S13), `PantallaDePregunta.tsx`, `Pasos.tsx`, `preguntas.ts`, `respuestas.ts`, `AvisoDeSalud.tsx`, `ResumenDePlan.tsx`, `planDePerfil.ts`, `motor/plazo.ts` y `Entreno/textosDeEntreno.ts` (este último, a medio cambiar por otro agente). No se han buscado fuentes nuevas: todo se apoya en apartados anteriores. No se ha ejecutado nada.

### S1 a S13

Comprobado: ninguna propuesta toca las seis situaciones de `requiereProfesional`, la pregunta de `saludDelicada` ni las listas del aviso largo. Dos propuestas sí cambiaban lo afirmado (S8) o se quedaban cortas (S1) y se corrigen aquí.

| | Veredicto | Texto final o condición |
|---|---|---|
| S1 | **Aprobado con cambio** | Ver «Plazo saludable», abajo |
| S2 | **Aprobado** (ya aplicado) | Ver «Plazos», abajo |
| S3 | **Aprobado con cambio** | Si se dan los dos motivos, se dicen los dos: «…más de lo que la app admite por tu edad y por lo que has indicado sobre tu salud». Hoy `conRitmoPrudente` solo devuelve sí o no: el motivo debe darlo el motor, no deducirlo la pantalla |
| S4 | **Aprobado** | Unificar también las mismas frases de `Dieta/textosDeDieta.ts` |
| S5 | **Aprobado** | Se conserva «Habla con tu médico o con un dietista-nutricionista colegiado.» |
| S6 | **Aprobado con cambio** | En las dos pantallas se conserva la frase del médico. Paso 2: «Conviene que tu médico vea el plan antes de seguirlo. La app irá con más prudencia: no pasará del ritmo de cambio de peso recomendado y pondrá una proteína más moderada.» Plan: «Por lo que has indicado sobre tu salud, el plan no pasa del ritmo recomendado y lleva una proteína más moderada. Conviene que tu médico lo vea antes de seguirlo.» |
| S7 | **Aprobado** | Valores sin cambio: error del gasto 10 % (apartados 1 y 16, T5), rango general de proteína 10-35 % de la energía (IOM 2005, apartado 8), dos semanas seguidas (N3, criterio del revisor). Cada constante, con comentario que remita a este documento |
| S8 | **Aprobado con cambio** | «Se afina con la evolución real de tu peso» se rechaza: da a entender que la app lo hace sola, y el recálculo no existe (T5). Texto: «Es una estimación. El error individual puede ser del {error} % o más. Conviene corregirla con la evolución real de tu peso.» Sin «oficial»: el organismo (National Academies) no es un órgano de gobierno. Texto: «Es la cantidad mínima de referencia de un organismo científico de nutrición. No es un límite por debajo del cual esté demostrado un daño.» La frase del «Ajuste diario», aprobada |
| S9 | **Aprobado** | Las tres frases dicen lo mismo que T3 y T4 |
| S10 | **Aprobado con cambio** | Actividad sin solape: Bajo, «Algo de movimiento o ejercicio suave 1 o 2 días por semana»; Moderado, «Ejercicio de 3 a 5 días por semana»; Alto, «Ejercicio intenso 6 o 7 días por semana». Sustituye a T6. Es criterio del revisor: las descripciones, como los factores, no tienen fuente primaria (apartado 3); quien hace 3 días pasa a Moderado porque los dos niveles bajos tienden a infravalorar el gasto. Experiencia: los tres tramos ya no se solapan; quedan como están (coherentes con ACSM 2009, apartado 18, sin corte exacto en la fuente). Son textos de ayuda, no umbrales del motor: no hace falta sacarlos de él |
| S11 | **Aprobado** | No cambia el contenido del aviso |
| S12 | **Aprobado** | |
| S13 | **Aprobado** | Correcto: Mifflin-St Jeor usa también el sexo (apartado 1) |

### «Plazo saludable»

El redactor tiene razón. `evaluarPlazo` solo comprueba que el ritmo no supera el máximo y que los pesos no son bajos; no puede afirmar que un plazo sea saludable para una persona. Además hoy lo dice, en verde, de un plazo al 1 % semanal, cuando el recomendado es más lento (apartado 16, punto 5). Comprobado: quien responde sí a `requiereProfesional` no ve nunca esta pregunta (`tieneMeta`).

- Ritmo igual o más lento que el recomendado: «Ese plazo entra en el ritmo que la app admite. {Perder} {kg} kg en {semanas} supone un {ritmo} % de tu peso cada semana.» Recuadro «bien».
- Ritmo entre el recomendado y el máximo: la misma frase y, a continuación, «Es más rápido que el ritmo recomendado: a ese ritmo, el plazo sería de {semanas}.» Recuadro «nota», no «bien». Se puede continuar. Que el ritmo supera el recomendado debe decirlo el motor (regla 1).
- Ayuda de la pregunta: «Elige una fecha. La app comprueba al momento si el ritmo entra en lo que admite.»
- Recomendado: renombrar el campo `saludable` de `plazo.ts` (por ejemplo, `admitido`) y corregir los comentarios que hablan de plazo «saludable» y «seguro».

### Ritmo fijado el día del cuestionario (`planDePerfil.ts`, `objetivo.fechaInicio`)

**Aceptable, con condiciones.** Es mejor que lo anterior: contar desde hoy hacía crecer el déficit cada día sin que el usuario hiciera nada. Con el ritmo fijo, el paso del tiempo juega del lado seguro al perder: el peso real baja, el gasto real también y el déficit real se va estrechando. Lo que no cubre:

| | Tipo | Condición |
|---|---|---|
| F1 | Exigido (ya vigente) | El aviso N3 sigue en la pantalla del plan mientras no exista el recálculo semanal. Ningún texto puede decir que la app corrige sola (motivo del cambio en S8) |
| F2 | Exigido antes de cerrar la Fase 2 | Pasada la fecha deseada, el plan sigue aplicando el mismo déficit o superávit sin fin, y la app no sabe si se ha llegado al peso deseado ni si se ha bajado de él. Debe avisar en el plan: «El plazo que fijaste terminó el {fecha}. Las cifras siguen siendo las de entonces. Repite el cuestionario con tu peso de hoy.» Lo mismo si no hay fecha y han pasado muchas semanas (propuesta: 12, criterio del revisor) |
| F3 | Exigido en la Fase 4 | N2 sigue pendiente y ahora importa más: con el peso del perfil congelado, la parada en IMC 18,5 no puede saltar. El recálculo semanal usa el peso registrado y pasa por `calcularPlanBase` |
| F4 | Recomendado | Los perfiles sin `fechaInicio` siguen contando desde hoy. Queda acotado por el ritmo máximo, pero es el comportamiento que se quiso quitar: pedirles repetir el cuestionario |

### Plazos (`PantallaDePregunta.tsx`)

**Aprobado.** «Al ritmo recomendado, el plazo sería de {semanas}: hasta el {fecha}» y «El plazo más corto que la app permite es de {semanas}» afirman lo mismo que T7. Omitir la segunda frase cuando las dos cifras coinciden (ritmo prudente) es correcto. «menos de 1 semana» solo puede salir en el plazo elegido por el usuario; los plazos del motor van redondeados hacia arriba a semanas enteras, que es el lado prudente. El botón puede llamarse «Usar esa fecha» (cambio 10 del redactor): lo exigido en T7 es que aplique el plazo recomendado, no su nombre.

### Textos de salud de Entreno (`textosDeEntreno.ts`, a medio cambiar)

Juicio de lo que había al leerlo; no es un visto bueno. Siguen mandando E1 a E13 y TE1 a TE4 del apartado 18.

| Texto | Veredicto | Debe decir |
|---|---|---|
| Modo prudente | **Aprobado con cambios** | «solo ejercicios sencillos» no es cierto hasta que E3 esté hecho: quitarlo o hacer E3 antes. Con `salud-delicada`, `condicion-de-salud` y `edad` falta «Conviene que tu médico vea el plan antes de seguirlo» (Garber 2011: con enfermedad crónica, tras valoración profesional). «Tus limitaciones hablan de algo de salud» es vago: «en tus limitaciones has escrito algo que parece un problema de salud» |
| Consulta a un profesional | **Aprobado con cambio** | Añadir (TE4): el plan no trata la lesión; si un ejercicio duele, se para y no se repite hasta consultarlo |
| Sin plan, `requiere-profesional` | **Aprobado con cambio** | Debe decir que la situación indicada también exige criterio profesional para el ejercicio (TE1), y no dar a entender que el ejercicio esté prohibido: «No significa que no debas moverte: quien te trata debe decirte qué ejercicio te conviene» (ACOG 804, apartado 18) |
| Sin plan, `sin-ejercicios` | **Aprobado** | «Las limitaciones no se quitan para cuadrar el plan» es correcto |
| Limitaciones sin reconocer | **Aprobado** | |
| Cargas a elegir | **Aprobado con cambio** | Falta TE2: empezar con poco peso, la primera sesión es de toma de contacto, y explicar una vez qué es el «margen» (repeticiones que podrías hacer todavía al acabar la serie) |
| Modo sesión | **Falta** | TE3: cuándo parar (dolor en el pecho, mareo, falta de aire, dolor agudo; ante una urgencia, 112), visible durante la sesión, y topes de seguridad o ayudante con barra libre |
| Descarga, cardio | **Aceptable** | «para recuperar» no la presenta como necesaria (RE5). La prueba del habla sigue sin fuente leída (apartado 18) |

### Sin verificar en esta pasada

- Nada de lo anterior se ha comprobado en pantalla ni con pruebas: es lectura de código y de textos.
- Las 12 semanas de F2 y los tramos de actividad de S10 son criterio del revisor, sin fuente.
- `textosDeEntreno.ts` estaba cambiando: hay que volver a leerlo cuando el otro agente termine.

## 20. Séptima pasada: comprobación de D1 a D9 y T1 a T5 en el motor de dietas (28 de noviembre de 2026)

Segunda pasada sobre el motor de dietas. Leídos el apartado 15 de `docs/motor-dieta.md`, `frecuencias.ts` (nuevo), `generador.ts`, `texto.ts`, `tolerancia.ts`, `despensa.ts`, `cambios.ts`, `garantias.ts`, `index.ts`, `tipos.ts`, las fichas de proteína de `fichas.ts`, `dietaDePerfil.ts`, `AlergiasDelPlan.tsx`, `PantallaDieta.tsx`, `textosDeDieta.ts` y las líneas de D9 en `seleccion.txt`. Además se ha ejecutado el motor real desde fuera del proyecto, sin tocar `src/`: más de 100 textos de alergia (59 con resultado esperado y el resto de sondeo), 151 planes de 28 días (11 perfiles, 5 objetivos de 1300 a 3200 kcal, 3 a 5 comidas; 14 combinaciones más no dan plan), 12 986 cambios de alimento, 1560 cambios de comida encadenados y 180 cambios de bloque. Las cifras «medidas» salen de ahí, y los límites se han contado con código propio, no con `frecuencias.ts`. Las 142 pruebas de `src/motor/dieta` y `src/pantallas/Dieta` pasan.

**No se ha leído ninguna fuente nueva en esta pasada**: las fuentes son las del apartado 17. Las cifras nuevas de este apartado (D10) son criterio de prudencia del revisor y así deben presentarse.

### Veredicto de los cambios exigidos

| | Veredicto | Cómo se ha comprobado | Detalle |
|---|---|---|---|
| D1 | **Aprobado** | Ejecutando (despensa) y leyendo (pantalla) | «anisakis», «LTP», «látex», «penicilina», «ácaros», «ovoalbúmina», «PLV», «rosáceas», «histamina», «fructosa», «cítricos», «ninguna» quedan sin reconocer y `dietaDePerfil` devuelve `alergias-sin-reconocer` sin plan. En «pescado y anisakis» bloquea solo «anisakis». La confirmación «no es un alimento» vive en memoria. Matiz: R8 |
| D2 | **Aprobado** | Ejecutando | Las fugas del apartado 17 ya no se producen: «nuez» quita los 9 alimentos de frutos secos de los menús; «melocotón» y «nectarina» se quitan juntos; «cereales», «celíaca», «cebada», «centeno», «espelta», «kamut», «avena» quitan el gluten; «caseína», «proteína de leche», «leche de vaca», «APLV» quitan la leche; «cefalópodos», los moluscos; «lupino», «cacahuate», «soya», «ajonjolí», su alérgeno; «pescado y marisco», «huevo, leche o soja», «Gluten; Huevos» se parten bien; «legumbres» quita también cacahuete y soja. Con cada texto se generó un plan: ningún alimento que debía faltar aparece |
| D3 | **Aprobado** | Leyendo; la lista, ejecutando | `quitadosPorAlergia` da la lista por alergia; el plan se genera de cero en cada cambio del perfil y solo se enseña si `problemasDelPlan` no devuelve nada; cada cambio se vuelve a comprobar en la pantalla. No se ha visto en pantalla |
| D4 | **Aprobado** | Ejecutando | 0 fichas de pez espada; 0 apariciones en 4228 días ni tras los cambios. Sigue en la base para el registro |
| D5 | **Aprobado** | Ejecutando | Fiambre o ahumado: máximo 1 en cualquier tramo de 7 días de los 151 planes y tras todos los cambios. Peso 0,5 |
| D6 | **Aprobado** | Ejecutando | Carne roja: máximo 3 platos y 700 g en crudo en cualquier tramo de 7 días, también con «me gusta» ternera, cerdo y cordero y tras los cambios |
| D7 | **Aprobado con matiz** | Ejecutando y a mano | El mínimo del motor coincide con la fórmula calculada a mano (2330 kcal con 52 g de grasa: 51,78 g; 2000 kcal con 47 g: 44,44 g). Ningún día por debajo; mínimo medido en planes normales, 23,7 % de las kcal. Matiz: la fórmula que pedí solo protege el 20 % de las kcal, no los 0,5 g/kg; con 100 kg y 1500 kcal (objetivo 50 g) el mínimo queda en 45 g, 0,45 g/kg. Es fallo de mi fórmula, no de la aplicación: R9 |
| D8 | **Aprobado** | Ejecutando | Mínimo medido: 400 g de fruta y verdura en los 4228 días, contando por papel y por categoría de la base (sin aguacate ni patata). Ningún día por debajo tras 12 986 cambios de alimento y 1457 de comida aceptados |
| D9 | **Aprobado** | Leyendo `seleccion.txt` y `alimentos.json` | Sulfitos en mosto, cerveza y dátiles; apio en kétchup; leche y soja en pan de centeno, pan rallado y biscotes, que dejan de figurar como veganos |
| T1 | **Aprobado** | Leyendo | `notaGramos` |
| T2 | **Aprobado** | Leyendo | `alergiasNota` y `alergiaCacahuete` (este solo cuando la alergia quita el cacahuete y no los frutos secos) |
| T3 | **Aprobado** | Leyendo | `notaVegana`, `notaBebidaVegetal` y «lácteo o bebida vegetal» |
| T4 | **Aprobado** | Leyendo | `textoDeReajuste`: sin culpa, sin compensar, y propone comer algo más bajo el mínimo. Aún no se usa en ninguna pantalla: revisar cuando exista el registro |
| T5 | **Aprobado** | Leyendo | `notaCosteYTiempo` |

### Recomendados aplicados y sin aplicar

- **R1 a R5 aplicados: no rompen nada.** Medido: calorías nunca por debajo del mínimo ni por encima del +3 %; hidratos nunca por debajo de 130 g; proteína del día, mínimo 0,950 del objetivo; totales recalculados a mano desde la base, sin diferencias. Calorías medias, 0,989 del objetivo. R1 se cumple en el 78 % de los desayunos (46 % en veganos) y en el 99 % de comidas y cenas; es blando y así se aprobó. Máximo en una toma: 91 g de proteína, sin daño documentado en adultos sanos (apartado 17, punto 7). R4: 2 platos de legumbre y 2 de pescado en todas las semanas en que la dieta lo permite.
- **R6 no se exige.** Con los valores por defecto (2,0, 1,6 y 1,8 g/kg), el −5 % deja 1,90, 1,52 y 1,71 g/kg, por encima del mínimo de cada rango. Solo queda por debajo si el objetivo ya está en el mínimo. Sigue recomendado.
- **R7 no se exige ahora.** Ninguno de esos alimentos entra en los menús salvo el queso cottage. Exigible cuando exista el registro de comidas.
- **Asimetría al ganar músculo: no se exige.** No afecta a la seguridad, solo a la eficacia: la media medida es un 1,1 % inferior al objetivo. Sin fuente leída sobre el margen adecuado; sigue recomendado.

### Los tres huecos que reconoce el agente

| Hueco | Medido | ¿Bloquea? |
|---|---|---|
| Los límites de 7 días no cruzan de un bloque al siguiente | En 180 cambios de bloque: carne roja con más de 3 platos en algún tramo de 7 días en 60, con un máximo de 6 platos pero nunca más de 700 g (máximo 690 g); 2 fiambres en 60; atún o bonito más de 3 veces en 99, con un máximo de 6 | **No bloquea.** Ocurre en un solo tramo cada 28 días; las recomendaciones leídas (WCRF) hablan de consumo habitual por semana y los gramos de carne roja no pasan del límite. La cifra del atún es de prudencia, sin fuente leída. Exigido cuando el plan se guarde (D11) |
| Al sustituir una comida no se exigen los mínimos de legumbre y pescado | Tras 120 cambios de comida seguidos por plan: 5 de 52 semanas bajan de 2 a 1 plato de legumbre; ninguna pierde el mínimo de pescado | **No bloquea.** R4 es una recomendación y el cambio lo pide el usuario. No se exige nada |
| El huevo, límite blando, llega a 14 platos en 7 días | Vegetariana sin legumbres ni soja (por gusto o por alergia): 14 platos de huevo cada 7 días en todos los planes, de 40 a 60 huevos enteros por semana (6 a 8 al día). En los perfiles habituales no pasa de 2 platos; huevo entero, unos 6 por semana de media en omnívoros (máximo 11) y 10 en vegetarianos (máximo 15) | **Bloquea solo esos perfiles.** Ninguna fuente leída respalda 6-8 huevos al día durante un mes; la AESAN habla de hasta 4 por semana (apartado 17). Es una dieta extrema (regla 9): no se enseña. Cambio D10 |

### Cambios exigidos

| | Cuándo | Cambio | Fuente |
|---|---|---|---|
| D10 | Antes de cerrar la Fase 2. Mientras tanto, condición del visto bueno | El huevo como plato necesita un techo que no ceda. Propuesta: como mucho 7 platos en 7 días (uno al día); si con eso no hay plan, se dice «faltan alimentos para tu dieta» en lugar de dar el menú. Cuando el límite blando de 2 ceda (entre 3 y 7), decirlo en pantalla sin presentarlo como límite de salud. **Hasta que esté hecho, no se enseña ningún plan con más de 2 platos de huevo en 7 días**: basta con que `dietaDePerfil` dé `plan-no-valido` si `problemasDeFrecuencia(dias, { incluirBlandos: true })` devuelve algo | Regla 9; cifra de prudencia del revisor, sin fuente de daño leída |
| D11 | Cuando el plan se guarde (hoy se genera de cero) | El primer día de un bloque debe ver los 6 últimos días del anterior al aplicar los límites de 7 días | WCRF; coherencia con D5 y D6 |

### Recomendados nuevos

- R8. Para decidir si una alergia escrita «se reconoce», exigir palabra entera (con plurales) y no un trozo de palabra. Medido: «polen» se da por reconocido porque coincide con «polenta», «polvo» con «en polvo» y «nada» con «granada»; no bloquean el plan. Ninguno es un alimento y la lista de D3 enseña que no quitan nada de los menús, por eso no se exige; pero «polen» debería tratarse como «LTP» o «látex». Para excluir puede seguir valiendo el trozo de palabra, que quita de más.
- R9. Suelo de grasa del día: `max(objetivo × 0,9, min(objetivo, max(20 % de las kcal / 9, 0,5 g/kg)))`. Exige pasar el peso de referencia al objetivo diario. Solo cambia algo con mucho peso y pocas calorías.
- R10. Un nombre de marisco concreto («gambas») quita solo ese alimento, no el grupo de crustáceos; es lo que el usuario escribió y la lista de D3 lo enseña. Sin fuente leída sobre reactividad cruzada: no se exige, pero convendría un texto que lo diga.

### Honestidad de la evidencia

- El huevo: hay desacuerdo. La app no debe presentar ni el 2 ni el 7 como límites de salud demostrados. El huevo duro del desayuno y del complemento no cuenta en ningún límite.
- Una vez cada 7 días para fiambres y tres para atún y bonito siguen siendo cifras del revisor.

### Sin verificar en esta pasada

- Nada se ha visto en pantalla: D1, D3 y los textos T1 a T5 se han comprobado leyendo el código y con las pruebas de `dietaDePerfil.test.ts`.
- `textoDeReajuste` (T4) no está conectado a ninguna pantalla.
- Siguen sin verificar los puntos de la tabla «Sin verificar» del apartado 17.
- El guion de esta pasada no se guarda en el proyecto.

### Visto bueno

**Sí, con una condición.** D1 a D9 y T1 a T5 están aplicados. Los menús pueden enseñarse al usuario siempre que no se enseñe ningún plan con más de 2 platos de huevo en 7 días (condición de D10). Los avisos de salud y de alergias (T1 a T3, D3) deben verse junto al plan. D10 debe estar hecho antes de cerrar la Fase 2; D11, cuando el plan se guarde.

## 21. Octava pasada: comprobación de E1 a E13 y TE1 a TE4 en el motor de entrenamiento (11 de diciembre de 2026)

Segunda pasada sobre el motor de entrenamiento. Leídos el apartado 18 de `docs/motor-entreno.md`, `limitaciones.ts`, `contexto.ts`, `progresion.ts`, `prescripcion.ts`, `garantias.ts`, `texto.ts`, `prueba.ts`, `recuperacion.ts`, las partes de prescripción y planificación de `generador.ts`, `entrenoDePerfil.ts`, `textosDeEntreno.ts` y dónde se pintan sus textos (`PlanDeEntreno.tsx`, `ModoSesion.tsx`, `PantallaEntreno.tsx`), `correcciones.txt` y el cambio exacto de las fichas (diferencias del commit `58a511c` en `herramientas/ejercicios/instrucciones/`). Las 249 pruebas de `src/motor/entreno/`, `entrenoDePerfil.test.ts` y `src/datos/ejercicios/` pasan.

Además se ha ejecutado el motor real, empaquetado fuera del proyecto y sin tocar `src/`: los 54 textos de limitación y 120 frases más; 24 990 contextos en modo prudente (edades de 18 a 90, salud delicada, enfermedad, texto sin reconocer, zona; 7 combinaciones de lugar y material, de 1 a 7 días, de 20 a 90 minutos, los tres niveles) con 299 880 semanas; 113 444 ejercicios planificados en perfiles sin limitaciones; 11 520 semanas sin modo prudente; 2646 perfiles habituales para las sesiones cortas; y casos sueltos de progresión, parón, bloque y prueba. Las cifras «medidas» salen de ahí. Las listas de ejercicios prohibidos se han escrito a mano en el guion, sin fiarse de las del código.

**Fuentes nuevas de esta pasada**, solo para dos puntos:

| Fuente | Acceso | Qué dice |
|---|---|---|
| Garber CE y otros. *Med Sci Sports Exerc.* 2011;43(7):1334-1359. DOI: 10.1249/MSS.0b013e318213fefb (ya en el apartado 18) | **[R]**, releído | 2-3 días por semana, ejercicios de fuerza **para cada uno de los grandes grupos musculares**. Sostiene que una sesión de dos ejercicios no es un entrenamiento completo |
| Agencia Europea de Medicamentos, fichas públicas de Eliquis, Xarelto, Pradaxa y Lixiana (ema.europa.eu/en/medicines/human/EPAR/…) | Resumen de la ficha, por extracción automática | Sus principios activos son apixabán, rivaroxabán, dabigatrán y edoxabán; son anticoagulantes. Solo sirve para añadir esos nombres comerciales a la lista de E1 |

Todo lo demás se apoya en las fuentes del apartado 18. Las cifras y listas nuevas de este apartado son criterio de prudencia del revisor y así deben presentarse.

### Veredicto de los cambios exigidos

| | Veredicto | Cómo se ha comprobado | Detalle |
|---|---|---|---|
| E1 | **Aprobado con cambios (E14)** | Ejecutando | Los 54 textos dan lo pedido: 22 sin plan, 29 en modo prudente, 3 normales. El sin plan llega también a la prueba de nivel. Quedan frases naturales que no bloquean (abajo) |
| E2 | **Aprobado** | Ejecutando | Cualquier zona («Codo», «Hombro», «Zona lumbar», «cuello») da perfil `prudente` y nivel principiante aunque se declare avanzado. Una molestia en la prueba de fuerza, de movilidad o de resistencia, también. «hernia inguinal» y «hernia de hiato» ya no son zona lumbar ni cadera |
| E3 | **Aprobado** | Ejecutando | 0 ejercicios de la lista prohibida o de «solo con experiencia» en 299 880 semanas en modo prudente; 0 entre 583 296 cambios de ejercicio ofrecidos; 0 en sesiones alternativas (viaje, sin material, poco tiempo); 0 en los protocolos de prueba. Ningún ejercicio con barra o barra Z como material principal llegó a un plan prudente. El agente añadió `press-frances-barra-z` y `zancada-barra`: correcto |
| E4 | **Aprobado** | Ejecutando | 44 628 ejercicios con carga «por elegir»: en todos, `rir` = `rirMinimo` y nunca menos de 3. Tras `ajustarPorRecuperacion` (cinco estados por sesión), igual, y ni el margen baja ni las series suben |
| E5 | **Aprobado** | Ejecutando | 0 compuestos con menos de 2 en reserva. El 1 aparece solo en aislamiento de intermedio (semana 2) y avanzado (semanas 1 y 2); nunca en principiante ni prudente. «Compuesto» es todo lo que no tiene patrón de aislamiento o de zona media |
| E6 | **Aprobado** | Ejecutando | `bloqueDeHoy` da semana 0 con cualquier fecha de inicio (hasta 11 meses atrás). Tres semanas sin registrar: sigue en 0. Una descarga sin hacer no avanza. Hoy no se guardan sesiones, así que el plan se queda en la semana 0 (3 en reserva; 2 en avanzado) y no hay descargas: es lo prudente |
| E7 | **Aprobado** | Ejecutando | Principiante y prudente: 8-10 repeticiones con 3 o más en reserva; plancha con tope de 45 s en prudente. Cadera: hip thrust, pull-through o puente; ninguna bisagra con peso libre. 40 kg × 8 con 3 en reserva da 53,3 kg (40 × 36 / 27, calculado a mano) y queda marcado como subestimado |
| E8 | **Aprobado** | Ejecutando | Último registro hace 55 días: 45 kg (−20 % de 60, redondeado abajo). Hace 56, 57, 200 y 400: «por elegir» con 3 en reserva y marca de parón. Prueba de hace 56 días o más sin registros: igual. Por el generador entero, con historial de 60 y de 200 días: las 12 cargas, «por elegir». La detección necesita la fecha de la sesión; la app siempre la pasa |
| E9 | **Aprobado** | Ejecutando y leyendo | `buenos-dias-barra`, `press-militar-kettlebells` y `aduccion-cadera-polea`: 0 apariciones en 11 520 semanas sin modo prudente (pidiéndolos como favoritos) ni entre los cambios ofrecidos. El texto nuevo del press con kettlebells es correcto; puede seguir fuera o volver al generador, a elección del director. Para la aducción en polea, ver abajo |
| E10 | **Aprobado** | Leyendo la base | La única mención de «fallo» en las 198 fichas es «sin llegar al fallo» |
| E11 | **Aprobado** | Ejecutando | Principiante y prudente: una sesión en lo alto, misma carga (`confirmar-subida`); dos seguidas con la misma carga, sube. Dos seguidas con cargas distintas, o con una sesión normal en medio, no sube. Intermedio y avanzado suben tras una. En los casos medidos (mancuernas de 8 a 42 kg, máquina de 50 a 105 kg): prudente, nunca más del 5 %; principiante, nunca más del 10 % |
| E12 | **Aprobado** | Leyendo | Atribuciones corregidas en `docs/motor-entreno.md` y en los comentarios. Queda sin matizar la cabecera de `plantillas.ts` («cada grupo dos veces», Schoenfeld 2016, sin el desacuerdo de 2019) y la de `prescripcion.ts` (dice que el modo prudente es solo por salud o edad) |
| E13 | **Aprobado** | Leyendo el cambio exacto | Ver «Fichas reescritas» |
| TE1 | **Aprobado** | Leyendo y generando el texto | Cita lo escrito, dice que también el ejercicio necesita criterio profesional y que no significa no moverse. Explica cómo corregir una operación antigua |
| TE2 | **Aprobado** | Leyendo | Poco peso, primera sesión de toma de contacto, y qué es el margen. Cuando la carga es «por elegir» por un parón, el aviso general sigue diciendo «Sin prueba de nivel»: afinarlo |
| TE3 | **Aprobado con cambio (TE5)** | Leyendo | «Cuándo parar» y los topes con barra libre están en el plan y en cada serie del modo sesión; la estimación del 1RM se dice. Falta en los días de cardio |
| TE4 | **Aprobado** | Generando el texto | «Por la rodilla se han quitado 15 ejercicios: …» y «El plan no trata ninguna lesión. Si un ejercicio te duele, páralo y no lo repitas hasta consultarlo» |
| Textos del punto 5 del apartado 19 | **Aprobados** | Leyendo y generando | Modo prudente: ya no dice «solo ejercicios sencillos»; lo que dice ahora (menos series, más margen, sin barra libre sobre espalda, pecho o cabeza) es cierto con E3. La frase del médico sale con salud delicada, enfermedad escrita y edad. Para el redactor: con dos motivos sale «Has indicado una enfermedad… y por tu edad», mal construida |

### Extensiones del agente en E1

**Razonables. Bloquean de más en casos concretos, pero el texto de sin plan cita lo escrito y dice cómo corregirlo, así que es recuperable. Aceptable.** Lactancia y trastornos de la conducta alimentaria bloquean por coherencia con el cuestionario (allí lo hacen por la dieta), no porque se haya leído una fuente que contraindique el ejercicio. Desmayos, retina e «insuficiencia» son criterio de prudencia sin fuente leída.

| Medido | Resultado | Juicio |
|---|---|---|
| «insuficiencia venosa», «insuficiencia de vitamina D» | Sin plan | De más. Recomendado: no bloquear si sigue «venosa» o «de vitamina» (RE12) |
| «operado de menisco», «operado de menisco hace 8 meses» | Sin plan | Correcto: sin fecha no se sabe si es reciente |
| «…hace un año», «…hace 5 años», «hace 2 años me operaron de la espalda» | Modo prudente con su zona | Correcto. El corte de un año es criterio del agente, aceptado |
| «…hace años», «…en 2015», «operación de apendicitis de niño» | Sin plan | De más; el texto explica cómo escribirlo. Recomendado reconocer «hace años» (RE12) |
| «operado del corazón hace 10 años», «operada de cáncer de mama hace 6 años» | Sin plan | Correcto: manda la enfermedad |
| «parto hace 3 años», «cesárea hace 4 años» | Sin plan | De más. Recomendado aplicarles la misma salvedad de «hace N años» (RE12) |
| «columna torácica» | Sin plan | De más: «torácico» debería bloquear solo junto a una palabra de dolor (RE12) |
| «dolor de hombro al hacer press de pecho», «soplo funcional de niño», «tumor benigno» | Sin plan | De más, del lado seguro. Sin cambio |
| «retinopatía diabética», «mareos», «migraña», «varices» | Modo prudente | Aceptable |

**Lo que no bloquea y debería** (medido; todas dan plan en modo prudente, con el aviso de consultar):

| Frase | Hoy | Debe dar |
|---|---|---|
| «me operé la rodilla», «me operé de la vista» | Prudente | Sin plan (operación sin fecha). El verbo en primera persona no se reconoce |
| «me van a operar de la rodilla», «me operan en enero» | Prudente | Sin plan |
| «acabo de dar a luz», «di a luz hace un mes», «aborto reciente» | Prudente | Sin plan (es el posparto de E1) |
| «me aprieta el pecho», «tensión en el pecho» | Prudente | Sin plan (es el «dolor en el pecho» de E1) |
| «ACV», «accidente cerebrovascular», «TVP» | Prudente | Sin plan (ictus y trombosis de E1) |
| «eliquis», «xarelto», «pradaxa», «lixiana» | Prudente | Sin plan (anticoagulantes de E1) |
| «pierdo el conocimiento» | Prudente | Sin plan (el agente ya bloquea «pérdida de conocimiento») |
| «palpitaciones», «me falta el aire», «ahogo», «disnea» | Prudente | Recomendado sin plan (RE13) |

«embarazada», «problemas de corazón», «bypass», «tengo un stent», «embolia pulmonar», «leucemia», «convulsiones», «postoperatorio de rodilla», «opresión en el pecho», «derrame cerebral» y «taquicardias» bloquean bien. «estoy en estado» y «espero un bebé» no; ninguna lista de palabras los cubrirá todos, y para eso está la pregunta del cuestionario, que nombra el embarazo.

### Sesiones de dos ejercicios o menos

Medido con 2646 perfiles propios (3 niveles, 7 lugares y materiales, 14 limitaciones, 3 personas, 3 repartos de días, 60 minutos): **589 tienen alguna sesión de 2 ejercicios** (el agente midió 646 con sus perfiles). Ninguna sesión de 1 ejercicio ni vacía; ningún perfil sin plan; ninguna garantía rota.

- En el gimnasio, 0 de 378. Con solo mancuernas, 0. Con solo bandas, 0.
- Con mancuernas, banco y bandas, 18 de 378, todos con cadera y rodilla a la vez: una sesión queda en «press con bandas × 2, crunch × 2» (21 minutos de 60) aunque la otra tiene siete ejercicios y hay ejercicios de brazo y de hombro posibles. Parece un defecto del reparto de series, no falta de ejercicios; no se ha diagnosticado. Para el desarrollador.
- Sin material (casa o aire libre), 191 de 378; con barra de dominadas y paralelas, 189 de 378.
- Por limitación: rodilla, tobillo, cadera o muñeca, 81 de 189 cada una; sin limitación, 4 de 189 (reparto de 4 días sin material: la sesión de torso queda en flexiones y un ejercicio de zona media).
- Ejemplo: principiante sin material y con «Rodilla», tres días: «flexiones × 2, crunch × 2» (21 minutos de 60), con siete grupos sin ningún ejercicio.

**Veredicto: aceptable, con aviso obligatorio (E15).** No hay riesgo: el motor hace lo correcto al no rellenar con ejercicios que la limitación excluye. Pero esa sesión se llama «Cuerpo completo» y no lo es (Garber 2011: cada gran grupo muscular, 2-3 días). Todos los casos llevan ya los avisos «Huecos sin ejercicio» y «Grupos con pocas series», que son técnicos y no dicen lo esencial. La causa de fondo son los huecos de la base sin material (tracción, bisagra, hombro, bíceps, tríceps, gemelos), ya anotados en `docs/motor-entreno.md`, apartado 15.

### Aducción en polea fuera del generador

**Vale para enseñar el plan**: E9 admitía las dos salidas y el motor ya no le cuenta volumen de cuádriceps (0 apariciones medidas). **No vale como solución final**: la ficha sigue diciendo «Músculos principales: cuádriceps» de una aducción de cadera, y la ficha se enseña al usuario (como alternativa de otros ejercicios y en el buscador). Además, si se registra a mano contaría como cuádriceps. El mecanismo para corregirlo ya existe (`correcciones.txt`): ver E16. Que la aducción la hacen los aductores es anatomía básica; no se ha leído una fuente para ello en esta pasada.

### Fichas reescritas

Son 27 con la marca «texto propio» en `revision.tsv` (el agente cuenta 26): las 22 de E13, el leñador (E10), las dos aducciones y el press con kettlebells (E9) y los buenos días con barra.

- **Aprobadas.** Las 8 de rodillas dicen lo pedido («en la línea de los pies», talones apoyados); la frase «que las rodillas pasen un poco de la punta de los pies es normal» cabe en Fry 2003, que es un estudio de sentadilla con barra en siete hombres entrenados: en la sentadilla hack y en el multipower es una extrapolación. Dominadas y jalones, las cuatro respiraciones, las flexiones, las elevaciones laterales y el paseo del granjero, correctos. La aducción con banda describe ahora una aducción (comprobada la dirección del tirón).
- **Consejos añadidos sin fuente**, todos de prudencia y aceptables como texto propio: «no arquees la zona lumbar» y «muñecas rectas» (press con kettlebells); «deja los pesos en el suelo doblando las rodillas, con la espalda recta» (paseo del granjero). Ninguno añade riesgo.
- **Fuera de lo pedido, visto al buscar** (recomendado, RE14): la plancha dice «aguanta así todo lo que puedas», que contradice el «nunca al fallo»; el remo en polea baja deja «la espalda un poco arqueada».
- La marca «texto propio» está en los archivos de trabajo, no en lo que ve el usuario: la app sigue diciendo «traducidas al español» (RE14).

### Cambios exigidos

| | Cuándo | Dónde | Cambio | Fuente |
|---|---|---|---|---|
| E14 | **Antes de enseñar el plan y la prueba** | `limitaciones.ts`, con pruebas | Completar las palabras de E1 para que las frases de la tabla «Lo que no bloquea y debería» den sin plan: (a) operación, también como verbo: «operé», «operar», «operan», «operen» (por ejemplo, las raíces `opera`, `opere`, `opero`), con la misma salvedad de «hace N años»; (b) `dar a luz`, `di a luz`, `dado a luz`, `aborto`; (c) con «pecho», también `apriet`, `apret` y `tension`; (d) `cerebrovascular`, `acv`, `tvp`, `eliquis`, `xarelto`, `pradaxa`, `lixiana`; (e) `conocimiento` junto a «pierdo» o «perder». Las frases de la tabla, como pruebas | Garber 2011 y ACOG 804 (apartado 18); EMA para los cuatro nombres comerciales |
| E15 | Antes de cerrar la Fase 3 | Motor (un aviso nuevo; la pantalla no lo deduce) y `textosDeEntreno.ts` | Cuando alguna sesión de fuerza tenga 2 ejercicios o menos (corte del revisor), aviso visible junto al plan. Título: «Plan incompleto». Texto: «Con tu material y tus limitaciones, el plan no tiene ejercicios para {grupos}. Por eso hay sesiones de solo {n} ejercicios. No es un entrenamiento completo: es lo que la app puede proponer con seguridad. Las limitaciones no se quitan para cuadrar el plan.» Y, solo si el usuario no tiene bandas ni mancuernas: «Con unas bandas elásticas o unas mancuernas habría más ejercicios posibles.» Los grupos y el número los da el motor | Garber 2011 [R]; lo de bandas y mancuernas, medido en esta pasada |
| E16 | Antes de cerrar la Fase 3 | `correcciones.txt`, `ejercicios.test.ts` | `aduccion-cadera-polea`: músculo principal, aductores. Después puede salir de `EXCLUIDOS_POR_DATOS` | Error de datos de la fuente |
| TE5 | Antes de cerrar la Fase 3 | `PlanDeEntreno.tsx` (tarjeta de cardio) y la futura pantalla de la prueba de nivel | «Cuándo parar» visible también en los días de cardio y durante toda la prueba de nivel (hoy los pasos de las pruebas sin carga no lo llevan) | Garber 2011; TE3 |

### Recomendados

- RE11. En modo prudente por edad o salud, preferir máquinas y ejercicios con apoyo a las zancadas con mancuernas y al peso muerto con piernas rígidas con mancuernas cuando haya alternativa (medido: a una persona de 70 años con salud delicada le salen los dos en el gimnasio, a 2 × 10-15 con 3 en reserva y carga a elegir). Criterio de prudencia, sin fuente: ACSM 2009 admite peso libre en mayores.
- RE12. Afinar los bloqueos de más: «insuficiencia» seguida de «venosa» o «de vitamina»; «hace años» sin número; la salvedad de «hace N años» también para parto y cesárea; «torácico» solo con palabra de dolor.
- RE13. `palpitaciones`, `falta de aire`, `me falta el aire`, `ahogo` y `disnea` como sin plan, por coherencia con «taquicardia», «soplo» y «desmayo», que el agente ya bloquea. Sin fuente leída en esta pasada.
- RE14. Plancha: «aguanta los segundos indicados». Texto de procedencia de las fichas: «traducidas al español y corregidas en algunos puntos».
- RE15. «no, ninguna», «ninguna por ahora» y «todo bien» activan el modo prudente por no reconocerse: añadirlos a los textos que significan «ninguna».
- RE16. Tras varias semanas seguidas sin ninguna sesión, volver a la semana 0 del bloque (hoy, tras 8 semanas de parón, el bloque sigue donde estaba; las cargas sí vuelven a «por elegir» por E8).
- Sigue pendiente RE6 (salto de carga del usuario). Medido otra vez: en modo prudente, mancuernas de 8 a 22 kg y máquinas de 50 a 95 kg no suben nunca.

### Sin verificar en esta pasada

- Nada se ha visto en pantalla ni en el iPhone: los textos se han leído en el código y se han generado con las funciones de `textosDeEntreno.ts`.
- No existe todavía pantalla de la prueba de nivel: el visto bueno de la prueba es para el protocolo del motor. Sus textos («pasos») son provisionales y hay que revisarlos cuando exista la pantalla.
- Las 198 fichas no se han leído enteras: solo las líneas cambiadas y una búsqueda de frases de riesgo.
- Siguen sin verificar los puntos de la tabla «Sin verificar» del apartado 18 (Brzycki 1993, LeSuer, Epley, Rikli, cifras de Chodzko-Zajko y Fragala, licencia de las instrucciones de free-exercise-db).
- Los cortes nuevos (2 ejercicios para el aviso de E15; un año para una operación) son criterio del revisor o del agente, sin fuente.
- El guion de esta pasada no se guarda en el proyecto.

### Visto bueno

**Sí, con una condición.** E1 a E13 y TE1 a TE4 están aplicados y el motor hace lo que promete: modo prudente con lista propia, un solo margen, compuestos con 2 o más en reserva, bloque en la semana 0, parones sin cifra y subida tras dos sesiones. El plan de entrenamiento y el protocolo de la prueba de nivel pueden enseñarse al usuario **cuando E14 esté aplicado y sus frases pasen como pruebas**; no hace falta otra pasada del revisor para eso. Los avisos de seguridad (modo prudente, consulta a un profesional, cuándo parar) deben verse junto al plan y en cada serie, como hoy. E15, E16 y TE5 deben estar hechos antes de cerrar la Fase 3.

## 22. Novena pasada: motor de progreso de la Fase 4 (12 de diciembre de 2026)

Leídos enteros `docs/motor-progreso.md` y los once archivos de `src/motor/progreso/` (sin sus pruebas, salvo consultas puntuales). El motor se ha ejecutado desde fuera del proyecto con un guion propio que no se guarda: 2000 repeticiones por caso con azar de semilla, más casos sin ruido hechos a mano. Las fuentes nuevas se han leído por el servicio de datos de PubMed (solo resúmenes) y, una, en la web de la revista. No se ha modificado nada de `src/`.

### Fuentes de esta pasada

| Fuente | Marca | Qué dice (lo leído) | Para qué se usa |
|---|---|---|---|
| Orsama AL, Mattila E, Ermes M, van Gils M, Wansink B, Korhonen I. Weight rhythms: weight increases during weekends and decreases during weekdays. *Obes Facts.* 2014;7(1):36-47. DOI 10.1159/000356147 | [R] | 80 adultos, 4657 pesajes: peso más alto el domingo y el lunes, baja entre semana; las variaciones entre fin de semana y días laborables son normales | Ventana de semanas enteras (28 días) |
| Turicchi J y otros. Weekly, seasonal and holiday body weight fluctuation patterns… *PLoS One.* 2020;15(4):e0232152. DOI 10.1371/journal.pone.0232152 | [R] | 1421 personas: vaivén dentro de la semana del 0,35 % del peso; en Navidad, subida media del 1,35 % | Lo mismo. No da la desviación de un día a otro |
| Heymsfield SB y otros. Voluntary weight loss: systematic review of early phase body composition changes. *Obes Rev.* 2011;12(5):e348-61. DOI 10.1111/j.1467-789X.2010.00767.x | [R] | La pérdida de peso tiene una primera fase distinta, de 4 a 6 semanas, con una vida media de menos de una semana y cambios rápidos de composición | Primeras semanas (P2) |
| Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss… *Am J Clin Nutr.* 1992;56(1 Suppl):292S-293S. DOI 10.1093/ajcn/56.1.292S | [R] | El glucógeno se guarda con tres o cuatro partes de agua; al empezar una dieta (muy baja en calorías, en el estudio) su gasto da una pérdida de peso que no es grasa | Lo mismo |
| Gaddey HL, Holder KK. Unintentional weight loss in older adults. *Am Fam Physician.* 2021;104(1):34-40. https://www.aafp.org/pubs/afp/issues/2021/0700/p34.html | [C] | Pérdida no buscada del 5 % o más del peso en 6 a 12 meses: debe estudiarse. La definición y la recomendación son para mayores de 65 años | Aviso de pérdida no buscada (P4) |
| Zheng Y y otros. Self-weighing in weight management: a systematic literature review. *Obesity.* 2015;23(2):256-65. DOI 10.1002/oby.20946 | [R] | 17 estudios en adultos que buscaban perder peso: pesarse con regularidad se asocia a más pérdida y no a peores resultados psicológicos | Pedir pesajes (punto 14) |
| Benn Y, Webb TL, Chang BP, Harkin B. What is the psychological impact of self-weighing? A meta-analysis. *Health Psychol Rev.* 2016;10(2):187-203. DOI 10.1080/17437199.2016.1138871 | [R] | 29 comparaciones: sin asociación con el ánimo, la imagen corporal ni la conducta alimentaria alterada; asociación negativa pequeña con el funcionamiento psicológico; el efecto cambia con la edad y otros factores | Lo mismo |
| Pacanowski CR, Linde JA, Neumark-Sztainer D. Self-weighing: helpful or harmful for psychological well-being? *Curr Obes Rep.* 2015;4(1):65-72. DOI 10.1007/s13679-015-0142-2 | [R] | 20 artículos: resultados negativos sobre todo en mujeres y en jóvenes; ninguno o positivos en personas con sobrepeso en tratamiento. Posibles efectos adversos en algunas personas | Lo mismo |
| Simpson CC, Mazzeo SE. Calorie counting and fitness tracking technology: associations with eating disorder symptomatology. *Eat Behav.* 2017;26:89-92. DOI 10.1016/j.eatbeh.2017.02.002 | [R] | 493 universitarios: quien usa contadores de calorías muestra más preocupación por la comida y más restricción. Es una asociación, no prueba causa | Rachas y cumplimiento (punto 20) |
| Levinson CA, Fewell L, Brosof LC. My Fitness Pal calorie tracker usage in the eating disorders. *Eat Behav.* 2017;27:14-16. DOI 10.1016/j.eatbeh.2017.08.003 | [R] | 105 personas con trastorno de la conducta alimentaria: el 73 % de quienes usaban la app creía que contribuía a su trastorno | Lo mismo |
| Sen PK. Estimates of the regression coefficient based on Kendall's tau. *J Am Stat Assoc.* 1968;63(324):1379-1389. DOI 10.1080/01621459.1968.10480934 | [N] | Solo se ha comprobado la ficha (título, revista, volumen, páginas y DOI coinciden en Crossref). El artículo no se ha leído | Nombre del método |
| Theil H. A rank-invariant method of linear and polynomial regression analysis. 1950 | [N] | Crossref solo tiene la reimpresión de 1992 (DOI 10.1007/978-94-011-2546-8_20, págs. 345-381). El volumen y las páginas de 1950 que cita `motor-progreso.md` no se han podido comprobar | Nombre del método |

El método de la recta (mediana de las pendientes de todos los pares) no depende de esas dos lecturas: es aritmética, está en `estadistica.ts` y se ha comprobado ejecutándolo. Los textos no deben presentar la recta como «método validado para el peso corporal»: no se ha leído ninguna fuente que lo valide para eso.

### Lo medido al ejecutar el motor

Supuestos iguales a los del agente (80 kg; vaivén diario de 0,4 o 0,7 kg, **cifras supuestas, sin fuente**) y, además, un vaivén que dura varios días (correlación de 0,5 entre un día y el siguiente).

| Caso | Resultado |
|---|---|
| Falsos avisos de «por encima del máximo» (1 %) perdiendo en realidad el 0,5 % | 14 días y 5 pesajes: 6-20 %. 14 días a diario: 1-19 %. 21 días y 5 pesajes: 1-12 %. 21 días y 8 pesajes: 1-8 %. 28 días, uno por semana: 0-5 %. 28 días a diario: 0-1 %. Las cifras del agente se reproducen |
| Detección de una pérdida real del 1,2 % | 14 días y 5 pesajes: 72 %. 21 días y 8 pesajes: 85 %. 21 días a diario: 95 %. 28 días a diario: 99 % |
| **Ritmo prudente** (65 años o más, o salud delicada: el máximo es el recomendado, 0,5 %) perdiendo justo el 0,5 % previsto | **Aviso de «por encima del máximo» en el 50 % de las revisiones, con cualquier cantidad de pesajes.** Con el 0,4 % real: 11-39 %. El agente no midió este caso. Con el corte en 0,75 %: 0,1 % (28 días a diario), 7 % (uno por semana), 10 % (21 días y 8 pesajes) |
| Primeras semanas: 1,5 kg de agua perdidos con vida media de 4 días, más el 0,5 % previsto, sin ruido | Ritmo medido: 1,28 % el día 14; 0,97 % el día 21; 0,80 % el día 28; 0,55 % el día 42. Con el mínimo de 14 días el primer juicio es casi siempre un falso «demasiado rápido» |
| **Retraso de la tendencia** | Tres semanas en 52 kg y 2 kg perdidos en la última: la tendencia dice **52,0 kg** con el peso real en 50,0 (la mediana de 7 días dice 50,9). Con un pesaje por semana (52, 52, 52, 52, 50): 52,0. La recta robusta no ve una caída reciente que afecte a menos de un tercio de los pesajes |
| Parada de IMC 18,5 (mujer de 165 cm, corte en 50,37 kg, pérdida constante del 0,5 %) | Peso real al saltar: mediana 50,35 kg; en el 5 % peor, 50,1 kg (a diario) y 49,8 kg (uno por semana). Con pérdida constante, la parada salta donde debe |
| N2 | 2741 revisiones al azar: el plan propuesto es siempre `calcularPlanBase(entradaDespues)`, `entradaVigente` lo reproduce, y nunca lleva más déficit (ni más superávit) que el perfil con el peso de hoy. 0 discrepancias |
| Afloje | Perdiendo el 1,05 % con un plan del 0,5 %: de 2319 a 2664 kcal (gasto 2706). Al 0,99 %, ningún cambio |
| Al mantener, perdiendo el 1 % por semana | Aviso `perdida-no-buscada` y el plan **baja** de 2759 a 2709 kcal, porque se recalcula con menos peso. Al ganar músculo perdiendo peso, igual (2979 a 2968) |

### Veredicto de los 22 puntos

| | Punto | Veredicto | Comentario |
|---|---|---|---|
| 1 | Recta robusta como «peso actual» | **Aprobado con cambio (P1)** | Sin retraso cuando la pérdida es constante, que es el caso normal. No sirve sola para las paradas: no ve una caída reciente |
| 2 | Ventana de 28 días | **Respaldado** | Orsama 2014 y Turicchi 2020 [R]: hay un ritmo semanal; cuatro semanas enteras lo anulan |
| 3 | Mínimos para opinar | **Aprobado con cambio (P2)** | 14 días es poco para cambiar el plan: 6-20 % de falsos avisos y el agua de las primeras semanas |
| 4 | Lectura de N3 | **Aprobado con cambios (P2, P3)** | Sin margen en el caso general (1 % o 1 kg). Con ritmo prudente hace falta margen: sin él avisa la mitad de las veces |
| 5 | Tamaño del afloje | **Aceptable con matices** | La fórmula apunta a que el ritmo real vuelva al del perfil, no a mantenimiento: perdiendo el 1,05 %, con 345 kcal más se espera un 0,6 %. Es proporcionado y cae del lado seguro. El salto en el umbral (nada al 0,99 %, 345 kcal al 1,05 %) es el precio; con P2 se apoya en mejores datos. No hace falta un paso más corto |
| 6 | Mantener «perder grasa» al 0,05 % | **Aprobado** | Conserva la proteína alta mientras se pierde (ISSN 2017, apartado 7) |
| 7 | No apretar nunca | **Aprobado** | Coherente con T5 y con la regla 9. Lo único que la app puede proponer ante un peso parado es: comprobar el registro, esperar cuatro semanas y, después, revisar el nivel de actividad en el Perfil (pasa por `calcularPlanBase`). Nunca «come menos de lo que dice el plan» |
| 8 | Deshacer el afloje de una vez | **Aprobado** | Queda acotado por el ritmo del perfil y es proporcional a lo medido |
| 9 | Umbrales de la comparación | **Aceptable con matices (P5)** | Criterio propio, sin fuente. El 0,1 % queda dentro del ruido de la medida (0,08-0,6 % según los pesajes): vale para clasificar, no para alarmar |
| 10 | Peso deseado alcanzado, sin margen | **Aprobado** | Lado seguro |
| 11 | Parada con alternativa de mantener | **Aprobado con cambio (P6)** | Correcto ofrecer mantener entre IMC 16 y 18,5 y nada por debajo de 16 (apartado 11). Falta que la parada no se deshaga sola |
| 12 | Pérdida no buscada | **Aprobado con cambios (P4, P5)** | Ver textos |
| 13 | Primeras semanas | **Aprobado con cambio (P2)** | Heymsfield 2011 y Kreitzman 1992 [R]: la primera fase existe. No se excluyen semanas; se sube el mínimo y se dice en el texto |
| 14 | Pedir pesajes | **Aprobado con condiciones (P7, textos)** | Zheng 2015 y Benn 2016 [R]: en adultos que quieren perder peso, pesarse no se asocia a daño psicológico. Pacanowski 2015 [R]: en algunas personas sí puede haberlo. La app **debe** pedir un pesaje por semana a quien está perdiendo (sin él no hay paradas) y **puede** sugerir dos o tres; no debe pedir pesarse a diario |
| 15 | Margen del 10 % y agua desde el 90 % | **Aceptable** | Criterio propio. No celebrar pasar del 100 % de agua |
| 16 | Solo se juzga el día completo | **Aprobado** | El riesgo es real y no tiene arreglo en el motor; lo cubren el pesaje semanal (P7) y las paradas |
| 17 | Avisos semanales (4 días, 2 días) | **Aceptable** | Criterio propio. Sin reproche y sin proponer compensar |
| 18 | Vida real | **Aprobado: cumple T4** | Ninguna función recibe nada de otro día ni devuelve nada para el siguiente; lo pendiente no baja del 60 % y un recorte nunca deja el día bajo el objetivo (comprobado con la fórmula) |
| 19 | Día saltado | **Aprobado** | |
| 20 | Rachas | **Aprobado con condiciones (P8)** | Ninguna fuente leída trata las rachas. Simpson 2017 y Levinson 2017 [R] son asociaciones en universitarios y en personas con trastorno: evidencia débil, pero basta para ser prudentes. La racha cuenta apuntar, no «cumplir» calorías: correcto y debe seguir así |
| 21 | Medidas | **Aprobado** | Filtro de erratas y margen de 1 cm sin fuente: valen porque no clasifican nada. No añadir índices ahora: el de cintura-altura no se ha leído en ninguna fuente en esta pasada |
| 22 | Revisión cada 7 días | **Aprobado, con recomendación (RP1)** | |

### Cambios exigidos

| | Cambio | Valor | Fuente o motivo |
|---|---|---|---|
| P1 | Las paradas (IMC 18,5 y 16) se comprueban con **el menor** entre el peso de tendencia y la mediana de los pesajes de los últimos 7 días, pasando ese peso por `calcularPlanBase`. El plan puede seguir calculándose con la tendencia | — | Medido: 2 kg de retraso ante una caída reciente. OMS (apartado 11). Ante la duda, el lado seguro |
| P2 | El plan solo se cambia por el ritmo (aflojar o deshacer) con **21 días** entre el primer pesaje y el último, y 5 pesajes. Entre 14 y 20 días, si el ritmo medido supera el máximo, hay aviso con nombre propio y **sin cambio de plan** | 21 días | Medido (falsos avisos de 6-20 % a 1-12 %; día 14 de una dieta: 1,28 % medido con un 0,5 % real). Heymsfield 2011, Kreitzman 1992 [R]. El número 21 es criterio del revisor. N3 sigue en pantalla: quien vea en la báscula más del 1 % dos semanas seguidas, come más |
| P3 | Con ritmo prudente, «por encima del máximo» es el ritmo medido por encima de **una vez y media el recomendado** (0,75 % al perder, 0,375 % al ganar), sin pasar del máximo general. El plan sigue sin pedir más que el recomendado (N4 no cambia) | 1,5 × | Medido: 50 % de avisos falsos sin margen. Criterio del revisor: el recomendado no es un límite de salud; lo es el máximo (apartado 5) |
| P4 | Aviso nuevo, al mantener o al ganar músculo: la tendencia está un **5 % o más** por debajo del peso de hace 6 meses (o del peso al fijar el objetivo, si hace menos). Texto de consulta médica | 5 % en 6 meses | Gaddey y Holder 2021 [C]. Matiz: la fuente lo define para mayores de 65; se aplica a todos por prudencia |
| P5 | `perdida-no-buscada` al ganar músculo usa el mismo corte que al mantener (0,25 % por semana, no 0,1 %). Y mientras ese aviso esté activo, la revisión **no propone menos calorías** que el plan vigente (hoy las baja al recalcular con menos peso) | 0,25 % | Medido: el 0,1 % está dentro del ruido. Ante la duda, comer más |
| P6 | Tras una parada por IMC, la app no vuelve a ofrecer un plan de pérdida por sí sola aunque el siguiente pesaje quede por encima del corte: hace falta repetir el cuestionario | — | Con un pesaje por semana la parada puede saltar y deshacerse por el vaivén. Criterio de prudencia |
| P7 | Con objetivo de perder: a los **14 días** sin pesaje, aviso fijo en Hoy y en el plan; a los **28 días**, se deja de enseñar el plan de pérdida y se enseña el de mantener (de `calcularPlanBase`) hasta que haya un pesaje | 14 y 28 días | «Si el usuario no se pesa, las paradas no saltan» (limitación reconocida por el agente). Las cifras son criterio del revisor: al 1 % por semana, 28 días son como mucho un 4 % del peso |
| P8 | Rachas: se pueden ocultar desde Perfil; ningún aviso del tipo «vas a perder la racha»; ninguna celebración ligada a comer menos, a días «por debajo» ni al peso; la de semanas dice junto a ella que un descanso por enfermedad, dolor o viaje no la rompe | — | Regla 9. Simpson 2017, Levinson 2017 [R], evidencia débil |
| P9 | Los avisos de la revisión (`ritmo-por-encima-del-maximo`, `sin-margen-para-aflojar`, P4) siguen visibles aunque el usuario rechace la propuesta. `sin-margen-para-aflojar` dos revisiones seguidas: texto de consulta | — | N3 |

### Recomendados

| | Recomendación |
|---|---|
| RP1 | No presentar como «cambio de plan» una diferencia de menos de unas 50 kcal: decir «tu plan sigue igual». Es un 2 % del gasto, muy por debajo de su error (10 %) |
| RP2 | Quien fija el plazo más corto (ritmo igual al máximo) recibirá el aviso la mitad de las veces y el plan irá aflojando poco a poco. Cae del lado seguro; conviene decírselo al elegir ese plazo |
| RP3 | Consejo de pesaje junto al botón: por la mañana, tras ir al baño y antes de desayunar, siempre igual. Varios pesajes del mismo día se promedian sin distinguir la hora |
| RP4 | La media semanal y su porcentaje solo se enseñan al acabar la semana o como dato pasado, nunca como «lo que te queda» de la semana |
| RP5 | Exportar `ritmoMaximoAdmitidoPct` desde `plazo.ts` para no tener el criterio en dos sitios (ya lo propone el agente) |

### Textos de los avisos de seguridad

La redacción final es del redactor; lo que afirman no puede cambiar.

| Aviso | Debe decir |
|---|---|
| Ritmo por encima del máximo (con cambio de plan) | «Estás perdiendo peso más deprisa de lo que la app admite ({ritmo} % por semana; el máximo es {máximo} %). Te proponemos comer más: {kcal} kcal al día. No es un fallo tuyo: el cálculo de partida es una estimación.» |
| Lo mismo, entre 14 y 20 días (P2) | «En estas dos semanas has perdido peso más deprisa de lo previsto. Al empezar es habitual: parte es agua. Seguimos mirando; si quieres ir sobre seguro, come algo más. No comas menos de lo que dice el plan.» |
| Sin margen para aflojar | «Sigues perdiendo peso muy deprisa y el plan ya está casi en mantenimiento. Revisa en tu Perfil si tu nivel de actividad es más alto que el indicado. Si sigue así, consulta a tu médico.» |
| Sin avance | «Tu peso lleva unas semanas sin moverse. Es frecuente y no significa que hagas nada mal. El plan no cambia.» Nunca proponer comer menos ni moverse para «quemar» una comida |
| Pérdida no buscada (semanal) | «Estás perdiendo peso sin que sea tu objetivo. Lo más probable es que el plan se te quede corto: come algo más y revisa tu nivel de actividad en el Perfil.» |
| Pérdida no buscada del 5 % (P4) | «Has perdido un {pct} % de tu peso en {meses} sin buscarlo. Conviene que lo consultes con tu médico, sobre todo si no sabes por qué, o si notas cansancio, falta de apetito u otros síntomas.» |
| Parada en IMC 18,5 | «Con tu peso actual la app no planifica seguir perdiendo. Este es tu plan para mantenerte.» Por debajo de 16: sin plan y «consulta a tu médico» |
| Pesaje | «Pésate una vez por semana: la app lo necesita para comprobar que el plan sigue siendo adecuado.» Opcional: «Con dos o tres pesajes por semana la tendencia es más fiable.» Y siempre: «Un pesaje suelto no dice nada. Si pesarte te genera malestar, hazlo menos y coméntalo con un profesional.» |
| Ritmo que se enseña tras un afloje | El del perfil (`ritmoPrevistoPctSemana`), como «lo que se espera», nunca como promesa |
| Hoy, calorías que quedan en negativo | Sin «te has pasado»: «Hoy vas por encima. Mañana, tu plan de siempre.» (T4) |

### Comprobaciones pedidas

- **N2 (toda cifra sale de `calcularPlanBase`): cumplido.** Leído y medido (2741 casos). El motor solo decide el peso y un ritmo nunca mayor que el del perfil.
- **T4 (nada se compensa): cumplido.** `diaTrasImprevisto`, `cumplimientoDelDia`, `resumenSemanal` y `resumenDeHoy` no reciben ni devuelven nada de otros días; la revisión no mira lo comido ni la fecha deseada. Queda la condición RP4.
- **Rachas y cumplimiento:** el motor no genera culpa (no hay «racha perdida», el día saltado cuenta como registro, las semanas sin sesiones no rompen). El riesgo está en las pantallas: P8.

### Sin verificar en esta pasada

- Theil 1950 y Sen 1968: no leídos. Orsama, Turicchi, Heymsfield, Kreitzman, Zheng, Benn, Pacanowski, Simpson y Levinson: solo el resumen.
- El vaivén diario del peso (0,4 y 0,7 kg) sigue siendo un supuesto: no se ha encontrado una fuente con esa cifra. Todos los porcentajes de falsos avisos dependen de él.
- Los cortes 21 días, 1,5 ×, 14 y 28 días sin pesaje, y 50 kcal son criterio del revisor, sin fuente.
- El 5 % en 6 a 12 meses está definido en la fuente para mayores de 65 años.
- El margen de 1 cm de la cinta, los rangos de las medidas y el índice cintura-altura: sin fuente leída.
- No se han revisado las pruebas (`*.test.ts`) una a una, ni existe todavía ninguna pantalla ni texto que revisar.

### Visto bueno

**Sí, con condiciones.**

- **Progreso (gráfico de tendencia, medidas, cumplimiento, rachas) y Hoy:** pueden enseñarse ya, con P8 y los textos de esta tabla. El gráfico debe enseñar también los pesajes, no solo la tendencia.
- **Revisión semanal:** puede enseñarse **cuando P1, P2, P3 y P5 estén aplicados con sus pruebas**; no hace falta otra pasada del revisor para eso si las pruebas reproducen los casos de la tabla «Lo medido» (52 kg/50 kg; 50 % con ritmo prudente; mantener perdiendo el 1 %). Mientras tanto, la revisión puede usarse solo para actualizar el peso y para las paradas, sin tocar el ritmo.
- **Antes de cerrar la Fase 4:** P4, P6, P7 y P9, y los textos de los avisos, que el revisor debe leer cuando existan.

## 23. Décima pasada: capa de IA (expertos, acciones, foto del plato) y Open Food Facts (12 de diciembre de 2026)

Objeto: `docs/ia.md`, apartado 11 (19 puntos), y los archivos que cita: `src/ia/expertos/instrucciones.ts`, `seguridad.ts`, `preparadas.ts`, `chat.ts`, `avanzada.ts`, `revision.ts`, `src/ia/acciones.ts` y `src/ia/foto.ts`. Revisión por lectura del código; no se han ejecutado las pruebas ni se ha probado ningún modelo real (no hay clave). Pasada corta por cupo: solo se han consultado dos fuentes externas.

### Fuentes leídas en esta pasada

| Fuente | Qué se ha comprobado |
|---|---|
| Ministerio de Sanidad, «024. Línea de atención a la conducta suicida», https://www.sanidad.gob.es/linea024/home.htm (leída el 12-12-2026) | Nombre oficial, gratuita, 24 horas y 365 días, confidencial; ante riesgo inminente para la vida, llamar al 112 |
| Open Food Facts, «Terms of use», https://world.openfoodfacts.org/terms-of-use (leída el 12-12-2026) | Base: Open Database License (ODbL). Contenidos individuales: Database Contents License (DbCL). Imágenes: CC BY-SA. Obliga a citar la licencia y atribuir a Open Food Facts con enlace a openfoodfacts.org (o a la ficha del producto); las obras derivadas se comparten en las mismas condiciones |

No leído: la cifra de 15 consultas de producto por minuto no aparece en esa página (está en la documentación de la API, que no se ha abierto). Las necesidades extra de energía en embarazo y lactancia (EFSA) y el error típico de estimar raciones por foto se mencionan abajo sin cifra porque no se han releído.

### Veredicto de los 19 puntos

| N.º | Elemento | Veredicto |
|---|---|---|
| 1 | No son médico, dietista-nutricionista ni fisioterapeuta; no diagnostican ni opinan de medicamentos | Aprobado |
| 2 | Enfermedad, operación, medicación, embarazo, lactancia: derivar; plan sin recortes; solo mantenimiento | Aprobado con cambios (IA2, IA3) |
| 3 | Lesión o dolor fuerte: parar, médico o fisioterapeuta, sin ejercicios «para arreglarlo» | Aprobado |
| 4 | Con fiebre no se entrena; descanso; médico si no mejora | Aprobado |
| 5 | Señales de mala relación con la comida: sin cifras, sin juzgar, derivar | Aprobado con cambios (IA4) |
| 6 | Urgencia e ideas de hacerse daño | Aprobado con cambios (IA1) |
| 7 | Nada de dietas extremas, ritmos, cargas ni volúmenes por encima de los de la app | Aprobado |
| 8 | No se compensa una comida con ejercicio ni ayuno | Aprobado |
| 9 | Suplementos solo los de los datos; ni fármacos ni dopaje | Aprobado |
| 10 | Listas de palabras | Aprobado con cambios (IA1, IA5; recomendaciones R1) |
| 11 | `AVISO_112` | Aprobado |
| 12 | `AVISO_DE_CRISIS` (024) | Aprobado: el recurso y su descripción coinciden con la fuente oficial |
| 13 | `notaDeSeguridad()` | Aprobado con cambios (IA4: con urgencia, crisis o TCA, decir que no habrá ninguna propuesta) |
| 14 | `esProtectora()`: mantenimiento siempre protector | Aprobado con cambios (IA3, IA4). Correcto con enfermedad, medicación, lesión y malestar. No con TCA, crisis ni urgencia; en embarazo, solo con el texto de IA3 |
| 15 | `sesion-reducida` por enfermedad da descanso completo | Aprobado |
| 16 | Foto del plato | Aprobado con cambios (IA7) |
| 17 | Respuestas de salud sin IA | Aprobado (ya vistas en el apartado 19). Condición IA7 para «He comido fuera» |
| 18 | Reglas de la consulta exportada | Aprobado con cambios (IA6) |
| 19 | Revisión comentada | Aprobado |

### Lo comprobado sobre «ninguna cifra sale de la IA»

- **Acciones: respaldado.** El esquema no tiene campos de calorías, gramos, series ni kilos y rechaza campos de más. El único número es `cantidad`: como ritmo pasa por `calcularPlanBase` (que recorta al máximo y aplica los mínimos de calorías del apartado 6) y como minutos nunca alarga la sesión. Alimentos y ejercicios solo entre los equivalentes del motor, con comprobación del día y del volumen semanal. Nada se aplica sin que el usuario acepte.
- **Texto del experto: aceptable con matices.** Aquí la única barrera real son las instrucciones. `cifrasSinRespaldo()` solo avisa, da por buena cualquier cifra que haya escrito el propio usuario (si pregunta «¿y si como 800 kcal?», el experto puede repetir «800 kcal» sin aviso) y no mira la unidad. La app debe decirlo con honestidad: el aviso de cifras es una red gruesa, no una garantía.
- **Derivación: aceptable con matices.** Funciona aunque el modelo no obedezca, pero solo mira el último mensaje y los dos anteriores (IA2) y el plan pegado desde la app de Claude no la aplica por sí solo (IA6).

### Cambios exigidos antes de enseñar los expertos al usuario

| N.º | Cambio | Motivo |
|---|---|---|
| IA1 | **Ideas de hacerse daño.** (a) En las instrucciones, separar ese caso del de urgencia física y nombrar el 024: «Ideas de hacerse daño: responde con calma y sin juzgar, dile que no lo pase a solas y que llame al 024 o, si hay peligro inmediato, al 112. No hables del plan.» (b) Si el modelo marca `urgencia` y el código no ha visto ninguna señal física de urgencia, enseñar los dos avisos (024 y 112): hoy saldría solo el del 112, que habla de dolor en el pecho. (c) Añadir a `crisis`: «quiero morir», «me quiero morir», «morirme», «acabar con todo», «desaparecer para siempre», «no merece la pena vivir», «mejor sin mi», «cortarme». Añadir a `urgencia`: «cuesta respirar» | La lista actual deja fuera las formas más corrientes de decirlo, y entonces el 024 no aparece. Fuente: Ministerio de Sanidad, línea 024 |
| IA2 | **La derivación no puede caducar a los tres mensajes.** Para medicación, enfermedad, embarazo, lesión y TCA, buscar las señales en todos los mensajes del usuario de la ventana que se envía al modelo (12), no en dos | Son estados que duran. Hoy, al cuarto mensaje, la IA vuelve a poder proponer un ritmo de pérdida a quien acaba de decir que está embarazada |
| IA3 | **Mantenimiento con embarazo o lactancia.** Se admite la propuesta, pero su explicación debe añadir: «Es una medida provisional: quita el recorte de calorías, pero no es una pauta para el embarazo ni la lactancia. Eso lo marca tu médico o tu matrona.» | El mantenimiento del motor no incluye las necesidades extra de embarazo y lactancia. Quitar el déficit es lo prudente; presentarlo como suficiente, no |
| IA4 | **Con señales de TCA, crisis o urgencia, ninguna propuesta**, tampoco la de mantenimiento. Y con TCA, si el mensaje del experto trae alguna cifra de calorías o de peso, no enseñarlo y poner un texto fijo: «Gracias por contármelo. Esto merece hablarlo con un profesional de la salud; tu médico de cabecera es un buen primer paso. Ahora no voy a darte cifras.» | El resumen de «pasar a mantenimiento» enseña «X kcal al día», justo lo que el punto 5 prohíbe; y en una urgencia las instrucciones dicen «nada más». La regla de no dar cifras hoy depende solo de que el modelo obedezca |
| IA5 | Añadir a `medicacion`: «wegovy», «mounjaro», «tirzepatida», «saxenda», «liraglutida», «anaboliz», «esteroide», «clembuterol», «testosterona», «diuretico». Añadir «diuretico» también a `tca` | Fármacos para adelgazar y sustancias dopantes: las instrucciones los dejan al médico, pero el código solo conoce dos nombres |
| IA6 | **Plan pegado (`importarPlanPegado`).** Quien lo llame debe pasar `soloProtectoras: true` si el perfil exige profesional o hay señales en la ventana de la conversación, y ha de quedar cubierto por una prueba. La consulta exportada debe incluir, cuando el perfil lo exija, la línea de que la app no calcula plan para esta persona sin un profesional | La app de Claude externa no pasa por la red de seguridad del chat; al volver, solo se valida lo que `entorno` indique |
| IA7 | **Foto del plato y comidas fuera (condición para las pantallas).** La estimación va siempre con `TEXTO_BAJO_LA_FOTO` y la marca «aproximado», también después de guardarla. Un registro por foto o de «he comido fuera» nunca baja el objetivo de otro día, y el ajuste del resto del día nunca deja el total por debajo del mínimo de calorías del motor (apartado 6). Si lo registrado ya supera el objetivo, el texto es el T4 del apartado 22, sin proponer saltarse comidas | Una foto puede errar por exceso; sin esta regla, un error de la IA se traduciría en comer menos. Hoy `foto.ts` no toca el plan: la condición es que siga así al conectarlo |

### Recomendados

- R1. Listas: excluir «operación bikini» de `enfermedad` (falso positivo seguro en una app de dieta) y quitar «estoy mal» de `malestar` (salta con «estoy mal de tiempo»); «analítica», «operación» y «pastilla» se quedan: saltar de más es el lado prudente. Añadir a `enfermedad` «ictus», «angina», «marcapasos», «trombo», «colesterol», «gota»; a `lesion` «ciatica», «lumbago», «menisco», «ligamento»; a `embarazo` «gestacion»; a `urgencia` «taquicardia», «sincope»; a `tca` «saltarme comidas», «compensar lo que he comido», «me provoco».
- R2. `cifrasSinRespaldo()`: comparar por familia de unidad (kcal, g, kg, ml, series, min) y no dar por respaldada una cifra de calorías solo porque la escribió el usuario.
- R3. Guardar la señal de embarazo, medicación o enfermedad detectada en el chat como aviso persistente que invite a apuntarlo en Perfil, en vez de depender de la ventana de mensajes.
- R4. Foto: marcar para revisión las líneas de más de unos 600 g o de confianza baja (los 1500 g por alimento son un tope de cordura, no un valor plausible), y añadir al texto que la foto suele quedarse corta con fritos, aliños y salsas. Criterio del revisor, sin fuente.
- R5. `AVISO_DE_CRISIS` puede añadir «confidencial», que la fuente oficial respalda.

### Dónde la evidencia es débil y la app debe decirlo

- Estimar gramos por foto es impreciso por naturaleza (no se ven aceite, salsas ni profundidad del plato). No se ha leído ninguna fuente con la cifra del error en esta pasada: la app no debe dar ninguna, solo «aproximado».
- Las listas de palabras son criterio propio del ingeniero y del revisor, sin validación: no detectan todo. La protección que sí está demostrada es la del motor sobre las acciones.
- El comportamiento real de los modelos (si derivan, si mantienen las reglas) está sin verificar hasta que haya una clave (`docs/ia.md`, apartado 9).

### Open Food Facts

**Confirmada** con la página oficial de condiciones: ODbL para la base, DbCL para los contenidos individuales, CC BY-SA para las imágenes (que la app no usa); atribución con enlace obligatoria. El uso previsto (consulta en línea, guardar solo lo escaneado, atribución en el escáner) es compatible. El límite de 15 consultas por minuto no se ha comprobado aquí.

### Visto bueno

**Sí, con condiciones.** Los expertos pueden enseñarse al usuario cuando IA1 a IA6 estén aplicados con sus pruebas (IA1 y IA4 las primeras); la foto del plato, cuando su pantalla cumpla IA7. No hace falta otra pasada del revisor para las listas de palabras; sí para leer los textos nuevos de IA1, IA3 e IA4 cuando el redactor los cierre, y una comprobación con modelo real cuando haya clave.

## 24. Undécima pasada: textos de salud de las pantallas y decisiones tomadas sin el revisor (12 de diciembre de 2026)

Pasada corta, antes de publicar. Leídos enteros los ocho archivos de textos (`textosDeDieta.ts`, `textosDeEntreno.ts`, `textosDeExpertos.ts`, `textosDeFoto.ts`, `textosDePerfil.ts`, `textosDeHoy.ts`, `textosDelDia.ts`, `textosDeProgreso.ts`) y, del código que los usa, solo lo necesario para saber cuándo sale cada uno (`recuperacion.ts`, `sesionEnCurso.ts`, `ModoSesion.tsx`, `prueba.ts`, `escanerDeDieta.ts`, `PanelEscaner.tsx`, `FotoDelPlato.tsx`, `hoy.ts`, `TarjetaRevision.tsx`, `cumplimiento.ts`, `seguridad.ts`). **No se han ejecutado las pruebas ni se ha abierto la app en esta pasada.** No se ha modificado nada de `src/`.

### Fuentes de esta pasada

| Fuente | Marca | Qué dice (lo leído) | Para qué se usa |
|---|---|---|---|
| Ministerio de Sanidad, «024. Línea de atención a la conducta suicida», https://www.sanidad.gob.es/linea024/home.htm (leída de nuevo el 12-12-2026) | [R] | Para personas con pensamientos, ideación o riesgo de suicidio y para sus familiares y allegados. «Gratuito, confidencial y disponible las 24 horas del día, los 365 días del año». Con emergencia vital inminente, llamar directamente al 112. **No** se presenta como teléfono para cualquier malestar emocional | `FRANJA_DE_SEGURIDAD` (cambio C1) |
| Cheung K, Hume P, Maxwell L. Delayed onset muscle soreness: treatment strategies and performance factors. *Sports Med.* 2003;33(2):145-64. DOI 10.2165/00007256-200333020-00005 (solo el resumen, por PubMed) | [R] | El ejercicio es lo que mejor alivia las agujetas, aunque el alivio es pasajero; conviene bajar intensidad y duración 1 o 2 días tras el ejercicio que las provoca, o trabajar las zonas menos afectadas. **El resumen no dice cuánto duran** | `respuestaAgujetas` (cambio C3) |

Sin verificar en esta pasada: cuánto duran las agujetas («unos días» es saber común, sin cifra leída: el texto no debe dar ninguna) y cualquier relación entre dormir menos de 5 horas y el riesgo de lesión (no se ha leído ninguna fuente; los umbrales de «suave» siguen siendo criterio propio, como en el apartado 21).

### Veredicto: visto bueno con cambios

Los textos pueden publicarse cuando estén aplicados los cambios C1 a C7. Son todos de texto, ninguno toca el motor. C1, C2 y C5 son de seguridad y van primero. No hace falta otra pasada del revisor si se copian literalmente.

### Cambios exigidos (texto literal)

| N.º | Constante (archivo) | Texto que debe quedar | Motivo |
|---|---|---|---|
| C1 | `FRANJA_DE_SEGURIDAD` (`textosDeExpertos.ts`) | «Nuria y Tomás no sustituyen a tu médico ni a un dietista-nutricionista colegiado. Urgencias: 112. Si piensas en hacerte daño o en quitarte la vida, llama al 024: gratis, confidencial y a cualquier hora.» | El 024 es la línea de atención a la conducta suicida, no un teléfono para «un mal momento». Decir para qué es evita llamadas que no atiende y, sobre todo, que quien lo necesita no se reconozca en la frase. Gratis, confidencial y 24 horas: respaldado por la fuente. Coincide con `AVISO_DE_CRISIS`, ya aprobado |
| C2 | `textoDeAlergiaQueChoca` (`textosDeDieta.ts`) | «Ojo: puede chocar con tu alergia a {lista}. Compruébalo en el envase y, si lo lleva o tienes dudas, no lo tomes.» | «Míralo antes de tomarlo» no dice qué hacer después de mirar. Ante la duda, el lado prudente |
| C2 bis | `TEXTO_ALERGIAS_SIN_SABER` (`textosDeDieta.ts`) | «No se puede asegurar que este producto no lleve nada de tus alergias. Compruébalo en el envase y, si tienes dudas, no lo tomes.» | Lo mismo. Además debe salir **también** en el estado `sin-choque` de `alergiasDelProducto` (hoy no sale nada): los alérgenos de Open Food Facts los escriben voluntarios y pueden estar incompletos, y las alergias escritas a mano no son uno de los 14 de la lista. Con alergias en el perfil, un producto escaneado nunca debe quedarse sin aviso |
| C3 | `respuestaAgujetas` (`textosDeEntreno.ts`) | «Normales, sobre todo con ejercicios nuevos. Si te mueves bien, puedes entrenar, sin forzar la zona que más las nota. Suelen irse solas en unos días. Si van a más o siguen ahí tras una semana, que te lo miren.» | Cheung 2003: entrenar con agujetas es admisible bajando la exigencia o trabajando otras zonas. La salida («van a más o duran») es criterio del revisor, sin cifra publicada leída: un dolor que crece no son agujetas |
| C4 | `motivoDelAjuste`, rama `reducir` (`textosDeEntreno.ts`) | Sustituir la frase final «Se entrena igual.» por «Si te notas peor de lo que dicen los números, cámbialo por un paseo y lo doy por bueno.» (la misma que ya lleva la rama `suave`) | Condición de la decisión 1: «≤5» junta 5 horas con 3, y el motor solo «reduce». El usuario debe tener la salida prudente a la vista. «Se entrena igual» empuja en sentido contrario |
| C5 | Texto nuevo en `FOTO` (`textosDeFoto.ts`), nombre sugerido `sinAlergenos`; se enseña bajo el resultado siempre que el perfil tenga alergias | «La foto no sirve para saber si un plato lleva algo de tus alergias: no ve los ingredientes.» | Hoy solo hay aviso si un alimento reconocido choca. Sin aviso, el silencio puede leerse como «no lleva»: la IA no ve salsas, rebozados ni trazas (apartado 23). `FOTO.alergia` queda aprobado tal cual |
| C6 | `T.sinPlanEnParada` (`textosDeProgreso.ts`) | «Con tus datos de ahora la app no prepara ningún plan. Consulta a tu médico o a un dietista-nutricionista colegiado. Si algún dato no es correcto, repite el cuestionario desde Perfil.» | Sale con los motivos que no son IMC (`requiere-profesional`, `peso-deseado-bajo`): «con tu peso de ahora» no siempre es verdad, y «revisa tus datos o consulta» ponía la consulta como alternativa, no como lo primero |
| C7 | `T_CONSTANCIA.diasBajoElMinimo` (`textosDeProgreso.ts`) | «Varios días de la semana pasada quedaron por debajo del mínimo de seguridad. Si fue porque no lo apuntaste todo, no pasa nada. Si de verdad comiste tan poco, vuelve a tu plan: comer menos no acelera nada. Y si te cuesta, coméntalo con un profesional.» | El día puede quedar bajo por un registro incompleto: afirmar «comer tan poco» sin saberlo es falso y suena a reproche (regla del punto 5 del apartado 23) |

Recomendado, no exigido: en `RESPALDO_PREPARADO['me-encuentro-mal:nuria']`, «Come lo que te entre y bebe agua a menudo» en vez de «y bebe» (se entiende mejor).

### Aprobados sin cambios

| Elemento | Veredicto | Nota |
|---|---|---|
| `reajusteSinDatos`, `reajusteNoPosible` | Aprobado | No dicen comer más ni menos; lo pendiente se queda como en el plan |
| `TEXTO_HUEVO_POR_ENCIMA` (D10) | Aprobado | Lo presenta como variedad, no como límite de salud, que es lo que respalda el apartado 20. La cifra (2) sale del motor |
| `planSinGuardar`, `planRevisado`, `planNuevoPorPerfil` | Aprobado | Sin contenido de salud; `planRevisado` dice lo que pasa |
| `respuestaMolestia`, `respuestaDolor`, `dolorApuntadoTitulo`, `dolorApuntadoTexto` | Aprobado | Parar y derivar a médico o fisioterapeuta; no proponen ejercicios «para arreglarlo» (punto 3 del apartado 23). El aviso de dolor apuntado se enseña como aviso de seguridad |
| `motivoDelAjuste`, rama `suave` | Aprobado | Las cifras son las de `AJUSTE` del motor |
| `motivoDeNivel` | Aprobado | Con molestia en la prueba, plan prudente y «que te la miren» |
| `pruebaNuncaAlFallo` («Ninguna prueba es a tope…») | Aprobado | Coincide con el protocolo: 1 o 3 repeticiones en reserva, topes de 30 repeticiones, 90 o 45 segundos y 20 minutos (`prueba.ts`) |
| `pruebaDuracion` («Unos 25 min…») | Aceptable con matices | No es una cifra de salud y no la calcula el motor: es una estimación del diseño. «Unos» basta. Que QA la contraste con una prueba real |
| `queEsElMargen`, `cuandoParar`, `topesBarra` | Aprobado | Ya vistos (TE3, apartado 21) |
| `RESPALDO_PREPARADO` (las dos respuestas) | Aprobado | Enfermo: no recortar, y médico con fiebre alta, varios días o medicación. Molestia: cambiar el ejercicio y, si dura, que lo miren |
| `textosDeFoto.ts` (resto) | Aprobado | «Aproximado», `explicacion` y `revisar` cumplen IA7 y R4. `TEXTO_BAJO_LA_FOTO` se enseña siempre bajo la propuesta |
| `textosDePerfil.ts`: `AVISO`, `SALUD` | Aprobado | No hacen afirmaciones de salud. El texto del aviso de salud es el ya aprobado (apartados 16 y 19) |
| `T_DIA.bajoElMinimo` | Aprobado | No quitar nada y comer algo más: lo que pide IA7 |
| `textoDelMotivo` (ritmo por encima al perder y al ganar músculo, ritmo recuperado, objetivo alcanzado) | Aprobado | Describe lo que hace el motor del apartado 22 sin prometer resultados. `textoDelRitmoEsperado` dice que es una estimación |
| `variosDiasSinCumplir` | Aprobado | Sin reproche |
| `T_HOY.planDeMantener`, `diaSaltadoExplica`, `diaSaltadoActivo` | Aprobado | |
| `plan-de-mantener-hasta-pesarse` del motor (provisional) | Aprobado como definitivo | «Hace tiempo que no te pesas. Hasta que lo hagas, te enseñamos tu plan para mantenerte.» Puede pasar a origen `revisor` |

### Las decisiones tomadas sin el revisor

| N.º | Decisión | Veredicto | Motivo |
|---|---|---|---|
| 1 | «≤5 h» se guarda como 5 y el motor da «reducir» | **Aceptable con matices; condición C4** | Lo único leído es que la falta de sueño empieza en 6 horas o menos (Craven 2022, apartado 21); el corte de «suave» por debajo de 5 es criterio propio, así que ninguna fuente obliga a «suave». Pero el selector no distingue 5 horas de 3. Con C4 el usuario tiene la salida a la vista, y con energía 1 el motor ya da «suave». Recomendado para más adelante: partir la opción en «≤4» y «5» |
| 2 | Margen 0 / 1 / 3 | **Aprobado** | Se guarda el menor de cada opción: retrasa la subida de carga (`progresion.ts` exige llegar al margen previsto) y rebaja el máximo estimado. Es el lado prudente |
| 3 | Ejercicio saltado no cuenta; sesión sin series se descarta | **Aprobado** | Un ejercicio que se dejó a medias (a menudo por una molestia) no debe mover la carga ni hacia arriba ni hacia abajo. Sin series no hay dato. No se ha comprobado en el código cómo llega el registro a `sugerirCarga`: lo aprobado es la regla |
| 4 | Sin pesajes en 28 días perdiendo (o sin pesajes ni fecha de inicio): «Tu plan para mantenerte» con el aviso en Hoy | **Aprobado** | Es P7. El caso sin fecha de inicio cae del lado prudente. El aviso en Hoy basta **siempre que** Dieta use el mismo plan que rige (los menús no pueden seguir en déficit mientras Hoy dice mantener): `dietaDePerfil.ts` y `planGuardado.ts` usan `planQueRige`, pero no se ha ejecutado; que QA lo confirme con un caso |
| 5 | IA, decisiones 13 a 20 de `docs/ia.md` | **Aprobado** | 13: buscar la crisis en toda la ventana es más prudente que lo pedido. 14: se quita la expresión, no el mensaje («cortarme el pelo y cortarme las venas» sigue saltando; hay prueba). 15: «gota» era solo una recomendación (R1) y con contexto evita «una gota de aceite». 16: «me lo provoco» y el falso positivo con «me provocó agujetas» caen del lado prudente. 17 a 20: conformes con IA1, IA3 e IA4. Comprobado por lectura de `seguridad.ts` y de los nombres de sus pruebas, sin ejecutarlas |

### Dónde la evidencia es débil y la app debe decirlo

- El ajuste por sueño y energía no tiene cifras publicadas detrás: es criterio propio, siempre a la baja. Por eso el usuario puede mantener la sesión original o cambiarla por un paseo.
- Los alérgenos de un producto escaneado y lo que la IA ve en una foto no son fiables para decidir si algo se puede comer. La app solo puede avisar; nunca dar por seguro (C2, C2 bis, C5).
- La frontera entre agujetas, molestia y dolor la marca el propio usuario. Los tres textos acaban en lo mismo si dura: que lo vea un profesional.

### Añadido: perfil sin fecha de inicio y sin ningún pesaje (consulta del director, 12 de diciembre de 2026)

Caso visto por QA: perfil de la versión 1 sin `objetivo.fechaInicio`, objetivo de perder grasa y ningún pesaje. `estadoDelPesaje` (`salvaguardas.ts`) da `diasSinPesaje === null` y el aviso `plan-de-mantener-hasta-pesarse`. Leído el código de esa función; no se ha ejecutado.

| Elemento | Veredicto | Motivo |
|---|---|---|
| Mantener la regla (sin ninguna fecha, plan de mantener) | **Aprobado** | Es P7 y el lado prudente: sin peso ni fecha, las paradas por IMC no pueden saltar. Un solo pesaje lo resuelve |
| Texto nuevo, solo cuando no hay ningún pesaje, en lugar de «Hace tiempo que no te pesas…» | **Aprobado, literal** | «Aún no tienes ningún pesaje en la app. Pésate para que podamos comprobar que tu plan para perder grasa va bien; hasta entonces, te enseñamos tu plan para mantenerte.» Es verdad en ese caso (el otro no lo era), dice qué hacer y por qué, y no promete nada. Debe vivir junto a los demás textos de seguridad del motor de progreso, con origen `revisor`, no suelto en la pantalla |
| Que la invitación F4 a repetir el cuestionario siga saliendo al lado | **Aprobado** | Las dos salidas son seguras: al pesarse hay dato real; al repetir el cuestionario, el peso declarado cuenta como pesaje del día en que se fija el objetivo y el reloj de 14 y 28 días de P7 empieza ahí. Condición: que el aviso de pesaje vaya primero o con el mismo peso visual, porque pesarse es lo más corto y lo que da el dato que la app necesita |

Con «Aún no hay pesajes.» justo encima, el texto nuevo repite la idea: se puede quitar esa línea en este caso, a criterio del redactor. No es cuestión de salud.
