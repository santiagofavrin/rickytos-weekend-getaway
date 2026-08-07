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
