import * as THREE from 'three';

/**
 * High-performance, zero-GC particle effects for:
 * 1. Active Waypoint Beacon & Floating Directional Pointer
 * 2. Hotpot Steam & Heart Particles
 * 3. Cat Petting Love Hearts
 * 4. Golden Blessing Aura
 * 5. Climax Confetti Cannon Explosion
 * 6. Dynamic Weather Particles (Slanted Rain Streaks, Rain Splashes & Drifting Fog Mist)
 */

export class ParticleSystem {
  public waypointGroup: THREE.Group;
  private waypointBeam: THREE.Mesh;
  private waypointRing: THREE.Mesh;
  private waypointArrow: THREE.Mesh;

  // Hotpot steam
  private steamPoints: THREE.Points;
  private steamPositions: Float32Array;
  private steamCount = 60;
  private steamOrigin = new THREE.Vector3(60, 1.4, -15);

  // Love heart particles (pre-allocated geometry + pooled materials)
  private heartGroup: THREE.Group;
  private sharedHeartGeo: THREE.ShapeGeometry;
  private activeHearts: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; vy: number; life: number; maxLife: number }[] = [];

  // Blessing aura particles
  private auraPoints: THREE.Points;
  private auraPositions: Float32Array;
  private auraCount = 80;
  public auraActive = false;

  // Confetti cannon (shared geometry & palette materials)
  private confettiGroup: THREE.Group;
  private sharedConfettiGeo: THREE.PlaneGeometry;
  private confettiMaterials: THREE.MeshBasicMaterial[] = [];
  private confettiPieces: {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rotX: number;
    rotY: number;
    rotZ: number;
  }[] = [];
  public confettiActive = false;

  // Dynamic weather: Rain streaks (LineSegments) + splashes (Points) + Fog mist puffs (Points)
  private rainLines: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private rainSpeeds: Float32Array;
  private rainCount = 380;

  private splashPoints: THREE.Points;
  private splashMat: THREE.PointsMaterial;
  private splashPositions: Float32Array;
  private splashCount = 85;

  private mistPoints: THREE.Points;
  private mistMat: THREE.PointsMaterial;
  private mistTexture: THREE.CanvasTexture;
  private mistPositions: Float32Array;
  private mistCount = 95;
  private rainOpacity = 0;
  private mistOpacity = 0;

  constructor(scene: THREE.Scene) {
    // 1. Waypoint Beacon
    this.waypointGroup = new THREE.Group();
    this.waypointGroup.name = 'WaypointBeacon';

    // Vertical light beam
    const beamGeo = new THREE.CylinderGeometry(0.5, 0.5, 12, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.waypointBeam = new THREE.Mesh(beamGeo, beamMat);
    this.waypointBeam.position.y = 6;
    this.waypointGroup.add(this.waypointBeam);

    // Expanding ground ring
    const ringGeo = new THREE.RingGeometry(0.8, 1.3, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.waypointRing = new THREE.Mesh(ringGeo, ringMat);
    this.waypointRing.position.y = 0.08;
    this.waypointGroup.add(this.waypointRing);

    // Floating downward arrow pointer
    const arrowGeo = new THREE.ConeGeometry(0.4, 0.9, 6);
    arrowGeo.rotateX(Math.PI);
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.6,
      roughness: 0.3,
    });
    this.waypointArrow = new THREE.Mesh(arrowGeo, arrowMat);
    this.waypointArrow.position.y = 3.5;
    this.waypointGroup.add(this.waypointArrow);

    scene.add(this.waypointGroup);

    // 2. Hotpot Steam Points
    const steamGeo = new THREE.BufferGeometry();
    this.steamPositions = new Float32Array(this.steamCount * 3);
    for (let i = 0; i < this.steamCount; i++) {
      this.resetSteamParticle(i);
    }
    steamGeo.setAttribute('position', new THREE.BufferAttribute(this.steamPositions, 3));

    const steamMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.25,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    this.steamPoints = new THREE.Points(steamGeo, steamMat);
    scene.add(this.steamPoints);

    // 3. Heart Group & Shared Heart Shape Geometry
    this.heartGroup = new THREE.Group();
    scene.add(this.heartGroup);

    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, 0);
    heartShape.bezierCurveTo(-0.05, 0.05, -0.1, 0.1, 0, 0.2);
    heartShape.bezierCurveTo(0.1, 0.1, 0.05, 0.05, 0, 0);
    this.sharedHeartGeo = new THREE.ShapeGeometry(heartShape);

    // 4. Golden Blessing Aura
    const auraGeo = new THREE.BufferGeometry();
    this.auraPositions = new Float32Array(this.auraCount * 3);
    for (let i = 0; i < this.auraCount; i++) {
      this.auraPositions[i * 3] = (Math.random() - 0.5) * 1.4;
      this.auraPositions[i * 3 + 1] = Math.random() * 2.0;
      this.auraPositions[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
    }
    auraGeo.setAttribute('position', new THREE.BufferAttribute(this.auraPositions, 3));
    const auraMat = new THREE.PointsMaterial({
      color: 0xfcd34d,
      size: 0.18,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    this.auraPoints = new THREE.Points(auraGeo, auraMat);
    this.auraPoints.visible = false;
    scene.add(this.auraPoints);

    // 5. Confetti Cannon
    this.confettiGroup = new THREE.Group();
    scene.add(this.confettiGroup);
    this.sharedConfettiGeo = new THREE.PlaneGeometry(0.18, 0.18);
    const confettiColors = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0xec4899, 0xa855f7];
    this.confettiMaterials = confettiColors.map(
      (color) =>
        new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
        })
    );

    // 6. Dynamic Weather Particles: Slanted Rain Streaks
    const rainGeo = new THREE.BufferGeometry();
    this.rainPositions = new Float32Array(this.rainCount * 6); // 2 vertices * 3 floats per raindrop
    this.rainSpeeds = new Float32Array(this.rainCount);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainSpeeds[i] = 17 + Math.random() * 7;
      const rx = (Math.random() - 0.5) * 34;
      const ry = Math.random() * 18;
      const rz = (Math.random() - 0.5) * 34;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.16;
      this.rainPositions[idx + 4] = ry + 1.25;
      this.rainPositions[idx + 5] = rz - 0.07;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    scene.add(this.rainLines);

    // Rain ground splashes
    const splashGeo = new THREE.BufferGeometry();
    this.splashPositions = new Float32Array(this.splashCount * 3);
    for (let i = 0; i < this.splashCount; i++) {
      this.splashPositions[i * 3] = (Math.random() - 0.5) * 28;
      this.splashPositions[i * 3 + 1] = 0.08 + Math.random() * 0.25;
      this.splashPositions[i * 3 + 2] = (Math.random() - 0.5) * 28;
    }
    splashGeo.setAttribute('position', new THREE.BufferAttribute(this.splashPositions, 3));
    this.splashMat = new THREE.PointsMaterial({
      color: 0xf1f5f9,
      size: 0.22,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.splashPoints = new THREE.Points(splashGeo, this.splashMat);
    this.splashPoints.visible = false;
    this.splashPoints.frustumCulled = false;
    scene.add(this.splashPoints);

    // Soft radial mist sprite texture for fog wisps
    this.mistTexture = this.createMistSpriteTexture();
    const mistGeo = new THREE.BufferGeometry();
    this.mistPositions = new Float32Array(this.mistCount * 3);
    for (let i = 0; i < this.mistCount; i++) {
      this.mistPositions[i * 3] = (Math.random() - 0.5) * 38;
      this.mistPositions[i * 3 + 1] = 0.7 + Math.random() * 4.2;
      this.mistPositions[i * 3 + 2] = (Math.random() - 0.5) * 38;
    }
    mistGeo.setAttribute('position', new THREE.BufferAttribute(this.mistPositions, 3));
    this.mistMat = new THREE.PointsMaterial({
      color: 0xf1f5f9,
      map: this.mistTexture,
      size: 5.0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.mistPoints = new THREE.Points(mistGeo, this.mistMat);
    this.mistPoints.visible = false;
    this.mistPoints.frustumCulled = false;
    scene.add(this.mistPoints);
  }

  private createMistSpriteTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
      grad.addColorStop(0.5, 'rgba(241, 245, 249, 0.32)');
      grad.addColorStop(1, 'rgba(241, 245, 249, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  public setWeatherVisuals(rainOpacity: number, mistOpacity: number) {
    this.rainOpacity = Math.max(0, Math.min(1, rainOpacity));
    this.mistOpacity = Math.max(0, Math.min(1, mistOpacity));

    this.rainMat.opacity = this.rainOpacity;
    this.rainLines.visible = this.rainOpacity > 0.02;

    this.splashMat.opacity = this.rainOpacity * 0.62;
    this.splashPoints.visible = this.rainOpacity > 0.05;

    this.mistMat.opacity = this.mistOpacity * 0.52;
    this.mistPoints.visible = this.mistOpacity > 0.02;
  }

  public setWaypointTarget(pos: [number, number, number]) {
    this.waypointGroup.position.set(pos[0], pos[1], pos[2]);
  }

  private resetSteamParticle(i: number) {
    const idx = i * 3;
    this.steamPositions[idx] = this.steamOrigin.x + (Math.random() - 0.5) * 0.5;
    this.steamPositions[idx + 1] = this.steamOrigin.y + Math.random() * 0.2;
    this.steamPositions[idx + 2] = this.steamOrigin.z + (Math.random() - 0.5) * 0.5;
  }

  public spawnHeartParticles(center: THREE.Vector3, count: number = 6) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedHeartGeo, mat);
      mesh.scale.setScalar(0.7 + Math.random() * 0.6);
      mesh.position.set(
        center.x + (Math.random() - 0.5) * 0.6,
        center.y + 0.3 + Math.random() * 0.4,
        center.z + (Math.random() - 0.5) * 0.6
      );
      this.heartGroup.add(mesh);

      this.activeHearts.push({
        mesh,
        mat,
        vy: 0.6 + Math.random() * 0.5,
        life: 0,
        maxLife: 1.5 + Math.random() * 0.8,
      });
    }
  }

  public triggerCelebrationConfetti(origin: THREE.Vector3) {
    this.confettiActive = true;
    for (let i = 0; i < 180; i++) {
      const mat = this.confettiMaterials[i % this.confettiMaterials.length];
      const mesh = new THREE.Mesh(this.sharedConfettiGeo, mat);
      mesh.position.copy(origin);
      mesh.position.y += 2.0;

      const angle = Math.random() * Math.PI * 2;
      const speed = 2.0 + Math.random() * 4.5;

      this.confettiGroup.add(mesh);
      this.confettiPieces.push({
        mesh,
        vx: Math.cos(angle) * speed * 0.8,
        vy: 4.5 + Math.random() * 5.0,
        vz: Math.sin(angle) * speed * 0.8,
        rotX: (Math.random() - 0.5) * 8,
        rotY: (Math.random() - 0.5) * 8,
        rotZ: (Math.random() - 0.5) * 8,
      });
    }
  }

  public update(dt: number, time: number, playerPos?: THREE.Vector3) {
    // 1. Waypoint animation
    const ringScale = 1 + (Math.sin(time * 3) + 1) * 0.25;
    this.waypointRing.scale.set(ringScale, ringScale, 1);
    this.waypointArrow.position.y = 3.2 + Math.sin(time * 4) * 0.25;
    this.waypointArrow.rotation.y = time * 2;

    // 2. Steam particles update
    const posAttr = this.steamPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.steamCount; i++) {
      const idx = i * 3;
      this.steamPositions[idx + 1] += dt * 0.8;
      this.steamPositions[idx] += Math.sin(time * 4 + i) * dt * 0.1;

      if (this.steamPositions[idx + 1] > this.steamOrigin.y + 1.8) {
        this.resetSteamParticle(i);
      }
    }
    posAttr.needsUpdate = true;

    // 3. Heart particles update
    for (let i = this.activeHearts.length - 1; i >= 0; i--) {
      const h = this.activeHearts[i];
      h.life += dt;
      h.mesh.position.y += h.vy * dt;
      h.mesh.rotation.z += dt * 2;

      const progress = h.life / h.maxLife;
      h.mat.opacity = 1 - progress;

      if (h.life >= h.maxLife) {
        this.heartGroup.remove(h.mesh);
        h.mat.dispose();
        this.activeHearts.splice(i, 1);
      }
    }

    // 4. Blessing aura update around player
    if (this.auraActive && playerPos) {
      this.auraPoints.visible = true;
      this.auraPoints.position.copy(playerPos);
      this.auraPoints.rotation.y += dt * 1.5;
    } else {
      this.auraPoints.visible = false;
    }

    // 5. Confetti physics update
    if (this.confettiActive && this.confettiPieces.length > 0) {
      for (let i = 0; i < this.confettiPieces.length; i++) {
        const p = this.confettiPieces[i];
        p.vy -= 9.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;

        p.mesh.rotation.x += p.rotX * dt;
        p.mesh.rotation.y += p.rotY * dt;
        p.mesh.rotation.z += p.rotZ * dt;

        if (p.mesh.position.y < 0.05) {
          p.mesh.position.y = 0.05;
          p.vy = 0;
          p.vx *= 0.8;
          p.vz *= 0.8;
        }
      }
    }

    // 6. Dynamic weather particles centered around playerPos
    const centerX = playerPos ? playerPos.x : 0;
    const centerZ = playerPos ? playerPos.z : 0;

    if (this.rainLines.visible) {
      this.rainLines.position.set(centerX, 0, centerZ);
      const rainAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        const speed = this.rainSpeeds[i];
        const dx = -speed * 0.14 * dt;
        const dy = -speed * dt;
        const dz = -speed * 0.06 * dt;

        this.rainPositions[idx] += dx;
        this.rainPositions[idx + 1] += dy;
        this.rainPositions[idx + 2] += dz;
        this.rainPositions[idx + 3] += dx;
        this.rainPositions[idx + 4] += dy;
        this.rainPositions[idx + 5] += dz;

        if (this.rainPositions[idx + 1] < 0) {
          const rx = (Math.random() - 0.5) * 34;
          const ry = 14 + Math.random() * 4;
          const rz = (Math.random() - 0.5) * 34;
          this.rainPositions[idx] = rx;
          this.rainPositions[idx + 1] = ry;
          this.rainPositions[idx + 2] = rz;
          this.rainPositions[idx + 3] = rx - 0.16;
          this.rainPositions[idx + 4] = ry + 1.25;
          this.rainPositions[idx + 5] = rz - 0.07;
        }
      }
      rainAttr.needsUpdate = true;
    }

    if (this.splashPoints.visible) {
      this.splashPoints.position.set(centerX, 0, centerZ);
      const splashAttr = this.splashPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.splashCount; i++) {
        const idx = i * 3;
        this.splashPositions[idx + 1] += dt * 1.4;
        if (this.splashPositions[idx + 1] > 0.38) {
          this.splashPositions[idx] = (Math.random() - 0.5) * 28;
          this.splashPositions[idx + 1] = 0.05;
          this.splashPositions[idx + 2] = (Math.random() - 0.5) * 28;
        }
      }
      splashAttr.needsUpdate = true;
    }

    if (this.mistPoints.visible) {
      this.mistPoints.position.set(centerX, 0, centerZ);
      const mistAttr = this.mistPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.mistCount; i++) {
        const idx = i * 3;
        this.mistPositions[idx] += (0.55 + Math.sin(time * 0.4 + i) * 0.2) * dt;
        this.mistPositions[idx + 2] += Math.cos(time * 0.35 + i * 0.5) * 0.2 * dt;
        if (this.mistPositions[idx] > 19) {
          this.mistPositions[idx] = -19;
        }
      }
      mistAttr.needsUpdate = true;
    }
  }

  public dispose() {
    this.waypointBeam.geometry.dispose();
    (this.waypointBeam.material as THREE.Material).dispose();
    this.waypointRing.geometry.dispose();
    (this.waypointRing.material as THREE.Material).dispose();
    this.waypointArrow.geometry.dispose();
    (this.waypointArrow.material as THREE.Material).dispose();

    this.steamPoints.geometry.dispose();
    (this.steamPoints.material as THREE.Material).dispose();
    this.auraPoints.geometry.dispose();
    (this.auraPoints.material as THREE.Material).dispose();

    this.sharedHeartGeo.dispose();
    for (const h of this.activeHearts) {
      h.mat.dispose();
    }
    this.activeHearts.length = 0;

    this.sharedConfettiGeo.dispose();
    for (const mat of this.confettiMaterials) {
      mat.dispose();
    }
    this.confettiPieces.length = 0;

    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
    this.splashPoints.geometry.dispose();
    this.splashMat.dispose();
    this.mistPoints.geometry.dispose();
    this.mistMat.dispose();
    this.mistTexture.dispose();
  }
}
