# El Finde de Rickyto

Un juego isométrico para celular (vertical) sobre la escapadita de fin de
semana de Rickyto, un salchicha marrón con suéter verde y rosado, junto a
Iri y Santi.

## Cómo jugar

Serví la carpeta y abrila en el navegador:

```
py -m http.server 8123
```

Después entrá a `http://localhost:8123/` (o abrilo en el celu). El juego es
100% táctil, pensado para iPhone 15/16/17 en vertical.

### El juego

1. El campo es más grande que la pantalla: la cámara sigue a Rickyto.
   Tocá el pasto para pasear, o seguí la flecha que apunta al pollito.
2. Tocá el pollito **más chico** para que Rickyto vaya a comérselo.
   Solo puede comerlos **de menor a mayor**, sin saltearse.
3. Cada tanto Rickyto para a hacer **pis o caca** y no lo podés controlar.
   **Iri** o **Santi** vienen a limpiar y le dicen algo lindo.
4. El objetivo: comer todos los pollitos en el **menor tiempo posible**.
5. Los mejores tiempos quedan guardados en el navegador (localStorage).

### Parámetros de debug

- `?scene=game` — arranca directo en la partida, salteando el menú

## Tech

- [Phaser 3](https://phaser.io/) (v3.90, incluida localmente en `lib/`)
- Gráficos pixel-art generados proceduralmente en canvas (sin assets)
- Sonidos sintetizados con WebAudio (sin assets)
- Textos de UI en español rioplatense, código en inglés
- Récords persistidos en `localStorage`

## Estructura

```
index.html              entry point (portrait, safe-area, iOS meta)
css/style.css           layout fijo + táctil
lib/phaser.min.js       game engine
js/strings.js           todos los textos (español)
js/records.js           récords en localStorage
js/audio.js             efectos de sonido WebAudio
js/textures.js          pixel-art procedural
js/main.js              bootstrap + helpers de UI
js/scenes/              Boot, Menu, Game, GameOver
```
