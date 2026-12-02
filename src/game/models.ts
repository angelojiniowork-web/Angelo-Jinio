import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createCobblestoneTexture,
  createStuccoTexture,
  createMallGlassTexture,
  createHotpotWoodTexture,
  createParquetTexture,
  createRugTexture,
  createMemoryPhotoTexture,
  createBarkTexture,
  createLeafFoliageTexture,
  createRoofTileTexture,
  createHotpotBrothTexture,
  createTimberWallTexture,
  createBrushedMetalTexture,
  createSignTexture,
  createFabricWeaveTexture,
  createContactShadowTexture,
} from './textures.ts';
import { calculateNpcLookAt, calculateIdleHeadPose } from './npcTracking.ts';
import {
  getNpcInteractionStyle,
  computeFacingYaw,
  lerpAngle,
  computeConversationPose,
} from './npcInteraction.ts';

// Shared materials cache to minimize draw calls and GPU allocations
const materialsCache = {
  skin: new THREE.MeshStandardMaterial({ color: 0xffd1b3, roughness: 0.6 }),
  hairDark: new THREE.MeshStandardMaterial({ color: 0x1f1f23, roughness: 0.8 }),
  hairBrown: new THREE.MeshStandardMaterial({ color: 0x5a3825, roughness: 0.8 }),
  jacketBlue: new THREE.MeshStandardMaterial({
    map: createFabricWeaveTexture('#2563eb', 'jacket'),
    roughness: 0.58,
  }),
  pantsDark: new THREE.MeshStandardMaterial({
    map: createFabricWeaveTexture('#1e293b', 'twill'),
    roughness: 0.78,
  }),
  shoesWhite: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.2 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.7, roughness: 0.3 }),
  blackCatFur: new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.4 }),
  siameseCream: new THREE.MeshStandardMaterial({ color: 0xeeddcc, roughness: 0.6 }),
  siamesePoint: new THREE.MeshStandardMaterial({ color: 0x3d271d, roughness: 0.6 }),
  catEyeGreen: new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.1, emissive: 0x054f37, emissiveIntensity: 0.3 }),
  catEyeBlue: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, emissive: 0x0284c7, emissiveIntensity: 0.3 }),
  lanternRed: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, emissive: 0xdc2626, emissiveIntensity: 0.6 }),
  woodRoof: new THREE.MeshStandardMaterial({
    map: createRoofTileTexture('#4a251d'),
    roughness: 0.75,
  }),
  copperPot: new THREE.MeshStandardMaterial({ color: 0xb85d19, metalness: 0.85, roughness: 0.25 }),
  soupRed: new THREE.MeshStandardMaterial({
    map: createHotpotBrothTexture(),
    roughness: 0.25,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.35,
  }),
  velvetSofa: new THREE.MeshStandardMaterial({
    map: createFabricWeaveTexture('#0f766e', 'pique'),
    roughness: 0.85,
  }),
  contactShadow: new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  }),
};

// Deterministic pseudo-random helper for instanced meadow scatter
function seededModelRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Reusable Lathe profile for sculpted planters (bottom-center pivot y = 0)
function createSculptedPotGeometry(
  baseR: number,
  bellyR: number,
  topR: number,
  height: number
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(baseR, 0),
    new THREE.Vector2(baseR * 1.04, height * 0.12),
    new THREE.Vector2(bellyR, height * 0.55),
    new THREE.Vector2(topR * 0.94, height * 0.88),
    new THREE.Vector2(topR * 1.06, height * 0.94),
    new THREE.Vector2(topR * 1.06, height),
    new THREE.Vector2(topR * 0.85, height),
  ];
  return new THREE.LatheGeometry(pts, 16);
}

export function createFlowerBouquet(): THREE.Group {
  const bouquet = new THREE.Group();
  bouquet.name = 'FlowerBouquet';

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
  const wrapOuterMat = new THREE.MeshStandardMaterial({
    color: 0xfdf2f8,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const wrapInnerMat = new THREE.MeshStandardMaterial({
    color: 0xfbcfe8,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.35,
    metalness: 0.1,
  });

  // Bound stems extending below palm grip
  const stemBundle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.022, 0.16, 10),
    stemMat
  );
  stemBundle.position.y = -0.05;
  bouquet.add(stemBundle);

  // Conical parchment / blush paper wrap
  const wrapCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.03, 0.25, 16, 1, true),
    wrapOuterMat
  );
  wrapCone.position.y = 0.13;
  wrapCone.castShadow = true;
  bouquet.add(wrapCone);

  // Soft blush tissue collar peeking out of the wrap rim
  const tissueCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.115, 0.07, 16, 1, true),
    wrapInnerMat
  );
  tissueCollar.position.y = 0.235;
  bouquet.add(tissueCollar);

  // Crimson satin ribbon band & double bow at the grip
  const ribbonBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.033, 0.045, 14),
    ribbonMat
  );
  ribbonBand.position.y = 0.03;
  bouquet.add(ribbonBand);

  [-1, 1].forEach((side) => {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 8, 14), ribbonMat);
    loop.position.set(side * 0.026, 0.032, 0.034);
    loop.rotation.y = side * 0.45;
    bouquet.add(loop);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.075, 0.005), ribbonMat);
    tail.position.set(side * 0.018, -0.02, 0.032);
    tail.rotation.z = side * -0.25;
    bouquet.add(tail);
  });

  // Ring of 6 emerald foliage leaves
  const leafGeo = new THREE.SphereGeometry(0.048, 8, 8);
  leafGeo.scale(1.15, 0.28, 1.85);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(Math.cos(angle) * 0.105, 0.245, Math.sin(angle) * 0.105);
    leaf.rotation.y = -angle + Math.PI / 2;
    leaf.rotation.x = 0.45;
    bouquet.add(leaf);
  }

  // 7 layered blossoms (rose crimson, coral, pastel pink, golden center)
  const petalConfigs = [
    { x: 0, y: 0.305, z: 0, color: 0xe11d48, scale: 1.15 },
    { x: 0.068, y: 0.28, z: 0.035, color: 0xf43f5e, scale: 0.95 },
    { x: -0.068, y: 0.282, z: 0.03, color: 0xfb7185, scale: 0.95 },
    { x: 0.042, y: 0.275, z: -0.062, color: 0xfda4af, scale: 0.9 },
    { x: -0.048, y: 0.278, z: -0.058, color: 0xfbbf24, scale: 0.85 },
    { x: 0, y: 0.268, z: 0.078, color: 0xf472b6, scale: 0.92 },
    { x: 0.005, y: 0.272, z: -0.08, color: 0xfb7185, scale: 0.88 },
  ];

  const outerBloomGeo = new THREE.SphereGeometry(0.044, 10, 10);
  outerBloomGeo.scale(1, 0.82, 1);
  const innerSwirlGeo = new THREE.SphereGeometry(0.025, 8, 8);
  const centerBudGeo = new THREE.SphereGeometry(0.013, 8, 8);
  const centerBudMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.4,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.25,
  });

  for (const cfg of petalConfigs) {
    const flower = new THREE.Group();
    flower.position.set(cfg.x, cfg.y, cfg.z);
    flower.scale.setScalar(cfg.scale);

    const petalMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      roughness: 0.42,
      emissive: cfg.color,
      emissiveIntensity: 0.1,
    });
    const outer = new THREE.Mesh(outerBloomGeo, petalMat);
    outer.castShadow = true;

    const inner = new THREE.Mesh(innerSwirlGeo, petalMat);
    inner.position.y = 0.018;

    const bud = new THREE.Mesh(centerBudGeo, centerBudMat);
    bud.position.y = 0.032;

    flower.add(outer, inner, bud);
    bouquet.add(flower);
  }

  // Delicate white baby's-breath accent florets
  const fillerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.5,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.15,
  });
  const fillerGeo = new THREE.SphereGeometry(0.014, 6, 6);
  const fillerOffsets: [number, number, number][] = [
    [0.092, 0.265, -0.02],
    [-0.092, 0.265, -0.01],
    [0.055, 0.295, 0.07],
    [-0.058, 0.292, 0.068],
    [0.0, 0.318, -0.055],
  ];
  for (const [fx, fy, fz] of fillerOffsets) {
    const dot = new THREE.Mesh(fillerGeo, fillerMat);
    dot.position.set(fx, fy, fz);
    bouquet.add(dot);
  }

  return bouquet;
}

export interface CharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  setHoldingFlowers: (holding: boolean) => void;
  updateAnimation: (
    time: number,
    speed: number,
    state: 'idle' | 'walk' | 'run' | 'wave' | 'pet' | 'talk_listen'
  ) => void;
}

/**
 * Creates Arky: Stylized Pixar/Animal Crossing-style humanoid with hierarchical joints.
 */
