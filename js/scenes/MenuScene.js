// Title screen: decorative scenery, animated Rickyto, record line, play button, how-to card.
(function () {
  'use strict';

  var FONT = 'Trebuchet MS, sans-serif';

  class MenuScene extends Phaser.Scene {
    constructor() {
      super('MenuScene');
    }

    create() {
      var W = window.GAME_WIDTH;
      var H = window.GAME_HEIGHT;

      this.buildGround(W, H);
      this.buildScenery(W, H);
      this.buildTitle(W);
      this.buildRickyto(W);
      this.buildRecordLine(W);
      this.buildPlayButton(W);
      this.buildHowToCard(W);
      this.buildFullscreenButton(W);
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

      var container = this.add.container(636, 156, [panel, icon]);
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
        window.GameAudio.play('tap');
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
      this.add.image(200, 440, 'cabin').setOrigin(0.5, 1).setDepth(10);
      this.add.image(600, 470, 'tree').setOrigin(0.5, 1).setDepth(10);
      this.add.image(120, 1500, 'bush').setOrigin(0.5, 1).setDepth(11);
      this.add.image(620, 1520, 'bush').setOrigin(0.5, 1).setDepth(11);
      this.add.image(360, 1540, 'flowers').setOrigin(0.5, 1).setDepth(11);
      this.add.image(90, 1420, 'flowers').setOrigin(0.5, 1).setDepth(11);
      this.add.image(650, 1430, 'flowers').setOrigin(0.5, 1).setDepth(11);
    }

    buildTitle(W) {
      var title = this.add.text(W / 2, 560, window.STRINGS.title, {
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

      this.add.text(W / 2, 630, window.STRINGS.subtitle, {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ffe9c9',
        stroke: '#3a2a17',
        strokeThickness: 5,
        align: 'center',
      }).setOrigin(0.5).setDepth(50);
    }

    buildRickyto(W) {
      var cx = W / 2;
      var groundY = 900;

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

      var chickenA = this.add.image(200, 930, 'chicken').setOrigin(0.5, 1).setScale(0.9).setDepth(18);
      var chickenB = this.add.image(520, 915, 'chicken').setOrigin(0.5, 1).setScale(1.3).setDepth(21);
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

    buildRecordLine(W) {
      var best = window.Records.getBestMs();
      var line, style;
      if (best !== null) {
        line = window.STRINGS.hudBest + ': ' + window.Records.formatTime(best);
        style = { fontSize: '36px', color: '#ffd75e' };
      } else {
        line = window.STRINGS.noRecords;
        style = { fontSize: '32px', color: '#ffe9c9' };
      }
      this.add.text(W / 2, 1000, line, {
        fontFamily: FONT,
        fontSize: style.fontSize,
        fontStyle: 'bold',
        color: style.color,
        stroke: '#3a2a17',
        strokeThickness: 6,
        align: 'center',
      }).setOrigin(0.5).setDepth(50);
    }

    buildPlayButton(W) {
      var self = this;
      var btn = window.makeButton(this, W / 2, 1140, window.STRINGS.play, {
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

    buildHowToCard(W) {
      var panelW = 640;
      var panelH = 300;
      var panelX = (W - panelW) / 2;
      var panelY = 1230;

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
