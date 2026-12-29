# Destripa

Aprende electrónica reparando aparatos. Abres uno, tocas una pieza y arreglas su circuito. Un simulador físico decide si funciona: no hay respuestas tipo test ni soluciones que «parecen» correctas.

De cada circuito sacas tres cosas:

1. **Un circuito que cumple** los límites de tensión, corriente, tiempo y calor en todas las condiciones de uso.
2. **Un cálculo sin simulador**, con números nuevos cada vez y repasos espaciados (1, 3, 7, 16, 35 y 90 días).
3. **Una hoja de montaje** con tu propio diseño: lista de compra con bandas de color, conexiones, medidas que debe dar tu multímetro y archivo para LTspice o ngspice.

Hay 18 prácticas en cuatro aparatos: consola ESP32, tarjeta VGA, dron y gafas inteligentes.

## Uso

```bash
npm install
npm run dev            # desarrollo
npm test               # motor, contenido y robustez
npm run build          # web estática en dist/
npm run build:single   # un único HTML en dist-single/
```

No hay servidor, cuentas ni base de datos. El progreso se guarda en el navegador de cada persona: si borra los datos del sitio, lo pierde.

## Estructura

| Carpeta | Qué contiene | Depende de |
|---|---|---|
| `src/engine` | Simulador: análisis nodal con Newton-Raphson, en continua y en el tiempo | nada |
| `src/circuit` | Catálogo de piezas, comprobación de objetivos, trazado de pistas, exportación | `engine` |
| `src/practices` | El contenido: un archivo por aparato, solo datos | `circuit` |
| `src/progress` | Cuaderno y repasos | `circuit` |
| `src/ui` | React: portada, banco, osciloscopio, hoja de montaje | todo lo anterior |

## Añadir una práctica

Añade un objeto al archivo de su aparato en `src/practices`. Lleva el circuito de partida, las piezas del cajón, los objetivos y una solución. No hace falta tocar la interfaz.

`npm test` comprueba solo que el punto de partida falla, que la solución cumple, que los cables existen y que el resultado coincide con ngspice.

El `id` es la clave del progreso guardado: no lo cambies después de publicar. El resto se puede corregir sin romper los circuitos guardados.

## Añadir una pieza

Una entrada en `src/circuit/catalog.ts` (terminales, modelo y límites físicos) y su símbolo en `src/ui/symbols.tsx`.

## Fiabilidad del simulador

Con ngspice instalado (`apt install ngspice`), los tests comparan cada práctica con él, tanto el punto de partida como la solución. Se omiten cinco casos en los que ngspice no converge: el regulador con carga y los operacionales sin realimentar.

Modelos simplificados a propósito: los condensadores no tienen resistencia interna, los transistores no varían con la temperatura y las pistas son ideales. Cada hoja de montaje avisa de lo que cambia con piezas reales.
