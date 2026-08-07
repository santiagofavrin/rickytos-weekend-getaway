// Title screen: decorative scenery, animated Rickyto, record line, play button, how-to card.
(function () {
  'use strict';

  var FONT = 'Trebuchet MS, sans-serif';

  // The layout below was authored against the fixed 720x1560 design box
  // (window.GAME_WIDTH/GAME_HEIGHT). Under Scale.EXPAND the live canvas can be
  // larger, so authored coordinates are converted to fractions of the live
  // size: the column stays centred on W/2 and spreads vertically against H
  // exactly as it did against 1560. Element sizes (buttons, cards, sprites)
  // stay fixed in pixels — only positions move.
  function designX(x, W) { return x * W / window.GAME_WIDTH; }
  function designY(y, H) { return y * H / window.GAME_HEIGHT; }

  class MenuScene extends Phaser.Scene {
    constructor() {
      super('MenuScene');
    }

    create() {
      // Live canvas size (Scale.EXPAND): at least GAME_WIDTH x GAME_HEIGHT.
      var W = this.scale.width;
      var H = this.scale.height;

      this.buildGround(W, H);
      this.buildScenery(W, H);
      this.buildTitle(W, H);
      this.buildRickyto(W, H);
      this.buildRecordLine(W, H);
      this.buildPlayButton(W, H);
      this.buildHowToCard(W, H);
      this.buildFullscreenButton(W);
      this.handleResize();
    }

    // Re-layout on live resizes (window drag, rotation, fullscreen toggle).
    // The scene is stateless, so a debounced restart is the simplest robust
    // option; the listener is removed on shutdown so restarts never stack.
    handleResize() {
      var self = this;
      this.resizeTimer = null;

      function onResize() {
        if (self.resizeTimer) self.resizeTimer.remove();
        // Debounce: continuous window drags fire resize rapidly; restart once
        // the size has settled for 150ms.
        self.resizeTimer = self.time.delayedCall(150, function () {
          self.resizeTimer = null;
          self.scene.restart();
        });
      }

      this.scale.on('resize', onResize);
      this.events.once('shutdown', function () {
        self.scale.off('resize', onResize);
        if (self.resizeTimer) {
          self.resizeTimer.remove();
          self.resizeTimer = null;
        }
      });
    }

    // Top-right fullscreen toggle. Only shown where the Fullscreen API exists
    // (absent on iOS Safari), and drawn with graphics since the ⛶ glyph is
    // unreliable across fonts.
    buildFullscreenButton(W) {
      if (!window.fullscreenAvailable || !window.fullscreenAvailable()) return;

      var self = this;
      var size = 96;
      var bgColor = 0x4a7abf;
      var bgColorDown = 0x36598c;

      var panel = this.add.graphics();
      var icon = this.add.graphics();

      function drawPanel(color) {
        panel.clear();
        panel.fillStyle(0x000000, 0.25);
        panel.fillRoundedRect(-size / 2 + 6, -size / 2 + 10, size, size, 22);
        panel.fillStyle(color, 1);
        panel.fillRoundedRect(-size / 2, -size / 2, size, size, 22);
        panel.lineStyle(5, 0xffffff, 0.85);
        panel.strokeRoundedRect(-size / 2, -size / 2, size, size, 22);
      }

      // Draw the expand/contract "corner brackets" icon within a ~40px area.
      // Each corner is an L made of a horizontal + vertical arm that grows from
      // the corner tip toward the centre. "expand" keeps the tips at the outer
      // edge; "contract" insets the tips so the arms point back outward.
      function drawIcon(isFullscreen) {
        icon.clear();
        icon.fillStyle(0xffffff, 1);
        var half = 20;   // outer reach from centre in each direction
        var arm = 16;    // bracket arm length
        var t = 5;       // bracket thickness
        var corners = [
          { sx: -1, sy: -1 },
          { sx: 1, sy: -1 },
          { sx: -1, sy: 1 },
          { sx: 1, sy: 1 },
        ];
        for (var j = 0; j < corners.length; j++) {
          var dirX = corners[j].sx;
          var dirY = corners[j].sy;
          var tipX = dirX * half;
          var tipY = dirY * half;
          if (isFullscreen) {
            // "contract": inset the corner tips toward the centre.
            tipX = dirX * (half - arm);
            tipY = dirY * (half - arm);
          }
          // Horizontal arm: starts at the tip, extends 'arm' toward the centre.
          var hx = dirX < 0 ? tipX : tipX - arm + t;
          icon.fillRect(hx, dirY < 0 ? tipY : tipY - t, arm, t);
          // Vertical arm: starts at the tip, extends 'arm' toward the centre.
          var vy = dirY < 0 ? tipY : tipY - arm + t;
          icon.fillRect(dirX < 0 ? tipX : tipX - t, vy, t, arm);
        }
      }

      drawPanel(bgColor);
      drawIcon(this.scale.isFullscreen);

      // Anchored to the live top-right corner (84px inset, as authored).
      var container = this.add.container(W - 84, 156, [panel, icon]);
      container.setSize(size, size);
      container.setDepth(70);
      container.setInteractive({ useHandCursor: true });

      container.on('pointerdown', function () {
        drawPanel(bgColorDown);
        container.setScale(0.94);
      });
      container.on('pointerout', function () {
        drawPanel(bgColor);
        container.setScale(1);
      });
      container.on('pointerup', function () {
        drawPanel(bgColor);
        container.setScale(1);
        window.toggleFullscreen(self);
      });

      // Keep the icon in sync with the real fullscreen state.
      function refreshIcon() {
        drawIcon(self.scale.isFullscreen);
      }
      this.scale.on('fullscreenchange', refreshIcon);
      this.scale.on('enterfullscreen', refreshIcon);
      this.scale.on('leavefullscreen', refreshIcon);
      this.events.once('shutdown', function () {
        self.scale.off('fullscreenchange', refreshIcon);
        self.scale.off('enterfullscreen', refreshIcon);
        self.scale.off('leavefullscreen', refreshIcon);
      });
    }

    // Tiled iso-grass floor across the whole screen, alternating variants.
    buildGround(W, H) {
      var variants = ['tile-grass-1', 'tile-grass-2', 'tile-grass-3'];
      var tileW = 84;
      var tileH = 42;
      var stepY = tileH / 2;
      var row = 0;
      for (var y = 0; y <= H + tileH; y += stepY) {
        var offset = (row % 2) * (tileW / 2);
        for (var x = -tileW; x <= W + tileW; x += tileW) {
          var key = variants[(row + Math.round(x / tileW)) % variants.length];
          this.add.image(x + offset, y, key).setOrigin(0.5, 0.5).setDepth(0);
        }
        row++;
      }
    }

    buildScenery(W, H) {
      this.add.image(designX(200, W), designY(440, H), 'cabin').setOrigin(0.5, 1).setDepth(10);
      this.add.image(designX(600, W), designY(470, H), 'tree').setOrigin(0.5, 1).setDepth(10);
      this.add.image(designX(120, W), designY(1500, H), 'bush').setOrigin(0.5, 1).setDepth(11);
      this.add.image(designX(620, W), designY(1520, H), 'bush').setOrigin(0.5, 1).setDepth(11);
      this.add.image(designX(360, W), designY(1540, H), 'flowers').setOrigin(0.5, 1).setDepth(11);
      this.add.image(designX(90, W), designY(1420, H), 'flowers').setOrigin(0.5, 1).setDepth(11);
      this.add.image(designX(650, W), designY(1430, H), 'flowers').setOrigin(0.5, 1).setDepth(11);
    }

    buildTitle(W, H) {
      var title = this.add.text(W / 2, designY(560, H), window.STRINGS.title, {
        fontFamily: FONT,
        fontSize: '76px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#3a2a17',
        strokeThickness: 9,
        align: 'center',
      }).setOrigin(0.5).setDepth(50);

      this.tweens.add({
        targets: title,
        angle: { from: -2, to: 2 },
        duration: 2200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.add.text(W / 2, designY(630, H), window.STRINGS.subtitle, {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ffe9c9',
        stroke: '#3a2a17',
        strokeThickness: 5,
        align: 'center',
      }).setOrigin(0.5).setDepth(50);
    }

    buildRickyto(W, H) {
      var cx = W / 2;
      var groundY = designY(900, H);

      this.add.image(cx, groundY, 'shadow').setOrigin(0.5, 0.5).setScale(2.6).setDepth(19);

      var rickyto = this.add.image(cx, groundY, 'rickyto-idle-1')
        .setOrigin(0.5, 1).setScale(2.6).setDepth(20);
      this.rickytoIdleFrame = 1;
      this.time.addEvent({
        delay: 450,
        loop: true,
        callback: function () {
          this.rickytoIdleFrame = this.rickytoIdleFrame === 1 ? 2 : 1;
          rickyto.setTexture('rickyto-idle-' + this.rickytoIdleFrame);
        },
        callbackScope: this,
      });

      var chickenA = this.add.image(designX(200, W), designY(930, H), 'chicken').setOrigin(0.5, 1).setScale(0.9).setDepth(18);
      var chickenB = this.add.image(designX(520, W), designY(915, H), 'chicken').setOrigin(0.5, 1).setScale(1.3).setDepth(21);
      this.tweens.add({
        targets: chickenA, y: '-=10', duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: chickenB, y: '-=14', duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
      });

      // Occasional hearts floating up from Rickyto.
      this.time.addEvent({
        delay: 1600,
        loop: true,
        callback: function () {
          var n = 1 + Math.floor(Math.random() * 2);
          for (var i = 0; i < n; i++) {
            this.spawnHeart(cx + (Math.random() * 120 - 60), groundY - 120);
          }
        },
        callbackScope: this,
      });
    }

    spawnHeart(x, y) {
      var heart = this.add.image(x, y, 'heart').setOrigin(0.5).setDepth(40).setAlpha(0.95);
      this.tweens.add({
        targets: heart,
        y: y - 180,
        x: x + (Math.random() * 60 - 30),
        alpha: 0,
        scale: { from: 1, to: 1.4 },
        duration: 1800,
        ease: 'Cubic.easeOut',
        onComplete: function () { heart.destroy(); },
      });
    }

    buildRecordLine(W, H) {
      var best = window.Records.getBestMs();
      var line, style;
      if (best !== null) {
        line = window.STRINGS.hudBest + ': ' + window.Records.formatTime(best);
        style = { fontSize: '36px', color: '#ffd75e' };
      } else {
        line = window.STRINGS.noRecords;
        style = { fontSize: '32px', color: '#ffe9c9' };
      }
      this.add.text(W / 2, designY(1000, H), line, {
        fontFamily: FONT,
        fontSize: style.fontSize,
        fontStyle: 'bold',
        color: style.color,
        stroke: '#3a2a17',
        strokeThickness: 6,
        align: 'center',
      }).setOrigin(0.5).setDepth(50);
    }

    buildPlayButton(W, H) {
      var self = this;
      var btn = window.makeButton(this, W / 2, designY(1140, H), window.STRINGS.play, {
        width: 420, height: 120, fontSize: '52px',
      }, function () {
        window.GameAudio.play('go');
        self.scene.start('GameScene');
      });
      btn.setDepth(60);
      this.tweens.add({
        targets: btn,
        scale: { from: 1.0, to: 1.04 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    buildHowToCard(W, H) {
      var panelW = 640;
      var panelH = 300;
      var panelX = (W - panelW) / 2;
      var panelY = designY(1230, H);

      var g = this.add.graphics().setDepth(55);
      g.fillStyle(0x000000, 0.25);
      g.fillRoundedRect(panelX + 6, panelY + 10, panelW, panelH, 28);
      g.fillStyle(0x2a1c10, 0.78);
      g.fillRoundedRect(panelX, panelY, panelW, panelH, 28);
      g.lineStyle(4, 0xffe9c9, 0.6);
      g.strokeRoundedRect(panelX, panelY, panelW, panelH, 28);

      this.add.text(W / 2, panelY + 34, window.STRINGS.howToTitle, {
        fontFamily: FONT,
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ffe9c9',
        align: 'center',
      }).setOrigin(0.5).setDepth(56);

      var lines = window.STRINGS.howToLines;
      var startY = panelY + 84;
      for (var i = 0; i < lines.length; i++) {
        this.add.text(W / 2, startY + i * 40, lines[i], {
          fontFamily: FONT,
          fontSize: '28px',
          color: '#ffe9c9',
          align: 'center',
        }).setOrigin(0.5).setDepth(56);
      }
    }
  }

  window.MenuScene = MenuScene;
})();
