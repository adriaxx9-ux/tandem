# 05 · Revisión de los textos de la Fase 1

Entregable del redactor UX. Revisa los textos visibles de la Fase 1 que no salieron de la guía `04-voz-y-expertos.md`.

- **Alcance:** primer arranque, cuestionario, resumen, plan de partida, armazón, Perfil, copia de seguridad y avisos de fallo.
- **No se ha tocado código.** Todo lo de aquí son propuestas. Varias pruebas automáticas buscan textos literales: cada cambio que se aplique debe ir acompañado de su prueba.
- **Textos de salud:** van aparte, en el apartado 3. Ninguna propuesta cambia lo que afirman ni las listas de situaciones. Todas necesitan al revisor científico antes de aplicarse.
- Los huecos entre llaves son cifras que pone el motor. Importancia: **Alta** (puede inducir a error o se contradice con otra pantalla), **Media** (claridad o coherencia que se nota), **Baja** (pulido).

---

## 1. Veredicto general

Sí suenan a una sola app. El tuteo, las frases cortas, la ausencia de exclamaciones y de reproches y el «qué ha pasado y qué hacer» se cumplen casi en todas partes, y Nuria y Tomás se distinguen.
Lo que falla no es el tono, sino la coherencia: el mismo concepto se nombra de dos o tres maneras («plan», «peso deseado», «permite / acepta / admite», «guardar / exportar») y hay cuatro textos que pueden inducir a error.
Las cifras salen casi todas del motor. Quedan tres escritas a mano en textos de salud y varias en las descripciones del cuestionario (apartado 3, S7 y S10).

---

## 2. Cambios propuestos (textos que no son de salud)

