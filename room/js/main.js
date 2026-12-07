import * as THREE from '../vendor/three.module.min.js';
import { buildRoundRoom, ROOM_RADIUS, WALK_RADIUS } from './room-scene.js';
import { AVATAR_PRESETS, buildAvatarSpriteSheet } from './avatar-sprites.js';
import { AvatarEntity } from './avatar.js';

const STORAGE_KEY = 'ilb_round_room_profile_v1';
const WALK_SPEED = 4.6;
const CAM_MIN_PITCH = -0.58;
const CAM_MAX_PITCH = 0.82;
const CAM_MIN_DIST = 3.6;
const CAM_MAX_DIST = 10.0;

const ANON_ADJECTIVES = ['파란', '조용한', '산책하는', '달빛', '별빛', '작은', '느긋한', '맑은'];
const ANON_NOUNS = ['돌멩이', '나그네', '여행자', '고양이', '별똥별', '산들바람', '탐험가', '친구'];

function generateAnonName() {
  const adj = ANON_ADJECTIVES[Math.floor(Math.random() * ANON_ADJECTIVES.length)];
  const noun = ANON_NOUNS[Math.floor(Math.random() * ANON_NOUNS.length)];
  const num = 10 + Math.floor(Math.random() * 90);
  return `${adj}${noun}${num}`;
}

function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveProfile(presetId, nickname) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ presetId, nickname }));
  } catch {
    // ignore storage errors
  }
}

