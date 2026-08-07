// Victory / results screen: shows the finished time, best-times list, and next-action buttons.
(function () {
  'use strict';

  var FONT = 'Trebuchet MS, sans-serif';

  class GameOverScene extends Phaser.Scene {
    constructor() {
      super('GameOverScene');
    }

    init(data) {
      data = data || {};
      // GameScene already submitted the run; we only display the outcome here.
      this.timeMs = typeof data.timeMs === 'number' ? data.timeMs : 0;
      this.isNewBest = !!data.isNewBest;
      this.rank = typeof data.rank === 'number' ? data.rank : null;
      this.bestMs = typeof data.bestMs === 'number' ? data.bestMs : null;
    }

    create() {
      var W = window.GAME_WIDTH;
      var H = window.GAME_HEIGHT;

      this.buildGround(W, H);
      this.buildPanel(W);
      this.buildSong(W);
      this.buildHeader(W);
      this.buildRickyto(W);
      this.buildTime(W);
      this.buildBestList(W);
      this.buildButtons(W);

      if (this.isNewBest) window.GameAudio.play('record');
      else window.GameAudio.play('win');
    }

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

    buildPanel(W) {
      var panelW = 640;
      var panelX = (W - panelW) / 2;
      var panelTop = 360;
      var panelBottom = 1180;
      var panelH = panelBottom - panelTop;

      var g = this.add.graphics().setDepth(20);
      g.fillStyle(0x000000, 0.25);
      g.fillRoundedRect(panelX + 6, panelTop + 10, panelW, panelH, 32);
      g.fillStyle(0x2a1c10, 0.82);
      g.fillRoundedRect(panelX, panelTop, panelW, panelH, 32);
      g.lineStyle(4, 0xffe9c9, 0.6);
      g.strokeRoundedRect(panelX, panelTop, panelW, panelH, 32);
    }

    buildSong(W) {
      var song = this.add.text(360, 185, window.STRINGS.song, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: 'italic',
        color: '#fff3d6',
        align: 'center',
        wordWrap: { width: 620 },
      }).setOrigin(0.5, 0.5).setDepth(40);

      this.tweens.add({
        targets: song,
        alpha: { from: 0.75, to: 1 },
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    buildHeader(W) {
      var cx = W / 2;
      this.add.text(cx, 300, window.STRINGS.win, {
        fontFamily: FONT,
        fontSize: '54px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#3a2a17',
        strokeThickness: 8,
        align: 'center',
      }).setOrigin(0.5).setDepth(40);

      var decor = [
        { key: 'sparkle', x: cx - 220, y: 300 },
        { key: 'heart', x: cx + 220, y: 300 },
        { key: 'sparkle', x: cx - 150, y: 250 },
        { key: 'heart', x: cx + 150, y: 250 },
      ];
      for (var i = 0; i < decor.length; i++) {
        var img = this.add.image(decor[i].x, decor[i].y, decor[i].key)
          .setOrigin(0.5).setDepth(41);
        this.tweens.add({
          targets: img,
          y: '-=18',
          angle: { from: -12, to: 12 },
          scale: { from: 0.9, to: 1.25 },
          duration: 800 + i * 120,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    buildRickyto(W) {
      var cx = W / 2;
      var groundY = 560;

      this.add.image(cx, groundY, 'shadow').setOrigin(0.5, 0.5).setScale(1.8).setDepth(24);

      var rickyto = this.add.image(cx, groundY, 'rickyto-eat-1')
        .setOrigin(0.5, 1).setScale(1.8).setDepth(25);
      this.eatFrame = 1;
      this.time.addEvent({
        delay: 300,
        loop: true,
        callback: function () {
          this.eatFrame = this.eatFrame === 1 ? 2 : 1;
          rickyto.setTexture('rickyto-eat-' + this.eatFrame);
        },
        callbackScope: this,
      });
    }

    buildTime(W) {
      var cx = W / 2;
      this.add.text(cx, 640, window.STRINGS.yourTime, {
        fontFamily: FONT,
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#ffe9c9',
        align: 'center',
      }).setOrigin(0.5).setDepth(40);

      this.add.text(cx, 715, window.Records.formatTime(this.timeMs), {
        fontFamily: FONT,
        fontSize: '96px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#3a2a17',
        strokeThickness: 9,
        align: 'center',
      }).setOrigin(0.5).setDepth(40);

      if (this.isNewBest) {
        var rec = this.add.text(cx, 810, window.STRINGS.newRecord, {
          fontFamily: FONT,
          fontSize: '44px',
          fontStyle: 'bold',
          color: '#ffd75e',
          stroke: '#3a2a17',
          strokeThickness: 7,
          align: 'center',
        }).setOrigin(0.5).setDepth(40);
        this.tweens.add({
          targets: rec,
          scale: { from: 1.0, to: 1.12 },
          alpha: { from: 1.0, to: 0.6 },
          duration: 550,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    buildBestList(W) {
      var cx = W / 2;
      this.add.text(cx, 890, window.STRINGS.bestTimes, {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ffe9c9',
        align: 'center',
      }).setOrigin(0.5).setDepth(40);

      var rows = window.Records.getTopTimes();
      if (!rows.length) {
        this.add.text(cx, 950, window.STRINGS.noRecords, {
          fontFamily: FONT,
          fontSize: '30px',
          color: '#ffe9c9',
          align: 'center',
        }).setOrigin(0.5).setDepth(40);
        return;
      }

      for (var i = 0; i < rows.length; i++) {
        var pos = i + 1;
        var timeStr = window.Records.formatTime(rows[i].ms);
        var label = pos + '. ' + this.pad(timeStr, 8) + '   ' + rows[i].date;
        var isHighlight = pos === this.rank;
        this.add.text(cx, 950 + i * 52, label, {
          fontFamily: 'Consolas, monospace',
          fontSize: '30px',
          fontStyle: isHighlight ? 'bold' : 'normal',
          color: isHighlight ? '#ffd75e' : '#ffe9c9',
          align: 'center',
        }).setOrigin(0.5).setDepth(40);
      }
    }

    pad(str, len) {
      str = String(str);
      while (str.length < len) str += ' ';
      return str;
    }

    buildButtons(W) {
      var self = this;
      window.makeButton(this, W / 2, 1290, window.STRINGS.retry, {
        width: 420, height: 110,
      }, function () {
        self.scene.start('GameScene');
      }).setDepth(50);

      window.makeButton(this, W / 2, 1430, window.STRINGS.menu, {
        width: 320, height: 90, fontSize: '36px',
        bgColor: 0x4a7abf, bgColorDown: 0x36598c,
      }, function () {
        self.scene.start('MenuScene');
      }).setDepth(50);
    }
  }

  window.GameOverScene = GameOverScene;
})();