| N.º | Imp. | Archivo | Texto actual | Texto propuesto | Motivo |
|---|---|---|---|---|---|
| 1 | Alta | `Perfil/CopiaDeSeguridad.tsx` y `PrimerArranque/Pasos.tsx` (fallo inesperado al restaurar) | «Este archivo no es una copia válida» + «No se ha cambiado nada: tus datos siguen como estaban. Elige un archivo exportado desde esta app. Su nombre termina en .json.» | Texto nuevo. Título: «No se ha podido restaurar la copia». Cuerpo: «No se ha cambiado nada: tus datos siguen como estaban. Inténtalo de nuevo.» | En ese punto el archivo ya se ha dado por válido. Decir que no lo es puede llevar a tirar una copia buena |
| 2 | Alta | `App.tsx` (fallo al leer) | «No se han podido leer tus datos. No se ha perdido nada. Inténtalo de nuevo.» | «No se han podido leer tus datos. La app no ha borrado nada. Inténtalo de nuevo. Si sigue igual, cierra la app del todo y ábrela otra vez.» | La app no sabe si se ha perdido algo: no ha podido leer. Solo puede afirmar que ella no ha borrado nada |
| 3 | Alta | `Armazon/Armazon.tsx` (estados vacíos de Dieta, Entreno, Progreso y Expertos) | Títulos: «Aún no tienes dieta» · «Aún no tienes plan» · «Aún no hay registros» · «Nuria y Tomás». Textos: «Aquí estará…», «Aquí verás…», «Aquí podrás…» | Título común: «Todavía no disponible». Texto: «Esta sección llegará en una próxima versión.» seguido de la frase actual («Aquí estará tu plan de comidas del mes…», etc.) | Parecen estados vacíos por algo que el usuario no ha hecho, y no hay botón. Además, Entreno dice «Aún no tienes plan» mientras Hoy enseña «Tu plan de partida» |
| 4 | Alta | `PrimerArranque/Pasos.tsx` (`VOZ.nutricionista.tramo`) | «Ahora me toca a mí. Cuéntame cómo comes y preparo un plan que quepa en tu semana.» | «Ahora me toca a mí. Cuéntame cómo comes: qué te gusta, qué no y cuánto tiempo tienes para cocinar.» | Promete un plan a quien acaba de leer «la app no te dará cifras de dieta». Y repite «quepa en tu semana», dicho dos pantallas antes |
| 5 | Alta | `App.tsx` (datos guardados no válidos) | «Lo que hay guardado no tiene la forma que esta versión espera. No se ha borrado nada. Puedes restaurar una copia de seguridad o volver a hacer el cuestionario.» Botón: «Continuar» | «Lo guardado en este iPhone no se puede abrir con esta versión de la app. No se ha borrado nada. Restaura una copia de seguridad o haz el cuestionario de nuevo.» Botón: «Ir al inicio» | «La forma que esta versión espera» es lenguaje de programación. «Continuar» no dice adónde lleva. Comprobar además si terminar el cuestionario sustituye lo guardado: si es así, hay que decirlo aquí |
| 6 | Media | `PrimerArranque/Resumen.tsx` | «Esto es lo que he entendido» | «Revisa tus respuestas» | La interfaz nunca habla en primera persona (guía, 1.1). Aquí no habla ningún experto |
| 7 | Media | `PrimerArranque/Pasos.tsx` (bienvenida) | «Tengo una copia de seguridad» | «Restaurar una copia» | El botón dice lo que hace. Coincide con «Restaurar copia» de Perfil y cabe en el límite |
| 8 | Media | `Perfil/textosDeCopia.ts` (`COPIA_SIN_PERFIL`) | «Es una copia válida, pero se hizo antes de terminar el cuestionario. No se ha cambiado nada.» | «Se guardó antes de terminar el cuestionario, así que no hay datos que recuperar. No se ha cambiado nada. Si tienes otra copia, elígela.» | Faltaba el «qué hacer». Sirve igual en la bienvenida y en Perfil |
| 9 | Media | `Perfil/textosDeCopia.ts` (`NO_SE_PUDO_GUARDAR`) | «No se ha cambiado nada. Inténtalo otra vez.» | «Tus datos siguen en este iPhone. Inténtalo de nuevo.» | Al exportar no se cambia nada: la frase no tranquiliza sobre lo que importa. «De nuevo», como en el resto de errores |
| 10 | Media | `PrimerArranque/PantallaDePregunta.tsx` | Botones «Usar esa fecha» y «Usar el plazo recomendado» | «Usar esa fecha» en los dos | Hacen lo mismo con dos nombres. El segundo pasa del límite de un botón |
| 11 | Media | `PrimerArranque/PantallaDePregunta.tsx` | Botón «Cambiar el peso» (junto a «Cambiar objetivo») | «Cambiar peso deseado» | Lo que se cambia es el peso deseado, no el actual. Sin artículo, como su pareja |
| 12 | Media | `PrimerArranque/preguntas.ts` | Título «¿Qué tipo de dieta sigues?» · rótulo «Tipo de dieta» | «¿Qué tipo de alimentación llevas?» · «Alimentación» | En la app «dieta» es el plan de Nuria. Quien no hace dieta no sabe qué contestar |
| 13 | Media | `PrimerArranque/preguntas.ts` | Título «¿Para cuándo?» · rótulo «Fecha límite» | «¿Cuándo te gustaría llegar a ese peso?» · «Fecha deseada» | El título no se entiende solo al llegar desde el resumen. «Límite» suena a ultimátum; hace pareja con «Peso deseado» |
| 14 | Media | `PrimerArranque/preguntas.ts` | «DEXA o plicometría hecha por un profesional» | «Densitometría (DEXA) o pliegues medidos por un profesional» | Jerga sin explicar. Mismo criterio, palabras llanas |
| 15 | Media | `PrimerArranque/Pasos.tsx` (presentación) | «Dos expertos que comparten cuaderno. Las cifras las calcula la app.» | «Nuria y Tomás trabajan con los mismos datos. Las cifras las calcula la app.» | «Comparten cuaderno» es una imagen interna de la guía. Aquí no se entiende |
| 16 | Media | `PrimerArranque/Pasos.tsx` (guía de instalación) | «Se abre a pantalla completa y funciona sin conexión. El cuestionario empieza en la app instalada: lo que se guarda en Safari no pasa a ella.» | «Se abre a pantalla completa y funciona sin conexión. Instálala antes de empezar: lo que hicieras aquí, en Safari, no pasaría a la app.» | La segunda frase obliga a releer. Primero la acción, después el motivo |
| 17 | Media | `Perfil/PantallaPerfil.tsx` | «Sistema de diseño» · «La página de muestra: colores, tipografía, componentes y animaciones.» | «Muestra de diseño» · «Página de pruebas del equipo: colores, tipografía y animaciones. No cambia nada de tus datos.» Colocarla al final de Perfil | Es una herramienta interna en mitad del Perfil. Si se queda, que diga que lo es y que no toca nada |
| 18 | Media | `Armazon/Armazon.tsx` | «No se ha podido calcular» · «Algún dato de tu perfil queda fuera de lo que la app admite. Repite el cuestionario desde Perfil para revisarlo.» (sin botón) | «No se ha podido calcular el plan» · mismo texto · botón «Repetir cuestionario» | El título no dice qué. El error pide una acción y no ofrece el botón |
| 19 | Media | `Armazon/Armazon.tsx` («Tu día, aquí», cuando no hay plan) | «Aquí verás lo que toca en cada momento: tus comidas, tu sesión y el agua.» | Cuando el motor no da plan: no mostrar este bloque, o dejar solo «Aquí verás lo que toca en cada momento.» | Debajo de «Esto debe verlo un profesional» promete «tus comidas» a quien la app no va a dar dieta |
| 20 | Media | `PrimerArranque/Resumen.tsx` | «Calcular mi plan» | «Calcular plan» | Los botones no llevan posesivo. Hace pareja con «Recalcular plan» de la guía |
| 21 | Media | `PrimerArranque/Pasos.tsx` (aviso de seguridad) | Botón «Entendido» | «Continuar» | La casilla ya dice «Lo he leído y lo entiendo». El botón avanza de paso, como el resto del arranque |
| 22 | Media | `App.tsx` (pantalla que no se pinta) | Botón «Recargar» | «Reintentar» | El otro aviso de fallo hace lo mismo y dice «Reintentar». «Recargar» es palabra de navegador |
| 23 | Baja | `PrimerArranque/preguntas.ts` (actividad) | «Sedentario» · «Ligero» | «Muy bajo» · «Bajo» (la escala queda: Muy bajo, Bajo, Moderado, Alto, Muy alto) | «Sedentario» es un adjetivo con género dirigido al usuario (guía, 1.4). La escala queda simétrica. Las descripciones no cambian |
| 24 | Baja | `PrimerArranque/preguntas.ts` (lugar) | «Gimnasio» | «En el gimnasio» | Paralelo con «En casa» y «Al aire libre» |
| 25 | Baja | `Perfil/PantallaPerfil.tsx` | Botones «Repetir el cuestionario» y «Repetir cuestionario» | «Repetir cuestionario» en los dos | El mismo botón, escrito de dos maneras en la misma pantalla |
| 26 | Baja | `PrimerArranque/Pasos.tsx` y `PantallaDePregunta.tsx` | «…marca la casilla para seguir.» · «Mueve la regla o escribe tu cifra para seguir.» | «…para continuar.» en los dos | El botón se llama «Continuar» y las ayudas dicen «continúa» |
| 27 | Baja | `PrimerArranque/Pasos.tsx` (guía de instalación) | «1. Toca Compartir en Safari.» | «1. Toca «Compartir» en Safari.» | En el paso 2 los nombres de iOS van entre comillas. Aquí también |
| 28 | Baja | `PrimerArranque/Pasos.tsx` (lema) | «Tu nutricionista y tu entrenador, en un solo lugar.» | «Tu dieta y tu entrenamiento, en un solo plan.» | La pantalla siguiente dice «No es un médico ni un dietista». Mejor no abrir con lo contrario. Decide el director de arte: el lema es suyo |
| 29 | Baja | `PrimerArranque/Controles.tsx` (campo de las listas) | Rótulo «Otro» | «Algo más» | «Otro» no concuerda con «alergia» ni con «zona». «Algo más» vale para todas las listas |