export function createArkyCharacter(): CharacterRig {
  const root = new THREE.Group();
  root.name = 'Arky';

  // Soft radial ground contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.05, 1.05);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, materialsCache.contactShadow);
  shadow.position.y = 0.025;
  root.add(shadow);

  // Hips (grounded height so shoe soles touch y = 0.0)
  const ARKY_BASE_HIPS_Y = 0.76;
  const hips = new THREE.Group();
  hips.position.y = ARKY_BASE_HIPS_Y;
  root.add(hips);

  // Pelvis mesh (spans -0.11 to +0.11 relative to hips)
  const pelvisGeo = new THREE.BoxGeometry(0.38, 0.22, 0.24);
  const pelvis = new THREE.Mesh(pelvisGeo, materialsCache.pantsDark);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Spine & Waist bridge (overlaps pelvis and torso so upper & lower body stay connected)
  const spine = new THREE.Group();
  spine.position.y = 0.08;
  hips.add(spine);

  const waistBelt = new THREE.Mesh(
    new THREE.BoxGeometry(0.41, 0.16, 0.26),
    materialsCache.pantsDark
  );
  waistBelt.position.y = 0.04;
  waistBelt.castShadow = true;
  spine.add(waistBelt);

  const chest = new THREE.Group();
  chest.position.y = 0.10;
  spine.add(chest);

  // Torso / Jacket (spans +0.13 to +0.59 relative to hips, overlapping waistBelt & pelvis)
  const torsoGeo = new THREE.BoxGeometry(0.44, 0.46, 0.28);
  const torso = new THREE.Mesh(torsoGeo, materialsCache.jacketBlue);
  torso.position.y = 0.17;
  torso.castShadow = true;
  chest.add(torso);

  // Inner shirt collar
  const collarGeo = new THREE.CylinderGeometry(0.12, 0.13, 0.10, 12);
  const collar = new THREE.Mesh(collarGeo, materialsCache.shoesWhite);
  collar.position.y = 0.41;
  chest.add(collar);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.43;
  chest.add(head);

  // Stylized head cube-sphere
  const headGeo = new THREE.SphereGeometry(0.24, 16, 16);
  headGeo.scale(1, 1.1, 0.95);
  const headMesh = new THREE.Mesh(headGeo, materialsCache.skin);
  headMesh.position.y = 0.18;
  headMesh.castShadow = true;
  head.add(headMesh);

  // Hair
  const hairGeo = new THREE.SphereGeometry(0.26, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const hair = new THREE.Mesh(hairGeo, materialsCache.hairDark);
  hair.position.y = 0.25;
  hair.rotation.x = -0.15;
  head.add(hair);

  // Fringe bangs
  const bangsGeo = new THREE.BoxGeometry(0.26, 0.1, 0.1);
  const bangs = new THREE.Mesh(bangsGeo, materialsCache.hairDark);
  bangs.position.set(0, 0.34, 0.2);
  bangs.rotation.x = 0.3;
  head.add(bangs);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.035, 12, 12);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1f2937 });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.08, 0.18, 0.22);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.08, 0.18, 0.22);
  head.add(leftEye, rightEye);

  // Smile blush
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.5 });
  const blushGeo = new THREE.CircleGeometry(0.035, 12);
  const leftBlush = new THREE.Mesh(blushGeo, blushMat);
  leftBlush.position.set(-0.12, 0.12, 0.22);
  const rightBlush = new THREE.Mesh(blushGeo, blushMat);
  rightBlush.position.set(0.12, 0.12, 0.22);
  head.add(leftBlush, rightBlush);

  // Arms
  const armGeo = new THREE.CylinderGeometry(0.065, 0.06, 0.26, 10);
  const handGeo = new THREE.SphereGeometry(0.065, 10, 10);

  // Left Arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.28, 0.32, 0);
  chest.add(leftArm);

  const leftUpperArm = new THREE.Mesh(armGeo, materialsCache.jacketBlue);
  leftUpperArm.position.y = -0.13;
  leftUpperArm.castShadow = true;
  leftArm.add(leftUpperArm);

  const leftForearm = new THREE.Group();
  leftForearm.position.y = -0.26;
  leftArm.add(leftForearm);

  const leftHand = new THREE.Mesh(handGeo, materialsCache.skin);
  leftHand.position.y = -0.06;
  leftForearm.add(leftHand);

  // Right Arm
  const rightArm = new THREE.Group();
  rightArm.position.set(0.28, 0.32, 0);
  chest.add(rightArm);

  const rightUpperArm = new THREE.Mesh(armGeo, materialsCache.jacketBlue);
  rightUpperArm.position.y = -0.13;
  rightUpperArm.castShadow = true;
  rightArm.add(rightUpperArm);

  const rightForearm = new THREE.Group();
  rightForearm.position.y = -0.26;
  rightArm.add(rightForearm);

  const rightHand = new THREE.Mesh(handGeo, materialsCache.skin);
  rightHand.position.y = -0.06;
  rightForearm.add(rightHand);

  // Gifted Bouquet of Forever Flowers mount in Arky's right hand (hidden until Gelo's finale gift)
  const arkyBouquet = createFlowerBouquet();
  arkyBouquet.position.set(0.02, -0.06, 0.03);
  arkyBouquet.rotation.set(0.92, 0, -0.1);
  arkyBouquet.scale.setScalar(1.05);
  arkyBouquet.visible = false;
  rightForearm.add(arkyBouquet);

  let holdingFlowers = false;
  const setHoldingFlowers = (holding: boolean) => {
    holdingFlowers = holding;
    arkyBouquet.visible = holding;
  };

  // Legs (0.76 - 0.06 - 0.65 - 0.05 = 0.00m sole height on ground)
  const legGeo = new THREE.CylinderGeometry(0.085, 0.072, 0.62, 10);
  const footGeo = new THREE.BoxGeometry(0.14, 0.1, 0.24);

  // Left Leg
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, -0.06, 0);
  hips.add(leftLeg);

  const leftUpperLeg = new THREE.Mesh(legGeo, materialsCache.pantsDark);
  leftUpperLeg.position.y = -0.31;
  leftUpperLeg.castShadow = true;
  leftLeg.add(leftUpperLeg);

  const leftFoot = new THREE.Mesh(footGeo, materialsCache.shoesWhite);
  leftFoot.position.set(0, -0.65, 0.04);
  leftFoot.castShadow = true;
  leftLeg.add(leftFoot);

  // Right Leg
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, -0.06, 0);
  hips.add(rightLeg);

  const rightUpperLeg = new THREE.Mesh(legGeo, materialsCache.pantsDark);
  rightUpperLeg.position.y = -0.31;
  rightUpperLeg.castShadow = true;
  rightLeg.add(rightUpperLeg);

  const rightFoot = new THREE.Mesh(footGeo, materialsCache.shoesWhite);
  rightFoot.position.set(0, -0.65, 0.04);
  rightFoot.castShadow = true;
  rightLeg.add(rightFoot);

  // Animation controller
  const updateAnimation = (
    time: number,
    speed: number,
    state: 'idle' | 'walk' | 'run' | 'wave' | 'pet' | 'talk_listen'
  ) => {
    if (state === 'walk' || state === 'run') {
      const freq = state === 'run' ? 14 : 9;
      const legAmp = state === 'run' ? 0.72 : 0.48;
      const armAmp = state === 'run' ? 0.85 : 0.55;

      leftLeg.rotation.x = Math.sin(time * freq) * legAmp;
      rightLeg.rotation.x = -Math.sin(time * freq) * legAmp;

      leftArm.rotation.x = -Math.sin(time * freq) * armAmp;
      leftArm.rotation.z = 0.1;
      if (holdingFlowers) {
        rightArm.rotation.x = -0.34 + Math.sin(time * freq) * 0.12;
        rightArm.rotation.z = -0.14;
        rightForearm.rotation.x = -0.5;
        rightForearm.rotation.z = 0.06;
      } else {
        rightArm.rotation.x = Math.sin(time * freq) * armAmp;
        rightArm.rotation.z = -0.1;
        rightForearm.rotation.x = 0;
        rightForearm.rotation.z = 0;
      }

      // Vertical bounce upward from grounded height
      hips.position.y = ARKY_BASE_HIPS_Y + Math.abs(Math.sin(time * freq)) * 0.05;
      spine.rotation.x = state === 'run' ? 0.14 : 0.05;
      head.rotation.x = state === 'run' ? -0.1 : -0.03;
    } else if (state === 'wave') {
      // Idle legs
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      hips.position.y = ARKY_BASE_HIPS_Y + Math.max(0, Math.sin(time * 2.5)) * 0.015;

      if (holdingFlowers) {
        // Wave with left arm so right hand keeps holding the flowers safely
        leftArm.rotation.x = -0.25;
        leftArm.rotation.z = -2.15 + Math.sin(time * 8) * 0.35;
        rightArm.rotation.x = -0.4;
        rightArm.rotation.z = -0.14;
        rightForearm.rotation.x = -0.52;
        rightForearm.rotation.z = 0.08;
      } else {
        // Left arm resting warmly
        leftArm.rotation.x = -0.15;
        leftArm.rotation.z = 0.15;

        // Right arm friendly greeting wave
        rightArm.rotation.x = -0.25;
        rightArm.rotation.z = 2.25 + Math.sin(time * 8) * 0.35;
        rightForearm.rotation.x = 0;
        rightForearm.rotation.z = 0.35;
      }
      spine.rotation.x = 0;
      head.rotation.y = Math.sin(time * 2.0) * 0.06;
      head.rotation.x = -0.04;
    } else if (state === 'talk_listen') {
      // Attentive conversation stance: gentle nodding, relaxed conversational hand movement
      const nod = Math.sin(time * 3.1);
      const breath = Math.sin(time * 2.4);
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      hips.position.y = ARKY_BASE_HIPS_Y + breath * 0.01;
      chest.scale.set(1 + breath * 0.018, 1 + breath * 0.018, 1 + breath * 0.018);

      leftArm.rotation.x = -0.22 + Math.sin(time * 2.2) * 0.08;
      leftArm.rotation.z = 0.14;
      if (holdingFlowers) {
        rightArm.rotation.x = -0.42 + breath * 0.03;
        rightArm.rotation.z = -0.14;
        rightForearm.rotation.x = -0.48;
        rightForearm.rotation.z = 0.06;
      } else {
        rightArm.rotation.x = -0.28 + Math.cos(time * 2.6) * 0.1;
        rightArm.rotation.z = -0.16;
        rightForearm.rotation.x = 0;
        rightForearm.rotation.z = 0;
      }

      spine.rotation.x = 0.04 + Math.max(0, nod) * 0.03;
      head.rotation.x = 0.04 + nod * 0.09;
      head.rotation.y = Math.sin(time * 1.4) * 0.08;
    } else if (state === 'pet') {
      // Kneeling down
      hips.position.y = 0.48;
      leftLeg.rotation.x = -1.2;
      rightLeg.rotation.x = -1.2;
      spine.rotation.x = 0.4;
      head.rotation.x = -0.25;

      // Petting motion with right arm (or left if holding flowers)
      if (holdingFlowers) {
        leftArm.rotation.x = 0.8 + Math.sin(time * 5) * 0.15;
        leftArm.rotation.z = 0.2;
        rightArm.rotation.x = -0.48;
        rightArm.rotation.z = -0.16;
        rightForearm.rotation.x = -0.42;
      } else {
        rightArm.rotation.x = 0.8 + Math.sin(time * 5) * 0.15;
        rightArm.rotation.z = -0.2;
        rightForearm.rotation.x = 0;
        leftArm.rotation.x = 0.5;
      }
    } else {
      // Idle breathing (feet planted solidly on ground)
      const breath = Math.sin(time * 2.5);
      hips.position.y = ARKY_BASE_HIPS_Y + breath * 0.008;
      chest.scale.set(1 + breath * 0.02, 1 + breath * 0.02, 1 + breath * 0.02);

      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = breath * 0.04;
      leftArm.rotation.z = 0.1;
      if (holdingFlowers) {
        rightArm.rotation.x = -0.35 + breath * 0.025;
        rightArm.rotation.z = -0.14;
        rightForearm.rotation.x = -0.48;
        rightForearm.rotation.z = 0.06;
      } else {
        rightArm.rotation.x = -breath * 0.04;
        rightArm.rotation.z = -0.1;
        rightForearm.rotation.x = 0;
        rightForearm.rotation.z = 0;
      }
      spine.rotation.x = 0;
      head.rotation.x = 0;
      head.rotation.y = Math.sin(time * 0.8) * 0.08;
    }
  };

  return {
    root,
    hips,
    spine,
    chest,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    setHoldingFlowers,
    updateAnimation,
  };
}

