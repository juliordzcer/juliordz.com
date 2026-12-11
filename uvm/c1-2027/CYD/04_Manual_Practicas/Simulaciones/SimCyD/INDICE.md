# SimCyD · simulador de las prácticas de CYD (C1-2027)

SimCyD es un complemento de la práctica y no sustituye el laboratorio. Cada página es un HTML autocontenido que no necesita internet ni instalación (sin KaTeX). Funciona en el celular vertical y en el proyector (1600 × 900).

| Archivo | Práctica (semana) | Qué simula | Valores del laboratorio |
|---|---|---|---|
| `index.html` | Menú | Tarjetas por práctica, «Abrir» y «QR» (ventana con el código) | — |
| `P03_vectores.html` | P3 Vectores (S3) | Pizarrón mecánico: parte 1 (componentes) y parte 2 (pesa en dos dinamómetros, Lami), polígono de fuerzas | F = W = 5 N; 20°/45°/70°; 30°/60°, 30°/45°, 45°/45° |
| `P04_centroides.html` | P4 Centroides (S8) | Figura colgada de un alfiler que oscila hasta el reposo; plomadas; cruce por mínimos cuadrados | 18 × 12 + triángulo b = 10; hueco r = 3 en (6, 6) |
| `P05_mru.html` | P5 MRU (S10) | Riel de aire horizontal, fotoceldas A y B, cronómetro de 1 ms; x–t con ajuste | v = 0.35 m/s; Δx = 20–80 cm |
| `P06_mrua.html` | P6 MRUA (S10) | Riel inclinado; x–t, x–t², v–t; error por soltar antes de A | bloque de 5 cm, apoyos a 2.00 m, a = 0.245 m/s² |
| `P07_movimiento_plano.html` | P7 Movimiento en el plano (S11) | Balín por la manguera con estela, vectores vₓ y v_y, papel carbón; v₀ contra √h | Y = 0.75 m; h = 20–50 cm; real (rodando) o ideal |
| `P08_proyectiles.html` | P8 Proyectiles, virtual (S11) | Proyectil con y sin aire (RK4); mono y cazador con marco relativo | v₀ = 15 m/s, θ = 15°–75°; mono a 10 m y 5 m |
| `P09_dcl.html` | P9 DCL (S14) | Riel de aire con masa colgante y DCL animado de los dos cuerpos | M = 200/400 g, m = 50/100/150 g, x = 50–75 cm |
| `P10_segunda_ley.html` | P10 2.ª ley (S14) | Riel de madera; ajustar μk hasta reproducir el tiempo; recta mg contra (M+m)a | M = 125 g, 80 cm, m = 50–200 g, μk = 0.30 |
| `P11_momento.html` | P11 Momento, virtual (S4) | Palanca con pesas arrastrables; antebrazo–bíceps | agujeros cada 10 cm; b = 4 cm, mano 35 cm, 15 N |
| `P12_choque.html` | P12 Choque plástico (S15) | Dos carros, fotoceldas A (v₁) y B (v′), e ajustable; barras de p y K | 200/400 g, bandera de 10.0 cm |
| `P13_rueda_maxwell.html` | P13 Rueda de Maxwell (S16) | Rueda que baja, barras U / K tras. / K rot.; E–t y v–t | m = 436 g, r = 2.50 mm, I = 1.21 × 10⁻³ kg·m² |
| `P14_trabajo_energia.html` | P14 Trabajo y energía, virtual (S12) | Cinta de chispas; tocar una marca la mide con la regla (lupa); ΔK contra W | 200 g, 10°, 20 Hz, cinta de 110 cm; μ opcional |

Ninguna página tiene P1, P2, P15 ni P16 (ver `PROPUESTA_practicas.md` §1.3).

## Lo que tiene cada página
- El montaje animado con los valores de la práctica (`SNN/index.html` y `cuadernillo.md`).
- Lecturas como las del laboratorio: cronómetro de 1 ms, dinamómetro de 0.1 N y regla de 1 mm. La casilla «Ruido del instrumento» se puede apagar para ver el valor ideal.
- Una gráfica en vivo, una tabla de mediciones, «Exportar CSV» (UTF-8, coma y punto decimal), el recuadro «Compara con tu medición» (diferencia % contra la teoría y contra SimCyD) y una sección plegable con los valores esperados.
- Parámetros de URL: `?auto=N` pulsa N veces el botón principal y sirve para demostraciones; `?speed=N` acelera la animación; `?test` escribe un JSON con el modelo sin ruido.

## Código fuente y regeneración (`_src/`)
- `core.css` y `core.js` contienen el estilo de las presentaciones (paleta `#14161f`, `--ind`, `--dep`, `--acc`, `--ok`) y las funciones comunes (lienzos adaptables, gráficas, riel, CSV, comparación).
- `pages/*.js` tiene la lógica de cada práctica. `p0506.js` sirve a P5 y P6, y `p0910.js` a P9 y P10, con `MODE` puesto en `pages.json`.
- `python3 _src/build.py` regenera los `PNN_*.html` y `index.html` con todo incrustado.
- `python3 _src/make_qr.py` regenera `qr/PNN.png` y `qr/index.png`. Cuando se publique en la web del docente, pon la URL en **`BASE_URL`** en dos lugares: `make_qr.py` y la plantilla del menú en `build.py`, que escribe `index.html`. Por ahora la base está vacía y los códigos usan la ruta relativa.
- `python3 _src/verify.py` compara la física de cada página con un cálculo independiente en Python y con los valores de las presentaciones.

## Verificación (2026-12-11)
- **Física:** `verify.py` pasa 207 de 207 comprobaciones. Se acepta una diferencia de hasta una unidad en el último dígito por el redondeo de las diapositivas: S04 da R(5 kg) = 421.3 N y el cálculo 421.39; S11 da x máx(0.20 m) = 0.78 m y el cálculo 0.775; S14 da T(50 g) = 0.456 N y el cálculo 0.4555.
- **Consola:** Chrome headless no muestra errores en las 13 páginas.
- **Interacción:** `clicktest.py` reporta 0 controles sin efecto y 0 errores (entre 9 y 20 controles por página). En P4 y P14 también responde el clic sobre el lienzo.
- **Capturas:** se revisaron a 390 × 844 y a 1600 × 900.
