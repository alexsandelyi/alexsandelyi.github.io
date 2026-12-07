import * as THREE from '../vendor/three.module.min.js';

export const AVATAR_PRESETS = [
  {
    id: 'blue-cloak',
    name: '파랑 망토',
    hatType: 'hood',
    palette: {
      skin: '#fde2c8',
      hair: '#2a3352',
      primary: '#2563eb',
      secondary: '#60a5fa',
      accent: '#fbbf24',
      pants: '#1e293b',
      boots: '#334155',
    },
  },
  {
    id: 'sun-beanie',
    name: '노랑 모자',
    hatType: 'beanie',
    palette: {
      skin: '#f9d8bc',
      hair: '#4a3525',
      primary: '#eab308',
      secondary: '#fef3c7',
      accent: '#f97316',
      pants: '#334155',
      boots: '#5c4033',
    },
  },
  {
    id: 'mint-cat',
    name: '민트 고양이',
    hatType: 'cat',
    palette: {
      skin: '#ffe5d0',
      hair: '#1f2937',
      primary: '#10b981',
      secondary: '#a7f3d0',
      accent: '#f472b6',
      pants: '#1e3a5f',
      boots: '#2d3748',
    },
  },
  {
    id: 'coral-beret',
    name: '산호 베레',
    hatType: 'beret',
    palette: {
      skin: '#fbdcc4',
      hair: '#3b2f2f',
      primary: '#f43f5e',
      secondary: '#ffe4e6',
      accent: '#fde047',
      pants: '#283655',
      boots: '#3d2c2e',
    },
  },
  {
    id: 'violet-star',
    name: '보라 별',
    hatType: 'star',
    palette: {
      skin: '#fce2cd',
      hair: '#312e81',
      primary: '#8b5cf6',
      secondary: '#ddd6fe',
      accent: '#facc15',
      pants: '#1f2447',
      boots: '#2e2b4f',
    },
  },
  {
    id: 'forest-cap',
    name: '초록 모험가',
    hatType: 'cap',
    palette: {
      skin: '#f7d5b9',
      hair: '#3f2e21',
      primary: '#22c55e',
      secondary: '#dcfce7',
      accent: '#d97706',
      pants: '#3b4252',
      boots: '#4b3621',
    },
  },
];

