import * as THREE from '../vendor/three.module.min.js';

function createPRNG(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbStr(r, g, b, a = 1) {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a < 1 ? `rgba(${cr},${cg},${cb},${a})` : `rgb(${cr},${cg},${cb})`;
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function drawRoundedStonePath(ctx, x, y, w, h, r, rand) {
  const jx = (rand() - 0.5) * 3;
  const jy = (rand() - 0.5) * 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y + jy);
  ctx.lineTo(x + w - r, y - jy * 0.6);
  ctx.quadraticCurveTo(x + w, y, x + w + jx * 0.5, y + r);
  ctx.lineTo(x + w - jx * 0.4, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h + jy * 0.5);
  ctx.lineTo(x + r, y + h - jy * 0.5);
  ctx.quadraticCurveTo(x, y + h, x + jx * 0.4, y + h - r);
  ctx.lineTo(x - jx * 0.3, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y + jy);
  ctx.closePath();
}

const STONE_PALETTE = [
  '#17346e',
  '#1d438a',
  '#25529e',
  '#2f63b8',
  '#3a72c4',
  '#1b3d7a',
].map(hexToRgb);

function paintStoneBlock(aCtx, bCtx, rCtx, dx, by, bw, bh, corner, baseColor, shade, bumpVal, roughVal, specks) {
  const r = baseColor.r + shade * 0.7;
  const g = baseColor.g + shade * 0.85;
  const b = baseColor.b + shade;

  // Albedo stone face
  aCtx.save();
  drawRoundedStonePath(aCtx, dx, by, bw, bh, corner, () => 0.5);
  const grad = aCtx.createLinearGradient(dx, by, dx + bw * 0.25, by + bh);
  grad.addColorStop(0, rgbStr(r + 18, g + 22, b + 28));
  grad.addColorStop(0.55, rgbStr(r, g, b));
  grad.addColorStop(1, rgbStr(r - 20, g - 22, b - 20));
  aCtx.fillStyle = grad;
  aCtx.fill();

  aCtx.clip();
  for (const sp of specks) {
    aCtx.fillStyle = sp.bright > 0
      ? `rgba(175,212,255,${sp.alpha})`
      : `rgba(8,20,48,${sp.alpha * 1.15})`;
    aCtx.beginPath();
    aCtx.ellipse(dx + sp.sx, by + sp.sy, sp.sr * 1.4, sp.sr * 0.85, 0.3, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Top-left bevel highlight & bottom-right shadow edge
  aCtx.strokeStyle = 'rgba(170,210,255,0.22)';
  aCtx.lineWidth = 3;
  aCtx.beginPath();
  aCtx.moveTo(dx + 4, by + bh - 6);
  aCtx.lineTo(dx + 4, by + 4);
  aCtx.lineTo(dx + bw - 6, by + 4);
  aCtx.stroke();

  aCtx.strokeStyle = 'rgba(6,16,40,0.45)';
  aCtx.lineWidth = 4;
  aCtx.beginPath();
  aCtx.moveTo(dx + bw - 3, by + 6);
  aCtx.lineTo(dx + bw - 3, by + bh - 3);
  aCtx.lineTo(dx + 6, by + bh - 3);
  aCtx.stroke();
  aCtx.restore();

  // Bump map stone face
  bCtx.save();
  drawRoundedStonePath(bCtx, dx, by, bw, bh, corner, () => 0.5);
  const bGrad = bCtx.createLinearGradient(dx, by, dx, by + bh);
  bGrad.addColorStop(0, rgbStr(bumpVal + 14, bumpVal + 14, bumpVal + 14));
  bGrad.addColorStop(1, rgbStr(bumpVal - 16, bumpVal - 16, bumpVal - 16));
  bCtx.fillStyle = bGrad;
  bCtx.fill();
  bCtx.clip();
  for (const sp of specks) {
    bCtx.fillStyle = sp.bright > 0 ? 'rgba(255,255,255,0.1)' : 'rgba(20,20,20,0.14)';
    bCtx.beginPath();
    bCtx.ellipse(dx + sp.sx, by + sp.sy, sp.sr * 1.2, sp.sr * 0.75, 0, 0, Math.PI * 2);
    bCtx.fill();
  }
  bCtx.restore();

  // Roughness map stone face
  rCtx.save();
  drawRoundedStonePath(rCtx, dx, by, bw, bh, corner, () => 0.5);
  rCtx.fillStyle = rgbStr(roughVal, roughVal, roughVal);
  rCtx.fill();
  rCtx.restore();
}

/**
 * Generates seamless horizontally-wrapping stacked blue stone wall maps.
 * @returns {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture, roughnessMap: THREE.CanvasTexture }}
 */
export function createBlueStoneWallTextures() {
  const W = 2048;
  const H = 1024;
  const rand = createPRNG(184291);

  const albedoCanvas = makeCanvas(W, H);
  const bumpCanvas = makeCanvas(W, H);
  const roughCanvas = makeCanvas(W, H);

  const aCtx = albedoCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  // Deep dark-navy mortar bed
  aCtx.fillStyle = '#0b1936';
  aCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = 'rgb(34,34,34)';
  bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = 'rgb(242,242,242)';
  rCtx.fillRect(0, 0, W, H);

  const rows = 14;
  const mortar = 7;
  const rowH = H / rows;

  for (let row = 0; row < rows; row++) {
    const y0 = row * rowH;
    const isAlt = row % 2 === 1;
    let x = isAlt ? -95 : -25;
    const rowEnd = W;
    const blocks = [];

    while (x < rowEnd) {
      const bw = 138 + Math.floor(rand() * 110);
      blocks.push({ x, w: bw });
      x += bw;
    }

    // Wrap stones that cross x=0..W seamlessly by drawing at x and x +/- W
    for (const blk of blocks) {
      const baseColor = STONE_PALETTE[Math.floor(rand() * STONE_PALETTE.length)];
      const shade = (rand() - 0.5) * 26;
      const hJitter = (rand() - 0.5) * 6;
      const yPad = mortar * 0.55 + Math.max(0, hJitter * 0.4);
      const bh = rowH - mortar - Math.abs(hJitter * 0.35);
      const bx = blk.x + mortar * 0.5;
      const bw = blk.w - mortar;
      const by = y0 + yPad;
      const corner = 7 + rand() * 5;
      const bumpVal = 178 + Math.floor(rand() * 52);
      const roughVal = Math.round((0.72 + rand() * 0.16) * 255);

      const specks = [];
      const speckCount = 14 + Math.floor(rand() * 12);
      for (let s = 0; s < speckCount; s++) {
        specks.push({
          sx: rand() * bw,
          sy: rand() * bh,
          sr: 2 + rand() * 10,
          bright: rand() > 0.45 ? 1 : -1,
          alpha: 0.05 + rand() * 0.09,
        });
      }

      const offsets = [0];
      if (bx < 0) offsets.push(W);
      if (bx + bw > W) offsets.push(-W);

      for (const ox of offsets) {
        paintStoneBlock(aCtx, bCtx, rCtx, bx + ox, by, bw, bh, corner, baseColor, shade, bumpVal, roughVal, specks);
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(3, 1);
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(3, 1);
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.repeat.set(3, 1);
  roughnessMap.anisotropy = 8;

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates concentric circular flagstone floor textures.
 * @returns {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture, roughnessMap: THREE.CanvasTexture }}
 */
export function createStoneFloorTextures() {
  const S = 1024;
  const cx = S / 2;
  const cy = S / 2;
  const rand = createPRNG(927451);

  const albedoCanvas = makeCanvas(S, S);
  const bumpCanvas = makeCanvas(S, S);
  const roughCanvas = makeCanvas(S, S);

  const aCtx = albedoCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  // Grout background
  aCtx.fillStyle = '#0d1d3d';
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = 'rgb(45,45,45)';
  bCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = 'rgb(240,240,240)';
  rCtx.fillRect(0, 0, S, S);

  const floorPalette = [
    '#1c386e',
    '#21427e',
    '#284d8f',
    '#1a3465',
    '#2c579e',
  ].map(hexToRgb);

  const rings = 9;
  const maxR = S * 0.495;
  const innerMedallionR = maxR * 0.14;
  const ringStep = (maxR - innerMedallionR) / rings;

  // Draw concentric stone rings from outer to inner
  for (let ring = rings - 1; ring >= 0; ring--) {
    const rInner = innerMedallionR + ring * ringStep + 2.2;
    const rOuter = innerMedallionR + (ring + 1) * ringStep - 2.2;
    const count = Math.max(8, Math.round(10 + ring * 5.2));
    const angleOffset = (ring % 2) * (Math.PI / count);

    for (let i = 0; i < count; i++) {
      const a0 = angleOffset + (i / count) * Math.PI * 2 + 0.012;
      const a1 = angleOffset + ((i + 1) / count) * Math.PI * 2 - 0.012;
      const base = floorPalette[Math.floor(rand() * floorPalette.length)];
      const delta = (rand() - 0.5) * 18;
      const col = rgbStr(base.r + delta, base.g + delta, base.b + delta * 1.1);
      const bVal = 175 + Math.floor(rand() * 45);
      const rVal = Math.round((0.76 + rand() * 0.14) * 255);

      for (const [ctx, fill] of [
        [aCtx, col],
        [bCtx, rgbStr(bVal, bVal, bVal)],
        [rCtx, rgbStr(rVal, rVal, rVal)],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, rOuter, a0, a1, false);
        ctx.arc(cx, cy, rInner, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      }

      aCtx.strokeStyle = 'rgba(155,198,255,0.14)';
      aCtx.lineWidth = 1.5;
      aCtx.beginPath();
      aCtx.arc(cx, cy, rOuter - 1, a0, a1, false);
      aCtx.stroke();
    }
  }

  // Central stone medallion
  aCtx.beginPath();
  aCtx.arc(cx, cy, innerMedallionR - 2, 0, Math.PI * 2);
  const medGrad = aCtx.createRadialGradient(cx, cy, 4, cx, cy, innerMedallionR);
  medGrad.addColorStop(0, '#3668bd');
  medGrad.addColorStop(1, '#204485');
  aCtx.fillStyle = medGrad;
  aCtx.fill();

  aCtx.strokeStyle = 'rgba(182,216,255,0.3)';
  aCtx.lineWidth = 3;
  aCtx.beginPath();
  aCtx.arc(cx, cy, innerMedallionR * 0.65, 0, Math.PI * 2);
  aCtx.stroke();

  bCtx.beginPath();
  bCtx.arc(cx, cy, innerMedallionR - 2, 0, Math.PI * 2);
  bCtx.fillStyle = 'rgb(205,205,205)';
  bCtx.fill();

  rCtx.beginPath();
  rCtx.arc(cx, cy, innerMedallionR - 2, 0, Math.PI * 2);
  rCtx.fillStyle = 'rgb(195,195,195)';
  rCtx.fill();

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 8;

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates a soft translucent radial shadow texture for grounded avatars.
 * @returns {THREE.CanvasTexture}
 */
export function createSoftShadowTexture() {
  const S = 128;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(4, 12, 32, 0.52)');
  grad.addColorStop(0.55, 'rgba(6, 16, 40, 0.28)');
  grad.addColorStop(1, 'rgba(6, 16, 40, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Generates a twilight sky dome texture with gentle gradient and soft stars.
 * @returns {THREE.CanvasTexture}
 */
export function createTwilightSkyTexture() {
  const W = 1024;
  const H = 512;
  const rand = createPRNG(314159);
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#071436');
  grad.addColorStop(0.35, '#0e2861');
  grad.addColorStop(0.68, '#1b4798');
  grad.addColorStop(1, '#153878');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 160; i++) {
    const x = rand() * W;
    const y = rand() * H * 0.56;
    const r = 0.6 + rand() * 1.4;
    const alpha = 0.25 + rand() * 0.6;
    ctx.fillStyle = `rgba(218, 236, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates seamless spherical dome blue stone masonry textures (apex at top -> rim at bottom).
 * @returns {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture, roughnessMap: THREE.CanvasTexture }}
 */
export function createBlueStoneDomeTextures() {
  const W = 2048;
  const H = 1024;
  const rand = createPRNG(604117);

  const albedoCanvas = makeCanvas(W, H);
  const bumpCanvas = makeCanvas(W, H);
  const roughCanvas = makeCanvas(W, H);

  const aCtx = albedoCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  // Deep dark-navy mortar bed
  aCtx.fillStyle = '#0b1936';
  aCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = 'rgb(34,34,34)';
  bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = 'rgb(242,242,242)';
  rCtx.fillRect(0, 0, W, H);

  // Top cap band behind the 3D crown ring
  const rows = 14;
  const rowH = H / rows;
  const mortar = 6;

  aCtx.fillStyle = '#183873';
  aCtx.fillRect(0, 0, W, rowH * 1.2);
  bCtx.fillStyle = 'rgb(190,190,190)';
  bCtx.fillRect(0, 0, W, rowH * 1.2);
  rCtx.fillStyle = 'rgb(205,205,205)';
  rCtx.fillRect(0, 0, W, rowH * 1.2);

  for (let row = 1; row < rows; row++) {
    const y0 = row * rowH;
    const theta = ((row + 0.5) / rows) * (Math.PI / 2);
    const count = Math.max(6, Math.round(24 * Math.sin(theta)));
    const stepW = W / count;
    const phaseShift = (row % 2) * (stepW * 0.5);

    for (let i = -1; i <= count; i++) {
      const bx = i * stepW + phaseShift + mortar * 0.5;
      const bw = stepW - mortar;
      const by = y0 + mortar * 0.5;
      const bh = rowH - mortar;
      if (bx + bw < 0 || bx > W) continue;

      const baseColor = STONE_PALETTE[Math.floor(rand() * STONE_PALETTE.length)];
      const shade = (rand() - 0.5) * 24;
      const corner = Math.min(8, bw * 0.12);
      const bumpVal = 178 + Math.floor(rand() * 50);
      const roughVal = Math.round((0.74 + rand() * 0.14) * 255);

      const specks = [];
      const speckCount = 10 + Math.floor(rand() * 8);
      for (let s = 0; s < speckCount; s++) {
        specks.push({
          sx: rand() * bw,
          sy: rand() * bh,
          sr: 2 + rand() * 8,
          bright: rand() > 0.45 ? 1 : -1,
          alpha: 0.05 + rand() * 0.08,
        });
      }

      paintStoneBlock(aCtx, bCtx, rCtx, bx, by, bw, bh, corner, baseColor, shade, bumpVal, roughVal, specks);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(2, 1);
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(2, 1);
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.repeat.set(2, 1);
  roughnessMap.anisotropy = 8;

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates a soft glowing radial medallion texture for the closed dome apex disc.
 * @returns {THREE.CanvasTexture}
 */
export function createCeilingGlowTexture() {
  const S = 512;
  const cx = S / 2;
  const cy = S / 2;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, S * 0.49);
  grad.addColorStop(0, '#fff6df');
  grad.addColorStop(0.32, '#dceeff');
  grad.addColorStop(0.68, '#7ab4f5');
  grad.addColorStop(0.92, '#2757ad');
  grad.addColorStop(1, '#183873');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Subtle concentric decorative rings
  for (const [rFrac, lw, alpha] of [
    [0.24, 3, 0.35],
    [0.36, 2.5, 0.28],
    [0.44, 4, 0.32],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, S * rFrac, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 248, 228, ${alpha})`;
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
