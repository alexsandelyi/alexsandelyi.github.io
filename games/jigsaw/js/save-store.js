// Two-slot save/load store using localStorage.
(function (global) {
  'use strict';

  const KEY_PREFIX = 'ilbbang_jigsaw_slot_';

  function keyFor(slot) {
    return KEY_PREFIX + String(slot);
  }

  function hasSlot(slot) {
    try {
      return !!localStorage.getItem(keyFor(slot));
    } catch (_) {
      return false;
    }
  }

  function saveSlot(slot, payload) {
    try {
      const data = {
        v: 1,
        breedId: payload.breedId,
        gridMode: payload.gridMode,
        rows: payload.rows,
        cols: payload.cols,
        seed: payload.seed,
        placedIds: Array.from(payload.placedIds),
        pieceOrder: payload.pieceOrder.slice(),
        savedAt: Date.now()
      };
      localStorage.setItem(keyFor(slot), JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadSlot(slot) {
    try {
      const raw = localStorage.getItem(keyFor(slot));
      if (!raw) return { status: 'missing' };
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed.breedId !== 'string' ||
        typeof parsed.rows !== 'number' ||
        typeof parsed.cols !== 'number' ||
        !Array.isArray(parsed.placedIds) ||
        !Array.isArray(parsed.pieceOrder)
      ) {
        localStorage.removeItem(keyFor(slot));
        return { status: 'corrupted' };
      }
      return { status: 'ok', data: parsed };
    } catch (_) {
      try { localStorage.removeItem(keyFor(slot)); } catch (__) {}
      return { status: 'corrupted' };
    }
  }

  function describeSlot(slot) {
    const res = loadSlot(slot);
    if (res.status !== 'ok') return null;
    const d = res.data;
    const breed = global.JigsawCatalog.findBreed(d.breedId);
    const total = d.rows * d.cols;
    return breed.name + ' (' + d.placedIds.length + '/' + total + ')';
  }

  global.JigsawSaveStore = {
    hasSlot: hasSlot,
    saveSlot: saveSlot,
    loadSlot: loadSlot,
    describeSlot: describeSlot
  };
})(window);
