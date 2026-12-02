import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createArkyCharacter,
  createNPC,
  createCat,
  createMakaturingApartment,
  createSMMegamall,
  createGongfuHotpot,
  createTatalonLane,
  createWorldVisionHQ,
  createQCHouse,
  createParkwayProps,
  CharacterRig,
  NPCRig,
} from './models.ts';
import {
  createCobblestoneTexture,
  createCobblestoneBumpTexture,
  createGrassTerrainTexture,
  createGrassBumpTexture,
  applyMaxAnisotropy,
  disposeAllProceduralTextures,
} from './textures.ts';
import { ParticleSystem } from './particles.ts';
import { PathGuideSystem } from './pathGuideVisual.ts';
import { Milestone, PlayerInput } from './types.ts';
import { getDistance2D } from './milestones.ts';
import { getZoneAtPosition, ZoneId } from './zones.ts';
import { detectSurfaceAt, SurfaceType } from './surfaces.ts';
import { computeWorldMovement } from './movementMath.ts';
import { computeFacingYaw, lerpAngle, computeDialogueCameraGoal } from './npcInteraction.ts';
import { audioManager } from './audio.ts';
import {
  WeatherCondition,
  WEATHER_PRESETS,
  interpolateWeatherVisuals,
} from './weather.ts';

const _camOffset = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _dialogueDesiredCamPos = new THREE.Vector3();
const _dialogueDesiredLookAt = new THREE.Vector3();
const _heartOrigin = new THREE.Vector3();

export interface WorldCallbacks {
  onInteractionAvailable: (prompt: string | null, targetType: string | null) => void;
  onPlayerPositionUpdate: (pos: {
    x: number;
    y: number;
    z: number;
    bearing: number;
    surface: SurfaceType;
  }) => void;
}

export class GameWorld {
  public container: HTMLElement;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;
  public particles: ParticleSystem;
  public pathGuide: PathGuideSystem;
  public nextTargetPos = new THREE.Vector3(0, 0, 6);
  public guideVisible: boolean = true;

  public arky: CharacterRig;
  public isSoftwareGl: boolean = false;
  public paused: boolean = false;
  private envTexture: THREE.Texture | null = null;
  private animFrameId: number = 0;
  private isDestroyed: boolean = false;
  private cleanupListeners: (() => void) | null = null;

  // Dynamic Weather & Procedural Skybox
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private sceneFog!: THREE.FogExp2;
  private skyDome!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private fromWeather: WeatherCondition = 'sunny';
  private targetWeather: WeatherCondition = 'sunny';
  private weatherTransition = 1;

  // Camera Orbit
  public cameraDistance = 5.6;
  public cameraPitch = 0.32; // vertical angle
  public cameraYaw = 0; // horizontal angle
  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Player physics (spawn 16m south of Ally so Arky walks up to Makaturing first)
  public playerPos = new THREE.Vector3(0, 0, 22);
  private playerVel = new THREE.Vector3();
  private playerRotation = Math.PI;
  public currentAnimState: 'idle' | 'walk' | 'run' | 'wave' | 'pet' | 'talk_listen' = 'idle';
  private stepSoundTimer = 0;
  private cameraLookTarget = new THREE.Vector3(0, 1.2, 22);

  // Entities
  private npcs: NPCRig[] = [];
  private geloNpc: NPCRig | null = null;
  public catNegra: { root: THREE.Group; update: (t: number) => void; pos: THREE.Vector3 };
  public catDuke: { root: THREE.Group; update: (t: number) => void; pos: THREE.Vector3 };
  public hotpotPos = new THREE.Vector3(60, 1.4, -15);

  // Active interaction
  public nearbyTarget: { type: 'npc' | 'cat_negra' | 'cat_duke' | 'hotpot'; name: string } | null = null;
  public speakingNpcName: string | null = null;
  public speakingAudioLevel: number = 0;
  private dialogueStartTime: number = 0;
  private callbacks: WorldCallbacks;

  constructor(container: HTMLElement, callbacks: WorldCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // Detect software WebGL
    this.isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // Scene & Fog - Dynamic skybox & atmospheric fog
    const initialPreset = WEATHER_PRESETS.sunny;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialPreset.skyHorizonHex);
    this.sceneFog = new THREE.FogExp2(initialPreset.fogHex, initialPreset.fogDensity);
    this.scene.fog = this.sceneFog;

