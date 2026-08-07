// Boot scene: builds all runtime textures, then routes to the right scene.
(function () {
  'use strict';

  class BootScene extends Phaser.Scene {
    constructor() {
      super('BootScene');
    }

    create() {
      window.createGameTextures(this);

      // Allow deep-linking straight into gameplay via ?scene=game (for testing).
      var target = new URLSearchParams(location.search).get('scene');
      if (target === 'game') {
        this.scene.start('GameScene');
      } else {
        this.scene.start('MenuScene');
      }
    }
  }

  window.BootScene = BootScene;
})();
