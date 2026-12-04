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
const entryOverlay = document.getElementById('entry-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const btnResume = document.getElementById('btn-resume');
const btnPauseAvatar = document.getElementById('btn-pause-avatar');
const btnExitRoom = document.getElementById('btn-exit-room');
const presetGrid = document.getElementById('preset-grid');
const entryForm = document.getElementById('entry-form');
const nicknameInput = document.getElementById('nickname-input');
const joystickEl = document.getElementById('joystick');
const joystickKnobEl = document.getElementById('joystick-knob');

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
const joystickInput = { x: 0, y: 0, pointerId: null };
const debugInput = { x: 0, y: 0, active: false };
const orbitDrag = { pointerId: null, lastX: 0, lastY: 0 };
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
  orbitDrag.pointerId = null;
  joystickInput.x = 0;
  joystickInput.y = 0;
  joystickInput.pointerId = null;
  joystickKnobEl.style.transform = 'translate(0px, 0px)';
}

function returnToEntry() {
  isEntered = false;
  isMenuOpen = false;
  clearInputs();
  document.body.classList.remove('is-playing');
  exitRoomPointerLock();
  pauseOverlay.classList.add('hidden');
  entryOverlay.classList.remove('hidden');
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

// Mouse click locks pointer if unlocked; hover-orbit fallback + touch/pen drag orbit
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
  if (orbitDrag.pointerId !== null) return;
  orbitDrag.pointerId = e.pointerId;
  orbitDrag.lastX = e.clientX;
  orbitDrag.lastY = e.clientY;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore capture error in synthetic tests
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

  if (e.pointerId !== orbitDrag.pointerId) return;
  const dx = e.clientX - orbitDrag.lastX;
  const dy = e.clientY - orbitDrag.lastY;
  orbitDrag.lastX = e.clientX;
  orbitDrag.lastY = e.clientY;
  camYaw -= dx * 0.0065;
  camPitch = clamp(camPitch + dy * 0.0055, CAM_MIN_PITCH, CAM_MAX_PITCH);
  if (dx !== 0) {
    player.facingAngle = camYaw + Math.PI;
  }
});

canvas.addEventListener('pointerleave', () => {
  resetHoverOrbit();
});

function releaseOrbit(e) {
  if (e.pointerId === orbitDrag.pointerId) {
    orbitDrag.pointerId = null;
  }
}
canvas.addEventListener('pointerup', releaseOrbit);
canvas.addEventListener('pointercancel', releaseOrbit);

canvas.addEventListener('wheel', (e) => {
  if (!isEntered || isMenuOpen) return;
  e.preventDefault();
  camDist = clamp(camDist + e.deltaY * 0.0045, CAM_MIN_DIST, CAM_MAX_DIST);
}, { passive: false });

// Virtual joystick handling
function updateJoystickFromEvent(e) {
  const rect = joystickEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  const dx = e.clientX - cx;
  const dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, maxR);
  const ang = Math.atan2(dy, dx);
  const kx = Math.cos(ang) * clampedDist;
  const ky = Math.sin(ang) * clampedDist;
  joystickKnobEl.style.transform = `translate(${kx}px, ${ky}px)`;
  joystickInput.x = maxR > 0 ? kx / maxR : 0;
  joystickInput.y = maxR > 0 ? ky / maxR : 0;
}

joystickEl.addEventListener('pointerdown', (e) => {
  if (!isEntered) return;
  e.stopPropagation();
  joystickInput.pointerId = e.pointerId;
  try {
    joystickEl.setPointerCapture(e.pointerId);
  } catch {
    // ignore
  }
  updateJoystickFromEvent(e);
});

joystickEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joystickInput.pointerId) return;
  e.stopPropagation();
  updateJoystickFromEvent(e);
});

function releaseJoystick(e) {
  if (e.pointerId !== joystickInput.pointerId) return;
  joystickInput.pointerId = null;
  joystickInput.x = 0;
  joystickInput.y = 0;
  joystickKnobEl.style.transform = 'translate(0px, 0px)';
}
joystickEl.addEventListener('pointerup', releaseJoystick);
joystickEl.addEventListener('pointercancel', releaseJoystick);

function readMovementInput() {
  if (debugInput.active) {
    return { x: debugInput.x, y: debugInput.y };
  }
  let ix = joystickInput.x;
  let iy = joystickInput.y;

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

      // W/S (forward/backward) and A/D (crab-walk left/right) along avatar body axes without turning body
      if (mag > 0.06) {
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