export interface NPCRig {
  name: string;
  group: THREE.Group;
  head: THREE.Group;
  torso: THREE.Mesh;
  armL: THREE.Group;
  armR: THREE.Group;
  setHoldingFlowers: (holding: boolean) => void;
  update: (
    time: number,
    playerPos: THREE.Vector3,
    dt: number,
    isSpeaking?: boolean,
    audioLevel?: number
  ) => void;
}

/**
 * Creates custom NPC models with distinct clothing, styles, accessories,
 * and rigged head joint for smooth look-at tracking and idle breathing.
 */
export function createNPC(npcName: string): NPCRig {
  const group = new THREE.Group();
  group.name = `NPC_${npcName}`;

  // Deterministic seed based on NPC name so idle breathing and glancing have natural phase offsets
  const seed = (npcName.charCodeAt(0) * 7 + npcName.length * 13) % 100;

  // Soft radial contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.0, 1.0);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, materialsCache.contactShadow);
  shadow.position.y = 0.025;
  group.add(shadow);

  // Base materials customized per NPC
  let clothesColor = 0x059669; // emerald default
  let pantsColor = 0x334155;
  let hairColor = 0x1e293b;

  // Head group at neck joint (0, 1.48, 0)
  const head = new THREE.Group();
  head.name = `NPC_${npcName}_Head`;
  head.position.set(0, 1.48, 0);
  group.add(head);

  const isGelo = npcName === 'Gelo';
  const skinMat = isGelo
    ? new THREE.MeshStandardMaterial({ color: 0xebb493, roughness: 0.62 })
    : materialsCache.skin;

  if (npcName === 'Ally') {
    clothesColor = 0x0284c7; // sky blue sweater
    pantsColor = 0x475569;
    hairColor = 0xb45309; // auburn
  } else if (npcName === 'Kuya Guard') {
    clothesColor = 0x1e3a8a; // navy security uniform
    pantsColor = 0x0f172a;
    hairColor = 0x020617;

    // Security Cap attached directly to head so it turns with his gaze
    const cap = new THREE.Group();
    const capBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a })
    );
    const capVisor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.03, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    capVisor.position.set(0, -0.04, 0.16);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), materialsCache.gold);
    badge.position.set(0, 0.02, 0.22);
    cap.add(capBase, capVisor, badge);
    cap.position.y = 0.20;
    head.add(cap);
  } else if (npcName === 'Front Desk Receptionist') {
    clothesColor = 0x7f1d1d; // oriental dark red
    pantsColor = 0x18181b;
    hairColor = 0x09090b;

    // Seating tablet in hands
    const tablet = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.02, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.2 })
    );
    tablet.position.set(0, 1.05, 0.28);
    tablet.rotation.x = 0.5;
    group.add(tablet);
  } else if (npcName === 'Fukerat') {
    clothesColor = 0xd97706; // warm amber cardigan
    pantsColor = 0x44403c;
    hairColor = 0x451a03; // warm dark chestnut

    // Cozy scarf around neck
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.06, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xb45309 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.34;
    group.add(scarf);
  } else if (npcName === 'Ate Lei') {
    clothesColor = 0x4f46e5; // indigo blazer
    pantsColor = 0x1e1b4b;
    hairColor = 0x172554;

    // ID Lanyard
    const lanyard = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.12, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xfacc15 })
    );
    lanyard.position.set(0, 1.15, 0.2);
    group.add(lanyard);
  } else if (isGelo) {
    clothesColor = 0x1e2c4a; // deep navy polo shirt
    pantsColor = 0x182238; // tailored navy trousers
    hairColor = 0x14161a; // clean dark black side-parted hair
  }

  const clothesColorHex = `#${clothesColor.toString(16).padStart(6, '0')}`;
  const pantsColorHex = `#${pantsColor.toString(16).padStart(6, '0')}`;
  const clothesMat = new THREE.MeshStandardMaterial({
    map: createFabricWeaveTexture(clothesColorHex, isGelo ? 'pique' : 'jacket'),
    roughness: isGelo ? 0.76 : 0.66,
  });
  const npcHairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 });
  const npcPantsMat = new THREE.MeshStandardMaterial({
    map: createFabricWeaveTexture(pantsColorHex, 'twill'),
    roughness: isGelo ? 0.84 : 0.74,
  });

  // Body / Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.26), clothesMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  group.add(torso);

  // Gelo navy polo collar, 2-button front placket & neck
  if (isGelo) {
    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.095, 0.14, 12),
      skinMat
    );
    neckMesh.position.y = 0.27;
    torso.add(neckMesh);

    const collarMat = new THREE.MeshStandardMaterial({ color: 0x243456, roughness: 0.65 });
    const collarBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.14), collarMat);
    collarBack.position.set(0, 0.245, -0.02);
    torso.add(collarBack);

    const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.11), collarMat);
    collarL.position.set(-0.08, 0.245, 0.085);
    collarL.rotation.z = -0.25;
    collarL.rotation.y = 0.22;
    const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.11), collarMat);
    collarR.position.set(0.08, 0.245, 0.085);
    collarR.rotation.z = 0.25;
    collarR.rotation.y = -0.22;
    torso.add(collarL, collarR);

    // Front 2-button placket
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.17, 0.02), collarMat);
    placket.position.set(0, 0.14, 0.128);
    torso.add(placket);

    const buttonMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.2 });
    const btnTop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), buttonMat);
    btnTop.rotation.x = Math.PI / 2;
    btnTop.position.set(0, 0.185, 0.14);
    const btnBottom = btnTop.clone();
    btnBottom.position.y = 0.135;
    torso.add(btnTop, btnBottom);

    // Subtle dark belt line separating polo & trousers
    const waistBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.43, 0.045, 0.27),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45 })
    );
    waistBand.position.set(0, -0.22, 0);
    torso.add(waistBand);
  }

  // Head Mesh (child of head pivot)
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 16), skinMat);
  headMesh.position.y = 0.06;
  headMesh.scale.set(1, 1.1, 0.95);
  headMesh.castShadow = true;
  head.add(headMesh);

  // Hair (child of head pivot)
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.248, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    npcHairMat
  );
  hair.position.y = 0.125;
  hair.rotation.x = -0.18;
  head.add(hair);

  // Gelo neat side-parted swept hair, ears, eyebrows & black rectangular glasses
  if (isGelo) {
    // Swept side-part bangs (rounded profile, flush with crown)
    const sidePartSweep = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.065, 0.11), npcHairMat);
    sidePartSweep.position.set(0.02, 0.245, 0.125);
    sidePartSweep.rotation.x = 0.28;
    sidePartSweep.rotation.z = -0.13;
    head.add(sidePartSweep);

    // Rounded back/sides hair wrap (no boxy corners)
    const hairBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.236, 0.215, 0.17, 16, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      npcHairMat
    );
    hairBack.position.set(0, 0.105, -0.02);
    head.add(hairBack);

    const earGeo = new THREE.SphereGeometry(0.048, 10, 10);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.65, 1.15, 0.85);
    earL.position.set(-0.225, 0.05, 0.0);
    const earR = earL.clone();
    earR.position.x = 0.225;
    head.add(earL, earR);

    // Expressive dark eyebrows
    const browGeo = new THREE.BoxGeometry(0.08, 0.018, 0.02);
    const browL = new THREE.Mesh(browGeo, npcHairMat);
    browL.position.set(-0.082, 0.138, 0.215);
    browL.rotation.z = 0.05;
    const browR = new THREE.Mesh(browGeo, npcHairMat);
    browR.position.set(0.082, 0.138, 0.215);
    browR.rotation.z = -0.05;
    head.add(browL, browR);

    // Black rectangular eyeglasses
    const glasses = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x111317,
      roughness: 0.35,
      metalness: 0.25,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.18,
      roughness: 0.08,
      metalness: 0.1,
    });

    [-0.08, 0.08].forEach((gx) => {
      const rimGroup = new THREE.Group();
      rimGroup.position.set(gx, 0.068, 0.228);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.012, 0.014), frameMat);
      topBar.position.y = 0.038;
      const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.011, 0.014), frameMat);
      bottomBar.position.y = -0.038;
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.084, 0.014), frameMat);
      leftBar.position.x = -0.049;
      const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.084, 0.014), frameMat);
      rightBar.position.x = 0.049;
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.086, 0.066), lensMat);
      lens.position.z = -0.002;

      rimGroup.add(topBar, bottomBar, leftBar, rightBar, lens);
      glasses.add(rimGroup);
    });

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.014), frameMat);
    bridge.position.set(0, 0.078, 0.23);
    glasses.add(bridge);

    [-0.138, 0.138].forEach((tx) => {
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.21), frameMat);
      temple.position.set(tx, 0.082, 0.12);
      glasses.add(temple);
    });

    head.add(glasses);
  }

  // Longer back hair for female NPCs so their silhouettes clearly read as female
  if (
    npcName === 'Ally' ||
    npcName === 'Front Desk Receptionist' ||
    npcName === 'Fukerat' ||
    npcName === 'Ate Lei'
  ) {
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.16), npcHairMat);
    backHair.position.set(0, -0.02, -0.15);
    head.add(backHair);
  }

  // Expressive Eyes attached to head
  const eyeGeo = new THREE.SphereGeometry(0.033, 12, 12);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.08, 0.06, 0.21);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.08, 0.06, 0.21);
  head.add(eyeL, eyeR);

  // Subtle warm blush
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: isGelo ? 0.22 : 0.45,
  });
  const blushGeo = new THREE.CircleGeometry(0.032, 10);
  const blushL = new THREE.Mesh(blushGeo, blushMat);
  blushL.position.set(-0.11, 0.01, 0.21);
  const blushR = new THREE.Mesh(blushGeo, blushMat);
  blushR.position.set(0.11, 0.01, 0.21);
  head.add(blushL, blushR);

  // Expressive Mouth (animates live while talking to Arky; warm smiling teeth for Gelo)
  const mouthMat = new THREE.MeshBasicMaterial({ color: isGelo ? 0xfafaf9 : 0x9f1239 });
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(isGelo ? 0.082 : 0.068, isGelo ? 0.022 : 0.022, 0.02),
    mouthMat
  );
  mouth.position.set(0, -0.032, 0.215);
  if (isGelo) {
    const mouthShade = new THREE.Mesh(
      new THREE.BoxGeometry(0.092, 0.028, 0.014),
      new THREE.MeshBasicMaterial({ color: 0x9c5a4f })
    );
    mouthShade.position.set(0, -0.032, 0.211);
    head.add(mouthShade);
  }
  head.add(mouth);

  // Soft golden interaction ring around NPC's feet when actively talking
  const speechRingMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const speechRing = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.72, 28), speechRingMat);
  speechRing.rotation.x = -Math.PI / 2;
  speechRing.position.y = 0.03;
  group.add(speechRing);

  // Legs (0.00 to 0.92, meeting torso cleanly with zero seam)
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.92, 10), npcPantsMat);
  legL.position.set(-0.12, 0.46, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x = 0.12;
  group.add(legL, legR);

  // Dark navy low-top sneakers for Gelo
  if (isGelo) {
    const sneakerMat = new THREE.MeshStandardMaterial({ color: 0x131926, roughness: 0.45 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    [-0.12, 0.12].forEach((sx) => {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.09, 0.23), sneakerMat);
      shoe.position.set(sx, 0.045, 0.035);
      shoe.castShadow = true;
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 0.24), soleMat);
      sole.position.set(sx, 0.0125, 0.035);
      group.add(shoe, sole);
    });
  }

  // Shoulder-pivoted Arms with skin hands so gestures swing naturally from the shoulder
  const armGeo = new THREE.CylinderGeometry(0.058, 0.052, 0.46, 10);
  const npcHandGeo = new THREE.SphereGeometry(0.058, 10, 10);

  const buildNpcArm = (isLeftSide: boolean): THREE.Group => {
    const arm = new THREE.Group();
    if (isGelo) {
      // Short navy polo sleeve + bare skin forearm + hand
      const shortSleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.066, 0.062, 0.20, 12),
        clothesMat
      );
      shortSleeve.position.y = -0.10;
      shortSleeve.castShadow = true;

      const forearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.050, 0.042, 0.25, 12),
        skinMat
      );
      forearm.position.y = -0.325;
      forearm.castShadow = true;

      const hand = new THREE.Mesh(npcHandGeo, skinMat);
      hand.position.y = -0.455;

      arm.add(shortSleeve, forearm, hand);

      // Wristwatch on viewer's-left wrist (matching the reference photo)
      if (isLeftSide) {
        const strap = new THREE.Mesh(
          new THREE.TorusGeometry(0.047, 0.012, 8, 16),
          new THREE.MeshStandardMaterial({ color: 0x3b2318, roughness: 0.55 })
        );
        strap.rotation.x = Math.PI / 2;
        strap.position.y = -0.39;

        const bezel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.034, 0.034, 0.02, 12),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 })
        );
        bezel.rotation.z = Math.PI / 2;
        bezel.position.set(-0.044, -0.39, 0.01);

        const dial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.026, 0.026, 0.022, 12),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 })
        );
        dial.rotation.z = Math.PI / 2;
        dial.position.set(-0.045, -0.39, 0.01);

        arm.add(strap, bezel, dial);
      }
    } else {
      const armMesh = new THREE.Mesh(armGeo, clothesMat);
      armMesh.position.y = -0.22;
      armMesh.castShadow = true;
      const hand = new THREE.Mesh(npcHandGeo, skinMat);
      hand.position.y = -0.45;
      arm.add(armMesh, hand);
    }
    return arm;
  };

  const armL = buildNpcArm(true);
  armL.position.set(-0.27, 1.34, 0);
  armL.rotation.z = isGelo ? 0.38 : 0.15;
  group.add(armL);

  const armR = buildNpcArm(false);
  armR.position.set(0.27, 1.34, 0);
  armR.rotation.z = isGelo ? -0.38 : -0.15;
  group.add(armR);

  // Gelo special resting pose & gifted Bouquet of Forever Flowers
  let npcHoldingFlowers = isGelo;
  let npcBouquet: THREE.Group | null = null;
  if (isGelo) {
    armL.rotation.x = -0.06;
    armR.rotation.x = -0.58;
    armR.rotation.z = -0.18;

    npcBouquet = createFlowerBouquet();
    npcBouquet.position.set(0.01, -0.455, 0.03);
    npcBouquet.rotation.set(0.85, 0, -0.08);
    npcBouquet.scale.setScalar(1.08);
    npcBouquet.visible = true;
    armR.add(npcBouquet);
  }

  const setHoldingFlowers = (holding: boolean) => {
    npcHoldingFlowers = holding;
    if (npcBouquet) {
      npcBouquet.visible = holding;
    }
  };

  // Smooth angular & pose state
  let currentYaw = 0;
  let currentPitch = 0;
  let baseRotationY: number | null = null;
  const gestureStyle = getNpcInteractionStyle(npcName);

  const update = (
    time: number,
    playerPos: THREE.Vector3,
    dt: number,
    isSpeaking: boolean = false,
    audioLevel: number = 0
  ) => {
    if (baseRotationY === null) {
      baseRotationY = group.rotation.y;
    }

    const smoothRate = Math.min(1, dt * 6.5);

    // 0. Smooth body orientation: turn toward Arky when conversing, return to base pose when idle
    const desiredBodyYaw = isSpeaking
      ? computeFacingYaw(group.position.x, group.position.z, playerPos.x, playerPos.z)
      : baseRotationY;
    group.rotation.y = lerpAngle(group.rotation.y, desiredBodyYaw, Math.min(1, dt * 5.0));

    // 1. Idle breathing & signature conversation gesture per character
    const breath = Math.sin(time * 2.2 + seed);
    let targetHeadNodX = 0;
    let targetHeadTiltZ = 0;

    if (isSpeaking) {
      const pose = computeConversationPose(gestureStyle, time, seed, audioLevel);

      armL.rotation.x += (pose.leftArmX - armL.rotation.x) * smoothRate;
      armL.rotation.z += (pose.leftArmZ - armL.rotation.z) * smoothRate;
      const targetRightArmX =
        isGelo && npcHoldingFlowers
          ? -0.95 + Math.sin(time * 3.5 + seed) * 0.06
          : pose.rightArmX;
      const targetRightArmZ = isGelo && npcHoldingFlowers ? -0.14 : pose.rightArmZ;
      armR.rotation.x += (targetRightArmX - armR.rotation.x) * smoothRate;
      armR.rotation.z += (targetRightArmZ - armR.rotation.z) * smoothRate;

      torso.rotation.x += (pose.torsoLeanX - torso.rotation.x) * smoothRate;
      torso.rotation.z += (pose.torsoTiltZ - torso.rotation.z) * smoothRate;
      torso.position.y = 1.15 + Math.abs(Math.sin(time * 4.2 + seed)) * 0.015;
      torso.scale.set(1 + breath * 0.015, 1 + breath * 0.015, 1 + breath * 0.015);
      head.position.y = 1.48 + Math.abs(Math.sin(time * 4.2 + seed)) * 0.015;

      mouth.scale.y += (pose.mouthScaleY - mouth.scale.y) * Math.min(1, dt * 18);
      targetHeadNodX = pose.headNodX;
      targetHeadTiltZ = pose.headTiltZ;

      const ringPulse = 0.42 + Math.sin(time * 5.5) * 0.14;
      speechRingMat.opacity += (ringPulse - speechRingMat.opacity) * smoothRate;
      const ringScale = 1 + Math.sin(time * 4.0) * 0.06;
      speechRing.scale.set(ringScale, ringScale, 1);
    } else {
      const restArmLX = isGelo ? -0.06 : 0;
      const restArmLZ = isGelo ? 0.38 + breath * 0.015 : 0.15 + breath * 0.015;
      const restArmRX = isGelo ? (npcHoldingFlowers ? -0.58 : -0.06) : 0;
      const restArmRZ = isGelo
        ? (npcHoldingFlowers ? -0.18 : -0.38) - breath * 0.015
        : -0.15 - breath * 0.015;

      armL.rotation.x += (restArmLX - armL.rotation.x) * smoothRate;
      armL.rotation.z += (restArmLZ - armL.rotation.z) * smoothRate;
      armR.rotation.x += (restArmRX - armR.rotation.x) * smoothRate;
      armR.rotation.z += (restArmRZ - armR.rotation.z) * smoothRate;

      torso.rotation.x += (0 - torso.rotation.x) * smoothRate;
      torso.rotation.z += (0 - torso.rotation.z) * smoothRate;
      torso.scale.set(1 + breath * 0.012, 1 + breath * 0.012, 1 + breath * 0.012);
      torso.position.y = 1.15 + breath * 0.006;
      head.position.y = 1.48 + breath * 0.006;

      mouth.scale.y += ((isGelo ? 0.72 : 0.55) - mouth.scale.y) * smoothRate;
      speechRingMat.opacity += (0 - speechRingMat.opacity) * smoothRate;
    }

    // 2. Head look-at target computation
    const lookAtData = calculateNpcLookAt(
      {
        x: group.position.x,
        y: group.position.y,
        z: group.position.z,
        rotationY: group.rotation.y,
      },
      {
        x: playerPos.x,
        y: playerPos.y,
        z: playerPos.z,
      },
      14 // 14m tracking field
    );

    let targetYaw = 0;
    let targetPitch = 0;

    if (lookAtData.shouldLook) {
      targetYaw = lookAtData.targetYaw;
      targetPitch = lookAtData.targetPitch;
    } else {
      // Natural subtle idle glance
      const idle = calculateIdleHeadPose(time, seed);
      targetYaw = idle.idleYaw;
      targetPitch = idle.idlePitch;
    }

    if (isSpeaking) {
      targetPitch += targetHeadNodX;
    }

    // Exponential smoothing for fluid, natural head movement
    const headSmooth = Math.min(1, dt * 6.0);
    currentYaw += (targetYaw - currentYaw) * headSmooth;
    currentPitch += (targetPitch - currentPitch) * headSmooth;

    head.rotation.y = currentYaw;
    head.rotation.x = -currentPitch;
    head.rotation.z += (targetHeadTiltZ - head.rotation.z) * headSmooth;
  };

  return {
    name: npcName,
    group,
    head,
    torso,
    armL,
    armR,
    setHoldingFlowers,
    update,
  };
}

