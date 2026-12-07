import * as THREE from '../vendor/three.module.min.js';
import { AVATAR_PRESETS, buildAvatarSpriteSheet, createNameTagTexture } from './avatar-sprites.js';
import { createSoftShadowTexture } from './textures.js';

let sharedShadowTexture = null;

function getSharedShadowTexture() {
  if (!sharedShadowTexture) {
    sharedShadowTexture = createSoftShadowTexture();
  }
  return sharedShadowTexture;
}

/**
 * 2D billboarded character entity living inside the 3D round room.
 * Designed so both local player and future remote players share the same entity class.
 */
export class AvatarEntity {
  constructor({ presetId = 'blue-cloak', nickname = '익명', position = new THREE.Vector3(0, 0, 2.5), facingAngle = Math.PI } = {}) {
    this.group = new THREE.Group();
    this.position = this.group.position;
    this.position.copy(position);
    this.facingAngle = facingAngle;
    this.speed = 0;
    this.isMoving = false;
    this.walkDir = 1;
    this.walkPhase = 0;
    this.idleTime = 0;
    this.presetId = presetId;
    this.nickname = nickname;
    this.currentView = 'front';
    this.currentCol = 0;
    this.floatFactor = 0;

    // Grounded soft shadow disc
    const shadowGeo = new THREE.CircleGeometry(0.52, 24);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: getSharedShadowTexture(),
      transparent: true,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.02;
    this.group.add(this.shadowMesh);

    // Upright 2D character card
    const spriteGeo = new THREE.PlaneGeometry(1.32, 1.72);
    spriteGeo.translate(0, 0.86, 0);
    this.spriteMat = new THREE.MeshStandardMaterial({
      alphaTest: 0.35,
      transparent: false,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.24,
    });
    this.spriteMesh = new THREE.Mesh(spriteGeo, this.spriteMat);
    this.group.add(this.spriteMesh);

    // Floating nickname badge
    const tagGeo = new THREE.PlaneGeometry(1.5, 0.375);
    this.tagMat = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.tagMesh = new THREE.Mesh(tagGeo, this.tagMat);
    this.tagMesh.position.y = 1.98;
    this.group.add(this.tagMesh);

    this.spriteTexture = null;
    this.tagTexture = null;

    this.setPreset(presetId);
    this.setNickname(nickname);
  }

  setPreset(presetId) {
    const preset = AVATAR_PRESETS.find((p) => p.id === presetId) || AVATAR_PRESETS[0];
    this.presetId = preset.id;

    const prevTex = this.spriteTexture;
    const { texture } = buildAvatarSpriteSheet(preset);
    this.spriteTexture = texture;
    this.spriteMat.map = texture;
    this.spriteMat.emissiveMap = texture;
    this.spriteMat.needsUpdate = true;

    if (prevTex) prevTex.dispose();
  }

  setNickname(nickname) {
    const clean = (nickname || '익명').trim().slice(0, 12) || '익명';
    this.nickname = clean;

    const prevTag = this.tagTexture;
    const tex = createNameTagTexture(clean);
    this.tagTexture = tex;
    this.tagMat.map = tex;
    this.tagMat.needsUpdate = true;

    if (prevTag) prevTag.dispose();
  }

  /**
   * Updates cylindrical Y-billboarding, camera-relative 4-way sprite frame, and walk hop/sway.
   * @param {number} dt
   * @param {THREE.Vector3} cameraPos
   */
  updateVisual(dt, cameraPos) {
    const dx = cameraPos.x - this.position.x;
    const dz = cameraPos.z - this.position.z;
    const billboardYaw = Math.atan2(dx, dz);

    // Cylindrical Y-axis billboard facing camera
    this.spriteMesh.rotation.y = billboardYaw;
    this.tagMesh.rotation.y = billboardYaw;

    // Camera-to-avatar direction in XZ
    const len = Math.hypot(dx, dz) || 1;
    const toAvatarX = -dx / len;
    const toAvatarZ = -dz / len;
    const camRightX = -toAvatarZ;
    const camRightZ = toAvatarX;

    // Avatar forward vector (0 -> +Z)
    const fwdX = Math.sin(this.facingAngle);
    const fwdZ = Math.cos(this.facingAngle);

    const dotFwd = fwdX * toAvatarX + fwdZ * toAvatarZ;
    const dotRight = fwdX * camRightX + fwdZ * camRightZ;

    let row = 0; // 0: front, 1: back, 2: side
    let flipX = false;

    if (Math.abs(dotRight) > Math.abs(dotFwd) * 0.85) {
      row = 2;
      flipX = dotRight < 0;
      this.currentView = flipX ? 'left' : 'right';
    } else if (dotFwd >= 0) {
      row = 1;
      this.currentView = 'back';
    } else {
      row = 0;
      this.currentView = 'front';
    }

    let col = 0;
    const f = Math.max(0, Math.min(1, this.floatFactor));
    if (this.isMoving) {
      const rate = this.walkDir < 0 ? 7.8 : 9.5;
      this.walkPhase += dt * rate * this.walkDir;
      const stepCycle = Math.abs(Math.floor(this.walkPhase / Math.PI)) % 2;
      col = stepCycle === 0 ? 1 : 2;
      const hop = Math.abs(Math.sin(this.walkPhase)) * 0.085;
      const floatBob = f > 0.001 ? Math.sin(this.idleTime * 2.1) * 0.14 * f : 0;
      this.spriteMesh.position.y = hop + floatBob;
      this.spriteMesh.rotation.z = Math.sin(this.walkPhase) * 0.04;
      this.spriteMesh.scale.set(1, 1, 1);
      this.tagMesh.position.y = 1.98 + floatBob;
      const shadowScale = 1 - hop * 1.4;
      this.shadowMesh.scale.set(shadowScale, shadowScale, 1);
    } else {
      this.idleTime += dt;
      const floatBob = f > 0.001 ? Math.sin(this.idleTime * 2.1) * 0.14 * f : 0;
      this.spriteMesh.position.y = floatBob;
      this.spriteMesh.rotation.z = f > 0.001 ? Math.sin(this.idleTime * 1.35) * 0.045 * f : 0;
      const breath = 1 + Math.sin(this.idleTime * 2.6) * 0.015;
      this.spriteMesh.scale.set(1, breath, 1);
      this.tagMesh.position.y = 1.98 + floatBob;
      this.shadowMesh.scale.set(1, 1, 1);
    }

    if (f > 0.001) {
      this.shadowMesh.material.opacity = Math.max(0, 1 - f);
      this.shadowMesh.visible = f < 0.98;
    } else {
      this.shadowMesh.visible = true;
      this.shadowMesh.material.opacity = 1;
    }

    this.currentCol = col;
    if (this.spriteTexture) {
      this.spriteTexture.offset.y = (2 - row) / 3;
      if (flipX) {
        this.spriteTexture.repeat.x = -1 / 3;
        this.spriteTexture.offset.x = (col + 1) / 3;
      } else {
        this.spriteTexture.repeat.x = 1 / 3;
        this.spriteTexture.offset.x = col / 3;
      }
    }
  }
}
