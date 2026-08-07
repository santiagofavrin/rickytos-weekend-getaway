// Best-time records persisted in localStorage.
(function () {
  'use strict';

  var RECORDS_KEY = ['rickyto', 'finde', 'records', 'v1'].join('-');
  var MAX_ENTRIES = 5;

  function load() {
    try {
      var raw = localStorage.getItem(RECORDS_KEY);
      if (!raw) return [];
      var data = JSON.parse(raw);
      if (!Array.isArray(data)) return [];
      return data.filter(function (e) {
        return e && typeof e.ms === 'number' && e.ms > 0;
      });
    } catch (err) {
      return [];
    }
  }

  function save(list) {
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(list));
    } catch (err) {
      // Storage may be unavailable (private mode); records just won't persist.
    }
  }

  window.Records = {
    // Best (lowest) time in ms, or null if no records yet.
    getBestMs: function () {
      var list = load();
      return list.length ? list[0].ms : null;
    },

    // Up to 5 entries sorted ascending: [{ ms, date }]
    getTopTimes: function () {
      return load();
    },

    // Registers a finished run. Returns { isNewBest, rank, bestMs }.
    // rank is 1-based position in the top list, or null if not in top 5.
    submitTime: function (ms) {
      var list = load();
      var wasBest = list.length ? list[0].ms : Infinity;
      list.push({ ms: ms, date: new Date().toISOString().slice(0, 10) });
      list.sort(function (a, b) { return a.ms - b.ms; });
      var rank = null;
      for (var i = 0; i < list.length && i < MAX_ENTRIES; i++) {
        if (list[i].ms === ms) { rank = i + 1; break; }
      }
      list = list.slice(0, MAX_ENTRIES);
      save(list);
      return {
        isNewBest: ms < wasBest,
        rank: rank,
        bestMs: list[0].ms,
      };
    },

    // Formats ms as "m:ss.d" (e.g. 83450 -> "1:23.4").
    formatTime: function (ms) {
      var totalSec = ms / 1000;
      var m = Math.floor(totalSec / 60);
      var s = Math.floor(totalSec % 60);
      var d = Math.floor((totalSec % 1) * 10);
      return m + ':' + (s < 10 ? '0' : '') + s + '.' + d;
    },
  };
})();
