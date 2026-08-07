// Core gameplay scene of "El Finde de Rickyto".
// Rickyto must eat the ten chickens from smallest to biggest while Iri and
// Santi clean up his little accidents. Plain script (no modules): exposes
// exactly one global, window.GameScene.

const GRID_COLS = 12;
const GRID_ROWS = 12;
const TILE_W = 84;
const TILE_H = 42;
// The world is much larger than the 720x1560 design viewport; the main
// camera follows Rickyto. Tiles display at 134.4x67.2 px.
const BOARD_SCALE = 1.6;
const WORLD_W = 2160;
const WORLD_H = 1800;
const BOARD_CENTER_X = 1080;
const BOARD_TOP_Y = 560;
const CHICKEN_COUNT = 10;

const RICKY_COL = 5;
const RICKY_ROW = 6;
const RICKY_SPEED = 360;   // px/s
const PARENT_SPEED = 400;  // px/s
const HINT_DELAY_MS = 6500;
const BUSY_THROTTLE_MS = 900;

// Frame-swap intervals for Rickyto's manual two-frame animations.
const ANIM_INTERVAL = { idle: 450, walk: 140, eat: 180, pee: 300, sit: 320 };

// Isometric grid -> world. Returns the CENTER TOP surface point of the tile.
function tileToWorld(col, row) {
  return {
    x: BOARD_CENTER_X + (col - row) * (TILE_W / 2) * BOARD_SCALE,
    y: BOARD_TOP_Y + (col + row) * (TILE_H / 2) * BOARD_SCALE,
  };
}

