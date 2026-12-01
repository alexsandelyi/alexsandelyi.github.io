// Board, overlay (floating preview/drag/return animation), and 2.5x magnifier renderer.
(function (global) {
  'use strict';

  const Builder = global.JigsawPieceBuilder;
  const MAG_RADIUS = 64;
  const MAG_ZOOM = 2.5;

  function drawCoverImage(ctx, img, w, h) {
    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = w / h;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = img.naturalHeight * dstRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / dstRatio;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  }

  function createRenderer(els, state, callbacks) {
    let overlayRaf = 0;

    function getStageRect() {
      return els.stage.getBoundingClientRect();
    }

    function getBoardRectInStage() {
      const sr = getStageRect();
      const br = els.boardFrame.getBoundingClientRect();
      return {
        left: br.left - sr.left,
        top: br.top - sr.top,
        width: br.width,
        height: br.height
      };
    }

    function boardPieceScreenSize() {
      const br = getBoardRectInStage();
      const cellW = br.width / state.cols;
      const cellH = br.height / state.rows;
      const scaleX = cellW / state.layout.cellW;
      const scaleY = cellH / state.layout.cellH;
      return {
        cellW: cellW,
        cellH: cellH,
        drawW: state.layout.pieceW * scaleX,
        drawH: state.layout.pieceH * scaleY,
        marginX: state.layout.knobMargin * scaleX,
        marginY: state.layout.knobMargin * scaleY,
        board: br
      };
    }

    function getPreviewPieceRect(metrics, sr) {
      if (state.previewedPieceId == null) return null;
      const slotEl = els.trayRow.querySelector('[data-piece-id="' + state.previewedPieceId + '"]');
      if (!slotEl) return null;
      const slotR = slotEl.getBoundingClientRect();
      const cx = Math.max(
        metrics.drawW / 2 + 8,
        Math.min(sr.width - metrics.drawW / 2 - 8, (slotR.left + slotR.width / 2) - sr.left)
      );
      const cy = (slotR.top - sr.top) - metrics.drawH / 2 - 20;
      return {
        left: cx - metrics.drawW / 2,
        top: cy - metrics.drawH / 2,
        width: metrics.drawW,
        height: metrics.drawH,
        slotCenterX: (slotR.left + slotR.width / 2) - sr.left,
        slotCenterY: (slotR.top + slotR.height / 2) - sr.top,
        slotW: slotR.width,
        slotH: slotR.height
      };
    }

    function renderBoard(bw, bh, dpr) {
      const ctx = els.boardCanvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, bw, bh);

      if (state.phase === 'select' || state.phase === 'prepare') {
        if (state.currentImage) {
          drawCoverImage(ctx, state.currentImage, bw, bh);
        }
        if (state.edges && (state.phase === 'prepare' || state.previewGridVisible)) {
          Builder.drawJigsawGrid(ctx, bw, bh, state.rows, state.cols, state.edges, {
            strokeWidth: 2,
            baseColor: state.phase === 'prepare' ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.62)'
          });
        }
        return;
      }

      if (state.phase === 'play' && state.layout) {
        ctx.fillStyle = 'rgba(10, 14, 22, 0.28)';
        ctx.fillRect(0, 0, bw, bh);

        const cellW = bw / state.cols;
        const cellH = bh / state.rows;

        // Faint cell boundary guides for visual alignment
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let c = 1; c < state.cols; c++) {
          const x = Math.round(c * cellW) + 0.5;
          ctx.moveTo(x, 0);
          ctx.lineTo(x, bh);
        }
        for (let r = 1; r < state.rows; r++) {
          const y = Math.round(r * cellH) + 0.5;
          ctx.moveTo(0, y);
          ctx.lineTo(bw, y);
        }
        ctx.stroke();
        ctx.restore();

        const scaleX = cellW / state.layout.cellW;
        const scaleY = cellH / state.layout.cellH;
        const drawW = state.layout.pieceW * scaleX;
        const drawH = state.layout.pieceH * scaleY;
        const marginX = state.layout.knobMargin * scaleX;
        const marginY = state.layout.knobMargin * scaleY;

        for (let i = 0; i < state.pieces.length; i++) {
          const piece = state.pieces[i];
          if (!state.placedIds.has(piece.id)) continue;
          ctx.drawImage(piece.canvas, piece.col * cellW - marginX, piece.row * cellH - marginY, drawW, drawH);
        }

        if (state.snapFlash) {
          const t = (performance.now() - state.snapFlash.startTime) / state.snapFlash.dur;
          if (t < 1) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 240, 150,' + (1 - t) * 0.9 + ')';
            ctx.lineWidth = 3;
            ctx.strokeRect(
              state.snapFlash.col * cellW + 1,
              state.snapFlash.row * cellH + 1,
              cellW - 2,
              cellH - 2
            );
            ctx.restore();
          } else {
            state.snapFlash = null;
          }
        }
      }
    }

    function drawMagnifierLens(ctx, sw, sh, metrics) {
      const mx = state.magnifier.x;
      const my = state.magnifier.y;
      const lensX = Math.max(MAG_RADIUS + 8, Math.min(sw - MAG_RADIUS - 8, mx));
      const lensY = Math.max(MAG_RADIUS + 8, Math.min(sh - MAG_RADIUS - 8, my - 92));
      const br = metrics.board;

      ctx.save();
      ctx.beginPath();
      ctx.arc(lensX, lensY, MAG_RADIUS, 0, Math.PI * 2);
      ctx.closePath();
      ctx.save();
      ctx.clip();

      ctx.fillStyle = '#181410';
      ctx.fillRect(lensX - MAG_RADIUS, lensY - MAG_RADIUS, MAG_RADIUS * 2, MAG_RADIUS * 2);

      ctx.translate(lensX, lensY);
      ctx.scale(MAG_ZOOM, MAG_ZOOM);
      ctx.translate(-mx, -my);

      ctx.drawImage(els.boardCanvas, br.left, br.top, br.width, br.height);

      const sr = getStageRect();
      const slotCanvases = els.trayRow.querySelectorAll('.tray-slot canvas');
      for (let i = 0; i < slotCanvases.length; i++) {
        const c = slotCanvases[i];
        const cr = c.getBoundingClientRect();
        ctx.drawImage(c, cr.left - sr.left, cr.top - sr.top, cr.width, cr.height);
      }

      ctx.restore();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 10;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(lensX, lensY, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
      ctx.restore();
    }

    function renderOverlayFrame() {
      overlayRaf = 0;
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const sr = getStageRect();
      const sw = Math.max(1, sr.width);
      const sh = Math.max(1, sr.height);
      const ctx = els.overlayCanvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, sw, sh);

      if (state.phase !== 'play' || !state.layout) return;

      const metrics = boardPieceScreenSize();
      let keepAnimating = false;

      if (state.snapFlash) {
        const br = els.boardFrame.getBoundingClientRect();
        renderBoard(Math.max(1, Math.round(br.width)), Math.max(1, Math.round(br.height)), dpr);
        if (state.snapFlash) keepAnimating = true;
      }

      if (state.returnAnim) {
        const a = state.returnAnim;
        const t = Math.min(1, (performance.now() - a.startTime) / a.dur);
        const ease = 1 - Math.pow(1 - t, 3);
        const cx = a.fromX + (a.toX - a.fromX) * ease;
        const cy = a.fromY + (a.toY - a.fromY) * ease;
        const cw = a.fromW + (a.toW - a.fromW) * ease;
        const ch = a.fromH + (a.toH - a.fromH) * ease;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 10;
        ctx.drawImage(a.piece.canvas, cx - cw / 2, cy - ch / 2, cw, ch);
        ctx.restore();
        if (t < 1) {
          keepAnimating = true;
        } else {
          state.returnAnim = null;
          if (callbacks.onReturnDone) callbacks.onReturnDone();
        }
      }

      if (state.previewedPieceId != null && (!state.drag || !state.drag.startedDrag)) {
        const p = state.pieces.find(function (item) { return item.id === state.previewedPieceId; });
        const pr = p ? getPreviewPieceRect(metrics, sr) : null;
        if (p && pr) {
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.48)';
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 6;
          ctx.drawImage(p.canvas, pr.left, pr.top, pr.width, pr.height);
          ctx.restore();
        }
      }

      if (state.drag && state.drag.startedDrag) {
        const liftY = state.drag.isTouch ? 58 : 0;
        const cx = state.drag.x;
        const cy = state.drag.y - liftY;
        ctx.save();
        ctx.globalAlpha = 0.86;
        ctx.shadowColor = 'rgba(0,0,0,0.52)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 8;
        ctx.drawImage(state.drag.piece.canvas, cx - metrics.drawW / 2, cy - metrics.drawH / 2, metrics.drawW, metrics.drawH);
        ctx.restore();
      }

      if (state.magnifier.active) {
        drawMagnifierLens(ctx, sw, sh, metrics);
      }

      if (keepAnimating) scheduleOverlay();
    }

    function scheduleOverlay() {
      if (overlayRaf) return;
      overlayRaf = requestAnimationFrame(renderOverlayFrame);
    }

    function resizeAndRender() {
      if (state.phase === 'menu') return;
      const dpr = Math.min(global.devicePixelRatio || 1, 2);

      const br = els.boardFrame.getBoundingClientRect();
      const bw = Math.max(1, Math.round(br.width));
      const bh = Math.max(1, Math.round(br.height));
      if (els.boardCanvas.width !== Math.round(bw * dpr) || els.boardCanvas.height !== Math.round(bh * dpr)) {
        els.boardCanvas.width = Math.round(bw * dpr);
        els.boardCanvas.height = Math.round(bh * dpr);
      }

      const sr = els.stage.getBoundingClientRect();
      const sw = Math.max(1, Math.round(sr.width));
      const sh = Math.max(1, Math.round(sr.height));
      if (els.overlayCanvas.width !== Math.round(sw * dpr) || els.overlayCanvas.height !== Math.round(sh * dpr)) {
        els.overlayCanvas.width = Math.round(sw * dpr);
        els.overlayCanvas.height = Math.round(sh * dpr);
      }

      renderBoard(bw, bh, dpr);
      scheduleOverlay();
    }

    return {
      getStageRect: getStageRect,
      boardPieceScreenSize: boardPieceScreenSize,
      getPreviewPieceRect: getPreviewPieceRect,
      resizeAndRender: resizeAndRender,
      scheduleOverlay: scheduleOverlay
    };
  }

  global.JigsawRenderer = {
    createRenderer: createRenderer
  };
})(window);
