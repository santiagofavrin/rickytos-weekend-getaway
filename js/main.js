// Game bootstrap. Portrait-first: 720x1560 matches iPhone 15/16/17 aspect (~0.461).
// GAME_WIDTH/HEIGHT are the guaranteed MINIMUM visible area: EXPAND scale mode
// grows the canvas past them to fill the window, so scenes must anchor UI to
// scene.scale.width/height (the live size), never to these constants alone.
(function () {
  'use strict';

  window.GAME_WIDTH = 720;
  window.GAME_HEIGHT = 1560;

  var config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.GAME_WIDTH,
    height: window.GAME_HEIGHT,
    backgroundColor: '#5d9c42',
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.EXPAND,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    input: {
      activePointers: 2,
    },
    scene: [
      window.BootScene,
      window.MenuScene,
      window.GameScene,
      window.GameOverScene,
    ],
  };

  var game = new Phaser.Game(config);
  window.game = game;

  // iOS requires a user gesture before audio can play. touchend is the most
  // reliable unlock event on WebKit, so listen broadly and keep listening
  // until the context is actually running (a single attempt can fail).
  function unlockAudio() {
    if (!window.GameAudio) return;
    window.GameAudio.unlock();
    if (window.GameAudio.isRunning && window.GameAudio.isRunning()) {
      document.removeEventListener('pointerdown', unlockAudio);
      document.removeEventListener('touchstart', unlockAudio);
      document.removeEventListener('touchend', unlockAudio);
      document.removeEventListener('click', unlockAudio);
    }
  }
  document.addEventListener('pointerdown', unlockAudio);
  document.addEventListener('touchstart', unlockAudio);
  document.addEventListener('touchend', unlockAudio);
  document.addEventListener('click', unlockAudio);

  // Prevent long-press / double-tap zoom quirks on iOS Safari.
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  var lastTouchEnd = 0;
  document.addEventListener('touchend', function (e) {
    var now = Date.now();
    if (now - lastTouchEnd <= 300) e.preventDefault();
    lastTouchEnd = now;
  }, { passive: false });

  // Shared helper: creates a rounded tappable button. Returns a container.
  window.makeButton = function (scene, x, y, label, options, onTap) {
    options = options || {};
    var width = options.width || 380;
    var height = options.height || 110;
    var fontSize = options.fontSize || '44px';
    var bgColor = options.bgColor !== undefined ? options.bgColor : 0xd96a29;
    var bgColorDown = options.bgColorDown !== undefined ? options.bgColorDown : 0xb5521c;

    var bg = scene.add.graphics();
    function draw(color) {
      bg.clear();
      bg.fillStyle(0x000000, 0.25);
      bg.fillRoundedRect(-width / 2 + 6, -height / 2 + 10, width, height, 26);
      bg.fillStyle(color, 1);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 26);
      bg.lineStyle(5, 0xffffff, 0.85);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 26);
    }
    draw(bgColor);

    var text = scene.add.text(0, 0, label, {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: fontSize,
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);

    var container = scene.add.container(x, y, [bg, text]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });
    container.on('pointerdown', function () {
      draw(bgColorDown);
      container.setScale(0.96);
    });
    container.on('pointerout', function () {
      draw(bgColor);
      container.setScale(1);
    });
    container.on('pointerup', function () {
      draw(bgColor);
      container.setScale(1);
      if (onTap) onTap();
    });
    return container;
  };

  // Fullscreen helpers. iOS Safari has no Fullscreen API, so callers should
  // hide their toggle when unavailable (iPhone users get it via Home Screen).
  window.fullscreenAvailable = function () {
    return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  };
  window.toggleFullscreen = function (scene) {
    if (!window.fullscreenAvailable()) return;
    if (scene.scale.isFullscreen) scene.scale.stopFullscreen();
    else scene.scale.startFullscreen();
  };

  // Shared helper: floating text that rises and fades (world-space feedback).
  window.floatText = function (scene, x, y, message, options) {
    options = options || {};
    var text = scene.add.text(x, y, message, {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: options.fontSize || '38px',
      fontStyle: 'bold',
      color: options.color || '#ffffff',
      stroke: '#3a2a17',
      strokeThickness: 8,
      align: 'center',
    }).setOrigin(0.5).setDepth(options.depth || 5000);
    // Stay fully readable while rising, then fade out at the end.
    var duration = options.duration || 1100;
    scene.tweens.add({
      targets: text,
      y: y - (options.rise || 90),
      duration: duration,
      ease: 'Cubic.easeOut',
    });
    scene.tweens.add({
      targets: text,
      alpha: 0,
      delay: duration * 0.55,
      duration: duration * 0.45,
      ease: 'Cubic.easeIn',
      onComplete: function () { text.destroy(); },
    });
    return text;
  };
})();