/**
 * Creates Negra (Glossy Black Cat) and Duke (Classic Siamese Cat).
 */
export function createCat(catType: 'negra' | 'duke'): {
  root: THREE.Group;
  tail: THREE.Group;
  head: THREE.Group;
  update: (time: number) => void;
} {
  const root = new THREE.Group();
  root.name = catType === 'negra' ? 'Cat_Negra' : 'Cat_Duke';

  // Soft radial contact shadow
  const shadowGeo = new THREE.PlaneGeometry(0.65, 0.65);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, materialsCache.contactShadow);
  shadow.position.y = 0.025;
  root.add(shadow);

  const isNegra = catType === 'negra';
  const bodyMat = isNegra ? materialsCache.blackCatFur : materialsCache.siameseCream;
  const pointMat = isNegra ? materialsCache.blackCatFur : materialsCache.siamesePoint;
  const eyeMat = isNegra ? materialsCache.catEyeGreen : materialsCache.catEyeBlue;

  // Body
  const bodyGeo = new THREE.CapsuleGeometry(0.14, 0.28, 8, 12);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.set(0, 0.24, 0);
  body.castShadow = true;
  root.add(body);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.34, 0.18);
  root.add(head);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), bodyMat);
  head.add(headMesh);

  // Face mask (for Siamese)
  if (!isNegra) {
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 14, 0, Math.PI, 0, Math.PI * 0.55), pointMat);
    mask.rotation.x = Math.PI / 2;
    mask.position.z = 0.02;
    head.add(mask);
  }

  // Snout
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.07), pointMat);
  snout.position.set(0, -0.02, 0.11);
  head.add(snout);

  // Ears
  const earGeo = new THREE.ConeGeometry(0.045, 0.09, 4);
  const leftEar = new THREE.Mesh(earGeo, pointMat);
  leftEar.position.set(-0.07, 0.11, 0.01);
  leftEar.rotation.z = -0.3;
  const rightEar = new THREE.Mesh(earGeo, pointMat);
  rightEar.position.set(0.07, 0.11, 0.01);
  rightEar.rotation.z = 0.3;
  head.add(leftEar, rightEar);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.025, 10, 10);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.045, 0.03, 0.1);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.045, 0.03, 0.1);
  head.add(eyeL, eyeR);

  // Paws / Legs
  const pawGeo = new THREE.CylinderGeometry(0.035, 0.04, 0.16, 8);
  const paws = [
    [-0.08, 0.08, 0.1],
    [0.08, 0.08, 0.1],
    [-0.08, 0.08, -0.1],
    [0.08, 0.08, -0.1],
  ];
  paws.forEach(([px, py, pz]) => {
    const paw = new THREE.Mesh(pawGeo, pointMat);
    paw.position.set(px, py, pz);
    paw.castShadow = true;
    root.add(paw);
  });

  // Tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.25, -0.2);
  root.add(tail);

  const tailGeo = new THREE.CylinderGeometry(0.025, 0.02, 0.28, 8);
  tailGeo.translate(0, 0.14, 0);
  const tailMesh = new THREE.Mesh(tailGeo, pointMat);
  tailMesh.rotation.x = -0.6;
  tail.add(tailMesh);

  const update = (time: number) => {
    // Tail flick
    tail.rotation.y = Math.sin(time * 3) * 0.4;
    tail.rotation.x = Math.sin(time * 2) * 0.15;

    // Duke head tilt
    if (!isNegra) {
      head.rotation.z = Math.sin(time * 1.5) * 0.18;
      head.rotation.y = Math.sin(time * 0.8) * 0.15;
    } else {
      // Negra gentle breathing purr
      body.scale.set(1 + Math.sin(time * 4) * 0.02, 1 + Math.sin(time * 4) * 0.02, 1);
    }
  };

  return { root, tail, head, update };
}