function wrapAngleDiff(target, current) {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// DOM references
const canvas = document.getElementById('stage');
const hudEl = document.getElementById('hud');
const hudNickEl = document.getElementById('hud-nickname');
const hudHintEl = document.getElementById('hud-hint');
const btnMenu = document.getElementById('btn-menu');
const loadingOverlay = document.getElementById('loading-overlay');
const entryOverlay = document.getElementById('entry-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const btnResume = document.getElementById('btn-resume');
const btnPauseAvatar = document.getElementById('btn-pause-avatar');
const btnExitRoom = document.getElementById('btn-exit-room');
const presetGrid = document.getElementById('preset-grid');
const entryForm = document.getElementById('entry-form');
const nicknameInput = document.getElementById('nickname-input');

// Renderer & Scene setup
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 140);

const room = buildRoundRoom(scene);

// Saved profile or defaults
const saved = loadProfile();
let selectedPresetId = (saved && AVATAR_PRESETS.some((p) => p.id === saved.presetId))
  ? saved.presetId
  : AVATAR_PRESETS[0].id;
let currentNickname = (saved && typeof saved.nickname === 'string' && saved.nickname.trim())
  ? saved.nickname.trim().slice(0, 12)
  : '';

if (currentNickname) {
  nicknameInput.value = currentNickname;
}

const player = new AvatarEntity({
  presetId: selectedPresetId,
  nickname: currentNickname || '익명',
  position: new THREE.Vector3(0, 0, 2.5),
  facingAngle: Math.PI,
});
scene.add(player.group);

// Floor ring indicator for 1-finger touch-to-walk destination
const touchRingGeo = new THREE.RingGeometry(0.24, 0.38, 32);
const touchRingMat = new THREE.MeshBasicMaterial({
  color: 0x60a5fa,
  transparent: true,
  opacity: 0.78,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const touchRingMesh = new THREE.Mesh(touchRingGeo, touchRingMat);
touchRingMesh.rotation.x = -Math.PI / 2;
touchRingMesh.position.y = 0.025;
touchRingMesh.visible = false;
scene.add(touchRingMesh);

// Build preset picker cards using front-idle sprite previews
const presetButtons = new Map();
for (const preset of AVATAR_PRESETS) {
  const { previewDataUrl, texture } = buildAvatarSpriteSheet(preset);
  texture.dispose();

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'preset-card' + (preset.id === selectedPresetId ? ' selected' : '');
  btn.dataset.presetId = preset.id;
  btn.setAttribute('role', 'radio');
  btn.setAttribute('aria-checked', preset.id === selectedPresetId ? 'true' : 'false');

  const img = document.createElement('img');
  img.src = previewDataUrl;
  img.alt = preset.name;

  const label = document.createElement('span');
  label.textContent = preset.name;

  btn.append(img, label);
  btn.addEventListener('click', () => {
    selectedPresetId = preset.id;
    for (const [id, card] of presetButtons.entries()) {
      const isSel = id === selectedPresetId;
      card.classList.toggle('selected', isSel);
      card.setAttribute('aria-checked', isSel ? 'true' : 'false');
    }
    player.setPreset(selectedPresetId);
  });

  presetGrid.appendChild(btn);
  presetButtons.set(preset.id, btn);
}

// Camera & Input State
let isEntered = false;
let isMenuOpen = false;
let isWheelHeld = false;
let hasWalked = false;
let simTime = 0;

let camYaw = 0; // camera positioned at +Z looking toward -Z (behind avatar facing Math.PI)
let camPitch = 0.42;
let camDist = 6.2;
const camCurrentPos = new THREE.Vector3(0, 3.6, 8.2);
const camTargetPos = new THREE.Vector3();
const camLookAt = new THREE.Vector3(0, 1.25, 2.5);

const keys = new Set();
const debugInput = { x: 0, y: 0, active: false };
const activeTouches = new Map();
const twoFinger = { active: false, midX: 0, midY: 0, dist: 0 };
const singleTouch = { pointerId: null, startX: 0, startY: 0, startTime: 0, draggingMove: false };
let suppressSingleTouch = false;
let touchTarget = null;
const raycaster = new THREE.Raycaster();
const ndcPointer = new THREE.Vector2();
const hoverOrbit = { active: false, lastX: 0, lastY: 0, edgeSpeed: 0 };
const HOVER_EDGE_ZONE = 0.14;

function resize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

function resetHoverOrbit() {
  hoverOrbit.active = false;
  hoverOrbit.edgeSpeed = 0;
}

function isDesktopPointer() {
  return window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

function isPointerLocked() {
  return document.pointerLockElement === canvas;
}

function requestRoomPointerLock() {
  if (!isDesktopPointer() || !canvas.requestPointerLock) return;
  try {
    const res = canvas.requestPointerLock();
    if (res && typeof res.catch === 'function') {
      res.catch(() => {});
    }
  } catch {
    // ignore pointer lock denial
  }
}

function exitRoomPointerLock() {
  if (!document.pointerLockElement || !document.exitPointerLock) return;
  try {
    document.exitPointerLock();
  } catch {
    // ignore exit error
  }
}

function clearInputs() {
  keys.clear();
  isWheelHeld = false;
  resetHoverOrbit();
  activeTouches.clear();
  twoFinger.active = false;
  singleTouch.pointerId = null;
  singleTouch.draggingMove = false;
  suppressSingleTouch = false;
  touchTarget = null;
  touchRingMesh.visible = false;
}

function returnToEntry() {
  isEntered = false;
  isMenuOpen = false;
  clearInputs();
  document.body.classList.remove('is-playing');
  exitRoomPointerLock();
  pauseOverlay.classList.add('hidden');
  entryOverlay.classList.remove('hidden');
  entryOverlay.setAttribute('aria-hidden', 'false');
  hudEl.classList.add('hidden');
  hudEl.setAttribute('aria-hidden', 'true');
}

function openPauseMenu() {
  if (!isEntered || isMenuOpen) return;
  isMenuOpen = true;
  clearInputs();
  document.body.classList.remove('is-playing');
  exitRoomPointerLock();
  pauseOverlay.classList.remove('hidden');
}

function resumeRoom() {
  if (!isEntered) return;
  isMenuOpen = false;
  pauseOverlay.classList.add('hidden');
  document.body.classList.add('is-playing');
  requestRoomPointerLock();
}

function enterRoom(customNickname, customPresetId) {
  if (customPresetId && AVATAR_PRESETS.some((p) => p.id === customPresetId)) {
    selectedPresetId = customPresetId;
    player.setPreset(selectedPresetId);
  }
  const rawNick = typeof customNickname === 'string' ? customNickname : nicknameInput.value;
  const finalNick = rawNick.trim().slice(0, 12) || currentNickname || generateAnonName();
  currentNickname = finalNick;
  nicknameInput.value = finalNick;
  player.setNickname(finalNick);
  hudNickEl.textContent = finalNick;
  saveProfile(selectedPresetId, finalNick);

  isEntered = true;
  isMenuOpen = false;
  entryOverlay.classList.add('hidden');
  entryOverlay.setAttribute('aria-hidden', 'true');
  pauseOverlay.classList.add('hidden');
  hudEl.classList.remove('hidden');
  hudEl.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-playing');
  requestRoomPointerLock();
}

entryForm.addEventListener('submit', (e) => {
  e.preventDefault();
  enterRoom();
});

btnMenu.addEventListener('click', () => {
  openPauseMenu();
});

btnResume.addEventListener('click', () => {
  resumeRoom();
});

btnPauseAvatar.addEventListener('click', () => {
  returnToEntry();
});

btnExitRoom.addEventListener('click', () => {
  returnToEntry();
});

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    if (isEntered) {
      isMenuOpen = false;
      pauseOverlay.classList.add('hidden');
      document.body.classList.add('is-playing');
    }
  } else if (isEntered && !isMenuOpen && isDesktopPointer()) {
    openPauseMenu();
  }
});

// Keyboard events
window.addEventListener('keydown', (e) => {
  if (!isEntered) return;
  if (e.code === 'Escape') {
    if (!isMenuOpen) {
      e.preventDefault();
      openPauseMenu();
    }
    return;
  }
  if (isMenuOpen) return;
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  keys.add(e.code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  clearInputs();
});

function applyMouseLookDelta(dx, dy) {
  camYaw -= dx * 0.0042;
  camPitch = clamp(camPitch + dy * 0.0034, CAM_MIN_PITCH, CAM_MAX_PITCH);
  if (!isWheelHeld && dx !== 0) {
    player.facingAngle = camYaw + Math.PI;
  }
}

// Middle mouse (wheel button) hold = free camera orbit only; released = camera + avatar turn together
window.addEventListener('mousedown', (e) => {
  if (!isEntered || isMenuOpen) return;
  if (e.button === 1) {
    e.preventDefault();
    isWheelHeld = true;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 1) {
    isWheelHeld = false;
  }
});

canvas.addEventListener('auxclick', (e) => {
  if (e.button === 1) e.preventDefault();
});

// Pointer-locked 360 mouse look
document.addEventListener('mousemove', (e) => {
  if (!isEntered || isMenuOpen || !isPointerLocked()) return;
  const dx = clamp(e.movementX || 0, -120, 120);
  const dy = clamp(e.movementY || 0, -120, 120);
  applyMouseLookDelta(dx, dy);
});

function screenToFloorTarget(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  ndcPointer.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
  ndcPointer.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  raycaster.setFromCamera(ndcPointer, camera);

  const o = raycaster.ray.origin;
  const d = raycaster.ray.direction;

  if (d.y < -0.001) {
    const t = -o.y / d.y;
    if (t > 0) {
      const hx = o.x + d.x * t;
      const hz = o.z + d.z * t;
      if (Math.hypot(hx, hz) <= WALK_RADIUS) {
        return { x: hx, z: hz };
      }
    }
  }

  // Tapped on wall or above horizon: project onto inner walk boundary circle
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-6) {
    return { x: player.position.x, z: player.position.z };
  }
  const b = 2 * (o.x * d.x + o.z * d.z);
  const c = o.x * o.x + o.z * o.z - WALK_RADIUS * WALK_RADIUS;
  const disc = b * b - 4 * a * c;
  if (disc >= 0) {
    const t = (-b + Math.sqrt(disc)) / (2 * a);
    if (t > 0) {
      const tx = o.x + d.x * t;
      const tz = o.z + d.z * t;
      const r = Math.hypot(tx, tz) || 1;
      const s = r > WALK_RADIUS ? WALK_RADIUS / r : 1;
      return { x: tx * s, z: tz * s };
    }
  }
  return { x: player.position.x, z: player.position.z };
}

function getTwoFingerMetrics() {
  const iter = activeTouches.values();
  const a = iter.next().value;
  const b = iter.next().value;
  return {
    midX: (a.x + b.x) * 0.5,
    midY: (a.y + b.y) * 0.5,
    dist: Math.hypot(b.x - a.x, b.y - a.y),
  };
}

// Mouse click locks pointer if unlocked; touch 1-finger move + 2-finger camera orbit & pinch zoom
canvas.addEventListener('pointerdown', (e) => {
  if (!isEntered || isMenuOpen) return;
  if (e.pointerType === 'mouse') {
    if (e.button === 1) {
      e.preventDefault();
      isWheelHeld = true;
    } else if (!isPointerLocked()) {
      requestRoomPointerLock();
    }
    return;
  }

  activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore capture error in synthetic tests
  }

  if (activeTouches.size >= 2) {
    twoFinger.active = true;
    suppressSingleTouch = true;
    singleTouch.pointerId = null;
    singleTouch.draggingMove = false;
    touchTarget = null;
    const m = getTwoFingerMetrics();
    twoFinger.midX = m.midX;
    twoFinger.midY = m.midY;
    twoFinger.dist = m.dist;
  } else if (activeTouches.size === 1 && !suppressSingleTouch) {
    singleTouch.pointerId = e.pointerId;
    singleTouch.startX = e.clientX;
    singleTouch.startY = e.clientY;
    singleTouch.startTime = performance.now();
    singleTouch.draggingMove = false;
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!isEntered || isMenuOpen) return;

  if (e.pointerType === 'mouse') {
    if (isPointerLocked()) return;
    if (!hoverOrbit.active) {
      hoverOrbit.active = true;
      hoverOrbit.lastX = e.clientX;
      hoverOrbit.lastY = e.clientY;
    } else {
      const dx = clamp(e.clientX - hoverOrbit.lastX, -80, 80);
      const dy = clamp(e.clientY - hoverOrbit.lastY, -80, 80);
      hoverOrbit.lastX = e.clientX;
      hoverOrbit.lastY = e.clientY;
      applyMouseLookDelta(dx, dy);
    }

    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (nx < HOVER_EDGE_ZONE) {
      hoverOrbit.edgeSpeed = (HOVER_EDGE_ZONE - nx) / HOVER_EDGE_ZONE;
    } else if (nx > 1 - HOVER_EDGE_ZONE) {
      hoverOrbit.edgeSpeed = -((nx - (1 - HOVER_EDGE_ZONE)) / HOVER_EDGE_ZONE);
    } else {
      hoverOrbit.edgeSpeed = 0;
    }
    return;
  }

  if (!activeTouches.has(e.pointerId)) return;
  activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activeTouches.size >= 2) {
    const m = getTwoFingerMetrics();
    if (twoFinger.active) {
      const dx = m.midX - twoFinger.midX;
      const dy = m.midY - twoFinger.midY;
      const dDist = m.dist - twoFinger.dist;
      camYaw -= dx * 0.0065;
      camPitch = clamp(camPitch + dy * 0.0055, CAM_MIN_PITCH, CAM_MAX_PITCH);
      camDist = clamp(camDist - dDist * 0.018, CAM_MIN_DIST, CAM_MAX_DIST);
    }
    twoFinger.active = true;
    twoFinger.midX = m.midX;
    twoFinger.midY = m.midY;
    twoFinger.dist = m.dist;
    return;
  }

  if (!suppressSingleTouch && e.pointerId === singleTouch.pointerId) {
    const moved = Math.hypot(e.clientX - singleTouch.startX, e.clientY - singleTouch.startY);
    const heldMs = performance.now() - singleTouch.startTime;
    if (moved > 10 || heldMs > 110) {
      singleTouch.draggingMove = true;
      touchTarget = screenToFloorTarget(e.clientX, e.clientY);
    }
  }
});

