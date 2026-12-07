// Pointer interaction: immediate piece drag, click-to-preview, snap release,
// and 2.5x magnifier (press-drag or click-toggle).
(function (global) {
  'use strict';

  const Audio = global.JigsawAudio;
  const SNAP_TOLERANCE = 0.55;
  const DRAG_THRESHOLD_PX = 5;

  function setupInput(els, state, renderer, hooks) {
    function cancelInteractions() {
      let changed = false;
      if (state.drag) {
        state.drag = null;
        hooks.renderTray();
        changed = true;
      }
      if (state.magnifier.draggingBtn) {
        state.magnifier.draggingBtn = false;
        state.magnifier.pointerId = null;
        state.magnifier.active = false;
        changed = true;
      }
      if (changed) {
        renderer.scheduleOverlay();
      }
    }

    function startPieceDragFromSlot(e, slotEl) {
      if (state.phase !== 'play' || state.magnifier.locked || state.drag) return;
      Audio.unlock();
      const pieceId = Number(slotEl.dataset.pieceId);
      const piece = state.pieces.find(function (p) { return p.id === pieceId; });
      if (!piece || state.placedIds.has(pieceId)) return;

      e.preventDefault();
      const sr = renderer.getStageRect();
      const slotR = slotEl.getBoundingClientRect();
      state.drag = {
        piece: piece,
        pointerId: e.pointerId,
        startX: e.clientX - sr.left,
        startY: e.clientY - sr.top,
        x: e.clientX - sr.left,
        y: e.clientY - sr.top,
        startedDrag: false,
        isTouch: e.pointerType === 'touch',
        slotCenterX: (slotR.left + slotR.width / 2) - sr.left,
        slotCenterY: (slotR.top + slotR.height / 2) - sr.top,
        slotW: slotR.width,
        slotH: slotR.height
      };
      if (slotEl.setPointerCapture) {
        try { slotEl.setPointerCapture(e.pointerId); } catch (_) {}
      }
    }

    // Allow grabbing a currently lifted preview piece directly or dismissing it on board tap
    els.stage.addEventListener('pointerdown', function (e) {
      if (state.phase !== 'play') return;
      if (e.target.closest('.tray-slot') || e.target.closest('.top-bar') || e.target.closest('.mag-btn') || e.target.closest('.page-btn') || e.target.closest('.ad-place-btn')) {
        return;
      }
      const sr = renderer.getStageRect();
      const lx = e.clientX - sr.left;
      const ly = e.clientY - sr.top;

      if (state.magnifier.locked) {
        state.magnifier.active = true;
        state.magnifier.x = lx;
        state.magnifier.y = ly;
        renderer.scheduleOverlay();
        return;
      }

      if (!state.drag && state.previewedPieceId != null && state.layout) {
        const metrics = renderer.boardPieceScreenSize();
        const pr = renderer.getPreviewPieceRect(metrics, sr);
        const piece = state.pieces.find(function (p) { return p.id === state.previewedPieceId; });
        if (
          piece && !state.placedIds.has(piece.id) && pr &&
          lx >= pr.left && lx <= pr.left + pr.width &&
          ly >= pr.top && ly <= pr.top + pr.height
        ) {
          e.preventDefault();
          state.drag = {
            piece: piece,
            pointerId: e.pointerId,
            startX: lx,
            startY: ly,
            x: lx,
            y: ly,
            startedDrag: false,
            isTouch: e.pointerType === 'touch',
            slotCenterX: pr.slotCenterX,
            slotCenterY: pr.slotCenterY,
            slotW: pr.slotW,
            slotH: pr.slotH
          };
          return;
        }
        state.previewedPieceId = null;
        hooks.renderTray();
        renderer.scheduleOverlay();
      }
    });

    global.addEventListener('pointermove', function (e) {
      if (state.phase === 'play' && state.magnifier.draggingBtn && e.pointerId === state.magnifier.pointerId) {
        const sr = renderer.getStageRect();
        state.magnifier.x = e.clientX - sr.left;
        state.magnifier.y = e.clientY - sr.top;
        state.magnifier.active = true;
        renderer.scheduleOverlay();
        return;
      }

      if (!state.drag || e.pointerId !== state.drag.pointerId) return;
      const sr = renderer.getStageRect();
      const nx = e.clientX - sr.left;
      const ny = e.clientY - sr.top;
      state.drag.x = nx;
      state.drag.y = ny;

      if (!state.drag.startedDrag) {
        if (Math.hypot(nx - state.drag.startX, ny - state.drag.startY) >= DRAG_THRESHOLD_PX) {
          state.drag.startedDrag = true;
          state.previewedPieceId = null;
          hooks.renderTray();
        }
      }
      if (state.drag.startedDrag) {
        renderer.scheduleOverlay();
      }
    });

    function finishPointer(e) {
      if (state.magnifier.draggingBtn && e.pointerId === state.magnifier.pointerId) {
        const sr = renderer.getStageRect();
        const moved = Math.hypot((e.clientX - sr.left) - state.magnifier.downX, (e.clientY - sr.top) - state.magnifier.downY);
        state.magnifier.draggingBtn = false;
        state.magnifier.pointerId = null;
        if (moved < 8) {
          state.magnifier.locked = !state.magnifier.locked;
          state.magnifier.active = false;
          els.btnMagnifier.classList.toggle('is-active', state.magnifier.locked);
          els.btnMagnifier.setAttribute('aria-pressed', state.magnifier.locked ? 'true' : 'false');
          Audio.playButton();
        } else {
          state.magnifier.active = false;
        }
        renderer.scheduleOverlay();
        return;
      }

      if (!state.drag || e.pointerId !== state.drag.pointerId) return;
      const drag = state.drag;
      state.drag = null;

      if (!drag.startedDrag) {
        state.previewedPieceId = state.previewedPieceId === drag.piece.id ? null : drag.piece.id;
        hooks.renderTray();
        renderer.scheduleOverlay();
        return;
      }

      const metrics = renderer.boardPieceScreenSize();
      const liftY = drag.isTouch ? 58 : 0;
      const dropX = drag.x;
      const dropY = drag.y - liftY;
      const br = metrics.board;

      const insideBoard =
        dropX >= br.left && dropX <= br.left + br.width &&
        dropY >= br.top && dropY <= br.top + br.height;

      const targetCenterX = br.left + (drag.piece.col + 0.5) * metrics.cellW;
      const targetCenterY = br.top + (drag.piece.row + 0.5) * metrics.cellH;
      const snapRadius = Math.min(metrics.cellW, metrics.cellH) * SNAP_TOLERANCE;
      const dist = Math.hypot(dropX - targetCenterX, dropY - targetCenterY);

      if (insideBoard && dist < snapRadius) {
        state.placedIds.add(drag.piece.id);
        state.snapFlash = { row: drag.piece.row, col: drag.piece.col, startTime: performance.now(), dur: 360 };
        Audio.playSnap();
        renderer.resizeAndRender();
        hooks.renderTray();
        renderer.scheduleOverlay();
        hooks.checkCompletion();
      } else {
        Audio.playMiss();
        state.returnAnim = {
          piece: drag.piece,
          fromX: dropX,
          fromY: dropY,
          fromW: metrics.drawW,
          fromH: metrics.drawH,
          toX: drag.slotCenterX,
          toY: drag.slotCenterY,
          toW: drag.slotW * 0.9,
          toH: drag.slotH * 0.9,
          startTime: performance.now(),
          dur: 230
        };
        renderer.scheduleOverlay();
      }
    }

    global.addEventListener('pointerup', finishPointer);
    global.addEventListener('pointercancel', function (e) {
      const matchesDrag = state.drag && e.pointerId === state.drag.pointerId;
      const matchesMag = state.magnifier.draggingBtn && e.pointerId === state.magnifier.pointerId;
      if (matchesDrag || matchesMag) cancelInteractions();
    });
    global.addEventListener('blur', cancelInteractions);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) cancelInteractions();
    });

    els.stage.addEventListener('pointermove', function (e) {
      if (state.phase === 'play' && state.magnifier.locked && !state.magnifier.draggingBtn) {
        const sr = renderer.getStageRect();
        state.magnifier.active = true;
        state.magnifier.x = e.clientX - sr.left;
        state.magnifier.y = e.clientY - sr.top;
        renderer.scheduleOverlay();
      }
    });
    els.stage.addEventListener('pointerleave', function () {
      if (state.magnifier.locked && !state.magnifier.draggingBtn) {
        state.magnifier.active = false;
        renderer.scheduleOverlay();
      }
    });

    els.btnMagnifier.addEventListener('pointerdown', function (e) {
      if (state.phase !== 'play') return;
      e.preventDefault();
      Audio.unlock();
      const sr = renderer.getStageRect();
      state.magnifier.draggingBtn = true;
      state.magnifier.pointerId = e.pointerId;
      state.magnifier.downX = e.clientX - sr.left;
      state.magnifier.downY = e.clientY - sr.top;
      state.magnifier.x = state.magnifier.downX;
      state.magnifier.y = state.magnifier.downY;
      if (els.btnMagnifier.setPointerCapture) {
        try { els.btnMagnifier.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    return {
      startPieceDragFromSlot: startPieceDragFromSlot,
      cancelInteractions: cancelInteractions
    };
  }

  global.JigsawInput = {
    setupInput: setupInput
  };
})(window);
