// All user-facing text, in Rioplatense Spanish (Montevideo, Uruguay).
// Code stays in English; only these values are shown to the player.
(function () {
  'use strict';

  window.STRINGS = {
    title: 'El Finde de Rickyto',
    subtitle: 'La escapadita de fin de semana',
    play: '\u00a1A comer!',
    tapToStart: 'Toc\u00e1 para empezar',

    howToTitle: '\u00bfC\u00f3mo se juega?',
    howToLines: [
      'Toc\u00e1 el pollito M\u00c1S CHICO del campo',
      'para que Rickyto vaya a comerlo.',
      'De menor a mayor, \u00a1sin saltearse!',
      'Toc\u00e1 el pasto para pasear y buscar.',
      'Si Rickyto hace pis o caca, esper\u00e1',
      'que Iri o Santi vengan a limpiar.',
    ],

    hudTime: 'Tiempo',
    hudChicken: 'Pollitos',
    hudBest: 'R\u00e9cord',
    countdownGo: '\u00a1YA!',

    wrongPiece: [
      '\u00a1Ese no! Hay uno m\u00e1s chico',
      'Primero el m\u00e1s chiquito',
      '\u00a1Ojo! De menor a mayor',
      'Ese es muy grande todav\u00eda',
      'Ese no, rekeeeeeto, \u00a1muy grande!',
    ],
    eatPraise: [
      '\u00a1\u00d1am!',
      '\u00a1Rico!',
      '\u00a1Qu\u00e9 manjar!',
      '\u00a1Mmm!',
      '\u00a1\u00d1am, rickesitos!',
      '\u00a1Rico, rekisitos!',
      '\u00a1Bien ah\u00ed, risitos de oro!',
    ],
    hintLines: [
      '\u00bfD\u00f3nde est\u00e1 la ardilla?',
      '\u00bfD\u00f3nde est\u00e1 el pollito m\u00e1s chico?',
      '\u00a1Busc\u00e1, rekeeeeeto, busc\u00e1!',
      '\u00a1A ver esos kesitos!',
    ],

    busy: '\u00a1Esper\u00e1! Rickyto est\u00e1 ocupado',
    peeStart: 'Rickyto est\u00e1 haciendo pis...',
    pooStart: 'Rickyto est\u00e1 haciendo caca...',

    iriPeeLines: [
      '\u00a1Ay, qu\u00e9 lindo mi beb\u00e9!',
      '\u00a1Todo un campe\u00f3n, Rickyto!',
      '\u00a1Qu\u00e9 bien que hace pis!',
      '\u00bfMeaste en el pa\u00f1al?',
      '\u00a1Qu\u00e9 lindo, rickesitos!',
      '\u00a1Ay, un pichicito!',
    ],
    iriPooLines: [
      '\u00a1Pero qu\u00e9 caquita m\u00e1s divina!',
      '\u00a1Eso, mi gordito hermoso!',
      '\u00a1Muy bien, Rickyto precioso!',
      '\u00a1Qu\u00e9 muchachito m\u00e1s malo!',
      '\u00a1Divino, risitos de oro!',
      '\u00a1Qu\u00e9 muchachito m\u00e1s bonito!',
    ],
    santiPeeLines: [
      '\u00a1Bien ah\u00ed, Rickyto!',
      '\u00a1Qu\u00e9 crack que sos!',
      'Eso, campe\u00f3n, afuera se hace',
      '\u00bfMeaste en el pa\u00f1al, malote?',
      '\u00a1Eso, Dr. Rickyto!',
      'Esto no es 18 de Julio, Rickyto',
    ],
    santiPooLines: [
      '\u00a1Tremenda caca, campe\u00f3n!',
      'Dale que ya est\u00e1, bo',
      '\u00a1Qu\u00e9 grande, Rickyto!',
      '\u00a1Qu\u00e9 malote!',
      '\u00a1Tremendo, rekisitos!',
    ],

    win: '\u00a1Rickyto comi\u00f3 todo!',
    song: '\u201cSoy un Rickyto, soy preciosito, soy un muchacho, de lo mejooor\u201d',
    fullscreen: 'Pantalla completa',
    fullscreenExit: 'Salir de pantalla completa',
    yourTime: 'Tu tiempo',
    newRecord: '\u00a1NUEVO R\u00c9CORD!',
    bestTimes: 'Mejores tiempos',
    noRecords: 'Todav\u00eda no hay r\u00e9cords',
    retry: 'Jugar de nuevo',
    menu: 'Men\u00fa',
  };

  // Returns a random entry from a STRINGS array.
  window.STRINGS.pick = function (list) {
    return list[Math.floor(Math.random() * list.length)];
  };
})();
