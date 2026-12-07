import * as THREE from '../vendor/three.module.min.js';
import {
  createBlueStoneDomeTextures,
  createBlueStoneWallTextures,
  createCeilingGlowTexture,
  createStoneFloorTextures,
} from './textures.js';

export const ROOM_RADIUS = 14.0;
export const WALK_RADIUS = 12.6;
export const WALL_HEIGHT = 8.4;
export const DOME_SCALE_Y = 0.86;

function createRingProfileGeometry(innerR, outerR, height, radialSegments = 64) {
  const pts = [
    new THREE.Vector2(innerR, 0),
    new THREE.Vector2(innerR, height * 0.85),
    new THREE.Vector2(innerR + 0.08, height),
    new THREE.Vector2(outerR, height),
    new THREE.Vector2(outerR, 0),
  ];
  return new THREE.LatheGeometry(pts, radialSegments);
}

/**
 * Builds the circular stacked blue stone room inside the given Three.js scene.
 * @param {THREE.Scene} scene
 * @returns {{ lanterns: Array<{ light: THREE.PointLight, bulbMat: THREE.MeshStandardMaterial, baseIntensity: number, phase: number }>, update: (time: number) => void }}
 */
export function buildRoundRoom(scene) {
  scene.background = new THREE.Color(0x0b1936);
  scene.fog = new THREE.FogExp2(0x102756, 0.014);

  const domeBaseY = WALL_HEIGHT - 0.05;
  const apexY = domeBaseY + ROOM_RADIUS * DOME_SCALE_Y;
  const roomCenterY = apexY * 0.5;

  const roomPivot = new THREE.Group();
  roomPivot.position.set(0, roomCenterY, 0);
  const roomContent = new THREE.Group();
  roomContent.position.set(0, -roomCenterY, 0);
  roomPivot.add(roomContent);
  scene.add(roomPivot);

  // Base atmospheric lighting
  const hemiLight = new THREE.HemisphereLight(0x8cb8ff, 0x162954, 1.15);
  roomContent.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xcfe4ff, 0.85);
  dirLight.position.set(10, 18, 9);
  roomContent.add(dirLight);

  // Stacked blue stone wall textures & main cylindrical wall
  const wallTex = createBlueStoneWallTextures();
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex.map,
    bumpMap: wallTex.bumpMap,
    bumpScale: 0.14,
    roughnessMap: wallTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.05,
    side: THREE.BackSide,
  });
  const wallGeo = new THREE.CylinderGeometry(ROOM_RADIUS, ROOM_RADIUS, WALL_HEIGHT, 64, 1, true);
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.position.y = WALL_HEIGHT / 2;
  roomContent.add(wallMesh);

  // Outer backing cylinder slightly larger so seams never leak sky
  const outerShellMat = new THREE.MeshStandardMaterial({
    color: 0x0b1936,
    roughness: 0.95,
    side: THREE.FrontSide,
  });
  const outerShell = new THREE.Mesh(
    new THREE.CylinderGeometry(ROOM_RADIUS + 0.35, ROOM_RADIUS + 0.35, WALL_HEIGHT + 0.2, 64, 1, true),
    outerShellMat
  );
  outerShell.position.y = WALL_HEIGHT / 2;
  roomContent.add(outerShell);

  // Solid blue stone material for architectural 3D masonry details
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0x244e99,
    bumpMap: wallTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.82,
    metalness: 0.06,
  });

  const deepStoneMat = new THREE.MeshStandardMaterial({
    color: 0x183873,
    roughness: 0.86,
    metalness: 0.05,
  });

  // Base stone plinth around interior bottom
  const plinthGeo = createRingProfileGeometry(13.62, 14.08, 0.55, 64);
  const plinthMesh = new THREE.Mesh(plinthGeo, deepStoneMat);
  roomContent.add(plinthMesh);

  // Top coping ledge crowning the circular stone wall
  const copingGeo = createRingProfileGeometry(13.48, 14.38, 0.5, 64);
  const copingMesh = new THREE.Mesh(copingGeo, trimStoneMat);
  copingMesh.position.y = WALL_HEIGHT - 0.35;
  roomContent.add(copingMesh);

  // 12 stacked stone pilasters around the inner perimeter
  const pilasterCount = 12;
  const pilasterRadius = 13.78;
  const pilasterGeo = new THREE.BoxGeometry(0.68, WALL_HEIGHT - 0.65, 0.52);
  const capGeo = new THREE.BoxGeometry(0.84, 0.32, 0.66);
  const footGeo = new THREE.BoxGeometry(0.86, 0.42, 0.68);
  const pilasterData = [];

  for (let i = 0; i < pilasterCount; i++) {
    const angle = (i / pilasterCount) * Math.PI * 2;
    const px = Math.sin(angle) * pilasterRadius;
    const pz = Math.cos(angle) * pilasterRadius;

    const group = new THREE.Group();
    group.position.set(px, 0, pz);
    group.rotation.y = angle + Math.PI;

    const shaft = new THREE.Mesh(pilasterGeo, trimStoneMat);
    shaft.position.y = 0.55 + (WALL_HEIGHT - 0.65) / 2 - 0.1;
    group.add(shaft);

    const foot = new THREE.Mesh(footGeo, deepStoneMat);
    foot.position.y = 0.55;
    group.add(foot);

    const cap = new THREE.Mesh(capGeo, deepStoneMat);
    cap.position.y = WALL_HEIGHT - 0.42;
    group.add(cap);

    roomContent.add(group);
    pilasterData.push({ angle, px, pz });
  }

  // Protruding 3D accent stones along the curved wall (InstancedMesh)
  const accentCount = 96;
  const accentGeo = new THREE.BoxGeometry(0.72, 0.34, 0.24);
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.05,
  });
  const accentMesh = new THREE.InstancedMesh(accentGeo, accentMat, accentCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const stoneTints = [0x1c3f84, 0x2553a3, 0x2f65bd, 0x3b76d1, 0x19366e];

  let seed = 4219;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < accentCount; i++) {
    // Avoid overlapping pilasters directly
    const slot = (i + 0.5 + (nextRand() - 0.5) * 0.45) / accentCount;
    const ang = slot * Math.PI * 2;
    const y = 0.95 + nextRand() * (WALL_HEIGHT - 1.85);
    const r = 13.92 - nextRand() * 0.08;

    dummy.position.set(Math.sin(ang) * r, y, Math.cos(ang) * r);
    dummy.rotation.set(0, ang + Math.PI, (nextRand() - 0.5) * 0.03);
    dummy.scale.set(0.75 + nextRand() * 0.65, 0.8 + nextRand() * 0.55, 0.7 + nextRand() * 0.7);
    dummy.updateMatrix();
    accentMesh.setMatrixAt(i, dummy.matrix);

    color.setHex(stoneTints[i % stoneTints.length]);
    accentMesh.setColorAt(i, color);
  }
  accentMesh.instanceMatrix.needsUpdate = true;
  if (accentMesh.instanceColor) accentMesh.instanceColor.needsUpdate = true;
  roomContent.add(accentMesh);

  // Circular flagstone floor
  const floorTex = createStoneFloorTextures();
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.06,
    roughnessMap: floorTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });
  const floorGeo = new THREE.CircleGeometry(ROOM_RADIUS + 0.2, 64);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  roomContent.add(floorMesh);

  // Subtle low center stone ring inlay
  const centerRingGeo = new THREE.RingGeometry(2.05, 2.32, 48);
  const centerRingMat = new THREE.MeshStandardMaterial({
    color: 0x4b85e0,
    roughness: 0.65,
    metalness: 0.08,
  });
  const centerRing = new THREE.Mesh(centerRingGeo, centerRingMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.008;
  roomContent.add(centerRing);

  // Warm wall lanterns mounted on 6 alternating pilasters
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x101827,
    roughness: 0.55,
    metalness: 0.55,
  });
  const lanternBracketGeo = new THREE.BoxGeometry(0.1, 0.1, 0.42);
  const lanternCapGeo = new THREE.ConeGeometry(0.24, 0.18, 6);
  const lanternBaseGeo = new THREE.CylinderGeometry(0.18, 0.13, 0.1, 6);
  const lanternBulbGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.28, 6);
  const lanterns = [];

  for (let i = 0; i < pilasterCount; i += 2) {
    const p = pilasterData[i];
    const r = 13.32;
    const lx = Math.sin(p.angle) * r;
    const lz = Math.cos(p.angle) * r;

    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(lx, 3.4, lz);
    lanternGroup.rotation.y = p.angle + Math.PI;

    const bracket = new THREE.Mesh(lanternBracketGeo, ironMat);
    bracket.position.set(0, 0.12, -0.2);
    lanternGroup.add(bracket);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      emissive: 0xffc66d,
      emissiveIntensity: 1.55,
      roughness: 0.3,
    });
    const bulb = new THREE.Mesh(lanternBulbGeo, bulbMat);
    lanternGroup.add(bulb);

    const cap = new THREE.Mesh(lanternCapGeo, ironMat);
    cap.position.y = 0.22;
    lanternGroup.add(cap);

    const base = new THREE.Mesh(lanternBaseGeo, ironMat);
    base.position.y = -0.18;
    lanternGroup.add(base);

    roomContent.add(lanternGroup);

    const light = new THREE.PointLight(0xffcb7d, 5.2, 13.5, 1.7);
    light.position.set(Math.sin(p.angle) * 12.8, 3.4, Math.cos(p.angle) * 12.8);
    roomContent.add(light);

    lanterns.push({
      light,
      bulbMat,
      baseIntensity: 5.2,
      phase: i * 1.15,
    });
  }

  // Enclosed hemispherical stacked blue stone dome ceiling
  const domeTex = createBlueStoneDomeTextures();
  const domeMat = new THREE.MeshStandardMaterial({
    map: domeTex.map,
    bumpMap: domeTex.bumpMap,
    bumpScale: 0.14,
    roughnessMap: domeTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.05,
    side: THREE.BackSide,
  });
  const domeGeo = new THREE.SphereGeometry(ROOM_RADIUS, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2);
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.position.y = domeBaseY;
  domeMesh.scale.set(1, DOME_SCALE_Y, 1);
  roomContent.add(domeMesh);

  // 12 curved stone arch ribs rising from pilasters to the apex crown ring
  const ribRadius = ROOM_RADIUS - 0.24;
  for (const p of pilasterData) {
    const pts = [];
    const steps = 16;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const theta = (Math.PI / 2) * (1 - t) + 0.19 * t;
      const rr = ribRadius * Math.sin(theta);
      const ry = WALL_HEIGHT - 0.1 + ribRadius * DOME_SCALE_Y * Math.cos(theta);
      pts.push(new THREE.Vector3(Math.sin(p.angle) * rr, ry, Math.cos(p.angle) * rr));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const ribGeo = new THREE.TubeGeometry(curve, 24, 0.24, 8, false);
    const ribMesh = new THREE.Mesh(ribGeo, trimStoneMat);
    roomContent.add(ribMesh);
  }

  // Central stone crown ring & enclosed glowing apex medallion
  const outerCrownGeo = new THREE.TorusGeometry(2.65, 0.34, 16, 48);
  const outerCrown = new THREE.Mesh(outerCrownGeo, deepStoneMat);
  outerCrown.rotation.x = Math.PI / 2;
  outerCrown.position.y = apexY - 0.38;
  roomContent.add(outerCrown);

  const innerCrownGeo = new THREE.TorusGeometry(1.75, 0.12, 12, 40);
  const innerCrown = new THREE.Mesh(innerCrownGeo, trimStoneMat);
  innerCrown.rotation.x = Math.PI / 2;
  innerCrown.position.y = apexY - 0.32;
  roomContent.add(innerCrown);

  const ceilingGlowTex = createCeilingGlowTexture();
  const ceilingDiscGeo = new THREE.CircleGeometry(2.65, 48);
  const ceilingDiscMat = new THREE.MeshStandardMaterial({
    map: ceilingGlowTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: ceilingGlowTex,
    emissiveIntensity: 1.15,
    roughness: 0.4,
    metalness: 0.0,
  });
  const ceilingDisc = new THREE.Mesh(ceilingDiscGeo, ceilingDiscMat);
  ceilingDisc.rotation.x = Math.PI / 2;
  ceilingDisc.position.y = apexY - 0.22;
  roomContent.add(ceilingDisc);

  const apexLight = new THREE.PointLight(0xdceeff, 14, 34, 1.25);
  apexLight.position.set(0, apexY - 1.2, 0);
  roomContent.add(apexLight);

  function setFlipProgress(progress) {
    const p = Math.max(0, Math.min(1, progress));
    roomPivot.rotation.z = Math.PI * p;
    roomPivot.position.y = roomCenterY * (1 - p);
  }

  function update(time) {
    for (const l of lanterns) {
      const pulse = Math.sin(time * 2.1 + l.phase) * 0.28 + Math.sin(time * 5.3 + l.phase * 1.7) * 0.12;
      l.light.intensity = l.baseIntensity + pulse;
      l.bulbMat.emissiveIntensity = 1.5 + pulse * 0.25;
    }
    const apexPulse = Math.sin(time * 1.15) * 0.6;
    apexLight.intensity = 14 + apexPulse;
    ceilingDiscMat.emissiveIntensity = 1.15 + apexPulse * 0.05;
  }

  return { lanterns, update, setFlipProgress, pivot: roomPivot, roomCenterY, domeBaseY, apexY };
}
