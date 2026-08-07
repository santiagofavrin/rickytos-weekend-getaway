// Procedural pixel-art texture generation for "El Finde de Rickyto".
// Everything is drawn on offscreen canvases at boot; no image assets needed.
// Plain script (no modules). Exposes exactly one global: window.createGameTextures.

(function () {
  'use strict';

  // ------------------------------------------------------------------ helpers

  var U = 4; // real canvas pixels per logical pixel (chunky pixel-art unit)

  // Pixel-grid painter: canvas of gw*U x gh*U with logical-pixel fill helpers.
  function grid(gw, gh) {
    var canvas = document.createElement('canvas');
    canvas.width = gw * U;
    canvas.height = gh * U;
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return {
      canvas: canvas,
      ctx: ctx,
      // fill one logical pixel
      p: function (x, y, c) { ctx.fillStyle = c; ctx.fillRect(x * U, y * U, U, U); },
      // fill a logical rect
      r: function (x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x * U, y * U, w * U, h * U); },
      // erase one logical pixel (corner shaving for rounded blobs)
      c: function (x, y) { ctx.clearRect(x * U, y * U, U, U); }
    };
  }

  // Draw fn onto a fresh grid canvas and return the canvas.
  function T(gw, gh, fn) {
    var G = grid(gw, gh);
    fn(G);
    return G.canvas;
  }

  function add(scene, key, canvas) {
    scene.textures.addCanvas(key, canvas);
  }

  // Deterministic tiny PRNG so tile speckles are stable run to run.
  function lcg(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    };
  }

  // ------------------------------------------------------------------ palette

  var OUT = '#3a2417';        // consistent dark-brown outline
  var EYE = '#241812';

  // Rickyto (brown dachshund, green sweater with pink stripes)
  var BROWN = '#a0662c';      // body
  var BROWND = '#6e4420';     // ears / legs / tail
  var TAN = '#d9a05b';        // snout / belly
  var NOSE = '#1e1410';
  var SWG = '#43a04e';        // sweater green
  var SWGD = '#2f7a3a';       // sweater green dark (collar / hem)
  var PINK = '#f282ac';       // sweater stripes / tongue
  var MOUTH = '#2a150c';
  var BLUSH = '#f2a0b5';

  // humans
  var SKIN = '#f2c297';
  var SKIND = '#d9a06f';
  var SMILE = '#a8573f';
  var BLUSH2 = '#f2a49b';
  var BAG = '#f0e6d2';
  var BAGD = '#d8cbb2';

  var IRI = {
    longHair: true,
    longSweater: true,                                         // sweater flares to the knees
    glasses: '#35c46b',                                        // brighter green so it reads on the green
    hair: '#6e4426', hairDark: '#54331c', hairLight: '#8a5a34',
    shirt: '#3e9e58', shirtDark: '#2f7d45', inner: null,       // long green sweater (base + darker hem/side)
    pants: '#c23b2e', pantsDark: '#992d23',                    // red pants (visible knee to ankle)
    shoes: '#f5f5f0', shoesDark: '#c9c9c2',                    // white shoes
    shortSleeve: false
  };

  var SANTI = {
    longHair: false,
    glasses: null,
    hair: '#a58a56', hairDark: '#8a6f42', hairLight: '#c0a56e', // dark blonde, almost brownish
    shirt: '#26262b', shirtDark: '#17171b', inner: null,        // black t-shirt (dark grey + near-black rim)
    pants: '#1d1d22', pantsDark: '#141418',                     // black Adidas-style track pants
    sideStripe: '#f0f0f0',                                      // white side stripe down each leg
    shoes: '#e8e8e8', shoesDark: '#8a9ab0',                     // white sneakers
    shortSleeve: true
  };

  // cabin
  var LOG1 = '#9a6a3f';
  var LOG2 = '#8a5c36';
  var LOGLINE = '#6e4526';
  var LOGSIDE = '#7a4e2c';
  var ROOF = '#3e7d46';
  var ROOFD = '#2f6236';
  var ROOFE = '#24522a';
  var DOOR = '#6e4526';
  var DOORD = '#4a2c14';
  var WIN = '#ffe08a';
  var WINL = '#fff3c0';
  var FRAME = '#5e3a1e';
  var STONE = '#8d8d8d';
  var STONED = '#5a5a5a';
  var STONEL = '#a5a5a5';

  // foliage
  var LEAF = '#3f9142';
  var LEAFL = '#58b25b';
  var LEAFD = '#2e6e31';
  var LEAFO = '#24522a';
  var TRUNK = '#7a4a26';
  var TRUNKD = '#54331c';

  // items
  var MEAT = '#d08a3a';
  var MEATL = '#eab068';
  var MEATD = '#9a5a22';
  var BONE = '#f2ede2';
  var POOP = '#8a5a2e';
  var POOPD = '#5c3418';
  var POOPL = '#a06a38';
  var PEE = '#f5d90a';
  var PEED = '#d4b400';
  var PEEL = '#fdf3a0';
  var SPARK = '#ffd94d';
  var HEART = '#f26d8d';
  var HEARTD = '#c44a6a';
  var HEARTL = '#ffd7e2';
  var DROP = '#7ec8f2';
  var DROPD = '#4a9ad4';

  // ------------------------------------------------------------------ tiles
  // EXACTLY 84x42, opaque isometric diamond, corners (42,0) (84,21) (42,42) (0,21).

  function drawTile(scene, key, o) {
    var cv = document.createElement('canvas');
    cv.width = 84;
    cv.height = 42;
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    function dia() {
      ctx.beginPath();
      ctx.moveTo(42, 0);
      ctx.lineTo(84, 21);
      ctx.lineTo(42, 42);
      ctx.lineTo(0, 21);
      ctx.closePath();
    }

    // opaque base diamond
    dia();
    ctx.fillStyle = o.base;
    ctx.fill();

    ctx.save();
    dia();
    ctx.clip();

    // right half subtly darker (fake depth, light from upper left)
    ctx.fillStyle = o.shade;
    ctx.beginPath();
    ctx.moveTo(42, 0);
    ctx.lineTo(84, 21);
    ctx.lineTo(42, 42);
    ctx.closePath();
    ctx.fill();

    // thin darker strips along the two bottom edges
    ctx.fillStyle = o.edge;
    ctx.beginPath();
    ctx.moveTo(84, 21);
    ctx.lineTo(42, 42);
    ctx.lineTo(41, 39);
    ctx.lineTo(83, 18);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 21);
    ctx.lineTo(42, 42);
    ctx.lineTo(43, 39);
    ctx.lineTo(1, 18);
    ctx.closePath();
    ctx.fill();

    // speckles, deterministic, kept inside the diamond
    var rnd = lcg(o.seed);
    for (var i = 0; i < o.speckles; i++) {
      var x = 2 + Math.floor(rnd() * 80);
      var y = 2 + Math.floor(rnd() * 38);
      if (Math.abs(x - 42) / 42 + Math.abs(y - 21) / 21 <= 0.88) {
        ctx.fillStyle = rnd() < 0.55 ? o.light : o.dark;
        ctx.fillRect(x, y, 2, 2);
      }
    }

    if (o.flower) {
      // one tiny flower: white cross petals, pink center
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(30, 13, 2, 2);
      ctx.fillRect(27, 16, 2, 2);
      ctx.fillRect(33, 16, 2, 2);
      ctx.fillRect(30, 19, 2, 2);
      ctx.fillStyle = '#f282ac';
      ctx.fillRect(30, 16, 2, 2);
    }

    if (o.tufts) {
      // a couple of darker grass tufts (thin blades)
      ctx.fillStyle = o.dark;
      ctx.fillRect(23, 16, 1, 4);
      ctx.fillRect(25, 15, 1, 5);
      ctx.fillRect(27, 17, 1, 3);
      ctx.fillRect(57, 23, 1, 4);
      ctx.fillRect(59, 22, 1, 5);
      ctx.fillRect(61, 24, 1, 3);
    }

    ctx.restore();
    add(scene, key, cv);
  }

  // ------------------------------------------------------------------ Rickyto
  // 33x22 logical grid (132x88 canvas). Faces right. Feet on bottom row (21).

  function drawRicky(G, mode) {
    var legs = [6, 10, 20, 24];                       // idle
    if (mode === 'walk1') legs = [5, 11, 19, 25];     // front-back split
    else if (mode === 'walk2') legs = [7, 9, 21, 23]; // together
    var eat = mode === 'eat1' || mode === 'eat2';

    // tail (thin)
    if (mode === 'idle2' || eat) {                    // raised / wagging
      G.r(1, 8, 2, 5, BROWND);
      G.p(2, 7, BROWND);
      G.p(3, 8, BROWND);
    } else if (mode === 'walk1') {
      G.r(1, 9, 2, 5, BROWND);
      G.p(2, 8, BROWND);
    } else {
      G.r(1, 10, 2, 5, BROWND);
      G.p(2, 9, BROWND);
    }

    // long low body
    G.r(4, 11, 23, 7, OUT);
    G.r(5, 12, 21, 5, BROWN);
    G.r(5, 15, 5, 2, TAN);   // rear belly
    G.r(22, 15, 3, 1, TAN);  // chest underside

    // sweater: green with pink stripes, middle of the long body
    G.r(10, 11, 12, 6, SWG);
    G.r(10, 11, 12, 1, SWGD);  // collar
    G.r(10, 13, 12, 2, PINK);  // bold pink band
    G.r(10, 16, 12, 1, SWGD);  // hem

    // four short legs
    for (var i = 0; i < 4; i++) G.r(legs[i], 17, 2, 5, BROWND);

    if (!eat) {
      // head up, facing right
      G.r(23, 4, 8, 8, OUT);
      G.r(24, 5, 6, 6, BROWN);
      // long snout
      G.r(29, 8, 4, 4, OUT);
      G.r(29, 9, 3, 2, TAN);
      G.r(31, 7, 2, 2, NOSE);
      // big floppy ear (idle2: twitched 1px up + motion ticks)
      var ey = mode === 'idle2' ? 2 : 3;
      G.r(22, ey, 5, 9, OUT);
      G.r(23, ey + 1, 3, 7, BROWND);
      if (mode === 'idle2') {
        G.p(21, 1, BROWND);
        G.p(20, 2, BROWND);
      }
      // big cute eye with shine
      G.r(27, 6, 2, 2, EYE);
      G.p(27, 6, '#ffffff');
    } else {
      // head lowered to ground level at front-right
      G.r(23, 12, 8, 8, OUT);
      G.r(24, 13, 6, 6, BROWN);
      // ear flops down
      G.r(22, 11, 5, 9, OUT);
      G.r(23, 12, 3, 7, BROWND);
      // snout on the ground
      G.r(28, 16, 5, 5, OUT);
      if (mode === 'eat1') {
        // mouth open
        G.r(29, 16, 4, 2, TAN);   // upper jaw
        G.r(31, 15, 2, 2, NOSE);
        G.r(29, 18, 4, 1, MOUTH); // open gap
        G.p(30, 18, PINK);        // tiny tongue
        G.r(29, 19, 3, 1, BROWN); // lower jaw
      } else {
        // mouth closed on the food
        G.r(29, 16, 4, 3, TAN);
        G.r(31, 15, 2, 2, NOSE);
        G.r(29, 19, 4, 1, OUT);   // closed mouth line
      }
      // happy ^ eye
      G.p(26, 15, EYE);
      G.p(27, 14, EYE);
      G.p(28, 15, EYE);
    }
  }

  // Squatting pose: 33x23 logical grid (132x92 canvas). Feet/haunch on row 22.
  function drawSquat(G, frame) {
    // tail straight up with a little curl
    G.r(2, 6, 2, 8, BROWND);
    G.p(4, 5, BROWND);
    G.p(4, 6, BROWND);

    // body: butt lowered at the rear, chest higher at the front (arched back)
    G.r(4, 14, 13, 8, OUT);   // rear block
    G.r(14, 11, 13, 8, OUT);  // front block
    G.r(14, 17, 8, 4, OUT);   // belly connector
    G.r(5, 15, 11, 6, BROWN);
    G.r(15, 12, 10, 6, BROWN);
    G.r(15, 17, 6, 3, BROWN);

    // sweater draped over the sloped back (two blocks)
    G.r(15, 12, 6, 6, SWG);
    G.r(15, 12, 6, 1, SWGD);
    G.r(15, 14, 6, 2, PINK);
    G.r(15, 17, 6, 1, SWGD);
    G.r(10, 15, 6, 5, SWG);
    G.r(10, 16, 6, 1, PINK);
    G.r(10, 18, 6, 1, PINK);
    G.r(10, 19, 6, 1, SWGD);

    // folded rear haunch touching the ground
    G.r(5, 17, 8, 6, OUT);
    G.r(6, 18, 6, 4, BROWND);
    // straight front legs
    G.r(21, 18, 2, 5, BROWND);
    G.r(25, 18, 2, 5, BROWND);

    // head, forward and slightly low
    G.r(24, 8, 8, 8, OUT);
    G.r(25, 9, 6, 6, BROWN);
    // floppy ear
    G.r(23, 7, 5, 9, OUT);
    G.r(24, 8, 3, 7, BROWND);
    // snout
    G.r(29, 12, 4, 3, OUT);
    G.r(29, 12, 3, 2, TAN);
    G.r(31, 11, 2, 2, NOSE);

    if (frame === 1) {
      // embarrassed open eye
      G.r(27, 10, 2, 2, EYE);
      G.p(27, 10, '#ffffff');
    } else {
      // eyes closed (happy-closed arc) + trembling lines
      G.p(27, 10, EYE);
      G.p(28, 11, EYE);
      G.p(29, 10, EYE);
      G.r(6, 10, 1, 2, OUT);
      G.r(10, 9, 1, 2, OUT);
    }
    // blush on the cheek
    G.p(26, 12, BLUSH);
    G.p(27, 13, BLUSH);
  }

  // ------------------------------------------------------------------ humans
  // 25x54 logical grid (100x216 canvas). Feet on bottom row (53).

  function drawHumanWalk(G, C, swap) {
    // hair (back mass for long hair, cap for short)
    if (C.longHair) {
      G.r(7, 1, 11, 20, C.hair);
      G.r(7, 2, 2, 16, C.hairDark);
      G.r(14, 3, 2, 9, C.hairLight);
    } else {
      G.r(8, 1, 10, 3, C.hair);
      G.r(8, 3, 10, 1, C.hairDark);
      G.r(8, 4, 1, 2, C.hair);
      G.r(17, 4, 1, 2, C.hair);
    }

    // neck
    G.r(11, 12, 3, 2, SKIN);

    var lx = swap ? [9, 12] : [7, 14];

    if (C.longSweater) {
      // red pants: legs first (walk1: split / walk2: together), sweater covers the upper half
      G.r(lx[0], 32, 3, 19, C.pants);
      G.r(lx[1], 32, 3, 19, C.pants);
      G.r(lx[0] + 2, 32, 1, 19, C.pantsDark);
      G.r(lx[1], 32, 1, 19, C.pantsDark);

      // long green sweater: torso + flared skirt down to the knees (rows 14-40)
      G.r(9, 14, 7, 14, C.shirt);       // upper torso (rows 14-27)
      G.r(9, 14, 7, 1, C.shirtDark);    // collar
      G.r(7, 27, 10, 14, C.shirt);      // flared skirt, wider than waist (x7-16, rows 27-40)
      G.r(7, 27, 1, 14, C.shirtDark);   // side shading
      G.r(16, 27, 1, 14, C.shirtDark);
      G.r(7, 40, 10, 1, C.shirtDark);   // hem
    } else {
      // torso
      G.r(9, 14, 7, 15, C.shirt);
      G.r(9, 14, 7, 1, C.shirtDark);
      if (C.inner) {
        G.r(11, 14, 3, 15, C.inner);
        G.r(9, 27, 3, 2, C.shirtDark);
        G.r(13, 27, 3, 2, C.shirtDark);
      } else {
        G.r(9, 27, 7, 2, C.shirtDark);
      }

      // hips + legs (walk1: split / walk2: together)
      G.r(9, 29, 7, 3, C.pants);
      G.r(lx[0], 32, 3, 19, C.pants);
      G.r(lx[1], 32, 3, 19, C.pants);
      G.r(lx[0] + 2, 32, 1, 19, C.pantsDark);
      G.r(lx[1], 32, 1, 19, C.pantsDark);

      // white Adidas side stripe down the outer edge of each leg (full leg length)
      if (C.sideStripe) {
        G.r(lx[0], 32, 1, 19, C.sideStripe);
        G.r(lx[1] + 2, 32, 1, 19, C.sideStripe);
      }
    }

    // shoes
    var sx = swap ? [8, 12] : [6, 14];
    G.r(sx[0], 51, 4, 3, C.shoes);
    G.r(sx[0], 53, 4, 1, C.shoesDark);
    G.r(sx[1], 51, 4, 3, C.shoes);
    G.r(sx[1], 53, 4, 1, C.shoesDark);

    // arms (opposite swing per frame)
    var s = C.shortSleeve ? 2 : 0;
    if (!swap) {
      G.r(7, 15, 2, 8 - s, C.shirt);            // left sleeve (forward/down)
      G.r(7, 23 - s, 2, 3 + s, SKIN);           // left forearm + hand
      G.r(16, 14, 2, 7 - s, C.shirt);           // right sleeve (back/up)
      G.r(16, 21 - s, 2, 3, SKIN);              // right hand
    } else {
      G.r(7, 14, 2, 7 - s, C.shirt);
      G.r(7, 21 - s, 2, 3, SKIN);
      G.r(16, 15, 2, 8 - s, C.shirt);
      G.r(16, 23 - s, 2, 3 + s, SKIN);
    }

    // face
    G.r(9, 4, 8, 8, SKIN);
    G.r(10, 11, 6, 1, SKIND);
    if (C.longHair) {
      G.r(9, 4, 8, 2, C.hair);   // bangs
      G.r(8, 5, 1, 12, C.hair);  // side strands
      G.r(17, 5, 1, 12, C.hair);
    } else {
      G.r(9, 4, 8, 1, C.hair);   // short fringe
      G.p(8, 8, SKIN);           // ears
      G.p(17, 8, SKIN);
    }

    if (C.glasses) {
      // thin green glasses: two square lens frames + bridge + temples
      G.r(10, 6, 3, 1, C.glasses);
      G.r(10, 8, 3, 1, C.glasses);
      G.p(10, 7, C.glasses);
      G.p(12, 7, C.glasses);
      G.r(13, 6, 3, 1, C.glasses);
      G.r(13, 8, 3, 1, C.glasses);
      G.p(13, 7, C.glasses);
      G.p(15, 7, C.glasses);
      G.p(9, 7, C.glasses);
      G.p(16, 7, C.glasses);
      G.p(11, 7, EYE);
      G.p(14, 7, EYE);
    } else {
      G.p(11, 7, EYE);
      G.p(14, 7, EYE);
      G.p(11, 6, C.hairDark); // eyebrows
      G.p(14, 6, C.hairDark);
    }

    // friendly smile + blush
    G.p(11, 9, SMILE);
    G.p(12, 10, SMILE);
    G.p(13, 10, SMILE);
    G.p(14, 9, SMILE);
    G.p(10, 9, BLUSH2);
    G.p(15, 9, BLUSH2);
  }

  function drawHumanClean(G, C) {
    // crouched low, one arm reaching to the ground with a small bag
    if (C.longHair) {
      G.r(8, 21, 10, 17, C.hair);
      G.r(8, 22, 2, 14, C.hairDark);
      G.r(14, 23, 2, 9, C.hairLight);
    } else {
      G.r(8, 21, 10, 3, C.hair);
      G.r(8, 23, 10, 1, C.hairDark);
      G.r(8, 24, 1, 2, C.hair);
      G.r(17, 24, 1, 2, C.hair);
    }

    // neck (leaning, lower than standing)
    G.r(11, 32, 3, 2, SKIN);

    if (C.longSweater) {
      // red pants: folded legs first, sweater covers the upper half
      G.r(9, 43, 7, 7, C.pants);
      G.r(8, 44, 2, 4, C.pants);  // knee bump
      G.r(9, 49, 7, 1, C.pantsDark);

      // long green sweater: torso + flared skirt over the folded legs to the knees
      G.r(9, 34, 7, 5, C.shirt);        // upper torso (rows 34-38)
      G.r(9, 34, 7, 1, C.shirtDark);    // collar
      G.r(8, 38, 10, 9, C.shirt);       // flared skirt, wider than waist (x8-17, rows 38-46)
      G.r(8, 38, 1, 9, C.shirtDark);    // side shading
      G.r(17, 38, 1, 9, C.shirtDark);
      G.r(8, 46, 10, 1, C.shirtDark);   // hem
    } else {
      // torso
      G.r(9, 34, 7, 9, C.shirt);
      G.r(9, 34, 7, 1, C.shirtDark);
      if (C.inner) {
        G.r(11, 34, 3, 9, C.inner);
        G.r(9, 41, 3, 2, C.shirtDark);
        G.r(13, 41, 3, 2, C.shirtDark);
      } else {
        G.r(9, 41, 7, 2, C.shirtDark);
      }

      // folded legs
      G.r(9, 43, 7, 7, C.pants);
      G.r(8, 44, 2, 4, C.pants);  // knee bump
      G.r(9, 49, 7, 1, C.pantsDark);

      // white Adidas side stripe down the folded legs
      if (C.sideStripe) {
        G.r(9, 43, 1, 7, C.sideStripe);
        G.r(15, 43, 1, 7, C.sideStripe);
      }
    }

    // shoes flat on the ground
    G.r(7, 50, 5, 4, C.shoes);
    G.r(7, 53, 5, 1, C.shoesDark);
    G.r(13, 50, 5, 4, C.shoes);
    G.r(13, 53, 5, 1, C.shoesDark);

    // reaching arm (right, to the ground) + small bag
    if (C.shortSleeve) {
      G.r(16, 35, 2, 4, C.shirt);
      G.r(16, 39, 2, 3, SKIN);
    } else {
      G.r(16, 35, 2, 7, C.shirt);
    }
    G.r(17, 42, 2, 5, SKIN);   // forearm
    G.r(18, 47, 2, 3, SKIN);   // hand
    G.r(18, 50, 5, 4, BAG);    // little bag on the ground
    G.p(20, 49, BAGD);         // tied top
    G.r(18, 53, 5, 1, BAGD);

    // resting arm (left, toward the knee)
    if (C.shortSleeve) {
      G.r(7, 35, 2, 4, C.shirt);
      G.r(7, 39, 2, 8, SKIN);
    } else {
      G.r(7, 35, 2, 6, C.shirt);
      G.r(7, 41, 2, 6, SKIN);
    }

    // face
    G.r(9, 24, 8, 8, SKIN);
    G.r(10, 31, 6, 1, SKIND);
    if (C.longHair) {
      G.r(9, 24, 8, 2, C.hair);
      G.r(8, 25, 1, 9, C.hair);
      G.r(17, 25, 1, 9, C.hair);
    } else {
      G.r(9, 24, 8, 1, C.hair);
      G.p(8, 28, SKIN);
      G.p(17, 28, SKIN);
    }

    if (C.glasses) {
      G.r(10, 26, 3, 1, C.glasses);
      G.r(10, 28, 3, 1, C.glasses);
      G.p(10, 27, C.glasses);
      G.p(12, 27, C.glasses);
      G.r(13, 26, 3, 1, C.glasses);
      G.r(13, 28, 3, 1, C.glasses);
      G.p(13, 27, C.glasses);
      G.p(15, 27, C.glasses);
      G.p(9, 27, C.glasses);
      G.p(16, 27, C.glasses);
      G.p(11, 27, EYE);
      G.p(14, 27, EYE);
    } else {
      G.p(11, 27, EYE);
      G.p(14, 27, EYE);
      G.p(11, 26, C.hairDark);
      G.p(14, 26, C.hairDark);
    }

    // friendly smile + blush
    G.p(11, 29, SMILE);
    G.p(12, 30, SMILE);
    G.p(13, 30, SMILE);
    G.p(14, 29, SMILE);
    G.p(10, 29, BLUSH2);
    G.p(15, 29, BLUSH2);
  }

  // ------------------------------------------------------------------ decorations

  // 65x50 logical grid (260x200 canvas)
  function drawCabin(G) {
    var y, k;

    // log walls (alternating logs with dark separator lines)
    for (y = 25; y <= 43; y++) {
      var c = (y % 3 === 0) ? LOGLINE : (y % 2 ? LOG1 : LOG2);
      G.r(10, y, 45, 1, c);
      if (y % 3 !== 0) {
        G.r(10, y, 2, 1, LOGLINE);  // log end caps
        G.r(52, y, 2, 1, LOGLINE);
      }
    }

    // right side wall (slight isometric hint)
    G.r(54, 27, 4, 15, LOGSIDE);
    G.r(54, 25, 2, 2, LOGSIDE);
    for (y = 30; y <= 39; y += 3) G.r(54, y, 4, 1, '#5a3a1e');

    // green trapezoid roof with shingle lines
    for (k = 0; k <= 12; k++) {
      var x0 = Math.round(24 - 1.5 * k);
      var x1 = Math.round(40 + 1.5 * k);
      G.r(x0, 10 + k, x1 - x0 + 1, 1, (k % 3 === 2) ? ROOFD : ROOF);
      G.p(x0, 10 + k, ROOFE);
      G.p(x1, 10 + k, ROOFE);
    }
    // eaves
    G.r(6, 23, 53, 1, ROOFD);
    G.r(7, 24, 51, 1, ROOFE);

    // chimney (over the roof)
    G.r(47, 3, 6, 14, STONE);
    G.r(46, 2, 8, 2, STONED);
    G.p(48, 6, STONED);
    G.p(50, 10, STONED);
    G.p(49, 13, STONED);

    // door
    G.r(16, 28, 12, 1, OUT);      // lintel
    G.r(17, 29, 10, 15, OUT);
    G.r(18, 30, 8, 13, DOOR);
    G.r(20, 30, 1, 13, DOORD);    // planks
    G.r(23, 30, 1, 13, DOORD);
    G.p(24, 36, '#f1c40f');       // knob

    // warm window with green shutters
    G.r(31, 29, 2, 9, ROOF);      // shutters
    G.r(48, 29, 2, 9, ROOF);
    G.r(33, 28, 15, 11, FRAME);
    G.r(34, 29, 13, 9, WIN);
    G.r(35, 30, 3, 2, WINL);      // warm glow
    G.r(39, 29, 2, 9, FRAME);     // mullions
    G.r(34, 33, 13, 2, FRAME);

    // stone base + door step
    G.r(8, 44, 48, 4, STONE);
    G.r(8, 44, 48, 1, STONEL);
    G.r(8, 47, 48, 1, STONED);
    G.p(14, 45, STONED);
    G.p(20, 46, STONED);
    G.p(26, 45, STONED);
    G.p(32, 46, STONED);
    G.p(38, 45, STONED);
    G.p(44, 46, STONED);
    G.p(50, 45, STONED);
    G.r(18, 44, 8, 2, STONEL);
  }

  // 30x43 logical grid (120x172 canvas)
  function drawTree(G) {
    // trunk first so the canopy overlaps its top
    G.r(13, 29, 4, 14, TRUNK);
    G.r(13, 29, 1, 14, TRUNKD);
    G.p(12, 41, TRUNKD);
    G.p(17, 41, TRUNKD);

    // fluffy canopy: overlapping rounded bands, dark outline then fill
    G.r(8, 4, 14, 6, LEAFO);
    G.r(4, 9, 22, 7, LEAFO);
    G.r(1, 15, 28, 11, LEAFO);
    G.r(4, 25, 22, 7, LEAFO);
    G.r(9, 5, 12, 4, LEAF);
    G.r(5, 10, 20, 5, LEAF);
    G.r(2, 16, 26, 9, LEAF);
    G.r(5, 26, 20, 4, LEAF);

    // light fluff highlights
    G.r(10, 6, 3, 2, LEAFL);
    G.r(17, 5, 2, 2, LEAFL);
    G.r(6, 11, 3, 2, LEAFL);
    G.r(21, 12, 2, 2, LEAFL);
    G.r(4, 17, 2, 2, LEAFL);
    G.r(23, 18, 3, 2, LEAFL);
    G.r(9, 20, 2, 2, LEAFL);
    G.r(16, 22, 2, 2, LEAFL);

    // dark underside accents
    G.r(8, 29, 4, 1, LEAFD);
    G.r(18, 29, 4, 1, LEAFD);
  }

  // 23x16 logical grid (92x64 canvas)
  function drawBush(G) {
    G.r(6, 4, 11, 5, LEAFO);
    G.r(2, 7, 19, 6, LEAFO);
    G.r(1, 12, 21, 4, LEAFO);
    G.r(7, 5, 9, 3, LEAF);
    G.r(3, 8, 17, 4, LEAF);
    G.r(2, 13, 19, 2, LEAF);
    G.r(8, 5, 3, 2, LEAFL);
    G.r(13, 8, 2, 2, LEAFL);
    G.r(5, 10, 2, 2, LEAFL);
    G.r(15, 13, 4, 1, LEAFD);
  }

  // 12x9 logical grid (48x36 canvas): patch of 3 flowers (pink / white / yellow)
  function drawFlowers(G) {
    // sparse grass along the bottom
    G.p(1, 8, LEAF);
    G.p(3, 8, LEAF);
    G.p(5, 8, LEAF);
    G.p(7, 8, LEAF);
    G.p(10, 8, LEAF);
    G.p(0, 7, LEAFD);
    G.p(4, 7, LEAFD);
    G.p(11, 7, LEAFD);

    // flower 1: pink petals, pale center
    G.p(2, 6, LEAFD);
    G.p(2, 7, LEAFD);
    G.p(2, 3, PINK);
    G.p(2, 5, PINK);
    G.p(1, 4, PINK);
    G.p(3, 4, PINK);
    G.p(2, 4, '#fff3b0');

    // flower 2: white petals, yellow center (taller)
    G.p(6, 4, LEAFD);
    G.p(6, 5, LEAFD);
    G.p(6, 6, LEAFD);
    G.p(6, 7, LEAFD);
    G.p(5, 5, LEAF);   // little leaf on the stem
    G.p(6, 1, '#ffffff');
    G.p(6, 3, '#ffffff');
    G.p(5, 2, '#ffffff');
    G.p(7, 2, '#ffffff');
    G.p(6, 2, '#f1c40f');

    // flower 3: yellow petals, orange center
    G.p(9, 6, LEAFD);
    G.p(9, 7, LEAFD);
    G.p(10, 6, LEAF);  // little leaf
    G.p(9, 3, SPARK);
    G.p(9, 5, SPARK);
    G.p(8, 4, SPARK);
    G.p(10, 4, SPARK);
    G.p(9, 4, '#e8912a');
  }

  // ------------------------------------------------------------------ items

  // 16x16 logical grid (64x64 canvas): cooked drumstick
  function drawChicken(G) {
    // Diagonal drumstick: round meat at the lower-left, bone pointing to the
    // upper-right corner with the classic double knob.

    // bone knobs (perpendicular pair at the tip) + thick diagonal shaft
    G.r(10, 0, 3, 3, BONE);
    G.c(10, 0); G.c(12, 0); G.c(10, 2); G.c(12, 2);
    G.r(13, 2, 3, 3, BONE);
    G.c(13, 2); G.c(15, 2); G.c(13, 4); G.c(15, 4);
    G.r(11, 1, 3, 3, BONE);
    G.r(10, 3, 2, 2, BONE);
    G.r(9, 4, 2, 2, BONE);

    // round meat blob: crisp dark outline, flat golden fill (drawn after the
    // bone so the rim wraps around the bone base)
    for (var y = 3; y < 16; y++) {
      for (var x = 0; x < 13; x++) {
        var d = Math.sqrt((x - 5.5) * (x - 5.5) + (y - 9.5) * (y - 9.5));
        if (d <= 5.6) G.p(x, y, d <= 4.55 ? MEAT : OUT);
      }
    }
    // slight bulge where the meat meets the bone
    G.p(8, 5, MEAT);
    G.p(9, 5, OUT);
    G.p(8, 4, OUT);

    // shading: light crescent top-left, roasted shade bottom-right
    G.r(3, 7, 3, 2, MEATL);
    G.r(2, 9, 2, 2, MEATL);
    G.p(4, 6, MEATL);
    G.r(6, 12, 3, 1, MEATD);
    G.r(8, 10, 1, 2, MEATD);
    G.p(5, 13, MEATD);
  }

  // 11x9 logical grid (44x36 canvas): cartoon poop swirl
  function drawPoop(G) {
    // bottom coil
    G.r(1, 5, 9, 4, POOPD);
    G.r(2, 6, 7, 2, POOP);
    // middle coil
    G.r(3, 2, 6, 3, POOPD);
    G.r(4, 3, 4, 1, POOP);
    // swirl tip
    G.p(6, 0, POOP);
    G.p(5, 1, POOP);
    G.p(6, 1, POOPD);
    G.p(7, 1, POOPD);
    // tiny highlights
    G.p(3, 6, POOPL);
    G.p(4, 3, POOPL);
  }

  // 16x8 logical grid (64x32 canvas): shiny flat puddle
  function drawPee(G) {
    G.ctx.globalAlpha = 0.92;
    // irregular ellipse, darker rim
    G.r(5, 2, 6, 1, PEED);
    G.r(2, 3, 12, 1, PEED);
    G.r(1, 4, 14, 1, PEED);
    G.r(3, 5, 11, 1, PEED);
    G.r(6, 6, 4, 1, PEED);
    // yellow body
    G.r(4, 3, 8, 1, PEE);
    G.r(2, 4, 12, 1, PEE);
    G.r(4, 5, 8, 1, PEE);
    // lighter highlight streak
    G.r(4, 3, 4, 1, PEEL);
    G.p(8, 4, PEEL);
    G.ctx.globalAlpha = 1;
  }

  // 7x7 logical grid (28x28 canvas): 4-point star
  function drawSparkle(G) {
    G.p(3, 0, SPARK);
    G.p(3, 1, SPARK);
    G.r(2, 2, 3, 1, SPARK);
    G.r(1, 3, 5, 1, SPARK);
    G.r(2, 4, 3, 1, SPARK);
    G.p(3, 5, SPARK);
    G.p(3, 6, SPARK);
    // white core
    G.p(3, 2, '#ffffff');
    G.p(2, 3, '#ffffff');
    G.p(3, 3, '#ffffff');
    G.p(4, 3, '#ffffff');
    G.p(3, 4, '#ffffff');
  }

  // 8x8 logical grid (32x32 canvas)
  function drawHeart(G) {
    // darker outline pass
    G.p(1, 0, HEARTD);
    G.p(2, 0, HEARTD);
    G.p(5, 0, HEARTD);
    G.p(6, 0, HEARTD);
    G.r(0, 1, 4, 1, HEARTD);
    G.r(4, 1, 4, 1, HEARTD);
    G.r(0, 2, 8, 1, HEARTD);
    G.r(0, 3, 8, 1, HEARTD);
    G.r(1, 4, 6, 1, HEARTD);
    G.r(2, 5, 4, 1, HEARTD);
    G.r(3, 6, 2, 1, HEARTD);
    // pink fill
    G.p(1, 1, HEART);
    G.p(2, 1, HEART);
    G.p(5, 1, HEART);
    G.p(6, 1, HEART);
    G.r(1, 2, 6, 1, HEART);
    G.r(1, 3, 6, 1, HEART);
    G.r(2, 4, 4, 1, HEART);
    G.r(3, 5, 2, 1, HEART);
    // highlight pixels
    G.p(1, 2, HEARTL);
    G.p(2, 2, HEARTL);
  }

  // 5x6 logical grid (20x24 canvas): sweat/pee drop
  function drawDrop(G) {
    G.p(2, 0, DROPD);
    G.r(1, 1, 3, 1, DROPD);
    G.r(0, 2, 5, 1, DROPD);
    G.r(0, 3, 5, 1, DROPD);
    G.r(0, 4, 5, 1, DROPD);
    G.r(1, 5, 3, 1, DROPD);
    G.p(2, 1, DROP);
    G.r(1, 2, 3, 1, DROP);
    G.r(1, 3, 3, 1, DROP);
    G.r(1, 4, 3, 1, DROP);
    G.p(2, 5, DROP);
    G.p(1, 3, '#ffffff'); // white highlight
  }

  // 64x24 raw canvas: soft dark ellipse (not pixel-grid)
  function drawShadow() {
    var cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 24;
    var ctx = cv.getContext('2d');
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(32, 12, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return cv;
  }

  // ------------------------------------------------------------------ master

  window.createGameTextures = function (scene) {
    if (!scene || !scene.textures) return;
    if (scene.textures.exists('tile-grass-1')) return; // idempotent

    // ground tiles (EXACT 84x42)
    drawTile(scene, 'tile-grass-1', {
      base: '#5cb548', shade: '#58ae45', edge: '#469038',
      light: '#7ed163', dark: '#4f9e3e', seed: 11, speckles: 14
    });
    drawTile(scene, 'tile-grass-2', {
      base: '#5cb548', shade: '#58ae45', edge: '#469038',
      light: '#7ed163', dark: '#4f9e3e', seed: 37, speckles: 12, flower: true
    });
    drawTile(scene, 'tile-grass-3', {
      base: '#58af45', shade: '#54a742', edge: '#438a35',
      light: '#74c858', dark: '#4a9739', seed: 73, speckles: 10, tufts: true
    });

    // decorations
    add(scene, 'cabin', T(65, 50, drawCabin));
    add(scene, 'tree', T(30, 43, drawTree));
    add(scene, 'bush', T(23, 16, drawBush));
    add(scene, 'flowers', T(12, 9, drawFlowers));

    // Rickyto (brown dachshund in a green + pink striped sweater)
    add(scene, 'rickyto-idle-1', T(33, 22, function (G) { drawRicky(G, 'idle1'); }));
    add(scene, 'rickyto-idle-2', T(33, 22, function (G) { drawRicky(G, 'idle2'); }));
    add(scene, 'rickyto-walk-1', T(33, 22, function (G) { drawRicky(G, 'walk1'); }));
    add(scene, 'rickyto-walk-2', T(33, 22, function (G) { drawRicky(G, 'walk2'); }));
    add(scene, 'rickyto-eat-1', T(33, 22, function (G) { drawRicky(G, 'eat1'); }));
    add(scene, 'rickyto-eat-2', T(33, 22, function (G) { drawRicky(G, 'eat2'); }));
    add(scene, 'rickyto-squat-1', T(33, 23, function (G) { drawSquat(G, 1); }));
    add(scene, 'rickyto-squat-2', T(33, 23, function (G) { drawSquat(G, 2); }));

    // Iri (mom): long brown hair, thin green glasses, long green sweater to the knees, red pants
    add(scene, 'iri-walk-1', T(25, 54, function (G) { drawHumanWalk(G, IRI, false); }));
    add(scene, 'iri-walk-2', T(25, 54, function (G) { drawHumanWalk(G, IRI, true); }));
    add(scene, 'iri-clean', T(25, 54, function (G) { drawHumanClean(G, IRI); }));

    // Santi (dad): short dark-blonde hair, no beard, black t-shirt, black Adidas track pants, white sneakers
    add(scene, 'santi-walk-1', T(25, 54, function (G) { drawHumanWalk(G, SANTI, false); }));
    add(scene, 'santi-walk-2', T(25, 54, function (G) { drawHumanWalk(G, SANTI, true); }));
    add(scene, 'santi-clean', T(25, 54, function (G) { drawHumanClean(G, SANTI); }));

    // items
    add(scene, 'chicken', T(16, 16, drawChicken));
    add(scene, 'poop', T(11, 9, drawPoop));
    add(scene, 'pee', T(16, 8, drawPee));
    add(scene, 'sparkle', T(7, 7, drawSparkle));
    add(scene, 'heart', T(8, 8, drawHeart));
    add(scene, 'drop', T(5, 6, drawDrop));
    add(scene, 'shadow', drawShadow());
  };
})();