/**
 * Creates Destination 1: Makaturing White 3-Floor Apartment
 */
export function createMakaturingApartment(): THREE.Group {
  const building = new THREE.Group();
  building.name = 'Dest1_Makaturing';

  const stuccoTex = createStuccoTexture();
  const wallMat = new THREE.MeshStandardMaterial({
    map: stuccoTex,
    bumpMap: stuccoTex,
    bumpScale: 0.03,
    roughness: 0.85,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.48,
    roughness: 0.1,
    metalness: 0.3,
  });
  const railingMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture('#334155'),
    metalness: 0.7,
    roughness: 0.3,
  });

  // Main 3-story block
  const blockGeo = new THREE.BoxGeometry(8, 9, 7);
  const block = new THREE.Mesh(blockGeo, wallMat);
  block.position.y = 4.5;
  block.castShadow = true;
  block.receiveShadow = true;
  building.add(block);

  // Rooftop parapet trim cap
  const parapetTrim = new THREE.Mesh(new THREE.BoxGeometry(8.25, 0.24, 7.25), railingMat);
  parapetTrim.position.y = 9.05;
  parapetTrim.castShadow = true;
  building.add(parapetTrim);

  // Floors horizontal trim lines
  [3, 6].forEach((fy) => {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.2, 7.2), railingMat);
    trim.position.y = fy;
    building.add(trim);
  });

  // Balconies on 2nd and 3rd floor
  [3.2, 6.2].forEach((by, idx) => {
    // Balcony slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.25, 1.8), wallMat);
    slab.position.set(0, by, 4.3);
    slab.castShadow = true;
    building.add(slab);

    // Glass railing
    const glass = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 0.08), glassMat);
    glass.position.set(0, by + 0.55, 5.15);
    building.add(glass);

    // Handrail
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.08, 0.12), railingMat);
    handrail.position.set(0, by + 1.0, 5.15);
    building.add(handrail);

    // 3rd Floor has multi-part clothes drying rack and warm window glow
    if (idx === 1) {
      const rack = new THREE.Group();
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 8), railingMat);
      postL.position.set(-0.55, 0.525, 0);
      const postR = postL.clone();
      postR.position.x = 0.55;
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 8), railingMat);
      topBar.rotation.z = Math.PI / 2;
      topBar.position.y = 1.0;
      const shirtColors = [0x38bdf8, 0xfef08a, 0xfb7185];
      shirtColors.forEach((sc, sIdx) => {
        const shirt = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.42, 0.04),
          new THREE.MeshStandardMaterial({ color: sc, roughness: 0.78 })
        );
        shirt.position.set(-0.34 + sIdx * 0.34, 0.76, 0);
        rack.add(shirt);
      });
      rack.add(postL, postR, topBar);
      rack.position.set(1.4, by + 0.12, 4.2);
      building.add(rack);

      // Warm glowing window
      const winMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfde047,
        emissiveIntensity: 0.8,
      });
      const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 0.1), winMat);
      windowMesh.position.set(-0.5, by + 1.2, 3.52);
      building.add(windowMesh);

      // Point light casting warm glow on balcony
      const warmLight = new THREE.PointLight(0xfde047, 1.5, 8);
      warmLight.position.set(-0.5, by + 1.4, 4.2);
      building.add(warmLight);
    }
  });

  // Metal external staircase on right side with diagonal stringer beams & handrail
  const stairSteps = 12;
  for (let s = 0; s < stairSteps; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.5), railingMat);
    step.position.set(4.6, s * 0.35 + 0.06, 3 - s * 0.35);
    step.castShadow = true;
    building.add(step);
  }
  const stairRise = (stairSteps - 1) * 0.35;
  const stairRun = (stairSteps - 1) * 0.35;
  const stringerLen = Math.hypot(stairRise, stairRun) + 0.6;
  const stairAngle = Math.atan2(stairRise, stairRun);
  [3.92, 5.28].forEach((sx) => {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, stringerLen), railingMat);
    stringer.position.set(sx, stairRise * 0.5 + 0.05, 3 - stairRun * 0.5);
    stringer.rotation.x = stairAngle;
    stringer.castShadow = true;
    building.add(stringer);
  });
  const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, stringerLen), railingMat);
  stairRail.position.set(5.28, stairRise * 0.5 + 0.92, 3 - stairRun * 0.5);
  stairRail.rotation.x = stairAngle;
  building.add(stairRail);

  // Sculpted 6-part Potted Monstera / Ficus plants at the entrance (bottom-center ground pivot)
  const potMat = new THREE.MeshStandardMaterial({
    map: createRoofTileTexture('#9a3412'),
    roughness: 0.42,
    metalness: 0.05,
  });
  const potSoilMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.96 });
  const potStemMat = new THREE.MeshStandardMaterial({ color: 0x4d331f, roughness: 0.88 });
  const plantMat = new THREE.MeshStandardMaterial({
    map: createLeafFoliageTexture('#15803d'),
    roughness: 0.68,
  });
  const makaturingPotGeo = createSculptedPotGeometry(0.24, 0.34, 0.36, 0.58);

  [-1.8, 1.8].forEach((px) => {
    const planter = new THREE.Group();
    const pot = new THREE.Mesh(makaturingPotGeo, potMat);
    pot.castShadow = true;

    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 12), potSoilMat);
    soil.position.y = 0.54;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.42, 8), potStemMat);
    stem.position.y = 0.72;
    stem.castShadow = true;

    const leafTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), plantMat);
    leafTop.position.set(0, 1.02, 0);
    leafTop.castShadow = true;

    const leafL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 1), plantMat);
    leafL.position.set(-0.22, 0.85, 0.12);
    leafL.castShadow = true;

    const leafR = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 1), plantMat);
    leafR.position.set(0.22, 0.86, -0.1);
    leafR.castShadow = true;

    planter.add(pot, soil, stem, leafTop, leafL, leafR);
    planter.position.set(px, 0, 3.8);
    building.add(planter);
  });

  // Wrought-iron gate
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.2 });
  const gate = new THREE.Group();
  for (let b = -1.2; b <= 1.2; b += 0.3) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.8, 8), gateMat);
    bar.position.set(b, 0.9, 0);
    gate.add(bar);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.06), gateMat);
  topRail.position.y = 1.8;
  gate.add(topRail);
  gate.position.set(0, 0, 5.2);
  building.add(gate);

  return building;
}

