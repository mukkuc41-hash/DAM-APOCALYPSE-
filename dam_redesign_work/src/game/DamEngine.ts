import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import {
  CameraMode,
  DamTelemetry,
  EvacBoatTelemetry,
  GraphicsSettings,
  InteractPrompt,
  ROLE_CONFIG,
  SHOP_ITEMS,
  TeamRole,
  TimeOfDay,
  ToolId,
  TurbineState,
  TurretState,
} from './types';
import { TextureLibrary, MonitorScreenRenderer } from './textures';
import {
  createGpuRainMaterial,
  createRealisticPuddleMaterial,
  createReservoirWaterMaterial,
  createSkyDomeMaterial,
  WaterUniforms,
} from './materials';
import { buildDamWorld, DamWorld } from './worldBuilder';
import {
  animateCharacterRig,
  CharacterRig,
  createCharacterRig,
  createHelicopter,
  createParachuteCanopy,
} from './entities';
import { SoundEngine } from './audio';
import { solveDamHydraulics } from './civilHydraulics';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();
const _v6 = new THREE.Vector3();
const MAX_TRACERS = 48;

const RayTraceGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.24 },
    uContrast: { value: 1.08 },
    uRealistic: { value: 0.0 },
    uTexel: { value: new THREE.Vector2(1 / 1920, 1 / 1080) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uContrast;
    uniform float uRealistic;
    uniform vec2 uTexel;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (uRealistic > 0.5) {
        // Subtle 4-tap detail sharpening for concrete pores, steel & water glints
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.0)).rgb;
        vec3 blur = (n + s + e + w) * 0.25;
        c = clamp(c + (c - blur) * 0.42, 0.0, 1.0);
      }
      c = (c - 0.5) * uContrast + 0.5;
      // Richer natural color vibrance in Realistic Mode without washing highlights
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(luma), c, 1.0 + uRealistic * 0.16);
      float d = distance(vUv, vec2(0.5));
      c *= smoothstep(0.98, 0.98 - uVignette, d);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }
  `,
};

interface BotEntity {
  id: number;
  kind: 'raider' | 'security' | 'engineer';
  rig: CharacterRig;
  canopy: THREE.Group | null;
  pos: THREE.Vector3;
  velY: number;
  health: number;
  targetTurbine: number;
  fireCooldown: number;
  parachuting: boolean;
}

interface ShatterChunk {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
}

interface SplashDrop {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

interface StressFractureRuntime {
  active: boolean;
  x: number;
  y: number;
  z: number;
  size: number;
  rotZ: number;
  severity: number;
}

interface TracerBolt {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  active: boolean;
  fromPlayer: boolean;
  fromRaider: boolean;
  damage: number;
  isRocket: boolean;
}

interface EvacBoatRuntime {
  id: number;
  state: EvacBoatTelemetry['state'];
  pos: THREE.Vector3;
  berthX: number;
  arriveDelay: number;
  timer: number;
  lastDrawnSec: number;
  yaw: number;
  passengers: number;
}

export class DamEngine {
  private container: HTMLElement;
  private onTelemetry: (t: DamTelemetry) => void;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private pmremGenerator: THREE.PMREMGenerator;
  private envScene: THREE.Scene;
  private envSkyUniforms: ReturnType<typeof createSkyDomeMaterial>['uniforms'];
  private envRT: THREE.WebGLRenderTarget | null = null;
  private cubeRT: THREE.WebGLCubeRenderTarget | null = null;
  private cubeCam: THREE.CubeCamera | null = null;

  private texLib: TextureLibrary;
  private monitors: MonitorScreenRenderer;
  private world: DamWorld;
  private waterUniforms: WaterUniforms;
  private puddleUniforms!: ReturnType<typeof createRealisticPuddleMaterial>['uniforms'];
  private skyUniforms: ReturnType<typeof createSkyDomeMaterial>['uniforms'];
  private rainUniforms!: { uTime: THREE.IUniform<number>; uPlayerPos: THREE.IUniform<THREE.Vector3> };
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private flashlight: THREE.SpotLight;
  private rainPoints: THREE.Points;
  private rtPass: ShaderPass | null = null;
  private helicopter: ReturnType<typeof createHelicopter>;
  private heliTimer = 0;

  private boltGeo = new THREE.BoxGeometry(0.08, 0.08, 0.85);
  private rocketGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.55, 6);
  private playerBoltMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  private raiderBoltMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
  private securityBoltMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  private rocketMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  private shatterChunks: ShatterChunk[] = [];
  private splashInst!: THREE.InstancedMesh;
  private splashDrops: SplashDrop[] = [];
  private splashDummy = new THREE.Object3D();

  public sound = new SoundEngine();

  // Player State
  private playerRig: CharacterRig;
  private playerPos = new THREE.Vector3(24, 8.0, 6);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI;
  private cameraYaw = Math.PI;
  private cameraPitch = 0.22;
  private cameraMode: CameraMode = 'third_person';
  private onGround = true;
  private swingTimer = 0;
  private fireCooldown = 0;
  private isAiming = false;
  private isFiring = false;
  private jetpackFuel = 100;
  private flashlightOn = false;
  private isSwimming = false;
  private downedInWaterTimer = 0;

  // Input State
  private keys: Record<string, boolean> = {};
  private touchMove = new THREE.Vector2(0, 0);
  private pointerLocked = false;

  // Game & Dam State
  private role: TeamRole = 'engineer';
  private unlockedRoles: TeamRole[] = ['engineer', 'operator', 'security', 'raider', 'admin_dam', 'admin_security'];
  private ownedPasses: ToolId[] = [];
  private inventory: ToolId[] = ['wrench', 'pistol', 'tablet'];
  private equippedTool: ToolId = 'wrench';
  private points = 95;
  private health = 100;
  private maxHealth = 100;
  private ammo = 30;
  private reserveAmmo = 120;
  private tabletValveCooldown = 0;
  private tabletTurbineCooldown = 0;
  private tabletTurretCooldown = 0;
  private adminStrikeCooldown = 0;
  private onOpenTabletCb?: () => void;

  private waterLevel = 221;
  private safetyLevel = 300;
  private criticalLevel = 356;
  private flowRate = 4.2;
  private energyQuota = 28;
  private quotaTimeLeft = 44;
  private nukeUsed = false;
  private selfDestructUsed = false;
  private lightningFlash = 0;
  private baseSunIntensity = 1.55;
  private baseHemiIntensity = 0.92;
  private baseRimIntensity = 0.65;
  private baseSkyTop = new THREE.Color('#0c2142');
  private baseSkyHorizon = new THREE.Color('#375a82');
  private baseFogColor = new THREE.Color('#28415e');
  private readonly _flashColor = new THREE.Color('#dbeafe');
  private headFactor = 1.0;
  private valvesOpen = false; // emergency release valves
  private mainValvesOpen = false;
  private spillwayGatesOpen = false;
  private generatorOnline = true;
  private alarmSystemOn = false;
  private alarmSoundTimer = 0;
  private spillwayJetGroups: THREE.Group[] = [];
  private waterPumpsOn = false;
  private ejectorValves: boolean[] = Array.from({ length: 4 }, () => false);
  private ejectorJetGroups: THREE.Group[] = [];
  private ejectorJetMaterials: THREE.MeshPhysicalMaterial[] = [];
  private turbineFlowVisuals: THREE.Group[] = [];
  private damIntegrity = 100;
  private breachActive = false;
  private breachCountdown = 0;
  private fractures: StressFractureRuntime[] = Array.from({ length: 10 }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    size: 7.5,
    rotZ: 0,
    severity: 0.45,
  }));
  private fractureSpawnTimer = 6.0;
  private nextFractureVariant = 0;

  // Startup Preview Stage, Evacuation Boats & Disaster Cycle
  private previewStage: 'intro' | 'menu' | 'mode_select' | 'playing' = 'intro';
  private introElapsed = 0;
  private evacuationActive = false;
  private disasterStage: DamTelemetry['disasterStage'] = 'normal';
  private disasterTimer = 0;
  private breakElapsed = 0;
  private seismicShake = 0;
  private floodSurgeY = 0;
  private reconstructionProgress = 0;
  private survivedDisaster = false;
  private boardedBoatId: number | null = null;
  private evacBoatStates: EvacBoatRuntime[] = [-65, -56, -47, -38, -29].map((berthX, idx) => ({
    id: idx + 1,
    state: 'hidden',
    pos: new THREE.Vector3(berthX, 0.15, 76),
    berthX,
    arriveDelay: idx * 2.2,
    timer: 60,
    lastDrawnSec: -1,
    yaw: Math.PI,
    passengers: 0,
  }));

  private turbines: TurbineState[] = Array.from({ length: 6 }, (_, i) => ({
    id: i + 1,
    health: 100,
    active: true,
    underAttack: false,
    powerOutput: 20,
  }));

  private turrets: TurretState[] = [];
  private bots: BotEntity[] = [];
  private tracerPool: TracerBolt[] = [];
  private nextBotId = 1;
  private spawnTimer = 2.0;

  private activeAlert: string | null = null;
  private alertTimer = 0;
  private roleMissionText: string | null = ROLE_CONFIG.engineer.missionBanner;
  private missionTimer = 6.0;

  // Graphics & Adaptive Resolution
  private graphics: GraphicsSettings;
  private renderScale = 1.0;
  private frameTimeEma = 16.6;
  private fps = 60;
  private lastUiEmit = 0;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private frameCount = 0;

  constructor(
    container: HTMLElement,
    initialSettings: GraphicsSettings,
    onTelemetry: (t: DamTelemetry) => void
  ) {
    this.container = container;
    this.graphics = { ...initialSettings };
    this.onTelemetry = onTelemetry;

    // Software-WebGL Detection per Three.js Skill Directive
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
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

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.graphics.preset !== 'mobile_60fps',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphics.shadowsEnabled;
    this.renderer.shadowMap.type =
      this.graphics.preset === 'pc_ultra_rt' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applyPixelRatio();

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x1f2d3d, 0.0032);
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.2,
      580
    );

    // Outdoor Atmospheric PMREM IBL Environment (Alpine Sky + Horizon Ridges + Water Bounce)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envScene = new THREE.Scene();
    const envSky = createSkyDomeMaterial();
    this.envSkyUniforms = envSky.uniforms;
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 20, 12), envSky.material));
    const envRidge = new THREE.Mesh(
      new THREE.CylinderGeometry(42, 46, 14, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x1a2632, side: THREE.BackSide })
    );
    envRidge.position.y = 2;
    this.envScene.add(envRidge);
    const envFloor = new THREE.Mesh(
      new THREE.CircleGeometry(46, 24),
      new THREE.MeshBasicMaterial({ color: 0x0a2540 })
    );
    envFloor.rotation.x = -Math.PI / 2;
    envFloor.position.y = -2;
    this.envScene.add(envFloor);

    // Dynamic CubeCamera for PC Ray-Traced Reflections
    if (!this.isSoftwareGl) {
      this.cubeRT = new THREE.WebGLCubeRenderTarget(256, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
      this.cubeCam = new THREE.CubeCamera(1, 350, this.cubeRT);
      this.cubeCam.position.set(-15, 6, 12);
      this.scene.add(this.cubeCam);
    }

    // Lighting Rig (Key Sun/Moon + Water-Bounce Rim Light + Cool Sky Fill)
    this.hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x263238, 0.92);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.55);
    this.rimLight.position.set(-45, 34, 115);
    this.scene.add(this.rimLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1dc, 1.95);
    this.sunLight.position.set(55, 88, 62);
    this.sunLight.castShadow = !this.isSoftwareGl && this.graphics.shadowsEnabled;
    this.sunLight.shadow.mapSize.set(
      this.graphics.preset === 'pc_ultra_rt' || this.graphics.realisticMode ? 2048 : 1024,
      this.graphics.preset === 'pc_ultra_rt' || this.graphics.realisticMode ? 2048 : 1024
    );
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    // Procedural Textures, Shaders, and Full Dam Complex
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.texLib = new TextureLibrary(maxAniso, this.graphics.preset !== 'mobile_60fps');
    this.monitors = new MonitorScreenRenderer(maxAniso);

    const sky = createSkyDomeMaterial();
    this.skyUniforms = sky.uniforms;
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), sky.material);
    this.scene.add(skyDome);

    const water = createReservoirWaterMaterial();
    this.waterUniforms = water.uniforms;
    const puddle = createRealisticPuddleMaterial();
    this.puddleUniforms = puddle.uniforms;
    if (this.cubeRT) {
      this.waterUniforms.uEnvMap.value = this.cubeRT.texture;
      this.puddleUniforms.uEnvMap.value = this.cubeRT.texture;
    }

    this.world = buildDamWorld(this.scene, this.texLib, this.monitors, water.material, puddle.material);
    // Three independently animated spillway-bay nappes. The geometry is pooled once
    // and only animated when the Command Center spillway gates are open.
    for (const [i, x] of [-96.5, -85, -73.5].entries()) {
      const group = new THREE.Group();
      group.position.set(x, 5.6, -1.8);
      const sheetMat = new THREE.MeshPhysicalMaterial({
        color: 0x9bdcff, roughness: 0.16, metalness: 0, transmission: 0.08,
        transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
      });
      const sheet = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 4.3, 22, 20, 1, true), sheetMat);
      sheet.rotation.x = Math.PI / 2;
      sheet.position.z = 10.8;
      sheet.renderOrder = 4;
      const foamMat = new THREE.MeshBasicMaterial({ color: 0xeafaff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 2.1, 21.5, 16, 1, true), foamMat);
      foam.rotation.x = Math.PI / 2;
      foam.position.z = 10.7;
      foam.renderOrder = 5;
      group.add(sheet, foam);
      group.userData.sheet = sheet;
      group.userData.foam = foam;
      this.scene.add(group);
      this.spillwayJetGroups.push(group);
    }
    // Four independent emergency bottom-release gates; each has its own command control.
    for (let i = 0; i < this.world.turbineXs.length; i++) {
      const x = this.world.turbineXs[i];
      const assembly = new THREE.Group();
      assembly.position.set(x, 0.9, -3.8);
      const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.88, roughness: 0.28 });
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.72, 1.25, 16), steel);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.z = -0.2;
      assembly.add(nozzle);
      const streamMat = new THREE.MeshPhysicalMaterial({ color: 0x8bdcff, roughness: 0.12, metalness: 0.02, transmission: 0.12, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide });
      const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.82, 8.2, 18, 1, true), streamMat);
      stream.rotation.x = Math.PI / 2;
      stream.position.set(0, 0, 3.6);
      stream.renderOrder = 4;
      stream.visible = false;
      assembly.add(stream);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const coreStream = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 7.7, 14, 1, true), coreMat);
      coreStream.rotation.x = Math.PI / 2;
      coreStream.position.set(0, 0, 3.6);
      coreStream.renderOrder = 5;
      coreStream.visible = false;
      assembly.add(coreStream);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 8, 20), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.22 }));
      collar.position.z = -0.82;
      assembly.add(collar);
      assembly.userData.stream = stream;
      assembly.userData.streamMaterial = streamMat;
      assembly.userData.coreStream = coreStream;
      assembly.userData.coreMaterial = coreMat;
      this.scene.add(assembly);
      this.ejectorJetGroups.push(assembly);
      this.ejectorJetMaterials.push(streamMat);
    }
    // High-visibility turbine discharge overlays. These are anchored to the exact
    // centreline of each turbine outlet and are driven by the same ON/OFF state
    // as the turbine rotor and hydraulic mass-balance model. Geometry is pooled.
    for (let i = 0; i < this.world.turbineXs.length; i++) {
      const x = this.world.turbineXs[i];
      const flowGroup = new THREE.Group();
      flowGroup.position.set(x, 1.18, -3.25);
      const outerMat = new THREE.MeshPhysicalMaterial({
        color: 0x55c9ff, roughness: 0.1, metalness: 0, transmission: 0.04,
        transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide,
        emissive: 0x075985, emissiveIntensity: 0.28,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xe7faff, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.02, 11.2, 20, 12, true), outerMat);
      outer.rotation.x = Math.PI / 2 + 0.21;
      outer.position.set(0, 0, 2.35);
      outer.renderOrder = 6;
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.52, 10.9, 16, 10, true), innerMat);
      inner.rotation.x = Math.PI / 2 + 0.21;
      inner.position.set(0, 0, 2.35);
      inner.renderOrder = 7;
      const impactMat = new THREE.MeshBasicMaterial({ color: 0xdff8ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const impact = new THREE.Mesh(new THREE.CircleGeometry(2.35, 28), impactMat);
      impact.rotation.x = -Math.PI / 2;
      impact.position.set(0, -1.02, 7.7);
      impact.renderOrder = 5;
      flowGroup.add(outer, inner, impact);
      flowGroup.userData.outer = outer;
      flowGroup.userData.inner = inner;
      flowGroup.userData.impact = impact;
      flowGroup.visible = false;
      this.scene.add(flowGroup);
      this.turbineFlowVisuals.push(flowGroup);
    }
    this.world.puddleGroup.visible = this.graphics.realisticMode;
    this.turrets = this.world.turrets.map((t, i) => ({
      id: t.id,
      label: `Defense Turret ${i + 1}`,
      health: 100,
      active: true,
      x: t.position.x,
      y: t.position.y,
      z: t.position.z,
    }));

    // Player Rig + Helmet Flashlight
    this.playerRig = createCharacterRig(this.role);
    this.scene.add(this.playerRig.root);
    this.flashlight = new THREE.SpotLight(0xfef9c3, 0, 52, Math.PI / 6, 0.4, 1.4);
    this.flashlight.position.set(0, 1.9, 0.2);
    this.flashlight.target.position.set(0, 1.4, 8);
    this.playerRig.root.add(this.flashlight);
    this.playerRig.root.add(this.flashlight.target);

    // Rain Particles
    this.rainPoints = this.createRainSystem();
    this.scene.add(this.rainPoints);

    // Pre-allocate Zero-GC Water Splash Droplets Pool (160 droplets)
    this.initSplashSystem();

    // Pre-allocate Zero-GC Player Shatter-Into-Pieces Pool (8 chunks)
    this.initShatterPool();

    // Helicopter for Special Raider / Raider Drops
    this.helicopter = createHelicopter();
    this.helicopter.group.position.set(-140, 48, 30);
    this.helicopter.group.visible = false;
    this.scene.add(this.helicopter.group);

    // Pre-allocate zero-GC Tracer Pool
    this.rocketGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < MAX_TRACERS; i++) {
      const mesh = new THREE.Mesh(this.boltGeo, this.playerBoltMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracerPool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        active: false,
        fromPlayer: false,
        fromRaider: false,
        damage: 0,
        isRocket: false,
      });
    }

    // Initial NPC Allies & Raiders so the world is immediately alive
    this.spawnInitialBots();

    // Setup Post-Processing only when explicitly enabled
    this.rebuildPostProcessing();
    this.applyRealisticPbrMode(this.graphics.realisticMode);
    this.applyTimeOfDay(this.graphics.timeOfDay);

    // Pre-compile shaders & bake CubeCamera reflections once on real GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.spawnPlayerForRole(this.role);
    this.tick();
  }

  private initSplashSystem(): void {
    const count = 1200;
    const dropGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.88 });
    this.splashInst = new THREE.InstancedMesh(dropGeo, dropMat, count);
    this.splashInst.frustumCulled = false;
    this.splashDummy.scale.set(0, 0, 0);
    this.splashDummy.updateMatrix();
    for (let i = 0; i < count; i++) {
      this.splashInst.setMatrixAt(i, this.splashDummy.matrix);
      this.splashDrops.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
      });
    }
    this.splashInst.instanceMatrix.needsUpdate = true;
    this.scene.add(this.splashInst);
  }

  private emitSplash(
    x: number,
    y: number,
    z: number,
    count: number,
    spread = 6.0,
    upSpeed = 8.5,
    jitter = 1.4,
    biasVelZ = 0
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.splashDrops.length && spawned < count; i++) {
      const d = this.splashDrops[i];
      if (!d.active) {
        d.active = true;
        d.pos.set(x + (Math.random() - 0.5) * jitter, y, z + (Math.random() - 0.5) * jitter);
        d.vel.set(
          (Math.random() - 0.5) * spread,
          upSpeed * (0.55 + Math.random() * 0.65),
          (Math.random() - 0.5) * spread + biasVelZ
        );
        d.life = 0.55 + Math.random() * 0.45;
        spawned++;
      }
    }
  }

  private initShatterPool(): void {
    const specs: Array<[number, number, number, number]> = [
      [0.78, 0.88, 0.44, 0x3b82f6], // Torso
      [0.48, 0.48, 0.48, 0xf1f5f9], // Head
      [0.54, 0.22, 0.54, 0xd97706], // Helmet/Hat
      [0.28, 0.72, 0.28, 0x9ca3af], // Left arm
      [0.28, 0.72, 0.28, 0x9ca3af], // Right arm
      [0.34, 0.78, 0.34, 0x1e293b], // Left leg
      [0.34, 0.78, 0.34, 0x1e293b], // Right leg
      [0.22, 0.22, 0.65, 0x334155], // Tool/weapon chunk
    ];
    for (const [w, h, d, col] of specs) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })
      );
      mesh.visible = false;
      this.scene.add(mesh);
      this.shatterChunks.push({
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
      });
    }
  }

  private createRainSystem(): THREE.Points {
    const count = this.graphics.preset === 'mobile_60fps' ? 600 : 1200;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 180;
      pos[i * 3 + 1] = Math.random() * 64;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 160;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const gpuRain = createGpuRainMaterial();
    this.rainUniforms = gpuRain.uniforms;
    const points = new THREE.Points(geo, gpuRain.material);
    points.frustumCulled = false;
    return points;
  }

  private spawnInitialBots(): void {
    // 2 Security defenders & 1 Engineer patrolling
    this.spawnBot('security', new THREE.Vector3(16, 8.0, -10));
    this.spawnBot('security', new THREE.Vector3(-15, 18.6, -18));
    this.spawnBot('engineer', new THREE.Vector3(-20, 8.0, -15));
    // 3 Raiders spawning at TOP OF DAM WALL (Dam Crest Road, Y=70.2) per screenshots
    this.spawnBot('raider', new THREE.Vector3(-32, 70.2, -37), false);
    this.spawnBot('raider', new THREE.Vector3(-14, 70.2, -36), false);
    this.spawnBot('raider', new THREE.Vector3(6, 70.2, -37), false);
  }

  private spawnBot(kind: BotEntity['kind'], pos: THREE.Vector3, parachuting = false): void {
    if (this.bots.length >= 16) return;
    const rig = createCharacterRig(kind);
    rig.root.position.copy(pos);
    let canopy: THREE.Group | null = null;
    if (parachuting) {
      canopy = createParachuteCanopy();
      rig.root.add(canopy);
    }
    this.scene.add(rig.root);
    this.bots.push({
      id: this.nextBotId++,
      kind,
      rig,
      canopy,
      pos: pos.clone(),
      velY: 0,
      health: kind === 'raider' ? 90 : 120,
      targetTurbine: Math.floor(Math.random() * 5),
      fireCooldown: 1.0 + Math.random(),
      parachuting,
    });
  }

  private rebuildPostProcessing(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
      this.rtPass = null;
    }

    const useComposer =
      !this.isSoftwareGl &&
      (this.graphics.realisticMode ||
        (this.graphics.preset !== 'mobile_60fps' &&
          (this.graphics.bloomEnabled || this.graphics.preset === 'pc_ultra_rt')));

    if (!useComposer) return;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);

    this.composer.addPass(new RenderPass(this.scene, this.camera));

    if (this.graphics.bloomEnabled || this.graphics.realisticMode) {
      const strength = this.graphics.realisticMode ? 0.44 : 0.34;
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), strength, 0.58, 0.8);
      this.composer.addPass(this.bloomPass);
    }

    if (this.graphics.preset === 'pc_ultra_rt' || this.graphics.realisticMode) {
      this.rtPass = new ShaderPass(RayTraceGradingShader);
      this.rtPass.uniforms.uRealistic.value = this.graphics.realisticMode ? 1.0 : 0.0;
      this.rtPass.uniforms.uContrast.value = this.graphics.realisticMode ? 1.1 : 1.06;
      this.rtPass.uniforms.uTexel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
      this.composer.addPass(this.rtPass);
    }

    this.composer.addPass(new OutputPass());
  }

  private applyPixelRatio(): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderScale = 1.0;
      return;
    }
    const maxDpr = this.graphics.preset === 'pc_ultra_rt' ? 2.0 : 1.5;
    const baseDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.renderer.setPixelRatio(Math.max(0.85, baseDpr * this.renderScale));
  }

  private applyRealisticPbrMode(enabled: boolean): void {
    const mats = this.world.damMaterials;
    const isWet = enabled || this.graphics.rainEnabled;
    if (enabled) {
      mats.damConcrete.roughness = isWet ? 0.46 : 0.56;
      mats.damConcrete.envMapIntensity = isWet ? 1.62 : 1.44;
      mats.cleanConcrete.roughness = isWet ? 0.36 : 0.46;
      mats.cleanConcrete.envMapIntensity = isWet ? 1.56 : 1.38;
      mats.road.roughness = isWet ? 0.22 : 0.34;
      mats.road.envMapIntensity = isWet ? 1.88 : 1.55;
      mats.steel.roughness = isWet ? 0.16 : 0.22;
      mats.steel.envMapIntensity = 1.82;
      mats.floorTile.roughness = 0.28;
      mats.floorTile.envMapIntensity = 1.44;
      mats.terrain.roughness = isWet ? 0.58 : 0.72;
      this.baseRimIntensity = 0.82;
    } else {
      mats.damConcrete.roughness = this.graphics.rainEnabled ? 0.68 : 0.88;
      mats.damConcrete.envMapIntensity = this.graphics.rainEnabled ? 1.12 : 0.88;
      mats.cleanConcrete.roughness = this.graphics.rainEnabled ? 0.58 : 0.76;
      mats.cleanConcrete.envMapIntensity = this.graphics.rainEnabled ? 1.15 : 0.92;
      mats.road.roughness = this.graphics.rainEnabled ? 0.44 : 0.72;
      mats.road.envMapIntensity = this.graphics.rainEnabled ? 1.24 : 0.95;
      mats.steel.roughness = 0.3;
      mats.steel.envMapIntensity = 1.4;
      mats.floorTile.roughness = 0.48;
      mats.floorTile.envMapIntensity = 1.05;
      mats.terrain.roughness = 0.92;
      this.baseRimIntensity = 0.62;
    }
    this.rimLight.intensity = this.baseRimIntensity;
    this.world.mistSprites.forEach((sp) => {
      (sp.material as THREE.SpriteMaterial).opacity = enabled ? 0.34 : 0.16;
    });
  }

  public updateGraphicsSettings(next: GraphicsSettings): void {
    const prevPreset = this.graphics.preset;
    const prevBloom = this.graphics.bloomEnabled;
    const prevRealistic = this.graphics.realisticMode;
    this.graphics = { ...next };

    this.world.puddleGroup.visible = next.realisticMode;
    this.waterUniforms.uRealisticMode.value = next.realisticMode ? 1.0 : 0.0;
    this.applyRealisticPbrMode(next.realisticMode);

    if (next.preset === 'mobile_60fps' && !next.realisticMode) {
      this.renderScale = Math.min(this.renderScale, 0.95);
    } else if (!next.adaptiveResolution) {
      this.renderScale = 1.0;
    }

    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.shadowsEnabled;
    this.renderer.shadowMap.type =
      next.preset === 'pc_ultra_rt' || next.realisticMode ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.sunLight.castShadow = !this.isSoftwareGl && next.shadowsEnabled;
    const targetShadowSize = next.preset === 'pc_ultra_rt' || next.realisticMode ? 2048 : 1024;
    if (this.sunLight.shadow.mapSize.x !== targetShadowSize) {
      this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }

    if (prevPreset !== next.preset || prevBloom !== next.bloomEnabled || prevRealistic !== next.realisticMode) {
      this.rebuildPostProcessing();
    }
    this.applyPixelRatio();
    this.applyTimeOfDay(next.timeOfDay);
  }

  public applyTimeOfDay(tod: TimeOfDay): void {
    const isReal = this.graphics.realisticMode;
    if (tod === 'dusk') {
      this.sunLight.position.set(-76, 36, 84);
      this.baseSkyTop.set('#0c2142');
      this.baseSkyHorizon.set('#3b5f87');
      this.skyUniforms.uSunColor.value.set('#fcd9b6');
      this.skyUniforms.uCloudCover.value = 0.54;
      this.sunLight.color.set('#fde6cf');
      this.sunLight.intensity = isReal ? 1.82 : 1.6;
      this.hemiLight.color.set('#93c5fd');
      this.hemiLight.groundColor.set('#0f243a');
      this.baseHemiIntensity = isReal ? 1.02 : 0.92;
      this.baseFogColor.set('#28415e');
      this.rimLight.color.set('#7dd3fc');
      this.waterUniforms.uSkyColor.value.set(isReal ? '#4982bd' : '#3a6696');
      this.waterUniforms.uDeepColor.value.set(isReal ? '#03356b' : '#062b52');
      this.puddleUniforms.uSkyColor.value.set(isReal ? '#4982bd' : '#3a6696');
      this.renderer.toneMappingExposure = isReal ? 1.18 : 1.12;
    } else if (tod === 'storm') {
      this.sunLight.position.set(38, 74, 54);
      this.baseSkyTop.set('#071326');
      this.baseSkyHorizon.set('#243b59');
      this.skyUniforms.uSunColor.value.set('#94a3b8');
      this.skyUniforms.uCloudCover.value = 0.86;
      this.sunLight.color.set('#cbd5e1');
      this.sunLight.intensity = isReal ? 1.22 : 1.05;
      this.hemiLight.color.set('#7dd3fc');
      this.hemiLight.groundColor.set('#0c1b2c');
      this.baseHemiIntensity = isReal ? 0.86 : 0.78;
      this.baseFogColor.set('#1c2d42');
      this.rimLight.color.set('#38bdf8');
      this.waterUniforms.uSkyColor.value.set(isReal ? '#316296' : '#284d78');
      this.waterUniforms.uDeepColor.value.set(isReal ? '#032954' : '#052242');
      this.puddleUniforms.uSkyColor.value.set(isReal ? '#316296' : '#284d78');
      this.renderer.toneMappingExposure = isReal ? 1.14 : 1.08;
    } else if (tod === 'daylight') {
      this.sunLight.position.set(62, 94, 66);
      this.baseSkyTop.set('#1d4ed8');
      this.baseSkyHorizon.set('#93c5fd');
      this.skyUniforms.uSunColor.value.set('#fef08a');
      this.skyUniforms.uCloudCover.value = 0.4;
      this.sunLight.color.set('#fff7ed');
      this.sunLight.intensity = isReal ? 2.75 : 2.5;
      this.hemiLight.color.set('#bae6fd');
      this.hemiLight.groundColor.set('#173b56');
      this.baseHemiIntensity = isReal ? 1.2 : 1.12;
      this.baseFogColor.set('#7aa7d6');
      this.rimLight.color.set('#bae6fd');
      this.waterUniforms.uSkyColor.value.set(isReal ? '#67b7f7' : '#589ee0');
      this.waterUniforms.uDeepColor.value.set(isReal ? '#024585' : '#05386e');
      this.puddleUniforms.uSkyColor.value.set(isReal ? '#67b7f7' : '#589ee0');
      this.renderer.toneMappingExposure = isReal ? 1.22 : 1.15;
    } else {
      // night
      this.sunLight.position.set(-48, 70, 74);
      this.baseSkyTop.set('#020714');
      this.baseSkyHorizon.set('#11223d');
      this.skyUniforms.uSunColor.value.set('#93c5fd');
      this.skyUniforms.uCloudCover.value = 0.35;
      this.sunLight.color.set('#93c5fd');
      this.sunLight.intensity = isReal ? 0.85 : 0.76;
      this.hemiLight.color.set('#38bdf8');
      this.hemiLight.groundColor.set('#07111f');
      this.baseHemiIntensity = isReal ? 0.68 : 0.6;
      this.baseFogColor.set('#0b1629');
      this.rimLight.color.set('#38bdf8');
      this.waterUniforms.uSkyColor.value.set(isReal ? '#1e4675' : '#163459');
      this.waterUniforms.uDeepColor.value.set(isReal ? '#022147' : '#041a36');
      this.puddleUniforms.uSkyColor.value.set(isReal ? '#1e4675' : '#163459');
      this.renderer.toneMappingExposure = isReal ? 1.12 : 1.06;
    }

    // Physically synchronize celestial direction & color temperature across SkyDome, Water, and Turbine Ejection shaders
    _v1.copy(this.sunLight.position).normalize();
    this.skyUniforms.uSunDir.value.copy(_v1);
    this.skyUniforms.uTopColor.value.copy(this.baseSkyTop);
    this.skyUniforms.uHorizonColor.value.copy(this.baseSkyHorizon);
    this.waterUniforms.uSunDir.value.copy(_v1);
    this.waterUniforms.uSunColor.value.copy(this.sunLight.color);
    (this.scene.fog as THREE.FogExp2).color.copy(this.baseFogColor);
    this.hemiLight.intensity = this.baseHemiIntensity;
    this.baseSunIntensity = this.sunLight.intensity;

    for (let i = 0; i < this.world.turbineJetUniforms.length; i++) {
      for (const u of this.world.turbineJetUniforms[i]) {
        u.uSunColor.value.copy(this.sunLight.color);
        u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
      }
    }

    for (let i = 0; i < this.world.breakWaveUniforms.length; i++) {
      const bw = this.world.breakWaveUniforms[i];
      bw.uSunDir.value.copy(_v1);
      bw.uSunColor.value.copy(this.sunLight.color);
      bw.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
    }

    for (let i = 0; i < this.world.proceduralFractures.length; i++) {
      this.world.proceduralFractures[i].leakUniforms.uSunColor.value.copy(this.sunLight.color);
    }

    // Re-bake outdoor PMREM sky/sun/water IBL reflections so PBR concrete, steel & cliffs match time of day
    if (!this.envRT || !this.isSoftwareGl) {
      this.bakeOutdoorEnvironment();
    }

    // Bake environment CubeMap once per lighting change (zero per-frame overhead)
    if (this.cubeCam && !this.isSoftwareGl) {
      this.world.waterMesh.visible = false;
      this.world.upperWaterMesh.visible = false;
      this.cubeCam.update(this.renderer, this.scene);
      this.world.waterMesh.visible = true;
      this.world.upperWaterMesh.visible = true;
    }
  }

  private bakeOutdoorEnvironment(): void {
    this.envSkyUniforms.uTopColor.value.copy(this.baseSkyTop);
    this.envSkyUniforms.uHorizonColor.value.copy(this.baseSkyHorizon);
    this.envSkyUniforms.uSunColor.value.copy(this.skyUniforms.uSunColor.value);
    this.envSkyUniforms.uSunDir.value.copy(this.skyUniforms.uSunDir.value);
    this.envSkyUniforms.uCloudCover.value = this.skyUniforms.uCloudCover.value;
    this.envSkyUniforms.uLightningFlash.value = 0;

    const nextRT = this.pmremGenerator.fromScene(this.envScene, 0.04);
    if (this.envRT) {
      this.envRT.dispose();
    }
    this.envRT = nextRT;
    this.scene.environment = this.envRT.texture;
  }

  // =========================================================
  // PUBLIC GAMEPLAY ACTIONS (Called from HUD / Modals)
  // =========================================================
  public setPreviewStage(stage: 'intro' | 'menu' | 'mode_select' | 'playing'): void {
    this.previewStage = stage;
    if (stage === 'intro') {
      this.introElapsed = 0;
    }
    if (stage !== 'playing') {
      document.exitPointerLock?.();
    } else {
      this.emitTelemetry();
    }
  }

  public selectTeam(role: TeamRole): boolean {
    const cfg = ROLE_CONFIG[role];
    if (!this.unlockedRoles.includes(role)) {
      if (this.points < cfg.unlockCost) return false;
      this.points -= cfg.unlockCost;
      this.unlockedRoles.push(role);
      this.sound.playPointChime();
    }

    this.role = role;
    // Rebuild player rig with new team uniform & headgear
    this.scene.remove(this.playerRig.root);
    this.playerRig = createCharacterRig(role);
    this.playerRig.root.add(this.flashlight);
    this.playerRig.root.add(this.flashlight.target);
    this.scene.add(this.playerRig.root);

    // Populate inventory with role tools + owned passes
    const merged = new Set<ToolId>([...cfg.defaultTools, ...this.ownedPasses]);
    this.inventory = Array.from(merged);
    this.equippedTool = this.inventory[0];
    this.ammo = this.equippedTool === 'minigun' ? 120 : 30;
    this.reserveAmmo = 180;
    this.maxHealth = role === 'admin_security' ? 160 : role === 'admin_dam' ? 140 : 100;
    this.health = this.maxHealth;
    this.spawnPlayerForRole(role);
    this.roleMissionText = cfg.missionBanner;
    this.missionTimer = 6.5;
    this.emitTelemetry();
    return true;
  }

  private spawnPlayerForRole(role: TeamRole): void {
    if (role === 'engineer') this.playerPos.set(-18, 8.0, -14);
    else if (role === 'operator') this.playerPos.set(-20, 8.0, -23.5);
    else if (role === 'security') this.playerPos.set(-15, 18.6, -18);
    else if (role === 'admin_dam') this.playerPos.set(-24, 8.0, -28.0);
    else if (role === 'admin_security') this.playerPos.set(22, 8.0, -4.0);
    else if (role === 'oil_raider') this.playerPos.set(29, 8.0, 136);
    else if (role === 'raider') this.playerPos.set(-26, 70.2, -37); // Top of Dam Wall Raider Outpost!
    else if (role === 'special_raider') this.playerPos.set(-12, 32.0, -18); // Parachute/drop onto roof!
    this.playerVel.set(0, 0, 0);
  }

  public buyShopItem(itemId: ToolId): boolean {
    if (this.inventory.includes(itemId)) {
      this.equippedTool = itemId;
      this.emitTelemetry();
      return true;
    }
    const item = SHOP_ITEMS.find((s) => s.id === itemId);
    if (!item || this.points < item.cost) return false;
    this.points -= item.cost;
    if (item.category === 'pass') this.ownedPasses.push(itemId);
    this.inventory.push(itemId);
    this.equippedTool = itemId;
    if (itemId === 'minigun') this.ammo = 120;
    this.sound.playPointChime();
    this.emitTelemetry();
    return true;
  }

  public claimGiftPoints(): number {
    const bonus = 150;
    this.points += bonus;
    this.sound.playPointChime();
    this.showAlert(`Daily Supply Drop claimed! +${bonus} Points`);
    this.emitTelemetry();
    return bonus;
  }

  public equipTool(tool: ToolId): void {
    if (!this.inventory.includes(tool)) return;
    this.equippedTool = tool;
    if (tool === 'flashlight') {
      this.flashlightOn = !this.flashlightOn;
      this.flashlight.intensity = this.flashlightOn ? 22 : 0;
    }
    this.playerRig.shieldMesh.visible = tool === 'shield';
    this.emitTelemetry();
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['third_person', 'first_person', 'overview'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitTelemetry();
  }

  public triggerReload(): void {
    if (this.reserveAmmo <= 0) return;
    const cap = this.equippedTool === 'minigun' ? 120 : 30;
    const needed = cap - this.ammo;
    if (needed <= 0) return;
    const take = Math.min(needed, this.reserveAmmo);
    this.ammo += take;
    this.reserveAmmo -= take;
    this.sound.playWrenchClang();
    this.emitTelemetry();
  }

  public triggerPrimaryAction(active: boolean): void {
    this.sound.resume();
    this.isFiring = active;
    if (active) {
      this.performToolUse();
    }
  }

  public triggerJump(): void {
    this.sound.resume();
    if (this.downedInWaterTimer > 0) return;
    if (this.isSwimming) {
      this.playerVel.y = 6.2;
      return;
    }
    if (this.onGround) {
      this.playerVel.y = 10.2;
      this.onGround = false;
    } else if (this.inventory.includes('jetpack') && this.jetpackFuel > 5) {
      this.playerVel.y = 8.0;
      this.jetpackFuel = Math.max(0, this.jetpackFuel - 18);
    }
  }

  public triggerInteract(): void {
    this.sound.resume();
    const prompt = this.findNearestInteractive();
    if (!prompt) return;

    if (prompt.type === 'evac_boat' && prompt.targetIndex !== undefined) {
      const boat = this.evacBoatStates[prompt.targetIndex];
      if (!boat) return;
      if (this.boardedBoatId === boat.id) {
        if (boat.state === 'waiting') {
          boat.state = 'to_tunnel';
          boat.timer = 0;
          this.showAlert(`Evac Boat #${boat.id} departing immediately for Tunnel & Watchtower!`);
        }
      } else if (boat.state === 'waiting' || boat.state === 'arriving') {
        this.boardedBoatId = boat.id;
        boat.passengers = Math.max(1, boat.passengers + 1);
        this.isSwimming = false;
        this.playerVel.set(0, 0, 0);
        this.sound.playPointChime();
        this.showAlert(
          `Boarded Rescue Boat #${boat.id}! Wait (${Math.ceil(boat.timer)}s) or press [E] to Depart Now!`
        );
      }
    } else if (prompt.type === 'control_panel' || prompt.type === 'valve') {
      this.valvesOpen = !this.valvesOpen;
      this.points += 15;
      this.sound.playPointChime();
      this.showAlert(
        this.valvesOpen
          ? 'Emergency Release Valves OPENED! Water draining.'
          : 'Emergency Release Valves CLOSED!'
      );
    } else if (prompt.type === 'turbine' && prompt.targetIndex !== undefined) {
      const tb = this.turbines[prompt.targetIndex];
      if (this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider') {
        tb.health = Math.max(0, tb.health - 45);
        tb.active = tb.health > 20;
        tb.underAttack = true;
        this.points += 20;
        this.sound.playExplosion();
        this.showAlert(`Turbine ${tb.id} sabotaged by raiders!`);
      } else {
        tb.health = Math.min(100, tb.health + 45);
        tb.active = tb.health > 20;
        tb.underAttack = false;
        this.points += 18;
        this.sound.playWrenchClang();
        this.showAlert(`Turbine ${tb.id} repaired and stabilized! (+18 pts)`);
      }
    } else if (prompt.type === 'turret' && prompt.targetIndex !== undefined) {
      const tr = this.turrets[prompt.targetIndex];
      if (this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider') {
        tr.health = Math.max(0, tr.health - 55);
        tr.active = tr.health > 25;
        this.points += 15;
        this.sound.playExplosion();
      } else {
        tr.health = 100;
        tr.active = true;
        this.points += 15;
        this.sound.playWrenchClang();
        this.showAlert(`${tr.label} restored online! (+15 pts)`);
      }
    } else if (prompt.type === 'breach') {
      if (this.damIntegrity < 100 || this.breachActive) {
        this.damIntegrity = Math.min(100, this.damIntegrity + 40);
        if (this.damIntegrity > 50) this.breachActive = false;
        this.points += 25;
        this.sound.playWrenchClang();
        this.showAlert('Dam structural wall reinforced! (+25 pts)');
      }
    } else if (prompt.type === 'fracture' && prompt.targetIndex !== undefined) {
      const f = this.fractures[prompt.targetIndex];
      const vis = this.world.proceduralFractures[prompt.targetIndex];
      if (f && f.active && vis) {
        if (this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider') {
          f.severity = Math.min(1.0, f.severity + 0.28);
          this.damIntegrity = Math.max(0, this.damIntegrity - 10);
          this.points += 15;
          this.sound.playExplosion();
          this.showAlert('Stress fracture widened! Dam leak intensifying! (+15 pts)');
        } else {
          f.active = false;
          vis.group.visible = false;
          this.damIntegrity = Math.min(100, this.damIntegrity + 9);
          this.points += 20;
          this.sound.playWrenchClang();
          this.showAlert('Stress fracture sealed & patched! (+20 pts)');
        }
      }
    } else if (prompt.type === 'door' && prompt.targetIndex !== undefined) {
      const door = this.world.specialDoors[prompt.targetIndex];
      if (door) {
        door.isOpen = !door.isOpen;
        if (door.isOpen) {
          door.wallBox.minX = 0;
          door.wallBox.maxX = 0;
          door.wallBox.minY = 999;
          door.wallBox.maxY = 999;
          door.wallBox.minZ = 0;
          door.wallBox.maxZ = 0;
        } else {
          door.wallBox.minX = door.closedBounds.minX;
          door.wallBox.maxX = door.closedBounds.maxX;
          door.wallBox.minY = door.closedBounds.minY;
          door.wallBox.maxY = door.closedBounds.maxY;
          door.wallBox.minZ = door.closedBounds.minZ;
          door.wallBox.maxZ = door.closedBounds.maxZ;
        }
        this.sound.playWrenchClang();
        this.showAlert(`${door.label} ${door.isOpen ? 'OPENED' : 'SEALED'}!`);
      }
    } else if (prompt.type === 'elevator') {
      const goingDown = this.playerPos.y > 15;
      if (goingDown) {
        this.playerPos.set(44.0, 8.0, -9.5);
        this.showAlert('Elevator arrived at Main Entrance Plaza!');
      } else {
        this.playerPos.set(-38.0, 18.6, -18.0);
        this.showAlert('Elevator arrived at Powerhouse Roof!');
      }
      this.playerVel.set(0, 0, 0);
      this.sound.playPointChime();
    } else if (prompt.type === 'nuke') {
      if (this.nukeUsed) {
        this.showAlert('NUKE ALL PLAYERS console already expended this cycle!');
      } else {
        this.nukeUsed = true;
        this.lightningFlash = 1.6;
        let eliminated = 0;
        for (let b = this.bots.length - 1; b >= 0; b--) {
          if (this.bots[b].kind === 'raider') {
            this.scene.remove(this.bots[b].rig.root);
            this.bots.splice(b, 1);
            eliminated++;
          }
        }
        this.points += 50;
        this.sound.playExplosion();
        this.showAlert(`STRATEGIC NUKE DETONATED! ${eliminated} Raiders neutralized (+50 pts)`);
      }
    } else if (prompt.type === 'self_destruct') {
      if (this.selfDestructUsed) {
        this.showAlert('SELF DESTRUCTION override already triggered this cycle!');
      } else {
        this.selfDestructUsed = true;
        this.damIntegrity = Math.min(this.damIntegrity, 35);
        this.breachActive = true;
        this.waterLevel = Math.max(this.waterLevel, 312);
        this.lightningFlash = 1.2;
        this.sound.playExplosion();
        this.showAlert('SELF DESTRUCTION TRIGGERED! Structural breach active & evacuating!');
      }
    } else if (prompt.type === 'spawner') {
      this.ammo = this.equippedTool === 'minigun' ? 120 : 30;
      this.reserveAmmo = 180;
      this.health = Math.min(this.maxHealth, this.health + 35);
      this.sound.playPointChime();
      this.showAlert(`${prompt.label}: Resupplied Ammo & +35 Health!`);
    }
    this.emitTelemetry();
  }

  public setOnOpenTablet(cb: () => void): void {
    this.onOpenTabletCb = cb;
  }

  public useTabletAction(
    action:
      | 'toggle_valves'
      | 'pulse_turbine'
      | 'toggle_turbine'
      | 'reboot_turret'
      | 'admin_repair_all'
      | 'admin_water_up'
      | 'admin_water_down'
      | 'admin_reinforce'
      | 'admin_raid_crest'
      | 'toggle_main_valves'
      | 'toggle_spillway_gates'
      | 'toggle_generator'
      | 'toggle_alarm_system'
      | 'toggle_ejector'
      | 'toggle_water_pumps'
      | 'emergency_release'
      | 'admin_self_destruct'
      | 'admin_nuke_all',
    targetIdx = 0
  ): void {
    this.sound.resume();
    const isDamAdmin = this.role === 'admin_dam';
    const isSecAdmin = this.role === 'admin_security';
    const isAnyAdmin = isDamAdmin || isSecAdmin;

    if (action === 'toggle_valves') {
      if (!isDamAdmin && this.tabletValveCooldown > 0) {
        this.showAlert(`Tablet link recharging (${Math.ceil(this.tabletValveCooldown)}s)`);
        return;
      }
      if (!isDamAdmin && this.energyQuota < 10) {
        this.showAlert('Tablet Limitation: Energy Quota < 10% — use Main Control Desk!');
        return;
      }
      this.valvesOpen = !this.valvesOpen;
      if (!isDamAdmin) this.tabletValveCooldown = 15;
      this.sound.playPointChime();
      this.showAlert(`Tablet Remote: Release Valves ${this.valvesOpen ? 'OPENED' : 'CLOSED'}!`);
    } else if (action === 'toggle_turbine') {
      const tb = this.turbines[targetIdx];
      if (!tb) return;
      if (!isDamAdmin && this.tabletTurbineCooldown > 0) {
        this.showAlert(`Turbine switch recharging (${Math.ceil(this.tabletTurbineCooldown)}s)`);
        return;
      }
      tb.active = !tb.active;
      if (tb.active && tb.health <= 20) tb.health = 50;
      if (!isDamAdmin) this.tabletTurbineCooldown = 12;
      this.sound.playWrenchClang();
      this.showAlert(`Turbine ${tb.id} switched ${tb.active ? 'ON' : 'OFF'}!`);
    } else if (action === 'pulse_turbine') {
      const tb = this.turbines[targetIdx];
      if (!tb) return;
      if (!isDamAdmin && this.tabletTurbineCooldown > 0) {
        this.showAlert(`Turbine remote pulse on cooldown (${Math.ceil(this.tabletTurbineCooldown)}s)`);
        return;
      }
      if (isDamAdmin) {
        tb.health = 100;
        tb.active = true;
        tb.underAttack = false;
        this.showAlert(`ADMIN OVERRIDE: Turbine ${tb.id} restored to 100%!`);
      } else {
        // Operator limitation: remote pulse gives max +15% up to 75% (need Wrench physically for 100%)
        tb.health = Math.min(75, tb.health + 15);
        tb.active = tb.health > 20;
        this.tabletTurbineCooldown = 20;
        this.showAlert(`Tablet Pulse: Turbine ${tb.id} boosted to ${Math.round(tb.health)}% (Wrench needed for 100%)`);
      }
      this.sound.playWrenchClang();
    } else if (action === 'toggle_main_valves') {
      this.mainValvesOpen = !this.mainValvesOpen;
      this.sound.playWrenchClang();
      this.showAlert(`MAIN OUTLET VALVES ${this.mainValvesOpen ? 'OPEN' : 'CLOSED'}`);
    } else if (action === 'toggle_spillway_gates') {
      this.spillwayGatesOpen = !this.spillwayGatesOpen;
      this.sound.playWrenchClang();
      this.showAlert(`SPILLWAY GATES ${this.spillwayGatesOpen ? 'OPEN — THREE BAYS DISCHARGING' : 'CLOSED — SPILLWAY FLOW STOPPED'}`);
    } else if (action === 'toggle_generator') {
      this.generatorOnline = !this.generatorOnline;
      if (!this.generatorOnline) this.turbines.forEach(t => { t.powerOutput = 0; });
      this.sound.playWrenchClang();
      this.showAlert(`GENERATOR GRID ${this.generatorOnline ? 'ONLINE' : 'OFFLINE'} — ${this.generatorOnline ? 'POWER EXPORT ENABLED' : 'TURBINES IN HYDRAULIC IDLE'}`);
    } else if (action === 'toggle_alarm_system') {
      this.alarmSystemOn = !this.alarmSystemOn;
      this.alarmSoundTimer = 0;
      this.sound.playPointChime();
      this.showAlert(`DAM WARNING SIRENS ${this.alarmSystemOn ? 'ARMED' : 'STANDBY'}`);
    } else if (action === 'toggle_ejector') {
      if (targetIdx < 0 || targetIdx >= this.ejectorValves.length) return;
      this.ejectorValves[targetIdx] = !this.ejectorValves[targetIdx];
      this.sound.playWrenchClang();
      this.showAlert(`EMERGENCY BOTTOM RELEASE GATE ${targetIdx + 1} ${this.ejectorValves[targetIdx] ? 'OPEN — WATER JET ACTIVE' : 'CLOSED — FLOW STOPPED'}`);
    } else if (action === 'toggle_water_pumps') {
      this.waterPumpsOn = !this.waterPumpsOn;
      this.sound.playPointChime();
      this.showAlert(`RESERVOIR WATER PUMPS ${this.waterPumpsOn ? 'ONLINE' : 'OFFLINE'}`);
    } else if (action === 'emergency_release') {
      this.valvesOpen = !this.valvesOpen;
      this.sound.playExplosion();
      this.showAlert(`EMERGENCY RELEASE ${this.valvesOpen ? 'ACTIVATED — HIGH-VOLUME DISCHARGE' : 'CLOSED'}`);
    } else if (action === 'admin_self_destruct' && isAnyAdmin) {
      if (this.selfDestructUsed) this.showAlert('SELF-DESTRUCT ALREADY USED THIS CYCLE');
      else {
        this.selfDestructUsed = true;
        this.damIntegrity = Math.min(this.damIntegrity, 25);
        this.breachActive = true;
        this.waterLevel = Math.max(this.waterLevel, 325);
        this.evacuationActive = true;
        this.disasterStage = 'evacuating';
        this.disasterTimer = Math.max(this.disasterTimer, 35);
        this.lightningFlash = 1.6;
        this.sound.playExplosion();
        this.showAlert('COMMAND CENTER: SELF-DESTRUCT INITIATED — EVACUATE THE DAM!');
      }
    } else if (action === 'admin_nuke_all' && isAnyAdmin) {
      if (this.nukeUsed) this.showAlert('NUKE ALL PLAYERS CONSOLE ALREADY EXPENDED THIS CYCLE');
      else {
        this.nukeUsed = true;
        let eliminated = 0;
        for (let b = this.bots.length - 1; b >= 0; b--) {
          this.scene.remove(this.bots[b].rig.root);
          this.bots.splice(b, 1);
          eliminated++;
        }
        this.lightningFlash = 1.8;
        this.sound.playExplosion();
        this.showAlert(`COMMAND CENTER STRATEGIC NUKE: ${eliminated} local NPC combatants eliminated`);
      }
    } else if (action === 'reboot_turret') {
      const tr = this.turrets[targetIdx];
      if (!tr) return;
      if (!isDamAdmin && !isSecAdmin && this.tabletTurretCooldown > 0) {
        this.showAlert(`Turret uplink on cooldown (${Math.ceil(this.tabletTurretCooldown)}s)`);
        return;
      }
      if (isDamAdmin || isSecAdmin) {
        tr.health = 100;
        tr.active = true;
        this.showAlert(`ADMIN COMMAND: ${tr.label} overcharged online!`);
      } else {
        tr.health = Math.min(70, tr.health + 25);
        tr.active = tr.health > 25;
        this.tabletTurretCooldown = 25;
        this.showAlert(`Tablet Reboot: ${tr.label} online at ${Math.round(tr.health)}%`);
      }
      this.sound.playPointChime();
    } else if (action === 'admin_repair_all' && isDamAdmin) {
      this.damIntegrity = 100;
      this.breachActive = false;
      this.clearAllFractures();
      this.waterLevel = Math.min(this.waterLevel, 240);
      this.turbines.forEach((t) => {
        t.health = 100;
        t.active = true;
        t.underAttack = false;
      });
      this.turrets.forEach((tr) => {
        tr.health = 100;
        tr.active = true;
      });
      this.sound.playPointChime();
      this.showAlert('ADMIN DAM OVERRIDE: Entire facility repaired & stabilized!');
    } else if (action === 'admin_water_up' && isDamAdmin) {
      this.waterLevel = Math.min(this.criticalLevel + 10, this.waterLevel + 35);
      this.showAlert(`ADMIN: Water Level raised to ${Math.round(this.waterLevel)}`);
    } else if (action === 'admin_water_down' && isDamAdmin) {
      this.waterLevel = Math.max(125, this.waterLevel - 40);
      this.showAlert(`ADMIN: Water Level drained to ${Math.round(this.waterLevel)}`);
    } else if (action === 'admin_reinforce' && (isSecAdmin || isDamAdmin)) {
      if (this.adminStrikeCooldown > 0 && !isDamAdmin) return;
      this.spawnBot('security', new THREE.Vector3(this.playerPos.x + 2, this.playerPos.y, this.playerPos.z + 2));
      this.spawnBot('security', new THREE.Vector3(this.playerPos.x - 2, this.playerPos.y, this.playerPos.z + 2));
      this.adminStrikeCooldown = 18;
      this.sound.playPointChime();
      this.showAlert('ADMIN SECURITY: 2 Tactical Security Squad units deployed!');
    } else if (action === 'admin_raid_crest' && isSecAdmin) {
      if (this.adminStrikeCooldown > 0) return;
      this.playerPos.set(-22, 70.2, -37);
      this.playerVel.set(0, 0, 0);
      this.spawnBot('security', new THREE.Vector3(-25, 70.2, -37));
      this.spawnBot('security', new THREE.Vector3(-19, 70.2, -37));
      this.adminStrikeCooldown = 15;
      this.sound.playExplosion();
      this.showAlert('ADMIN SECURITY RAID: Deployed onto Dam Crest Raider Outpost!');
    }
    this.emitTelemetry();
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMove.set(x, y);
  }

  public addTouchLook(dx: number, dy: number): void {
    this.cameraYaw -= dx * 0.0055;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0045, -0.45, 1.15);
  }

  public requestPointerLock(): void {
    this.sound.resume();
    if (document.pointerLockElement !== this.renderer.domElement && this.renderer.domElement.requestPointerLock) {
      try {
        this.renderer.domElement.requestPointerLock();
      } catch {
        // Ignore on unsupported mobile browsers
      }
    }
  }

  private showAlert(msg: string): void {
    this.activeAlert = msg;
    this.alertTimer = 4.2;
  }

  // =========================================================
  // INPUT & POINTER LOCK BINDINGS
  // =========================================================
  private onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (e.code === 'Space') this.triggerJump();
    if (e.code === 'KeyR') this.triggerReload();
    if (e.code === 'KeyE') this.triggerInteract();
    if (e.code === 'KeyV') this.cycleCameraMode();
    if (e.code === 'KeyF' && this.inventory.includes('flashlight')) {
      this.flashlightOn = !this.flashlightOn;
      this.flashlight.intensity = this.flashlightOn ? 22 : 0;
    }
    if (e.code.startsWith('Digit')) {
      const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
      if (idx >= 0 && idx < this.inventory.length) this.equipTool(this.inventory[idx]);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.pointerLocked || e.buttons === 2) {
      this.cameraYaw -= e.movementX * 0.003;
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + e.movementY * 0.0025, -0.45, 1.15);
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (e.target !== this.renderer.domElement) return;
    this.sound.resume();
    if (e.button === 0) {
      this.isFiring = true;
      this.performToolUse();
    } else if (e.button === 2) {
      this.isAiming = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.isFiring = false;
    if (e.button === 2) this.isAiming = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    if (e.target === this.renderer.domElement) e.preventDefault();
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitTelemetry();
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.resolution.set(w, h);
    if (this.rtPass) this.rtPass.uniforms.uTexel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  // =========================================================
  // COMBAT, WRENCH REPAIR & C4 SABOTAGE
  // =========================================================
  private performToolUse(): void {
    if (this.fireCooldown > 0) return;

    if (this.equippedTool === 'wrench') {
      this.swingTimer = 0.28;
      this.fireCooldown = 0.35;
      this.sound.playWrenchClang();
      this.triggerInteract();
      return;
    }

    if (this.equippedTool === 'c4') {
      this.swingTimer = 0.3;
      this.fireCooldown = 0.65;
      this.triggerInteract();
      return;
    }

    if (this.equippedTool === 'tablet') {
      document.exitPointerLock?.();
      this.onOpenTabletCb?.();
      return;
    }

    if (this.equippedTool === 'shield' || this.equippedTool === 'flashlight') {
      return;
    }

    // Firearms: M4A1, Pistol, Minigun, RPG
    if (this.ammo <= 0) {
      this.triggerReload();
      return;
    }
    this.ammo--;
    this.fireCooldown =
      this.equippedTool === 'minigun'
        ? 0.08
        : this.equippedTool === 'm4a1'
        ? 0.13
        : this.equippedTool === 'rpg'
        ? 0.85
        : 0.28;

    this.sound.playGunshot(this.equippedTool === 'rpg' || this.equippedTool === 'minigun');

    // Direction from camera look (zero heap allocation via scratch vectors + tracer pool)
    this.camera.getWorldDirection(_v4);
    _v5.copy(this.playerPos);
    _v5.y += 1.5;
    _v5.addScaledVector(_v4, 0.9);
    const isRocket = this.equippedTool === 'rpg';

    this.acquireTracer(
      _v5,
      _v4,
      isRocket ? 42 : 95,
      1.8,
      true,
      this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider',
      isRocket ? 95 : this.equippedTool === 'm4a1' ? 32 : 22,
      isRocket
    );
  }

  private acquireTracer(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    life: number,
    fromPlayer: boolean,
    fromRaider: boolean,
    damage: number,
    isRocket: boolean
  ): void {
    let slot: TracerBolt | undefined;
    for (let i = 0; i < this.tracerPool.length; i++) {
      if (!this.tracerPool[i].active) {
        slot = this.tracerPool[i];
        break;
      }
    }
    if (!slot) return;

    slot.active = true;
    slot.life = life;
    slot.fromPlayer = fromPlayer;
    slot.fromRaider = fromRaider;
    slot.damage = damage;
    slot.isRocket = isRocket;
    slot.vel.copy(dir).multiplyScalar(speed);

    slot.mesh.geometry = isRocket ? this.rocketGeo : this.boltGeo;
    slot.mesh.material = isRocket
      ? this.rocketMat
      : fromPlayer
      ? this.playerBoltMat
      : fromRaider
      ? this.raiderBoltMat
      : this.securityBoltMat;
    slot.mesh.position.copy(origin);
    _v6.copy(origin).add(dir);
    slot.mesh.lookAt(_v6);
    slot.mesh.visible = true;
  }

  private findNearestInteractive(): InteractPrompt | null {
    if (this.boardedBoatId !== null) {
      const b = this.evacBoatStates[this.boardedBoatId - 1];
      if (b && b.state === 'waiting') {
        return {
          id: `evac_boat_${b.id}`,
          label: `Evacuation Boat #${b.id}`,
          actionText: `Depart Early for Watchtower (${Math.ceil(b.timer)}s left)`,
          type: 'evac_boat',
          targetIndex: b.id - 1,
        };
      }
      return null;
    }

    if (this.evacuationActive) {
      for (let i = 0; i < this.evacBoatStates.length; i++) {
        const b = this.evacBoatStates[i];
        if (b.state !== 'waiting' && b.state !== 'arriving') continue;
        if (this.playerPos.distanceTo(b.pos) < 12.8) {
          return {
            id: `evac_boat_${b.id}`,
            label: `Rescue Boat #${b.id}`,
            actionText: `Board Evac Boat #${b.id} (${Math.ceil(b.timer)}s)`,
            type: 'evac_boat',
            targetIndex: i,
          };
        }
      }
    }

    let best: InteractPrompt | null = null;
    let bestDist = Infinity;
    for (const item of this.world.interactives) {
      const d = this.playerPos.distanceTo(item.position);
      if (d < item.radius && d < bestDist) {
        bestDist = d;
        best = item;
      }
    }

    // Check active procedural stress fractures on dam wall (reachable from roof, wings, crest, or jetpack)
    const isRaider = this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider';
    for (let i = 0; i < this.fractures.length; i++) {
      const f = this.fractures[i];
      if (!f.active) continue;
      const horizD = Math.hypot(this.playerPos.x - f.x, this.playerPos.z - f.z);
      const vertD = Math.abs(this.playerPos.y - f.y);
      const effDist = Math.hypot(this.playerPos.x - f.x, this.playerPos.z - f.z, (this.playerPos.y - f.y) * 0.32);
      if (horizD < 15.5 && vertD < 46 && effDist < bestDist) {
        bestDist = effDist;
        best = {
          id: `fracture_${i}`,
          label: `Structural Stress Fracture #${i + 1}`,
          actionText: isRaider
            ? 'Widen Stress Fracture (+15 pts)'
            : 'Seal Stress Fracture Leak (+20 pts)',
          type: 'fracture',
          targetIndex: i,
        };
      }
    }
    return best;
  }

  // =========================================================
  // MAIN SIMULATION & ADAPTIVE RENDER TICK
  // =========================================================
  private tick = () => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.getElapsedTime();
    this.frameCount++;

    // Adaptive Resolution & FPS Tracking
    const frameMs = rawDt * 1000;
    if (frameMs > 0.1 && frameMs < 250) {
      this.frameTimeEma = this.frameTimeEma * 0.9 + frameMs * 0.1;
      this.fps = Math.round(1000 / this.frameTimeEma);

      if (this.graphics.adaptiveResolution && !this.isSoftwareGl && this.frameCount % 25 === 0) {
        if (this.frameTimeEma > 19.5 && this.renderScale > 0.72) {
          this.renderScale = Math.max(0.72, this.renderScale - 0.06);
          this.applyPixelRatio();
        } else if (this.frameTimeEma < 14.5 && this.renderScale < 1.0) {
          this.renderScale = Math.min(1.0, this.renderScale + 0.04);
          this.applyPixelRatio();
        }
      }
    }

    if (this.previewStage === 'intro') {
      this.introElapsed += dt;
    }

    this.updatePlayer(dt);
    this.updateCamera(dt, elapsed);
    this.updateDamSimulation(dt, elapsed);
    if (this.previewStage === 'playing') {
      this.updateBotsAndTurrets(dt);
      this.updateTracers(dt);
    }
    this.updateEnvironmentVisuals(dt, elapsed);

    // Render Frame (single-pass in high_performance & mobile_60fps for locked 60+ FPS)
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (elapsed - this.lastUiEmit > 0.12) {
      this.lastUiEmit = elapsed;
      this.emitTelemetry();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private triggerPlayerDeathIntoWater(reason: string, pushOutZ = 18): void {
    if (this.downedInWaterTimer > 0) return;
    this.downedInWaterTimer = 2.2;
    this.health = 0;
    this.isSwimming = true;
    this.playerRig.root.visible = false;
    this.sound.playExplosion();

    // Launch player outward into reservoir water and burst into 8 physical tumbling pieces!
    const originX = THREE.MathUtils.clamp(this.playerPos.x, -64, 54);
    const originY = Math.max(2.5, this.playerPos.y);
    const originZ = Math.max(-4.5, Math.min(28, this.playerPos.z));

    this.shatterChunks.forEach((chunk, idx) => {
      chunk.pos.set(
        originX + (Math.random() - 0.5) * 0.9,
        originY + 0.5 + (idx % 3) * 0.45,
        originZ + (Math.random() - 0.5) * 0.6
      );
      chunk.vel.set(
        (Math.random() - 0.5) * 14,
        5 + Math.random() * 9,
        pushOutZ * (0.65 + Math.random() * 0.65)
      );
      chunk.angVel.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      chunk.mesh.position.copy(chunk.pos);
      chunk.mesh.visible = true;
    });

    this.emitSplash(originX, 0.3, Math.max(4, originZ + 4), 28, 10, 12);

    this.playerPos.x = originX;
    this.playerPos.y = -0.8;
    this.playerPos.z = Math.max(6.5, originZ + 8);
    this.playerVel.set(0, 2, pushOutZ);
    this.showAlert(reason);
  }

  private updatePlayer(dt: number): void {
    this.tabletValveCooldown = Math.max(0, this.tabletValveCooldown - dt);
    this.tabletTurbineCooldown = Math.max(0, this.tabletTurbineCooldown - dt);
    this.tabletTurretCooldown = Math.max(0, this.tabletTurretCooldown - dt);
    this.adminStrikeCooldown = Math.max(0, this.adminStrikeCooldown - dt);

    if (this.previewStage !== 'playing' || this.disasterStage === 'reconstructing') {
      return;
    }

    if (this.boardedBoatId !== null) {
      const boat = this.evacBoatStates[this.boardedBoatId - 1];
      if (boat) {
        this.playerPos.set(boat.pos.x, 1.45, boat.pos.z);
        this.playerYaw = boat.yaw;
        this.playerRig.root.position.copy(this.playerPos);
        this.playerRig.root.rotation.y = this.playerYaw;
        this.playerRig.root.visible = this.cameraMode !== 'first_person';
        animateCharacterRig(this.playerRig, 0, dt, false, 0, false);
        return;
      }
    }

    if (this.downedInWaterTimer > 0) {
      this.downedInWaterTimer -= dt;
      // Animate shattered character pieces flying into reservoir & splashing
      for (let i = 0; i < this.shatterChunks.length; i++) {
        const ch = this.shatterChunks[i];
        ch.vel.y -= 22 * dt;
        ch.pos.addScaledVector(ch.vel, dt);
        if (ch.pos.y <= 0.1) {
          if (ch.vel.y < -3) {
            this.emitSplash(ch.pos.x, 0.2, ch.pos.z, 5, 4.5, 5.5);
          }
          ch.pos.y = 0.05;
          ch.vel.y *= -0.25;
          ch.vel.x *= 0.85;
          ch.vel.z *= 0.85;
        }
        ch.mesh.position.copy(ch.pos);
        ch.mesh.rotation.x += ch.angVel.x * dt;
        ch.mesh.rotation.y += ch.angVel.y * dt;
        ch.mesh.rotation.z += ch.angVel.z * dt;
      }

      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + this.playerVel.x * dt, -72, 62);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + this.playerVel.z * dt, 4, 48);
      this.playerVel.z *= Math.exp(-2.8 * dt);
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, -1.05, 6, dt);
      this.playerRig.root.position.copy(this.playerPos);

      if (this.downedInWaterTimer <= 0) {
        this.shatterChunks.forEach((ch) => {
          ch.mesh.visible = false;
        });
        this.playerRig.root.visible = this.cameraMode !== 'first_person';
        this.playerRig.root.rotation.x = 0;
        this.health = this.maxHealth;
        this.isSwimming = false;
        this.spawnPlayerForRole(this.role);
        this.showAlert('Respawned at team base!');
      }
      return;
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    if (this.isFiring && (this.equippedTool === 'm4a1' || this.equippedTool === 'minigun')) {
      this.performToolUse();
    }

    // Movement Input (Keyboard + Mobile Virtual Stick)
    let moveX = this.touchMove.x;
    let moveZ = this.touchMove.y;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveZ -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveZ += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveX += 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const baseSpeed = this.isSwimming ? (sprinting ? 8.8 : 6.6) : sprinting ? 14.5 : 9.6;
    const speed = baseSpeed * (this.equippedTool === 'shield' ? 0.85 : 1.0);

    // Camera-relative planar movement
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const worldDx = moveX * cosY + moveZ * sinY;
    const worldDz = -moveX * sinY + moveZ * cosY;

    const nextX = THREE.MathUtils.clamp(this.playerPos.x + worldDx * speed * dt, -125, 102);
    const nextZ = THREE.MathUtils.clamp(this.playerPos.z + worldDz * speed * dt, -41.5, 252);

    // Horizontal wall collision check
    if (!this.hitsWall(nextX, this.playerPos.y, this.playerPos.z)) {
      this.playerPos.x = nextX;
    }
    if (!this.hitsWall(this.playerPos.x, this.playerPos.y, nextZ)) {
      this.playerPos.z = nextZ;
    }

    // Check Ground Height & Water Swimming Buoyancy (adapts dynamically to rising flood surge)
    const groundY = this.world.getGroundHeight(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    const inWaterBasin =
      (groundY < -0.5 && this.playerPos.y <= Math.max(0.35, this.floodSurgeY + 0.35)) ||
      (this.floodSurgeY > 0.8 && this.playerPos.y <= this.floodSurgeY + 0.25 && this.playerPos.z > -32);
    if (inWaterBasin && !this.isSwimming && this.playerVel.y < -4) {
      this.emitSplash(this.playerPos.x, this.floodSurgeY + 0.2, this.playerPos.z, 18, 6.5, 7.5);
    } else if (inWaterBasin && len > 0.2 && this.frameCount % 6 === 0) {
      this.emitSplash(this.playerPos.x, this.floodSurgeY + 0.15, this.playerPos.z, 3, 2.5, 3.2);
    }
    this.isSwimming = inWaterBasin;

    if (inWaterBasin) {
      // Buoyancy spring around live water surface (y = floodSurgeY - 0.95 keeps head above water)
      const targetSwimY = this.floodSurgeY - 0.95;
      const buoyancy = (targetSwimY - this.playerPos.y) * 18.0;
      this.playerVel.y += buoyancy * dt;
      this.playerVel.y *= Math.exp(-4.8 * dt);
      this.playerPos.y += this.playerVel.y * dt;
      if (this.playerPos.y < groundY) {
        this.playerPos.y = groundY;
        this.playerVel.y = Math.max(0, this.playerVel.y);
      }
      this.onGround = false;
      this.jetpackFuel = Math.min(100, this.jetpackFuel + 15 * dt);
    } else {
      // Parachute / Jetpack descent glide when falling from Dam Crest (Y > 24) while holding Space
      const holdingSpace = Boolean(this.keys['Space']);
      const grav = this.playerPos.y > 22 && holdingSpace && this.playerVel.y < -4 ? 4.5 : 24;
      this.playerVel.y -= grav * dt;
      if (this.playerPos.y > 22 && holdingSpace && this.playerVel.y < -9) {
        this.playerVel.y = -9;
      }
      this.playerPos.y += this.playerVel.y * dt;
      if (this.playerPos.y <= groundY) {
        this.playerPos.y = groundY;
        this.playerVel.y = 0;
        this.onGround = true;
        this.jetpackFuel = Math.min(100, this.jetpackFuel + 28 * dt);
      } else {
        this.onGround = false;
      }
    }

    // Dam Throat Gushing Torrent & Water Drain ΔP Hazards
    this.applyHydroTorrentHazards(dt);

    // Character Facing & Animation
    if (len > 0.08) {
      const targetYaw = Math.atan2(worldDx, worldDz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 12);
    } else if (this.isAiming || this.isFiring) {
      this.playerYaw = this.cameraYaw + Math.PI;
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.x = 0;
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.visible = this.cameraMode !== 'first_person';
    animateCharacterRig(
      this.playerRig,
      len,
      dt,
      this.isAiming || this.isFiring,
      this.swingTimer,
      this.isSwimming
    );
  }

  private applyHydroTorrentHazards(dt: number): void {
    // 0. Active Turbine Intake / Underwater Discharge Push-Out into Water & Shatter
    for (let i = 0; i < this.world.turbineXs.length; i++) {
      const tb = this.turbines[i];
      if (!tb || !tb.active) continue;
      const tx = this.world.turbineXs[i];
      const inFanBlast =
        Math.abs(this.playerPos.x - tx) < 3.4 &&
        this.playerPos.z >= -8.0 &&
        this.playerPos.z <= 1.2 &&
        this.playerPos.y >= 3.0 &&
        this.playerPos.y <= 11.5;
      const inArchDischarge =
        Math.abs(this.playerPos.x - tx) < 3.6 &&
        this.playerPos.z >= -16.0 &&
        this.playerPos.z <= 2.4 &&
        this.playerPos.y < 3.0;
      if (inFanBlast || inArchDischarge) {
        this.triggerPlayerDeathIntoWater(`Blasted into pieces & thrown into water by active Turbine ${tb.id}!`, 26);
        return;
      }
    }

    // 1. Emergency Release Valve Gushing Throat Torrent
    if (
      (this.valvesOpen || this.mainValvesOpen) &&
      this.playerPos.x >= 44 &&
      this.playerPos.x <= 64 &&
      this.playerPos.z >= -13 &&
      this.playerPos.z <= 8 &&
      this.playerPos.y < 16
    ) {
      this.playerPos.z += 18 * dt;
      this.playerVel.y -= 14 * dt;
      this.health = Math.max(0, this.health - 55 * dt);
      if (!this.activeAlert) this.showAlert('DANGER: Gushing spillway valve torrent!');
      if (this.health <= 0) {
        this.triggerPlayerDeathIntoWater('Swept into the reservoir & shattered by valve torrent!', 24);
        return;
      }
    }

    // 2. Dam Throat Breach Gushing Water Jet
    if (
      (this.breachActive || this.damIntegrity < 75) &&
      this.playerPos.x >= -23 &&
      this.playerPos.x <= -7 &&
      this.playerPos.z >= -32 &&
      this.playerPos.z <= 8 &&
      this.playerPos.y < 38
    ) {
      this.playerPos.z += 24 * dt;
      this.playerVel.y -= 18 * dt;
      this.health = Math.max(0, this.health - 65 * dt);
      if (!this.activeAlert) this.showAlert('DANGER: Dam throat breach jet!');
      if (this.health <= 0) {
        this.triggerPlayerDeathIntoWater('Shattered by dam throat breach blast and swept into water!', 28);
        return;
      }
    }

    // 3. Water Drain - ΔP Intake Suction (past yellow safety buoys)
    if (
      this.isSwimming &&
      this.playerPos.x >= -104 &&
      this.playerPos.x <= -68 &&
      this.playerPos.z >= -9 &&
      this.playerPos.z <= 4.8
    ) {
      this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, -85, 1.8, dt);
      this.playerPos.z -= 6.5 * dt;
      this.health = Math.max(0, this.health - 48 * dt);
      if (!this.activeAlert) this.showAlert('DANGER: WATER DRAIN ΔP SUCTION — SWIM AWAY!');
      if (this.health <= 0) {
        this.triggerPlayerDeathIntoWater('Pulled into Water Drain ΔP!', 14);
      }
    }
  }

  private hitsWall(x: number, y: number, z: number): boolean {
    const r = 0.45;
    for (const w of this.world.walls) {
      if (y + 1.6 > w.minY && y + 0.3 < w.maxY) {
        if (x + r > w.minX && x - r < w.maxX && z + r > w.minZ && z - r < w.maxZ) {
          return true;
        }
      }
    }
    return false;
  }

  private updateCamera(dt: number, elapsed: number): void {
    if (this.previewStage === 'intro') {
      // Dramatic flyover: Giant Upstream Reservoir -> Dam Crest -> Powerhouse Turbines
      const t = THREE.MathUtils.clamp(this.introElapsed / 3.8, 0, 1);
      _v1.set(
        THREE.MathUtils.lerp(-65, -24, t),
        THREE.MathUtils.lerp(88, 34, t),
        THREE.MathUtils.lerp(-140, 56, t)
      );
      _v2.set(-15, THREE.MathUtils.lerp(54, 18, t), THREE.MathUtils.lerp(-38, -14, t));
      this.camera.position.lerp(_v1, 1 - Math.exp(-3.5 * dt));
      this.camera.lookAt(_v2);
      return;
    }

    if (this.previewStage === 'menu' || this.previewStage === 'mode_select') {
      // Scenic alpine & dam panoramic orbit matching the Main Page screenshot
      _v1.set(-48 + Math.sin(elapsed * 0.18) * 14, 34 + Math.cos(elapsed * 0.15) * 3, 72);
      _v2.set(-12, 24, -18);
      this.camera.position.lerp(_v1, 1 - Math.exp(-3 * dt));
      this.camera.lookAt(_v2);
      return;
    }

    if (this.disasterStage === 'breaking') {
      // Cinematic Dam-Break Camera framing the Shattered Concrete Chasm, Parabolic Nappe & 3D Tsunami Bore
      const prog = 1 - Math.max(0, this.disasterTimer) / 9.0;
      const shakeMag = this.seismicShake * 0.85;
      const sx = Math.sin(elapsed * 37.0) * shakeMag;
      const sy = Math.cos(elapsed * 43.0) * shakeMag * 0.72;
      _v1.set(
        THREE.MathUtils.lerp(24, 52, prog) + sx,
        THREE.MathUtils.lerp(36, 46, prog) + sy,
        THREE.MathUtils.lerp(36, 134, prog)
      );
      _v2.set(-12 + sx * 0.35, 19 + sy * 0.35, THREE.MathUtils.lerp(-32, 62, prog));
      this.camera.position.lerp(_v1, 1 - Math.exp(-4.5 * dt));
      this.camera.lookAt(_v2);
      return;
    }

    const shakeMag = this.seismicShake * 0.55;
    const shakeX = shakeMag > 0.005 ? Math.sin(elapsed * 37.0) * shakeMag : 0;
    const shakeY = shakeMag > 0.005 ? Math.cos(elapsed * 43.0) * shakeMag * 0.7 : 0;

    if (this.cameraMode === 'overview') {
      _v1.set(-15 + shakeX, 38 + shakeY, 54);
      _v2.set(-15, 11, -18);
      this.camera.position.lerp(_v1, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(_v2);
      return;
    }

    if (this.cameraMode === 'first_person') {
      _v1.set(this.playerPos.x + shakeX * 0.4, this.playerPos.y + 1.95 + shakeY * 0.4, this.playerPos.z);
      this.camera.position.copy(_v1);
      const lookDist = 12;
      _v2.set(
        _v1.x - Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * lookDist,
        _v1.y - Math.sin(this.cameraPitch) * lookDist,
        _v1.z - Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * lookDist
      );
      this.camera.lookAt(_v2);
      return;
    }

    // Smooth 3rd-Person Follow Orbit Camera
    const camDist = this.isAiming ? 4.8 : 8.5;
    const targetX = this.playerPos.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist + shakeX;
    const targetY = this.playerPos.y + 2.4 + Math.sin(this.cameraPitch) * camDist + shakeY;
    const targetZ = this.playerPos.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;

    _v1.set(targetX, Math.max(1.2 + this.floodSurgeY, targetY), targetZ);
    this.camera.position.lerp(_v1, 1 - Math.exp(-14 * dt));
    _v2.set(this.playerPos.x, this.playerPos.y + 1.85, this.playerPos.z);
    this.camera.lookAt(_v2);
  }

  private drawEvacBoatTimer(boatIdx: number, boat: EvacBoatRuntime): void {
    const view = this.world.evacBoats[boatIdx];
    if (!view) return;
    const ctx = view.timerCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, 256, 96);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
    ctx.fillRect(6, 6, 244, 84);
    ctx.strokeStyle = boat.state === 'waiting' && boat.timer <= 12 ? '#ef4444' : '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 244, 84);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`EVAC BOAT #${boat.id}`, 128, 36);

    ctx.font = 'bold 26px monospace';
    if (boat.state === 'arriving') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('ARRIVING...', 128, 72);
    } else if (boat.state === 'waiting') {
      ctx.fillStyle = boat.timer <= 12 ? '#f87171' : '#fde047';
      ctx.fillText(`${Math.max(0, Math.ceil(boat.timer))}s · [E] BOARD`, 128, 72);
    } else if (boat.state === 'to_tunnel' || boat.state === 'in_tunnel') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('IN TUNNEL →', 128, 72);
    } else {
      ctx.fillStyle = '#4ade80';
      ctx.fillText('AT WATCHTOWER', 128, 72);
    }
    view.timerTex.needsUpdate = true;
  }

  private updateEvacBoats(dt: number, elapsed: number): void {
    for (let i = 0; i < this.evacBoatStates.length; i++) {
      const b = this.evacBoatStates[i];
      const view = this.world.evacBoats[i];
      if (!view) continue;

      if (!this.evacuationActive || b.state === 'hidden') {
        view.group.visible = false;
        continue;
      }

      if (b.state === 'arriving') {
        if (b.arriveDelay > 0) {
          b.arriveDelay -= dt;
          view.group.visible = false;
          continue;
        }
        view.group.visible = true;
        // Cruise north from outer lake (Z=76) toward Rescue Dock Berth (Z=15.5)
        b.pos.x = THREE.MathUtils.damp(b.pos.x, b.berthX, 2.5, dt);
        b.pos.z = THREE.MathUtils.damp(b.pos.z, 15.5, 1.4, dt);
        b.yaw = Math.PI;
        if (Math.abs(b.pos.z - 15.5) < 1.2) {
          b.pos.z = 15.5;
          b.state = 'waiting';
          b.timer = 60.0; // Independent 1-minute countdown per boat!
          b.lastDrawnSec = -1;
        }
      } else if (b.state === 'waiting') {
        view.group.visible = true;
        b.timer -= dt;
        if (b.timer <= 0) {
          b.timer = 0;
          b.state = 'to_tunnel';
          b.lastDrawnSec = -1;
          if (this.boardedBoatId === b.id) {
            this.showAlert(`Evac Boat #${b.id} departing through Mountain Tunnel to Watchtower!`);
          }
        }
      } else if (b.state === 'to_tunnel') {
        view.group.visible = true;
        const tx = 56;
        const tz = 138;
        const dx = tx - b.pos.x;
        const dz = tz - b.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 2.2) {
          b.pos.x += (dx / dist) * 26 * dt;
          b.pos.z += (dz / dist) * 26 * dt;
          b.yaw = Math.atan2(dx, dz);
        } else {
          b.state = 'in_tunnel';
          b.lastDrawnSec = -1;
        }
      } else if (b.state === 'in_tunnel') {
        view.group.visible = true;
        const tx = 56;
        const tz = 216;
        const dx = tx - b.pos.x;
        const dz = tz - b.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 2.0) {
          b.pos.x += (dx / dist) * 28 * dt;
          b.pos.z += (dz / dist) * 28 * dt;
          b.yaw = Math.atan2(dx, dz);
        } else {
          b.state = 'at_tower';
          b.pos.set(56 - (b.id - 3) * 3.6, 0.15, 221);
          b.yaw = Math.PI;
          b.lastDrawnSec = -1;
          // Safely disembark boarded player onto Giant Watchtower Observation Deck facing Dam!
          if (this.boardedBoatId === b.id) {
            this.boardedBoatId = null;
            this.playerPos.set(56, 34.4, 236);
            this.playerVel.set(0, 0, 0);
            this.playerYaw = Math.PI;
            this.cameraYaw = Math.PI;
            this.cameraPitch = 0.08;
            this.sound.playPointChime();
            this.showAlert('Arrived safely at Giant Watchtower Observation Deck! Brace for Dam Break!');
          }
        }
      } else if (b.state === 'at_tower') {
        view.group.visible = true;
      }

      // Sync 3D boat transform + wake splash
      view.group.position.set(b.pos.x, 0.12 + Math.sin(elapsed * 2.8 + i) * 0.1, b.pos.z);
      view.group.rotation.y = b.yaw;
      (view.beacon.material as THREE.MeshBasicMaterial).color.setHex(
        b.state === 'waiting' && b.timer <= 12 && Math.sin(elapsed * 14) > 0 ? 0xef4444 : 0xfacc15
      );

      if ((b.state === 'to_tunnel' || b.state === 'in_tunnel' || b.state === 'arriving') && this.frameCount % 4 === 0) {
        this.emitSplash(b.pos.x, 0.2, b.pos.z, 2, 3.2, 3.6);
      }

      // Redraw overhead timer sign ONLY when integer second or state changes (zero per-frame GC!)
      const secKey = b.state === 'waiting' ? Math.ceil(b.timer) : b.state.length * -100;
      if (secKey !== b.lastDrawnSec) {
        b.lastDrawnSec = secKey;
        this.drawEvacBoatTimer(i, b);
      }
    }
  }

  private updateDamSimulation(dt: number, elapsed: number): void {
    const activeCount = this.turbines.filter((t) => t.active).length;
    const sirenDemand = this.alarmSystemOn || this.evacuationActive || this.breachActive || this.waterLevel > this.safetyLevel - 20;
    if (sirenDemand) {
      this.alarmSoundTimer -= dt;
      if (this.alarmSoundTimer <= 0) {
        this.sound.playAlarmPulse();
        this.alarmSoundTimer = 1.35;
      }
    } else {
      this.alarmSoundTimer = 0;
    }

    // Hydrostatic Head Pressure Ratio H/H0 and Torricelli Orifice Velocity sqrt(H/H0)
    const headHeight = Math.max(20, this.waterLevel - 110);
    const headRatio = THREE.MathUtils.clamp(headHeight / 140, 0.25, 1.85);
    const torricelliSqrt = Math.sqrt(headRatio);
    this.headFactor = torricelliSqrt;

    // Real Hydroelectric Turbine Discharge (Q_i) & Power Generation (P_i proportional to H * Q_i)
    let turbineDrain = 0;
    let totalMW = 0;
    for (let i = 0; i < this.turbines.length; i++) {
      const tb = this.turbines[i];
      if (tb.active && tb.health > 20) {
        const eff = tb.health / 100;
        turbineDrain += 1.18 * eff * torricelliSqrt;
        const mw = this.generatorOnline ? Math.round(42 * headRatio * torricelliSqrt * eff) : 0;
        tb.powerOutput = mw;
        totalMW += mw;
        // Overpressure cavitation wear on bearings near critical crest threshold
        if (this.previewStage === 'playing' && this.waterLevel >= this.criticalLevel - 16) {
          tb.health = Math.max(21, tb.health - dt * 0.45);
        }
      } else {
        tb.powerOutput = 0;
      }
    }

    if (this.previewStage === 'playing') {
      // Procedural Stress Fracture Spawning (triggered by pressure head, storms, or fatigue)
      if (this.disasterStage === 'normal' || this.disasterStage === 'evacuating') {
        this.fractureSpawnTimer -= dt;
        if (this.fractureSpawnTimer <= 0) {
          const pressureNorm = THREE.MathUtils.clamp((this.waterLevel - 205) / 145, 0, 1);
          const stormBoost = this.graphics.rainEnabled ? (this.graphics.timeOfDay === 'storm' ? 0.45 : 0.72) : 1.0;
          this.fractureSpawnTimer = Math.max(3.8, (13.5 - pressureNorm * 7.8) * stormBoost);
          if (this.waterLevel > 215 || this.graphics.timeOfDay === 'storm' || this.damIntegrity < 95) {
            this.spawnProceduralFracture(0.38 + pressureNorm * 0.35);
          }
        }
      }

      // Accumulate active leak seepage & structural integrity loss across active procedural fractures
      let activeLeakCount = 0;
      let fractureDrain = 0;
      let integrityDrain = 0;
      for (let i = 0; i < this.fractures.length; i++) {
        const f = this.fractures[i];
        if (!f.active) continue;
        activeLeakCount++;
        f.severity = Math.min(1.0, f.severity + dt * (0.012 + Math.max(0, headRatio - 0.75) * 0.022));
        fractureDrain += (0.28 + f.severity * 0.75) * torricelliSqrt;
        integrityDrain += 0.36 + f.severity * 0.72;
      }
      if (integrityDrain > 0 && (this.disasterStage === 'normal' || this.disasterStage === 'evacuating')) {
        this.damIntegrity = Math.max(0, this.damIntegrity - integrityDrain * dt);
      }

      // Dynamic alpine catchment inflow (snowmelt + storm rainfall) vs Torricelli turbine, valve, breach & leak outflows
      // Coupled reservoir mass-balance model. The civil solver uses SI relationships;
      // conversion to authored game-level units happens here to preserve existing pacing.
      const rainfall = !this.graphics.rainEnabled ? 0 :
        this.graphics.timeOfDay === 'storm' ? 38 : 16;
      const hydro = solveDamHydraulics({
        reservoirElevationM: Math.max(0, this.waterLevel - 120),
        tailwaterElevationM: 8,
        rainfallMmPerHour: rainfall,
        catchmentAreaKm2: 18,
        turbineOpenings: this.turbines.map(t => t.active && t.health > 20 ? t.health / 100 : 0),
        spillwayOpening: this.spillwayGatesOpen ? 0.86 : 0,
        outletOpening: this.mainValvesOpen ? 0.42 : 0,
        leakAreasM2: this.fractures.filter(f => f.active).map(f => 0.012 + f.severity * 0.045),
        drainEfficiency: 0.82,
        turbineEfficiency: 0.91,
      });
      // Calibrated gameplay units: relative flow responds to actual head, gate area and rainfall.
      const headFactor = Math.sqrt(Math.max(0.08, hydro.grossHeadM / 130));
      const inflow = 4.85 + (hydro.catchmentInflowM3s / 190) * (rainfall > 0 ? 1 : 0);
      const valveDrain = this.valvesOpen ? (9.4 * headFactor) : 0;
      const mainOutletDrain = this.mainValvesOpen ? (4.8 * headFactor) : 0;
      const spillwayDrain = this.spillwayGatesOpen ? (7.6 * headFactor) : 0;
      const ejectorDrain = this.ejectorValves.reduce((n, open) => n + (open ? 0.82 * headFactor : 0), 0);
      const pumpDrain = this.waterPumpsOn ? 2.6 : 0;
      const breachDrain = this.breachActive ? 2.8 * headFactor : 0;
      // No background seepage: only currently active, physically spawned fractures discharge water.
      const hydraulicLeakDrain = 0;
      this.flowRate = inflow - turbineDrain * headFactor - valveDrain - mainOutletDrain - spillwayDrain - ejectorDrain - pumpDrain - breachDrain -
        Math.max(fractureDrain * 0.25, hydraulicLeakDrain);

      if (this.disasterStage === 'normal' || this.disasterStage === 'evacuating') {
        this.waterLevel = THREE.MathUtils.clamp(
          this.waterLevel + this.flowRate * dt * 0.45,
          120,
          this.criticalLevel + 8
        );
      }

      // Uplift and hydrostatic stress also load the foundation when drainage is inefficient.
      if (hydro.effectiveStressIndex > 0.58 && !this.valvesOpen &&
          (this.disasterStage === 'normal' || this.disasterStage === 'evacuating')) {
        this.damIntegrity = Math.max(0, this.damIntegrity -
          (hydro.effectiveStressIndex - 0.58) * 0.42 * dt);
      }

      // Hydrostatic wall stress fatigue above safety head if relief valves stay closed
      if (this.waterLevel > this.safetyLevel && !this.valvesOpen && this.disasterStage === 'evacuating') {
        const excessRatio = (this.waterLevel - this.safetyLevel) / Math.max(1, this.criticalLevel - this.safetyLevel);
        this.damIntegrity = Math.max(0, this.damIntegrity - excessRatio * 1.35 * dt);
      }

      // Energy Quota progression proportional to real generated Megawatts (+30 Points when 100%)
      if (totalMW > 0 && this.disasterStage === 'normal') {
        this.energyQuota += (totalMW / 210) * 7.25 * dt;
        this.quotaTimeLeft = Math.max(0, this.quotaTimeLeft - dt);
        if (this.energyQuota >= 100) {
          this.energyQuota = 0;
          this.quotaTimeLeft = 60;
          if (this.role === 'engineer' || this.role === 'operator' || this.role === 'security') {
            this.points += 30;
            this.sound.playPointChime();
            this.showAlert('Energy Production Quota Complete! +30 Points');
          }
        } else if (this.quotaTimeLeft <= 0) {
          this.energyQuota = 0;
          this.quotaTimeLeft = 60;
        }
      }

      // 1. SAFETY LEVEL EXCEEDED -> EVACUATE! + 5 Independent Evacuation Boats (60s each)
      if ((this.waterLevel >= this.safetyLevel || (this.damIntegrity <= 25 && activeLeakCount >= 3)) && this.disasterStage === 'normal') {
        this.evacuationActive = true;
        this.disasterStage = 'evacuating';
        this.sound.playExplosion();
        this.showAlert('EVACUATE IMMEDIATELY! DAM UNDER CRITICAL STRUCTURAL STRESS — BOARD 5 RESCUE BOATS!');
        this.evacBoatStates.forEach((b, idx) => {
          b.state = 'arriving';
          b.pos.set(b.berthX, 0.15, 76);
          b.arriveDelay = idx * 2.0;
          b.timer = 60.0;
          b.lastDrawnSec = -1;
          b.passengers = 0;
        });
      }

      // 2. CRITICAL LEVEL OR STRUCTURAL COLLAPSE -> MULTI-STAGE WALL BREAK, DEBRIS BLAST & TSUNAMI BORE
      if (
        (this.waterLevel >= this.criticalLevel || this.damIntegrity <= 0) &&
        (this.disasterStage === 'normal' || this.disasterStage === 'evacuating')
      ) {
        this.disasterStage = 'breaking';
        this.disasterTimer = 9.0;
        this.breakElapsed = 0;
        this.seismicShake = 1.65;
        this.floodSurgeY = 0;
        this.breachActive = true;
        this.damIntegrity = 0;
        this.lightningFlash = Math.max(this.lightningFlash, 1.05);
        this.sound.playDamRupture();
        this.sound.playExplosion();

        // Launch 38 concrete slabs, road sections & steel rebar girders outward from the breach face
        for (let idx = 0; idx < this.world.breachDebrisPool.length; idx++) {
          const d = this.world.breachDebrisPool[idx];
          d.pos.copy(d.homePos);
          d.vel.set(
            (Math.random() - 0.5) * 18,
            2.5 + Math.random() * 14,
            16 + Math.random() * 24
          );
          d.angVel.set(
            (Math.random() - 0.5) * 6.5,
            (Math.random() - 0.5) * 6.5,
            (Math.random() - 0.5) * 6.5
          );
          d.delay = (idx % 6) * 0.08 + Math.random() * 0.05;
          d.splashed = false;
          d.settled = false;
          d.mesh.position.copy(d.pos);
          d.mesh.rotation.set(0, 0, 0);
          d.mesh.visible = true;
        }
        for (let m = 0; m < this.world.breachMistSprites.length; m++) {
          this.world.breachMistSprites[m].visible = true;
        }
        for (let w = 0; w < this.world.waveCrestSprites.length; w++) {
          this.world.waveCrestSprites[w].visible = true;
        }

        this.showAlert('CATASTROPHIC DAM WALL BREAK! CONCRETE COLLAPSE & TSUNAMI BORE INBOUND!');
      }

      if (this.disasterStage === 'breaking') {
        this.disasterTimer -= dt;
        this.breakElapsed += dt;
        this.seismicShake = Math.max(0, this.seismicShake - dt * 0.36);
        const prog = THREE.MathUtils.clamp(1 - this.disasterTimer / 9.0, 0, 1);

        // Open jagged sculpted concrete chasm & expose fractured parabolic nappe waterfall
        this.world.damCenterBreakGroup.visible = false;
        this.world.damCenterWallBox.minY = 999;
        this.world.damCenterWallBox.maxY = 999;
        this.world.bigHoleGroup.visible = true;
        this.world.tidalWaveMesh.visible = true;

        // Swell downstream valley flood level physically behind the advancing bore
        const floodTarget = THREE.MathUtils.clamp((prog - 0.06) / 0.85, 0, 1) * 4.8;
        this.floodSurgeY = THREE.MathUtils.damp(this.floodSurgeY, floodTarget, 1.8, dt);
        this.world.waterMesh.position.y = this.floodSurgeY;

        // Update 38 exploding concrete monoliths & steel girders with ballistic water impacts
        for (let idx = 0; idx < this.world.breachDebrisPool.length; idx++) {
          const d = this.world.breachDebrisPool[idx];
          if (d.settled) continue;
          if (d.delay > 0) {
            d.delay -= dt;
            d.mesh.position.set(
              d.homePos.x + Math.sin(elapsed * 55 + idx) * 0.25,
              d.homePos.y + Math.cos(elapsed * 49 + idx) * 0.2,
              d.homePos.z
            );
            continue;
          }
          d.vel.y -= 24 * dt;
          d.pos.addScaledVector(d.vel, dt);
          d.mesh.rotation.x += d.angVel.x * dt;
          d.mesh.rotation.y += d.angVel.y * dt;
          d.mesh.rotation.z += d.angVel.z * dt;

          if (!d.splashed && d.pos.y <= this.floodSurgeY + 0.3) {
            d.splashed = true;
            this.emitSplash(d.pos.x, this.floodSurgeY + 0.4, d.pos.z, 12, 8.5, 13.0, 1.6, 8.0);
          }
          if (d.pos.y <= -1.2) {
            d.pos.y = -1.2;
            d.settled = true;
            d.vel.set(0, 0, 0);
          }
          d.mesh.position.copy(d.pos);
        }

        // Volumetric billowing spray plumes rising out of the spillway plunge zone
        for (let m = 0; m < this.world.breachMistSprites.length; m++) {
          const sp = this.world.breachMistSprites[m];
          const phase = (this.breakElapsed * 0.55 + m * 0.173) % 1;
          const xBias = ((m % 7) - 3) * 5.2 + Math.sin(m * 2.1 + elapsed * 1.3) * 3.5;
          sp.position.set(
            -12 + xBias,
            this.floodSurgeY + 2.5 + phase * 34.0,
            -16 + Math.pow(phase, 0.8) * 40.0 + ((m % 3) - 1) * 4.0
          );
          const sc = 13.0 + phase * 22.0;
          sp.scale.set(sc, sc * 0.82, 1);
          (sp.material as THREE.SpriteMaterial).opacity = Math.sin(phase * Math.PI) * 0.5;
        }

        // Advance true 3D breaking tsunami bore down the valley & lock 24 crest spray plumes to its lip
        const waveZ = THREE.MathUtils.lerp(-24, 185, prog);
        const waveScaleY = 1.05 + Math.sin(prog * Math.PI) * 0.72;
        const waveScaleZ = 1.0 + prog * 0.45;
        this.world.tidalWaveMesh.position.set(-12, this.floodSurgeY * 0.45, waveZ);
        this.world.tidalWaveMesh.scale.set(1.0, waveScaleY, waveScaleZ);

        for (let w = 0; w < this.world.waveCrestSprites.length; w++) {
          const sp = this.world.waveCrestSprites[w];
          const xNorm = (w / (this.world.waveCrestSprites.length - 1)) * 2 - 1;
          const archEnv = 1.0 - 0.32 * xNorm * xNorm;
          const leadBow = (1.0 - xNorm * xNorm) * 8.5 * waveScaleZ;
          const jitter = Math.sin(elapsed * 9.0 + w * 1.7);
          sp.position.set(
            -12 + xNorm * 82.0,
            this.floodSurgeY * 0.45 + 21.5 * archEnv * waveScaleY + jitter * 1.8,
            waveZ + (5.8 + leadBow) * waveScaleZ + Math.cos(elapsed * 7.0 + w) * 1.4
          );
          const sc = 15.0 + (1.0 - Math.abs(xNorm) * 0.45) * 12.0 + jitter * 2.2;
          sp.scale.set(sc, sc * 0.85, 1);
          (sp.material as THREE.SpriteMaterial).opacity = 0.44 + (1.0 - Math.abs(xNorm) * 0.5) * 0.24;
        }

        // Dense 3D water droplet bursts from overturning wave lip & plunge boil
        if (this.frameCount % 2 === 0) {
          for (let sx = -76; sx <= 52; sx += 32) {
            const xNorm = THREE.MathUtils.clamp((sx + 12) / 88, -1, 1);
            const bowZ = waveZ + (6.5 + (1 - xNorm * xNorm) * 8.5) * waveScaleZ;
            this.emitSplash(
              sx + (Math.random() - 0.5) * 16,
              this.floodSurgeY + (14.5 + (1 - xNorm * xNorm) * 6.5) * waveScaleY,
              bowZ,
              8,
              14,
              18,
              5.5,
              18
            );
          }
          this.emitSplash(-12 + (Math.random() - 0.5) * 26, this.floodSurgeY + 4.5, 10, 18, 16, 16, 5.0, 18);
        }

        // Sweep un-evacuated players in the lower basin
        if (
          this.boardedBoatId === null &&
          this.playerPos.y < 26 &&
          this.playerPos.z < 216 &&
          Math.abs(this.playerPos.z - waveZ) < 26 &&
          this.downedInWaterTimer <= 0
        ) {
          this.triggerPlayerDeathIntoWater('Swept away by the colossal Dam-Break Tidal Wave!', 34);
        }

        if (this.disasterTimer <= 0) {
          this.disasterStage = 'survived';
          // Keep the destroyed dam and downstream flood aftermath visible before repair starts.
          this.disasterTimer = 20.0;
          this.world.tidalWaveMesh.visible = false;
          for (let w = 0; w < this.world.waveCrestSprites.length; w++) {
            this.world.waveCrestSprites[w].visible = false;
          }
          this.survivedDisaster =
            this.playerPos.y >= 26 ||
            this.playerPos.z >= 216 ||
            this.boardedBoatId !== null ||
            this.downedInWaterTimer <= 0;
          if (this.survivedDisaster) {
            this.points += 250;
            this.sound.playPointChime();
          }
        }
      } else if (this.disasterStage === 'survived') {
        this.disasterTimer -= dt;
        this.breakElapsed += dt;
        // Keep spillway plunge mist flowing out of the breached chasm while floodwaters stand high
        for (let m = 0; m < this.world.breachMistSprites.length; m++) {
          const sp = this.world.breachMistSprites[m];
          const phase = (this.breakElapsed * 0.45 + m * 0.173) % 1;
          const xBias = ((m % 7) - 3) * 5.0;
          sp.position.set(
            -12 + xBias,
            this.floodSurgeY + 2.5 + phase * 30.0,
            -16 + Math.pow(phase, 0.8) * 36.0
          );
          const sc = 12.0 + phase * 18.0;
          sp.scale.set(sc, sc * 0.8, 1);
          (sp.material as THREE.SpriteMaterial).opacity = Math.sin(phase * Math.PI) * 0.4;
        }
        // Reconstruction is strictly gated behind a completed physical breach and its aftermath.
        // A high reservoir warning alone must never start rebuilding an intact dam.
        if (this.disasterTimer <= 0 && this.breachActive && this.damIntegrity <= 0) {
          this.disasterStage = 'reconstructing';
          this.disasterTimer = 45.0;
          this.reconstructionProgress = 0;
          this.evacuationActive = false;
          this.showAlert('FLOOD AFTERMATH COMPLETE — RECONSTRUCTION CREWS DEPLOYING');
        }
      } else if (this.disasterStage === 'reconstructing') {
        this.disasterTimer -= dt;
        const pct = THREE.MathUtils.clamp(((45.0 - this.disasterTimer) / 45.0) * 100, 0, 100);
        this.reconstructionProgress = pct;

        // Stabilize and drain the reservoir only after the breach and flood aftermath have ended.
        this.waterLevel = THREE.MathUtils.damp(this.waterLevel, 215, 0.12, dt);
        this.floodSurgeY = THREE.MathUtils.damp(this.floodSurgeY, 0, 1.4, dt);
        this.world.waterMesh.position.y = this.floodSurgeY;

        // Live 3D reconstruction animation (tower crane rotating, center wall rebuilding)
        this.world.craneGroup.rotation.y = Math.sin(elapsed * 2.2) * 0.85;
        if (pct >= 80) {
          this.world.damCenterBreakGroup.visible = true;
          this.world.bigHoleGroup.visible = false;
          for (let m = 0; m < this.world.breachMistSprites.length; m++) {
            this.world.breachMistSprites[m].visible = false;
          }
        }

        if (this.disasterTimer <= 0) {
          this.disasterStage = 'normal';
          this.evacuationActive = false;
          this.breachActive = false;
          this.nukeUsed = false;
          this.selfDestructUsed = false;
          this.quotaTimeLeft = 60;
          this.damIntegrity = 100;
          this.waterLevel = 215;
          this.valvesOpen = false;
          this.mainValvesOpen = false;
          this.spillwayGatesOpen = false;
          this.generatorOnline = true;
          this.alarmSystemOn = false;
          this.alarmSoundTimer = 0;
          this.waterPumpsOn = false;
          this.ejectorValves.fill(false);
          this.survivedDisaster = false;
          this.boardedBoatId = null;
          this.reconstructionProgress = 0;
          this.floodSurgeY = 0;
          this.seismicShake = 0;
          this.world.waterMesh.position.y = 0;
          this.fractureSpawnTimer = 7.5;
          this.clearAllFractures();
          this.world.craneGroup.rotation.y = 0;
          this.world.damCenterBreakGroup.visible = true;
          this.world.damCenterWallBox.minY = 0;
          this.world.damCenterWallBox.maxY = 70;
          this.world.bigHoleGroup.visible = false;
          this.world.tidalWaveMesh.visible = false;
          for (let idx = 0; idx < this.world.breachDebrisPool.length; idx++) {
            this.world.breachDebrisPool[idx].mesh.visible = false;
          }
          for (let m = 0; m < this.world.breachMistSprites.length; m++) {
            this.world.breachMistSprites[m].visible = false;
          }
          for (let w = 0; w < this.world.waveCrestSprites.length; w++) {
            this.world.waveCrestSprites[w].visible = false;
          }
          this.turbines.forEach((t) => {
            t.health = 100;
            t.active = true;
            t.underAttack = false;
          });
          this.evacBoatStates.forEach((b) => {
            b.state = 'hidden';
          });
          this.spawnPlayerForRole(this.role);
          this.sound.playPointChime();
          this.showAlert('Dam Reconstruction Complete — Facility Restored!');
        }
      }
    }

    // Update Giant Upstream Reservoir Height before Dam Wall
    const upperRatio = THREE.MathUtils.clamp((this.waterLevel - 150) / (this.criticalLevel - 150), 0, 1.12);
    const targetUpperY =
      this.disasterStage === 'breaking'
        ? 46 + (Math.max(0, this.disasterTimer) / 9.0) * 20
        : 52.0 + upperRatio * 14.5;
    this.world.upperWaterMesh.position.y = THREE.MathUtils.damp(
      this.world.upperWaterMesh.position.y,
      targetUpperY,
      2.5,
      dt
    );

    // Update 5 Independent Evacuation Rescue Boats
    this.updateEvacBoats(dt, elapsed);

    // Update breach & gushing valve throat visuals
    const breachVis = this.breachActive || this.damIntegrity < 75;
    this.world.breachGroup.visible = breachVis && this.disasterStage !== 'breaking';
    if (this.world.breachGroup.visible) {
      this.world.breachSpray.scale.x = 0.85 + Math.sin(elapsed * 18) * 0.16;
      this.world.breachSpray.scale.z = 0.85 + Math.cos(elapsed * 16) * 0.16;
    }
    this.world.valveGushGroup.visible = this.valvesOpen || this.mainValvesOpen;
    // Spillway gate actuation controls three separate water nappes and their foam cores.
    for (let i = 0; i < this.spillwayJetGroups.length; i++) {
      const g = this.spillwayJetGroups[i];
      const sheet = g.userData.sheet as THREE.Mesh;
      const foam = g.userData.foam as THREE.Mesh;
      const open = this.spillwayGatesOpen;
      sheet.visible = open;
      foam.visible = open;
      (sheet.material as THREE.MeshPhysicalMaterial).opacity = open ? 0.66 + Math.sin(elapsed * 12 + i) * 0.045 : 0;
      (foam.material as THREE.MeshBasicMaterial).opacity = open ? 0.34 + Math.sin(elapsed * 17 + i * 0.8) * 0.07 : 0;
      if (open) {
        const pulse = 1 + Math.sin(elapsed * 9 + i * 1.4) * 0.035;
        sheet.scale.set(pulse, 1, 1);
        foam.scale.set(0.94 + Math.sin(elapsed * 14 + i) * 0.04, 1, 1);
        if (this.frameCount % (this.graphics.realisticMode ? 2 : 4) === 0) {
          this.emitSplash([-96.5, -85, -73.5][i], this.floodSurgeY + 0.2, 12.5, this.graphics.realisticMode ? 7 : 3, 5.5, 8.5 * this.headFactor, 0.8, 2.4);
        }
      }
    }
    // Independently animated lower ejector jets: animated sheet-like water columns,
    // turbulence pulse and spray splash are only enabled by each valve switch.
    for (let i = 0; i < this.ejectorJetGroups.length; i++) {
      const group = this.ejectorJetGroups[i];
      const stream = group.userData.stream as THREE.Mesh;
      const mat = group.userData.streamMaterial as THREE.MeshPhysicalMaterial;
      const core = group.userData.coreStream as THREE.Mesh;
      const coreMat = group.userData.coreMaterial as THREE.MeshBasicMaterial;
      const open = this.ejectorValves[i];
      stream.visible = open;
      core.visible = open;
      mat.opacity = open ? (this.graphics.realisticMode ? 0.78 : 0.58) + Math.sin(elapsed * 17 + i) * 0.06 : 0;
      coreMat.opacity = open ? 0.52 + Math.sin(elapsed * 22 + i * 1.7) * 0.12 : 0;
      if (open) {
        const pulse = 0.96 + Math.sin(elapsed * 13 + i * 0.7) * 0.045;
        stream.scale.set(pulse, 1, pulse);
        core.scale.set(0.96 + Math.sin(elapsed * 19 + i) * 0.06, 1, 0.96 + Math.cos(elapsed * 16 + i) * 0.05);
        if (this.frameCount % (this.graphics.realisticMode ? 2 : 4) === 0) {
          this.emitSplash(this.world.turbineXs[i], this.floodSurgeY + 0.22, 3.8, this.graphics.realisticMode ? 8 : 3, 5.0, 8.0 * this.headFactor, 0.9, 2.8);
        }
      }
    }
    if (this.valvesOpen || this.mainValvesOpen) {
      const gScale = 0.92 + Math.sin(elapsed * 20) * 0.1;
      this.world.valveGushGroup.scale.set(gScale, 1, gScale);
    }

    // Smoothly slide Special Vault Blast Doors
    for (let d = 0; d < this.world.specialDoors.length; d++) {
      const door = this.world.specialDoors[d];
      const target = door.isOpen ? door.openPos : door.closedPos;
      door.mesh.position.lerp(target, 1 - Math.exp(-9 * dt));
    }

    // Update Turbines: OFF = completely stationary & ZERO water release jet!
    // ON = centered hydraulic ejection velocity & flow intensity driven by Torricelli head pressure!
    const turbineFlowArr = this.waterUniforms.uTurbineFlow.value;
    let totalDischargeFlow = 0;
    this.world.turbines.forEach((tv, idx) => {
      const st = this.turbines[idx];
      const jet = this.world.turbineJets[idx];
      const jetUniList = this.world.turbineJetUniforms[idx];
      const flowVisual = this.turbineFlowVisuals[idx];
      if (st.active && st.health > 20) {
        const eff = st.health / 100;
        const flowMag = (0.58 + 0.52 * torricelliSqrt) * eff;
        totalDischargeFlow += flowMag;
        if (flowVisual) {
          flowVisual.visible = true;
          const outer = flowVisual.userData.outer as THREE.Mesh;
          const inner = flowVisual.userData.inner as THREE.Mesh;
          const impact = flowVisual.userData.impact as THREE.Mesh;
          const pulse = 0.96 + Math.sin(elapsed * 15 + idx * 1.2) * 0.045;
          flowVisual.scale.set(pulse * (0.88 + flowMag * 0.14), 1, 0.92 + flowMag * 0.12);
          (outer.material as THREE.MeshPhysicalMaterial).opacity = (this.graphics.realisticMode ? 0.62 : 0.42) * Math.min(1.2, flowMag);
          (inner.material as THREE.MeshBasicMaterial).opacity = (this.graphics.realisticMode ? 0.48 : 0.3) * Math.min(1.2, flowMag);
          impact.position.y = this.floodSurgeY - flowVisual.position.y + 0.035;
          impact.material instanceof THREE.MeshBasicMaterial && (impact.material.opacity = 0.18 + Math.sin(elapsed * 8 + idx) * 0.07);
          impact.scale.setScalar(0.88 + Math.sin(elapsed * 7 + idx) * 0.12);
          if (this.frameCount % (this.graphics.realisticMode ? 2 : 4) === idx % 4) {
            this.emitSplash(this.world.turbineXs[idx], this.floodSurgeY + 0.22, 2.35, this.graphics.realisticMode ? 7 : 3, 5.2, 8.5 * torricelliSqrt, 0.9, 2.8);
          }
        }
        tv.blades.rotation.z += dt * (4.2 + torricelliSqrt * 2.8) * (0.35 + 0.65 * eff);
        tv.coreLight?.color.setHex(0x38bdf8);
        if (tv.coreLight) tv.coreLight.intensity = 3.2 + flowMag * 1.4;
        (tv.coreMesh.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
        (tv.coreSprite.material as THREE.SpriteMaterial).color.setHex(0x38bdf8);
        (tv.coreSprite.material as THREE.SpriteMaterial).opacity = 0.72 + Math.min(0.24, flowMag * 0.16);
        if (jet) {
          jet.visible = true;
          const jRad = 0.9 + 0.16 * flowMag + Math.sin(elapsed * 18 + idx * 1.3) * 0.035;
          jet.scale.set(jRad, 1, 0.92 + 0.14 * flowMag);
        }
        if (jetUniList) {
          for (const u of jetUniList) {
            u.uTime.value = elapsed;
            u.uFlowIntensity.value = flowMag;
            u.uLightningFlash.value = this.lightningFlash;
          }
        }
        turbineFlowArr[idx] = flowMag;
      } else {
        // Turbine OFF: blades completely still, no centered water jet released
        tv.coreLight?.color.setHex(0xf97316);
        if (tv.coreLight) tv.coreLight.intensity = 1.8;
        (tv.coreMesh.material as THREE.MeshBasicMaterial).color.setHex(0x9a3412);
        (tv.coreSprite.material as THREE.SpriteMaterial).color.setHex(0xf97316);
        (tv.coreSprite.material as THREE.SpriteMaterial).opacity = 0.3;
        if (jet) jet.visible = false;
        if (flowVisual) flowVisual.visible = false;
        if (jetUniList) {
          for (const u of jetUniList) {
            u.uFlowIntensity.value = 0;
          }
        }
        turbineFlowArr[idx] = 0;
      }
    });
    this.waterUniforms.uDischargeGlow.value = totalDischargeFlow / 5;

    // Update Valve Tunnel Butterfly Gates
    const targetRot = (this.valvesOpen || this.mainValvesOpen) ? 0 : Math.PI / 2;
    this.world.valveDoors.forEach((gate) => {
      gate.rotation.x = THREE.MathUtils.damp(gate.rotation.x, targetRot, 6, dt);
    });
    // Three heavy spillway sluice gates physically lift into their piers when opened.
    this.world.spillwayGateDoors.forEach((gate) => {
      const targetY = this.spillwayGatesOpen ? Number(gate.userData.openY) : Number(gate.userData.closedY);
      gate.position.y = THREE.MathUtils.damp(gate.position.y, targetY, 2.6, dt);
    });

    // Rotating Red Emergency Alarm Lights in Control Room + Crimson Spill Pulse + Upper Dam Cracks + Storm Lightning
    const isCrit =
      this.evacuationActive || this.waterLevel > this.safetyLevel - 20 || this.breachActive;
    const alarmPulse = (isCrit || this.alarmSystemOn) ? (Math.sin(elapsed * 8) * 0.5 + 0.5) * (this.alarmSystemOn ? 18 : 28) : 0;
    this.world.alarmBeacons.forEach((b) => {
      if (isCrit || this.alarmSystemOn) b.rotation.y += dt * 7;
    });
    this.world.alarmLights.forEach((l) => {
      l.intensity = alarmPulse;
    });

    const crimsonPulse = 0.22 + (isCrit ? (Math.sin(elapsed * 7.5) * 0.5 + 0.5) * 0.16 : 0.04);
    for (let c = 0; c < this.world.crimsonSpillMats.length; c++) {
      this.world.crimsonSpillMats[c].opacity = crimsonPulse;
    }

    const crackRatio = THREE.MathUtils.clamp((this.waterLevel - 245) / 90, 0.16, 0.94);
    for (let c = 0; c < this.world.damCracks.length; c++) {
      const cm = this.world.damCracks[c];
      (cm.material as THREE.MeshBasicMaterial).opacity = crackRatio;
      if (this.waterLevel >= 285 && this.frameCount % 9 === c * 3) {
        this.emitSplash(cm.position.x, cm.position.y - 1.5, cm.position.z + 1.5, 1, 1.4, -1.0);
      }
    }

    // Animate active procedural stress fracture leaks & falling splash droplets
    for (let i = 0; i < this.fractures.length; i++) {
      const f = this.fractures[i];
      const vis = this.world.proceduralFractures[i];
      if (!vis) continue;
      const inBrokenGap = (this.disasterStage === 'breaking' || this.disasterStage === 'survived') && f.x > -29 && f.x < 5;
      vis.group.visible = f.active && !inBrokenGap;
      if (!vis.group.visible) continue;

      vis.crackMat.opacity = THREE.MathUtils.clamp(0.58 + f.severity * 0.4, 0, 0.98);
      const jetScale = 0.42 + f.severity * 0.72;
      vis.leakJetMesh.scale.set(jetScale, 0.48 + f.severity * 0.65, jetScale);
      vis.leakUniforms.uTime.value = elapsed + i * 0.7;
      vis.leakUniforms.uSeverity.value = f.severity;
      vis.leakUniforms.uLightningFlash.value = this.lightningFlash;

      if (this.frameCount % 6 === i % 6) {
        this.emitSplash(
          f.x,
          f.y - 4.2,
          f.z + 1.8,
          f.severity > 0.7 ? 2 : 1,
          2.2,
          -1.8,
          0.9,
          2.8 + f.severity * 2.5
        );
      }
    }

    // Animate dam break waterfall cascade & tidal wave GLSL shader uniforms
    for (let i = 0; i < this.world.breakWaveUniforms.length; i++) {
      this.world.breakWaveUniforms[i].uTime.value = elapsed;
      this.world.breakWaveUniforms[i].uLightningFlash.value = this.lightningFlash;
    }

    if (this.graphics.timeOfDay === 'storm' && Math.random() < dt * 0.18 && this.lightningFlash <= 0.1) {
      this.lightningFlash = 1.0 + Math.random() * 0.6;
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    }
    const flashMix = THREE.MathUtils.clamp(this.lightningFlash * 0.55, 0, 0.85);
    this.sunLight.intensity = this.baseSunIntensity + this.lightningFlash * 3.6;
    this.hemiLight.intensity = this.baseHemiIntensity + this.lightningFlash * 1.45;
    this.rimLight.intensity =
      this.baseRimIntensity * (0.72 + (totalDischargeFlow / 5) * 0.42) + this.lightningFlash * 1.1;
    this.skyUniforms.uTopColor.value.copy(this.baseSkyTop).lerp(this._flashColor, flashMix * 0.5);
    this.skyUniforms.uHorizonColor.value.copy(this.baseSkyHorizon).lerp(this._flashColor, flashMix * 0.72);
    this.skyUniforms.uLightningFlash.value = this.lightningFlash;
    (this.scene.fog as THREE.FogExp2).color.copy(this.baseFogColor).lerp(this._flashColor, flashMix * 0.65);
    this.waterUniforms.uLightningFlash.value = this.lightningFlash;

    // Update 3D Live Monitors
    this.monitors.update(this.buildTelemetrySnapshot(), elapsed);

    // Update Ambience Audio
    this.sound.updateAmbience(activeCount, this.valvesOpen || this.mainValvesOpen, this.graphics.rainEnabled, isCrit);

    // Timers
    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.activeAlert = null;
    }
    if (this.missionTimer > 0) {
      this.missionTimer -= dt;
      if (this.missionTimer <= 0) this.roleMissionText = null;
    }
  }

  private spawnProceduralFracture(initialSeverity = 0.42, customX?: number, customY?: number): boolean {
    let slotIdx = -1;
    for (let i = 0; i < this.fractures.length; i++) {
      if (!this.fractures[i].active) {
        slotIdx = i;
        break;
      }
    }
    if (slotIdx === -1) return false;

    let x = customX ?? 0;
    let y = customY ?? 45;
    if (customX === undefined || customY === undefined) {
      // Pick non-overlapping random position across upper Left, Center, and Right dam concrete faces
      for (let attempt = 0; attempt < 8; attempt++) {
        const zoneRoll = Math.random();
        const cx =
          zoneRoll < 0.42
            ? -86 + Math.random() * 52
            : zoneRoll < 0.78
            ? 9 + Math.random() * 54
            : -24 + Math.random() * 22;
        const minY = cx > -44 && cx < 14 ? 30 : 27;
        const cy = minY + Math.random() * (62 - minY);
        const overlaps = this.fractures.some(
          (f) => f.active && Math.hypot(f.x - cx, f.y - cy) < 11
        );
        if (!overlaps) {
          x = cx;
          y = cy;
          break;
        }
      }
    } else {
      x = THREE.MathUtils.clamp(customX, -88, 65);
      y = THREE.MathUtils.clamp(customY, 27, 62);
    }

    const z = -29.8 - ((y - 24) / 46) * 2.2 + 0.08;
    const size = 5.6 + Math.random() * 5.0;
    const rotZ = (Math.random() - 0.5) * 1.5;

    const f = this.fractures[slotIdx];
    f.active = true;
    f.x = x;
    f.y = y;
    f.z = z;
    f.size = size;
    f.rotZ = rotZ;
    f.severity = initialSeverity;

    const vis = this.world.proceduralFractures[slotIdx];
    if (vis) {
      vis.group.position.set(x, y, z);
      vis.crackMesh.scale.set(size, size, 1);
      vis.crackMesh.rotation.z = rotZ;
      vis.crackMat.map = this.texLib.crackVariants[this.nextFractureVariant++ % this.texLib.crackVariants.length];
      vis.crackMat.needsUpdate = true;
      vis.crackMat.opacity = 0.72 + initialSeverity * 0.25;
      vis.leakUniforms.uSeverity.value = initialSeverity;
      vis.group.visible = true;
    }

    if (this.previewStage === 'playing' && !this.activeAlert) {
      this.showAlert('STRUCTURAL STRESS FRACTURE on dam face! Seal leaks before wall failure!');
    }
    return true;
  }

  private clearAllFractures(): void {
    for (let i = 0; i < this.fractures.length; i++) {
      this.fractures[i].active = false;
      const vis = this.world.proceduralFractures[i];
      if (vis) vis.group.visible = false;
    }
  }

  private updateBotsAndTurrets(dt: number): void {
    // Periodic Raider Wave from Top of Dam Wall (Dam Crest) + Helicopter Flyby
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 8.5;
      const raiderCount = this.bots.filter((b) => b.kind === 'raider').length;
      if (raiderCount < 6) {
        const useHeli = Math.random() > 0.65;
        if (useHeli && !this.helicopter.group.visible) {
          this.helicopter.group.visible = true;
          this.heliTimer = 8.0;
          this.helicopter.group.position.set(-110, 44, -10);
          this.spawnBot('raider', new THREE.Vector3(-15, 36, -16), true);
          this.showAlert('Special Raider Helicopter inbound over Powerhouse!');
        } else {
          // Spawn Raiders right on top of the Dam Wall (Dam Crest Roadway, Y=70.2)!
          const crestX = -42 + Math.random() * 68;
          this.spawnBot('raider', new THREE.Vector3(crestX, 70.2, -37), false);
        }
      }
    }

    // Helicopter animation
    if (this.helicopter.group.visible) {
      this.heliTimer -= dt;
      this.helicopter.group.position.x += dt * 26;
      this.helicopter.mainRotor.rotation.y += dt * 28;
      this.helicopter.tailRotor.rotation.x += dt * 32;
      if (this.heliTimer <= 0) this.helicopter.group.visible = false;
    }

    // Update Bots AI
    for (let i = this.bots.length - 1; i >= 0; i--) {
      const bot = this.bots[i];
      bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);

      if (bot.parachuting) {
        bot.pos.y -= 6.8 * dt;
        bot.pos.z += 2.6 * dt;
        const gy = this.world.getGroundHeight(bot.pos.x, bot.pos.y, bot.pos.z);
        if (bot.pos.y <= gy) {
          bot.pos.y = gy;
          bot.parachuting = false;
          if (bot.canopy) {
            bot.rig.root.remove(bot.canopy);
            bot.canopy = null;
          }
          if (gy < -0.5) {
            this.emitSplash(bot.pos.x, 0.2, bot.pos.z, 12, 5, 6);
          }
        }
      } else {
        // Raiders on top of Dam Crest (Y > 60) advance to the Dam Wall edge (Z=-31) and parachute down!
        if (bot.kind === 'raider' && bot.pos.y > 60) {
          const edgeX = THREE.MathUtils.clamp(bot.pos.x, -40, 12);
          const edgeZ = -30.5;
          const dx = edgeX - bot.pos.x;
          const dz = edgeZ - bot.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1.8) {
            bot.pos.x += (dx / dist) * 5.2 * dt;
            bot.pos.z += (dz / dist) * 5.2 * dt;
            bot.rig.root.rotation.y = Math.atan2(dx, dz);
            animateCharacterRig(bot.rig, 0.85, dt, false, 0);
          } else {
            // Leap off the Dam Wall with a deployed parachute!
            bot.pos.z = -29.2;
            bot.pos.y = 66.0;
            bot.parachuting = true;
            bot.canopy = createParachuteCanopy();
            bot.rig.root.add(bot.canopy);
          }
          bot.rig.root.position.copy(bot.pos);
          continue;
        }

        let target: THREE.Vector3;
        if (bot.kind === 'raider') {
          const tbPos = this.world.turbines[bot.targetTurbine].smokePos;
          target = tbPos;
        } else {
          // Security targets nearest raider, otherwise patrols plaza/corridor
          const nearestRaider = this.bots.find((b) => b.kind === 'raider' && b.pos.y < 35);
          target = nearestRaider ? nearestRaider.pos : _v3.set(16, 8.0, -14);
        }

        const dx = target.x - bot.pos.x;
        const dz = target.z - bot.pos.z;
        const dist = Math.hypot(dx, dz);
        const moveSpd = bot.kind === 'raider' ? 4.4 : 4.8;

        if (dist > 3.5) {
          const stepX = (dx / dist) * moveSpd * dt;
          const stepZ = (dz / dist) * moveSpd * dt;
          if (!this.hitsWall(bot.pos.x + stepX, bot.pos.y, bot.pos.z)) bot.pos.x += stepX;
          if (!this.hitsWall(bot.pos.x, bot.pos.y, bot.pos.z + stepZ)) bot.pos.z += stepZ;
          bot.rig.root.rotation.y = Math.atan2(dx, dz);
          animateCharacterRig(bot.rig, 0.75, dt, false, 0);
        } else {
          animateCharacterRig(bot.rig, 0, dt, true, 0);
          // Raider sabotages turbine when close
          if (bot.kind === 'raider' && bot.fireCooldown <= 0) {
            bot.fireCooldown = 2.4;
            const tb = this.turbines[bot.targetTurbine];
            if (tb.health > 0) {
              tb.health = Math.max(0, tb.health - 12);
              tb.active = tb.health > 20;
              tb.underAttack = true;
              if (!this.activeAlert) {
                this.showAlert(`Turbine ${tb.id} is being attacked by raiders!`);
              }
            }
          }
        }

        // Bot ranged combat
        if (bot.fireCooldown <= 0) {
          const playerIsRaider =
            this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider';
          const hostileToPlayer =
            (bot.kind === 'raider' && !playerIsRaider) || (bot.kind !== 'raider' && playerIsRaider);

          if (hostileToPlayer && bot.pos.distanceTo(this.playerPos) < 28) {
            bot.fireCooldown = 1.6;
            _v4.copy(bot.pos);
            _v4.y += 1.4;
            _v5.copy(this.playerPos);
            _v5.y += 1.3;
            _v5.sub(_v4).normalize();
            this.spawnBotTracer(_v4, _v5, bot.kind === 'raider', 7);
          } else if (bot.kind === 'security') {
            const enemy = this.bots.find((b) => b.kind === 'raider' && b.pos.distanceTo(bot.pos) < 32);
            if (enemy) {
              bot.fireCooldown = 1.1;
              _v4.copy(bot.pos);
              _v4.y += 1.4;
              _v5.copy(enemy.pos).sub(bot.pos).normalize();
              this.spawnBotTracer(_v4, _v5, false, 18);
            }
          }
        }

        const gy = this.world.getGroundHeight(bot.pos.x, bot.pos.y, bot.pos.z);
        bot.pos.y = THREE.MathUtils.damp(bot.pos.y, gy < -0.5 ? -0.95 : gy, 10, dt);

        // Bots caught in gushing valve or breach torrents get swept into water & eliminated
        const inValveGush =
          (this.valvesOpen || this.mainValvesOpen) && bot.pos.x >= 44 && bot.pos.x <= 64 && bot.pos.z >= -13 && bot.pos.z <= 8 && bot.pos.y < 16;
        const inBreachGush =
          this.breachActive && bot.pos.x >= -23 && bot.pos.x <= -7 && bot.pos.z >= -32 && bot.pos.z <= 8;
        if (inValveGush || inBreachGush) {
          bot.pos.z += 16 * dt;
          bot.health -= 60 * dt;
          if (bot.health <= 0) {
            this.emitSplash(bot.pos.x, 0.2, Math.max(4, bot.pos.z), 12, 6, 7);
            this.scene.remove(bot.rig.root);
            this.bots.splice(i, 1);
            continue;
          }
        }
      }

      bot.rig.root.position.copy(bot.pos);
    }

    // Automated Defense Turrets target nearest Raider
    this.world.turrets.forEach((tv, idx) => {
      const st = this.turrets[idx];
      if (!st.active) {
        tv.muzzleFlash.visible = false;
        return;
      }
      const enemy = this.bots.find((b) => b.kind === 'raider' && b.pos.distanceTo(tv.position) < 42);
      if (enemy) {
        tv.head.lookAt(enemy.pos.x, enemy.pos.y + 1.2, enemy.pos.z);
        if (this.frameCount % 28 === idx * 7) {
          tv.muzzleFlash.visible = true;
          _v5.copy(enemy.pos);
          _v5.y += 1.2;
          _v5.sub(tv.position).normalize();
          _v4.copy(tv.position).addScaledVector(_v5, 1.6);
          this.spawnBotTracer(_v4, _v5, false, 20);
        } else {
          tv.muzzleFlash.visible = false;
        }
      } else {
        tv.head.rotation.y += dt * 0.45;
        tv.muzzleFlash.visible = false;
      }
    });
  }

  private spawnBotTracer(origin: THREE.Vector3, dir: THREE.Vector3, fromRaider: boolean, damage: number): void {
    this.acquireTracer(origin, dir, 64, 1.4, false, fromRaider, damage, false);
  }

  private updateTracers(dt: number): void {
    const playerIsRaider =
      this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider';

    for (let i = 0; i < this.tracerPool.length; i++) {
      const tr = this.tracerPool[i];
      if (!tr.active) continue;

      tr.life -= dt;
      tr.mesh.position.addScaledVector(tr.vel, dt);

      let hit = false;

      // Hit bots
      for (let b = this.bots.length - 1; b >= 0; b--) {
        const bot = this.bots[b];
        const friendlyFire = (tr.fromRaider && bot.kind === 'raider') || (!tr.fromRaider && bot.kind !== 'raider');
        if (friendlyFire) continue;
        _v1.copy(bot.pos);
        _v1.y += 1.2;
        if (tr.mesh.position.distanceToSquared(_v1) < 1.82) {
          bot.health -= tr.damage;
          hit = true;
          if (bot.health <= 0) {
            this.scene.remove(bot.rig.root);
            this.bots.splice(b, 1);
            if (tr.fromPlayer) {
              this.points += 15;
              this.sound.playPointChime();
              this.showAlert('Target neutralized! +15 Points');
            }
          }
          break;
        }
      }

      // Hit player
      if (!hit && !tr.fromPlayer) {
        const canHitPlayer = (tr.fromRaider && !playerIsRaider) || (!tr.fromRaider && playerIsRaider);
        if (canHitPlayer) {
          _v1.copy(this.playerPos);
          _v1.y += 1.2;
          if (tr.mesh.position.distanceToSquared(_v1) < 1.32) {
            const dmg = this.equippedTool === 'shield' ? tr.damage * 0.35 : tr.damage;
            this.health = Math.max(0, this.health - dmg);
            hit = true;
            if (this.health <= 0) {
              this.triggerPlayerDeathIntoWater('Eliminated and swept into the dam reservoir!');
            }
          }
        }
      }

      if (tr.isRocket && tr.mesh.position.z <= -29.2 && tr.mesh.position.y >= 24 && tr.mesh.position.y <= 68) {
        hit = true;
        this.spawnProceduralFracture(0.75, tr.mesh.position.x, tr.mesh.position.y);
        this.damIntegrity = Math.max(0, this.damIntegrity - 12);
        this.emitSplash(tr.mesh.position.x, tr.mesh.position.y - 1.5, tr.mesh.position.z + 1.5, 10, 6, 8);
      }

      if (hit || tr.life <= 0) {
        if (tr.isRocket && hit) this.sound.playExplosion();
        tr.active = false;
        tr.mesh.visible = false;
      }
    }
  }

  private updateEnvironmentVisuals(dt: number, elapsed: number): void {
    this.waterUniforms.uTime.value = elapsed;
    this.waterUniforms.uValvesOpen.value = (this.valvesOpen || this.mainValvesOpen) ? 1.0 : 0.0;
    this.waterUniforms.uBreachActive.value = this.breachActive || this.damIntegrity < 75 ? 1.0 : 0.0;
    this.waterUniforms.uRainIntensity.value = this.graphics.rainEnabled ? 1.0 : 0.0;
    this.waterUniforms.uRayTracedReflections.value =
      this.graphics.rayTracedReflections && !this.isSoftwareGl ? 1.0 : 0.0;
    this.waterUniforms.uRealisticMode.value = this.graphics.realisticMode ? 1.0 : 0.0;
    this.puddleUniforms.uTime.value = elapsed;
    this.skyUniforms.uTime.value = elapsed;

    // Synchronize real-time rain wetness & capillary waterlines across terrain, concrete & roads
    const targetWet = this.graphics.rainEnabled
      ? this.graphics.timeOfDay === 'storm'
        ? 1.0
        : 0.76
      : this.graphics.realisticMode
      ? 0.25
      : 0.0;
    this.world.weatherUniforms.uRainWetness.value = THREE.MathUtils.damp(
      this.world.weatherUniforms.uRainWetness.value,
      targetWet,
      1.6,
      dt
    );
    this.world.weatherUniforms.uWaterLineY.value = this.world.waterMesh.position.y;
    this.world.weatherUniforms.uUpperWaterY.value = this.world.upperWaterMesh.position.y;

    // Emit realistic 3D water splashes strictly centered on each active turbine's plunge point (x = tx, z = +2.3)
    const splashStep = this.graphics.realisticMode ? 2 : 5;
    if (this.frameCount % splashStep === 0) {
      const dropBatch = this.graphics.realisticMode ? 4 : 1;
      for (let i = 0; i < this.world.turbineXs.length; i++) {
        const tb = this.turbines[i];
        if (tb?.active && tb.health > 20) {
          this.emitSplash(
            this.world.turbineXs[i],
            this.floodSurgeY + 0.28,
            2.25,
            dropBatch,
            2.6,
            (this.graphics.realisticMode ? 6.2 : 4.4) * (0.75 + 0.3 * this.headFactor),
            0.75,
            3.2 * this.headFactor
          );
        }
      }
    }
    if ((this.valvesOpen || this.mainValvesOpen) && this.frameCount % (this.graphics.realisticMode ? 1 : 2) === 0) {
      this.emitSplash(49, this.floodSurgeY + 0.3, 6.5, this.graphics.realisticMode ? 8 : 4, 7.5, 9.0);
      this.emitSplash(59, this.floodSurgeY + 0.3, 6.5, this.graphics.realisticMode ? 8 : 4, 7.5, 9.0);
    }
    if ((this.breachActive || this.damIntegrity < 75) && this.frameCount % 2 === 0) {
      this.emitSplash(-15, this.floodSurgeY + 0.3, 4.0, this.graphics.realisticMode ? 9 : 5, 8.5, 10.0);
    }
    if (this.graphics.realisticMode && this.graphics.rainEnabled && this.frameCount % 2 === 0) {
      this.emitSplash(
        this.playerPos.x + (Math.random() - 0.5) * 32,
        this.playerPos.y > 4 ? 8.15 : this.floodSurgeY + 0.18,
        this.playerPos.z + (Math.random() - 0.5) * 32,
        4,
        2.6,
        3.6
      );
    }

    // Subtle breathing motion on turbine & spillway mist spray (hidden when turbine OFF!)
    for (let i = 0; i < this.world.mistSprites.length; i++) {
      const sp = this.world.mistSprites[i];
      if (i < 5) {
        sp.visible = Boolean(this.turbines[i]?.active);
        if (!sp.visible) continue;
      }
      sp.position.y = this.floodSurgeY + (i === 5 ? 3.0 : 2.3) + Math.sin(elapsed * 1.4 + i) * 0.25;
      const baseOp = this.graphics.realisticMode ? 0.36 : 0.14;
      (sp.material as THREE.SpriteMaterial).opacity = baseOp + Math.sin(elapsed * 2.0 + i * 0.8) * 0.04;
    }

    // Gentle canyon valley mist drift
    for (let v = 0; v < this.world.valleyMistSprites.length; v++) {
      const vm = this.world.valleyMistSprites[v];
      const baseOp = this.graphics.timeOfDay === 'storm' ? 0.2 : 0.13;
      (vm.material as THREE.SpriteMaterial).opacity = baseOp + Math.sin(elapsed * 0.5 + v * 1.3) * 0.035;
    }

    // Update Zero-GC Water Splash InstancedMesh
    let anySplashDirty = false;
    const minDropY = this.floodSurgeY - 0.5;
    for (let i = 0; i < this.splashDrops.length; i++) {
      const d = this.splashDrops[i];
      if (!d.active) continue;
      anySplashDirty = true;
      d.life -= dt;
      d.vel.y -= 18 * dt;
      d.pos.addScaledVector(d.vel, dt);
      if (d.life <= 0 || d.pos.y < minDropY) {
        d.active = false;
        this.splashDummy.scale.set(0, 0, 0);
      } else {
        const s = Math.min(this.graphics.realisticMode ? 1.35 : 1.0, d.life * 2.0);
        this.splashDummy.position.copy(d.pos);
        this.splashDummy.scale.set(s, s, s);
      }
      this.splashDummy.updateMatrix();
      this.splashInst.setMatrixAt(i, this.splashDummy.matrix);
    }
    if (anySplashDirty) {
      this.splashInst.instanceMatrix.needsUpdate = true;
    }

    // Gentle boat bobbing on waves (follows live downstream flood surge level)
    for (let idx = 0; idx < this.world.boats.length; idx++) {
      const boat = this.world.boats[idx];
      boat.position.y = this.floodSurgeY + 0.08 + Math.sin(elapsed * 2.2 + idx * 1.4) * 0.09;
      boat.rotation.z = Math.sin(elapsed * 1.8 + idx) * 0.03;
    }

    // Crane hook subtle wind sway & Watchtower Radar Dish Sweep
    this.world.craneHook.rotation.z = Math.sin(elapsed * 0.9) * 0.06;
    this.world.radarDish.rotation.y = elapsed * 0.85;

    // GPU-driven rain particle fall (0 CPU loop iterations)
    this.rainPoints.visible = this.graphics.rainEnabled;
    if (this.graphics.rainEnabled) {
      this.rainUniforms.uTime.value = elapsed;
      this.rainUniforms.uPlayerPos.value.copy(this.playerPos);
    }
  }

  private buildTelemetrySnapshot(): DamTelemetry {
    const activeLeaks = this.fractures.filter((f) => f.active).length;
    const status: DamTelemetry['status'] = this.breachActive
      ? 'BREACHED'
      : this.waterLevel >= this.criticalLevel - 22 || this.damIntegrity <= 20
      ? 'CRITICAL'
      : this.waterLevel >= this.criticalLevel - 65 ||
        this.turbines.some((t) => !t.active) ||
        activeLeaks >= 2
      ? 'UNSTABLE'
      : this.flowRate > 0.5
      ? 'RISING'
      : 'STABLE';

    const w = Math.round((this.container.clientWidth || window.innerWidth) * this.renderer.getPixelRatio());
    const h = Math.round((this.container.clientHeight || window.innerHeight) * this.renderer.getPixelRatio());

    return {
      waterLevel: this.waterLevel,
      safetyLevel: this.safetyLevel,
      criticalLevel: this.criticalLevel,
      flowRate: this.flowRate,
      energyQuota: this.energyQuota,
      quotaTimeLeft: this.quotaTimeLeft,
      nukeUsed: this.nukeUsed,
      selfDestructUsed: this.selfDestructUsed,
      valvesOpen: this.valvesOpen,
      mainValvesOpen: this.mainValvesOpen,
      spillwayGatesOpen: this.spillwayGatesOpen,
      generatorOnline: this.generatorOnline,
      alarmSystemOn: this.alarmSystemOn,
      totalPowerMW: this.turbines.reduce((sum, t) => sum + t.powerOutput, 0),
      waterPumpsOn: this.waterPumpsOn,
      ejectorValves: [...this.ejectorValves],
      damIntegrity: this.damIntegrity,
      activeLeaks,
      breachActive: this.breachActive,
      breachCountdown: Math.max(0, this.breachCountdown),
      evacuationActive: this.evacuationActive,
      evacBoats: this.evacBoatStates.map((b) => ({
        id: b.id,
        timer: Math.max(0, b.timer),
        state: b.state,
        passengers: b.passengers,
      })),
      boardedBoatId: this.boardedBoatId,
      disasterStage: this.disasterStage,
      reconstructionProgress: this.reconstructionProgress,
      survivedDisaster: this.survivedDisaster,
      status,
      turbines: this.turbines.map((t) => ({ ...t })),
      turrets: this.turrets.map((t) => ({ ...t })),
      points: this.points,
      health: this.health,
      maxHealth: this.maxHealth,
      ammo: this.ammo,
      reserveAmmo: this.reserveAmmo,
      role: this.role,
      equippedTool: this.equippedTool,
      inventory: [...this.inventory],
      unlockedRoles: [...this.unlockedRoles],
      ownedPasses: [...this.ownedPasses],
      activeAlert: this.activeAlert,
      roleMissionText: this.roleMissionText,
      interactPrompt: this.findNearestInteractive(),
      fps: this.fps,
      renderScale: this.renderScale,
      renderResolution: `${w}×${h}`,
      locationName: this.world.getLocationName(this.playerPos.x, this.playerPos.y, this.playerPos.z),
      isPointerLocked: this.pointerLocked,
      cameraMode: this.cameraMode,
      shieldActive: this.equippedTool === 'shield',
      flashlightOn: this.flashlightOn,
      jetpackFuel: this.jetpackFuel,
      isSwimming: this.isSwimming,
      downedInWater: this.downedInWaterTimer > 0,
      tabletValveCooldown: this.tabletValveCooldown,
      tabletTurbineCooldown: this.tabletTurbineCooldown,
      tabletTurretCooldown: this.tabletTurretCooldown,
      adminStrikeCooldown: this.adminStrikeCooldown,
    };
  }

  private emitTelemetry(): void {
    this.onTelemetry(this.buildTelemetrySnapshot());
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    for (const group of this.spillwayJetGroups) {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); const mat = obj.material; if (Array.isArray(mat)) mat.forEach(m => m.dispose()); else mat.dispose(); }
      });
      this.scene.remove(group);
    }
    this.spillwayJetGroups.length = 0;
    for (const group of this.ejectorJetGroups) {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          materials.forEach((m) => m.dispose());
        }
      });
      this.scene.remove(group);
    }
    this.ejectorJetGroups.length = 0;
    for (const group of this.turbineFlowVisuals) {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); const m = obj.material; if (Array.isArray(m)) m.forEach(v => v.dispose()); else m.dispose(); }
      });
      this.scene.remove(group);
    }
    this.turbineFlowVisuals.length = 0;
    this.ejectorJetMaterials.length = 0;
    this.sound.dispose();
    this.texLib.dispose();
    this.monitors.dispose();
    this.boltGeo.dispose();
    this.rocketGeo.dispose();
    this.playerBoltMat.dispose();
    this.raiderBoltMat.dispose();
    this.securityBoltMat.dispose();
    this.rocketMat.dispose();
    if (this.splashInst) {
      this.splashInst.geometry.dispose();
      (this.splashInst.material as THREE.Material).dispose();
    }
    this.shatterChunks.forEach((ch) => {
      ch.mesh.geometry.dispose();
      (ch.mesh.material as THREE.Material).dispose();
    });
    this.envScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    this.pmremGenerator.dispose();
    if (this.envRT) this.envRT.dispose();
    if (this.cubeRT) this.cubeRT.dispose();
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