canvas.addEventListener('pointerleave', () => {
  resetHoverOrbit();
});

function releaseTouch(e) {
  if (e.pointerType === 'mouse') return;
  const wasSingle = !suppressSingleTouch && activeTouches.size === 1 && e.pointerId === singleTouch.pointerId;
  if (wasSingle && e.type === 'pointerup') {
    touchTarget = screenToFloorTarget(e.clientX, e.clientY);
  }
  if (e.pointerId === singleTouch.pointerId) {
    singleTouch.pointerId = null;
    singleTouch.draggingMove = false;
  }
  activeTouches.delete(e.pointerId);
  if (activeTouches.size < 2) {
    twoFinger.active = false;
  }
  if (activeTouches.size === 0) {
    suppressSingleTouch = false;
  }
}
canvas.addEventListener('pointerup', releaseTouch);
canvas.addEventListener('pointercancel', releaseTouch);

canvas.addEventListener('wheel', (e) => {
  if (!isEntered || isMenuOpen) return;
  e.preventDefault();
  camDist = clamp(camDist + e.deltaY * 0.0045, CAM_MIN_DIST, CAM_MAX_DIST);
}, { passive: false });

function readMovementInput() {
  if (debugInput.active) {
    return { x: debugInput.x, y: debugInput.y };
  }
  let ix = 0;
  let iy = 0;

  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;

  const mag = Math.hypot(ix, iy);
  if (mag > 1) {
    ix /= mag;
    iy /= mag;
  }
  return { x: ix, y: iy };
}

