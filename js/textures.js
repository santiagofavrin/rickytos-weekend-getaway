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
  var SCLERA = '#f2ede2';     // soft eye white (the shine pixel stays pure white)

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
      // big floppy ear: starts at the top of the head (row 4) and hangs well
      // below the jaw (idle2: flicked 1px outward + motion ticks)
      var ex = mode === 'idle2' ? 21 : 22;
      G.r(ex, 4, 6, 11, OUT);
      G.r(ex + 1, 5, 4, 9, BROWND);
      if (mode === 'idle2') {
        G.p(19, 5, BROWND);
        G.p(20, 4, BROWND);
      }
      // big glossy puppy eye: pure-white shine top-left, soft-white sclera
      // under it, dark pupil filling the right column (gazing at the snout).
      // The eye stays open on idle2 too: at the 450ms idle frame alternation
      // a closed-eye twitch frame would read as constant blinking.
      G.p(27, 6, '#ffffff');
      G.p(27, 7, SCLERA);
      G.p(28, 6, EYE);
      G.p(28, 7, EYE);
      // mouth line under the nose; walk frames smile (upturned back corner)
      G.p(30, 10, MOUTH);
      G.p(31, 10, MOUTH);
      if (mode === 'walk1' || mode === 'walk2') G.p(29, 9, MOUTH);
      // single blush pixel with a fur gap below the eye (two stacked pixels
      // touching the eye read as a tear streak)
      G.p(28, 9, BLUSH);
    } else {
      // head lowered to ground level at front-right
      G.r(23, 12, 8, 8, OUT);
      G.r(24, 13, 6, 6, BROWN);
      // ear flops down from the top of the lowered head (row 12), hanging
      // well below the jaw, nearly to the ground
      G.r(22, 12, 6, 10, OUT);
      G.r(23, 13, 4, 8, BROWND);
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
        // mouth closed on the food, tongue tip poking out mid-chew
        G.r(29, 16, 4, 3, TAN);
        G.r(31, 15, 2, 2, NOSE);
        G.r(29, 19, 4, 1, OUT);   // closed mouth line
        G.p(31, 19, PINK);        // little tongue tip
      }
      // closed happy eye: little 2px 'n' arc on the visible cheek
      G.p(28, 14, EYE);
      G.p(28, 15, EYE);
      G.p(29, 14, EYE);
    }
  }

  // Peeing pose: 33x23 logical grid (132x92 canvas). Feet/stream on row 22.
  // Standing on three legs, visible hind leg (rear = left) lifted up and out.
  function drawPeePose(G, frame) {
    var up = frame === 2 ? 1 : 0;   // frame 2: leg + stream 1px higher

    // tail up
    G.r(1, 8, 2, 5, BROWND);
    G.p(2, 7, BROWND);
    G.p(3, 8, BROWND);

    // long body with a slight forward lean (rear a touch lower)
    G.r(4, 12, 12, 6, OUT);   // rear block
    G.r(14, 11, 13, 7, OUT);  // front block
    G.r(5, 13, 10, 4, BROWN);
    G.r(15, 12, 11, 5, BROWN);
    G.r(5, 15, 4, 2, TAN);    // rear belly
    G.r(22, 15, 3, 1, TAN);   // chest underside

    // sweater draped over the slope (green + pink band)
    G.r(10, 12, 12, 5, SWG);
    G.r(14, 11, 8, 1, SWGD);  // collar along the raised front edge
    G.r(10, 13, 12, 2, PINK);
    G.r(10, 16, 12, 1, SWGD); // hem

    // three planted legs (feet on row 22)
    G.r(7, 18, 2, 5, BROWND); // rear support
    G.r(20, 18, 2, 5, BROWND);
    G.r(24, 18, 2, 5, BROWND);

    // visible hind leg lifted up and out (frame 2: 1px higher)
    G.r(2, 16 - up, 5, 2, BROWND);  // thigh out
    G.r(2, 18 - up, 2, 2, BROWND);  // shin in the air

    // head up, facing right
    G.r(23, 4, 8, 8, OUT);
    G.r(24, 5, 6, 6, BROWN);
    G.r(29, 8, 4, 4, OUT);
    G.r(29, 9, 3, 2, TAN);
    G.r(31, 7, 2, 2, NOSE);
    // big floppy ear: starts at the top of the head, hangs below the jaw
    G.r(22, 4, 6, 11, OUT);
    G.r(23, 5, 4, 9, BROWND);
    // half-lidded focused face: fur-colored lid over the top row of the eye,
    // soft-white sclera + dark pupil peeking below, flat mouth, cheek blush
    G.p(27, 6, BROWN);        // lid over the upper half of the eye
    G.p(28, 6, BROWN);
    G.p(27, 7, SCLERA);
    G.p(28, 7, EYE);          // pupil
    G.p(30, 10, MOUTH);       // flat mouth under the nose
    G.p(31, 10, MOUTH);
    G.p(28, 9, BLUSH);        // single blush pixel, fur gap below the eye

    // little light-yellow stream arcing down-left to the ground behind him
    G.p(4, 18 - up, PEEL);
    G.p(3, 20 - up, PEE);
    G.p(2, 22 - up, PEE);
  }

  // Sitting pose: 33x24 logical grid (132x96 canvas). Butt/feet/tail on row 23.
  // Haunches on the ground, front legs straight, chest up, head high. No poop.
  function drawSitPose(G, frame) {
    // tail resting on the ground behind him
    G.r(1, 22, 4, 2, BROWND);
    G.p(0, 23, BROWND);

    // seated body: haunch on the floor, back stepping up to a vertical chest
    G.r(4, 15, 10, 9, OUT);   // haunch (butt on the floor)
    G.r(10, 13, 9, 11, OUT);  // mid back
    G.r(16, 10, 9, 14, OUT);  // chest / shoulders
    G.c(4, 15);               // rounded butt corner
    G.r(5, 16, 8, 7, BROWN);
    G.r(11, 14, 7, 9, BROWN);
    G.r(17, 11, 7, 12, BROWN);

    // little rear paw peeking out in front of the haunch
    G.r(12, 22, 4, 2, BROWND);

    // sweater wrapped on the seated body (green + pink stripe)
    G.r(11, 14, 12, 6, SWG);
    G.r(17, 11, 6, 3, SWG);   // shoulder part
    G.r(17, 11, 6, 1, SWGD);  // collar
    G.r(11, 16, 12, 2, PINK); // pink band
    G.r(11, 19, 12, 1, SWGD); // hem

    // front legs straight and vertical, feet on the ground
    G.r(19, 20, 2, 4, BROWND);
    G.r(22, 20, 2, 4, BROWND);

    // head high, facing right
    G.r(21, 2, 8, 8, OUT);
    G.r(22, 3, 6, 6, BROWN);
    G.r(26, 6, 5, 4, OUT);    // snout
    G.r(27, 7, 3, 2, TAN);
    G.r(29, 5, 2, 2, NOSE);
    // big floppy ear: starts at the top of the head, hangs below the jaw
    G.r(20, 2, 6, 11, OUT);
    G.r(21, 3, 4, 9, BROWND);

    if (frame === 1) {
      // concentrating: half-lidded eye (lid over the top row, sclera + pupil
      // peeking below), tiny angled brow dipping toward the snout, flat mouth
      G.p(26, 4, BROWN);        // lid
      G.p(27, 4, BROWN);
      G.p(26, 5, SCLERA);
      G.p(27, 5, EYE);          // pupil
      G.p(26, 3, BROWND);       // angled brow...
      G.p(27, 4, BROWND);       // ...pressing down onto the lid
      G.p(28, 8, MOUTH);        // flat mouth under the nose
      G.p(29, 8, MOUTH);
    } else {
      // happy effort: eyes closed in a little 'n' arc, cheek blush, a small
      // content mouth, and the tiny sweat drop flying off the ear
      G.p(26, 4, EYE);
      G.p(26, 5, EYE);
      G.p(27, 4, EYE);
      G.p(27, 8, BLUSH);
      G.p(28, 8, MOUTH);
      G.p(29, 8, MOUTH);
      G.p(19, 1, DROP);
      G.p(19, 2, DROPD);
    }
  }

  // ------------------------------------------------------------------ humans
  // 25x43 logical grid (100x172 canvas). Feet on bottom row (42).

  function drawHumanWalk(G, C, swap) {
    // hair (back mass for long hair, cap for short)
    if (C.longHair) {
      G.r(6, 1, 13, 18, C.hair);
      G.r(6, 2, 2, 15, C.hairDark);
      G.r(15, 3, 2, 9, C.hairLight);
    } else {
      G.r(7, 1, 11, 3, C.hair);
      G.r(7, 3, 11, 1, C.hairDark);
      G.r(7, 4, 1, 2, C.hair);
      G.r(17, 4, 1, 2, C.hair);
    }

    // neck
    G.r(11, 12, 3, 2, SKIN);

    var lx = swap ? [8, 12] : [6, 15];

    if (C.longSweater) {
      // red pants: legs first (walk1: split / walk2: together), sweater covers the upper half
      G.r(lx[0], 31, 4, 9, C.pants);
      G.r(lx[1], 31, 4, 9, C.pants);
      G.r(lx[0] + 3, 31, 1, 9, C.pantsDark);
      G.r(lx[1], 31, 1, 9, C.pantsDark);

      // long green sweater: torso + flared skirt down to the knees (rows 14-35)
      G.r(7, 14, 11, 12, C.shirt);      // upper torso (rows 14-25)
      G.r(7, 14, 11, 1, C.shirtDark);   // collar
      G.r(6, 25, 13, 11, C.shirt);      // flared skirt, wider than waist (x6-18, rows 25-35)
      G.r(6, 25, 1, 11, C.shirtDark);   // side shading
      G.r(18, 25, 1, 11, C.shirtDark);
      G.r(6, 35, 13, 1, C.shirtDark);   // hem
    } else {
      // torso
      G.r(7, 14, 11, 13, C.shirt);
      G.r(7, 14, 11, 1, C.shirtDark);
      if (C.inner) {
        G.r(11, 14, 3, 13, C.inner);
        G.r(7, 25, 4, 2, C.shirtDark);
        G.r(14, 25, 4, 2, C.shirtDark);
      } else {
        G.r(7, 25, 11, 2, C.shirtDark);
      }

      // hips + legs (walk1: split / walk2: together)
      G.r(7, 27, 11, 5, C.pants);
      G.r(lx[0], 31, 4, 9, C.pants);
      G.r(lx[1], 31, 4, 9, C.pants);
      G.r(lx[0] + 3, 31, 1, 9, C.pantsDark);
      G.r(lx[1], 31, 1, 9, C.pantsDark);

      // white Adidas side stripe down the outer edge of each leg
      if (C.sideStripe) {
        G.r(lx[0], 31, 1, 9, C.sideStripe);
        G.r(lx[1] + 3, 31, 1, 9, C.sideStripe);
      }
    }

    // shoes
    var sx = swap ? [7, 12] : [5, 15];
    G.r(sx[0], 40, 5, 3, C.shoes);
    G.r(sx[0], 42, 5, 1, C.shoesDark);
    G.r(sx[1], 40, 5, 3, C.shoes);
    G.r(sx[1], 42, 5, 1, C.shoesDark);

    // arms (opposite swing per frame)
    var s = C.shortSleeve ? 2 : 0;
    if (!swap) {
      G.r(5, 15, 2, 6 - s, C.shirt);            // left sleeve (forward/down)
      G.r(5, 21 - s, 2, 3 + s, SKIN);           // left forearm + hand
      G.r(18, 14, 2, 5 - s, C.shirt);           // right sleeve (back/up)
      G.r(18, 19 - s, 2, 3, SKIN);              // right hand
    } else {
      G.r(5, 14, 2, 5 - s, C.shirt);
      G.r(5, 19 - s, 2, 3, SKIN);
      G.r(18, 15, 2, 6 - s, C.shirt);
      G.r(18, 21 - s, 2, 3 + s, SKIN);
    }

    // face
    G.r(8, 4, 9, 9, SKIN);
    G.r(9, 12, 7, 1, SKIND);
    if (C.longHair) {
      G.r(8, 4, 9, 2, C.hair);   // bangs
      G.r(7, 5, 1, 11, C.hair);  // side strands
      G.r(17, 5, 1, 11, C.hair);
    } else {
      G.r(8, 4, 9, 1, C.hair);   // short fringe
      G.p(7, 8, SKIN);           // ears
      G.p(17, 8, SKIN);
    }

    if (C.glasses) {
      // signature green glasses: two rectangular 1px-thick frames (4x4 each)
      // joined by a 1px bridge, every lens holding a real glossy eye
      G.r(8, 6, 4, 1, C.glasses);            // left lens frame
      G.r(8, 9, 4, 1, C.glasses);
      G.r(8, 7, 1, 2, C.glasses);
      G.r(11, 7, 1, 2, C.glasses);
      G.r(13, 6, 4, 1, C.glasses);           // right lens frame
      G.r(13, 9, 4, 1, C.glasses);
      G.r(13, 7, 1, 2, C.glasses);
      G.r(16, 7, 1, 2, C.glasses);
      G.p(12, 7, C.glasses);                 // 1px bridge
      // eyes inside the lenses: shine + sclera on the outer column, dark
      // pupil filling the inner column (gazing toward the nose)
      G.p(9, 7, '#ffffff');
      G.p(9, 8, SCLERA);
      G.p(10, 7, EYE);
      G.p(10, 8, EYE);
      G.p(15, 7, '#ffffff');
      G.p(15, 8, SCLERA);
      G.p(14, 7, EYE);
      G.p(14, 8, EYE);
    } else {
      // glossy cartoon eyes: shine + sclera on the outer column, dark pupil
      // filling the inner column, short brown brows 1px above
      G.p(9, 7, '#ffffff');
      G.p(9, 8, SCLERA);
      G.p(10, 7, EYE);
      G.p(10, 8, EYE);
      G.p(15, 7, '#ffffff');
      G.p(15, 8, SCLERA);
      G.p(14, 7, EYE);
      G.p(14, 8, EYE);
      G.p(9, 6, C.hairDark);  // eyebrows
      G.p(10, 6, C.hairDark);
      G.p(14, 6, C.hairDark);
      G.p(15, 6, C.hairDark);
    }

    // friendly smile + blush
    G.p(11, 10, SMILE);
    G.p(12, 11, SMILE);
    G.p(13, 10, SMILE);
    G.p(9, 10, BLUSH2);
    G.p(15, 10, BLUSH2);
  }

  function drawHumanClean(G, C) {
    // crouched low, one arm reaching to the ground with a small bag
    if (C.longHair) {
      G.r(6, 7, 13, 17, C.hair);
      G.r(6, 8, 2, 14, C.hairDark);
      G.r(15, 9, 2, 9, C.hairLight);
    } else {
      G.r(7, 7, 11, 3, C.hair);
      G.r(7, 9, 11, 1, C.hairDark);
      G.r(7, 10, 1, 2, C.hair);
      G.r(17, 10, 1, 2, C.hair);
    }

    // neck (leaning, lower than standing)
    G.r(11, 19, 3, 2, SKIN);

    if (C.longSweater) {
      // red pants: folded legs first, sweater covers the upper half
      G.r(7, 32, 11, 7, C.pants);
      G.r(6, 33, 2, 4, C.pants);  // knee bump
      G.r(7, 38, 11, 1, C.pantsDark);

      // long green sweater: torso + flared skirt over the folded legs to the knees
      G.r(7, 21, 11, 5, C.shirt);       // upper torso (rows 21-25)
      G.r(7, 21, 11, 1, C.shirtDark);   // collar
      G.r(6, 25, 13, 11, C.shirt);      // flared skirt, wider than waist (x6-18, rows 25-35)
      G.r(6, 25, 1, 11, C.shirtDark);   // side shading
      G.r(18, 25, 1, 11, C.shirtDark);
      G.r(6, 35, 13, 1, C.shirtDark);   // hem
    } else {
      // torso
      G.r(7, 21, 11, 11, C.shirt);
      G.r(7, 21, 11, 1, C.shirtDark);
      if (C.inner) {
        G.r(11, 21, 3, 11, C.inner);
        G.r(7, 30, 4, 2, C.shirtDark);
        G.r(14, 30, 4, 2, C.shirtDark);
      } else {
        G.r(7, 30, 11, 2, C.shirtDark);
      }

      // folded legs
      G.r(7, 32, 11, 7, C.pants);
      G.r(6, 33, 2, 4, C.pants);  // knee bump
      G.r(7, 38, 11, 1, C.pantsDark);

      // white Adidas side stripe down the folded legs
      if (C.sideStripe) {
        G.r(7, 32, 1, 7, C.sideStripe);
        G.r(17, 32, 1, 7, C.sideStripe);
      }
    }

    // shoes flat on the ground
    G.r(5, 39, 6, 4, C.shoes);
    G.r(5, 42, 6, 1, C.shoesDark);
    G.r(12, 39, 6, 4, C.shoes);
    G.r(12, 42, 6, 1, C.shoesDark);

    // reaching arm (right, to the ground) + small bag
    if (C.shortSleeve) {
      G.r(17, 22, 2, 3, C.shirt);
      G.r(17, 25, 2, 3, SKIN);
    } else {
      G.r(17, 22, 2, 5, C.shirt);
    }
    G.r(18, 27, 2, 4, SKIN);   // forearm
    G.r(19, 31, 2, 3, SKIN);   // hand
    G.r(19, 35, 5, 4, BAG);    // little bag on the ground
    G.p(21, 34, BAGD);         // tied top
    G.r(19, 38, 5, 1, BAGD);

    // resting arm (left, toward the knee)
    if (C.shortSleeve) {
      G.r(5, 22, 2, 3, C.shirt);
      G.r(5, 25, 2, 7, SKIN);
    } else {
      G.r(5, 22, 2, 5, C.shirt);
      G.r(5, 27, 2, 5, SKIN);
    }

    // face
    G.r(8, 10, 9, 9, SKIN);
    G.r(9, 18, 7, 1, SKIND);
    if (C.longHair) {
      G.r(8, 10, 9, 2, C.hair);
      G.r(7, 11, 1, 10, C.hair);
      G.r(17, 11, 1, 10, C.hair);
    } else {
      G.r(8, 10, 9, 1, C.hair);
      G.p(7, 14, SKIN);
      G.p(17, 14, SKIN);
    }

    if (C.glasses) {
      // signature green glasses (same build as the standing face, crouch
      // offset): two rectangular 1px frames + 1px bridge, glossy eyes inside
      G.r(8, 12, 4, 1, C.glasses);           // left lens frame
      G.r(8, 15, 4, 1, C.glasses);
      G.r(8, 13, 1, 2, C.glasses);
      G.r(11, 13, 1, 2, C.glasses);
      G.r(13, 12, 4, 1, C.glasses);          // right lens frame
      G.r(13, 15, 4, 1, C.glasses);
      G.r(13, 13, 1, 2, C.glasses);
      G.r(16, 13, 1, 2, C.glasses);
      G.p(12, 13, C.glasses);                // 1px bridge
      G.p(9, 13, '#ffffff');
      G.p(9, 14, SCLERA);
      G.p(10, 13, EYE);
      G.p(10, 14, EYE);
      G.p(15, 13, '#ffffff');
      G.p(15, 14, SCLERA);
      G.p(14, 13, EYE);
      G.p(14, 14, EYE);
    } else {
      // glossy eyes + short brown brows (same as standing, crouch offset)
      G.p(9, 13, '#ffffff');
      G.p(9, 14, SCLERA);
      G.p(10, 13, EYE);
      G.p(10, 14, EYE);
      G.p(15, 13, '#ffffff');
      G.p(15, 14, SCLERA);
      G.p(14, 13, EYE);
      G.p(14, 14, EYE);
      G.p(9, 12, C.hairDark);  // eyebrows
      G.p(10, 12, C.hairDark);
      G.p(14, 12, C.hairDark);
      G.p(15, 12, C.hairDark);
    }

    // friendly smile + blush
    G.p(11, 16, SMILE);
    G.p(12, 17, SMILE);
    G.p(13, 16, SMILE);
    G.p(9, 16, BLUSH2);
    G.p(15, 16, BLUSH2);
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

  // 28x48 logical grid (112x192 canvas): conifer, 4 stacked triangle layers
  function drawPine(G) {
    // trunk first so the lowest layer overlaps its top
    G.r(12, 36, 4, 12, TRUNK);
    G.r(12, 36, 1, 12, TRUNKD);
    G.p(11, 46, TRUNKD);
    G.p(16, 46, TRUNKD);

    // four stacked stepped-triangle layers of dark green, widest at the bottom
    var layers = [
      [1, 9, 10],   // top row, height, max width
      [8, 10, 16],
      [16, 11, 22],
      [25, 12, 26]
    ];
    for (var i = 0; i < layers.length; i++) {
      var y0 = layers[i][0], h = layers[i][1], mw = layers[i][2];
      var w = 2, x = 13;
      for (var k = 0; k < h; k++) {
        w = Math.max(2, Math.round(mw * (k + 1) / h));
        if (w % 2) w++;                 // even widths keep layers centered
        x = 14 - w / 2;
        G.r(x, y0 + k, w, 1, LEAFD);
      }
      // lighter tips at the bottom corners of each layer
      G.r(x, y0 + h - 1, 2, 1, LEAFL);
      G.r(x + w - 2, y0 + h - 1, 2, 1, LEAFL);
    }
    // bright tip on the very top
    G.r(13, 0, 2, 1, LEAFL);
  }

  // 18x12 logical grid (72x48 canvas): rounded grey boulder
  function drawRock(G) {
    // darker outline silhouette
    G.r(6, 2, 6, 1, STONED);
    G.r(4, 3, 10, 1, STONED);
    G.r(2, 4, 14, 5, STONED);
    G.r(3, 9, 12, 1, STONED);
    G.r(5, 10, 8, 1, STONED);
    // grey fill
    G.r(6, 3, 6, 1, STONE);
    G.r(4, 4, 10, 1, STONE);
    G.r(3, 5, 12, 3, STONE);
    G.r(4, 8, 10, 1, STONE);
    G.r(6, 9, 6, 1, STONE);
    // light top highlight
    G.r(5, 4, 4, 1, STONEL);
    G.r(4, 5, 3, 1, STONEL);
    G.p(6, 3, STONEL);
    // a couple of moss pixels
    G.p(12, 6, LEAF);
    G.p(13, 7, LEAF);
    G.p(11, 7, LEAFD);
  }

  // 19x16 logical grid (76x64 canvas): cut tree stump seen slightly from above
  function drawStump(G) {
    // bark-brown cylinder sides
    G.r(3, 5, 13, 10, OUT);
    G.r(4, 6, 11, 8, TRUNK);
    G.r(5, 8, 1, 4, TRUNKD);   // bark cracks
    G.r(9, 9, 1, 4, TRUNKD);
    G.r(13, 8, 1, 4, TRUNKD);
    G.r(4, 13, 11, 1, TRUNKD); // bottom shadow edge

    // cut top: light tan ellipse with a darker outline
    G.r(6, 1, 7, 1, OUT);
    G.r(4, 2, 11, 1, OUT);
    G.r(3, 3, 13, 2, OUT);
    G.r(4, 5, 11, 1, OUT);
    G.r(6, 6, 7, 1, OUT);
    G.r(6, 2, 7, 1, MEATL);
    G.r(4, 3, 11, 2, MEATL);
    G.r(6, 5, 7, 1, MEATL);
    // growth ring + pith
    G.r(7, 2, 5, 1, MEATD);
    G.p(5, 3, MEATD);
    G.p(13, 3, MEATD);
    G.p(5, 4, MEATD);
    G.p(13, 4, MEATD);
    G.r(7, 5, 5, 1, MEATD);
    G.p(9, 3, MEATD);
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
    add(scene, 'pine', T(28, 48, drawPine));
    add(scene, 'rock', T(18, 12, drawRock));
    add(scene, 'stump', T(19, 16, drawStump));

    // Rickyto (brown dachshund in a green + pink striped sweater)
    add(scene, 'rickyto-idle-1', T(33, 22, function (G) { drawRicky(G, 'idle1'); }));
    add(scene, 'rickyto-idle-2', T(33, 22, function (G) { drawRicky(G, 'idle2'); }));
    add(scene, 'rickyto-walk-1', T(33, 22, function (G) { drawRicky(G, 'walk1'); }));
    add(scene, 'rickyto-walk-2', T(33, 22, function (G) { drawRicky(G, 'walk2'); }));
    add(scene, 'rickyto-eat-1', T(33, 22, function (G) { drawRicky(G, 'eat1'); }));
    add(scene, 'rickyto-eat-2', T(33, 22, function (G) { drawRicky(G, 'eat2'); }));
    add(scene, 'rickyto-pee-1', T(33, 23, function (G) { drawPeePose(G, 1); }));
    add(scene, 'rickyto-pee-2', T(33, 23, function (G) { drawPeePose(G, 2); }));
    add(scene, 'rickyto-sit-1', T(33, 24, function (G) { drawSitPose(G, 1); }));
    add(scene, 'rickyto-sit-2', T(33, 24, function (G) { drawSitPose(G, 2); }));

    // Iri (mom): long brown hair, thin green glasses, long green sweater to the knees, red pants
    add(scene, 'iri-walk-1', T(25, 43, function (G) { drawHumanWalk(G, IRI, false); }));
    add(scene, 'iri-walk-2', T(25, 43, function (G) { drawHumanWalk(G, IRI, true); }));
    add(scene, 'iri-clean', T(25, 43, function (G) { drawHumanClean(G, IRI); }));

    // Santi (dad): short dark-blonde hair, no beard, black t-shirt, black Adidas track pants, white sneakers
    add(scene, 'santi-walk-1', T(25, 43, function (G) { drawHumanWalk(G, SANTI, false); }));
    add(scene, 'santi-walk-2', T(25, 43, function (G) { drawHumanWalk(G, SANTI, true); }));
    add(scene, 'santi-clean', T(25, 43, function (G) { drawHumanClean(G, SANTI); }));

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