    // Camera
    const aspect = container.clientWidth / container.clientHeight || 1;
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 300);
    this.camera.position.set(0, 3.5, 28);
    this.camera.lookAt(0, 1.2, 22);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
      alpha: false,
    });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    container.appendChild(this.renderer.domElement);

    // Studio IBL PBR Environment Reflections on every device so verified captures match GPU rendering
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    // Lighting Rig & Procedural Skybox Dome
    this.setupLighting();
    this.setupSkyboxDome();

    // Ground & Environments
    this.setupWorldTerrain();
    this.setupMilestoneEnvironments();

    // Arky
    this.arky = createArkyCharacter();
    this.arky.root.position.copy(this.playerPos);
    this.arky.root.rotation.y = this.playerRotation;
    this.scene.add(this.arky.root);

    // Cats
    const negra = createCat('negra');
    negra.root.position.set(-40, 0, 16.5);
    this.scene.add(negra.root);
    this.catNegra = { root: negra.root, update: negra.update, pos: negra.root.position };

    const duke = createCat('duke');
    duke.root.position.set(-38.1, 0.85, 12.4); // Perched on sofa armrest
    duke.root.rotation.y = -Math.PI / 2;
    this.scene.add(duke.root);
    this.catDuke = { root: duke.root, update: duke.update, pos: duke.root.position };

    // Particles & 3D Line Guide
    this.particles = new ParticleSystem(this.scene);
    this.particles.setWaypointTarget([0, 0, 6]);
    this.pathGuide = new PathGuideSystem(this.scene);

    // Ensure all procedural textures use the renderer's crispest anisotropic filtering
    applyMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    // Setup input listeners for camera drag
    this.setupCameraListeners();

    // Set initial camera position behind Arky
    this.updateCamera(1.0);

    // Pre-compile shaders upfront on hardware GPU (skip under software WebGL)
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Start loop
    this.lastTime = performance.now();
    this.startLoop();
  }

  private setupLighting() {
    // Cool sky-blue hemisphere fill vs neutral stone ground bounce
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x64748b, 0.95);
    this.scene.add(this.hemiLight);

    // Warm golden directional key sun
    this.sunLight = new THREE.DirectionalLight(0xffedd5, 1.85);
    this.sunLight.position.set(40, 60, 30);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 2048;
      this.sunLight.shadow.mapSize.height = 2048;
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 150;
      const d = 50;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.radius = 2;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);

    // Subtle cool sky rim fill opposite the sun for crisp silhouette separation
    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
    this.rimLight.position.set(-35, 30, -40);
    this.scene.add(this.rimLight);
  }

  private setupSkyboxDome() {
    const preset = WEATHER_PRESETS.sunny;
    const skyGeo = new THREE.SphereGeometry(240, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(preset.skyTopHex) },
        uHorizonColor: { value: new THREE.Color(preset.skyHorizonHex) },
        uSunDir: { value: new THREE.Vector3(40, 60, 30).normalize() },
        uSunGlow: { value: preset.sunGlowStrength },
        uCloudDensity: { value: preset.cloudDensity },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform float uSunGlow;
        uniform float uCloudDensity;
        uniform float uTime;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.6));

          // Soft procedural cloud bands drifting across upper sky
          float cloudBand = sin(dir.x * 5.0 + uTime * 0.06) * cos(dir.z * 4.5 - uTime * 0.04);
          float cloudBand2 = sin((dir.x + dir.z) * 8.0 - uTime * 0.09);
          float cloudMask = smoothstep(0.18, 0.72, 0.5 + 0.35 * cloudBand + 0.2 * cloudBand2);
          float skyMask = smoothstep(0.05, 0.45, h);
          vec3 cloudTint = mix(vec3(0.98, 0.99, 1.0), uHorizonColor * 0.92, uCloudDensity * 0.6);
          col = mix(col, cloudTint, cloudMask * skyMask * (0.25 + uCloudDensity * 0.45));

          // Soft warm sun halo when sunny
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col += vec3(1.0, 0.93, 0.76) * pow(sunAmt, 42.0) * 0.55 * uSunGlow;
          col += vec3(1.0, 0.97, 0.88) * smoothstep(0.997, 0.9994, sunAmt) * 0.9 * uSunGlow;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyDome.name = 'WeatherSkyboxDome';
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);
  }

  public setWeather(condition: WeatherCondition, immediate: boolean = false) {
    if (immediate) {
      this.fromWeather = condition;
      this.targetWeather = condition;
      this.weatherTransition = 1;
      this.applyWeatherState(0);
      return;
    }

    if (this.targetWeather === condition && this.weatherTransition >= 1) {
      return;
    }

    // Snapshot midpoint as new starting state if mid-transition
    if (this.weatherTransition < 1) {
      const current = interpolateWeatherVisuals(
        this.fromWeather,
        this.targetWeather,
        this.weatherTransition
      );
      this.skyMat.uniforms.uTopColor.value.setHex(current.skyTopHex);
      this.skyMat.uniforms.uHorizonColor.value.setHex(current.skyHorizonHex);
    }
    this.fromWeather = this.targetWeather;
    this.targetWeather = condition;
    this.weatherTransition = 0;
  }

  private applyWeatherState(dt: number, elapsedTime: number = 0) {
    if (this.weatherTransition < 1) {
      this.weatherTransition = Math.min(1, this.weatherTransition + dt / 2.0);
    }

    const vis = interpolateWeatherVisuals(
      this.fromWeather,
      this.targetWeather,
      this.weatherTransition
    );

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(vis.skyHorizonHex);
    }
    this.sceneFog.color.setHex(vis.fogHex);
    this.sceneFog.density = vis.fogDensity;

    this.hemiLight.color.setHex(vis.hemiSkyHex);
    this.hemiLight.groundColor.setHex(vis.hemiGroundHex);
    this.hemiLight.intensity = vis.hemiIntensity;

    this.sunLight.color.setHex(vis.sunHex);
    this.sunLight.intensity = vis.sunIntensity;

    this.rimLight.color.setHex(vis.rimHex);
    this.rimLight.intensity = vis.rimIntensity;

    this.renderer.toneMappingExposure = vis.exposure;

    this.skyMat.uniforms.uTopColor.value.setHex(vis.skyTopHex);
    this.skyMat.uniforms.uHorizonColor.value.setHex(vis.skyHorizonHex);
    this.skyMat.uniforms.uSunGlow.value = vis.sunGlowStrength;
    this.skyMat.uniforms.uCloudDensity.value = vis.cloudDensity;
    this.skyMat.uniforms.uTime.value = elapsedTime;
    this.skyDome.position.copy(this.playerPos);

    this.particles.setWeatherVisuals(vis.rainOpacity, vis.mistOpacity);
  }

  private setupWorldTerrain() {
    // Main Detailed Grass Meadow Landscape
    const groundGeo = new THREE.PlaneGeometry(220, 220);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: createGrassTerrainTexture(),
      bumpMap: createGrassBumpTexture(),
      bumpScale: 0.08,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = 0;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Cobblestone Parkway Trails connecting all destinations
    const mainCobbleColor = createCobblestoneTexture();
    const mainCobbleBump = createCobblestoneBumpTexture();
    const pathGeo = new THREE.PlaneGeometry(5, 180);
    pathGeo.rotateX(-Math.PI / 2);
    const mainPathMat = new THREE.MeshStandardMaterial({
      map: mainCobbleColor,
      bumpMap: mainCobbleBump,
      bumpScale: 0.06,
      roughness: 0.78,
    });

    // Cross avenue is rotated lengthwise along X (160m wide x 5m deep), so give it matching aspect tiling
    const crossCobbleColor = mainCobbleColor.clone();
    crossCobbleColor.repeat.set(22, 1);
    crossCobbleColor.needsUpdate = true;
    const crossCobbleBump = mainCobbleBump.clone();
    crossCobbleBump.repeat.set(22, 1);
    crossCobbleBump.needsUpdate = true;
    const crossPathMat = new THREE.MeshStandardMaterial({
      map: crossCobbleColor,
      bumpMap: crossCobbleBump,
      bumpScale: 0.06,
      roughness: 0.78,
    });

    // Main East-West and North-South avenues
    const mainAvenue = new THREE.Mesh(pathGeo, mainPathMat);
    mainAvenue.position.set(10, 0.02, -10);
    mainAvenue.receiveShadow = true;
    this.scene.add(mainAvenue);

    const crossAvenue = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 5).rotateX(-Math.PI / 2),
      crossPathMat
    );
    crossAvenue.position.set(10, 0.025, 5);
    crossAvenue.receiveShadow = true;
    this.scene.add(crossAvenue);

    // Decorative parkway props
    const props = createParkwayProps();
    this.scene.add(props);
  }

  private setupMilestoneEnvironments() {
    // Dest 1: Makaturing
    const makaturing = createMakaturingApartment();
    makaturing.position.set(0, 0, 0);
    this.scene.add(makaturing);

    const allyNPC = createNPC('Ally');
    allyNPC.group.position.set(0, 0, 6);
    allyNPC.group.rotation.y = 0;
    this.scene.add(allyNPC.group);
    this.npcs.push(allyNPC);

    // Dest 2: SM Megamall
    const megamall = createSMMegamall();
    megamall.position.set(35, 0, 20);
    this.scene.add(megamall);

    const guardNPC = createNPC('Kuya Guard');
    guardNPC.group.position.set(35, 0, 26);
    guardNPC.group.rotation.y = 0;
    this.scene.add(guardNPC.group);
    this.npcs.push(guardNPC);

    // Dest 3: Gongfu Hotpot
    const gongfu = createGongfuHotpot();
    gongfu.group.position.set(60, 0, -15);
    this.scene.add(gongfu.group);

    const receptionistNPC = createNPC('Front Desk Receptionist');
    receptionistNPC.group.position.set(60, 0, -9);
    receptionistNPC.group.rotation.y = 0;
    this.scene.add(receptionistNPC.group);
    this.npcs.push(receptionistNPC);

    // Dest 4: Tatalon
    const tatalon = createTatalonLane();
    tatalon.position.set(20, 0, -45);
    this.scene.add(tatalon);

    const fukeratNPC = createNPC('Fukerat');
    fukeratNPC.group.position.set(20, 0, -39);
    fukeratNPC.group.rotation.y = 0;
    this.scene.add(fukeratNPC.group);
    this.npcs.push(fukeratNPC);

    // Dest 5: World Vision
    const worldVision = createWorldVisionHQ();
    worldVision.position.set(-25, 0, -35);
    this.scene.add(worldVision);

    const ateLeiNPC = createNPC('Ate Lei');
    ateLeiNPC.group.position.set(-25, 0, -29);
    ateLeiNPC.group.rotation.y = 0;
    this.scene.add(ateLeiNPC.group);
    this.npcs.push(ateLeiNPC);

    // Dest 6: QC House
    const qcHouse = createQCHouse();
    qcHouse.position.set(-40, 0, 15);
    this.scene.add(qcHouse);

    const geloNPC = createNPC('Gelo');
    geloNPC.group.position.set(-40, 0, 21);
    geloNPC.group.rotation.y = 0;
    this.scene.add(geloNPC.group);
    this.geloNpc = geloNPC;
    this.npcs.push(geloNPC);
  }

  private setupCameraListeners() {
    const dom = this.renderer.domElement;

    const onMouseDown = (e: MouseEvent) => {
      if (e.target !== dom) return;
      this.isDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;

      this.cameraYaw -= dx * 0.005;
      this.cameraPitch = Math.max(0.1, Math.min(1.2, this.cameraPitch + dy * 0.005));
    };

    const onMouseUp = () => {
      this.isDragging = false;
    };

    let activeOrbitTouchId: number | null = null;
    const onTouchStart = (e: TouchEvent) => {
      if (e.target !== dom || activeOrbitTouchId !== null) return;
      const touch = e.changedTouches[0];
      activeOrbitTouchId = touch.identifier;
      this.isDragging = true;
      this.lastMouseX = touch.clientX;
      this.lastMouseY = touch.clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (activeOrbitTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === activeOrbitTouchId) {
          const dx = touch.clientX - this.lastMouseX;
          const dy = touch.clientY - this.lastMouseY;
          this.lastMouseX = touch.clientX;
          this.lastMouseY = touch.clientY;
          this.cameraYaw -= dx * 0.0055;
          this.cameraPitch = Math.max(0.1, Math.min(1.2, this.cameraPitch + dy * 0.0055));
          break;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeOrbitTouchId) {
          activeOrbitTouchId = null;
          this.isDragging = false;
          break;
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      this.cameraDistance = Math.max(3.0, Math.min(12.0, this.cameraDistance + e.deltaY * 0.005));
    };

    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    dom.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    dom.addEventListener('wheel', onWheel, { passive: true });

    this.cleanupListeners = () => {
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      dom.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      dom.removeEventListener('wheel', onWheel);
    };
  }

  public setGuideTarget(pos: [number, number, number], visible: boolean = true) {
    this.nextTargetPos.set(pos[0], pos[1], pos[2]);
    this.guideVisible = visible;
  }

  public resetToSpawn() {
    this.setDialogueState(null);
    this.arky.setHoldingFlowers(false);
    this.geloNpc?.setHoldingFlowers(true);
    this.playerPos.set(0, 0, 22);
    this.playerVel.set(0, 0, 0);
    this.playerRotation = Math.PI;
    this.currentAnimState = 'idle';
    this.arky.root.position.copy(this.playerPos);
    this.arky.root.rotation.y = this.playerRotation;
    this.nearbyTarget = null;
    this.callbacks.onInteractionAvailable(null, null);
    this.particles.auraActive = false;
    this.particles.confettiActive = false;
    this.particles.setWaypointTarget([0, 0, 6]);
    this.setGuideTarget([0, 0, 6], true);
    this.cameraYaw = 0;
    this.lastAudioZone = 'neighborhood';
    this.setWeather('sunny', true);
    this.updateCamera(1.0);
  }

  public completeGeloFlowerGift() {
    this.geloNpc?.setHoldingFlowers(false);
    this.arky.setHoldingFlowers(true);

    if (this.geloNpc) {
      _heartOrigin.set(
        this.geloNpc.group.position.x,
        this.geloNpc.group.position.y + 1.45,
        this.geloNpc.group.position.z
      );
      this.particles.spawnHeartParticles(_heartOrigin, 14);
    }

    _heartOrigin.set(this.playerPos.x, this.playerPos.y + 1.35, this.playerPos.z);
    this.particles.spawnHeartParticles(_heartOrigin, 10);
    this.particles.triggerCelebrationConfetti(this.playerPos);
  }

  public setDialogueState(npcName: string | null) {
    this.speakingNpcName = npcName;
    this.speakingAudioLevel = 0;

    if (npcName) {
      this.dialogueStartTime = performance.now() * 0.001;
      this.currentAnimState = 'wave';
      const npc = this.npcs.find((n) => n.name === npcName);
      if (npc) {
        _heartOrigin.set(npc.group.position.x, npc.group.position.y + 1.4, npc.group.position.z);
        this.particles.spawnHeartParticles(_heartOrigin, 6);
      }
    } else {
      this.currentAnimState = 'idle';
    }
  }

  public updatePlayerPhysics(input: PlayerInput, dt: number) {
    if (
      this.currentAnimState === 'wave' ||
      this.currentAnimState === 'pet' ||
      this.currentAnimState === 'talk_listen'
    ) {
      this.playerVel.set(0, 0, 0);

      if (this.speakingNpcName) {
        const npc = this.npcs.find((n) => n.name === this.speakingNpcName);
        if (npc) {
          const desiredYaw = computeFacingYaw(
            this.playerPos.x,
            this.playerPos.z,
            npc.group.position.x,
            npc.group.position.z
          );
          this.playerRotation = lerpAngle(
            this.playerRotation,
            desiredYaw,
            1 - Math.exp(-7.5 * dt)
          );
          this.arky.root.rotation.y = this.playerRotation;
        }
        const elapsed = performance.now() * 0.001 - this.dialogueStartTime;
        if (this.currentAnimState === 'wave' && elapsed > 1.15) {
          this.currentAnimState = 'talk_listen';
        }
      }
      return;
    }

    const maxSpeed = input.sprint ? 9.0 : 5.0;
    const { worldVelX, worldVelZ, isMoving, intensity } = computeWorldMovement(
      input,
      this.cameraYaw,
      maxSpeed
    );

    if (isMoving) {
      this.playerVel.x = worldVelX;
      this.playerVel.z = worldVelZ;

      // Smooth rotate Arky toward movement direction
      const targetRotation = Math.atan2(worldVelX, worldVelZ);
      let diff = targetRotation - this.playerRotation;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.playerRotation += diff * (1 - Math.exp(-14 * dt));

      // Footstep audio with surface texture detection
      this.stepSoundTimer += dt;
      const isRunning = input.sprint && intensity > 0.55;
      const stepInterval = isRunning ? 0.26 : 0.38;
      if (this.stepSoundTimer >= stepInterval) {
        this.stepSoundTimer = 0;
        const currentSurface = detectSurfaceAt(this.playerPos.x, this.playerPos.z);
        audioManager.playFootstep(currentSurface, isRunning);
      }

      this.currentAnimState = isRunning ? 'run' : 'walk';
    } else {
      this.playerVel.set(0, 0, 0);
      this.currentAnimState = 'idle';
      this.stepSoundTimer = 0;
    }

    // Apply movement with world boundaries (-100 to 100)
    this.playerPos.x = Math.max(-95, Math.min(95, this.playerPos.x + this.playerVel.x * dt));
    this.playerPos.z = Math.max(-95, Math.min(95, this.playerPos.z + this.playerVel.z * dt));
    this.arky.root.position.copy(this.playerPos);
    this.arky.root.rotation.y = this.playerRotation;

    // Check nearby interactions
    this.checkNearbyInteractions();

    // Zone ambient audio update
    this.updateZoneAmbience();

    // Callback with player coordinates, bearing & ground surface
    const surface = detectSurfaceAt(this.playerPos.x, this.playerPos.z);
    this.callbacks.onPlayerPositionUpdate({
      x: Math.round(this.playerPos.x),
      y: Math.round(this.playerPos.y),
      z: Math.round(this.playerPos.z),
      bearing: this.playerRotation,
      surface,
    });
  }

  private lastAudioZone: ZoneId = 'neighborhood';
  private updateZoneAmbience() {
    const zone = getZoneAtPosition(this.playerPos);
    if (zone !== this.lastAudioZone) {
      this.lastAudioZone = zone;
      audioManager.crossFadeToZone(zone, 1.8);
    }
  }

  private checkNearbyInteractions() {
    let bestTarget: { type: 'npc' | 'cat_negra' | 'cat_duke' | 'hotpot'; name: string } | null = null;
    let bestPrompt: string | null = null;
    let bestDist = Infinity;

    const distNegra = getDistance2D(this.playerPos, this.catNegra.pos);
    if (distNegra < 2.6 && distNegra < bestDist) {
      bestDist = distNegra;
      bestTarget = { type: 'cat_negra', name: 'Negra' };
      bestPrompt = '[E] Pet Negra the Black Cat';
    }

    const distDuke = getDistance2D(this.playerPos, this.catDuke.pos);
    if (distDuke < 2.6 && distDuke < bestDist) {
      bestDist = distDuke;
      bestTarget = { type: 'cat_duke', name: 'Duke' };
      bestPrompt = '[E] Pet Duke the Siamese Cat';
    }

    const distHotpot = getDistance2D(this.playerPos, this.hotpotPos);
    if (distHotpot < 3.8 && distHotpot < bestDist) {
      bestDist = distHotpot;
      bestTarget = { type: 'hotpot', name: 'Gongfu Cauldron' };
      bestPrompt = '[E] Dip Meat into Broth';
    }

    for (const npc of this.npcs) {
      const dist = getDistance2D(this.playerPos, npc.group.position);
      if (dist < 4.8 && dist < bestDist) {
        bestDist = dist;
        bestTarget = { type: 'npc', name: npc.name };
        bestPrompt = `[E] Talk with ${npc.name}`;
      }
    }

    this.nearbyTarget = bestTarget;
    this.callbacks.onInteractionAvailable(bestPrompt, bestTarget ? bestTarget.type : null);
  }

  public updateCamera(dt: number) {
    if (this.speakingNpcName) {
      const npc = this.npcs.find((n) => n.name === this.speakingNpcName);
      if (npc) {
        const goal = computeDialogueCameraGoal(this.playerPos, npc.group.position);
        _dialogueDesiredCamPos.set(goal.position.x, goal.position.y, goal.position.z);
        _dialogueDesiredLookAt.set(goal.lookAt.x, goal.lookAt.y, goal.lookAt.z);

        const camLerp = 1 - Math.exp(-5.0 * dt);
        this.camera.position.lerp(_dialogueDesiredCamPos, camLerp);
        this.cameraLookTarget.lerp(_dialogueDesiredLookAt, camLerp);
        this.camera.lookAt(this.cameraLookTarget);
        return;
      }
    }

    // Spherical coordinates behind player using zero-allocation scratch vectors
    _camOffset.set(
      Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDistance,
      Math.sin(this.cameraPitch) * this.cameraDistance + 1.2,
      Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDistance
    );

    _desiredCamPos.copy(this.playerPos).add(_camOffset);
    const posLerp = dt >= 0.9 ? 1.0 : 1 - Math.exp(-8 * dt);
    this.camera.position.lerp(_desiredCamPos, posLerp);

    // Look at player chest
    _lookTarget.copy(this.playerPos);
    _lookTarget.y += 1.2;
    const lookLerp = dt >= 0.9 ? 1.0 : 1 - Math.exp(-10 * dt);
    this.cameraLookTarget.lerp(_lookTarget, lookLerp);
    this.camera.lookAt(this.cameraLookTarget);
  }

  public isTitleScreen: boolean = true;

  public renderSingleFrame() {
    this.renderer.render(this.scene, this.camera);
  }

  public captureScreenshotDataUrl(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private lastTime = 0;
  private afterDraw(cb: () => void) {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      let polls = 0;
      const poll = () => {
        if (this.isDestroyed) return;
        polls++;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED && polls < 20) {
          this.animFrameId = window.setTimeout(poll, 10);
        } else {
          if (sync) gl.deleteSync(sync);
          this.animFrameId = window.setTimeout(cb, 120);
        }
      };
      this.animFrameId = window.setTimeout(poll, 10);
    } catch {
      this.animFrameId = window.setTimeout(cb, 120);
    }
  }

  private startLoop() {
    // Initial single render
    this.renderSingleFrame();

    const loop = (currentTime: number) => {
      if (this.isDestroyed) return;

      if (this.isTitleScreen) {
        if (this.isSoftwareGl) {
          this.lastTime = currentTime;
          this.animFrameId = window.setTimeout(() => {
            this.animFrameId = requestAnimationFrame(loop);
          }, 350);
          return;
        }
        const titleDt = Math.min((currentTime - this.lastTime) * 0.001, 0.05);
        this.lastTime = currentTime;
        this.cameraYaw += 0.14 * titleDt;
        this.updateCamera(titleDt);
        this.renderer.render(this.scene, this.camera);
        this.animFrameId = requestAnimationFrame(loop);
        return;
      }

      if (this.paused) {
        this.lastTime = currentTime;
        this.animFrameId = window.setTimeout(() => {
          this.animFrameId = requestAnimationFrame(loop);
        }, 150);
        return;
      }

      const rawDt = (currentTime - this.lastTime) * 0.001;
      this.lastTime = currentTime;
      const dt = Math.min(rawDt, 0.05);

      // Update character skeletal animation
      this.arky.updateAnimation(currentTime * 0.001, this.playerVel.length(), this.currentAnimState);

      // Update NPC head-tracking, speaking interactions & idle look-at animations
      for (const npc of this.npcs) {
        npc.update(
          currentTime * 0.001,
          this.playerPos,
          dt,
          npc.name === this.speakingNpcName,
          this.speakingAudioLevel
        );
      }

      // Update cat animations
      this.catNegra.update(currentTime * 0.001);
      this.catDuke.update(currentTime * 0.001);

      // Update particles, weather skybox & directional 3D path line guide
      const weatherDt = Math.min(Math.max(rawDt, 0), 2.0);
      this.applyWeatherState(weatherDt, currentTime * 0.001);
      this.particles.update(dt, currentTime * 0.001, this.playerPos);
      this.pathGuide.update(
        dt,
        currentTime * 0.001,
        this.playerPos,
        this.nextTargetPos,
        this.guideVisible && !this.speakingNpcName
      );

      // Update camera
      this.updateCamera(dt);

      // Render
      this.renderer.render(this.scene, this.camera);

      // Pace next frame
      if (this.isSoftwareGl) {
        this.afterDraw(() => {
          this.animFrameId = requestAnimationFrame(loop);
        });
      } else {
        this.animFrameId = requestAnimationFrame(loop);
      }
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  public resize(width: number, height: number) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.isTitleScreen || this.paused) {
      this.renderSingleFrame();
    }
  }

  public destroy() {
    this.isDestroyed = true;
    cancelAnimationFrame(this.animFrameId);
    clearTimeout(this.animFrameId);
    this.cleanupListeners?.();
    this.particles.dispose();
    this.pathGuide.dispose();

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.InstancedMesh) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });

    disposeAllProceduralTextures();
    this.envTexture?.dispose();
    this.renderer.dispose();
  }
}