---

## 3. Cambios que afectan a textos de salud (necesitan al revisor científico)

Ninguno cambia lo que se afirma ni toca las listas de situaciones. Son de claridad, gramática, coherencia y cifras fijas.

| N.º | Imp. | Archivo | Texto actual | Propuesta | Motivo |
|---|---|---|---|---|---|
| S1 | Alta | `PantallaDePregunta.tsx` y `preguntas.ts` | «Plazo saludable. {Perder} {kg} kg en unas {semanas} semanas supone un {ritmo} % de tu peso cada semana.» · ayuda «Elige una fecha. Se comprueba al momento si el ritmo es saludable.» | «Ese plazo entra en el ritmo que la app admite. {Perder} {kg} kg en {semanas} supone un {ritmo} % de tu peso cada semana.» · «Elige una fecha. La app comprueba al momento si el ritmo entra en lo que admite.» | «Saludable» es un veredicto de salud. El motor solo comprueba que el ritmo no pasa de su máximo, y lo dice también de plazos más rápidos que el recomendado. Comprobar además si este mensaje puede salirle a quien ha respondido «Sí» a la lista de situaciones: en ese caso no debería verlo |
| S2 | Alta | `PantallaDePregunta.tsx` | «Al ritmo recomendado serían {semanas}.» (tres veces) · «El plazo más corto que la app permite son {semanas}.» · «…en unas {n} semanas…» | «Al ritmo recomendado, el plazo sería de {semanas}.» · «El plazo más corto que la app admite es de {semanas}.» · usar en «Plazo…» el mismo hueco {semanas} con su singular | Con una semana hoy sale «serían 1 semana», «son 1 semana» y «en unas 1 semanas». Con menos de una, «unas 0,4 semanas»: mejor «menos de 1 semana» |
| S3 | Alta | `PantallaDePregunta.tsx` (plazo demasiado corto) | «Ese plazo es demasiado corto: exige cambiar un {ritmo} % de tu peso cada semana, más de lo que la app permite con tu edad o con lo que has indicado sobre tu salud. Al ritmo recomendado serían {semanas}: hasta el {fecha}. El plazo más corto que la app permite son {semanas}.» | «Ese plazo es demasiado corto. Supone cambiar un {ritmo} % de tu peso cada semana, más de lo que la app admite {por tu edad / por lo que has indicado sobre tu salud}. Al ritmo recomendado, el plazo sería de {semanas}: hasta el {fecha}.» La última frase («El más corto que la app admite es de {semanas}.») solo si esa cifra es distinta de la recomendada | Tres ideas en una frase. La app sabe cuál de los dos motivos aplica y dice «o». Con ritmo prudente, el plazo recomendado y el más corto coinciden y la misma cifra sale dos veces |
| S4 | Media | `PantallaDePregunta.tsx` y `ResumenDePlan.tsx` (peso bajo) | «Ese peso es bajo para tu altura. El más bajo que la app acepta como objetivo son {kg} kg.» · «El peso deseado es bajo para tu altura. El más bajo…» · «El peso al que quieres llegar es bajo para tu altura. La app no planifica una pérdida hacia ese peso.» · «Tu peso actual ya es bajo…» frente a «Tu peso ya es bajo…» | Una sola forma: «El peso deseado es bajo para tu altura. El más bajo que la app admite como objetivo es de {kg} kg.» · «El peso deseado es bajo para tu altura. La app no planifica una pérdida de peso hasta ahí.» · «Tu peso actual ya es bajo para tu altura. En ese caso la app no planifica una pérdida de peso.» | El mismo aviso con tres redacciones según la pantalla. «Son {kg} kg» no concuerda con «el más bajo» |
| S5 | Media | `ResumenDePlan.tsx` (sin plan) | «…Por eso la app no da cifras de calorías ni de macros.» · «…Si algún dato no es correcto, puedes revisar tus respuestas.» | «…Por eso la app no da cifras de dieta.» · «…Si algún dato no es correcto, repite el cuestionario desde Perfil.» | El aviso del arranque dice «cifras de dieta»; «macros» solo vale como rótulo (guía, 1.9). «Puedes revisar» no dice dónde y no hay botón: quien se equivocó al teclear el peso se queda sin salida |
| S6 | Media | `Pasos.tsx` y `ResumenDePlan.tsx` (modo prudente) | «…La app aplicará el modo prudente: el ritmo recomendado como máximo y una proteína más moderada.» · «Por tu respuesta de salud, el plan usa el ritmo recomendado como máximo…» | «…La app irá con más prudencia: no pasará del ritmo de cambio de peso recomendado y pondrá una proteína más moderada.» · «Por lo que has indicado sobre tu salud, el plan no pasa del ritmo recomendado y lleva una proteína más moderada.» | En el paso 2 aún no se ha hablado de ningún «ritmo». «Modo prudente» es un nombre interno que no vuelve a aparecer. «Tu respuesta de salud» se dice «lo que has indicado sobre tu salud» en la otra pantalla |
| S7 | Media | `ResumenDePlan.tsx` (cifras fijas) | «…el error individual puede ser del 10 % o más» (dos veces) · «Es más que el rango general (10-35 %).» · «…por semana dos semanas seguidas, come más y revisa el plan.» | Las tres cifras, como constantes del motor con su referencia: {error_gasto_pct}, {proteina_rango_min_pct} y {proteina_rango_max_pct}, {semanas_de_aviso}. El rango, en prosa: «entre el {min} y el {max} %» | Regla 1 del proyecto: ninguna cifra escrita a mano. Si el revisor cambia una, hoy hay que buscarla dentro de una frase |
| S8 | Media | `ResumenDePlan.tsx` («Cómo se calcula») | «Es una estimación: el error individual puede ser del 10 % o más; conviene corregirlo con la evolución real de tu peso.» · «…se le resta o se le suma un margen.» · «Es la referencia mínima de un organismo de nutrición, no un umbral de daño demostrado.» | «Es una estimación. El error individual puede ser del {error_gasto_pct} % o más. Se afina con la evolución real de tu peso.» · «…se le resta o se le suma un ajuste: es el «Ajuste diario» de la pantalla.» · «Es la cantidad mínima de referencia de un organismo oficial de nutrición. No es un límite por debajo del cual esté demostrado un daño.» | Punto y coma y dos puntos en la misma frase (guía, 1.7). «Margen» y «Ajuste diario» son lo mismo con dos nombres. «Umbral de daño demostrado» es lenguaje de informe |
| S9 | Media | `ResumenDePlan.tsx` (avisos) | «…Se han subido lo justo para que quepan.» · «El plazo pedía un ritmo más rápido de lo que la app permite. Se ha ajustado al ritmo máximo que la app permite.» · proteína: «…Con pocas calorías ocupa una parte mayor de la energía, aunque los gramos sean los habituales para quien entrena fuerza. Es más que el rango general (10-35 %).» | «…Se han subido las calorías lo justo para que quepan.» · «El plazo pedía un ritmo más rápido de lo que la app admite. El plan usa el máximo admitido.» · «La proteína aporta el {pct} % de tus calorías, más que el rango general (entre el {min} y el {max} %). Los gramos son los habituales para quien entrena fuerza: con pocas calorías, ocupan una parte mayor.» | Falta el sujeto. Se repite «que la app permite». En la proteína, primero el dato y la comparación, después el porqué |
| S10 | Media | `preguntas.ts` (actividad y experiencia) | «…de 1 a 3 días por semana» · «…de 3 a 5 días por semana» · «…6 o 7 días por semana» · «menos de 6 meses» · «Entre 6 meses y 2 años» · «Más de 2 años» | Que el revisor fije los tramos sin solape (quien entrena 3 días cabe en «Ligero» y en «Moderado») y se anoten en `docs/referencias.md`. Si el motor usa esos umbrales, que salgan de él | Cifras escritas a mano que definen la categoría de la que depende todo el cálculo |
| S11 | Baja | `AvisoDeSalud.tsx` (aviso largo) | «…al proveedor de IA que elijas en Ajustes.» · título «Antes de empezar» también al abrirlo desde Hoy · falta la línea final de la guía | «…que elijas en Perfil.» · título «Aviso de salud» cuando se abre desde «Aviso completo» · añadir «Puedes volver a leerlo en Perfil > Aviso de salud.» y esa entrada en Perfil | «Ajustes» no existe como lugar: está dentro de Perfil. «Antes de empezar» no encaja cuando ya se ha empezado. Hoy el aviso solo se puede releer desde el pie del plan |
| S12 | Baja | `Pasos.tsx` (`ROTULOS_DE_SALUD`) | «Situación en la que la dieta la pauta un profesional» | «Situación en la que la dieta debe pautarla un profesional» | La misma fórmula que el aviso («debe pautarla»). Evita «la dieta la pauta» |
| S13 | Baja | `preguntas.ts` (origen del porcentaje de grasa) | «…Si es aproximado, el cálculo se hace con tu peso, tu altura y tu edad.» | «…con tu peso, tu altura, tu edad y tu sexo.» | «Cómo se calcula» nombra los cuatro datos. Aquí falta uno |

