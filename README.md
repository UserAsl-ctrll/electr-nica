# Destripa

Aprende electrónica desde cero, sin comprar nada. Tres partes que se alimentan entre sí:

- **Aprende.** 32 temas en orden: electricidad, matemáticas, piezas, ordenadores (de una puerta lógica a una GPU) y diseño. Cada uno empieza con una comparación que entendería un niño, dice dónde deja de valer y sube hasta las cuentas. Todos llevan un experimento que calcula de verdad.
- **Repara.** Siete aparatos con 52 averías. Tocas una pieza y arreglas su circuito.
- **Proyectos.** Una mesa con todas las piezas, cinco encargos sin instrucciones y los objetivos que quiera ponerse cada uno.

Un simulador físico decide si un circuito funciona. De cada reparación sacas tres cosas:

1. **Un circuito que cumple** los límites de tensión, corriente, tiempo y calor en todas las condiciones de uso.
2. **Un cálculo sin simulador**, con números nuevos cada vez y repasos espaciados (1, 3, 7, 16, 35 y 90 días).
3. **Una hoja de montaje** con tu propio diseño: lista de compra con bandas de color, conexiones, medidas que debe dar tu multímetro y archivo para LTspice o ngspice. En el robot, también el programa de Arduino con tus ganancias.

El robot tiene además una pista. La misma corriente que calcula el simulador mueve las ruedas, y lo que ven los sensores vuelve al circuito.

Hay 52 prácticas en siete aparatos: robot rastreador, consola ESP32, tarjeta VGA, dron, gafas inteligentes, altavoz Bluetooth y placa base.

## Uso

```bash
npm install
npm run dev            # desarrollo
npm test               # motor, contenido y robustez
npm run build          # web estática en dist/
npm run build:single   # un único HTML en dist-single/
npm run build:android  # APK en android/build/outputs/apk/release/
```

No hay servidor, cuentas ni base de datos. El progreso se guarda en el navegador de cada persona: si borra los datos del sitio, lo pierde.

## Estructura

| Carpeta | Qué contiene | Depende de |
|---|---|---|
| `src/engine` | Simulador: análisis nodal con Newton-Raphson, en continua y en el tiempo | nada |
| `src/circuit` | Catálogo de piezas, comprobación de objetivos, trazado de pistas, exportación | `engine` |
| `src/robot` | Física del robot, pistas y programas del chip. Se acopla al simulador en cada paso | `engine`, `circuit` |
| `src/practices` | El contenido: un archivo por aparato, solo datos | `circuit` |
| `src/lessons` | Los temas: un archivo por etapa, solo datos. `logic.ts` tiene las máquinas de los experimentos (sumador, CPU, GPU, oblea) | `circuit`, `practices` |
| `src/projects.ts` | Los encargos de la mesa libre y su cajón de piezas | `practices` |
| `src/arduino` | Arduino: compilador, circuito de la mesa, piezas, montajes y ficha. Sin pantalla | `src/engine` |
| `src/models` | Los aparatos en 3D: qué es cada pieza y en qué orden se monta, solo datos | nada |
| `src/progress` | Cuaderno, proyectos y repasos | `circuit` |
| `src/ui` | React: portada, banco, osciloscopio, hoja de montaje | todo lo anterior |
| `render` | Modelos 3D en Python de los que salen las fotos de `src/assets` | nada |

## Añadir un tema

Añade un objeto a su etapa en `src/lessons`. El campo `play` es un circuito con mandos (`Lab`) o el nombre de un experimento de `src/ui/widgets.tsx`; `photo`, el nombre de una foto de `src/assets/componentes`, que tiene que ser la de la pieza que se explica.

`npm test` comprueba que el experimento funciona en todo el recorrido de sus mandos, que el reto se puede conseguir (`goal.by`), que los ejercicios tienen solución y que la foto y las prácticas enlazadas existen. También falla si una práctica no está explicada en ningún tema.

## Añadir un encargo

Una entrada en `BRIEFS`, en `src/projects.ts`: punto de partida, objetivos y una solución posible. El test exige que la solución cumpla y que el punto de partida no.

## Añadir una práctica

1. Añade un objeto al archivo de su aparato en `src/practices`. Lleva el circuito de partida, las piezas del cajón, los objetivos y una solución. No hace falta tocar la interfaz.
2. En `render/<aparato>.py`, apunta su posición con `a['<id>'] = ...`: es a la vez el punto de la foto general y el centro de la foto de cerca, y `piece` tiene que nombrar lo que se ve ahí. Genera las fotos con `python build.py <aparato> --solo=<id>`.

`npm test` comprueba solo que el punto de partida falla, que la solución cumple, que los cables existen y que el resultado coincide con ngspice.

El `id` es la clave del progreso guardado: no lo cambies después de publicar. El resto se puede corregir sin romper los circuitos guardados.

### Prácticas con pista

Lleva `ride` en su `bench`: pista, ruedas y programa. Puede medir también avance, desvío, velocidad y reinicios (`{ bot: 'dist' }`). Una pista nueva es una entrada en `src/robot/course.ts` y un programa nuevo, una en `src/robot/brain.ts`. La interfaz solo reproduce la carrera ya calculada.

## Añadir una pieza