/**
 * Advances simulation and renders a frame. Exposed for deterministic verification.
 * @param {number} rawDt
 */
function step(rawDt) {
  const dt = clamp(rawDt, 0.001, 0.05);
  simTime += dt;
  room.update(simTime);

  if (isEntered) {
    if (!isMenuOpen) {
      // Q/E keyboard orbit + cursor edge-zone 360° turn
      if (keys.has('KeyQ')) camYaw += 1.9 * dt;
      if (keys.has('KeyE')) camYaw -= 1.9 * dt;
      if (hoverOrbit.edgeSpeed !== 0) {
        camYaw += hoverOrbit.edgeSpeed * 1.65 * dt;
        if (!isWheelHeld) {
          player.facingAngle = camYaw + Math.PI;
        }
      }

      const inp = readMovementInput();
      const mag = Math.hypot(inp.x, inp.y);

      // W/S (forward/backward) and A/D (crab-walk left/right) along avatar body axes; touchTarget walks to tapped point
      if (mag > 0.06) {
        touchTarget = null;
        if (!hasWalked) {
          hasWalked = true;
          hudHintEl.classList.add('faded');
        }
        const bodyFwdX = Math.sin(player.facingAngle);
        const bodyFwdZ = Math.cos(player.facingAngle);
        const bodyRightX = -Math.cos(player.facingAngle);
        const bodyRightZ = Math.sin(player.facingAngle);

        const fwdAmt = -inp.y;
        const strafeAmt = inp.x;
        const moveX = bodyFwdX * fwdAmt + bodyRightX * strafeAmt;
        const moveZ = bodyFwdZ * fwdAmt + bodyRightZ * strafeAmt;
        const moveLen = Math.hypot(moveX, moveZ) || 1;
        const dirX = moveX / moveLen;
        const dirZ = moveZ / moveLen;

        const isBackpedal = fwdAmt < -0.15 && Math.abs(fwdAmt) >= Math.abs(strafeAmt);
        const isPureStrafe = Math.abs(fwdAmt) <= 0.15 && Math.abs(strafeAmt) > 0.15;
        const moveSpeed = isBackpedal
          ? WALK_SPEED * 0.85
          : isPureStrafe
            ? WALK_SPEED * 0.9
            : WALK_SPEED;
        const stepDist = moveSpeed * Math.min(1, mag) * dt;

        player.position.x += dirX * stepDist;
        player.position.z += dirZ * stepDist;

        // Circular wall collision clamp -> smooth wall sliding
        const radial = Math.hypot(player.position.x, player.position.z);
        if (radial > WALK_RADIUS) {
          const s = WALK_RADIUS / radial;
          player.position.x *= s;
          player.position.z *= s;
        }

        player.walkDir = isBackpedal ? -1 : 1;
        player.isMoving = true;
        player.speed = moveSpeed * Math.min(1, mag);
      } else if (touchTarget) {
        if (!hasWalked) {
          hasWalked = true;
          hudHintEl.classList.add('faded');
        }
        const dx = touchTarget.x - player.position.x;
        const dz = touchTarget.z - player.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.16) {
          touchTarget = null;
          player.walkDir = 1;
          player.isMoving = false;
          player.speed = 0;
        } else {
          const stepDist = Math.min(dist, WALK_SPEED * dt);
          player.position.x += (dx / dist) * stepDist;
          player.position.z += (dz / dist) * stepDist;

          const radial = Math.hypot(player.position.x, player.position.z);
          if (radial > WALK_RADIUS) {
            const s = WALK_RADIUS / radial;
            player.position.x *= s;
            player.position.z *= s;
          }

          const targetYaw = Math.atan2(dx, dz);
          player.facingAngle += wrapAngleDiff(targetYaw, player.facingAngle) * Math.min(1, dt * 14);
          player.walkDir = 1;
          player.isMoving = true;
          player.speed = WALK_SPEED;
        }
      } else {
        player.walkDir = 1;
        player.isMoving = false;
        player.speed = 0;
      }
    } else {
      player.walkDir = 1;
      player.isMoving = false;
      player.speed = 0;
    }

    if (touchTarget && !isMenuOpen) {
      touchRingMesh.visible = true;
      touchRingMesh.position.set(touchTarget.x, 0.025, touchTarget.z);
      const pulse = 1 + Math.sin(simTime * 5.2) * 0.14;
      touchRingMesh.scale.set(pulse, pulse, 1);
    } else {
      touchRingMesh.visible = false;
    }

    // 3rd-person follow camera inside room boundary (supports looking up at the dome ceiling)
    const horizDist = Math.cos(camPitch) * camDist;
    const vertHeight = Math.max(0.75, 1.35 + Math.sin(camPitch) * camDist);

    camTargetPos.set(
      player.position.x + Math.sin(camYaw) * horizDist,
      vertHeight,
      player.position.z + Math.cos(camYaw) * horizDist
    );

    const camRadial = Math.hypot(camTargetPos.x, camTargetPos.z);
    const maxCamRadial = ROOM_RADIUS - 0.75;
    if (camRadial > maxCamRadial) {
      const s = maxCamRadial / camRadial;
      camTargetPos.x *= s;
      camTargetPos.z *= s;
    }

    const lerpAlpha = 1 - Math.exp(-10 * dt);
    camCurrentPos.lerp(camTargetPos, lerpAlpha);
    camera.position.copy(camCurrentPos);

    const lookUp = Math.max(0, -camPitch);
    const targetY = 1.25 + Math.tan(lookUp) * camDist * 0.85;
    camLookAt.set(player.position.x, targetY, player.position.z);
    camera.lookAt(camLookAt);
  } else {
    // Gentle showcase orbit showing blue stone walls and spherical dome behind entry card
    const previewAngle = simTime * 0.22;
    camera.position.set(
      Math.sin(previewAngle) * 7.8,
      3.2,
      Math.cos(previewAngle) * 7.8
    );
    camera.lookAt(0, 3.0, 0);
  }

  player.updateVisual(dt, camera.position);
  renderer.render(scene, camera);
}