Lo que está bien y no se toca: el aviso largo y el corto, las dos preguntas de salud y su lista, «Esto debe verlo un profesional», el aviso de déficit no viable y el del mínimo de seguridad.

---

## 4. Incoherencias entre pantallas

**El mismo concepto, dicho de varias maneras**

| Concepto | Formas encontradas | Forma única propuesta |
|---|---|---|
| Plan | «Tu plan de partida» (Hoy, son las cifras) · «Aún no tienes plan» (Entreno) · «plan de comidas del mes» (Dieta) · «Calcular mi plan» | «Plan de partida» para las cifras del motor. «Dieta» para el plan de Nuria. «Plan de entrenamiento» para el de Tomás. «Plan», a secas, solo cuando abarca todo |
| Peso deseado | «Peso deseado» · «el peso al que quieres llegar» · «ese peso» · «el peso» (botón) | «Peso deseado» |
| Fecha del objetivo | «Fecha límite» · «plazo» · «esa fecha» | «Fecha deseada» para el dato. «Plazo» para el tiempo que queda |
| Límites de la app | «la app permite» (ritmo) · «la app acepta» (peso) · «la app admite» (datos) | «Admite» |
| Hacer la copia | «Exportar copia» (botón) · «guardar una copia», «Copia guardada», «No se ha podido guardar la copia» (textos) | La incoherencia nace en la guía `04`. Propuesta: botón «Guardar copia». Exige cambiar la prueba que busque «Exportar copia» |
| Avanzar | «Continuar» (botón) · «para seguir» (notas) · «Entendido» (aviso) | «Continuar» |
| Repetir tras un fallo | «Inténtalo de nuevo» · «Inténtalo otra vez» · «Reintentar» · «Recargar» | «Inténtalo de nuevo» en el texto y «Reintentar» en el botón |
| Diferencia de calorías | «Ajuste diario» (pantalla) · «un margen» («Cómo se calcula») | «Ajuste diario» |
| Gasto | «gasto de energía» (cuestionario) · «gasto estimado» · «gasto en reposo» · «gasto diario estimado» | «Gasto en reposo» y «gasto diario estimado». La primera vez, «gasto de energía» |
| Lo que la app no da | «cifras de dieta» · «cifras de calorías ni de macros» · «ningún plan» | «Cifras de dieta» |
| Prudencia | «modo prudente» · «ritmo recomendado como máximo» · «por tu respuesta de salud» · «con lo que has indicado sobre tu salud» | Sin nombre propio. «Por lo que has indicado sobre tu salud» |
| Dónde están los ajustes | «en Ajustes» (aviso) · «los ajustes» dentro de Perfil | «En Perfil» mientras Ajustes no sea una pantalla con ese título |