window.GameScene = class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  // ------------------------------------------------------------------ setup

  create() {
    // All run state is reset here (never in the constructor) so the scene is
    // fully replayable through this.scene.start('GameScene').
    this.ready = false;
    this.inputLocked = true;
    this.eating = false;
    this.celebrating = false;
    this.timeFrozen = false;
    this.startTime = null;
    this.elapsedMs = 0;
    this.lastTimerText = '';
    this.lastProgressTime = 0;
    this.lastBusyFeedback = -9999;
    this.lastWalkSfx = -9999;
    this.walkTarget = null;
    this.walkTargetChicken = null;
    this.chickens = [];
    this.banner = null;
    this.toast = null;
    this.toastTimer = null;
    this.pendingChicken = null;
    this.eventTimer = null;
    this.rickyAnim = 'idle';
    this.rickyFrame = 1;
    this.lastFrameSwap = 0;

    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);

    this.drawBoard();
    this.drawDecorations();
    this.buildHud();
    this.spawnRickyto();
    this.spawnChickens();
    this.buildChickenIndicator();
    this.layoutUI();

    // EXPAND: the view size follows the window, so screen-fixed UI is
    // re-anchored on every resize. The listener is removed on shutdown
    // because the scene restarts on replay (no duplicate/zombie handlers).
    this.onScaleResize = () => this.layoutUI();
    this.scale.on('resize', this.onScaleResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onScaleResize);
    });

    // The world is bigger than the screen: the camera trails Rickyto.
    this.cameras.main.startFollow(this.ricky, true, 0.12, 0.12);
    this.cameras.main.centerOn(this.ricky.x, this.ricky.y);

    this.ready = true;
    this.startCountdown();
  }

  drawBoard() {
    const variants = ['tile-grass-1', 'tile-grass-2', 'tile-grass-3'];
    for (let col = 0; col < GRID_COLS; col++) {
      for (let row = 0; row < GRID_ROWS; row++) {
        const p = tileToWorld(col, row);
        const key = variants[Math.floor(Math.random() * variants.length)];
        this.add.image(p.x, p.y + (TILE_H / 2) * BOARD_SCALE, key)
          .setOrigin(0.5, 0.5).setScale(BOARD_SCALE).setDepth(0);
      }
    }
  }

  drawDecorations() {
    // Spread over the whole world, all outside the board diamond (verified
    // with the col/row projection: u=(x-1080)/67.2, v=(y-560)/33.6, a point
    // is inside iff both (u+v)/2 and (v-u)/2 are in [-0.5, 11.5]; every
    // position below keeps col or row outside [-1, 12] for a safety margin).
    // The cabin footprint (x 900..1260, y 260..530) is also kept clear.
    // Depth = world y (painter's order).
    const decos = [
      { key: 'cabin', x: 1080, y: 520, scale: 1.3 },
      // Dense treeline along the top edge, behind the cabin.
      { key: 'tree', x: 160, y: 430 },
      { key: 'pine', x: 290, y: 400 },
      { key: 'tree', x: 430, y: 445 },
      { key: 'pine', x: 560, y: 415 },
      { key: 'tree', x: 700, y: 440 },
      { key: 'pine', x: 820, y: 405 },
      { key: 'bush', x: 880, y: 470 },
      { key: 'pine', x: 1320, y: 420 },
      { key: 'tree', x: 1450, y: 445 },
      { key: 'pine', x: 1580, y: 410 },
      { key: 'tree', x: 1710, y: 435 },
      { key: 'pine', x: 1840, y: 405 },
      { key: 'tree', x: 1970, y: 440 },
      { key: 'flowers', x: 760, y: 480 },
      { key: 'flowers', x: 1420, y: 480 },
      { key: 'tree', x: 350, y: 510 },
      // Left of the board: a tree/stump cluster, a rock pair, gap bushes.
      { key: 'tree', x: 600, y: 620 },
      { key: 'pine', x: 430, y: 700 },
      { key: 'stump', x: 545, y: 665 },
      { key: 'bush', x: 700, y: 660 },
      { key: 'flowers', x: 740, y: 640 },
      { key: 'rock', x: 300, y: 780 },
      { key: 'rock', x: 360, y: 800 },
      { key: 'bush', x: 200, y: 880 },
      { key: 'tree', x: 150, y: 1050 },
      { key: 'pine', x: 280, y: 1150 },
      { key: 'stump', x: 340, y: 1080 },
      { key: 'flowers', x: 500, y: 1180 },
      { key: 'tree', x: 520, y: 1300 },
      // Right of the board: a tree/pine/stump cluster, a rock pair.
      { key: 'tree', x: 1500, y: 640 },
      { key: 'pine', x: 1400, y: 600 },
      { key: 'stump', x: 1440, y: 660 },
      { key: 'bush', x: 1620, y: 700 },
      { key: 'flowers', x: 1560, y: 660 },
      { key: 'rock', x: 1800, y: 800 },
      { key: 'rock', x: 1860, y: 830 },
      { key: 'tree', x: 1960, y: 880 },
      { key: 'flowers', x: 2020, y: 940 },
      { key: 'pine', x: 1900, y: 1060 },
      { key: 'stump', x: 1850, y: 1120 },
      { key: 'tree', x: 1760, y: 1160 },
      { key: 'flowers', x: 1500, y: 1300 },
      // Loose meadow strip below the board.
      { key: 'flowers', x: 300, y: 1420 },
      { key: 'bush', x: 480, y: 1470 },
      { key: 'tree', x: 680, y: 1530 },
      { key: 'flowers', x: 880, y: 1440 },
      { key: 'rock', x: 1060, y: 1490 },
      { key: 'flowers', x: 1240, y: 1460 },
      { key: 'bush', x: 1440, y: 1510 },
      { key: 'tree', x: 1640, y: 1550 },
      { key: 'flowers', x: 1880, y: 1440 },
      { key: 'pine', x: 1980, y: 1570 },
      { key: 'stump', x: 620, y: 1680 },
      { key: 'bush', x: 1330, y: 1630 },
      { key: 'rock', x: 1520, y: 1710 },
    ];
    for (const d of decos) {
      const img = this.add.image(d.x, d.y, d.key).setOrigin(0.5, 1).setDepth(d.y);
      if (d.scale) img.setScale(d.scale);
      // Slight random mirroring so repeated assets don't look stamped.
      if (d.key === 'tree' || d.key === 'pine' || d.key === 'bush') {
        img.setFlipX(Math.random() < 0.5);
      }
    }
  }

  buildHud() {
    const S = window.STRINGS;
    const panel = this.add.graphics().setDepth(8000).setScrollFactor(0);
    panel.fillStyle(0x14210f, 0.66);
    panel.fillRoundedRect(20, 140, 680, 110, 26);
    panel.lineStyle(3, 0xffffff, 0.16);
    panel.strokeRoundedRect(20, 140, 680, 110, 26);
    this.hudPanel = panel;

    const labelStyle = {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#cfe8bd',
    };

    // Left: chickens remaining.
    this.hudChickenLabel = this.add.text(140, 160, S.hudChicken, labelStyle)
      .setOrigin(0.5, 0).setDepth(8000).setScrollFactor(0);
    this.hudChickenIcon = this.add.image(82, 214, 'chicken').setScale(0.7).setDepth(8000).setScrollFactor(0);
    this.chickenText = this.add.text(114, 214, CHICKEN_COUNT + '/' + CHICKEN_COUNT, {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '40px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0, 0.5).setDepth(8000).setScrollFactor(0);

    // Center: running timer.
    this.hudTimeLabel = this.add.text(360, 156, S.hudTime, labelStyle)
      .setOrigin(0.5, 0).setDepth(8000).setScrollFactor(0);
    this.timerText = this.add.text(360, 184, window.Records.formatTime(0), {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '56px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5, 0).setDepth(8000).setScrollFactor(0);

    // Right: best record so far.
    this.hudBestLabel = this.add.text(588, 160, S.hudBest, labelStyle)
      .setOrigin(0.5, 0).setDepth(8000).setScrollFactor(0);
    const best = window.Records.getBestMs();
    this.hudBestText = this.add.text(588, 214, best === null ? '\u2014' : window.Records.formatTime(best), {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#ffe28a',
    }).setOrigin(0.5).setDepth(8000).setScrollFactor(0);
  }

  // Screen-fixed UI was designed for a 720-wide view centered on x=360.
  // Under EXPAND the whole HUD group recenters on the live width as a unit
  // (the top edge stays at its original y). Called once from create() and
  // again on every scale resize.
  layoutUI() {
    const dx = this.scale.width / 2 - 360;
    this.hudPanel.x = dx; // panel geometry is drawn at design coords
    this.hudChickenLabel.x = 140 + dx;
    this.hudChickenIcon.x = 82 + dx;
    this.chickenText.x = 114 + dx;
    this.hudTimeLabel.x = 360 + dx;
    this.timerText.x = 360 + dx;
    this.hudBestLabel.x = 588 + dx;
    this.hudBestText.x = 588 + dx;
  }

  spawnRickyto() {
    const p = tileToWorld(RICKY_COL, RICKY_ROW);
    const feetY = p.y + 22;
    this.shadow = this.add.image(p.x, feetY + 2, 'shadow')
      .setOrigin(0.5, 0.5).setScale(1.45).setDepth(feetY - 2);
    this.ricky = this.add.image(p.x, feetY, 'rickyto-idle-1')
      .setOrigin(0.5, 1).setScale(1.5).setDepth(feetY);
  }

  spawnChickens() {
    // Candidate tiles: not hidden behind the cabin, not on/around Rickyto.
    const pool = [];
    for (let col = 0; col < GRID_COLS; col++) {
      for (let row = 0; row < GRID_ROWS; row++) {
        if (col + row <= 2) continue;
        if (Math.abs(col - RICKY_COL) + Math.abs(row - RICKY_ROW) <= 1) continue;
        pool.push({ col, row });
      }
    }
    this.shuffle(pool);
    const ranks = [];
    for (let r = 0; r < CHICKEN_COUNT; r++) ranks.push(r);
    this.shuffle(ranks);

    for (let i = 0; i < CHICKEN_COUNT; i++) {
      const p = tileToWorld(pool[i].col, pool[i].row);
      const rank = ranks[i];
      // Exponential spread so sizes are unmistakable: rank 0 -> 0.50,
      // rank 9 -> ~2.58.
      const scale = 0.5 * Math.pow(1.2, rank);
      const y = p.y + 12;
      const sprite = this.add.image(p.x, y, 'chicken')
        .setOrigin(0.5, 0.75).setScale(scale).setDepth(y);

      const chicken = {
        sprite: sprite,
        rank: rank,
        baseScale: scale,
        baseY: y,
        bobTween: null,
        shaking: false,
        pulsing: false,
      };
      this.chickens.push(chicken);
      this.startBob(chicken);
    }

    // One scene-level handler instead of per-sprite hit areas: overlapping
    // generous hit rects would let a big chicken steal taps aimed at a small
    // neighbor, so the tap resolves to the nearest chicken center instead.
    this.input.on('pointerdown', (pointer) => {
      // Taps on the HUD strip (screen space) never reach the world.
      if (pointer.y < 265) return;
      let chicken = this.findTappedChicken(pointer.worldX, pointer.worldY);
      if (!chicken) {
        // Lenient assist: a near-miss within 130px of the CURRENT smallest
        // chicken's visual center still counts as tapping it, so fat fingers
        // on a phone don't turn into accidental ground walks.
        const smallest = this.getSmallestChicken();
        if (smallest && smallest.sprite.active) {
          const cx = smallest.sprite.x;
          const cy = smallest.sprite.y - smallest.sprite.displayHeight * 0.25;
          const dx = pointer.worldX - cx;
          const dy = pointer.worldY - cy;
          if (Math.sqrt(dx * dx + dy * dy) <= 130) chicken = smallest;
        }
      }
      if (chicken) {
        this.onChickenTap(chicken, pointer);
      } else if (!this.inputLocked && !this.eating) {
        this.walkToPoint(pointer.worldX, pointer.worldY);
      }
    });
  }

  // Explore: walk to a ground point. This is not progress, so the hint timer
  // (lastProgressTime) is intentionally untouched.
  walkToPoint(wx, wy) {
    const tx = Phaser.Math.Clamp(wx, 80, WORLD_W - 80);
    const ty = Phaser.Math.Clamp(wy, 430, WORLD_H - 90);
    this.walkTargetChicken = null;
    this.walkTarget = { x: tx, y: ty, chicken: null };
    this.setRickyAnim('walk');
    this.ricky.setFlipX(tx < this.ricky.x);
  }

  buildChickenIndicator() {
    // Screen-fixed badge that points at the smallest chicken while it is
    // off-screen. The white disc + chicken stay unrotated; only the little
    // triangle orbits the rim toward the target.
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 0.92);
    bg.fillCircle(0, 0, 34);
    bg.lineStyle(3, 0x2a1f14, 0.85);
    bg.strokeCircle(0, 0, 34);

    const icon = this.add.image(0, 0, 'chicken').setScale(0.62);

    // Points right at rotation 0; with the child parked 46px from center
    // the tip lands ~52px out, just past the disc's rim.
    const arrow = this.add.graphics();
    arrow.fillStyle(0xffffff, 0.92);
    arrow.fillTriangle(6, 0, -12, -11, -12, 11);
    arrow.lineStyle(3, 0x2a1f14, 0.85);
    arrow.strokeTriangle(6, 0, -12, -11, -12, 11);
    arrow.setPosition(46, 0);

    this.indicatorArrow = arrow;
    this.chickenIndicator = this.add.container(0, 0, [bg, icon, arrow])
      .setDepth(8300)
      .setScrollFactor(0)
      .setVisible(false);
  }

  findTappedChicken(wx, wy) {
    let best = null;
    let bestDist = Infinity;
    for (const c of this.chickens) {
      if (!c.sprite.active) continue;
      // Visual center: sprites use origin (0.5, 0.75).
      const cx = c.sprite.x;
      const cy = c.sprite.y - c.sprite.displayHeight * 0.25;
      const dist = Math.sqrt((wx - cx) * (wx - cx) + (wy - cy) * (wy - cy));
      const hitRadius = Math.max(64, c.sprite.displayWidth * 0.7);
      if (dist <= hitRadius && dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    return best;
  }

  shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  startBob(chicken) {
    chicken.bobTween = this.tweens.add({
      targets: chicken.sprite,
      y: chicken.baseY - 3,
      duration: 700 + chicken.rank * 40,
      delay: Math.random() * 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  getSmallestChicken() {
    let best = null;
    for (const c of this.chickens) {
      if (!best || c.rank < best.rank) best = c;
    }
    return best;
  }

  // ------------------------------------------------------------------ input

  onChickenTap(chicken, pointer) {
    if (this.inputLocked || this.celebrating) {
      if (this.eating) {
        // Chewing: a tap on the NEXT smallest chicken (the one being eaten
        // is already out of this.chickens) queues it up, so Rickyto heads
        // there the moment he swallows. Other chickens stay silent.
        if (!this.celebrating && chicken === this.getSmallestChicken()) {
          this.pendingChicken = chicken;
          if (!chicken.pulsing) {
            chicken.pulsing = true;
            this.tweens.add({
              targets: chicken.sprite,
              scaleX: chicken.baseScale * 1.12,
              scaleY: chicken.baseScale * 1.12,
              duration: 140,
              yoyo: true,
              onComplete: () => { chicken.pulsing = false; },
            });
          }
        }
        return;
      }
      // Event lock: queue the smallest chicken so the tap is not lost, then
      // (throttled) explain why Rickyto is not moving yet.
      if (!this.celebrating && chicken === this.getSmallestChicken()) {
        this.pendingChicken = chicken;
      }
      const now = this.time.now;
      if (now - this.lastBusyFeedback >= BUSY_THROTTLE_MS) {
        this.lastBusyFeedback = now;
        window.GameAudio.play('wrong');
        this.showToast(window.STRINGS.busy, 'info');
      }
      return;
    }
    const correct = this.getSmallestChicken();
    if (chicken === correct) {
      if (this.walkTargetChicken === chicken) return; // already on the way
      this.pendingChicken = null; // fresh correct tap supersedes any queue
      this.startWalkToChicken(chicken);
    } else {
      this.wrongFeedback(chicken);
      // Keep movement fluid on the big map: a tap near a wrong chicken still
      // walks Rickyto to the tapped spot instead of pinning him in place.
      this.walkToPoint(pointer.worldX, pointer.worldY);
    }
  }

  wrongFeedback(chicken) {
    const sprite = chicken.sprite;

    sprite.setTint(0xff9090);
    this.time.delayedCall(200, () => { if (sprite.active) sprite.clearTint(); });

    if (!chicken.shaking) {
      chicken.shaking = true;
      const baseX = sprite.x;
      this.tweens.add({
        targets: sprite,
        x: baseX + 7,
        duration: 60,
        yoyo: true,
        repeat: 3,
        onComplete: () => { sprite.x = baseX; chicken.shaking = false; },
      });
    }

    this.showToast(window.STRINGS.pick(window.STRINGS.wrongPiece), 'wrong');

    // Teach the goal: pulse the actual smallest chicken once.
    const smallest = this.getSmallestChicken();
    if (smallest && smallest !== chicken && !smallest.pulsing) {
      smallest.pulsing = true;
      this.tweens.add({
        targets: smallest.sprite,
        scaleX: smallest.baseScale * 1.18,
        scaleY: smallest.baseScale * 1.18,
        duration: 180,
        yoyo: true,
        onComplete: () => { smallest.pulsing = false; },
      });
    }
  }

  showHint() {
    const smallest = this.getSmallestChicken();
    if (!smallest || !smallest.sprite.active) return;
    const sprite = smallest.sprite;

    // Bounce fights the idle bob for the y property, so bob is paused and
    // restarted afterwards instead of layering two y tweens.
    if (smallest.bobTween) { smallest.bobTween.remove(); smallest.bobTween = null; }
    sprite.y = smallest.baseY;
    this.tweens.add({
      targets: sprite,
      y: smallest.baseY - 14,
      duration: 260,
      yoyo: true,
      repeat: 3,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (!sprite.active) return;
        sprite.y = smallest.baseY;
        this.startBob(smallest);
      },
    });

    const sparkle = this.add.image(sprite.x, sprite.y - 56, 'sparkle').setDepth(5000).setScale(0.9);
    this.tweens.add({
      targets: sparkle,
      y: sparkle.y - 26,
      alpha: 0,
      duration: 700,
      ease: 'Cubic.easeOut',
      onComplete: () => sparkle.destroy(),
    });

    // Sometimes also spell the hint out (screen-fixed, finger-safe).
    if (Math.random() < 0.4) {
      this.showToast(window.STRINGS.pick(window.STRINGS.hintLines), 'info');
    }
  }

  // ------------------------------------------------------------- walk & eat

  startWalkToChicken(chicken) {
    this.lastProgressTime = this.time.now;

    // Stop ~30px short of the chicken so Rickyto doesn't stand on it.
    const cx = chicken.sprite.x;
    const cy = chicken.sprite.y;
    const dx = cx - this.ricky.x;
    const dy = cy - this.ricky.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const tx = cx - (dx / dist) * 30;
    const ty = cy - (dy / dist) * 30;

    this.walkTargetChicken = chicken;
    this.walkTarget = { x: tx, y: ty, chicken: chicken };
    this.setRickyAnim('walk');
    this.ricky.setFlipX(tx < this.ricky.x);
  }

  startEating(chicken) {
    this.inputLocked = true;
    this.eating = true;
    this.setRickyAnim('eat');
    this.ricky.setFlipX(chicken.sprite.x < this.ricky.x);

    window.GameAudio.play('chomp');
    this.time.delayedCall(400, () => window.GameAudio.play('chomp'));

    const sprite = chicken.sprite;
    const spotX = sprite.x;
    const spotY = sprite.y;

    this.tweens.killTweensOf(sprite);
    this.tweens.add({
      targets: sprite,
      scaleX: 0,
      scaleY: 0,
      alpha: 0,
      duration: 500,
      delay: 250,
      ease: 'Cubic.easeIn',
      onComplete: () => sprite.destroy(),
    });

    this.burst(spotX, spotY - 24, 4 + Math.floor(Math.random() * 3), 2);
    window.floatText(this, spotX, spotY - 56,
      window.STRINGS.pick(window.STRINGS.eatPraise),
      { color: '#ffe28a', duration: 2600, rise: 110 });

    const idx = this.chickens.indexOf(chicken);
    if (idx !== -1) this.chickens.splice(idx, 1);

    this.time.delayedCall(850, () => {
      this.eating = false;
      this.setRickyAnim('idle');
      this.updateHudCounter();
      if (this.chickens.length === 0) {
        this.winGame();
      } else {
        this.inputLocked = false;
        this.lastProgressTime = this.time.now;
        // A tap queued during the meal sends Rickyto straight to that chicken.
        if (this.pendingChicken) {
          const pending = this.pendingChicken;
          this.pendingChicken = null;
          if (pending.sprite.active && this.chickens.indexOf(pending) !== -1) {
            this.startWalkToChicken(pending);
          }
        }
      }
    });
  }

  updateHudCounter() {
    this.chickenText.setText(this.chickens.length + '/' + CHICKEN_COUNT);
  }

  // ------------------------------------------------------------- pee / poo

  scheduleEvent(minMs, maxMs) {
    if (this.eventTimer) { this.eventTimer.remove(false); this.eventTimer = null; }
    const delay = minMs + Math.random() * (maxMs - minMs);
    this.eventTimer = this.time.delayedCall(delay, this.tryStartEvent, [], this);
  }

  tryStartEvent() {
    this.eventTimer = null;
    if (this.celebrating) return; // game is over; win already cancelled timers
    if (this.eating) {
      // Never interrupt a meal; try again shortly.
      this.eventTimer = this.time.delayedCall(1500, this.tryStartEvent, [], this);
      return;
    }
    this.startEvent();
  }

  startEvent() {
    const S = window.STRINGS;
    this.inputLocked = true;
    this.lastProgressTime = this.time.now;

    // If Rickyto was walking to a chicken, remember it so he resumes once
    // the parent finishes; he stops in place and the chicken stays.
    if (this.walkTargetChicken) {
      this.pendingChicken = this.walkTargetChicken;
    }
    this.walkTarget = null;
    this.walkTargetChicken = null;

    const type = Math.random() < 0.5 ? 'pee' : 'poo';
    // Pee: he lifts a hind leg; poo: he just sits down.
    this.setRickyAnim(type === 'pee' ? 'pee' : 'sit');
    window.GameAudio.play(type);

    let drop = null;
    if (type === 'pee') {
      drop = this.add.image(this.ricky.x + 24, this.ricky.y - 116, 'drop')
        .setDepth(this.ricky.y + 1).setScale(1.2);
      this.tweens.add({
        targets: drop,
        y: drop.y - 10,
        duration: 300,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    this.showBanner(type === 'pee' ? S.peeStart : S.pooStart);

    let mess = null;
    if (type === 'pee') {
      // The puddle lands EARLY, about half a tile BEHIND him (opposite to
      // the way he faces); he keeps peeing until the 1500ms mark.
      this.time.delayedCall(700, () => {
        const facingSign = this.ricky.flipX ? -1 : 1;
        const messX = this.ricky.x - facingSign * 60;
        const messY = this.ricky.y + 2;
        mess = this.add.image(messX, messY, 'pee')
          .setOrigin(0.5, 0.5)
          .setDepth(messY - 2)
          .setScale(0);
        this.tweens.add({ targets: mess, scaleX: 1.35, scaleY: 1.35, duration: 300, ease: 'Back.easeOut' });
      });
    }

    this.time.delayedCall(1500, () => {
      if (drop) { this.tweens.killTweensOf(drop); drop.destroy(); }
      this.setRickyAnim('idle'); // input stays locked until the parent speaks

      if (type === 'poo') {
        // He stands up first; only then does the poop pop in next to him.
        const facingSign = this.ricky.flipX ? -1 : 1;
        const messX = this.ricky.x - facingSign * 48;
        const messY = this.ricky.y + 2;
        mess = this.add.image(messX, messY, 'poop')
          .setOrigin(0.5, 1)
          .setDepth(messY - 2)
          .setScale(0);
        this.tweens.add({ targets: mess, scaleX: 1.35, scaleY: 1.35, duration: 300, ease: 'Back.easeOut' });
      }

      this.parentArrives(type, mess);
    });
  }

  parentArrives(type, mess) {
    const name = Math.random() < 0.5 ? 'iri' : 'santi';
    // Spawn just outside the CURRENT camera view, on the side nearest the mess.
    const cam = this.cameras.main;
    const fromLeft = mess.x < cam.scrollX + cam.width / 2;
    const spawnX = fromLeft ? cam.scrollX - 80 : cam.scrollX + cam.width + 80;
    const targetX = mess.x + (fromLeft ? -74 : 74);
    const py = Phaser.Math.Clamp(mess.y, 430, WORLD_H - 120);

    const parent = this.add.image(spawnX, py, name + '-walk-1')
      .setOrigin(0.5, 1).setScale(1.35).setDepth(py).setFlipX(!fromLeft);

    let frame = 1;
    const walkAnim = this.time.addEvent({
      delay: 160,
      loop: true,
      callback: () => {
        frame = frame === 1 ? 2 : 1;
        if (parent.active) parent.setTexture(name + '-walk-' + frame);
      },
    });

    const duration = Math.abs(targetX - spawnX) / PARENT_SPEED * 1000;
    this.tweens.add({
      targets: parent,
      x: targetX,
      duration: duration,
      ease: 'Linear',
      onComplete: () => {
        walkAnim.remove();
        if (!parent.active) return;
        parent.setTexture(name + '-clean');
        window.GameAudio.play('clean');
        this.burst(mess.x, mess.y - 20, 4, 0);
        this.tweens.add({
          targets: mess,
          alpha: 0,
          duration: 500,
          onComplete: () => { if (mess.active) mess.destroy(); },
        });
        this.time.delayedCall(1100, () => this.showBubble(name, type, parent, fromLeft));
      },
    });
  }

  showBubble(name, type, parent, fromLeft) {
    if (!parent.active) return;
    const S = window.STRINGS;
    const lines = name === 'iri'
      ? (type === 'pee' ? S.iriPeeLines : S.iriPooLines)
      : (type === 'pee' ? S.santiPeeLines : S.santiPooLines);

    window.GameAudio.play('talk');

    // The moment the parent speaks, the banner goes away and play resumes.
    this.hideBanner();
    this.inputLocked = false;
    this.lastProgressTime = this.time.now;

    // Resume a chicken walk the accident interrupted (or queued during it).
    if (this.pendingChicken) {
      const pending = this.pendingChicken;
      this.pendingChicken = null;
      if (pending.sprite.active && this.chickens.indexOf(pending) !== -1) {
        this.startWalkToChicken(pending);
      }
    }

    const text = this.add.text(0, 0, S.pick(lines), {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#3a2a17',
      align: 'center',
      wordWrap: { width: 500, useAdvancedWrap: true },
    }).setOrigin(0.5);

    const w = text.width + 56;
    const h = text.height + 36;
    // World-space bubble, but kept inside the CURRENT camera view.
    const cam = this.cameras.main;
    const bubbleX = Phaser.Math.Clamp(parent.x, cam.scrollX + w / 2 + 16, cam.scrollX + cam.width - w / 2 - 16);
    const bubbleY = parent.y - parent.displayHeight - 26 - h / 2;
    const tailX = Phaser.Math.Clamp(parent.x - bubbleX, -w / 2 + 24, w / 2 - 24);

    const g = this.add.graphics();
    g.fillStyle(0xffffff, 0.97);
    g.fillTriangle(tailX - 13, h / 2 - 10, tailX + 13, h / 2 - 10, tailX, h / 2 + 18);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
    g.lineStyle(4, 0x3a2a17, 0.2);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 20);

    const bubble = this.add.container(bubbleX, bubbleY, [g, text]).setDepth(8600);
    bubble.setScale(0.6);
    bubble.setAlpha(0);
    this.tweens.add({
      targets: bubble,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });

    this.time.delayedCall(1700, () => {
      this.tweens.add({
        targets: bubble,
        alpha: 0,
        y: bubbleY - 16,
        duration: 250,
        onComplete: () => bubble.destroy(),
      });
      this.parentWalkBack(parent, name, fromLeft);
      this.scheduleEvent(13000, 19000); // next accident, 13-19s later
    });
  }

  parentWalkBack(parent, name, fromLeft) {
    if (!parent.active) return;
    parent.setFlipX(fromLeft);
    let frame = 1;
    const walkAnim = this.time.addEvent({
      delay: 160,
      loop: true,
      callback: () => {
        frame = frame === 1 ? 2 : 1;
        if (parent.active) parent.setTexture(name + '-walk-' + frame);
      },
    });
    // Exit just outside whatever the camera sees right now.
    const cam = this.cameras.main;
    const exitX = fromLeft ? cam.scrollX - 110 : cam.scrollX + cam.width + 110;
    const duration = Math.abs(exitX - parent.x) / PARENT_SPEED * 1000;
    this.tweens.add({
      targets: parent,
      x: exitX,
      duration: duration,
      ease: 'Linear',
      onComplete: () => {
        walkAnim.remove();
        if (parent.active) parent.destroy();
      },
    });
  }

  // ------------------------------------------------------------------ toast

  // Screen-fixed feedback panel the player's finger can never cover. Only
  // one toast exists at a time; a new one replaces the old one outright.
  showToast(msg, kind) {
    if (this.toastTimer) { this.toastTimer.remove(false); this.toastTimer = null; }
    if (this.toast) {
      this.tweens.killTweensOf(this.toast);
      this.toast.destroy();
      this.toast = null;
    }

    const text = this.add.text(0, 0, msg, {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '40px',
      fontStyle: 'bold',
      color: '#ffffff',
      align: 'center',
      wordWrap: { width: 560, useAdvancedWrap: true },
    }).setOrigin(0.5);

    const w = text.width + 64;  // ~32px horizontal padding
    const h = text.height + 48; // ~24px vertical padding
    const g = this.add.graphics();
    g.fillStyle(kind === 'wrong' ? 0x7a2b1d : 0x1c2b1a, 0.92);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 22);

    const toast = this.add.container(this.scale.width / 2, 430, [g, text])
      .setDepth(8400)
      .setScrollFactor(0);
    toast.setScale(0.7);
    toast.setAlpha(0);
    this.toast = toast;

    this.tweens.add({
      targets: toast,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      duration: 200,
      ease: 'Back.easeOut',
    });

    this.toastTimer = this.time.delayedCall(2100, () => {
      this.toastTimer = null;
      if (this.toast !== toast) return; // superseded by a newer toast
      this.toast = null;
      this.tweens.add({
        targets: toast,
        alpha: 0,
        duration: 250,
        onComplete: () => toast.destroy(),
      });
    });
  }

  // ---------------------------------------------------------------- banner

  showBanner(msg) {
    this.hideBanner();
    const text = this.add.text(0, 0, msg, {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '34px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);
    const w = text.width + 64;
    const h = 84;
    const g = this.add.graphics();
    g.fillStyle(0x1c2b1a, 0.88);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    g.lineStyle(4, 0xffffff, 0.35);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 22);

    this.banner = this.add.container(this.scale.width / 2, 330, [g, text]).setDepth(8500).setScrollFactor(0);
    this.banner.setScale(0.7);
    this.banner.setAlpha(0);
    this.tweens.add({
      targets: this.banner,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      duration: 250,
      ease: 'Back.easeOut',
    });
  }

  hideBanner() {
    if (!this.banner) return;
    const old = this.banner;
    this.banner = null;
    this.tweens.add({
      targets: old,
      alpha: 0,
      scaleX: 0.8,
      scaleY: 0.8,
      duration: 180,
      onComplete: () => old.destroy(),
    });
  }

  // -------------------------------------------------------------- countdown

  startCountdown() {
    const seq = ['3', '2', '1', window.STRINGS.countdownGo];
    let i = 0;
    const step = () => {
      const isGo = i === seq.length - 1;
      const t = this.add.text(this.scale.width / 2, this.scale.height / 2, seq[i], {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: isGo ? '120px' : '150px',
        fontStyle: 'bold',
        color: isGo ? '#ffe28a' : '#ffffff',
        stroke: '#3a2a17',
        strokeThickness: 12,
      }).setOrigin(0.5).setDepth(9000).setScrollFactor(0).setScale(0.2);

      this.tweens.add({
        targets: t,
        scaleX: isGo ? 1.25 : 1,
        scaleY: isGo ? 1.25 : 1,
        duration: 240,
        ease: 'Back.easeOut',
      });
      this.tweens.add({
        targets: t,
        alpha: 0,
        duration: 220,
        delay: isGo ? 460 : 380,
        onComplete: () => t.destroy(),
      });
      window.GameAudio.play(isGo ? 'go' : 'countdown');

      i++;
      if (i < seq.length) {
        this.time.delayedCall(650, step);
      } else {
        this.time.delayedCall(650, () => {
          this.inputLocked = false;
          this.startTime = this.time.now;
          this.lastProgressTime = this.time.now;
          this.scheduleEvent(9000, 14000); // first accident, 9-14s in
        });
      }
    };
    step();
  }

  // -------------------------------------------------------------------- win

  winGame() {
    this.inputLocked = true;
    this.celebrating = true;
    this.timeFrozen = true;
    this.pendingChicken = null;
    const finalMs = Math.round(this.time.now - this.startTime);
    this.elapsedMs = finalMs;
    this.timerText.setText(window.Records.formatTime(finalMs));

    if (this.eventTimer) { this.eventTimer.remove(false); this.eventTimer = null; }
    window.GameAudio.play('win');

    const winText = this.add.text(this.scale.width / 2, this.scale.height / 2, window.STRINGS.win, {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '56px',
      fontStyle: 'bold',
      color: '#ffe28a',
      stroke: '#3a2a17',
      strokeThickness: 12,
      align: 'center',
    }).setOrigin(0.5).setDepth(9000).setScrollFactor(0).setScale(0.2);
    this.tweens.add({ targets: winText, scaleX: 1, scaleY: 1, duration: 550, ease: 'Back.easeOut' });

    this.burst(this.ricky.x, this.ricky.y - 60, 7, 7);

    const result = window.Records.submitTime(finalMs);
    this.time.delayedCall(1700, () => {
      this.scene.start('GameOverScene', {
        timeMs: finalMs,
        isNewBest: result.isNewBest,
        rank: result.rank,
        bestMs: result.bestMs,
      });
    });
  }

  // ---------------------------------------------------------------- helpers

  setRickyAnim(name) {
    if (this.rickyAnim === name) return;
    this.rickyAnim = name;
    this.rickyFrame = 1;
    this.lastFrameSwap = this.time.now;
    this.ricky.setTexture('rickyto-' + name + '-1');
  }

  updateRickyDepth() {
    this.ricky.setDepth(this.ricky.y);
    this.shadow.setPosition(this.ricky.x, this.ricky.y + 2);
    this.shadow.setDepth(this.ricky.y - 2);
  }

  updateChickenIndicator() {
    const ind = this.chickenIndicator;
    const smallest = this.chickens.length > 0 ? this.getSmallestChicken() : null;
    if (this.startTime === null || this.celebrating || !smallest) {
      ind.setVisible(false);
      return;
    }
    const cam = this.cameras.main;
    const viewW = cam.width;   // live view size (EXPAND): not always 720x1560
    const viewH = cam.height;
    const sx = smallest.sprite.x - cam.scrollX;
    const sy = smallest.sprite.y - cam.scrollY;
    if (sx >= 40 && sx <= viewW - 40 && sy >= 180 && sy <= viewH - 40) {
      ind.setVisible(false); // already visible on screen
      return;
    }
    const ix = Phaser.Math.Clamp(sx, 64, viewW - 64);
    const iy = Phaser.Math.Clamp(sy, 330, viewH - 90);
    ind.setVisible(true);
    ind.setPosition(ix, iy);
    const angle = Phaser.Math.Angle.Between(ix, iy, sx, sy);
    this.indicatorArrow.setRotation(angle);
    this.indicatorArrow.setPosition(Math.cos(angle) * 46, Math.sin(angle) * 46);
  }

  burst(x, y, sparkles, hearts) {
    const total = sparkles + hearts;
    for (let i = 0; i < total; i++) {
      const key = i < sparkles ? 'sparkle' : 'heart';
      const angle = Math.random() * Math.PI * 2;
      const dist = 34 + Math.random() * 52;
      const size = 0.6 + Math.random() * 0.5;
      const p = this.add.image(x, y, key).setDepth(5000).setScale(0.2);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist - 24,
        alpha: 0,
        scaleX: size,
        scaleY: size,
        duration: 550 + Math.random() * 350,
        ease: 'Cubic.easeOut',
        onComplete: (tw, targets) => targets[0].destroy(),
      });
    }
  }

  // ----------------------------------------------------------------- update

  update(time, delta) {
    if (!this.ready) return;

    // Timer: excludes the countdown, keeps running during pee/poo events.
    if (this.startTime !== null && !this.timeFrozen) {
      this.elapsedMs = time - this.startTime;
      const formatted = window.Records.formatTime(this.elapsedMs);
      if (formatted !== this.lastTimerText) {
        this.lastTimerText = formatted;
        this.timerText.setText(formatted);
      }
    }

    // Rickyto's manual two-frame animation.
    const interval = ANIM_INTERVAL[this.rickyAnim];
    if (time - this.lastFrameSwap >= interval) {
      this.lastFrameSwap = time;
      this.rickyFrame = this.rickyFrame === 1 ? 2 : 1;
      this.ricky.setTexture('rickyto-' + this.rickyAnim + '-' + this.rickyFrame);
    }

    // Straight-line walking toward the tapped chicken or ground point.
    if (this.walkTarget) {
      const wt = this.walkTarget;
      const dx = wt.x - this.ricky.x;
      const dy = wt.y - this.ricky.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const step = RICKY_SPEED * Math.min(delta, 50) / 1000;
      if (dist <= 8 || step >= dist) {
        this.ricky.setPosition(wt.x, wt.y);
        this.walkTarget = null;
        this.walkTargetChicken = null;
        this.updateRickyDepth();
        if (wt.chicken) {
          this.startEating(wt.chicken);
        } else {
          this.setRickyAnim('idle'); // explore tap: just stop there
        }
      } else {
        this.ricky.x += (dx / dist) * step;
        this.ricky.y += (dy / dist) * step;
        this.updateRickyDepth();
        if (time - this.lastWalkSfx >= 220) {
          this.lastWalkSfx = time;
          window.GameAudio.play('walk');
        }
      }
    }

    // Hint after 6.5s without a correct tap (only while input is unlocked).
    if (!this.inputLocked && !this.celebrating && this.startTime !== null && this.chickens.length > 0) {
      if (time - this.lastProgressTime >= HINT_DELAY_MS) {
        this.lastProgressTime = time;
        this.showHint();
      }
    }

    // Screen-fixed arrow badge toward the smallest off-screen chicken.
    this.updateChickenIndicator();
  }
};