/**
 * Creates Destination 2: SM Megamall Commercial Façade
 */
export function createSMMegamall(): THREE.Group {
  const mall = new THREE.Group();
  mall.name = 'Dest2_Megamall';

  const glassMat = new THREE.MeshStandardMaterial({
    map: createMallGlassTexture(),
    roughness: 0.18,
    metalness: 0.75,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture('#cbd5e1'),
    metalness: 0.85,
    roughness: 0.18,
  });
  const blueWallMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.45 });

  // Towering reflective glass curtain wall
  const curtainWall = new THREE.Mesh(new THREE.BoxGeometry(14, 11, 4), glassMat);
  curtainWall.position.y = 5.5;
  curtainWall.castShadow = true;
  curtainWall.receiveShadow = true;
  mall.add(curtainWall);

  // Bold architectural pylons
  [-6, 6].forEach((px) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.6, 12, 4.8), chromeMat);
    pylon.position.set(px, 6, 0.4);
    pylon.castShadow = true;
    mall.add(pylon);
  });

  // Entrance portal canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 3.5), chromeMat);
  canopy.position.set(0, 3.8, 3.2);
  canopy.castShadow = true;
  mall.add(canopy);

  // Walkthrough metal detector arch
  const detector = new THREE.Group();
  const archL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.4, 0.6), chromeMat);
  archL.position.set(-0.8, 1.2, 0);
  const archR = archL.clone();
  archR.position.x = 0.8;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.25, 0.6), chromeMat);
  archTop.position.y = 2.4;
  const detectorLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.8 })
  );
  detectorLight.position.set(0, 2.4, 0.32);
  detector.add(archL, archR, archTop, detectorLight);
  detector.position.set(0, 0, 3.0);
  mall.add(detector);

  // SM MEGAMALL Signboard with Beveled Architectural Trim
  const signShape = new THREE.Shape();
  signShape.moveTo(-3.65, -0.82);
  signShape.lineTo(3.65, -0.82);
  signShape.lineTo(3.65, 0.82);
  signShape.lineTo(-3.65, 0.82);
  signShape.closePath();
  const signFrameGeo = new THREE.ExtrudeGeometry(signShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  const signBack = new THREE.Mesh(signFrameGeo, blueWallMat);
  signBack.position.set(0, 7.8, 2.08);
  mall.add(signBack);

  const megamallSignTex = createSignTexture('SM MEGAMALL', '#1e40af', '#ffffff', '#60a5fa');
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: megamallSignTex,
    emissive: 0x1d4ed8,
    emissiveMap: megamallSignTex,
    emissiveIntensity: 0.45,
    roughness: 0.28,
  });
  const letters = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.18, 0.08), signFaceMat);
  letters.position.set(0, 7.8, 2.31);
  mall.add(letters);

  // Rooftop architectural beacon crown
  const roofPlinth = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.45, 2.4), chromeMat);
  roofPlinth.position.set(0, 11.22, 0);
  const spireMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 2.2, 10), chromeMat);
  spireMast.position.set(0, 12.5, 0);
  const spireBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.2 })
  );
  spireBeacon.position.set(0, 13.65, 0);
  mall.add(roofPlinth, spireMast, spireBeacon);

  return mall;
}

/**
 * Creates Destination 3: Gongfu Hotpot Pavilion & Interactive Dining Booth
 */
export function createGongfuHotpot(): { group: THREE.Group; potPosition: THREE.Vector3 } {
  const hotpot = new THREE.Group();
  hotpot.name = 'Dest3_GongfuHotpot';

  const woodTexture = createHotpotWoodTexture();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.7 });

  // Pavilion floor deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(9, 0.4, 9), woodMat);
  deck.position.y = 0.2;
  deck.receiveShadow = true;
  hotpot.add(deck);

  // Carved wooden pillars
  [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 4.2, 10), woodMat);
    pillar.position.set(px, 2.3, pz);
    pillar.castShadow = true;
    hotpot.add(pillar);
  });

  // Tiled Pagoda Roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.5, 2.2, 4), materialsCache.woodRoof);
  roof.position.y = 5.2;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  hotpot.add(roof);

  // Hanging glowing red silk lanterns
  const lanternOffsets = [
    [-3.2, 3.6, -3.2],
    [3.2, 3.6, -3.2],
    [-3.2, 3.6, 3.2],
    [3.2, 3.6, 3.2],
  ];
  lanternOffsets.forEach(([lx, ly, lz]) => {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 12), materialsCache.lanternRed);
    lantern.scale.set(1, 1.3, 1);
    lantern.position.set(lx, ly, lz);
    hotpot.add(lantern);

    // Warm red point light
    const pLight = new THREE.PointLight(0xef4444, 1.2, 6);
    pLight.position.set(lx, ly - 0.2, lz);
    hotpot.add(pLight);
  });

  // Center dining table
  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.5, 0.75, 16), woodMat);
  table.position.set(0, 0.75, 0);
  table.castShadow = true;
  hotpot.add(table);

  // Sculpted Lathe Copper Hotpot Cauldron with Brass Side Handles
  const cauldronGroup = new THREE.Group();
  cauldronGroup.position.set(0, 1.12, 0);
  const cauldronProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.34, 0),
    new THREE.Vector2(0.36, 0.05),
    new THREE.Vector2(0.56, 0.16),
    new THREE.Vector2(0.66, 0.32),
    new THREE.Vector2(0.71, 0.36),
    new THREE.Vector2(0.64, 0.37),
    new THREE.Vector2(0.58, 0.31),
  ];
  const cauldronBody = new THREE.Mesh(
    new THREE.LatheGeometry(cauldronProfile, 24),
    materialsCache.copperPot
  );
  cauldronBody.castShadow = true;

  // Dual brass ring handles
  [-0.66, 0.66].forEach((hx) => {
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.022, 8, 16, Math.PI),
      materialsCache.brass
    );
    handle.position.set(hx, 0.25, 0);
    handle.rotation.z = hx < 0 ? Math.PI / 2 : -Math.PI / 2;
    cauldronGroup.add(handle);
  });

  // Boiling soup surface
  const soup = new THREE.Mesh(new THREE.CircleGeometry(0.59, 20), materialsCache.soupRed);
  soup.rotation.x = -Math.PI / 2;
  soup.position.y = 0.31;

  // Center brass divider ring & floating mushroom/herb garnishes
  const centerRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.02, 8, 16),
    materialsCache.brass
  );
  centerRim.rotation.x = Math.PI / 2;
  centerRim.position.y = 0.315;
  cauldronGroup.add(cauldronBody, soup, centerRim);
  hotpot.add(cauldronGroup);

  // Booth seats
  [-1.6, 1.6].forEach((bz) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.7), woodMat);
    bench.position.set(0, 0.6, bz);
    bench.castShadow = true;
    hotpot.add(bench);
  });

  return {
    group: hotpot,
    potPosition: new THREE.Vector3(0, 1.4, 0),
  };
}

/**
 * Creates Destination 4: Tatalon Residential Flower Lane
 */