**Botones que no dicen lo que hacen:** «Tengo una copia de seguridad» (abre el selector y restaura), «Continuar» en el fallo de datos (lleva a la bienvenida), «Entendido» en el aviso (avanza de paso), «Recargar» y «Reintentar» (hacen lo mismo). Los cuatro tienen propuesta en el apartado 2.

**Quién habla:** «Esto es lo que he entendido» es la única vez que la interfaz dice «yo». Las opciones del cuestionario mezclan la voz del usuario («Como de todo», «Seguir en mi peso», «Empiezo ahora…») con descripciones impersonales («Trabajo sentado y poco o ningún ejercicio», «Sin mirar mucho el precio»). No molesta, pero conviene fijar la regla (apartado 5).

**Tratamiento:** tuteo en todo. Sin «usted» ni «vosotros». Adjetivos con género dirigidos al usuario: «Sedentario» (propuesta 23) y «embarazada» en el aviso largo, que es inevitable y correcto.

**Mayúsculas:** correctas. «Perfil», «Archivos», «Salud» y «Safari» como lugares o nombres propios. Ningún texto en mayúsculas sostenidas.

**Unidades y números**

- Singular y plural de los huecos: «unas 1 semanas», «serían 1 semana» (S2). Comprobar también «Hace {dias} días de la última» y la unidad «comidas» del control numérico si su mínimo fuera 1.
- El ritmo semanal sale con dos decimales («0,75 %»). La guía dice «porcentajes sin decimales». Es correcto para este dato: falta la excepción en la guía, y que no se escriba «1,00 %».
- El rango «10-35 %» lleva guion y cifras fijas (S7).
- En las frases de aviso del plan, en «Los días con sesión, {litros} L.» y en los valores del resumen, la cifra y la unidad van separadas por un espacio normal: pueden partirse al final de línea. Debe ser el espacio que no se parte, como ya se hace en el cuestionario. Es un cambio técnico, no de texto.
- El «112» y «las dos preguntas» son cifras fijas por naturaleza. Se aceptan.

