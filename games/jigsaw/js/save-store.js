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

  function isValidPieceList(list, total, requireAll) {
    if (!Array.isArray(list)) return false;
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const id = list[i];
      if (!Number.isInteger(id) || id < 0 || id >= total) return false;
      seen.add(id);
    }
    if (requireAll) return list.length === total && seen.size === total;
    return true;
  }

  function loadSlot(slot) {
    try {
      const raw = localStorage.getItem(keyFor(slot));
      if (!raw) return { status: 'missing' };
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed.breedId !== 'string' ||
        !Number.isInteger(parsed.rows) || parsed.rows <= 0 || parsed.rows > 16 ||
        !Number.isInteger(parsed.cols) || parsed.cols <= 0 || parsed.cols > 16 ||
        typeof parsed.seed !== 'number' || !Number.isFinite(parsed.seed)
      ) {
        localStorage.removeItem(keyFor(slot));
        return { status: 'corrupted' };
      }
      const total = parsed.rows * parsed.cols;
      if (!isValidPieceList(parsed.pieceOrder, total, true) || !isValidPieceList(parsed.placedIds, total, false)) {
        localStorage.removeItem(keyFor(slot));
        return { status: 'corrupted' };
      }
      parsed.placedIds = Array.from(new Set(parsed.placedIds));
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
    if (!(total > 0)) return null;
    return breed.name + ' (' + d.placedIds.length + '/' + total + ')';
  }

  global.JigsawSaveStore = {
    hasSlot: hasSlot,
    saveSlot: saveSlot,
    loadSlot: loadSlot,
    describeSlot: describeSlot
  };
})(window);
