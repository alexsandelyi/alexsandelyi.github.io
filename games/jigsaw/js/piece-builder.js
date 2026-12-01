// Jigsaw edge path math and 3D beveled piece bitmap generator.
// Ported faithfully from IlBBangGames PuzzleEffectViewModel + PuzzlePieceBuilder.
(function (global) {
  'use strict';

  const EDGE_FLAT = 0;
  const EDGE_KNOB = 1;
  const EDGE_SLOT = -1;
  const BEVEL_DEPTH = 1.5;

  function generateEdges(rows, cols, seed) {
    const rng = global.JigsawCatalog.createRng(seed);
    const horizEdges = [];
    for (let r = 0; r < rows - 1; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        row.push(rng() < 0.5 ? EDGE_KNOB : EDGE_SLOT);
      }
      horizEdges.push(row);
    }
    const vertEdges = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols - 1; c++) {
        row.push(rng() < 0.5 ? EDGE_KNOB : EDGE_SLOT);
      }
      vertEdges.push(row);
    }
    return { horizEdges: horizEdges, vertEdges: vertEdges };
  }

  // Exact cubic Bezier jigsaw edge from PuzzleEffectViewModel.appendJigsawEdge.
  function appendJigsawEdge(ctx, sx, sy, ex, ey, type, pxOut, pyOut, knobDepth) {
    if (type === EDGE_FLAT) {
      ctx.lineTo(ex, ey);
      return;
    }
    const outSign = type === EDGE_KNOB ? 1 : -1;
    const dx = ex - sx;
    const dy = ey - sy;
    const w = Math.hypot(dx, dy);
    if (w <= 0) return;
    const ax = dx / w;
    const ay = dy / w;
    const px = pxOut * outSign;
    const py = pyOut * outSign;
    const kd = knobDepth;

    function ptx(u, v) { return sx + ax * u + px * v; }
    function pty(u, v) { return sy + ay * u + py * v; }

    ctx.lineTo(ptx(0.35 * w, 0), pty(0.35 * w, 0));
    ctx.bezierCurveTo(
      ptx(0.37 * w, 0.15 * kd), pty(0.37 * w, 0.15 * kd),
      ptx(0.27 * w, 0.60 * kd), pty(0.27 * w, 0.60 * kd),
      ptx(0.40 * w, 0.75 * kd), pty(0.40 * w, 0.75 * kd)
    );
    ctx.bezierCurveTo(
      ptx(0.10 * w, 1.20 * kd), pty(0.10 * w, 1.20 * kd),
      ptx(0.90 * w, 1.20 * kd), pty(0.90 * w, 1.20 * kd),
      ptx(0.60 * w, 0.75 * kd), pty(0.60 * w, 0.75 * kd)
    );
    ctx.bezierCurveTo(
      ptx(0.73 * w, 0.60 * kd), pty(0.73 * w, 0.60 * kd),
      ptx(0.63 * w, 0.15 * kd), pty(0.63 * w, 0.15 * kd),
      ptx(0.65 * w, 0), pty(0.65 * w, 0)
    );
    ctx.lineTo(ex, ey);
  }

  function tracePiecePath(ctx, x0, y0, cellW, cellH, knobDepth, top, right, bottom, left) {
    const x1 = x0 + cellW;
    const y1 = y0 + cellH;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    appendJigsawEdge(ctx, x0, y0, x1, y0, top, 0, -1, knobDepth);
    appendJigsawEdge(ctx, x1, y0, x1, y1, right, 1, 0, knobDepth);
    appendJigsawEdge(ctx, x1, y1, x0, y1, bottom, 0, 1, knobDepth);
    appendJigsawEdge(ctx, x0, y1, x0, y0, left, -1, 0, knobDepth);
    ctx.closePath();
  }

  // Draw 3D beveled grid lines over a preview or completion canvas.
  function drawJigsawGrid(ctx, width, height, rows, cols, edges, options) {
    if (!edges || rows <= 0 || cols <= 0) return;
    const opts = options || {};
    const strokeWidth = opts.strokeWidth || 2;
    const baseColor = opts.baseColor || 'rgba(255,255,255,0.55)';
    const alphaScale = opts.alphaScale == null ? 1 : opts.alphaScale;
    const eraseProgress = opts.eraseProgress || 0;
    const cellW = width / cols;
    const cellH = height / rows;
    const knobDepth = Math.min(cellW, cellH) * 0.22;

    function strokeGridPath(dx, dy, color) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.beginPath();
      if (opts.includeBorder !== false && eraseProgress <= 0) {
        ctx.rect(0, 0, width, height);
      }
      for (let r = 0; r < rows - 1; r++) {
        if (eraseProgress > 0 && r / (rows - 1) < eraseProgress) continue;
        const y = (r + 1) * cellH;
        for (let c = 0; c < cols; c++) {
          ctx.moveTo(c * cellW, y);
          appendJigsawEdge(ctx, c * cellW, y, (c + 1) * cellW, y, edges.horizEdges[r][c], 0, 1, knobDepth);
        }
      }
      for (let c = 0; c < cols - 1; c++) {
        if (eraseProgress > 0 && c / (cols - 1) < eraseProgress) continue;
        const x = (c + 1) * cellW;
        for (let r = 0; r < rows; r++) {
          ctx.moveTo(x, r * cellH);
          appendJigsawEdge(ctx, x, r * cellH, x, (r + 1) * cellH, edges.vertEdges[r][c], 1, 0, knobDepth);
        }
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }

    strokeGridPath(-BEVEL_DEPTH, -BEVEL_DEPTH, 'rgba(255,255,255,' + (0.48 * alphaScale) + ')');
    strokeGridPath(BEVEL_DEPTH, BEVEL_DEPTH, 'rgba(0,0,0,' + (0.48 * alphaScale) + ')');
    if (baseColor && baseColor !== 'transparent') {
      strokeGridPath(0, 0, baseColor);
    }
  }

  // Fit source image into a crisp 3:4 canvas aligned cleanly to (cols, rows).
  function createPreparedSource(img, rows, cols) {
    const maxW = 900;
    const maxH = 1200;
    const targetW = Math.floor(maxW / cols) * cols;
    const targetH = Math.floor(maxH / rows) * rows;

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');

    // Center-crop to 3:4 so dog image fills the board cleanly with no bars.
    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = targetW / targetH;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = img.naturalHeight * dstRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / dstRatio;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

    const cellW = targetW / cols;
    const cellH = targetH / rows;
    const knobDepth = Math.min(cellW, cellH) * 0.22;
    const knobMargin = Math.floor(knobDepth * 1.4) + 2;

    return {
      sourceCanvas: canvas,
      width: targetW,
      height: targetH,
      rows: rows,
      cols: cols,
      cellW: cellW,
      cellH: cellH,
      knobDepth: knobDepth,
      knobMargin: knobMargin
    };
  }

  function renderSinglePiece(prep, row, col, top, right, bottom, left) {
    const cellW = prep.cellW;
    const cellH = prep.cellH;
    const margin = prep.knobMargin;
    const pieceW = cellW + margin * 2;
    const pieceH = cellH + margin * 2;

    const canvas = document.createElement('canvas');
    canvas.width = pieceW;
    canvas.height = pieceH;
    const ctx = canvas.getContext('2d');

    // 1. Fill jigsaw silhouette mask
    tracePiecePath(ctx, margin, margin, cellW, cellH, prep.knobDepth, top, right, bottom, left);
    ctx.fillStyle = '#000';
    ctx.fill();

    // 2. Source image clipped into mask (source-in)
    ctx.save();
    ctx.globalCompositeOperation = 'source-in';
    const srcLeft = col * cellW - margin;
    const srcTop = row * cellH - margin;
    ctx.drawImage(prep.sourceCanvas, -srcLeft, -srcTop);
    ctx.restore();

    // 3. Outer dark outline + inner bevel highlight & shadow (source-atop)
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';

    tracePiecePath(ctx, margin, margin, cellW, cellH, prep.knobDepth, top, right, bottom, left);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    ctx.save();
    ctx.translate(BEVEL_DEPTH, BEVEL_DEPTH);
    tracePiecePath(ctx, margin, margin, cellW, cellH, prep.knobDepth, top, right, bottom, left);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(-BEVEL_DEPTH, -BEVEL_DEPTH);
    tracePiecePath(ctx, margin, margin, cellW, cellH, prep.knobDepth, top, right, bottom, left);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return canvas;
  }

  function buildPieces(img, rows, cols, seed, existingEdges) {
    const prep = createPreparedSource(img, rows, cols);
    const edges = existingEdges || generateEdges(rows, cols, seed);
    const pieces = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const top = r === 0 ? EDGE_FLAT : -edges.horizEdges[r - 1][c];
        const bottom = r === rows - 1 ? EDGE_FLAT : edges.horizEdges[r][c];
        const left = c === 0 ? EDGE_FLAT : -edges.vertEdges[r][c - 1];
        const right = c === cols - 1 ? EDGE_FLAT : edges.vertEdges[r][c];
        const canvas = renderSinglePiece(prep, r, c, top, right, bottom, left);
        pieces.push({
          id: r * cols + c,
          row: r,
          col: c,
          canvas: canvas,
          width: canvas.width,
          height: canvas.height
        });
      }
    }

    return {
      sourceCanvas: prep.sourceCanvas,
      layout: {
        cellW: prep.cellW,
        cellH: prep.cellH,
        knobMargin: prep.knobMargin,
        pieceW: prep.cellW + prep.knobMargin * 2,
        pieceH: prep.cellH + prep.knobMargin * 2
      },
      edges: edges,
      rows: rows,
      cols: cols,
      pieces: pieces
    };
  }

  function shuffleArray(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  global.JigsawPieceBuilder = {
    EDGE_FLAT: EDGE_FLAT,
    EDGE_KNOB: EDGE_KNOB,
    EDGE_SLOT: EDGE_SLOT,
    generateEdges: generateEdges,
    drawJigsawGrid: drawJigsawGrid,
    buildPieces: buildPieces,
    shuffleArray: shuffleArray
  };
})(window);