---

## 5. Textos que faltan en la guía `04`

Todo lo siguiente se improvisó porque la guía no lo cubría. Propongo añadirlo en una próxima pasada, ya con las correcciones de este documento.

**Apartados nuevos**

1. **Primer arranque.** Guía de instalación, bienvenida y lema, aviso con sus dos preguntas y sus dos recuadros, presentación de los expertos, frase de apertura de cada tramo (con variante para quien no va a recibir dieta), resumen y botones del flujo: `[Continuar]`, `[Saltar por ahora]`, `[Guardar]`, `[Calcular plan]`.
2. **Reglas del cuestionario.** El título es una pregunta directa que se entiende sola. La ayuda es una frase y da el porqué o la instrucción. La opción lleva etiqueta y, si hace falta, una descripción en la voz del usuario. Valores del resumen: «Sin responder» (obligatoria pendiente), «Sin indicar» (opcional saltada), «Ninguna» y «Sin material» (lista vacía a propósito).
3. **Controles.** Ayuda y error del control numérico («Entre {min} y {max} {unidad}. Toca la cifra para escribirla.» · «Escribe una cifra entre {min} y {max} {unidad}.»), fecha pasada, edad fuera de rango y la nota de dato obligatorio. Los actuales están bien.
4. **Mensajes del motor sobre el peso deseado y el plazo.** La familia completa, con sus huecos y sus botones, en una sola redacción por caso (S1 a S4).
5. **Pantalla del plan de partida.** Rótulos («Calorías al día», «Gasto estimado», «Ajuste diario», «Ritmo orientativo», «Macros al día», «Agua»), notas, una frase por cada aviso del motor, los motivos por los que no hay plan y «Cómo se calcula».
6. **Estado «sección todavía no disponible».** Distinto del estado vacío: no depende del usuario y no lleva botón (propuesta 3).
7. **Fallos de arranque y de copia.** Lectura de datos, datos que esta versión no abre, pantalla que no se pinta, copia que no se ha podido guardar, copia sin respuestas y restauración fallida (propuestas 1, 2, 5, 8 y 9).
8. **Perfil.** Tarjeta «Tus respuestas» y su confirmación, entrada «Aviso de salud» y la nota de lo que llegará.

