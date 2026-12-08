# Entre ramas

Un regalo de Navidad para salir a reconocer aves de la península ibérica. Se juega desde el móvil o el ordenador. [Abrir Entre ramas](https://elcontemplador.github.io/entre-ramas/).

## Jugar

Elige entre cuatro paisajes, una salida de siete o diez encuentros, y fotos con voces o una partida silenciosa. Los aciertos valen 5, 3 o 1 punto según las pistas utilizadas. Cada paseo se guarda por separado en este navegador y se puede retomar desde la portada. El cuaderno de campo reúne las especies encontradas en todos los paseos. Al terminar, el enlace de reto permite a otras personas repetir las mismas preguntas en el mismo orden y llevar su propio tanteo.

En **Mi cuaderno** se pueden guardar los archivos para jugar sin cobertura. La descarga necesita conexión y se conserva en ese navegador mientras el dispositivo mantenga los datos del sitio.

## Créditos

Todas las fotografías y grabaciones tienen ficha, autor y licencia individual. El catálogo indica las adaptaciones y enlaza las fuentes de identificación. [Créditos completos de los medios](CREDITOS.md).

## Servir y comprobar

Es una web estática con módulos de JavaScript. Desde la raíz, `python -m http.server 8000` permite abrirla en `http://localhost:8000/`. GitHub Pages sirve la raíz de la rama `main`.

Las pruebas del motor, catálogo y créditos se ejecutan con `npm test` con Node 20 o posterior. Para las pruebas de navegador instala las dependencias con `npm install` y los navegadores con `npx playwright install chromium webkit`, y ejecuta `npm run test:browser`. Se prueban las pistas, la puntuación, la reanudación, los retos compartidos, la reproducción y la partida en desconexión. Para regenerar los créditos después de cambiar el manifiesto, utiliza `npm run credits`. Cuando cambies los archivos publicados, actualiza la revisión en `sw.js` para renovar la copia sin conexión.