Una entrada en `src/circuit/catalog.ts` (terminales, modelo y límites físicos), su símbolo en `src/ui/symbols.tsx` y su foto en `render/componentes.py`.

## Las fotos

No son fotografías ni imágenes de internet: son modelos 3D propios, a escala real, renderizados con Blender (Cycles). Las marcas y los números de serie son inventados. La web solo usa los WebP ya generados, así que Blender hace falta únicamente para cambiarlos.

```bash
cd render
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python build.py dron --borrador          # prueba rápida, no toca src/assets
.venv/bin/python build.py dron                     # aparato y macros definitivos
.venv/bin/python build.py dron --solo=buck         # una sola macro
.venv/bin/python componentes.py LED OA             # componentes sueltos
```

Los borradores se guardan en `$RENDER_TMP` (por defecto `/tmp/destripa-render`). `build.py` también escribe `src/assets/puntos.json`, con el lugar de cada práctica en la foto, calculado desde el modelo.

`python build.py <aparato> --puntos` recalcula solo ese archivo, sin renderizar. `python build.py robot --vistas` rehace los recortes del robot que se mueven por la pista.

## Aparatos en 3D

El mismo modelo de Python del que salen las fotos da también el que se gira y se desmonta en la app (`#desmonta-<aparato>`). Por ahora, el robot. Para añadir otro:

1. En `render/<aparato>.py`, envuelve lo que construye cada pieza en `with piece('<pieza>'):`.
2. `cd render && python modelo.py <aparato>`: escribe `src/assets/modelos/<aparato>.bin` (malla ligera comprimida) y las caras de sus placas. Avisa si algo no pertenece a ninguna pieza.
3. En `src/models/<aparato>.ts`, explica cada pieza en orden de montaje: qué hace, en qué se apoya (`needs`), sobre qué va (`on`) y qué lección o práctica le toca. Añádelo a `src/models/index.ts`.

`test/models.test.ts` comprueba que las piezas del modelo y las explicadas son las mismas, que se desmonta y se monta entero en ese orden y que no pesa demasiado. `src/ui/stage.ts` (escena común), `scene.ts` (desmontar) y `table3d.ts` (mesa) son lo único que conoce Three.js; se descarga solo al abrir el 3D y dibuja únicamente cuando algo se mueve, para no gastar batería.

## Arduino

No hay animaciones grabadas: el programa que se escribe se compila (`compile.ts`), se ejecuta (`vm.ts`) y sus patillas entran en el mismo simulador de circuitos que usan las reparaciones (`table.ts`). Si un LED va sin resistencia, se quema porque la corriente calculada pasa de su límite.

- **Añadir un montaje:** una entrada en `src/arduino/missions.ts`: piezas, cables con su porqué, programa, metas medibles, un reto y una manera de romperlo. `test/mesa.test.ts` lo cablea, lo enciende y comprueba que se cumple, que el reto tiene solución y qué pieza se quema.
- **Añadir una pieza a la mesa:** su circuito en `src/arduino/kit.ts` y su modelo en `render/mesa.py`, con un `mark` por pata. `test/bench.test.ts` avisa si falta alguno.
- **Lo que el lenguaje no admite** (clases propias, punteros, `struct`) da un error en español en su línea, no un resultado falso.

## Android

`android/` es un contenedor nativo mínimo: una sola clase Java, sin librerías ni permisos (tampoco internet). Muestra la misma web de `dist/`, que viaja dentro del APK, así que no hay nada que mantener por duplicado. `src/ui/native.ts` y `MainActivity.java` se reparten copiar, guardar e imprimir.

Funciona desde Android 8, con Android System WebView 113 o posterior (se actualiza solo desde Play Store).

Para compilar hacen falta JDK 17 o posterior y `ANDROID_HOME` con `platforms;android-36` y `build-tools;36.0.0`. La firma se lee del archivo que indique `DESTRIPA_FIRMA` (o `android/firma.properties`):

```
storeFile=destripa.jks
alias=destripa
password=…
```

La clave no está en el repositorio. Sin ella el APK sale sin firmar, y Android solo acepta actualizaciones firmadas con la misma clave: si se pierde, hay que desinstalar la app y se borra el progreso. Sube `versionCode` en `android/build.gradle` en cada entrega.

## Fiabilidad del simulador

Con ngspice instalado (`apt install ngspice`), los tests comparan cada práctica con él, tanto el punto de partida como la solución. Se omiten nueve casos en los que ngspice no converge: el regulador con carga y los operacionales sin realimentar.

La parte eléctrica de las prácticas con pista también se compara con ngspice. El movimiento no: `test/robot.test.ts` lo comprueba contra la hoja de datos del motor (consumo, velocidad y rendimiento) y contra fórmulas exactas (giro, derrape y constante de tiempo).

En el robot son estimaciones la inercia de los motores, el agarre de las ruedas (0,6), la mancha que ve cada sensor y la luz del sol. Las distancias de un robot real serán otras; el fallo y el sentido de la mejora, los mismos.

Modelos simplificados a propósito: los condensadores no tienen resistencia interna, los transistores no varían con la temperatura y las pistas son ideales. Cada hoja de montaje avisa de lo que cambia con piezas reales.
