# Cambios realizados

## Archivos modificados
- index.html
- app.js
- style.css
- Code.gs
- mancuerna.md

## Funciones agregadas
app.js:
- renderExercisesSection
- bindExerciseEvents
- openExerciseForm
- submitExerciseForm
- createExercise
- updateExercise
- deactivateExercise
- buildExerciseSuggestions
- showExerciseSuggestions
- hideExerciseSuggestions
- applyExerciseSuggestion

Code.gs:
- createExercise_
- updateExercise_
- deactivateExercise_
- nextExerciseId_
- normalizeActive_

## Qué se agregó
- Seccion Ejercicios para administrar el catalogo de la hoja "02 Ejercicios".
- CRUD de ejercicios con alta, edicion y baja logica.
- Autocompletado en la tabla de rutina al editar celdas de nombre de ejercicio.
- Agrupacion visual por categoria o grupo muscular.

## Qué NO se modificó
- No se rehizo la app desde cero.
- No se cambio la estructura de Sheets.
- No se modifico el diseño tipo Excel de la rutina.
- No se cambio la URL de Apps Script.

## Cómo probar
1. Abrir app.
2. Ir a Ejercicios.
3. Crear ejercicio "Pecho plano".
4. Volver a Rutinas.
5. Editar una celda de ejercicio.
6. Escribir "Pe".
7. Ver sugerencias.
8. Seleccionar ejercicio.
9. Confirmar que se guarda en Sheets.

## Validaciones obligatorias
- La app debe seguir cargando RUT 001 y RUT 002.
- La tabla tipo Excel debe verse igual que antes.
- El autocompletado no debe aparecer en celdas de peso, reps, series o notas.
- Solo debe aparecer en celdas de nombre de ejercicio.
- Crear ejercicio debe impactar en la hoja "02 Ejercicios".
- Desactivar ejercicio debe poner Activo = FALSE.
- No debe aparecer ningun error en consola.
- No debe haber funciones duplicadas innecesarias.
- No debe quedar codigo muerto evidente.

## Mejoras de rendimiento y PDF
- Optimizacion de cambio entre rutinas con cache inmediato.
- Proteccion anti carrera al cambiar rapido entre rutinas.
- Separacion visual entre dias en la tabla tipo Excel.
- Mejora de impresion en horizontal.
- Impresion limpia solo con la rutina.
- Ajustes para intentar que entre en una sola hoja.

## Como probar estas mejoras
1. Abrir la app.
2. Cambiar rapido entre RUT 001 y RUT 002.
3. Confirmar que la rutina cambia casi instantaneamente si ya estaba cacheada.
4. Confirmar que no se pisa una rutina con otra si se hace click rapido.
5. Verificar que hay separacion visual entre Dia 1, Dia 2 y Dia 3.
6. Presionar Imprimir PDF.
7. Confirmar que aparece horizontal.
8. Confirmar que solo se imprime la tabla de la rutina.
9. Confirmar que no aparecen botones, sidebar, titulos ni textos extra.
10. Confirmar que la tabla intenta ocupar casi todo el ancho y entrar en una sola pagina.

## Preparacion para GitHub Pages y PWA
- Se elimino PDF Drive.
- Se mantuvo Imprimir PDF.
- Se agrego manifest.webmanifest.
- Se agrego service-worker.js.
- Se registro service worker desde app.js.
- Se cachean solo archivos estaticos locales.
- No se cachean llamadas a Apps Script.
- Se actualizo version de cache local para evitar datos viejos.
- Se prepara la app para instalar en celular desde GitHub Pages.

## Como publicar en GitHub Pages
1. Subir al repo:
   - index.html
   - app.js
   - style.css
   - manifest.webmanifest
   - service-worker.js
   - Logo gym.png
   - mancuerna.md
2. Ir a Settings del repo.
3. Pages.
4. Source: Deploy from branch.
5. Branch: main.
6. Folder: root.
7. Guardar.
8. Abrir la URL de GitHub Pages.
9. En Chrome Android, menu de tres puntos.
10. Instalar app o Agregar a pantalla principal.

## Validaciones
- La app carga RUT 001, RUT 002 y RUT 003.
- La seccion Ejercicios sigue funcionando.
- El autocompletado sigue funcionando.
- El boton PDF Drive ya no existe.
- El boton Imprimir PDF sigue funcionando.
- La app no muestra errores en consola.
- La app funciona en GitHub Pages.
- La app puede instalarse en celular.
- El service worker no cachea Apps Script.
- El boton Recargar trae datos frescos.