step(1 / 60);
if (loadingOverlay) loadingOverlay.classList.add('hidden');
entryOverlay.classList.remove('hidden');
entryOverlay.setAttribute('aria-hidden', 'false');

let lastNow = performance.now();
function animate(now) {
  const dt = (now - lastNow) / 1000;
  lastNow = now;
  step(dt);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

// Deterministic verification hook
window.__roomDebug = {
  ROOM_RADIUS,
  WALK_RADIUS,
  step(dt = 1 / 60) {
    step(dt);
  },
  setInput(x = 0, y = 0, active = true) {
    debugInput.x = x;
    debugInput.y = y;
    debugInput.active = active;
  },
  setCameraYaw(yaw) {
    camYaw = yaw;
  },
  setCameraPitch(pitch) {
    camPitch = clamp(pitch, CAM_MIN_PITCH, CAM_MAX_PITCH);
  },
  enterRoom(nick = '테스터', presetId = 'blue-cloak') {
    enterRoom(nick, presetId);
  },
  getState() {
    return {
      isEntered,
      isMenuOpen,
      isWheelHeld,
      isPlayingCursorHidden: document.body.classList.contains('is-playing'),
      presetId: player.presetId,
      nickname: player.nickname,
      position: {
        x: player.position.x,
        y: player.position.y,
        z: player.position.z,
        radial: Math.hypot(player.position.x, player.position.z),
      },
      facingAngle: player.facingAngle,
      isMoving: player.isMoving,
      walkDir: player.walkDir,
      touchTarget: touchTarget ? { ...touchTarget } : null,
      view: player.currentView,
      col: player.currentCol,
      camera: {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        radial: Math.hypot(camera.position.x, camera.position.z),
        yaw: camYaw,
        pitch: camPitch,
        dist: camDist,
      },
    };
  },
};