export function createTatalonLane(): THREE.Group {
  const tatalon = new THREE.Group();
  tatalon.name = 'Dest4_Tatalon';

  const timberTex = createTimberWallTexture();
  const timberMat = new THREE.MeshStandardMaterial({
    map: timberTex,
    bumpMap: timberTex,
    bumpScale: 0.04,
    roughness: 0.82,
  });
  const roofTex = createRoofTileTexture('#7f1d1d');
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex,
    bumpMap: roofTex,
    bumpScale: 0.04,
    roughness: 0.72,
  });

  // Cozy timber houses flanking the lane
  [-4.5, 4.5].forEach((hx) => {
    const house = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.5, 6), timberMat);
    walls.position.y = 1.75;
    walls.castShadow = true;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(4, 2, 4), roofMat);
    roof.position.y = 4.2;
    roof.rotation.y = Math.PI / 4;
    house.add(walls, roof);
    house.position.set(hx, 0, -2);
    tatalon.add(house);
  });

  // Wooden arbor / pergola framing the path
  const arbor = new THREE.Group();
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
  [-1.8, 1.8].forEach((ax) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 8), beamMat);
    post.position.set(ax, 1.6, 0);
    post.castShadow = true;
    arbor.add(post);
  });
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 0.3), beamMat);
  crossBeam.position.y = 3.2;
  arbor.add(crossBeam);

  // Vibrant Bougainvillea flowers draping over arbor
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48, // vibrant magenta
    roughness: 0.5,
  });
  for (let f = 0; f < 8; f++) {
    const cluster = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), flowerMat);
    cluster.position.set(-1.6 + f * 0.45, 3.2 + (f % 2) * 0.15, (Math.random() - 0.5) * 0.3);
    arbor.add(cluster);
  }

  // Fairy light point lights
  const fairyLight = new THREE.PointLight(0xfef08a, 1.5, 8);
  fairyLight.position.set(0, 3.0, 0);
  arbor.add(fairyLight);

  arbor.position.set(0, 0, 1.5);
  tatalon.add(arbor);

  // Decorative festive bunting flags across the lane
  const buntingColors = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0x8b5cf6];
  for (let i = 0; i < 9; i++) {
    const flagGeo = new THREE.ConeGeometry(0.16, 0.35, 3);
    flagGeo.rotateZ(Math.PI);
    const flagMat = new THREE.MeshStandardMaterial({ color: buntingColors[i % buntingColors.length] });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(-2.4 + i * 0.6, 3.6 - Math.abs(i - 4) * 0.08, 0);
    tatalon.add(flag);
  }

  return tatalon;
}

/**
 * Creates Destination 5: World Vision Corporate HQ
 */
export function createWorldVisionHQ(): THREE.Group {
  const wv = new THREE.Group();
  wv.name = 'Dest5_WorldVision';

  const steelMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture('#334155'),
    metalness: 0.78,
    roughness: 0.26,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    map: createMallGlassTexture(),
    transparent: true,
    opacity: 0.78,
    roughness: 0.12,
    metalness: 0.82,
  });
  const wvSignTex = createSignTexture('WORLD VISION', '#ea580c', '#ffffff', '#fed7aa');
  const orangeBrandMat = new THREE.MeshStandardMaterial({
    map: wvSignTex,
    emissive: 0xc2410c,
    emissiveMap: wvSignTex,
    emissiveIntensity: 0.35,
    roughness: 0.38,
  });

  // Modern corporate glass & steel building
  const hqMain = new THREE.Mesh(new THREE.BoxGeometry(11, 7, 6), steelMat);
  hqMain.position.y = 3.5;
  hqMain.castShadow = true;
  wv.add(hqMain);

  // Floor-to-ceiling glass front
  const glassFront = new THREE.Mesh(new THREE.BoxGeometry(9.6, 5.5, 0.1), glassMat);
  glassFront.position.set(0, 3.2, 3.06);
  wv.add(glassFront);

  // World Vision Orange Corporate Brand Signage
  const brandSign = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.2, 0.2), orangeBrandMat);
  brandSign.position.set(0, 5.8, 3.2);
  wv.add(brandSign);

  // Stylized white emblem beside text
  const starEmblem = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), materialsCache.shoesWhite);
  starEmblem.position.set(-2.92, 5.8, 3.32);
  wv.add(starEmblem);

  // Community outreach photo gallery boards outside
  [-2.6, 2.6].forEach((bx, idx) => {
    const board = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.08), steelMat);
    const photo = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 1.0, 0.02),
      new THREE.MeshStandardMaterial({
        map: createMemoryPhotoTexture(idx === 0 ? 'Hope & Care' : 'Education First', '#38bdf8'),
      })
    );
    photo.position.z = 0.05;
    board.add(frame, photo);

    // Stand legs
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8), steelMat);
    leg.position.y = -0.9;
    board.add(leg);

    board.position.set(bx, 1.6, 4.2);
    wv.add(board);
  });

  return wv;
}

/**
 * Creates Destination 6: Gelo's House in QC (The Grand Climax Venue)
 */
export function createQCHouse(): THREE.Group {
  const qc = new THREE.Group();
  qc.name = 'Dest6_QCHouse';

  const parquetMat = new THREE.MeshStandardMaterial({ map: createParquetTexture(), roughness: 0.5 });
  const rugMat = new THREE.MeshStandardMaterial({ map: createRugTexture(), roughness: 0.9 });
  const warmWallMat = new THREE.MeshStandardMaterial({ color: 0xfdfcfb, roughness: 0.85 });

  // Living room deck floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 10), parquetMat);
  floor.position.y = 0.15;
  floor.receiveShadow = true;
  qc.add(floor);

  // Warm ambient back walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 4.5, 0.4), warmWallMat);
  backWall.position.set(0, 2.4, -4.8);
  backWall.castShadow = true;
  qc.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.5, 10), warmWallMat);
  leftWall.position.set(-4.8, 2.4, 0);
  leftWall.castShadow = true;
  qc.add(leftWall);

  // Persian Rug on floor where Negra rests
  const rug = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.02, 3.2), rugMat);
  rug.position.set(0, 0.31, 0.5);
  rug.receiveShadow = true;
  qc.add(rug);

  // Deep Emerald Velvet Sofa
  const sofa = new THREE.Group();
  // Seat base
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 1.4), materialsCache.velvetSofa);
  seatBase.position.y = 0.45;
  seatBase.castShadow = true;
  // Backrest
  const backRest = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.1, 0.4), materialsCache.velvetSofa);
  backRest.position.set(0, 0.95, -0.6);
  backRest.castShadow = true;
  // Armrests (Duke perches on the right armrest!)
  [-1.9, 1.9].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.85, 1.55), materialsCache.velvetSofa);
    arm.position.set(ax, 0.7, 0);
    arm.castShadow = true;
    sofa.add(arm);
  });
  sofa.add(seatBase, backRest);
  sofa.position.set(0, 0, -2.6);
  qc.add(sofa);

  // Wooden Coffee Table with Framed Photos
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.6 });
  const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 1.1), tableMat);
  coffeeTable.position.set(0, 0.54, 0.4);
  coffeeTable.castShadow = true;
  qc.add(coffeeTable);

  // Framed Couple Photos on Coffee Table
  const photoCaptions = ['Makaturing Days', 'Gongfu Comfort'];
  [-0.6, 0.6].forEach((px, i) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 0.04), materialsCache.gold);
    const photo = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.38, 0.01),
      new THREE.MeshStandardMaterial({ map: createMemoryPhotoTexture(photoCaptions[i]) })
    );
    photo.position.z = 0.025;
    const framedPhoto = new THREE.Group();
    framedPhoto.add(frame, photo);
    framedPhoto.position.set(px, 0.95, 0.4);
    framedPhoto.rotation.x = -0.2;
    qc.add(framedPhoto);
  });

  // Framed Wall Memory Collage centered above the Emerald Sofa
  const wallFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.45, 0.08), materialsCache.gold);
  wallFrame.position.set(0, 2.75, -4.56);
  const wallArt = new THREE.Mesh(
    new THREE.PlaneGeometry(2.38, 1.24),
    new THREE.MeshStandardMaterial({
      map: createMemoryPhotoTexture('Our Safe Haven · QC', '#f59e0b'),
      roughness: 0.45,
    })
  );
  wallArt.position.set(0, 2.75, -4.51);
  qc.add(wallFrame, wallArt);

  // Warm fairy light swag + glowing bulbs along the back wall
  const swagCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.2, 4.15, -4.55),
    new THREE.Vector3(-2.1, 3.65, -4.55),
    new THREE.Vector3(0, 3.9, -4.55),
    new THREE.Vector3(2.1, 3.65, -4.55),
    new THREE.Vector3(4.2, 4.15, -4.55),
  ]);
  const swagWire = new THREE.Mesh(
    new THREE.TubeGeometry(swagCurve, 28, 0.018, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
  );
  qc.add(swagWire);

  const bulbGeo = new THREE.SphereGeometry(0.065, 10, 10);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 1.0,
    roughness: 0.15,
  });
  for (let b = 0; b <= 8; b++) {
    const pt = swagCurve.getPointAt(b / 8);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(pt.x, pt.y - 0.06, pt.z + 0.02);
    qc.add(bulb);
  }

  const stringLights = new THREE.PointLight(0xfef08a, 1.8, 10);
  stringLights.position.set(0, 3.2, -3.8);
  qc.add(stringLights);

  // Sculpted 6-part Indoor Glazed Ceramic Monsteras (flush on living room floor y = 0.30)
  const potMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.05 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.96 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.8 });
  const plantMat = new THREE.MeshStandardMaterial({
    map: createLeafFoliageTexture('#166534'),
    roughness: 0.64,
  });
  const indoorPotGeo = createSculptedPotGeometry(0.28, 0.42, 0.40, 0.68);
  [-3.8, 3.8].forEach((px) => {
    const planter = new THREE.Group();
    const pot = new THREE.Mesh(indoorPotGeo, potMat);
    pot.castShadow = true;

    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 14), soilMat);
    soil.position.y = 0.64;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.48, 8), stemMat);
    stem.position.y = 0.85;
    stem.castShadow = true;

    const leafMain = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 1), plantMat);
    leafMain.position.set(0, 1.24, 0);
    leafMain.castShadow = true;

    const leafSideA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 1), plantMat);
    leafSideA.position.set(-0.32, 1.05, 0.18);
    leafSideA.castShadow = true;

    const leafSideB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), plantMat);
    leafSideB.position.set(0.3, 1.08, -0.16);
    leafSideB.castShadow = true;

    planter.add(pot, soil, stem, leafMain, leafSideA, leafSideB);
    planter.position.set(px, 0.3, -3.8);
    qc.add(planter);
  });

  return qc;
}

/**
 * Creates decorative parkway elements: Stylized Trees, Streetlamps, Flowers
 */
