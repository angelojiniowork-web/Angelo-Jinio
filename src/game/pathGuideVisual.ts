import * as THREE from 'three';
import { createPathGuideTexture } from './textures.ts';
import { computeGuideEndpoints, computeChevronPlacements } from './pathGuide.ts';

const MAX_CHEVRONS = 22;

function createChevronGeometry(): THREE.BufferGeometry {
  // Draw chevron pointing along +Y in 2D shape space, then lay flat so +Y -> +Z
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.36);
  shape.lineTo(0.42, -0.14);
  shape.lineTo(0.28, -0.26);
  shape.lineTo(0, 0.08);
  shape.lineTo(-0.28, -0.26);
  shape.lineTo(-0.42, -0.14);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });

  // Lay flat on X-Z plane with tip pointing toward +Z and +Y normal upward
  geo.rotateX(-Math.PI / 2);
  geo.rotateY(Math.PI);
  return geo;
}

export class PathGuideSystem {
  public group: THREE.Group;
  private ribbonMesh: THREE.Mesh;
  private ribbonTexture: THREE.CanvasTexture;
  private ribbonMaterial: THREE.MeshBasicMaterial;
  private chevronPool: THREE.Mesh[] = [];
  private chevronMaterial: THREE.MeshStandardMaterial;
  private targetRing: THREE.Mesh;
  private targetDisc: THREE.Mesh;
  private targetRingMat: THREE.MeshBasicMaterial;
  private targetDiscMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'PathGuideSystem';
    scene.add(this.group);

    // 1. Ground illuminated directional ribbon
    // Rotate -PI/2 on X then PI on Y so v=1 (chevron tips) and upward normal align with +Z & +Y
    const ribbonGeo = new THREE.PlaneGeometry(1.18, 1, 1, 1);
    ribbonGeo.rotateX(-Math.PI / 2);
    ribbonGeo.rotateY(Math.PI);

    this.ribbonTexture = createPathGuideTexture();
    this.ribbonMaterial = new THREE.MeshBasicMaterial({
      map: this.ribbonTexture,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.ribbonMesh = new THREE.Mesh(ribbonGeo, this.ribbonMaterial);
    this.ribbonMesh.renderOrder = 2;
    this.group.add(this.ribbonMesh);

    // 2. Pool of 3D floating golden chevrons riding above the ribbon
    const chevronGeo = createChevronGeometry();
    this.chevronMaterial = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.35,
      transparent: true,
      opacity: 0.92,
    });

    for (let i = 0; i < MAX_CHEVRONS; i++) {
      const chevron = new THREE.Mesh(chevronGeo, this.chevronMaterial);
      chevron.visible = false;
      chevron.renderOrder = 3;
      this.group.add(chevron);
      this.chevronPool.push(chevron);
    }

    // 3. Target pulsing beacon ring at the next NPC's feet
    const ringGeo = new THREE.RingGeometry(0.68, 0.92, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.targetRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    this.targetRing = new THREE.Mesh(ringGeo, this.targetRingMat);
    this.targetRing.position.y = 0.075;
    this.targetRing.renderOrder = 4;
    this.group.add(this.targetRing);

    const discGeo = new THREE.CircleGeometry(0.66, 32);
    discGeo.rotateX(-Math.PI / 2);
    this.targetDiscMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.targetDisc = new THREE.Mesh(discGeo, this.targetDiscMat);
    this.targetDisc.position.y = 0.068;
    this.targetDisc.renderOrder = 3;
    this.group.add(this.targetDisc);
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    visible: boolean
  ) {
    if (!visible) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;

    // Pulse the target beacon ring at the NPC's feet even when Arky is right beside them
    this.targetRing.position.set(targetPos.x, 0.075, targetPos.z);
    this.targetDisc.position.set(targetPos.x, 0.068, targetPos.z);
    const pulse = 1 + Math.sin(time * 4.2) * 0.1;
    this.targetRing.scale.set(pulse, 1, pulse);
    this.targetRingMat.opacity = 0.65 + Math.sin(time * 4.2) * 0.22;
    this.targetDiscMat.opacity = 0.16 + Math.sin(time * 4.2) * 0.07;

    const endpoints = computeGuideEndpoints(
      { x: playerPos.x, z: playerPos.z },
      { x: targetPos.x, z: targetPos.z },
      0.62,
      1.1
    );

    if (!endpoints.visible || endpoints.trimmedLength <= 0.2) {
      this.ribbonMesh.visible = false;
      for (let i = 0; i < MAX_CHEVRONS; i++) {
        this.chevronPool[i].visible = false;
      }
      return;
    }

    // Update ground ribbon transform & animated forward scroll
    this.ribbonMesh.visible = true;
    const midX = (endpoints.start.x + endpoints.end.x) * 0.5;
    const midZ = (endpoints.start.z + endpoints.end.z) * 0.5;
    this.ribbonMesh.position.set(midX, 0.065, midZ);
    this.ribbonMesh.rotation.set(0, endpoints.yaw, 0);
    this.ribbonMesh.scale.set(1, 1, endpoints.trimmedLength);

    this.ribbonTexture.repeat.y = Math.max(1, endpoints.trimmedLength / 2.1);
    this.ribbonTexture.offset.y = (this.ribbonTexture.offset.y - dt * 1.9) % 1;
    this.ribbonMaterial.opacity = 0.78 + Math.sin(time * 3.5) * 0.1;

    // Update floating 3D chevron pool
    const placements = computeChevronPlacements(
      endpoints.start,
      endpoints.end,
      3.2,
      MAX_CHEVRONS
    );

    for (let i = 0; i < MAX_CHEVRONS; i++) {
      const chevron = this.chevronPool[i];
      if (i < placements.length) {
        const p = placements[i];
        const wave = Math.sin(time * 5.0 - p.normalizedProgress * 10.0);
        chevron.visible = true;
        chevron.position.set(p.x, 0.22 + wave * 0.045, p.z);
        chevron.rotation.set(0, p.yaw, 0);
        const s = 0.86 + Math.max(0, wave) * 0.18;
        chevron.scale.set(s, 1, s);
      } else {
        chevron.visible = false;
      }
    }
  }

  public dispose() {
    this.ribbonMesh.geometry.dispose();
    this.ribbonMaterial.dispose();
    this.ribbonTexture.dispose();
    if (this.chevronPool.length > 0) {
      this.chevronPool[0].geometry.dispose();
    }
    this.chevronMaterial.dispose();
    this.targetRing.geometry.dispose();
    this.targetRingMat.dispose();
    this.targetDisc.geometry.dispose();
    this.targetDiscMat.dispose();
  }
}
