# El scroll y la moto

Cómo se mueve la página y cómo la moto guía la mirada hasta el email.

## Resumen

1. Un gesto de rueda lleva a la siguiente parada.
2. La posición del scroll decide dónde está la moto. La moto nunca mueve la página.
3. En escritorio, la moto sigue el borde real de las tarjetas, junto al texto.

| Archivo (`site/`) | Qué hace |
|---|---|
| `step-navigation.ts` | Rueda, teclado y enlaces `#ancla`: mueve la página entre paradas |
| `scroll-journey.ts` | Mira el scroll y dice qué sección está activa; muestra las tarjetas al llegar |
| `journey-guide.ts` | Calcula la ruta y dibuja la moto, la línea y la estela |
| `card-border.ts` | Lee la forma del borde izquierdo de una tarjeta |
| `guide-arrival.ts` | Tramo final hasta el email y frenada |
| `profile-handoff.ts` | Hace aparecer la moto poco a poco al salir de la portada |

## El scroll

Las paradas son `.hero`, cada `.content-step`, `#stack` y `#contact`.

| Ajuste | Valor |
|---|---|
| Rueda necesaria para avanzar | 48 px acumulados |
| Duración del movimiento | 550 ms, frenando al final |
| Espera antes de otro gesto | 200 ms o más, hasta que la rueda se calma |
| Tramo mínimo que cuenta como parada de lectura | más de 120 px |

- **Tarjeta más alta que la pantalla:** si faltan más de 120 px por ver, el gesto
  baja dentro de ella. Si falta menos, pasa a la siguiente parada.
- **Móvil:** scroll táctil normal, con ajuste a las paradas (`scroll-snap` de CSS).
- **Durante el movimiento:** la clase `step-transition` apaga `scroll-snap`. También
  sigue apagado si la página descansa a mitad de una tarjeta alta; si no, el
  navegador la devolvería arriba.
- **`prefers-reduced-motion`:** el salto es inmediato.

## La ruta

`measure()` crea una lista de puntos `{x, y, scroll}`: «con este scroll, la moto está
aquí». `draw()` busca entre qué dos puntos está y calcula la posición. La ruta se
recalcula cuando cambia el tamaño de la ventana o del contenido.

### Escritorio (más de 960 px de ancho)

1. **Experience:** recta por el centro.
2. **Projects:** toca el borde superior de la primera tarjeta, gira a la izquierda,
   sigue la esquina en diagonal y baja por el borde izquierdo de las tres.
3. **Hacia Stack:** sigue el borde inferior de la tercera hasta el centro y baja.
4. **Stack:** entra por arriba, baja por la izquierda y sale por el borde inferior.
5. **Contact:** baja 28 px a la izquierda del texto y subraya el email hasta el final.

Al parar en cada proyecto, la moto queda más abajo en la tarjeta: **20 %, 50 % y 85 %**.
Así se nota el avance. Si quedara siempre a la misma altura, parecería que vuela.

### Móvil (hasta 960 px)

Baja por la izquierda en Experience, por la derecha en Projects y Stack, y termina
en el email. No sigue los bordes: casi no hay margen a la izquierda.

## Detalles fáciles de romper

- **Medir sin la animación de entrada.** Las tarjetas empiezan desplazadas 24 px.
  `getBoundingClientRect()` incluye ese desplazamiento y la ruta salía 24 px baja.
  `card-border.ts` usa `offsetLeft/offsetTop`, que lo ignoran.
- **La forma sale del CSS.** Se lee el `clip-path: polygon(...)` de `.hud-frame`. Si
  cambia el corte de la esquina superior izquierda, la ruta se adapta. Admite `px`,
  `%` y `calc()`. Sin polígono, usa un rectángulo.
- **`onBorder`.** En esos tramos no se dibuja la línea guía: es oscura y taparía el
  cian del borde. La estela sí se dibuja.
- **`scroll: NaN`.** Marca puntos cuyo scroll se calcula después según la distancia,
  para que la moto vaya a ritmo constante entre dos paradas.
- **El scroll nunca va hacia atrás.** La última pasada de `measure()` lo asegura en
  pantallas muy bajas o muy altas.
- **El título de Projects** empieza a la derecha de la línea para no cruzarse con ella.
- **`.journey-guide` usa `z-index: 2`** para que la moto pase por encima de las tarjetas.

## Qué tocar para ajustar

| Quiero cambiar… | Dónde |
|---|---|
| Velocidad del gesto | `duration` en `StepNavigation.move()` |
| Sensibilidad de la rueda | `48` en `StepNavigation.onWheel` |
| Altura de la moto en cada proyecto | `[.2, 1/2, .85]` en `JourneyGuide.measure()` |
| Altura en pantalla al girar | Último número de `at(x, y, altura)`: 0 es arriba y 1 abajo |
| Distancia al texto de Contact | `28` en `contactLane` |
| Largo de la estela | `280` y `innerHeight*.3` en `JourneyGuide.draw()` |

## Cómo comprobarlo

1. `npm run build` y sirve `dist/demo/browser` (por ejemplo, con `http-server`).
2. Prueba en Edge con rueda real. `scrollTo` no sirve sin apagar `scroll-snap`:
   el navegador mueve la página a la parada más cercana.
3. Mira varias alturas de ventana (650, 860 y 1300 px): la moto no debe salir de la
   pantalla ni saltar, y el título no debe tocar las tarjetas.

**Pendiente:** `validation/contact-arrival-check.cjs` falla en su primera comprobación
(busca el destino de Contact, que sí existe). No se ha investigado.
