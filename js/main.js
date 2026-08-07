// Game bootstrap. Portrait-first: 720x1560 matches iPhone 15/16/17 aspect (~0.461).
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
      mode: Phaser.Scale.FIT,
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

  // iOS requires a user gesture before audio can play.
  function unlockAudio() {
    if (window.GameAudio) window.GameAudio.unlock();
    document.removeEventListener('pointerdown', unlockAudio);
    document.removeEventListener('touchstart', unlockAudio);
  }
  document.addEventListener('pointerdown', unlockAudio);
  document.addEventListener('touchstart', unlockAudio);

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
      if (window.GameAudio) window.GameAudio.play('tap');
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
    scene.tweens.add({
      targets: text,
      y: y - (options.rise || 90),
      alpha: 0,
      duration: options.duration || 1100,
      ease: 'Cubic.easeOut',
      onComplete: function () { text.destroy(); },
    });
    return text;
  };
})();
