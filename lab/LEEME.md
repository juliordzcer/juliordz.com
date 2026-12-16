# Laboratorio virtual EAYD (piloto)

Ubicación: `~/Proyectos/web/juliordz.com/lab/` → https://juliordz.com/lab/ (el manual se enlaza en `../uvm/c1-2027/EAYD/`).

- `circuitjs/`: build web oficial de CircuitJS1 5.0.6ts (falstad.com/circuit, entrada `circuitjs117/`), sin modificar. Licencia GPL-2.0 en `circuitjs/COPYING.txt`; fuente en github.com/pfalstad/circuitjs1. El único archivo añadido es `circuitjs/lab.html`: una copia de `circuitjs.html` sin el manifest absoluto `/circuit/manifest.json` ni el script de Dropbox, porque ambos daban error de consola.
  - También se añadió `circuitjs/iframe.html` (panel lateral «Current Circuit»; falstad.com lo sirve aparte y sin él salía un 404).
- `circuitos/<materia>/`: circuitos de los manuales (copia de `<M>/04_Manual_Practicas/Simulaciones/*.txt`). Los QR abren `circuitjs/lab.html?startCircuitLink=https://juliordz.com/lab/circuitos/<materia>/<archivo>.txt`.
- `assets/lab.js` + `assets/lab.css`: motor común, con el panel de pasos, «Predice», el multímetro, el osciloscopio, el graficador de barrido, la tabla de mediciones, el CSV y los controles.
- `assets/tema.js`: modo día y noche (botón ☀/☾). Recuerda la elección en `localStorage['lab-tema']` y, si no hay, sigue `prefers-color-scheme`. Los colores son variables CSS en `:root` y `[data-tema=claro]`. CircuitJS se recarga con `whiteBackground=true/false`.
- `index.html`: el menú. `NNN.html`: una página por práctica (`010`, `012` y `013` son los pilotos).

## Agregar una práctica nueva

1. Copia `013.html` (digital) o `010.html` (analógica) como `0NN.html`.
2. Pega el circuito de `04_Manual_Practicas/Simulaciones/NNN_x.txt` en `circuito: p => \`...\``. Lo que quieras leer debe tener una **etiqueta de nodo** (`207 x1 y1 x2 y2 4 NOMBRE`), que la sonda lee con `v('NOMBRE')`. Si no la tiene, lee el elemento con `api.getElements()` (`getCurrent()`, `getVoltage(0)`).
3. Hay tres formas de cambiar parámetros (en `params` van los valores iniciales):
   - **Fuente externa**: en el texto del circuito, cambia la fuente por `418 x1 y1 x2 y2 0 0 40 0 0 0 0.5 Vin` y declara `ext:{Vin:'Vin'}`. El cambio es inmediato con `setExtVoltage`.
   - **Entrada lógica** (`L ...`): declara `logic:{A:0, B:1}`, donde el número es el orden de la entrada en el archivo.
   - **Cualquier otro valor**: ponlo en el texto como `${p.RL}`. Al moverlo, el circuito se vuelve a importar.
4. Controles: `slider` (con `min/max/step` o con una lista en `valores`), `bits` (botones 0/1 con un texto `dec`) u `opciones` (botones).
5. `sondas`: `{id, nombre, unidad, f:(v,p,api)=>número}`. Para salidas lógicas usa `tipo:'txt'` y devuelve una cadena, que se compara exacta. La tolerancia por omisión es de ±3 % (`tol`) o `tolAbs` (0.02), la que sea mayor.
6. `casos` (las filas de la tabla, con `set` y `esperado` tomados del anexo del manual) o `esperado: p => ({...})`, que también se aplica a las filas libres. `tabla` dice qué sondas van como columnas y `prediccionSonda` añade la columna «Predice».
7. Agrega `predicciones` (las preguntas que bloquean el simulador hasta responderlas), `pasos` (cada uno puede cambiar de `montaje`, aplicar `set` y elegir `fila`) y el enlace de `tinkercad` (`00_General/TINKERCAD_INVENTARIO.md`, sección 4).
8. **Osciloscopio** (opcional): `osc:{ canales:[{nombre, f:(v,p,api,E)=>V, vdiv, pos, on, ac}], tdiv, disparo:{ch,nivel,flanco:1|-1,modo:'auto'|'normal'|'single'}, xy:[chX,chY], gen, nota }`. Muestrea en cada paso de la simulación (`ontimestep`) y trae retícula 10×8, V/div y posición por canal, DC/AC, disparo, cursores, Vpp/Vprom/Vrms/f/T, X-Y, CSV y PNG.
   - `gen:{tipo:'ext', ext:'Vin', forma:'seno'|'triangular'|'cuadrada', f, amp, off}` mueve una fuente externa con `setExtVoltage`. `gen:{tipo:'contador', params:['A','B'], T}` hace contar las entradas lógicas, lo que sirve para los diagramas de tiempos.
   - `E(tipo,k)` da el k-ésimo elemento de ese tipo (p. ej. `E('LogicOutputElm',2).getVoltage(0)`, `E('LEDElm').getCurrent()`). Se guarda en caché y se renueva en cada importación.
9. **Graficador de barrido** (opcional): `barrido:{ param (debe estar en ext), desde, hasta, pasos, xNombre, salidas:[{nombre,unidad,f}], ideal:(x,p)=>[y|null…], metricas:(datos,p)=>[{nombre,valor,esperado,tol,unidad}] }`. `LAB.cruce(datos,col,nivel)` da el valor de x donde la curva cruza un nivel (umbrales).
10. En los `pasos` se puede poner `gen:true|false` y `xy:true|false`.
11. En `index.html`, ponle descripción a la práctica en la lista `L` y la tarjeta se activa.

## Uso

- Con `?docente` en la URL se salta el velo de «Predice», para proyectar en clase. Las respuestas y mediciones de cada alumno se guardan en su navegador (localStorage).
- «A+» agranda la letra para el proyector. «Editar en CircuitJS» abre el circuito actual con menús y edición completos.
- En el celular, el circuito se amplía con dos dedos (zoom de CircuitJS). El sumador de 4 bits es ancho y se ve chico sin ampliar.

## Verificación (2026-12-11)

Osciloscopio y barrido, contra valores calculados:

- P10: senoidal de 400 Hz, Vpp 1 V, Vprom 1 V y Vrms 1.061 V; transconductancia de 10 mA/V.
- P12: f(A) = 500 Hz, f(B) = 1 kHz; Vprom de NAND = 3.75 V y de XOR = 2.5 V; inversor con V_OH 5 V, V_OL 0.07 V y umbral de 0.87 V con R_B = 10 k y de 3.12 V con R_B = 100 k.
- P13: f(B0) = 2 kHz y Vprom(V) ≈ 0.94 V. La f de V sale mayor por los glitches del acarreo, y así se explica en la práctica.

Se tomaron capturas en los dos temas.


Chrome headless con puppeteer-core: cada página se recorre con todos sus casos (Ir → Medir) y se compara contra el anexo. Dio 92/92 lecturas dentro de tolerancia, la consola quedó limpia en las 3 prácticas y en el índice, y se tomaron capturas a 1600×900 y 390×844. Para probarlo en local hay que servir la raíz del sitio (`python3 -m http.server`): la API exige el mismo origen y no funciona con `file://`.