const INK = '#152038';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCapsuleLimb(ctx, x1, y1, x2, y2, width, fill) {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + 7;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawBoot(ctx, x, y, w, h, fill) {
  roundedRect(ctx, x - w / 2, y - h / 2, w, h, 8);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawHeadwear(ctx, view, hatType, pal, cx, headY) {
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = INK;

  if (hatType === 'hood') {
    ctx.beginPath();
    ctx.arc(cx, headY - 2, 46, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(cx + 42, headY + 26, cx, headY + 24);
    ctx.quadraticCurveTo(cx - 42, headY + 26, cx - 45, headY + 6);
    ctx.closePath();
    if (view === 'back') {
      ctx.fillStyle = pal.primary;
      ctx.fill();
      ctx.stroke();
    } else if (view === 'side') {
      ctx.beginPath();
      ctx.arc(cx - 4, headY - 2, 45, Math.PI * 0.65, Math.PI * 1.9);
      ctx.lineTo(cx - 10, headY + 20);
      ctx.closePath();
      ctx.fillStyle = pal.primary;
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, headY - 4, 46, Math.PI * 1.02, Math.PI * 1.98);
      ctx.fillStyle = pal.primary;
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  if (hatType === 'beanie') {
    ctx.beginPath();
    ctx.arc(cx, headY - 12, 39, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = pal.primary;
    ctx.fill();
    ctx.stroke();

    roundedRect(ctx, cx - 41, headY - 20, 82, 16, 8);
    ctx.fillStyle = pal.secondary;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, headY - 54, 11, 0, Math.PI * 2);
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (hatType === 'cat') {
    // Cat ears
    for (const dir of view === 'side' ? [1] : [-1, 1]) {
      const ex = view === 'side' ? cx + 4 : cx + dir * 24;
      ctx.beginPath();
      ctx.moveTo(ex - 13, headY - 28);
      ctx.lineTo(ex + dir * 2, headY - 56);
      ctx.lineTo(ex + 14, headY - 26);
      ctx.closePath();
      ctx.fillStyle = pal.primary;
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ex - 6, headY - 31);
      ctx.lineTo(ex + dir * 1, headY - 47);
      ctx.lineTo(ex + 7, headY - 30);
      ctx.closePath();
      ctx.fillStyle = pal.accent;
      ctx.fill();
    }
    return;
  }

  if (hatType === 'beret') {
    ctx.beginPath();
    ctx.ellipse(cx + (view === 'side' ? -4 : 6), headY - 36, 40, 17, view === 'side' ? -0.15 : 0.12, 0, Math.PI * 2);
    ctx.fillStyle = pal.primary;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 4, headY - 52);
    ctx.lineTo(cx + 8, headY - 60);
    ctx.stroke();
    return;
  }

  if (hatType === 'star') {
    ctx.beginPath();
    ctx.moveTo(cx - 38, headY - 20);
    ctx.lineTo(cx - 2, headY - 66);
    ctx.lineTo(cx + 38, headY - 20);
    ctx.closePath();
    ctx.fillStyle = pal.primary;
    ctx.fill();
    ctx.stroke();

    // Star emblem
    ctx.beginPath();
    ctx.arc(cx + (view === 'side' ? 10 : 0), headY - 34, 7, 0, Math.PI * 2);
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.stroke();
    return;
  }

  // Cap
  ctx.beginPath();
  ctx.arc(cx, headY - 12, 39, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = pal.primary;
  ctx.fill();
  ctx.stroke();
  if (view === 'side') {
    roundedRect(ctx, cx + 8, headY - 18, 38, 11, 5);
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.stroke();
  } else if (view === 'front') {
    roundedRect(ctx, cx - 28, headY - 18, 56, 10, 5);
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.stroke();
  }
}

function drawCharacterFrame(ctx, cellX, cellY, preset, view, frameIdx) {
  const pal = preset.palette;
  const cx = cellX + 128;
  const phase = frameIdx === 0 ? 0 : frameIdx === 1 ? 1 : -1;
  const bob = frameIdx === 0 ? 0 : -4;
  const bodyY = cellY + 148 + bob;
  const headY = cellY + 84 + bob;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (view === 'side') {
    // Back arm
    const backArmSwing = -phase * 18;
    drawCapsuleLimb(ctx, cx - 2, bodyY - 8, cx - 4 + backArmSwing, bodyY + 26, 15, pal.secondary);

    // Back leg + boot
    const backLegSwing = phase * 18;
    drawCapsuleLimb(ctx, cx - 4, bodyY + 28, cx - 4 + backLegSwing, cellY + 226, 16, pal.pants);
    drawBoot(ctx, cx + 2 + backLegSwing, cellY + 231, 26, 15, pal.boots);

    // Torso
    roundedRect(ctx, cx - 24, bodyY - 22, 48, 58, 20);
    ctx.fillStyle = pal.primary;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Scarf / collar accent
    roundedRect(ctx, cx - 22, bodyY - 25, 44, 15, 8);
    ctx.fillStyle = pal.secondary;
    ctx.fill();
    ctx.stroke();

    // Front leg + boot
    const frontLegSwing = -phase * 18;
    drawCapsuleLimb(ctx, cx + 4, bodyY + 28, cx + 4 + frontLegSwing, cellY + 226, 16, pal.pants);
    drawBoot(ctx, cx + 10 + frontLegSwing, cellY + 231, 26, 15, pal.boots);

    // Front arm
    const frontArmSwing = phase * 18;
    drawCapsuleLimb(ctx, cx + 2, bodyY - 8, cx + 4 + frontArmSwing, bodyY + 26, 15, pal.secondary);

    // Head
    ctx.beginPath();
    ctx.arc(cx + 2, headY, 38, 0, Math.PI * 2);
    ctx.fillStyle = pal.skin;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Side hair
    ctx.beginPath();
    ctx.arc(cx - 2, headY - 2, 39, Math.PI * 0.55, Math.PI * 1.85);
    ctx.quadraticCurveTo(cx + 8, headY - 8, cx - 8, headY + 24);
    ctx.closePath();
    ctx.fillStyle = pal.hair;
    ctx.fill();
    ctx.stroke();

    // Side eye + blush
    ctx.beginPath();
    ctx.ellipse(cx + 22, headY + 2, 4.2, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 23.5, headY, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 15, headY + 12, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
    ctx.fill();

    drawHeadwear(ctx, 'side', preset.hatType, pal, cx + 2, headY);
    ctx.restore();
    return;
  }

  // Front or Back view
  const leftFootY = cellY + 230 + (phase > 0 ? -9 : 0);
  const rightFootY = cellY + 230 + (phase < 0 ? -9 : 0);
  const leftArmY = bodyY + 26 + phase * 10;
  const rightArmY = bodyY + 26 - phase * 10;

  // Arms behind torso
  drawCapsuleLimb(ctx, cx - 28, bodyY - 8, cx - 36, leftArmY, 14, pal.secondary);
  drawCapsuleLimb(ctx, cx + 28, bodyY - 8, cx + 36, rightArmY, 14, pal.secondary);

  // Legs + boots
  drawCapsuleLimb(ctx, cx - 14, bodyY + 28, cx - 15, leftFootY - 6, 16, pal.pants);
  drawCapsuleLimb(ctx, cx + 14, bodyY + 28, cx + 15, rightFootY - 6, 16, pal.pants);
  drawBoot(ctx, cx - 15, leftFootY, 22, 14, pal.boots);
  drawBoot(ctx, cx + 15, rightFootY, 22, 14, pal.boots);

  // Torso
  roundedRect(ctx, cx - 29, bodyY - 22, 58, 58, 22);
  ctx.fillStyle = pal.primary;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Collar / Scarf
  roundedRect(ctx, cx - 26, bodyY - 25, 52, 15, 8);
  ctx.fillStyle = pal.secondary;
  ctx.fill();
  ctx.stroke();

  if (view === 'front') {
    // Emblem on chest
    ctx.beginPath();
    ctx.arc(cx, bodyY + 8, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Head
  ctx.beginPath();
  ctx.arc(cx, headY, 39, 0, Math.PI * 2);
  ctx.fillStyle = view === 'back' ? pal.hair : pal.skin;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  if (view === 'front') {
    // Bangs
    ctx.beginPath();
    ctx.arc(cx, headY - 4, 39, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(cx + 16, headY - 12, cx, headY - 18);
    ctx.quadraticCurveTo(cx - 16, headY - 12, cx - 38, headY - 10);
    ctx.closePath();
    ctx.fillStyle = pal.hair;
    ctx.fill();
    ctx.stroke();

    // Eyes
    for (const ex of [cx - 14, cx + 14]) {
      ctx.beginPath();
      ctx.ellipse(ex, headY + 4, 4.5, 6.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex - 1.3, headY + 2, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    // Rosy cheeks
    for (const bx of [cx - 22, cx + 22]) {
      ctx.beginPath();
      ctx.ellipse(bx, headY + 13, 6.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
      ctx.fill();
    }

    // Gentle smile
    ctx.beginPath();
    ctx.arc(cx, headY + 12, 5.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    // Back hairline detail
    ctx.beginPath();
    ctx.moveTo(cx - 22, headY + 24);
    ctx.quadraticCurveTo(cx, headY + 32, cx + 22, headY + 24);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.stroke();
  }

  drawHeadwear(ctx, view, preset.hatType, pal, cx, headY);
  ctx.restore();
}

/**
 * Builds a single front-idle preview PNG data URL for UI selection cards
 * without generating the full 3x3 sprite sheet or allocating a WebGL texture.
 * @param {object} preset
 * @returns {string}
 */
export function buildAvatarPreviewDataUrl(preset) {
  const cell = 256;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = cell;
  srcCanvas.height = cell;
  const sCtx = srcCanvas.getContext('2d');
  drawCharacterFrame(sCtx, 0, 0, preset, 'front', 0);

  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = 160;
  previewCanvas.height = 160;
  const pCtx = previewCanvas.getContext('2d');
  pCtx.drawImage(srcCanvas, 0, 0, cell, cell, 0, 0, 160, 160);
  return previewCanvas.toDataURL('image/png');
}

/**
 * Builds a 3x3 sprite sheet texture (front, back, side x idle, walkA, walkB)
 * plus a front-idle preview data URL for UI selection cards.
 * @param {object} preset
 * @returns {{ texture: THREE.CanvasTexture, previewDataUrl: string }}
 */
export function buildAvatarSpriteSheet(preset) {
  const cell = 256;
  const size = cell * 3;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const views = ['front', 'back', 'side'];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      drawCharacterFrame(ctx, col * cell, row * cell, preset, views[row], col);
    }
  }

  // Extract front-idle cell as crisp preview image for picker UI
  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = 160;
  previewCanvas.height = 160;
  const pCtx = previewCanvas.getContext('2d');
  pCtx.drawImage(canvas, 0, 0, cell, cell, 0, 0, 160, 160);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.repeat.set(1 / 3, 1 / 3);
  texture.offset.set(0, 2 / 3);

  return {
    texture,
    previewDataUrl: previewCanvas.toDataURL('image/png'),
  };
}

/**
 * Renders a rounded dark-translucent nickname pill texture.
 * @param {string} nickname
 * @returns {THREE.CanvasTexture}
 */
export function createNameTagTexture(nickname) {
  const W = 256;
  const H = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const label = (nickname || '익명').slice(0, 12);
  ctx.font = '700 26px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
  const textW = Math.min(212, Math.max(60, ctx.measureText(label).width));
  const pillW = textW + 34;
  const pillX = (W - pillW) / 2;

  roundedRect(ctx, pillX, 10, pillW, 44, 22);
  ctx.fillStyle = 'rgba(10, 22, 48, 0.78)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, W / 2, 33, 210);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}