**Vocabulario que añadir a 1.9**

| Decimos | No decimos |
|---|---|
| plan de partida | plan base |
| peso deseado · fecha deseada · plazo | peso objetivo, fecha límite, meta |
| ritmo recomendado · ritmo máximo | velocidad, tasa |
| la app admite | la app permite, la app acepta |
| gasto en reposo · gasto diario estimado | metabolismo basal, TMB, TDEE |
| ajuste diario | déficit, superávit, margen |
| mínimo de seguridad | suelo calórico |
| cuestionario | formulario, onboarding |
| tocar | pulsar, hacer clic, presionar |
| guardar copia · restaurar copia | exportar, importar |
| alimentación (lo que come el usuario) · dieta (el plan de Nuria) | — |
| pliegues, densitometría | plicometría, DEXA a secas |

**Formato que añadir a 1.5**

- Rangos en prosa: «entre el {min} y el {max} %», «de {min} a {max} años». Sin guion.
- Ritmo semanal: porcentaje con hasta dos decimales, sin ceros de relleno.
- Todo hueco con sustantivo contable tiene singular y plural: «1 semana», «unas {n} semanas».
- Semanas estimadas: «unas {n} semanas». Menos de una: «menos de 1 semana».

**Correcciones a la propia guía `04`**

- La cabecera dice que la pareja de expertos está pendiente. Ya está confirmada: Nuria y Tomás.
- 4.1 dice «con seis pestañas». Son cinco pestañas y Perfil.
- 6.1 debe recoger el aviso largo tal como lo aprobó el revisor («estás embarazada o dando el pecho», «fórmulas publicadas y de uso habitual») y el botón real del paso: hoy la guía dice `[Empezar]`, que ahora pertenece a la bienvenida.
- 4.3: el estado «Hoy, sin plan» de la guía («Completa tu perfil y haz la prueba de nivel») ya no corresponde al flujo real.
- 4.2 y 4.5: decidir entre `[Exportar copia]` y `[Guardar copia]` y dejar una sola forma en botón, aviso y error.
- 1.1: añadir que el resumen del cuestionario y los resultados del motor los dice la interfaz, no un experto.