export function createParkwayProps(): THREE.Group {
  const parkway = new THREE.Group();
  parkway.name = 'ParkwayProps';

  const barkTex = createBarkTexture();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    bumpMap: barkTex,
    bumpScale: 0.05,
    roughness: 0.9,
  });
  const foliageMat1 = new THREE.MeshStandardMaterial({
    map: createLeafFoliageTexture('#22c55e'),
    roughness: 0.68,
  });
  const foliageMat2 = new THREE.MeshStandardMaterial({
    map: createLeafFoliageTexture('#15803d'),
    roughness: 0.78,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture('#334155'),
    metalness: 0.8,
    roughness: 0.28,
  });
  const curbStoneMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.88,
    metalness: 0.05,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x3e2723,
    roughness: 0.95,
  });
  const blossomMats = [
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.55 }),
  ];

  // Multi-part composite trees placed along the parkway (root collar + trunk + 2 branches + 3 canopy clusters)
  const treePositions: [number, number][] = [
    [-15, 10], [15, 8], [25, -5], [45, 12], [50, -30],
    [5, -25], [-12, -45], [-35, -15], [-20, 25], [10, -50],
  ];

  treePositions.forEach(([tx, tz], i) => {
    const tree = new THREE.Group();

    const rootCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.48, 0.36, 8),
      trunkMat
    );
    rootCollar.position.y = 0.18;
    rootCollar.castShadow = true;

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.33, 2.55, 8), trunkMat);
    trunk.position.y = 1.28;
    trunk.castShadow = true;

    const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.1, 7), trunkMat);
    branchL.position.set(-0.42, 2.2, 0.15);
    branchL.rotation.z = 0.58;
    branchL.castShadow = true;

    const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.05, 7), trunkMat);
    branchR.position.set(0.42, 2.15, -0.15);
    branchR.rotation.z = -0.54;
    branchR.castShadow = true;

    const primaryMat = i % 2 === 0 ? foliageMat1 : foliageMat2;
    const secondaryMat = i % 2 === 0 ? foliageMat2 : foliageMat1;
    const crownSize = 1.15 + (i % 3) * 0.18;

    const mainCanopy = new THREE.Mesh(
      new THREE.DodecahedronGeometry(crownSize, 1),
      primaryMat
    );
    mainCanopy.position.set(0, 3.35, 0);
    mainCanopy.castShadow = true;

    const sideCanopyL = new THREE.Mesh(
      new THREE.DodecahedronGeometry(crownSize * 0.72, 1),
      secondaryMat
    );
    sideCanopyL.position.set(-0.78, 2.8, 0.25);
    sideCanopyL.castShadow = true;

    const sideCanopyR = new THREE.Mesh(
      new THREE.DodecahedronGeometry(crownSize * 0.68, 1),
      secondaryMat
    );
    sideCanopyR.position.set(0.75, 2.75, -0.22);
    sideCanopyR.castShadow = true;

    tree.add(rootCollar, trunk, branchL, branchR, mainCanopy, sideCanopyL, sideCanopyR);
    tree.rotation.y = (i * 0.85) % (Math.PI * 2);
    tree.position.set(tx, 0, tz);
    parkway.add(tree);
  });

  // Composite roadside flowerbed planters along the avenues
  const planterPositions: [number, number][] = [
    [6.5, 12],
    [13.5, 2],
    [13.5, -14],
    [6.5, -28],
  ];

  planterPositions.forEach(([px, pz], idx) => {
    const planter = new THREE.Group();
    const curb = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 1.1), curbStoneMat);
    curb.position.y = 0.14;
    curb.castShadow = true;
    curb.receiveShadow = true;

    const soil = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 0.82), soilMat);
    soil.position.y = 0.27;

    planter.add(curb, soil);

    const offsets: [number, number][] = [
      [-0.58, -0.16],
      [-0.18, 0.14],
      [0.24, -0.14],
      [0.6, 0.12],
    ];
    offsets.forEach(([ox, oz], bIdx) => {
      const leafBase = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), foliageMat2);
      leafBase.position.set(ox, 0.38, oz);
      const blossom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.12, 0),
        blossomMats[(idx + bIdx) % blossomMats.length]
      );
      blossom.position.set(ox, 0.5, oz);
      planter.add(leafBase, blossom);
    });

    planter.position.set(px, 0, pz);
    parkway.add(planter);
  });

  // Multi-part Streetlamps with Lathe Plinth, Curved TubeGeometry Gooseneck & Finial Cap
  const lampPositions: [number, number][] = [
    [10, 10], [30, 8], [45, -5], [15, -20], [-10, -20], [-25, 5],
  ];
  const gooseneckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.25, 0),
    new THREE.Vector3(0.08, 3.68, 0),
    new THREE.Vector3(0.36, 3.74, 0),
    new THREE.Vector3(0.55, 3.45, 0),
  ]);
  const gooseneckGeo = new THREE.TubeGeometry(gooseneckCurve, 14, 0.042, 8, false);
  const lampBaseGeo = new THREE.CylinderGeometry(0.11, 0.18, 0.38, 10);
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });

  lampPositions.forEach(([lx, lz]) => {
    const lamp = new THREE.Group();
    const base = new THREE.Mesh(lampBaseGeo, curbStoneMat);
    base.position.y = 0.19;
    base.castShadow = true;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 3.1, 10), lampMat);
    pole.position.y = 1.9;
    pole.castShadow = true;

    const neck = new THREE.Mesh(gooseneckGeo, lampMat);
    neck.castShadow = true;

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), lampGlobeMat);
    lantern.position.set(0.55, 3.26, 0);

    const finialCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 10), lampMat);
    finialCap.position.set(0.55, 3.44, 0);

    const light = new THREE.PointLight(0xfef08a, 1.2, 9);
    light.position.set(0.55, 3.2, 0);

    lamp.add(base, pole, neck, lantern, finialCap, light);
    lamp.position.set(lx, 0, lz);
    parkway.add(lamp);
  });

  // InstancedMesh Sculpted 3-Blade Meadow Grass Clumps (220 instances, single draw call)
  const rand = seededModelRand(5150);
  const grassCount = 220;
  const makeBlade = (rotY: number, tiltZ: number, height: number) => {
    const b = new THREE.ConeGeometry(0.048, height, 4);
    b.translate(0, height * 0.5, 0);
    b.rotateZ(tiltZ);
    b.rotateY(rotY);
    return b;
  };
  const grassGeo = mergeGeometries([
    makeBlade(0, 0.18, 0.34),
    makeBlade(2.1, 0.22, 0.29),
    makeBlade(4.2, 0.16, 0.31),
  ]);
  const grassInstMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
  });
  const grassInstanced = new THREE.InstancedMesh(grassGeo, grassInstMat, grassCount);
  grassInstanced.receiveShadow = true;

  const flowerCount = 54;
  const flowerGeo = new THREE.OctahedronGeometry(0.09, 0);
  const flowerInstMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.05,
  });
  const flowerInstanced = new THREE.InstancedMesh(flowerGeo, flowerInstMat, flowerCount);

  const dummy = new THREE.Object3D();
  const colorScratch = new THREE.Color();
  const grassPalette = [0x4ade80, 0x22c55e, 0x16a34a, 0x86efac];
  const flowerPalette = [0xfef08a, 0xf472b6, 0xfbbf24, 0xf8fafc];

  // Building & path clearance check so grass tufts only border meadows & paths
  const buildingZones: [number, number, number][] = [
    [0, 0, 8.5],
    [35, 20, 10.5],
    [60, -15, 9.0],
    [20, -45, 9.0],
    [-25, -35, 9.5],
    [-40, 15, 9.5],
  ];
  const isClearMeadowSpot = (x: number, z: number) => {
    // Keep off stone parkways (X=10 +/- 3.3 and Z=5 +/- 3.3)
    if (Math.abs(x - 10) < 3.4 || Math.abs(z - 5) < 3.4) return false;
    for (let b = 0; b < buildingZones.length; b++) {
      const [bx, bz, rad] = buildingZones[b];
      if (Math.hypot(x - bx, z - bz) < rad) return false;
    }
    return true;
  };

  let placedGrass = 0;
  let placedFlower = 0;
  let attempts = 0;
  while (placedGrass < grassCount && attempts < 1400) {
    attempts++;
    const gx = (rand() - 0.5) * 140;
    const gz = (rand() - 0.5) * 130;
    if (!isClearMeadowSpot(gx, gz)) continue;

    const scaleJitter = 0.82 + rand() * 0.36; // +/- 18% variation
    dummy.position.set(gx, 0, gz);
    dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    dummy.scale.set(scaleJitter, scaleJitter * (0.85 + rand() * 0.35), scaleJitter);
    dummy.updateMatrix();
    grassInstanced.setMatrixAt(placedGrass, dummy.matrix);

    colorScratch.setHex(grassPalette[placedGrass % grassPalette.length]);
    grassInstanced.setColorAt(placedGrass, colorScratch);

    if (placedFlower < flowerCount && placedGrass % 3 === 0) {
      const fScale = 0.8 + rand() * 0.4;
      dummy.position.set(gx + (rand() - 0.5) * 0.35, 0.24 * scaleJitter, gz + (rand() - 0.5) * 0.35);
      dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
      dummy.scale.setScalar(fScale);
      dummy.updateMatrix();
      flowerInstanced.setMatrixAt(placedFlower, dummy.matrix);
      colorScratch.setHex(flowerPalette[placedFlower % flowerPalette.length]);
      flowerInstanced.setColorAt(placedFlower, colorScratch);
      placedFlower++;
    }

    placedGrass++;
  }

  grassInstanced.count = placedGrass;
  grassInstanced.instanceMatrix.needsUpdate = true;
  if (grassInstanced.instanceColor) grassInstanced.instanceColor.needsUpdate = true;
  grassInstanced.computeBoundingSphere();

  flowerInstanced.count = placedFlower;
  flowerInstanced.instanceMatrix.needsUpdate = true;
  if (flowerInstanced.instanceColor) flowerInstanced.instanceColor.needsUpdate = true;
  flowerInstanced.computeBoundingSphere();

  parkway.add(grassInstanced, flowerInstanced);

  return parkway;
}
