import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import {
  CameraMode,
  CinematicEventKind,
  CinematicPreference,
  DAM_SPAWN_COORDS,
  DamSpawnTarget,
  DamTelemetry,
  DeathClassificationTelemetry,
  DifficultyMode,
  DisasterType,
  EvacBoatTelemetry,
  GameModeId,
  getModFractionSpawn,
  GraphicsSettings,
  InteractPrompt,
  RadioMessage,
  ROLE_CONFIG,
  SHOP_ITEMS,
  SpillwayInspectionMode,
  StructuralSectionId,
  TeamRole,
  TimeOfDay,
  ToolId,
  TurbineState,
  TurretState,
  VehicleFleetItem,
  VehicleType,
  VisualizationMode,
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
import { HydroSimulation } from './hydroSimulation';
import { DisasterCallbacks, DisasterDirector } from './disasterDirector';
import {
  LAKE_MORNING_GLORY_PLUNGE_POS,
  MORNING_GLORY_CENTER_X,
  MORNING_GLORY_CENTER_Z,
  MORNING_GLORY_PLUNGE_POS,
  SpillwayConduitDescriptor,
  updateMorningGlorySpillway,
} from './morningGlorySpillway';
import { StructuralHealthManager } from './structuralHealth';
import { EvaluablePlayer, ImpactDamageManager, ImpactEvent, PlayerImpactResult } from './ImpactDamageManager';
import { DamReconstructionManager } from './DamReconstructionManager';
import { PlayerRespawnManager } from './PlayerRespawnManager';
import { BotManager } from './BotManager';
import { MultiplayerClient, RemotePlayerPacket } from './multiplayerClient';
import { loadCareerProfile, resetCareerProfile, saveCareerProfile } from './careerStorage';
import { CinematicDirector, CINEMATIC_EVENT_CATALOG } from './CinematicDirector';
import { ManualDestructionController } from './manualDestruction';
import {
  animateCharacterRig,
  CharacterRig,
  createCharacterRig,
} from './entities';
import { SoundEngine } from './audio';
import {
  SecondaryReservoirEcosystem,
  UnderwaterEcoMetrics,
  UnderwaterEcosystem,
} from './UnderwaterEcosystem';
import { WeatherStepOutput, WeatherSystemManager } from './WeatherSystemManager';
import { updateCompositeDamFeatures } from './compositeDamFeatures';
import { updateLargeDamWaterSystem } from './largeDamWaterSystem';
import {
  PrimaryHazardDirector,
  PrimaryHazardEffect,
  PrimaryReservoirEcosystem,
} from './primaryReservoirHazards';
import {
  OCEAN_HABITATS,
  PRIMARY_RESERVOIR_HAZARDS,
} from './marineCatalog';
import {
  OceanEcosystem,
  OCEAN_WATER_SURFACE_Y,
  OCEAN_Z_MIN,
} from './oceanEcosystem';
import { OceanHabitatId } from './types';
import {
  computeAdaptive1080pPixelRatio,
  detectConstrainedMobileDevice,
  stepAdaptiveScale,
} from './adaptiveScaling';
import {
  ABYSSAL_SHAFT_CENTER,
  DEEP_LAKE_BOUNDS,
  PRIMORDIAL_EXPANSE_BOUNDS,
  getDeepLakeDepthProfile,
  getSubterraneanFloorAndBounds,
} from './deepLakeExpansion';
import { FortyCreatureEcosystemCoordinator } from './aquaticCreatureManagers';
import { TiamatPrimeManager, TiamatSimResult, TIAMAT_WORLD_TO_LORE_SCALE } from './tiamatPrime';
import { AetherChernobogManager, ChernobogSimResult } from './aetherChernobog';
import { VoraxisManager, VoraxisSimResult } from './voraxisTitan';
import type { VoraxisAbilityId } from './types';
import {
  clearAquaticEcosystemSave,
  loadAquaticEcosystemState,
  saveAquaticEcosystemState,
} from './aquaticSaveStorage';
import type { VisionCreatureBlip } from './types';
import { validateAndApplyRelocation } from './buildingRelocation';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();
const _v6 = new THREE.Vector3();
const _conduitSamplePt = new THREE.Vector3();
const _conduitSampleTan = new THREE.Vector3();
const _conduitRad = new THREE.Vector3();
const _conduitMoveVec = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _camFwdScratch = new THREE.Vector3();
const _casingRightScratch = new THREE.Vector3();
const MAX_TRACERS = 48;
const MAX_CASINGS = 64;
const MAX_SPARKS = 160;

const RayTraceGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.24 },
    uContrast: { value: 1.08 },
    uRealistic: { value: 0.0 },
    uTexel: { value: new THREE.Vector2(1 / 1920, 1 / 1080) },
    uSubmerged: { value: 0.0 },
    uSubDepth: { value: 0.0 },
    uTurbidity: { value: 0.0 },
    uTime: { value: 0.0 },
    uVisionMode: { value: 0.0 },
    uInfrasoundPulse: { value: 0.0 },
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
    uniform float uSubmerged;
    uniform float uSubDepth;
    uniform float uTurbidity;
    uniform float uTime;
    uniform float uVisionMode;
    uniform float uInfrasoundPulse;
    varying vec2 vUv;
    vec3 acesFilmic(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }
    void main() {
      vec2 uv = vUv;
      if (uSubmerged > 0.01) {
        float amp = 0.0024 * uSubmerged;
        uv.x += sin(uv.y * 18.0 + uTime * 2.7) * amp;
        uv.y += cos(uv.x * 14.0 + uTime * 2.1) * amp;
        uv = clamp(uv, vec2(0.002), vec2(0.998));
      }
      if (uInfrasoundPulse > 0.01) {
        float pulseWave = sin(length(uv - vec2(0.5)) * 28.0 - uTime * 16.0) * 0.0022 * uInfrasoundPulse;
        uv = clamp(uv + vec2(pulseWave, pulseWave * 0.65), vec2(0.002), vec2(0.998));
      }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (uSubmerged > 0.01) {
        // Subtle optical dispersion near peripheral lens edge when submerged
        float edgeDisp = length(uv - vec2(0.5)) * 0.0032 * uSubmerged;
        float rDisp = texture2D(tDiffuse, clamp(uv + vec2(edgeDisp, 0.0), vec2(0.002), vec2(0.998))).r;
        float bDisp = texture2D(tDiffuse, clamp(uv - vec2(edgeDisp, 0.0), vec2(0.002), vec2(0.998))).b;
        c.r = mix(c.r, rDisp, 0.55);
        c.b = mix(c.b, bDisp, 0.55);
      }
      if (uRealistic > 0.5) {
        // High-precision multi-tap micro-contrast & pore detail pass
        vec3 n = texture2D(tDiffuse, uv + vec2(0.0, uTexel.y)).rgb;
        vec3 s = texture2D(tDiffuse, uv - vec2(0.0, uTexel.y)).rgb;
        vec3 e = texture2D(tDiffuse, uv + vec2(uTexel.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, uv - vec2(uTexel.x, 0.0)).rgb;
        vec3 blur = (n + s + e + w) * 0.25;
        c = clamp(c + (c - blur) * 0.62, 0.0, 1.3);
        c = mix(c, acesFilmic(c * 1.15), 0.48);
      }
      if (uSubmerged > 0.01) {
        // Beer-Lambert underwater red-channel absorption + cyan/murky scatter + gentle caustic shimmer
        vec3 absorb = exp(-vec3(0.115, 0.034, 0.016) * clamp(uSubDepth, 0.5, 24.0) * 0.42);
        c *= mix(vec3(1.0), absorb, uSubmerged * (0.88 - uVisionMode * 0.45));
        float caustShim = pow(0.5 + 0.5 * sin(uv.x * 22.0 + uTime * 2.1 + sin(uv.y * 16.0 - uTime * 1.6)), 3.0);
        c += vec3(0.05, 0.24, 0.28) * caustShim * uSubmerged * (1.0 - uTurbidity * 0.7) * 0.22;
        vec3 waterTint = mix(vec3(0.04, 0.30, 0.42), vec3(0.12, 0.28, 0.22), uTurbidity);
        c = mix(c, waterTint, uSubmerged * (0.14 + uTurbidity * 0.18) * (1.0 - uVisionMode * 0.55));
      }
      if (uVisionMode > 0.01) {
        // Bio-Sonar Vision amplification: enhances abyssal silhouettes, adds subtle cyan/violet sonar scanline
        float scan = 0.5 + 0.5 * sin(uv.y * 210.0 - uTime * 6.0);
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        vec3 sonarTint = mix(vec3(0.04, 0.22, 0.32), vec3(0.12, 0.85, 0.96), smoothstep(0.08, 0.58, lum));
        c = mix(c, sonarTint * (0.88 + scan * 0.12) + c * 0.48, uVisionMode * 0.52);
      }
      c = (c - 0.5) * uContrast + 0.5;
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(luma), c, 1.0 + uRealistic * 0.24);
      float d = distance(vUv, vec2(0.5));
      c *= smoothstep(1.0, 1.0 - (uVignette + uSubmerged * 0.14), d);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }
  `,
};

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
  minY: number;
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
  mesh: THREE.Group;
  coreMesh: THREE.Mesh;
  trailMesh: THREE.Mesh;
  finsGroup: THREE.Group;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
  fromPlayer: boolean;
  fromRaider: boolean;
  damage: number;
  isRocket: boolean;
}

interface ShellCasingDrop {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

interface SparkDrop {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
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
  private isMobileDevice: boolean;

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
  private underwaterEco: UnderwaterEcosystem;
  private primaryEco: PrimaryReservoirEcosystem;
  private primaryHazardDirector: PrimaryHazardDirector;
  private secondaryEco: SecondaryReservoirEcosystem;
  private oceanEco: OceanEcosystem;
  private fortyCreatures: FortyCreatureEcosystemCoordinator;
  private tiamatPrime!: TiamatPrimeManager;
  private aetherChernobog!: AetherChernobogManager;
  private voraxis!: VoraxisManager;
  private lastVoraxisResult: VoraxisSimResult = {
    discovered: false,
    awakened: false,
    behaviorState: 'DORMANT',
    realm: 'land',
    activeAbilityIds: [],
    triggeredSounds: [],
    drainChernobogNow: false,
    cameraShake: 0,
    pushVector: { x: 0, y: 0, z: 0 },
    playerDamageDelta: 0,
    activeAlert: null,
  };
  private lastChernobogResult: ChernobogSimResult = {
    discovered: false,
    behaviorState: 'HADAL_DORMANCY',
    awakened: false,
    barrierActive: false,
    beamFiring: false,
    cherenkovOutputPct: 14,
    scaleFactor: 1.0,
    activeAlert: null,
  };
  private tiamatAcousticBoost = false;
  private tiamatAudioCooldown = 0;
  private lastTiamatResult: TiamatSimResult = {
    behaviorState: 'ABYSSAL_DORMANCY',
    heartRateBpm: 0.25,
    seismicPulseHz: 4.4,
    pulseActive: false,
    turbineIrritationPct: 8,
    exclusionBreached: false,
    exclusionDistanceLoreM: 380,
    intakeStrikeDelta: 0,
    displacementWaveCm: 0,
    shaderDistortion: 0,
    activeAlert: null,
  };
  private aquaticVisionMode = false;
  private visionBlipsScratch: VisionCreatureBlip[] = [];
  private visionModeBlend = 0;
  private lastAquaticSaveIso: string | null = null;
  private lastAquaticSaveElapsed = 0;
  private lastCreatureVocalElapsed = -99;
  private currentPlayerMoveSpeed = 0;
  private oceanExpeditionActive = false;
  private inConduitPipe: SpillwayConduitDescriptor | null = null;
  private conduitTravelDir: 1 | -1 = 1;
  private conduitPortalCooldown = 0;
  private lastConduitNotifySec = -999;
  private lastHazardBeepSec = -999;
  private lastPrimaryHazardResult: PrimaryHazardEffect = {
    currentPush: new THREE.Vector3(),
    healthDamagePerSec: 0,
    oxygenDrainMultiplier: 1.0,
    visibilityOverrideM: null,
    activeAlerts: [],
    mostUrgentWarning: null,
    newlyTriggeredSound: null,
  };
  private weatherManager = new WeatherSystemManager();
  private weatherState: WeatherStepOutput = {
    condition: 'overcast',
    effectiveTimeOfDay: 'dusk',
    effectiveRainEnabled: true,
    rainIntensity: 0.45,
    fogDensity: 0.0034,
    cloudCover: 0.54,
    windSpeedMs: 6.0,
    lightningFrequency: 0,
    autoTriggeredCritical: false,
    telemetry: {
      condition: 'overcast',
      rainIntensityPct: 45,
      fogDensity: 0.0034,
      windSpeedMs: 6.0,
      stormActive: false,
      autoTriggeredCritical: false,
    },
  };
  private lastAppliedEffectiveTod: TimeOfDay = 'dusk';
  private ecoMetrics: UnderwaterEcoMetrics = {
    activeFishCount: 420,
    simulatedPopulation: 1_000_000,
    speciesCount: 54,
    fishNearIntakes: 0,
    averageSuctionStress: 0,
    reefBioState: {
      luminancePct: 68,
      pulseHz: 1.2,
      hueShift: 0.2,
      pressureNormalized: 0.4,
      turbidityNormalized: 0.04,
      statusLabel: 'NOMINAL BIO-GLOW',
    },
    primaryReservoir: {
      temperatureC: 13.4,
      dissolvedOxygenMgL: 9.2,
      turbidityNtu: 1.1,
      clarityM: 19.2,
      depthM: 19.5,
      currentSpeedMs: 0.28,
      sedimentMgL: 3.4,
      nutrientsMgL: 0.78,
      algaeConcMgL: 1.25,
      waterQualityIdx: 94,
      habitatHealthPct: 97,
      fishPopulation: 500_000,
      juvenileFishPop: 185_000,
      adultFishPop: 315_000,
      crocodilianCount: 4,
      turtleCount: 18,
    },
    secondaryReservoir: {
      temperatureC: 16.4,
      dissolvedOxygenMgL: 8.4,
      turbidityNtu: 1.9,
      clarityM: 15.6,
      depthM: 34.0,
      currentSpeedMs: 0.52,
      sedimentMgL: 5.2,
      nutrientsMgL: 1.22,
      algaeConcMgL: 2.1,
      waterQualityIdx: 88,
      habitatHealthPct: 93,
      fishPopulation: 500_000,
      juvenileFishPop: 170_000,
      adultFishPop: 330_000,
      crocodilianCount: 4,
      turtleCount: 18,
    },
    foodWeb: {
      phytoplanktonIdx: 0.75,
      zooplanktonIdx: 0.7,
      detritusIdx: 0.51,
      benthicInvertebratesIdx: 0.81,
      forageFishPop: 560_000,
      herbivoreFishPop: 170_000,
      omnivoreFishPop: 210_000,
      predatorFishPop: 60_000,
      foodWebBalancePct: 95,
    },
  };
  private cameraSubmergeBlend = 0;
  private reefOverpressureCineCooldown = 0;
  private readonly _underwaterFogColor = new THREE.Color('#0a3b52');
  private readonly _turbidFogColor = new THREE.Color('#1d4438');
  private readonly _tmpSubFogColor = new THREE.Color();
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
  private interiorPointLights: THREE.PointLight[] = [];
  private relocateFeedback: string | null = null;

  private boltCoreGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.68, 6);
  private boltTrailGeo = new THREE.CylinderGeometry(0.015, 0.065, 1.85, 6);
  private rocketBodyGeo = new THREE.CylinderGeometry(0.07, 0.095, 0.62, 8);
  private rocketFinGeo = new THREE.BoxGeometry(0.24, 0.02, 0.14);
  private playerBoltMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  private playerTrailMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  private securityBoltMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  private securityTrailMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  private rocketMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  private rocketFinMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });

  private shatterChunks: ShatterChunk[] = [];
  private splashInst!: THREE.InstancedMesh;
  private splashDrops: SplashDrop[] = [];
  private splashDummy = new THREE.Object3D();
  private casingInst!: THREE.InstancedMesh;
  private casings: ShellCasingDrop[] = [];
  private casingDummy = new THREE.Object3D();
  private sparkInst!: THREE.InstancedMesh;
  private sparks: SparkDrop[] = [];
  private sparkDummy = new THREE.Object3D();

  public sound = new SoundEngine();

  // Player State
  private playerRig: CharacterRig;
  private fpWeaponGroup!: THREE.Group;
  private fpWeaponRecoilGroup!: THREE.Group;
  private fpMagMesh!: THREE.Mesh;
  private fpBarrelMesh!: THREE.Mesh;
  private fpMinigunRotor!: THREE.Group;
  private fpRpgTip!: THREE.Mesh;
  private fpMuzzleFlash!: THREE.Mesh;
  private fpMuzzleLight!: THREE.PointLight;
  private playerPos = new THREE.Vector3(24, 8.0, 6);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI;
  private cameraYaw = 0;
  private cameraPitch = 0.22;
  private cameraMode: CameraMode = 'third_person';
  private onGround = true;
  private swingTimer = 0;
  private fireCooldown = 0;
  private weaponRecoil = 0;
  private minigunSpinRatio = 0;
  private minigunRotorAngle = 0;
  private muzzleFlashTimer = 0;
  private reloadTimer = 0;
  private reloadDuration = 0;
  private reloadTargetTool: ToolId | null = null;
  private isAiming = false;
  private isFiring = false;
  private jetpackFuel = 100;
  private flashlightOn = false;
  private isSwimming = false;
  private touchDiveActive = false;
  private verticalControlUp = false;
  private verticalControlDown = false;
  private downedInWaterTimer = 0;

  // Input State
  private keys: Record<string, boolean> = {};
  private touchMove = new THREE.Vector2(0, 0);
  private pointerLocked = false;

  private hydro = new HydroSimulation();
  private disasterDirector = new DisasterDirector();
  private structural = new StructuralHealthManager();
  private impactManager = new ImpactDamageManager();
  private reconstructionManager = new DamReconstructionManager({
    autoActivateOnDamage: false,
    crackAutoActivateDelaySec: 4.5,
    crackRepairDurationSec: 3.5,
    partialBreakDurationSec: 4.5,
    collapseDurationSec: 6.2,
  });
  private respawnManager = new PlayerRespawnManager();
  private cinematicDirector = new CinematicDirector();
  private pipCamera!: THREE.PerspectiveCamera;
  private pipCamPos = new THREE.Vector3();
  private pipCamLook = new THREE.Vector3();
  private lastUniqueDeath: DeathClassificationTelemetry | null = null;
  private manualWheelAnimTimers: [number, number] = [0, 0];

  // Game Mode, Visualization & Emergency Systems (Parts 13-23)
  private gameMode: GameModeId = 'free_operation';
  private visualizationMode: VisualizationMode = 'normal';
  private spillwayInspectionMode: SpillwayInspectionMode = 'off';
  private activeCctvId: number | null = null;
  private sirenActive = false;
  private nextSirenPulse = 0;
  private lockdownGatesClosed = false;
  private shelterDoorOpen = false;
  private lastAnnouncement = 'Twin-Dam Hydro Operations running at nominal capacity.';
  private radioFeed: RadioMessage[] = [
    { id: 1, timeSec: 0, sender: 'AEGIS-CORE', channel: 'OPS', text: 'Autonomous SCADA telemetry online across Primary & Secondary Dams.' },
    { id: 2, timeSec: 2, sender: 'SEC-GATE', channel: 'SEC', text: 'Approach perimeter sensors online and CCTV cameras active.' },
  ];
  private nextRadioId = 3;
  private oxygenPct = 100;
  private samplesCollected = 0;
  private lastSampleTurbidityNtu = 1.4;
  private craneManualAngle = 0;
  private craneSweepTimer = 0;

  // Two-Dam Player Expansion & Fleet State
  private inVehicle = false;
  private activeVehicle: VehicleType | null = null;
  private atvPos = new THREE.Vector3(34, 8.0, -2);
  private atvYaw = Math.PI;
  private vehicleStates: Record<VehicleType, { pos: THREE.Vector3; yaw: number; speedKmh: number }> = {
    atv: { pos: new THREE.Vector3(34, 8.0, -2), yaw: Math.PI, speedKmh: 0 },
    truck: { pos: new THREE.Vector3(85, 8.0, 17), yaw: -Math.PI / 2, speedKmh: 0 },
    forklift: { pos: new THREE.Vector3(85, 8.0, 27), yaw: -Math.PI / 2, speedKmh: 0 },
    excavator: { pos: new THREE.Vector3(59, 74.5, -334), yaw: Math.PI, speedKmh: 0 },
    helicopter: { pos: new THREE.Vector3(104, 8.0, -18), yaw: Math.PI, speedKmh: 0 },
    submarine: { pos: new THREE.Vector3(-52, 57.2, -68), yaw: 0, speedKmh: 0 },
    submarine_deep: { pos: new THREE.Vector3(-18, 96.5, -456), yaw: Math.PI, speedKmh: 0 },
    submarine_secondary: { pos: new THREE.Vector3(-34, -1.6, 74), yaw: 0, speedKmh: 0 },
    boat: { pos: new THREE.Vector3(-36, 0.15, 12), yaw: Math.PI, speedKmh: 0 },
    boat_primary: { pos: new THREE.Vector3(-59, 58.15, -228), yaw: 0, speedKmh: 0 },
    boat_deep_lake: { pos: new THREE.Vector3(-34, 98.15, -451), yaw: Math.PI, speedKmh: 0 },
    boat_ocean: { pos: new THREE.Vector3(5.8, -1.85, 504), yaw: 0, speedKmh: 0 },
  };
  private boatDynamics: Record<
    'boat' | 'boat_primary' | 'boat_deep_lake' | 'boat_ocean',
    { speedMs: number; rollRad: number; pitchRad: number }
  > = {
    boat: { speedMs: 0, rollRad: 0, pitchRad: 0 },
    boat_primary: { speedMs: 0, rollRad: 0, pitchRad: 0 },
    boat_deep_lake: { speedMs: 0, rollRad: 0, pitchRad: 0 },
    boat_ocean: { speedMs: 0, rollRad: 0, pitchRad: 0 },
  };
  private onLadder = false;
  private aircraftProgress = 0; // 0 = hidden, 0..1 = crashing, >1 = crashed
  private rovDeployed = false;
  private rovPiloting = false;
  private rovPos = new THREE.Vector3(-48, 52, -55);
  private rovYaw = Math.PI;
  private rovBattery = 100;
  private rovLightsOn = true;
  private rovSonarTimer = 0;

  private botManager!: BotManager;
  private mpClient!: MultiplayerClient;
  private mpConnected = false;
  private mpRoomId = 'DAM-ALPHA';
  private mpPlayerId = 'local';
  private mpPeerCount = 0;
  private isRemoteUpdate = false;
  private lastMpMoveSent = 0;
  private remoteRigs = new Map<
    string,
    {
      rig: CharacterRig;
      curPos: THREE.Vector3;
      targetPos: THREE.Vector3;
      targetYaw: number;
      packet: RemotePlayerPacket;
    }
  >();

  // Grapple Hook, Canyon Zipline, Helicopter Rescue Ops & SCADA Hack
  private grappleActive = false;
  private grappleTarget = new THREE.Vector3();
  private grappleLine!: THREE.Line;
  private grappleLinePositions = new Float32Array(6);
  private grappleHookMesh!: THREE.Mesh;
  private onZipline = false;
  private ziplineDirToOutpost = true;
  private ziplineProgress = 0;
  private heliWinchActive = false;
  private heliWinchLine!: THREE.Line;
  private heliWinchPositions = new Float32Array(6);
  private heliFireDropCooldown = 0;
  private heliRescuedCount = 0;
  private scadaHackActive = false;
  private scadaHackRemaining = 0;
  private scadaHackLocation = 'Main Control Room';
  private scadaHackCooldown = 0;
  private scadaGatesJammedRemaining = 0;

  // Game & Dam State (Career persisted)
  private careerProfile = loadCareerProfile();
  private role: TeamRole = 'engineer';
  private selectedSpawnDam: DamSpawnTarget = 'dam2';
  private unlockedRoles: TeamRole[] = [...this.careerProfile.unlockedRoles];
  private ownedPasses: ToolId[] = [...this.careerProfile.ownedPasses];
  private inventory: ToolId[] = ['wrench', 'extinguisher', 'builder', 'grapple', 'scuba', 'tablet', 'rov_ctrl'];
  private equippedTool: ToolId = 'wrench';
  private points = this.careerProfile.points;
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
  private baseSunOffset = new THREE.Vector3(55, 88, 62);
  private sunFocus = new THREE.Vector3(0, 12, -10);
  private baseSkyTop = new THREE.Color('#0c2142');
  private baseSkyHorizon = new THREE.Color('#375a82');
  private baseFogColor = new THREE.Color('#28415e');
  private readonly _flashColor = new THREE.Color('#dbeafe');
  private headFactor = 1.0;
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
  private snapCameraNextFrame = true;
  private introElapsed = 0;
  private evacuationActive = false;
  private manualDestruction = new ManualDestructionController();
  private disasterStage: DamTelemetry['disasterStage'] = 'normal';
  private disasterTimer = 0;
  private breakElapsed = 0;
  private seismicShake = 0;
  private floodSurgeY = 0;
  private reconstructionProgress = 0;
  private reconstructionPhaseLabel = 'IDLE';
  private survivedDisaster = false;
  private playerImpactedByBreak = false;
  private peripheralWaveHitApplied = false;
  private breakEventSeq = 0;
  private impactStatusText: string | null = null;
  private boardedBoatId: number | null = null;
  private evacBoatStates: EvacBoatRuntime[] = [-60, -48, -36, -24].map((berthX, idx) => ({
    id: idx + 1,
    state: 'hidden',
    pos: new THREE.Vector3(berthX, 0.15, 48),
    berthX,
    arriveDelay: 0,
    timer: 6.0,
    lastDrawnSec: -1,
    yaw: Math.PI,
    passengers: 0,
  }));

  private turbines: TurbineState[] = Array.from({ length: 5 }, (_, i) => ({
    id: i + 1,
    health: 100,
    active: true,
    underAttack: false,
    powerOutput: 38,
    rpm: 310,
    flowM3s: 9.8,
    status: 'RUNNING',
    rpmRatio: 1,
    flowRatio: 1,
    effectIntensity: 1,
    jammed: false,
  }));

  private turrets: TurretState[] = [];
  private tracerPool: TracerBolt[] = [];

  private activeAlert: string | null = null;
  private alertTimer = 0;
  private roleMissionText: string | null = ROLE_CONFIG.engineer.missionBanner;
  private missionTimer = 6.0;

  // Graphics & Adaptive Resolution
  private graphics: GraphicsSettings;
  private renderScale = 1.0;
  private lastAppliedDpr = 0;
  private frameTimeEma = 16.6;
  private fps = 60;
  private lastUiEmit = 0;
  private lastMonitorUpdate = -1;
  private latestTelemetry: DamTelemetry | null = null;
  private _weatherDisastersScratch: Array<{ type: DisasterType; stage: string; severity: number }> = [];
  private _ecoDisasterTypesScratch: DisasterType[] = [];
  private contextLost = false;
  private postProcessFailed = false;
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
    this.isMobileDevice = detectConstrainedMobileDevice();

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
      antialias: !this.isSoftwareGl && !this.isMobileDevice && this.graphics.preset !== 'mobile_60fps',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphics.shadowsEnabled;
    this.renderer.shadowMap.type =
      this.graphics.preset === 'pc_ultra_rt' && !this.isMobileDevice
        ? THREE.PCFSoftShadowMap
        : THREE.PCFShadowMap;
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
      4800
    );
    this.pipCamera = new THREE.PerspectiveCamera(56, 16 / 9, 0.5, 4800);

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

    // Dynamic CubeCamera for PC Ray-Traced Reflections (reduced on constrained mobile GPUs)
    const maxTex = this.renderer.capabilities.maxTextureSize || 2048;
    if (!this.isSoftwareGl && (!this.isMobileDevice || maxTex >= 4096)) {
      const cubeRes = this.isMobileDevice ? 128 : 256;
      this.cubeRT = new THREE.WebGLCubeRenderTarget(cubeRes, {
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
    const initShadowRes =
      !this.isMobileDevice && (this.graphics.preset === 'pc_ultra_rt' || this.graphics.realisticMode)
        ? Math.min(2048, maxTex)
        : Math.min(1024, maxTex);
    this.sunLight.shadow.mapSize.set(initShadowRes, initShadowRes);
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.sunLight.target.position.copy(this.sunFocus);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xf8fafc, 0, 22, 1.5);
      this.scene.add(pl);
      this.interiorPointLights.push(pl);
    }

    // Procedural Textures, Shaders, and Full Dam Complex
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const highDetailTex =
      !this.isSoftwareGl &&
      !this.isMobileDevice &&
      this.graphics.preset !== 'mobile_60fps' &&
      maxTex >= 2048;
    this.texLib = new TextureLibrary(maxAniso, highDetailTex);
    this.monitors = new MonitorScreenRenderer(Math.min(highDetailTex ? 8 : 4, maxAniso));

    const sky = createSkyDomeMaterial();
    this.skyUniforms = sky.uniforms;
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1280, 24, 16), sky.material);
    this.scene.add(skyDome);

    const water = createReservoirWaterMaterial();
    this.waterUniforms = water.uniforms;
    const puddle = createRealisticPuddleMaterial();
    this.puddleUniforms = puddle.uniforms;
    if (this.cubeRT) {
      this.waterUniforms.uHasEnvMap.value = 1.0;
      this.waterUniforms.uEnvMap.value = this.cubeRT.texture;
      this.puddleUniforms.uHasEnvMap.value = 1.0;
      this.puddleUniforms.uEnvMap.value = this.cubeRT.texture;
    } else {
      this.waterUniforms.uHasEnvMap.value = 0.0;
      this.puddleUniforms.uHasEnvMap.value = 0.0;
    }

    this.world = buildDamWorld(this.scene, this.texLib, this.monitors, water.material, puddle.material);
    this.underwaterEco = new UnderwaterEcosystem(this.scene, this.world.getTerrainHeight, this.texLib);
    this.primaryEco = new PrimaryReservoirEcosystem(this.scene, this.world.getTerrainHeight);
    this.primaryHazardDirector = new PrimaryHazardDirector(this.scene);
    this.secondaryEco = new SecondaryReservoirEcosystem(this.scene, this.world.getTerrainHeight);
    this.oceanEco = new OceanEcosystem(this.scene, this.cubeRT?.texture ?? null);
    this.fortyCreatures = new FortyCreatureEcosystemCoordinator(this.scene, this.world.getTerrainHeight);
    const savedAquatic = loadAquaticEcosystemState();
    if (savedAquatic) {
      this.fortyCreatures.restore(savedAquatic);
      this.lastAquaticSaveIso = savedAquatic.savedAtIso;
    }
    this.tiamatPrime = new TiamatPrimeManager(this.scene, this.world.getTerrainHeight);
    this.aetherChernobog = new AetherChernobogManager(this.scene);
    this.voraxis = new VoraxisManager(this.scene);
    this.world.puddleGroup.visible = this.graphics.realisticMode;
    this.world.expansion.primaryPuddleGroup.visible = this.graphics.realisticMode;
    this.turrets = this.world.turrets.map((t, i) => ({
      id: t.id,
      label: `Defense Turret ${i + 1}`,
      health: 100,
      active: true,
      x: t.position.x,
      y: t.position.y,
      z: t.position.z,
    }));

    // Player Rig + Helmet Flashlight + First-Person Animated Viewmodel
    this.playerRig = createCharacterRig(this.role);
    this.scene.add(this.playerRig.root);
    this.scene.add(this.camera);
    this.initFpViewmodel();
    this.flashlight = new THREE.SpotLight(0xfef9c3, 0, 52, Math.PI / 6, 0.4, 1.4);
    this.flashlight.position.set(0, 1.9, 0.2);
    this.flashlight.target.position.set(0, 1.4, 8);
    this.playerRig.root.add(this.flashlight);
    this.playerRig.root.add(this.flashlight.target);

    // Rain Particles
    this.rainPoints = this.createRainSystem();
    this.scene.add(this.rainPoints);

    // Pre-allocate Zero-GC Water Splash, Brass Casing & Spark/Cavitation Pools
    this.initSplashSystem();
    this.initWeaponParticlePools();

    // Pre-allocate Zero-GC Player Shatter-Into-Pieces Pool (8 chunks)
    this.initShatterPool();

    // Pre-allocate zero-GC Composite Tracer + Rocket Pool
    this.boltCoreGeo.rotateX(Math.PI / 2);
    this.boltTrailGeo.rotateX(Math.PI / 2);
    this.rocketBodyGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < MAX_TRACERS; i++) {
      const mesh = new THREE.Group();
      const coreMesh = new THREE.Mesh(this.boltCoreGeo, this.playerBoltMat);
      const trailMesh = new THREE.Mesh(this.boltTrailGeo, this.playerTrailMat);
      trailMesh.position.z = -1.15;
      const finsGroup = new THREE.Group();
      const finH = new THREE.Mesh(this.rocketFinGeo, this.rocketFinMat);
      finH.position.z = -0.25;
      const finV = new THREE.Mesh(this.rocketFinGeo, this.rocketFinMat);
      finV.rotation.z = Math.PI / 2;
      finV.position.z = -0.25;
      finsGroup.add(finH, finV);
      finsGroup.visible = false;
      mesh.add(coreMesh, trailMesh, finsGroup);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracerPool.push({
        mesh,
        coreMesh,
        trailMesh,
        finsGroup,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1.8,
        active: false,
        fromPlayer: false,
        fromRaider: false,
        damage: 0,
        isRocket: false,
      });
    }

    // Setup Post-Processing only when explicitly enabled
    this.rebuildPostProcessing();
    this.applyRealisticPbrMode(this.graphics.realisticMode);
    this.applyTimeOfDay(this.graphics.timeOfDay);

    // Pre-compile shaders & bake CubeCamera reflections once on real GPU (crash-safe)
    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Non-fatal driver precompile fallback
      }
    }

    // Initialize AI Squads (Raiders, Security Guards, Engineers)
    this.botManager = new BotManager(this.scene);

    // Pre-allocated Grapple Hook Tether & Helicopter Rescue Winch Lines (Zero-GC)
    const gLineGeo = new THREE.BufferGeometry();
    gLineGeo.setAttribute('position', new THREE.BufferAttribute(this.grappleLinePositions, 3));
    this.grappleLine = new THREE.Line(gLineGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
    this.grappleLine.frustumCulled = false;
    this.grappleLine.visible = false;
    this.scene.add(this.grappleLine);

    this.grappleHookMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    this.grappleHookMesh.visible = false;
    this.scene.add(this.grappleHookMesh);

    const wLineGeo = new THREE.BufferGeometry();
    wLineGeo.setAttribute('position', new THREE.BufferAttribute(this.heliWinchPositions, 3));
    this.heliWinchLine = new THREE.Line(wLineGeo, new THREE.LineBasicMaterial({ color: 0xfacc15 }));
    this.heliWinchLine.frustumCulled = false;
    this.heliWinchLine.visible = false;
    this.scene.add(this.heliWinchLine);

    // Initialize Real-Time Multiplayer WebSocket Client
    this.initMultiplayerClient();

    this.bindEvents();
    this.spawnPlayerForRole(this.role);
    this.tick();
  }

  private persistCareer(): void {
    this.careerProfile.points = this.points;
    this.careerProfile.unlockedRoles = [...this.unlockedRoles];
    this.careerProfile.ownedPasses = [...this.ownedPasses];
    saveCareerProfile(this.careerProfile);
  }

  private initMultiplayerClient(): void {
    this.mpClient = new MultiplayerClient({
      onStatusChange: (connected, roomId, playerId, peerCount) => {
        this.mpConnected = connected;
        this.mpRoomId = roomId;
        this.mpPlayerId = playerId;
        this.mpPeerCount = peerCount;
      },
      onRoomSync: (players, shared) => {
        // Clear stale rigs not in room
        const ids = new Set(players.map((p) => p.id));
        for (const [rid, entry] of this.remoteRigs.entries()) {
          if (!ids.has(rid)) {
            this.scene.remove(entry.rig.root);
            this.remoteRigs.delete(rid);
          }
        }
        for (const p of players) {
          this.upsertRemotePlayer(p);
        }
        if (shared) {
          this.isRemoteUpdate = true;
          shared.primaryTurbinesActive?.forEach((act, idx) => {
            const pt = this.hydro.primaryDam.turbines[idx];
            if (pt) pt.active = act;
          });
          shared.turbinesActive?.forEach((act, idx) => {
            if (this.turbines[idx]) this.turbines[idx].active = act;
          });
          this.isRemoteUpdate = false;
        }
      },
      onPlayerJoined: (player) => {
        this.upsertRemotePlayer(player);
        this.showAlert(`${player.name} (${player.role.toUpperCase()}) joined room ${this.mpRoomId}`);
      },
      onPlayerMoved: (player) => {
        this.upsertRemotePlayer(player);
      },
      onPlayerLeft: (playerId) => {
        const entry = this.remoteRigs.get(playerId);
        if (entry) {
          this.scene.remove(entry.rig.root);
          this.remoteRigs.delete(playerId);
        }
      },
      onDamAction: (_actorId, action, targetIdx, extraValue) => {
        this.isRemoteUpdate = true;
        const safeExtra =
          typeof extraValue === 'number' || typeof extraValue === 'string' ? extraValue : undefined;
        this.useTabletAction(action, targetIdx, safeExtra);
        this.isRemoteUpdate = false;
      },
      onScadaUpdate: (scadaHack, serverTime, meta) => {
        this.scadaHackActive = scadaHack.active;
        this.scadaHackLocation = scadaHack.location;
        this.scadaHackRemaining = scadaHack.active ? Math.max(0, (scadaHack.endsAt - serverTime) / 1000) : 0;
        if (scadaHack.gatesJammedUntil > serverTime) {
          this.scadaGatesJammedRemaining = (scadaHack.gatesJammedUntil - serverTime) / 1000;
        }
        if (meta?.thwartedBy) {
          this.showAlert(`SCADA BREACH THWARTED by ${meta.thwartedBy}!`);
          this.sound.playPointChime();
        } else if (meta?.breached) {
          this.applyScadaBreachLockout();
        }
      },
      onCombatHit: (_attackerId, damage) => {
        if (this.respawnManager.isPlayerDowned('local_player')) return;
        const dmg = this.equippedTool === 'shield' ? damage * 0.35 : damage;
        this.health = Math.max(0, this.health - dmg);
        if (this.health <= 0) {
          this.triggerPlayerDeathIntoWater('Eliminated in multiplayer combat!');
        }
      },
    });
    this.mpPlayerId = this.mpClient.getPlayerId();
    this.mpClient.connect('DAM-ALPHA', {
      role: this.role,
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
      yaw: this.playerYaw,
      tool: this.equippedTool,
      health: this.health,
      maxHealth: this.maxHealth,
      isAlive: true,
      isSwimming: this.isSwimming,
    });
  }

  private upsertRemotePlayer(p: RemotePlayerPacket): void {
    const existing = this.remoteRigs.get(p.id);
    if (existing) {
      if (existing.packet.role !== p.role) {
        this.scene.remove(existing.rig.root);
        existing.rig = createCharacterRig((ROLE_CONFIG[p.role as TeamRole] ? p.role : 'engineer') as TeamRole);
        existing.rig.root.position.copy(existing.curPos);
        this.scene.add(existing.rig.root);
      }
      existing.packet = p;
      existing.targetPos.set(p.x, p.y, p.z);
      existing.targetYaw = p.yaw;
      existing.rig.root.visible = p.isAlive;
    } else {
      const rig = createCharacterRig((ROLE_CONFIG[p.role as TeamRole] ? p.role : 'engineer') as TeamRole);
      rig.root.position.set(p.x, p.y, p.z);
      rig.root.visible = p.isAlive;
      this.scene.add(rig.root);
      this.remoteRigs.set(p.id, {
        rig,
        curPos: new THREE.Vector3(p.x, p.y, p.z),
        targetPos: new THREE.Vector3(p.x, p.y, p.z),
        targetYaw: p.yaw,
        packet: p,
      });
    }
  }

  public joinMultiplayerRoom(roomId: string): void {
    const clean = roomId.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 18) || 'DAM-ALPHA';
    this.mpRoomId = clean;
    this.mpClient.connect(clean, {
      role: this.role,
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
      yaw: this.playerYaw,
      tool: this.equippedTool,
      health: this.health,
      maxHealth: this.maxHealth,
      isAlive: !this.respawnManager.isPlayerDowned('local_player'),
      isSwimming: this.isSwimming,
    });
    this.showAlert(`Connecting to Multiplayer Room: ${clean}...`);
    this.emitTelemetry();
  }

  public triggerHelicopterAction(kind: 'winch' | 'fire_drop'): void {
    if (!this.inVehicle || this.activeVehicle !== 'helicopter') return;
    if (kind === 'winch') {
      this.heliWinchActive = !this.heliWinchActive;
      this.sound.playValveGear();
      this.showAlert(
        this.heliWinchActive
          ? 'HELI RESCUE WINCH DEPLOYED — Hover below 24m over flood survivors/bots!'
          : 'Helicopter Rescue Winch retracted.'
      );
    } else if (kind === 'fire_drop') {
      if (this.heliFireDropCooldown > 0) {
        this.showAlert(`Cryo-Foam Tank recharging (${Math.ceil(this.heliFireDropCooldown)}s)`);
        return;
      }
      this.heliFireDropCooldown = 5.0;
      const hPos = this.vehicleStates.helicopter.pos;
      this.emitSplash(hPos.x, Math.max(8, hPos.y - 4), hPos.z, 36, 12, -10, 2.5, 0);
      this.sound.playExtinguisherSpray();
      let putOut = 0;
      this.world.expansion.fireClusters.forEach((fire, idx) => {
        if (fire.active && Math.hypot(hPos.x - fire.pos.x, hPos.z - fire.pos.z) < 26) {
          fire.active = false;
          fire.intensity = 0;
          fire.group.visible = false;
          const tx = this.hydro.grid.transformers[idx];
          if (tx) tx.onFire = false;
          putOut++;
        }
      });
      if (putOut > 0) {
        this.points += 40 * putOut;
        this.careerProfile.stats.repairsCompleted += putOut;
        this.persistCareer();
        this.sound.playPointChime();
        this.showAlert(`AERIAL CRYO-FOAM DROP: Extinguished ${putOut} fire(s)! (+${40 * putOut} pts)`);
      } else {
        this.showAlert('Cryo-Foam dropped! Hover closer to Switchyard / Crash fires.');
      }
    }
    this.emitTelemetry();
  }

  private initWeaponParticlePools(): void {
    const casingGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.085, 6);
    casingGeo.rotateZ(Math.PI / 2);
    const casingMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.88,
      roughness: 0.22,
    });
    this.casingInst = new THREE.InstancedMesh(casingGeo, casingMat, MAX_CASINGS);
    this.casingInst.frustumCulled = false;
    this.casingDummy.scale.set(0, 0, 0);
    this.casingDummy.updateMatrix();
    for (let i = 0; i < MAX_CASINGS; i++) {
      this.casingInst.setMatrixAt(i, this.casingDummy.matrix);
      this.casings.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        life: 0,
      });
    }
    this.casingInst.instanceMatrix.needsUpdate = true;
    this.scene.add(this.casingInst);

    const sparkGeo = new THREE.OctahedronGeometry(0.085, 0);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
    this.sparkInst.frustumCulled = false;
    this.sparkDummy.scale.set(0, 0, 0);
    this.sparkDummy.updateMatrix();
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparkInst.setMatrixAt(i, this.sparkDummy.matrix);
      this.sparks.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.35,
      });
    }
    this.sparkInst.instanceMatrix.needsUpdate = true;
    this.scene.add(this.sparkInst);
  }

  private initFpViewmodel(): void {
    this.fpWeaponGroup = new THREE.Group();
    this.fpWeaponGroup.position.set(0.27, -0.22, -0.54);
    this.fpWeaponGroup.visible = false;

    this.fpWeaponRecoilGroup = new THREE.Group();
    this.fpWeaponGroup.add(this.fpWeaponRecoilGroup);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.3 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.38 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      metalness: 0.5,
      roughness: 0.25,
    });

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.42), bodyMat);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.028, 0.36), railMat);
    topRail.position.set(0, 0.068, -0.02);
    const holoOptic = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.036, 0.08), accentMat);
    holoOptic.position.set(0, 0.096, 0.02);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.12, 0.06), railMat);
    grip.position.set(0, -0.095, 0.12);
    grip.rotation.x = 0.22;

    this.fpMagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.072), railMat);
    this.fpMagMesh.position.set(0, -0.11, -0.03);
    this.fpMagMesh.rotation.x = -0.14;

    this.fpBarrelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.36, 8), railMat);
    this.fpBarrelMesh.rotation.x = Math.PI / 2;
    this.fpBarrelMesh.position.set(0, 0.015, -0.35);

    this.fpMinigunRotor = new THREE.Group();
    this.fpMinigunRotor.position.set(0, 0.01, -0.34);
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.38, 6), bodyMat);
      rod.rotation.x = Math.PI / 2;
      rod.position.set(Math.cos(ang) * 0.032, Math.sin(ang) * 0.032, 0);
      this.fpMinigunRotor.add(rod);
    }
    this.fpMinigunRotor.visible = false;

    this.fpRpgTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.048, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.45, roughness: 0.35 })
    );
    this.fpRpgTip.rotation.x = -Math.PI / 2;
    this.fpRpgTip.position.set(0, 0.015, -0.52);
    this.fpRpgTip.visible = false;

    this.fpMuzzleFlash = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.fpMuzzleFlash.position.set(0, 0.016, -0.58);
    this.fpMuzzleFlash.visible = false;

    this.fpMuzzleLight = new THREE.PointLight(0xfde047, 0, 12, 1.8);
    this.fpMuzzleLight.position.set(0, 0.04, -0.62);

    this.fpWeaponRecoilGroup.add(
      receiver,
      topRail,
      holoOptic,
      grip,
      this.fpMagMesh,
      this.fpBarrelMesh,
      this.fpMinigunRotor,
      this.fpRpgTip,
      this.fpMuzzleFlash,
      this.fpMuzzleLight
    );
    this.fpWeaponGroup.traverse((o) => {
      o.frustumCulled = false;
    });
    this.camera.add(this.fpWeaponGroup);
    this.syncFpViewmodelAppearance();
  }

  private syncFpViewmodelAppearance(): void {
    if (!this.fpMinigunRotor || !this.fpBarrelMesh || !this.fpRpgTip || !this.fpMagMesh) return;
    const isMinigun = this.equippedTool === 'minigun';
    const isRpg = this.equippedTool === 'rpg';
    const isPistol = this.equippedTool === 'pistol';
    this.fpMinigunRotor.visible = isMinigun;
    this.fpBarrelMesh.visible = !isMinigun;
    this.fpRpgTip.visible = isRpg && this.ammo > 0;
    this.fpMagMesh.visible = !isRpg;
    this.fpBarrelMesh.scale.set(isRpg ? 2.1 : 1, isPistol ? 0.48 : isRpg ? 1.25 : 1, isRpg ? 2.1 : 1);
    this.fpMuzzleFlash.position.z = isRpg ? -0.64 : isPistol ? -0.36 : -0.56;
  }

  private spawnShellCasing(origin: THREE.Vector3, forwardDir: THREE.Vector3): void {
    for (let i = 0; i < this.casings.length; i++) {
      const c = this.casings[i];
      if (c.active) continue;
      c.active = true;
      c.life = 1.45;
      _casingRightScratch.crossVectors(forwardDir, _v6.set(0, 1, 0)).normalize();
      c.pos.copy(origin).addScaledVector(_casingRightScratch, 0.16);
      c.vel.set(
        _casingRightScratch.x * (2.6 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.6,
        2.3 + Math.random() * 1.3,
        _casingRightScratch.z * (2.6 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.6
      );
      c.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      c.rotVel.set(16 + Math.random() * 14, 18 + Math.random() * 12, 22 + Math.random() * 12);
      return;
    }
  }

  private spawnSparkBurst(x: number, y: number, z: number, count: number, heavy: boolean): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const s = this.sparks[i];
      if (s.active) continue;
      s.active = true;
      s.maxLife = heavy ? 0.52 : 0.28;
      s.life = s.maxLife;
      s.pos.set(x, y, z);
      const spd = heavy ? 11.5 : 6.2;
      s.vel.set(
        (Math.random() - 0.5) * spd * 2,
        (Math.random() - 0.25) * spd * 1.6,
        (Math.random() - 0.5) * spd * 2
      );
      spawned++;
    }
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
        minY: Number.NaN,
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
    biasVelZ = 0,
    minY = Number.NaN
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
        d.minY = minY;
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

  private rebuildPostProcessing(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
      this.rtPass = null;
    }

    const useComposer =
      !this.isSoftwareGl &&
      !this.contextLost &&
      !this.postProcessFailed &&
      (this.graphics.realisticMode ||
        (this.graphics.preset !== 'mobile_60fps' &&
          (this.graphics.bloomEnabled || this.graphics.preset === 'pc_ultra_rt')));

    if (!useComposer) return;

    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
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
      this.rtPass.uniforms.uTexel.value.set(1 / w, 1 / h);
      this.composer.addPass(this.rtPass);
    }

    this.composer.addPass(new OutputPass());
  }

  private applyPixelRatio(): void {
    const vw = Math.max(1, this.container.clientWidth || window.innerWidth);
    const vh = Math.max(1, this.container.clientHeight || window.innerHeight);
    if (this.isSoftwareGl) {
      this.renderScale = 1.0;
      if (this.lastAppliedDpr !== 1) {
        this.renderer.setPixelRatio(1);
        this.lastAppliedDpr = 1;
      }
      return;
    }

    const { dpr } = computeAdaptive1080pPixelRatio({
      viewportWidth: vw,
      viewportHeight: vh,
      devicePixelRatio: window.devicePixelRatio || 1,
      renderScale: this.renderScale,
      preset: this.graphics.preset,
      realisticMode: this.graphics.realisticMode,
      isSoftwareGl: this.isSoftwareGl,
      isMobileDevice: this.isMobileDevice,
    });

    // Skip redundant WebGL render-target reallocations unless quantized DPR actually changes
    if (Math.abs(dpr - this.lastAppliedDpr) < 0.04) {
      return;
    }
    this.lastAppliedDpr = dpr;
    this.renderer.setPixelRatio(dpr);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
    }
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
    this.world.secondaryNozzleMistSprites.forEach((sp) => {
      (sp.material as THREE.SpriteMaterial).opacity = enabled ? 0.30 : 0.14;
    });
    this.world.expansion.primaryMistSprites.forEach((sp) => {
      (sp.material as THREE.SpriteMaterial).opacity = enabled ? 0.34 : 0.16;
    });
    this.world.expansion.primarySpillwayMistSprites.forEach((sp) => {
      (sp.material as THREE.SpriteMaterial).opacity = enabled ? 0.34 : 0.16;
    });
  }

  public updateGraphicsSettings(next: GraphicsSettings): void {
    const prevPreset = this.graphics.preset;
    const prevBloom = this.graphics.bloomEnabled;
    const prevRealistic = this.graphics.realisticMode;
    this.graphics = { ...next };

    this.world.puddleGroup.visible = next.realisticMode;
    this.world.expansion.primaryPuddleGroup.visible = next.realisticMode;
    this.waterUniforms.uRealisticMode.value = next.realisticMode ? 1.0 : 0.0;
    this.applyRealisticPbrMode(next.realisticMode);

    if (!next.adaptiveResolution) {
      this.renderScale = 1.0;
    } else if (next.preset === 'mobile_60fps' && !next.realisticMode) {
      this.renderScale = Math.min(this.renderScale, 1.0);
    }
    this.lastAppliedDpr = 0;

    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.shadowsEnabled;
    this.renderer.shadowMap.type =
      next.preset === 'pc_ultra_rt' || next.realisticMode ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.sunLight.castShadow = !this.isSoftwareGl && next.shadowsEnabled;
    const maxTex = this.renderer.capabilities.maxTextureSize || 2048;
    const targetShadowSize =
      next.realisticMode && next.preset === 'pc_ultra_rt'
        ? Math.min(4096, maxTex)
        : next.preset === 'pc_ultra_rt' || next.realisticMode
        ? 2048
        : 1024;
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
    this.baseSunOffset.copy(this.sunLight.position);
    _v1.copy(this.baseSunOffset).normalize();
    this.sunLight.position.copy(this.sunFocus).add(this.baseSunOffset);
    this.sunLight.target.position.copy(this.sunFocus);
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
    for (let i = 0; i < this.world.expansion.primaryTurbineJetUniforms.length; i++) {
      for (const u of this.world.expansion.primaryTurbineJetUniforms[i]) {
        u.uSunColor.value.copy(this.sunLight.color);
        u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
      }
    }
    for (let i = 0; i < this.world.expansion.gorgeDiffuserJetUniforms.length; i++) {
      const u = this.world.expansion.gorgeDiffuserJetUniforms[i];
      u.uSunColor.value.copy(this.sunLight.color);
      u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
    }
    for (let i = 0; i < this.world.expansion.primarySpillwayJetUniforms.length; i++) {
      for (const u of this.world.expansion.primarySpillwayJetUniforms[i]) {
        u.uSunColor.value.copy(this.sunLight.color);
        u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
      }
    }
    for (let i = 0; i < this.world.compositeDam.spillwayGates.length; i++) {
      for (const u of this.world.compositeDam.spillwayGates[i].jetUniforms) {
        u.uSunColor.value.copy(this.sunLight.color);
        u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
      }
    }
    for (const u of this.world.compositeDam.conduitJetUniforms) {
      u.uSunColor.value.copy(this.sunLight.color);
      u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
    }
    for (const u of this.world.compositeDam.auxJetUniforms) {
      u.uSunColor.value.copy(this.sunLight.color);
      u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
    }
    for (let i = 0; i < this.world.largeDamWater.verticalGates.length; i++) {
      for (const u of this.world.largeDamWater.verticalGates[i].jetUniforms) {
        u.uSunColor.value.copy(this.sunLight.color);
        u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
      }
    }
    for (let i = 0; i < this.world.largeDamWater.sluiceOutlets.length; i++) {
      for (const u of this.world.largeDamWater.sluiceOutlets[i].jetUniforms) {
        u.uSunColor.value.copy(this.sunLight.color);
        u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
      }
    }
    for (const u of this.world.largeDamWater.secondaryFeedJetUniforms) {
      u.uSunColor.value.copy(this.sunLight.color);
      u.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);
    }
    this.world.largeDamWater.overflowBoilUniforms.uSunColor.value.copy(this.sunLight.color);
    this.world.largeDamWater.overflowBoilUniforms.uSkyColor.value.copy(this.waterUniforms.uSkyColor.value);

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

    // Bake environment CubeMap once per lighting change (zero per-frame overhead, crash-safe)
    if (this.cubeCam && !this.isSoftwareGl && !this.contextLost) {
      this.world.waterMesh.visible = false;
      this.world.upperWaterMesh.visible = false;
      this.world.secondaryWaterMesh.visible = false;
      this.world.expansion.upperCatchmentWater.visible = false;
      for (let r = 0; r < this.world.expansion.connectingRiverMeshes.length; r++) {
        this.world.expansion.connectingRiverMeshes[r].visible = false;
      }
      try {
        this.cubeCam.update(this.renderer, this.scene);
      } catch {
        // Ignore transient GPU cubemap failure without stalling engine startup
      } finally {
        this.world.waterMesh.visible = true;
        this.world.upperWaterMesh.visible = true;
        this.world.secondaryWaterMesh.visible = true;
        this.world.expansion.upperCatchmentWater.visible = true;
        for (let r = 0; r < this.world.expansion.connectingRiverMeshes.length; r++) {
          this.world.expansion.connectingRiverMeshes[r].visible = true;
        }
      }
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
    const prevStage = this.previewStage;
    this.previewStage = stage;
    if (prevStage !== stage) {
      this.snapCameraNextFrame = true;
    }
    if (stage === 'intro') {
      this.introElapsed = 0;
    }
    if (stage !== 'playing') {
      document.exitPointerLock?.();
    } else {
      if (prevStage !== 'playing') {
        this.cameraMode = 'third_person';
      }
      this.emitTelemetry();
    }
  }

  public selectTeam(role: TeamRole, spawnDam: DamSpawnTarget = this.selectedSpawnDam): boolean {
    const cfg = ROLE_CONFIG[role];
    if (!this.unlockedRoles.includes(role)) {
      if (this.points < cfg.unlockCost) return false;
      this.points -= cfg.unlockCost;
      this.unlockedRoles.push(role);
      this.sound.playPointChime();
    }

    this.role = role;
    this.selectedSpawnDam = spawnDam;
    this.grappleActive = false;
    this.onZipline = false;
    // Rebuild player rig with new team uniform & headgear (dispose previous meshes to prevent GPU leaks)
    this.playerRig.root.remove(this.flashlight);
    this.playerRig.root.remove(this.flashlight.target);
    this.scene.remove(this.playerRig.root);
    this.disposeCharacterRig(this.playerRig);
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
    this.spawnPlayerForRole(role, spawnDam);
    const damLabel = spawnDam === 'dam1' ? 'Primary Dam (Dam 1)' : 'Secondary Dam (Dam 2)';
    this.roleMissionText = `${cfg.missionBanner} [${damLabel}]`;
    this.missionTimer = 6.5;
    this.persistCareer();
    this.emitTelemetry();
    return true;
  }

  private spawnPlayerForRole(role: TeamRole, spawnDam: DamSpawnTarget = this.selectedSpawnDam): void {
    const coords = getModFractionSpawn(role, spawnDam) ?? DAM_SPAWN_COORDS.dam2.engineer;
    this.playerPos.set(coords.x, coords.y, coords.z);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.snapCameraNextFrame = true;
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
    this.persistCareer();
    this.emitTelemetry();
    return true;
  }

  public claimGiftPoints(): number {
    const bonus = 150;
    this.points += bonus;
    this.persistCareer();
    this.sound.playPointChime();
    this.showAlert(`Daily Supply Drop claimed! +${bonus} Points`);
    this.emitTelemetry();
    return bonus;
  }

  public equipTool(tool: ToolId): void {
    if (!this.inventory.includes(tool)) return;
    if (this.reloadTimer > 0 && this.reloadTargetTool !== tool) {
      this.reloadTimer = 0;
      this.reloadDuration = 0;
      this.reloadTargetTool = null;
    }
    this.equippedTool = tool;
    this.syncFpViewmodelAppearance();
    if (tool === 'flashlight') {
      this.flashlightOn = !this.flashlightOn;
      this.flashlight.intensity = this.flashlightOn ? 22 : 0;
    } else if (tool === 'rov_ctrl') {
      this.rovDeployed = true;
      this.rovPiloting = !this.rovPiloting;
      this.inVehicle = false;
      this.activeVehicle = null;
      this.sound.playSonarPing();
      this.showAlert(
        this.rovPiloting
          ? 'ROV Drone PILOTING active in Primary Reservoir! WASD move, Space ascend, Shift dive, [E] repair leak.'
          : 'Exited ROV feed back to operator camera.'
      );
    } else if (tool === 'builder') {
      this.setVisualizationMode(this.visualizationMode === 'construction' ? 'normal' : 'construction');
    } else if (tool === 'scuba') {
      this.oxygenPct = 100;
      this.showAlert('Scuba Rebreather & Water Probe active! Dive safely up to 8 bar.');
    }
    this.playerRig.shieldMesh.visible = tool === 'shield';
    this.emitTelemetry();
  }

  public toggleAquaticVisionMode(): boolean {
    this.aquaticVisionMode = !this.aquaticVisionMode;
    this.sound.playSonarPing();
    if (this.aquaticVisionMode) {
      this.showAlert(
        `BIO-SONAR VISION ENABLED: Tracking Tiamat-Prime & ${this.fortyCreatures.getAllCreatures().length} Aquatic Specimens (Distance · Behaviour · Alerts)`
      );
    } else {
      this.visionBlipsScratch.length = 0;
      this.showAlert('Bio-Sonar Aquatic Vision disabled.');
    }
    this.emitTelemetry();
    return this.aquaticVisionMode;
  }

  public cycleCameraMode(): void {
    this.activeCctvId = null;
    if (this.spillwayInspectionMode !== 'off') {
      this.setSpillwayInspectionMode('off');
    }
    const order: CameraMode[] = ['third_person', 'first_person', 'overview', 'cinematic'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitTelemetry();
  }

  public setSpillwayInspectionMode(mode: SpillwayInspectionMode): void {
    this.spillwayInspectionMode = mode;
    if (mode !== 'off') {
      this.activeCctvId = null;
      this.rovPiloting = false;
    }
    if (this.world?.weatherUniforms?.uSpillwayCutaway) {
      this.world.weatherUniforms.uSpillwayCutaway.value = mode === 'cutaway' ? 1.0 : 0.0;
    }
    if (mode === 'overhead') {
      this.showAlert('Morning Glory Inspection: OVERHEAD BELL-MOUTH FUNNEL VIEW');
    } else if (mode === 'cutaway') {
      this.showAlert('Morning Glory Inspection: UNDERGROUND SHAFT & TUNNEL CUTAWAY');
    } else {
      this.showAlert('Exited Morning Glory Inspection Mode.');
    }
    this.emitTelemetry();
  }

  public cycleSpillwayInspectionMode(): void {
    const next: SpillwayInspectionMode =
      this.spillwayInspectionMode === 'off'
        ? 'overhead'
        : this.spillwayInspectionMode === 'overhead'
        ? 'cutaway'
        : 'off';
    this.setSpillwayInspectionMode(next);
  }

  public setVisualizationMode(mode: VisualizationMode): void {
    this.visualizationMode = mode;
    const { damConcrete, cleanConcrete } = this.world.damMaterials;
    const isXray = mode === 'xray_dam' || mode === 'concrete_cutaway';
    const isBlueprint = mode === 'blueprint_3d';

    damConcrete.transparent = isXray;
    damConcrete.opacity = mode === 'xray_dam' ? 0.28 : mode === 'concrete_cutaway' ? 0.45 : 1.0;
    damConcrete.wireframe = isBlueprint;
    damConcrete.needsUpdate = true;

    cleanConcrete.transparent = isXray;
    cleanConcrete.opacity = mode === 'xray_dam' ? 0.35 : mode === 'concrete_cutaway' ? 0.55 : 1.0;
    cleanConcrete.wireframe = isBlueprint;
    cleanConcrete.needsUpdate = true;

    this.world.facilities.xraySkeletonGroup.visible = isXray || isBlueprint;
    this.world.facilities.waterFlowOverlayGroup.visible = mode === 'water_flow_map';

    for (const slot of this.world.facilities.barrierSlots) {
      slot.previewMesh.visible = !slot.built && mode === 'construction';
    }
    this.structural.logEvent('STRUCTURAL', 'info', `Visualization switched to ${mode.replace(/_/g, ' ').toUpperCase()}.`);
    this.emitTelemetry();
  }

  public setGameMode(mode: GameModeId): void {
    this.gameMode = mode;
    this.activeCctvId = null;
    this.inVehicle = false;
    this.activeVehicle = null;
    this.rovPiloting = false;

    if (mode === 'free_operation') {
      this.hydro.difficulty = 'normal';
      this.disasterDirector.setDifficulty('normal');
      this.applyTimeOfDay('dusk');
      this.setVisualizationMode('normal');
      this.spawnPlayerForRole(this.role);
    } else if (mode === 'disaster_survival') {
      this.hydro.difficulty = 'hard';
      this.disasterDirector.setDifficulty('hard');
      this.applyTimeOfDay('storm');
      this.showAlert('DISASTER SURVIVAL: Natural disasters disabled — trigger Manual Destruction Sequence when ready!');
    } else if (mode === 'underwater_exploration') {
      this.hydro.difficulty = 'normal';
      this.disasterDirector.setDifficulty('normal');
      this.applyTimeOfDay('daylight');
      if (!this.inventory.includes('scuba')) this.inventory.push('scuba');
      this.equippedTool = 'scuba';
      this.boardVehicle('submarine');
    } else if (mode === 'realistic_engineer') {
      this.selectTeam('engineer');
      this.hydro.difficulty = 'hard';
      this.disasterDirector.setDifficulty('hard');
      this.setVisualizationMode('xray_dam');
    } else if (mode === 'construction_mode') {
      if (!this.inventory.includes('builder')) this.inventory.push('builder');
      this.equippedTool = 'builder';
      this.setVisualizationMode('construction');
      this.playerPos.set(40, 8.2, 6);
    } else if (mode === 'emergency_response') {
      this.sirenActive = true;
      this.lockdownGatesClosed = true;
      this.applyLockdownGatePhysics(true);
      this.playerPos.set(42, 8.2, 18);
    } else if (mode === 'dam_failure_survival') {
      this.hydro.difficulty = 'survival';
      this.disasterDirector.setDifficulty('survival');
      this.applyTimeOfDay('storm');
      this.triggerManualDestructionSequence();
    } else if (mode === 'extreme_weather') {
      this.hydro.difficulty = 'extreme';
      this.disasterDirector.setDifficulty('extreme');
      this.graphics.rainEnabled = true;
      this.applyTimeOfDay('storm');
    }
    this.structural.logEvent('HYDRO', 'warn', `Switched Scenario Mode -> ${mode.replace(/_/g, ' ').toUpperCase()}.`);
    this.pushRadio('PA', 'COMMAND', `Scenario Mode active: ${mode.replace(/_/g, ' ').toUpperCase()}.`);
    this.emitTelemetry();
  }

  private pushRadio(channel: RadioMessage['channel'], sender: string, text: string): void {
    this.radioFeed.unshift({
      id: this.nextRadioId++,
      timeSec: Math.round(this.clock.getElapsedTime()),
      sender,
      channel,
      text,
    });
    if (this.radioFeed.length > 24) this.radioFeed.length = 24;
  }

  private applyLockdownGatePhysics(closed: boolean): void {
    const gw = this.world.facilities.securityGateWall;
    const cb = this.world.facilities.securityGateClosedBounds;
    if (closed) {
      Object.assign(gw, cb);
    } else {
      gw.minX = 0; gw.maxX = 0; gw.minY = 999; gw.maxY = 999; gw.minZ = 0; gw.maxZ = 0;
    }
  }

  private isSubmarineVehicle(type: VehicleType | null): boolean {
    return type === 'submarine' || type === 'submarine_deep' || type === 'submarine_secondary';
  }

  private isBoatVehicle(
    type: VehicleType | null
  ): type is 'boat' | 'boat_primary' | 'boat_deep_lake' | 'boat_ocean' {
    return (
      type === 'boat' ||
      type === 'boat_primary' ||
      type === 'boat_deep_lake' ||
      type === 'boat_ocean'
    );
  }

  private getActiveSubmarinePos(): THREE.Vector3 {
    if (this.activeVehicle === 'submarine_deep') return this.vehicleStates.submarine_deep.pos;
    if (this.activeVehicle === 'submarine_secondary') return this.vehicleStates.submarine_secondary.pos;
    return this.vehicleStates.submarine.pos;
  }

  public exitVehicle(): boolean {
    if (!this.inVehicle || !this.activeVehicle) return false;
    const type = this.activeVehicle;
    const cur = this.vehicleStates[type];
    const isSub = this.isSubmarineVehicle(type);
    this.inVehicle = false;
    this.activeVehicle = null;
    this.inConduitPipe = null;
    const safeY = isSub
      ? Math.max(cur.pos.y + 0.35, this.world.getTerrainHeight(cur.pos.x - 2.4, cur.pos.z) + 1.2)
      : Math.max(cur.pos.y + 0.3, this.world.getGroundHeight(cur.pos.x - 2.4, cur.pos.y + 1.5, cur.pos.z));
    this.playerPos.set(cur.pos.x - 2.4, safeY, cur.pos.z);
    this.playerVel.set(0, 0, 0);
    this.isSwimming = isSub;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.visible = true;
    const inter = this.world.interactives.find((it) => it.type === 'vehicle' && it.extraId === type);
    if (inter) inter.position.copy(cur.pos);
    this.sound.playPointChime();
    this.showAlert(`Exited ${type.replace(/_/g, ' ').toUpperCase()}.`);
    this.emitTelemetry();
    return true;
  }

  public exitRov(): boolean {
    if (!this.rovPiloting) return false;
    this.rovPiloting = false;
    this.playerRig.root.visible = true;
    this.sound.playSonarPing();
    this.showAlert('ROV Telemetry returned to dock console.');
    this.emitTelemetry();
    return true;
  }

  public exitCctv(): boolean {
    if (this.activeCctvId === null) return false;
    this.activeCctvId = null;
    this.sound.playRadioBleep();
    this.showAlert('Exited CCTV Camera Feed.');
    this.emitTelemetry();
    return true;
  }

  public exitEvacBoat(): boolean {
    if (this.boardedBoatId === null) return false;
    const b = this.evacBoatStates[this.boardedBoatId - 1];
    if (b && b.passengers > 0) b.passengers -= 1;
    this.boardedBoatId = null;
    this.playerVel.set(0, 0, 0);
    this.playerRig.root.visible = true;
    this.sound.playPointChime();
    this.showAlert('Disembarked Evacuation Boat.');
    this.emitTelemetry();
    return true;
  }

  private boardVehicle(type: VehicleType): void {
    if (this.activeVehicle === type && this.inVehicle) {
      this.exitVehicle();
      return;
    }
    this.rovPiloting = false;
    this.activeCctvId = null;
    this.inVehicle = true;
    this.activeVehicle = type;
    const st = this.vehicleStates[type];
    this.playerPos.copy(st.pos);
    this.snapCameraNextFrame = true;
    this.cameraMode = 'third_person';
    if (type === 'helicopter') {
      this.cameraYaw = -Math.PI * 0.25;
      this.cameraPitch = 0.24;
      this.showAlert('HELICOPTER FLIGHT: WASD steer · Space/Up climb · Shift/C/Down descend · [E] land & exit.');
    } else if (type === 'submarine_deep') {
      this.showAlert('DEEP LAKE SUBMARINE: Dive 400–820m chasm (9 Abyssal Giants) · Space/Up Ascend · Shift/C/Down Dive · [E] exit.');
    } else if (type === 'submarine_secondary') {
      this.showAlert('SECONDARY SUBMARINE: Patrol Littoral Reservoir & Giant Ocean · Space/Up Ascend · Shift/C/Down Dive · [E] exit.');
    } else if (type === 'submarine') {
      this.showAlert('PRIMARY SUBMARINE: Explore Alpha/Beta/Gamma Pods · Space/Up Ascend · Shift/C/Down Dive · [E] inspect/exit.');
    } else if (type === 'excavator') {
      this.showAlert('EXCAVATOR ACTIVE: Drive to Gorge Landslide (Z=-345) & press [E] to excavate.');
    } else if (this.isBoatVehicle(type)) {
      this.cameraYaw = type === 'boat_deep_lake' ? st.yaw + Math.PI - 0.35 : st.yaw + Math.PI;
      this.cameraPitch = 0.22;
      const zoneLabel =
        type === 'boat_deep_lake'
          ? 'DEEP LAKE SPEED BOAT'
          : type === 'boat_primary'
          ? 'PRIMARY RESERVOIR SPEED BOAT'
          : type === 'boat_ocean'
          ? 'MARINE OCEAN INTERCEPTOR'
          : 'SECONDARY / DOWNSTREAM SPEED BOAT';
      this.showAlert(`${zoneLabel}: W/S Throttle & Reverse · A/D Steer · Shift Boost · [E] Exit.`);
    } else {
      this.showAlert(`Driving ${type.toUpperCase()}! Press [E] to exit.`);
    }
    this.emitTelemetry();
  }

  public triggerReload(): void {
    if (this.reloadTimer > 0 || this.reserveAmmo <= 0) return;
    const cap = this.equippedTool === 'minigun' ? 120 : this.equippedTool === 'rpg' ? 6 : 30;
    const needed = cap - this.ammo;
    if (needed <= 0) return;
    const isHeavy = this.equippedTool === 'minigun' || this.equippedTool === 'rpg';
    this.reloadDuration = this.equippedTool === 'minigun' ? 1.65 : this.equippedTool === 'rpg' ? 1.55 : 1.15;
    this.reloadTimer = this.reloadDuration;
    this.reloadTargetTool = this.equippedTool;
    this.sound.playReloadSound(isHeavy);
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
    if (this.downedInWaterTimer > 0 || this.rovPiloting || this.inVehicle) return;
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
    if (this.activeCctvId !== null) {
      this.exitCctv();
      return;
    }
    if (this.inVehicle && this.activeVehicle) {
      if (
        this.activeVehicle === 'excavator' &&
        this.disasterDirector.landslideBlocked &&
        this.vehicleStates.excavator.pos.z < -328
      ) {
        this.disasterDirector.landslideBlocked = false;
        this.world.expansion.landslideGroup.visible = false;
        this.points += 50;
        this.sound.playWrenchClang();
        this.showAlert('Excavator cleared Gorge Landslide! (+50 pts)');
        this.emitTelemetry();
        return;
      }
      this.exitVehicle();
      return;
    }
    const prompt = this.findNearestInteractive();
    if (!prompt) return;

    if (prompt.type === 'evac_boat' && prompt.targetIndex !== undefined) {
      const boat = this.evacBoatStates[prompt.targetIndex];
      if (!boat) return;
      if (this.boardedBoatId === boat.id) {
        if (boat.state === 'waiting') {
          boat.state = 'to_tunnel';
          boat.timer = 0;
          this.showAlert(`Evac Boat #${boat.id} departing immediately through Tunnel to Emergency Evacuation Center!`);
        }
      } else if (boat.state === 'waiting' || boat.state === 'arriving') {
        this.boardedBoatId = boat.id;
        boat.passengers = Math.max(1, boat.passengers + 1);
        this.isSwimming = false;
        this.playerVel.set(0, 0, 0);
        this.sound.playPointChime();
        this.showAlert(
          `Boarded Evac Boat #${boat.id}! Tunnel departure at 20s (${Math.ceil(boat.timer)}s) or press [E] to Depart Now!`
        );
      }
    } else if (prompt.type === 'turbine' && prompt.targetIndex !== undefined) {
      const tb = this.turbines[prompt.targetIndex];
      if (this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider') {
        tb.health = Math.max(0, tb.health - 45);
        tb.active = tb.health > 20;
        tb.jammed = tb.health <= 20;
        tb.underAttack = true;
        this.points += 20;
        this.sound.playExplosion();
        this.showAlert(`Turbine ${tb.id} sabotaged by raiders!`);
      } else {
        tb.health = Math.min(100, tb.health + 45);
        tb.active = tb.health > 20;
        if (tb.health > 20) tb.jammed = false;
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
        this.playerPos.set(-38.0, 18.6, -15.6);
        this.showAlert('Elevator arrived at Powerhouse Roof!');
      }
      this.playerVel.set(0, 0, 0);
      this.sound.playPointChime();
    } else if (prompt.type === 'nuke') {
      if (this.nukeUsed) {
        this.showAlert('STRATEGIC EMP / NUKE console already expended this cycle!');
      } else {
        this.nukeUsed = true;
        this.lightningFlash = 1.6;
        this.world.expansion.fireClusters.forEach((f) => {
          f.active = false;
          f.group.visible = false;
        });
        this.points += 50;
        this.sound.playExplosion();
        const blastRes = this.impactManager.evaluatePlayerImpact(this.getLocalPlayerSnapshot(), {
          id: `emp_pulse_${++this.breakEventSeq}`,
          kind: 'explosion',
          epicenter: { x: -24, y: 12, z: -20 },
          lethalRadius: 12,
          maxRadius: 28,
          severity: 1.0,
        });
        if (blastRes.killed) {
          this.health = 0;
          this.triggerPlayerDeathIntoWater(blastRes.reason, 22);
        } else if (blastRes.damageApplied > 0) {
          this.health = blastRes.remainingHealth;
          this.showAlert(`EMP Shockwave (-${blastRes.damageApplied} HP) — All fires suppressed (+50 pts)`);
        } else {
          this.showAlert('STRATEGIC PLASMA PULSE DETONATED! All fires suppressed (+50 pts)');
        }
      }
    } else if (prompt.type === 'self_destruct') {
      if (this.manualDestruction.active || this.selfDestructUsed) {
        this.showAlert('MANUAL DESTRUCTION SEQUENCE ALREADY IN PROGRESS!');
      } else {
        this.triggerManualDestructionSequence();
      }
    } else if (prompt.type === 'spawner') {
      this.ammo = this.equippedTool === 'minigun' ? 120 : 30;
      this.reserveAmmo = 180;
      this.health = Math.min(this.maxHealth, this.health + 35);
      this.sound.playPointChime();
      this.showAlert(`${prompt.label}: Resupplied Ammo & +35 Health!`);
    } else if (prompt.type === 'primary_gate' && prompt.targetIndex !== undefined) {
      const gate = this.hydro.primaryDam.gates[prompt.targetIndex];
      if (gate) {
        if (gate.jammed) {
          gate.jammed = false;
          gate.health = 100;
          this.points += 20;
          this.sound.playWrenchClang();
          this.showAlert(`${gate.label} hydraulic hoist repaired & unjammed! (+20 pts)`);
        } else {
          gate.targetOpening = gate.targetOpening >= 90 ? 0 : gate.targetOpening >= 45 ? 100 : 50;
          this.sound.playValveGear();
          this.showAlert(`${gate.label} set to ${gate.targetOpening}% opening!`);
        }
      }
    } else if (prompt.type === 'primary_turbine' && prompt.targetIndex !== undefined) {
      const pt = this.hydro.primaryDam.turbines[prompt.targetIndex];
      if (pt) {
        pt.active = !pt.active;
        if (!this.isRemoteUpdate) {
          this.mpClient.sendDamAction('primary_turbine_toggle', prompt.targetIndex, pt.active);
        }
        this.sound.playWrenchClang();
        this.showAlert(`Primary Dam Turbine ${pt.id} switched ${pt.active ? 'ONLINE' : 'OFFLINE'}!`);
      }
    } else if (prompt.type === 'primary_panel') {
      const allActive = this.hydro.primaryDam.turbines.every((t) => t.active);
      const nextActive = !allActive;
      this.hydro.primaryDam.turbines.forEach((t, idx) => {
        t.active = nextActive;
        if (!this.isRemoteUpdate) {
          this.mpClient.sendDamAction('primary_turbine_toggle', idx, nextActive);
        }
      });
      if (nextActive) {
        this.hydro.primaryDam.lakeIntakeValvesOpen = [true, true, true];
      }
      this.points += 10;
      this.sound.playPointChime();
      this.showAlert(
        `Primary Hydro-Core: All 5 Turbines (PT-1..PT-5) ${nextActive ? 'SYNCHRONIZED ONLINE' : 'ISOLATED'}! (+10 pts)`
      );
    } else if (prompt.type === 'facility_station' && prompt.extraId) {
      const station = prompt.extraId;
      if (station === 'primary_cafeteria' || station === 'secondary_cafeteria') {
        this.health = Math.min(this.maxHealth, this.health + 50);
        this.oxygenPct = 100;
        this.sound.playPointChime();
        this.showAlert(`${prompt.label}: Hot meal & espresso (+50 HP, full stamina)!`);
      } else if (station === 'primary_breakroom' || station === 'secondary_breakroom') {
        this.health = Math.min(this.maxHealth, this.health + 35);
        this.ammo = this.equippedTool === 'minigun' ? 120 : 30;
        this.reserveAmmo = Math.max(this.reserveAmmo, 180);
        this.sound.playPointChime();
        this.showAlert(`${prompt.label}: Rested & restocked (+35 HP & full ammo)!`);
      } else if (station === 'primary_meeting' || station === 'secondary_meeting') {
        this.points += 15;
        this.reserveAmmo = Math.min(240, this.reserveAmmo + 30);
        this.sound.playPointChime();
        this.showAlert(`${prompt.label}: Tactical Hydro Briefing complete (+15 pts & +30 reserve ammo)!`);
      } else if (station === 'primary_lobby' || station === 'secondary_lobby') {
        this.points += 5;
        this.sound.playPointChime();
        this.showAlert(`${prompt.label}: Welcome — Explore Control, Meeting, Cafeteria, Break Room & Turbine Hall!`);
      } else if (station === 'primary_generator') {
        this.hydro.primaryDam.turbines.forEach((t, idx) => {
          t.active = true;
          if (!this.isRemoteUpdate) {
            this.mpClient.sendDamAction('primary_turbine_toggle', idx, true);
          }
        });
        this.hydro.primaryDam.lakeIntakeValvesOpen = [true, true, true];
        this.points += 15;
        this.sound.playWrenchClang();
        this.showAlert('Primary Generator Room: All 5 PG-1..PG-5 synchronous hydro units online (+15 pts)!');
      } else if (station === 'secondary_generator' || station === 'secondary_control') {
        this.turbines.forEach((t) => {
          t.health = 100;
          t.active = true;
          t.jammed = false;
          t.underAttack = false;
        });
        this.points += 15;
        this.sound.playWrenchClang();
        this.showAlert(`${prompt.label}: Secondary Dam turbines & generators synchronized (+15 pts)!`);
      } else if (station === 'admin_office') {
        this.points += 10;
        this.sound.playPointChime();
        this.pushRadio('OPS', 'ADMIN-DESK', `${prompt.label}: Daily operations shift logs verified.`);
        this.showAlert(`${prompt.label}: Operations records & shift roster synced (+10 pts)!`);
      } else if (station === 'eoc_command') {
        this.points += 15;
        this.sound.playRadioBleep();
        this.pushRadio('PA', 'EOC-COMMAND', `${prompt.label}: Emergency readiness & evacuation links verified.`);
        this.showAlert(`${prompt.label}: EOC Crisis Command channels verified (+15 pts)!`);
      } else if (station === 'it_noc') {
        this.points += 15;
        this.sound.playRadioBleep();
        this.showAlert(`${prompt.label}: SCADA fiber ring & NOC telemetry 100% healthy (+15 pts)!`);
      } else if (station === 'switchgear_reset') {
        this.hydro.grid.switchgearTripped = false;
        this.hydro.grid.blackoutActive = false;
        this.hydro.grid.transformers.forEach((tx) => {
          if (!tx.onFire) {
            tx.tripped = false;
            tx.health = 100;
            tx.tempC = 48;
          }
        });
        this.points += 15;
        this.sound.playPointChime();
        this.showAlert(`${prompt.label}: 230kV Switchgear breakers synchronized & reset (+15 pts)!`);
      } else if (station === 'backup_power') {
        this.hydro.grid.dieselBackupActive = !this.hydro.grid.dieselBackupActive;
        this.points += 15;
        this.sound.playWrenchClang();
        this.showAlert(
          `${prompt.label}: Emergency Diesel Genset & UPS ${this.hydro.grid.dieselBackupActive ? 'STARTED' : 'STANDBY'} (+15 pts)!`
        );
      } else if (station === 'instrumentation_cal') {
        this.structural.repairSection('main_crest', 15);
        this.structural.repairSection('primary_wall', 15);
        this.points += 15;
        this.sound.playRadioBleep();
        this.showAlert(`${prompt.label}: Seismographs, strain gauges & piezometers calibrated (+15 pts)!`);
      } else if (station === 'water_lab_test') {
        this.samplesCollected += 1;
        this.lastSampleTurbidityNtu = Number(this.hydro.treatment.turbidityNtu.toFixed(2));
        this.points += 15;
        this.sound.playPointChime();
        this.showAlert(
          `${prompt.label}: Lab sample #${this.samplesCollected} analyzed (${this.lastSampleTurbidityNtu} NTU · pH 7.4) (+15 pts)!`
        );
      } else if (station === 'fire_panel') {
        let cleared = 0;
        this.world.expansion.fireClusters.forEach((f, idx) => {
          if (f.active && f.pos.distanceTo(this.playerPos) < 95) {
            f.active = false;
            f.intensity = 0;
            f.group.visible = false;
            if (this.hydro.grid.transformers[idx]) this.hydro.grid.transformers[idx].onFire = false;
            cleared++;
          }
        });
        this.points += 15 + cleared * 20;
        this.sound.playExtinguisherSpray();
        this.showAlert(
          `${prompt.label}: Deluge pressure & CO₂ suppression test pass${cleared > 0 ? ` (${cleared} nearby fires suppressed!)` : ''} (+${15 + cleared * 20} pts)!`
        );
      } else if (station === 'medical_triage') {
        this.health = this.maxHealth;
        this.oxygenPct = 100;
        this.points += 10;
        this.sound.playPointChime();
        this.showAlert(`${prompt.label}: Full emergency treatment complete (100% HP & O₂)!`);
      } else if (station === 'locker_ppe') {
        this.health = Math.min(this.maxHealth, this.health + 25);
        this.ammo = this.equippedTool === 'minigun' ? 120 : 30;
        this.reserveAmmo = Math.max(this.reserveAmmo, 180);
        this.sound.playPointChime();
        this.showAlert(`${prompt.label}: PPE gear & ammo restocked (+25 HP)!`);
      } else if (station === 'warehouse_restock') {
        this.ammo = this.equippedTool === 'minigun' ? 120 : 30;
        this.reserveAmmo = 240;
        this.points += 15;
        this.sound.playWrenchClang();
        this.showAlert(`${prompt.label}: Engineering tools, spare parts & ammo restocked (+15 pts)!`);
      } else if (station === 'mechanical_repair') {
        this.turbines.forEach((t) => (t.health = Math.min(100, t.health + 25)));
        this.hydro.primaryDam.turbines.forEach((t) => (t.health = Math.min(100, t.health + 25)));
        this.points += 15;
        this.sound.playWrenchClang();
        this.showAlert(`${prompt.label}: Precision seals & turbine shafts serviced (+15 pts)!`);
      } else if (station === 'garage_service') {
        this.points += 15;
        this.sound.playWrenchClang();
        this.showAlert(`${prompt.label}: Hydraulic service lift & fleet diagnostics green (+15 pts)!`);
      } else if (station === 'parking_dispatch') {
        const parkSpot = this.playerPos.clone().add(new THREE.Vector3(3.2, 0, 2.5));
        parkSpot.y = this.world.getGroundHeight(parkSpot.x, parkSpot.y + 1, parkSpot.z);
        this.vehicleStates.atv.pos.copy(parkSpot);
        this.points += 5;
        this.sound.playPointChime();
        this.showAlert(`${prompt.label}: 4×4 Fleet ATV dispatched beside EV charging bay!`);
      } else if (station === 'drainage_gallery') {
        this.hydro.level330.tunnelFloodDepth = Math.max(0, this.hydro.level330.tunnelFloodDepth - 0.5);
        this.points += 15;
        this.sound.playValveGear();
        this.showAlert(`${prompt.label}: Sump pumps cycled & V-notch seepage nominal (+15 pts)!`);
      } else if (station === 'inspection_gallery') {
        this.points += 15;
        this.sound.playRadioBleep();
        this.showAlert(`${prompt.label}: Structural piezometers & plumb-line deflection logged (+15 pts)!`);
      } else if (station === 'prim_security') {
        this.points += 15;
        this.sound.playRadioBleep();
        this.showAlert(`${prompt.label}: Primary perimeter CCTV & access gates verified (+15 pts)!`);
      } else if (station === 'vortarix_jetty') {
        this.points += 15;
        this.sound.playPointChime();
        this.showAlert('Vortarix Jetty: Research moorings active — hike the eastern ridge trail or explore the western Sea Cave!');
      } else if (station === 'vortarix_cave') {
        this.points += 25;
        this.sound.playSonarPing();
        this.showAlert('Vortarix Sea Cave: Bioluminescent basalt veins resonate with the Hadal Cherenkov signature (+25 pts)!');
      } else if (station === 'vortarix_beacon') {
        this.points += 30;
        this.health = Math.min(this.maxHealth, this.health + 30);
        this.oxygenPct = 100;
        this.sound.playPointChime();
        this.showAlert('Vortarix Summit Beacon: Optical array synchronized across Deep Lake (+30 pts, +30 HP)!');
      }
    } else if (prompt.type === 'garage_door' && prompt.targetIndex !== undefined) {
      const gd = this.world.facilitiesBundle.garageDoors[prompt.targetIndex];
      if (gd) {
        gd.isOpen = !gd.isOpen;
        Object.assign(
          gd.wallBox,
          gd.isOpen
            ? { minX: 0, maxX: 0, minY: 999, maxY: 999, minZ: 0, maxZ: 0 }
            : gd.closedBounds
        );
        if (gd.statusMat) gd.statusMat.color.setHex(gd.isOpen ? 0x22c55e : 0xf59e0b);
        this.sound.playWrenchClang();
        this.showAlert(`${gd.label}: Roll-up bay shutter ${gd.isOpen ? 'OPENED' : 'CLOSED'}!`);
      }
    } else if (prompt.type === 'light_switch' && prompt.extraId) {
      const lz = this.world.facilitiesBundle.lights.find((l) => l.id === prompt.extraId);
      if (lz) {
        lz.lightsOn = !lz.lightsOn;
        lz.fixtureMat.color.setHex(lz.lightsOn ? lz.lightColor : 0x1e293b);
        if (lz.switchIndicatorMat) lz.switchIndicatorMat.color.setHex(lz.lightsOn ? 0x22c55e : 0xef4444);
        this.sound.playRadioBleep();
        this.showAlert(`${lz.facilityName}: Interior lights switched ${lz.lightsOn ? 'ON' : 'OFF'}!`);
      }
    } else if (prompt.type === 'emv_wheel' && prompt.targetIndex !== undefined) {
      const emv = this.hydro.level330.valves[prompt.targetIndex];
      if (emv) {
        emv.manualOverride = true;
        emv.targetOpening = (Math.round(emv.targetOpening / 25) * 25 + 25) % 125;
        this.sound.playValveGear();
        this.points += 10;
        this.showAlert(`${emv.label} Handwheel rotated -> ${emv.targetOpening}% Manual Override!`);
      }
    } else if (prompt.type === 'primary_intake_valve' && prompt.targetIndex !== undefined) {
      const idx = prompt.targetIndex;
      const nextOpen = !(this.hydro.primaryDam.lakeIntakeValvesOpen[idx] !== false);
      this.hydro.primaryDam.lakeIntakeValvesOpen[idx] = nextOpen;
      this.sound.playValveGear();
      this.points += 10;
      this.showAlert(
        `Deep-Lake Intake Tower ${idx + 1} (PT-${idx + 1}) ${nextOpen ? 'OPENED — Turbine fed!' : 'ISOLATED — Penstock closed!'}`
      );
    } else if (prompt.type === 'gorge_bypass_valve') {
      const cur = Math.round(this.hydro.primaryDam.gorgeBypassTarget / 25) * 25;
      const next = (cur + 25) % 125;
      this.hydro.primaryDam.gorgeBypassTarget = next;
      this.sound.playValveGear();
      this.points += 10;
      this.showAlert(`Twin Gorge Siphon Pipeline set to ${next}% flow!`);
    } else if (prompt.type === 'ladder') {
      // Snap smoothly up or down connected vertical ladder
      const ladder = this.world.expansion.ladders.find(
        (l) => Math.hypot(this.playerPos.x - l.x, this.playerPos.z - l.z) < l.radius + 1.8
      );
      if (ladder) {
        if (ladder.id.startsWith('main_dam_')) {
          this.showAlert('Secondary Dam ladder ready — hold [SPACE] to climb continuously.');
        } else {
          const nearTop = Math.abs(this.playerPos.y - ladder.maxY) < Math.abs(this.playerPos.y - ladder.minY);
          this.playerPos.y = nearTop ? ladder.minY : ladder.maxY + 0.05;
          this.playerPos.x = ladder.x;
          this.playerPos.z = ladder.z + (nearTop ? 0.8 : -0.6);
          this.playerVel.set(0, 0, 0);
          this.sound.playWrenchClang();
          this.showAlert(nearTop ? 'Climbed down steel ladder.' : 'Climbed ladder onto elevated catwalk!');
        }
      }
    } else if (prompt.type === 'extinguish' && prompt.targetIndex !== undefined) {
      const fire = this.world.expansion.fireClusters[prompt.targetIndex];
      if (fire && fire.active) {
        fire.intensity = Math.max(0, fire.intensity - 0.55);
        this.sound.playExtinguisherSpray();
        if (fire.intensity <= 0.05) {
          fire.active = false;
          fire.group.visible = false;
          this.hydro.grid.transformers.forEach((tx, idx) => {
            if (idx === prompt.targetIndex) tx.onFire = false;
          });
          this.points += 25;
          this.showAlert('Fire extinguished cleanly! (+25 pts)');
        } else {
          this.showAlert('Suppressing fire... Spray again or activate Firefighting Pump!');
        }
      }
    } else if (prompt.type === 'treatment_ctrl') {
      this.hydro.treatment.active = true;
      this.hydro.treatment.disinfectionActive = true;
      this.hydro.treatment.screeningHealth = 100;
      this.hydro.treatment.fault = false;
      this.points += 20;
      this.sound.playPointChime();
      this.showAlert('Water Treatment screens cleaned & chlorination restored (+20 pts)!');
    } else if (prompt.type === 'breaker' && prompt.targetIndex !== undefined) {
      if (prompt.targetIndex === 99) {
        this.hydro.grid.switchgearTripped = false;
        this.hydro.grid.blackoutActive = false;
        this.sound.playPointChime();
        this.showAlert('Main 230kV Grid Switchgear RESET — Grid synchronizing!');
      } else {
        const tx = this.hydro.grid.transformers[prompt.targetIndex];
        if (tx) {
          if (tx.onFire) {
            this.showAlert(`Extinguish fire on ${tx.label} before re-closing breaker!`);
          } else {
            tx.tripped = false;
            tx.health = 100;
            tx.tempC = 48;
            this.points += 20;
            this.sound.playPointChime();
            this.showAlert(`${tx.label} restored online! (+20 pts)`);
          }
        }
      }
    } else if (prompt.type === 'pump_skid' && prompt.targetIndex !== undefined) {
      const pump = this.hydro.pumps[prompt.targetIndex];
      if (pump) {
        if (pump.fault || pump.health < 50) {
          pump.fault = false;
          pump.health = 100;
          pump.running = true;
          this.points += 18;
          this.sound.playWrenchClang();
          this.showAlert(`${pump.name} repaired & started (+18 pts)!`);
        } else {
          pump.running = !pump.running;
          this.sound.playPointChime();
          this.showAlert(`${pump.name} ${pump.running ? 'STARTED' : 'STOPPED'}.`);
        }
      }
    } else if (prompt.type === 'rov_console') {
      this.rovDeployed = true;
      this.rovPiloting = !this.rovPiloting;
      this.inVehicle = false;
      this.sound.playSonarPing();
      this.showAlert(
        this.rovPiloting
          ? 'ROV Submersible launched! Pilot underwater to locate & repair reservoir leaks.'
          : 'ROV Telemetry returned to dock console.'
      );
    } else if (prompt.type === 'vehicle') {
      const vType = (prompt.extraId as VehicleType | undefined) ?? 'atv';
      if (this.inVehicle && this.activeVehicle === 'excavator' && this.disasterDirector.landslideBlocked &&
          this.vehicleStates.excavator.pos.z < -328) {
        this.disasterDirector.landslideBlocked = false;
        this.world.expansion.landslideGroup.visible = false;
        this.points += 50;
        this.sound.playWrenchClang();
        this.showAlert('Excavator cleared Gorge Landslide! (+50 pts)');
      } else {
        this.boardVehicle(vType);
      }
    } else if (prompt.type === 'landslide_clear') {
      this.disasterDirector.landslideBlocked = false;
      this.world.expansion.landslideGroup.visible = false;
      this.points += 40;
      this.sound.playWrenchClang();
      this.structural.repairSection('gorge_abutment', 30);
      this.showAlert('Gorge Road Landslide excavated & Connecting River flow restored! (+40 pts)');
    } else if (prompt.type === 'pipe_repair') {
      this.disasterDirector.rupturedPipeActive = false;
      this.hydro.level330.valves.forEach((v) => {
        v.ruptured = false;
        v.leaking = false;
      });
      this.world.expansion.pipeRuptureGroup.visible = false;
      this.structural.repairSection('emv_tunnel', 40);
      this.points += 35;
      this.sound.playWrenchClang();
      this.showAlert('Underground EMV Steel Pipe clamped & welded! (+35 pts)');
    } else if (prompt.type === 'underwater_repair' && prompt.targetIndex !== undefined) {
      const leak = this.world.expansion.underwaterLeaks[prompt.targetIndex];
      if (leak && leak.active) {
        leak.active = false;
        leak.group.visible = false;
        this.structural.repairSection('main_foundation', 30);
        this.points += 45;
        this.sound.playSonarPing();
        this.showAlert(`Underwater Intake / Foundation Leak #${leak.id} sealed! (+45 pts)`);
      }
    } else if (prompt.type === 'water_sample' && prompt.targetIndex !== undefined) {
      const probe = this.world.facilities.waterProbes[prompt.targetIndex];
      if (probe) {
        probe.sampled = true;
        (probe.beacon.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
        this.samplesCollected++;
        this.lastSampleTurbidityNtu = Number(this.hydro.treatment.turbidityNtu.toFixed(2));
        this.points += 25;
        this.sound.playBubble();
        this.showAlert(`${probe.label} sampled! Turbidity: ${this.lastSampleTurbidityNtu} NTU (+25 pts)`);
      }
    } else if (prompt.type === 'section_repair') {
      const weakest = [...this.structural.sections].sort((a, b) => a.structuralIntegrity - b.structuralIntegrity)[0];
      if (weakest) {
        this.structural.repairSection(weakest.id, 42);
        this.damIntegrity = Math.min(100, this.damIntegrity + 12);
        this.points += 30;
        this.sound.playWrenchClang();
        this.showAlert(`Workshop Reinforced ${weakest.name} to ${Math.round(weakest.structuralIntegrity)}% (+30 pts)!`);
      }
    } else if (prompt.type === 'crane_ctrl') {
      this.craneManualAngle += Math.PI / 4;
      this.craneSweepTimer = 2.0;
      this.sound.playValveGear();
      this.showAlert('Heavy Gantry Crane rotating over Spillway Yard!');
    } else if (prompt.type === 'cctv_terminal') {
      const nextId = this.activeCctvId === null ? 1 : (this.activeCctvId % this.world.facilities.cctvCameras.length) + 1;
      this.activeCctvId = nextId;
      this.sound.playRadioBleep();
      this.showAlert(`CCTV Feed Active: CAM-0${nextId}`);
    } else if (prompt.type === 'security_gate') {
      this.lockdownGatesClosed = !this.lockdownGatesClosed;
      this.applyLockdownGatePhysics(this.lockdownGatesClosed);
      this.sound.playWrenchClang();
      this.pushRadio('SEC', 'GATEHOUSE', `Security Lockdown Barrier ${this.lockdownGatesClosed ? 'ENGAGED' : 'OPENED'}.`);
      this.showAlert(`Approach Security Gate ${this.lockdownGatesClosed ? 'LOCKED DOWN' : 'OPENED'}!`);
    } else if (prompt.type === 'shelter_door') {
      this.shelterDoorOpen = !this.shelterDoorOpen;
      const dw = this.world.facilities.shelterDoorWall;
      const db = this.world.facilities.shelterDoorClosedBounds;
      if (this.shelterDoorOpen) {
        dw.minX = 0; dw.maxX = 0; dw.minY = 999; dw.maxY = 999; dw.minZ = 0; dw.maxZ = 0;
        this.health = Math.min(this.maxHealth, this.health + 25);
        this.oxygenPct = 100;
        this.showAlert('Blast Shelter opened · +25 HP Medical Triage applied!');
      } else {
        Object.assign(dw, db);
        this.showAlert('Emergency Blast Shelter Door SEALED!');
      }
      this.sound.playWrenchClang();
    } else if (prompt.type === 'build_spot' && prompt.extraId) {
      const slot = this.world.facilities.barrierSlots.find((b) => b.id === prompt.extraId);
      if (slot && !slot.built) {
        slot.built = true;
        slot.builtMesh.visible = true;
        slot.previewMesh.visible = false;
        Object.assign(slot.wallBox, slot.closedBounds);
        this.points += 35;
        this.sound.playWrenchClang();
        this.structural.logEvent('STRUCTURAL', 'info', `Constructed ${slot.label} (+35 pts).`);
        this.showAlert(`Constructed ${slot.label}! Flood protection active (+35 pts).`);
      }
    } else if (prompt.type === 'zipline') {
      this.grappleActive = false;
      this.onZipline = true;
      this.ziplineDirToOutpost = prompt.extraId === 'to_outpost';
      this.ziplineProgress = this.ziplineDirToOutpost ? 0 : 1;
      this.playerVel.set(0, 0, 0);
      this.sound.playValveGear();
      this.showAlert('Riding Canyon Zipline across Hydro Gorge! Press [Space] anytime to drop.');
    } else if (prompt.type === 'npc_c4' && prompt.targetIndex !== undefined) {
      if (this.botManager.defuseC4(prompt.targetIndex)) {
        this.points += 55;
        this.careerProfile.stats.raidsNeutralized++;
        this.persistCareer();
        this.sound.playPointChime();
        this.showAlert('C4 Explosive Defused cleanly! (+55 pts)');
      }
    } else if (prompt.type === 'scada_hack') {
      const isRaider =
        this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider';
      if (this.scadaHackActive) {
        if (!isRaider) {
          this.scadaHackActive = false;
          this.scadaHackRemaining = 0;
          this.scadaHackCooldown = 20;
          this.points += 65;
          this.careerProfile.stats.hacksThwarted++;
          this.persistCareer();
          this.mpClient.sendScadaHackCounter();
          this.sound.playPointChime();
          this.showAlert('SCADA HACK OVERRIDDEN! Spillway & EMV telemetry secured! (+65 pts)');
        } else {
          this.showAlert(`SCADA Breach already uploading (${Math.ceil(this.scadaHackRemaining)}s left)...`);
        }
      } else if (isRaider) {
        if (this.scadaHackCooldown > 0) {
          this.showAlert(`SCADA firewall cooling down (${Math.ceil(this.scadaHackCooldown)}s)`);
        } else {
          this.scadaHackActive = true;
          this.scadaHackRemaining = 15.0;
          this.scadaHackLocation = prompt.extraId || 'Main Control Room';
          this.mpClient.sendScadaHackStart(this.scadaHackLocation);
          this.sound.playElectricalTrip();
          this.pushRadio('SEC', 'INTRUSION-AI', `ALERT: SCADA Terminal Breach underway at ${this.scadaHackLocation}!`);
          this.showAlert(`SCADA HACK INITIATED at ${this.scadaHackLocation}! Complete in 15s to jam gates!`);
        }
      } else {
        this.showAlert('SCADA Core Secure — No active Raider intrusion detected.');
      }
    } else if (prompt.type === 'counter_hack') {
      this.scadaHackActive = false;
      this.scadaHackRemaining = 0;
      this.scadaHackCooldown = 20;
      this.points += 65;
      this.careerProfile.stats.hacksThwarted++;
      this.persistCareer();
      this.mpClient.sendScadaHackCounter();
      this.sound.playPointChime();
      this.showAlert('SCADA COUNTER-OVERRIDE COMPLETE! Breach neutralized! (+65 pts)');
    } else if (prompt.type === 'manual_seal_wheel') {
      const wIdx = prompt.targetIndex === 1 ? 1 : 0;
      this.manualWheelAnimTimers[wIdx] = 1.6;
      this.sound.playValveGear();
      // Mechanical handwheel operates physically even during digital SCADA lockout!
      this.hydro.level330.valves.forEach((v) => {
        v.manualOverride = true;
        v.targetOpening = 100;
        v.opening = Math.max(v.opening, 75);
      });
      this.waterLevel = Math.max(205, this.waterLevel - 18);
      if (this.breachActive || this.waterLevel >= this.safetyLevel - 10 || this.fractures.some((f) => f.active)) {
        this.triggerEmergencyDamSeal();
      } else {
        this.points += 40;
        this.persistCareer();
        this.showAlert(`Mechanical Gallery Handwheel #${wIdx + 1} turned — Pressure relief open (+40 pts)`);
      }
    } else if (prompt.type === 'spillway_gate' && prompt.targetIndex !== undefined) {
      const g = this.hydro.compositeDam.spillwayGates[prompt.targetIndex];
      if (g) {
        if (this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider') {
          this.hydro.damageCompositeTarget('spillway_gate', prompt.targetIndex, 42);
          this.points += 20;
          this.sound.playExplosion();
          this.showAlert(`${g.label} hoist sabotaged! (+20 pts)`);
        } else if (g.jammed || g.sabotaged || g.health < 75) {
          this.hydro.repairCompositeTarget('spillway_gate', prompt.targetIndex, 55);
          this.points += 22;
          this.sound.playWrenchClang();
          this.showAlert(`${g.label} repaired & unjammed! (+22 pts)`);
        } else {
          g.targetOpening = g.targetOpening >= 90 ? 0 : g.targetOpening >= 45 ? 100 : 50;
          this.sound.playValveGear();
          this.showAlert(`${g.label} set to ${g.targetOpening}% opening!`);
        }
      }
    } else if (prompt.type === 'conduit_valve') {
      const c = this.hydro.compositeDam.conduit;
      if (this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider') {
        this.hydro.damageCompositeTarget('conduit', 0, 40);
        this.points += 20;
        this.sound.playExplosion();
        this.showAlert('Conduit Outlet Valve sabotaged! (+20 pts)');
      } else if (c.jammed || c.outletHealth < 75 || c.conduitPipeHealth < 75) {
        this.hydro.repairCompositeTarget('conduit', 0, 55);
        this.points += 25;
        this.sound.playWrenchClang();
        this.showAlert('Conduit Intake, Pipe & Outlet Valve repaired! (+25 pts)');
      } else {
        c.outletValveOpening = c.outletValveOpening >= 90 ? 0 : c.outletValveOpening >= 45 ? 100 : 50;
        this.sound.playValveGear();
        this.showAlert(`Conduit Outlet Valve set to ${c.outletValveOpening}%!`);
      }
    } else if (prompt.type === 'aux_spillway') {
      if (this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider') {
        this.hydro.damageCompositeTarget('aux_spillway', 0, 40);
        this.points += 20;
        this.sound.playExplosion();
        this.showAlert('Auxiliary Spillway weir obstructed! (+20 pts)');
      } else {
        this.hydro.repairCompositeTarget('aux_spillway', 0, 60);
        this.points += 25;
        this.sound.playWrenchClang();
        this.showAlert('Auxiliary Spillway cleared & concrete apron reinforced! (+25 pts)');
      }
    } else if (prompt.type === 'riprap_repair') {
      const zoneIdx = Math.max(
        0,
        this.hydro.compositeDam.riprapZones.findIndex((z) => z.id === prompt.extraId)
      );
      if (this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider') {
        this.hydro.damageCompositeTarget('riprap', zoneIdx, 35);
        this.points += 15;
        this.sound.playExplosion();
        this.showAlert('Erosion Riprap undermined! (+15 pts)');
      } else {
        const lbl = this.hydro.repairCompositeTarget('riprap', zoneIdx, 55);
        this.hydro.repairCompositeTarget('earthen', 0, 30);
        this.points += 24;
        this.sound.playWrenchClang();
        this.showAlert(`${lbl} armored with fresh granite riprap! (+24 pts)`);
      }
    } else if (prompt.type === 'vertical_gate' && prompt.targetIndex !== undefined) {
      const vg = this.hydro.largeDamWater.verticalLiftGates[prompt.targetIndex];
      if (vg) {
        if (vg.jammed || vg.health < 75) {
          this.hydro.repairLargeDamTarget('vertical_gate', prompt.targetIndex, 55);
          this.points += 22;
          this.sound.playWrenchClang();
          this.showAlert(`${vg.label} hoisting gantry repaired! (+22 pts)`);
        } else {
          vg.targetOpening = vg.targetOpening >= 90 ? 0 : vg.targetOpening >= 45 ? 100 : 50;
          this.sound.playValveGear();
          this.showAlert(`${vg.label} vertical lift set to ${vg.targetOpening}%!`);
        }
      }
    } else if (prompt.type === 'sluice_gate' && prompt.targetIndex !== undefined) {
      const sl = this.hydro.largeDamWater.sluiceOutlets[prompt.targetIndex];
      if (sl) {
        if (sl.jammed || sl.health < 75) {
          this.hydro.repairLargeDamTarget('sluice_gate', prompt.targetIndex, 55);
          this.points += 22;
          this.sound.playWrenchClang();
          this.showAlert(`${sl.label} hydraulic ram & seal repaired! (+22 pts)`);
        } else if (sl.sedimentLoadPct > 35 && !sl.sedimentFlushActive) {
          sl.sedimentFlushActive = true;
          sl.targetOpening = Math.max(sl.targetOpening, 65);
          this.sound.playValveGear();
          this.showAlert(`${sl.label} Sediment Flush activated! Discharging silt plume into Stilling Basin.`);
        } else {
          sl.targetOpening = sl.targetOpening >= 90 ? 0 : sl.targetOpening >= 45 ? 100 : 50;
          if (sl.targetOpening === 0) sl.sedimentFlushActive = false;
          this.sound.playValveGear();
          this.showAlert(`${sl.label} set to ${sl.targetOpening}% opening!`);
        }
      }
    } else if (prompt.type === 'outlet_works') {
      const ow = this.hydro.largeDamWater.outletWorks;
      if (ow.screenClogPct > 20 || ow.intakeScreenHealthPct < 85) {
        this.hydro.repairLargeDamTarget('intake_screen', 0, 55);
        this.points += 25;
        this.sound.playWrenchClang();
        this.showAlert('Outlet Works Trash-Rack Screens backwashed & cleared! (+25 pts)');
      } else {
        ow.irrigationValveTarget = ow.irrigationValveTarget >= 80 ? 25 : ow.irrigationValveTarget + 25;
        this.sound.playValveGear();
        this.showAlert(`Irrigation Distribution Canal valve set to ${ow.irrigationValveTarget}%!`);
      }
    }
    this.emitTelemetry();
  }

  private applyScadaBreachLockout(): void {
    this.scadaGatesJammedRemaining = 22.0;
    this.hydro.primaryDam.gates.forEach((g) => {
      g.jammed = true;
    });
    this.sound.playSirenWail();
    this.cinematicDirector.trigger('scada_breach', 'pip');
    this.structural.logEvent('SECURITY', 'critical', 'Raider SCADA Breach succeeded — Spillway & EMV controls locked for 22s!');
    this.showAlert('CRITICAL: RAIDER SCADA BREACH COMPLETE! Use Mechanical Handwheels in Gallery!');
  }

  public triggerManualDestructionSequence(): boolean {
    if (this.manualDestruction.active || this.disasterStage !== 'normal') {
      this.showAlert('Destruction sequence already active!');
      return false;
    }
    const started = this.manualDestruction.start();
    if (!started) return false;

    this.selfDestructUsed = true;
    this.sirenActive = true;
    this.lockdownGatesClosed = true;
    this.applyLockdownGatePhysics(true);

    // Raiders jam all 5 Primary Dam turbines (coasts smoothly down to JAMMED stop)
    this.hydro.primaryDam.turbines.forEach((pt) => {
      pt.active = false;
      pt.jammed = true;
      pt.health = 15;
    });
    this.hydro.primaryDam.alarmActive = true;
    this.waterLevel = Math.max(this.waterLevel, 252);
    this.hydro.primaryDam.upperReservoirLevel = Math.max(this.hydro.primaryDam.upperReservoirLevel, 102);

    this.sound.playExplosion();
    this.sound.playSirenWail();
    this.lastAnnouncement =
      'RAIDERS JAMMED PRIMARY DAM TURBINES! EVACUATE DAM · EVACUATE FACILITY · EMERGENCY LOCKDOWN · REACH EVACUATE BOATS!';
    this.pushRadio('PA', 'EMERGENCY COMMAND', this.lastAnnouncement);
    this.structural.logEvent(
      'SECURITY',
      'critical',
      'MANUAL DESTRUCTION SEQUENCE: Raiders jammed Primary Dam turbines! Water rising, holes forming, 30s countdown active.'
    );
    this.showAlert('RAIDERS JAMMED PRIMARY DAM TURBINES! 30s COUNTDOWN — REACH EVACUATION BOATS!');
    this.emitTelemetry();
    return true;
  }

  public triggerEmergencyDamSeal(): void {
    this.manualDestruction.reset();
    this.selfDestructUsed = false;
    this.breachActive = false;
    this.evacuationActive = false;
    this.sirenActive = false;
    this.lockdownGatesClosed = false;
    this.applyLockdownGatePhysics(false);
    this.disasterStage = 'normal';
    this.waterLevel = Math.min(this.waterLevel, 248);
    this.damIntegrity = Math.max(this.damIntegrity, 92);
    this.hydro.primaryDam.gates.forEach((g) => {
      g.jammed = false;
      g.targetOpening = 20;
    });
    this.hydro.primaryDam.turbines.forEach((pt) => {
      pt.active = true;
      pt.jammed = false;
      pt.health = 100;
    });
    this.clearAllFractures();
    this.hydro.grid.blackoutActive = false;
    this.hydro.grid.switchgearTripped = false;
    this.world.expansion.fireClusters.forEach((f) => {
      f.active = false;
      f.group.visible = false;
    });
    this.disasterDirector.activeDisasters = [];
    this.floodSurgeY = 0;
    this.world.waterMesh.position.y = 0;
    this.world.secondaryWaterMesh.position.y = 0;
    this.points += 180;
    this.careerProfile.stats.repairsCompleted++;
    this.persistCareer();
    this.sound.playPointChime();
    this.cinematicDirector.trigger('emergency_seal');
    this.structural.logEvent('STRUCTURAL', 'info', 'Emergency Dam Sealing executed — Basin stabilized & wall secured!');
    this.showAlert('EMERGENCY DAM SEALING EXECUTED! Basin stabilized & crest sealed! (+180 pts)');
    this.emitTelemetry();
  }

  public skipCinematic(): void {
    this.cinematicDirector.skip();
    this.emitTelemetry();
  }

  public dismissCinematic(): void {
    this.cinematicDirector.dismissCompletely();
    this.emitTelemetry();
  }

  public toggleCinematicPip(): void {
    this.cinematicDirector.toggleFlyoverPip();
    this.emitTelemetry();
  }

  public setCinematicPreference(pref: CinematicPreference): void {
    this.cinematicDirector.preference = pref;
    this.emitTelemetry();
  }

  public triggerCinematicEvent(kind: CinematicEventKind): void {
    if (kind === 'emergency_seal') {
      this.triggerEmergencyDamSeal();
      return;
    }
    const item = CINEMATIC_EVENT_CATALOG.find((c) => c.kind === kind);
    if (kind === 'breach_imminent') {
      this.waterLevel = Math.max(this.waterLevel, this.safetyLevel + 8);
    } else if (kind === 'dam_collapse') {
      this.damIntegrity = 0;
      this.waterLevel = Math.max(this.waterLevel, this.criticalLevel + 2);
    } else if (kind === 'scada_breach') {
      this.applyScadaBreachLockout();
      this.emitTelemetry();
      return;
    } else if (item?.mappedDisaster) {
      this.disasterDirector.triggerDisaster(item.mappedDisaster, 3, this.getDisasterCallbacks());
    }
    this.cinematicDirector.trigger(kind);
    this.emitTelemetry();
  }

  public setOnOpenTablet(cb: () => void): void {
    this.onOpenTabletCb = cb;
  }

  public useTabletAction(
    action: string,
    targetIdx = 0,
    extraValue?: number | string
  ): void {
    this.sound.resume();
    if (action === 'reset_career_stats') {
      this.careerProfile = resetCareerProfile();
      this.points = this.careerProfile.points;
      this.unlockedRoles = [...this.careerProfile.unlockedRoles];
      this.ownedPasses = [...this.careerProfile.ownedPasses];
      this.showAlert('Career Milestones & Stats reset cleanly.');
      this.emitTelemetry();
      return;
    }

    if (action === 'join_room' && typeof extraValue === 'string') {
      this.joinMultiplayerRoom(extraValue);
      return;
    }

    const isDamAdmin = this.role === 'admin_dam';
    const isSecAdmin = this.role === 'admin_security';

    if (
      this.scadaGatesJammedRemaining > 0 &&
      !isDamAdmin &&
      (action === 'primary_turbine_toggle' || action === 'emv_set' || action === 'primary_gate_set')
    ) {
      this.showAlert(`SCADA LOCKED BY RAIDER BREACH (${Math.ceil(this.scadaGatesJammedRemaining)}s remaining)!`);
      return;
    }

    if (action === 'primary_turbine_toggle') {
      const pt = this.hydro.primaryDam.turbines[targetIdx];
      if (!pt) return;
      pt.active = typeof extraValue === 'boolean' ? extraValue : !pt.active;
      if (pt.active && pt.health <= 20) pt.health = 65;
      if (pt.active) pt.jammed = false;
      pt.status = pt.jammed || pt.health <= 20
        ? 'JAMMED'
        : pt.active
        ? (pt.rpmRatio ?? 0) >= 0.995 ? 'RUNNING' : 'RESTARTING'
        : (pt.rpmRatio ?? 1) > 0.005 ? 'SHUTTING_DOWN' : 'STOPPED';
      if (!this.isRemoteUpdate) {
        this.mpClient.sendDamAction('primary_turbine_toggle', targetIdx, pt.active);
      }
      this.sound.playWrenchClang();
      this.showAlert(`Primary Dam Turbine PT-${pt.id} switched ${pt.active ? 'ON' : 'OFF'}!`);
    } else if (action === 'toggle_turbine') {
      const tb = this.turbines[targetIdx];
      if (!tb) return;
      if (!isDamAdmin && !this.isRemoteUpdate && this.tabletTurbineCooldown > 0) {
        this.showAlert(`Turbine switch recharging (${Math.ceil(this.tabletTurbineCooldown)}s)`);
        return;
      }
      tb.active = typeof extraValue === 'boolean' ? extraValue : !tb.active;
      if (tb.active && tb.health <= 20) tb.health = 50;
      if (tb.active) tb.jammed = false;
      tb.status = tb.jammed || tb.health <= 20
        ? 'JAMMED'
        : tb.active
        ? (tb.rpmRatio ?? 0) >= 0.995 ? 'RUNNING' : 'RESTARTING'
        : (tb.rpmRatio ?? 1) > 0.005 ? 'SHUTTING_DOWN' : 'STOPPED';
      if (!isDamAdmin && !this.isRemoteUpdate) this.tabletTurbineCooldown = 12;
      if (!this.isRemoteUpdate) this.mpClient.sendDamAction('toggle_turbine', targetIdx, tb.active);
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
        tb.jammed = false;
        tb.underAttack = false;
        this.showAlert(`ADMIN OVERRIDE: Turbine ${tb.id} restored to 100%!`);
      } else {
        tb.health = Math.min(75, tb.health + 15);
        tb.active = tb.health > 20;
        if (tb.health > 20) tb.jammed = false;
        this.tabletTurbineCooldown = 20;
        this.showAlert(`Tablet Pulse: Turbine ${tb.id} boosted to ${Math.round(tb.health)}% (Wrench needed for 100%)`);
      }
      this.sound.playWrenchClang();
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
      this.manualDestruction.reset();
      this.damIntegrity = 100;
      this.breachActive = false;
      this.disasterStage = 'normal';
      this.evacuationActive = false;
      this.selfDestructUsed = false;
      this.nukeUsed = false;
      this.sirenActive = false;
      this.lockdownGatesClosed = false;
      this.applyLockdownGatePhysics(false);
      this.reconstructionProgress = 0;
      this.reconstructionPhaseLabel = 'IDLE';
      this.impactStatusText = null;
      this.reconstructionManager.reset();
      this.structural.reset();
      this.clearAllFractures();
      this.waterLevel = Math.min(this.waterLevel, 240);
      this.floodSurgeY = 0;
      this.world.waterMesh.position.y = 0;
      this.world.secondaryWaterMesh.position.y = 0;
      this.world.damCenterBreakGroup.visible = true;
      this.world.damCenterBreakGroup.scale.set(1, 1, 1);
      this.world.damCenterWallBox.minY = 0;
      this.world.damCenterWallBox.maxY = 70;
      for (const pw of this.world.damCenterParapetWallBoxes) {
        pw.minY = 70.2;
        pw.maxY = 71.8;
      }
      this.world.bigHoleGroup.visible = false;
      this.world.bigHoleGroup.scale.set(1, 1, 1);
      this.world.tidalWaveMesh.visible = false;
      this.world.craneGroup.rotation.y = 0;
      this.world.breachDebrisPool.forEach((d) => {
        d.mesh.visible = false;
        d.mesh.scale.setScalar(1);
      });
      this.world.breachMistSprites.forEach((sp) => (sp.visible = false));
      this.world.waveCrestSprites.forEach((sp) => (sp.visible = false));
      this.hydro.reset();
      this.disasterDirector.reset(this.hydro.difficulty);
      this.world.expansion.landslideGroup.visible = false;
      this.world.expansion.pipeRuptureGroup.visible = false;
      this.world.expansion.fireClusters.forEach((f) => {
        f.active = false;
        f.group.visible = false;
      });
      this.world.expansion.underwaterLeaks.forEach((l) => {
        l.active = false;
        l.group.visible = false;
      });
      this.turbines.forEach((t) => {
        t.health = 100;
        t.active = true;
        t.underAttack = false;
      });
      this.turrets.forEach((tr) => {
        tr.health = 100;
        tr.active = true;
      });
      this.hydro.repairCompositeTarget('all');
      this.sound.playPointChime();
      this.showAlert('ADMIN DAM OVERRIDE: Both Dams, Composite Spillways, Switchyard, Pumps & Treatment Restored!');
    } else if (action === 'admin_water_up' && isDamAdmin) {
      this.waterLevel = Math.min(this.criticalLevel + 10, this.waterLevel + 35);
      this.showAlert(`ADMIN: Secondary Dam Water Level raised to ${Math.round(this.waterLevel)}`);
    } else if (action === 'admin_water_down' && isDamAdmin) {
      this.waterLevel = Math.max(125, this.waterLevel - 40);
      this.showAlert(`ADMIN: Secondary Dam Water Level drained to ${Math.round(this.waterLevel)}`);
    } else if (action === 'primary_gate_set') {
      const g = this.hydro.primaryDam.gates[targetIdx];
      if (g) {
        g.targetOpening = THREE.MathUtils.clamp(Number(extraValue ?? (g.targetOpening > 50 ? 0 : 100)), 0, 100);
        g.jammed = false;
        this.sound.playValveGear();
      }
    } else if (action === 'primary_toggle_auto') {
      this.hydro.primaryDam.autoSpillway = !this.hydro.primaryDam.autoSpillway;
      this.sound.playPointChime();
    } else if (action === 'emv_set') {
      const v = this.hydro.level330.valves[targetIdx];
      if (v) {
        v.manualOverride = true;
        v.targetOpening = THREE.MathUtils.clamp(Number(extraValue ?? (v.targetOpening > 50 ? 0 : 100)), 0, 100);
        this.sound.playValveGear();
      }
    } else if (action === 'emv_auto_toggle') {
      this.hydro.level330.autoEnabled = !this.hydro.level330.autoEnabled;
      this.hydro.level330.valves.forEach((v) => {
        v.manualOverride = false;
      });
      this.sound.playPointChime();
    } else if (action === 'emv_ack_alarm') {
      this.hydro.level330.alarmAcknowledged = true;
      this.sound.playPointChime();
    } else if (action === 'emv_threshold') {
      this.hydro.level330.resetThreshold = THREE.MathUtils.clamp(Number(extraValue ?? 312), 260, 326);
    } else if (action === 'pump_toggle') {
      const p = this.hydro.pumps[targetIdx];
      if (p) {
        p.running = !p.running;
        if (p.fault) {
          p.fault = false;
          p.health = 100;
        }
        this.sound.playPointChime();
      }
    } else if (action === 'treatment_toggle') {
      this.hydro.treatment.active = !this.hydro.treatment.active;
      this.sound.playPointChime();
    } else if (action === 'treatment_repair') {
      this.hydro.treatment.screeningHealth = 100;
      this.hydro.treatment.disinfectionActive = true;
      this.hydro.treatment.fault = false;
      this.sound.playWrenchClang();
    } else if (action === 'grid_reset_breaker') {
      this.hydro.grid.switchgearTripped = false;
      this.hydro.grid.blackoutActive = false;
      this.hydro.grid.transformers.forEach((tx) => {
        if (!tx.onFire) {
          tx.tripped = false;
          tx.health = 100;
          tx.tempC = 48;
        }
      });
      this.sound.playPointChime();
      this.showAlert('Grid Switchgear & Transformers reset.');
    } else if (action === 'grid_toggle_diesel') {
      this.hydro.grid.dieselBackupActive = !this.hydro.grid.dieselBackupActive;
      this.sound.playPointChime();
    } else if (action === 'set_difficulty' && typeof extraValue === 'string') {
      const diff = extraValue as DifficultyMode;
      this.hydro.difficulty = diff;
      this.disasterDirector.setDifficulty(diff);
      this.sound.playPointChime();
      this.showAlert(`Operations Difficulty set to ${diff.toUpperCase()}.`);
    } else if (action === 'trigger_manual_destruction') {
      this.triggerManualDestructionSequence();
    } else if (action === 'trigger_disaster' && typeof extraValue === 'string') {
      if (extraValue === 'structural_collapse') {
        this.triggerManualDestructionSequence();
      } else {
        this.disasterDirector.triggerDisaster(extraValue as DisasterType, targetIdx || 2, this.getDisasterCallbacks());
      }
    } else if (action === 'rov_toggle') {
      this.rovDeployed = true;
      this.rovPiloting = !this.rovPiloting;
      this.inVehicle = false;
      this.sound.playSonarPing();
    } else if (action === 'rov_sonar') {
      this.rovSonarTimer = 2.0;
      this.sound.playSonarPing();
    } else if (action === 'teleport_sector' && typeof extraValue === 'string') {
      this.inVehicle = false;
      this.activeVehicle = null;
      this.rovPiloting = false;
      this.activeCctvId = null;
      this.playerVel.set(0, 0, 0);
      if (extraValue === 'primary_dam') this.playerPos.set(45, 88.2, -400);
      else if (extraValue === 'emv_tunnel') this.playerPos.set(54.5, 2.2, -3);
      else if (extraValue === 'switchyard') this.playerPos.set(74, 8.2, -15);
      else if (extraValue === 'treatment') this.playerPos.set(74.5, 8.2, 46);
      else if (extraValue === 'main_control') this.playerPos.set(-20, 8.2, -23.5);
      else if (extraValue === 'medical') this.playerPos.set(16, 8.2, 23.5);
      else if (extraValue === 'security') this.playerPos.set(44, 8.2, 22);
      else if (extraValue === 'workshop') this.playerPos.set(90, 8.2, 22);
      else if (extraValue === 'atv') {
        this.boardVehicle('atv');
      } else if (extraValue === 'helicopter') {
        this.boardVehicle('helicopter');
      } else if (extraValue === 'submarine') {
        this.boardVehicle('submarine');
      } else if (extraValue === 'submarine_deep') {
        this.boardVehicle('submarine_deep');
      } else if (extraValue === 'submarine_secondary') {
        this.boardVehicle('submarine_secondary');
      } else if (extraValue === 'boat') {
        this.boardVehicle('boat');
      } else if (extraValue === 'boat_primary') {
        this.boardVehicle('boat_primary');
      } else if (extraValue === 'boat_deep_lake') {
        this.boardVehicle('boat_deep_lake');
      } else if (extraValue === 'boat_ocean') {
        this.boardVehicle('boat_ocean');
      } else if (extraValue === 'excavator') {
        this.boardVehicle('excavator');
      } else if (extraValue === 'morning_glory') {
        this.playerPos.set(-96, 70.3, -41);
      } else if (extraValue === 'morning_glory_outlet') {
        this.playerPos.set(-80, 12.2, 8);
      }
      this.snapCameraNextFrame = true;
      this.sound.playPointChime();
      this.showAlert(`Dispatched to ${this.world.getLocationName(this.playerPos.x, this.playerPos.y, this.playerPos.z)}!`);
    } else if (action === 'set_game_mode' && typeof extraValue === 'string') {
      this.setGameMode(extraValue as GameModeId);
    } else if (action === 'set_viz_mode' && typeof extraValue === 'string') {
      this.setVisualizationMode(extraValue as VisualizationMode);
    } else if (action === 'set_spillway_inspection' && typeof extraValue === 'string') {
      this.setSpillwayInspectionMode(extraValue as SpillwayInspectionMode);
    } else if (action === 'open_primary_inflow_test') {
      this.hydro.primaryDam.turbines.forEach((t) => {
        t.active = true;
      });
      this.hydro.primaryDam.lakeIntakeValvesOpen = [true, true, true];
      this.hydro.primaryDam.gorgeBypassTarget = 100;
      this.sound.playValveGear();
      this.showAlert('Primary Dam 5 Turbines & Siphon opened 100% to feed Primary Reservoir!');
    } else if (action === 'composite_gate_set') {
      const g = this.hydro.compositeDam.spillwayGates[targetIdx];
      if (g) {
        g.targetOpening = THREE.MathUtils.clamp(Number(extraValue ?? (g.targetOpening > 50 ? 0 : 100)), 0, 100);
        g.jammed = false;
        this.sound.playValveGear();
      }
    } else if (action === 'composite_gate_toggle_auto') {
      const anyOpen = this.hydro.compositeDam.spillwayGates.some((g) => g.targetOpening > 20);
      const nextTarget = anyOpen ? 0 : 75;
      this.hydro.compositeDam.spillwayGates.forEach((g) => {
        g.jammed = false;
        g.targetOpening = nextTarget;
      });
      this.sound.playPointChime();
    } else if (action === 'composite_conduit_set') {
      this.hydro.compositeDam.conduit.outletValveTarget = THREE.MathUtils.clamp(
        Number(extraValue ?? (this.hydro.compositeDam.conduit.outletValveTarget > 50 ? 0 : 100)),
        0,
        100
      );
      this.hydro.compositeDam.conduit.jammed = false;
      this.sound.playValveGear();
    } else if (action === 'composite_repair_all') {
      this.hydro.repairCompositeTarget('all');
      this.sound.playWrenchClang();
      this.showAlert('All Composite Dam Spillway Gates, Conduit & Riprap repaired to 100%!');
    } else if (action === 'composite_repair_target' && typeof extraValue === 'string') {
      const lbl = this.hydro.repairCompositeTarget(
        extraValue as 'spillway_gate' | 'conduit' | 'aux_spillway' | 'riprap' | 'earthen',
        targetIdx,
        55
      );
      this.sound.playWrenchClang();
      this.showAlert(`${lbl} reinforced!`);
    } else if (action === 'dispatch_ocean_habitat' && typeof extraValue === 'string') {
      const hab = OCEAN_HABITATS.find((h) => h.id === (extraValue as OceanHabitatId)) ?? OCEAN_HABITATS[0];
      this.oceanExpeditionActive = true;
      this.rovPiloting = false;
      this.boardVehicle('submarine');
      const subState = this.vehicleStates.submarine;
      subState.pos.set(hab.center[0], hab.center[1], hab.center[2]);
      this.playerPos.set(hab.center[0], hab.center[1] + 0.4, hab.center[2]);
      this.sound.playSonarPing();
      this.showAlert(`Ocean Submarine deployed to ${hab.name} (${hab.depthRangeM[0]}-${hab.depthRangeM[1]}m)!`);
    } else if (action === 'exit_ocean_expedition') {
      this.oceanExpeditionActive = false;
      this.inVehicle = false;
      this.activeVehicle = null;
      this.isSwimming = false;
      this.inConduitPipe = null;
      this.vehicleStates.submarine.pos.set(-36, 48, -112);
      this.playerPos.set(-20, 8.2, -23.5);
      this.playerVel.set(0, 0, 0);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.visible = true;
      this.sound.playPointChime();
      this.showAlert('Ocean Expedition concluded — Returned to Main Control Deck.');
    } else if (action === 'vertical_gate_set') {
      const vg = this.hydro.largeDamWater.verticalLiftGates[targetIdx];
      if (vg) {
        vg.targetOpening = THREE.MathUtils.clamp(Number(extraValue ?? (vg.targetOpening > 50 ? 0 : 100)), 0, 100);
        vg.jammed = false;
        this.sound.playValveGear();
      }
    } else if (action === 'sluice_gate_set') {
      const sl = this.hydro.largeDamWater.sluiceOutlets[targetIdx];
      if (sl) {
        sl.targetOpening = THREE.MathUtils.clamp(Number(extraValue ?? (sl.targetOpening > 50 ? 0 : 100)), 0, 100);
        sl.jammed = false;
        if (sl.targetOpening <= 5) sl.sedimentFlushActive = false;
        this.sound.playValveGear();
      }
    } else if (action === 'sluice_flush_toggle') {
      const sl = this.hydro.largeDamWater.sluiceOutlets[targetIdx];
      if (sl) {
        sl.sedimentFlushActive = !sl.sedimentFlushActive;
        if (sl.sedimentFlushActive) {
          sl.targetOpening = Math.max(sl.targetOpening, 70);
          sl.jammed = false;
          this.showAlert(`${sl.label} Sediment Flush ACTIVE — discharging silt into Stilling Basin.`);
        }
        this.sound.playValveGear();
      }
    } else if (action === 'outlet_irrigation_set') {
      this.hydro.largeDamWater.outletWorks.irrigationValveTarget = THREE.MathUtils.clamp(
        Number(extraValue ?? 45),
        0,
        100
      );
      this.sound.playValveGear();
    } else if (action === 'outlet_secondary_set') {
      this.hydro.largeDamWater.outletWorks.secondaryFeedValveTarget = THREE.MathUtils.clamp(
        Number(extraValue ?? 25),
        0,
        100
      );
      this.sound.playValveGear();
    } else if (action === 'outlet_clean_screens') {
      this.hydro.repairLargeDamTarget('intake_screen', 0, 60);
      this.sound.playWrenchClang();
      this.showAlert('Outlet Works Intake Trash-Rack Screens backwashed & cleared!');
    } else if (action === 'large_dam_repair_all') {
      this.hydro.repairLargeDamTarget('all');
      this.hydro.repairCompositeTarget('all');
      this.sound.playWrenchClang();
      this.showAlert('All Spillway Gates, Sluice Outlets & Intake Screens restored to 100%!');
    } else if (action === 'set_cctv') {
      this.activeCctvId = targetIdx > 0 ? targetIdx : null;
      this.sound.playRadioBleep();
    } else if (action === 'repair_section' && typeof extraValue === 'string') {
      const s = this.structural.repairSection(extraValue as StructuralSectionId, 45);
      if (s) {
        this.sound.playWrenchClang();
        this.showAlert(`Structural Crew reinforced ${s.name} -> ${Math.round(s.structuralIntegrity)}%`);
      }
    } else if (action === 'toggle_siren') {
      this.sirenActive = !this.sirenActive;
      if (this.sirenActive) this.sound.playSirenWail();
      this.pushRadio('PA', 'COMMAND', `Emergency Sirens ${this.sirenActive ? 'ACTIVATED' : 'SILENCED'}.`);
    } else if (action === 'toggle_lockdown') {
      this.lockdownGatesClosed = !this.lockdownGatesClosed;
      this.applyLockdownGatePhysics(this.lockdownGatesClosed);
      this.sound.playWrenchClang();
      this.pushRadio('SEC', 'COMMAND', `Facility Security Lockdown ${this.lockdownGatesClosed ? 'ENGAGED' : 'CLEARED'}.`);
    } else if (action === 'broadcast_pa' && typeof extraValue === 'string') {
      this.lastAnnouncement = extraValue;
      this.sound.playRadioBleep();
      this.pushRadio('PA', 'PA-SYSTEM', extraValue);
      this.showAlert(`PA BROADCAST: ${extraValue}`);
    } else if (action === 'set_time_of_day' && typeof extraValue === 'string') {
      this.updateGraphicsSettings({ ...this.graphics, timeOfDay: extraValue as TimeOfDay });
      this.showAlert(`Weather / Time set to ${extraValue.toUpperCase()}.`);
    } else if (action === 'toggle_rain') {
      this.updateGraphicsSettings({ ...this.graphics, rainEnabled: !this.graphics.rainEnabled });
    } else if (action === 'build_barrier' && typeof extraValue === 'string') {
      const slot = this.world.facilities.barrierSlots.find((b) => b.id === extraValue);
      if (slot && !slot.built) {
        slot.built = true;
        slot.builtMesh.visible = true;
        slot.previewMesh.visible = false;
        Object.assign(slot.wallBox, slot.closedBounds);
        this.sound.playWrenchClang();
        this.showAlert(`Constructed ${slot.label}!`);
      }
    } else if (action === 'board_vehicle' && typeof extraValue === 'string') {
      this.boardVehicle(extraValue as VehicleType);
    } else if (action === 'clear_all_disasters') {
      this.disasterDirector.reset(this.hydro.difficulty);
      this.sirenActive = false;
      this.cinematicDirector.clearEscape();
      this.structural.logEvent('DISASTER', 'info', 'All active disasters cleared by Command Center.');
      this.showAlert('All active disasters cleared.');
    } else if (action === 'trigger_cinematic_event' && typeof extraValue === 'string') {
      this.triggerCinematicEvent(extraValue as CinematicEventKind);
      return;
    } else if (action === 'set_cinematic_pref' && typeof extraValue === 'string') {
      this.setCinematicPreference(extraValue as CinematicPreference);
      return;
    } else if (action === 'emergency_seal_dam') {
      this.triggerEmergencyDamSeal();
      return;
    } else if (action === 'save_aquatic_eco') {
      const data = this.fortyCreatures.serialize();
      saveAquaticEcosystemState(data);
      this.lastAquaticSaveIso = data.savedAtIso;
      this.sound.playPointChime();
      this.showAlert('Saved all 40 aquatic creatures across Deep Lake, Primary & Secondary Reservoirs!');
    } else if (action === 'reset_aquatic_eco') {
      clearAquaticEcosystemSave();
      this.fortyCreatures.resetToInitialHabitats();
      this.lastAquaticSaveIso = null;
      this.sound.playPointChime();
      this.showAlert('Restored all 40 creatures to initial isolated zone habitats.');
    } else if (action === 'dive_deep_lake') {
      this.oceanExpeditionActive = false;
      this.rovPiloting = false;
      this.activeCctvId = null;
      if (!this.inVehicle || this.activeVehicle !== 'submarine_deep') {
        this.boardVehicle('submarine_deep');
      }
      this.vehicleStates.submarine_deep.pos.set(-14, 72, -492);
      this.vehicleStates.submarine_deep.yaw = Math.PI;
      this.playerPos.set(-14, 72.4, -492);
      this.sound.playSonarPing();
      this.showAlert('Deep Lake Bathyscaphe deployed (9 Abyssal Giants · 400–820m)! [Shift/Down] Dive · [Space/Up] Ascend');
    } else if (action === 'dive_primary_pods') {
      this.oceanExpeditionActive = false;
      this.rovPiloting = false;
      this.activeCctvId = null;
      if (!this.inVehicle || this.activeVehicle !== 'submarine') {
        this.boardVehicle('submarine');
      }
      this.vehicleStates.submarine.pos.set(8, 38, -146);
      this.vehicleStates.submarine.yaw = 0;
      this.playerPos.set(8, 38.4, -146);
      this.sound.playSonarPing();
      this.showAlert('Primary Submarine deployed to Reservoir Pods (21 Creatures · Alpha/Beta/Gamma Pods)!');
    } else if (action === 'dive_secondary_pack') {
      this.oceanExpeditionActive = false;
      this.rovPiloting = false;
      this.activeCctvId = null;
      if (!this.inVehicle || this.activeVehicle !== 'submarine_secondary') {
        this.boardVehicle('submarine_secondary');
      }
      this.vehicleStates.submarine_secondary.pos.set(-34, -2.0, 82);
      this.vehicleStates.submarine_secondary.yaw = 0;
      this.playerPos.set(-34, -1.6, 82);
      this.sound.playSonarPing();
      this.showAlert('Secondary Reservoir Micro-Sub deployed (10 Littoral Pack-Hunters · Press [E] anytime for Scuba dive)!');
    } else if (action === 'toggle_vision_mode') {
      this.toggleAquaticVisionMode();
    } else if (action === 'tiamat_acoustic_test') {
      this.tiamatAcousticBoost = true;
      this.sound.playTiamatInfrasound(6.8, 0.85);
      this.showAlert('Acoustic Resonance Test Triggered near Deep Gorge Intakes — Monitoring Tiamat-Prime Response!');
    } else if (action === 'toggle_facility_light' && typeof extraValue === 'string') {
      if (extraValue === 'ALL_ON' || extraValue === 'ALL_OFF') {
        const turnOn = extraValue === 'ALL_ON';
        for (const lz of this.world.facilitiesBundle.lights) {
          lz.lightsOn = turnOn;
          lz.fixtureMat.color.setHex(turnOn ? lz.lightColor : 0x1e293b);
          if (lz.switchIndicatorMat) lz.switchIndicatorMat.color.setHex(turnOn ? 0x22c55e : 0xef4444);
        }
        this.sound.playRadioBleep();
        this.showAlert(`All ${this.world.facilitiesBundle.lights.length} facility lighting zones switched ${turnOn ? 'ON' : 'OFF'}.`);
      } else {
        const lz = this.world.facilitiesBundle.lights.find((l) => l.id === extraValue);
        if (lz) {
          lz.lightsOn = !lz.lightsOn;
          lz.fixtureMat.color.setHex(lz.lightsOn ? lz.lightColor : 0x1e293b);
          if (lz.switchIndicatorMat) lz.switchIndicatorMat.color.setHex(lz.lightsOn ? 0x22c55e : 0xef4444);
          this.sound.playRadioBleep();
        }
      }
    } else if (action === 'toggle_garage_door') {
      const gd =
        typeof extraValue === 'string'
          ? this.world.facilitiesBundle.garageDoors.find((g) => g.id === extraValue)
          : this.world.facilitiesBundle.garageDoors[targetIdx];
      if (gd) {
        gd.isOpen = !gd.isOpen;
        Object.assign(
          gd.wallBox,
          gd.isOpen
            ? { minX: 0, maxX: 0, minY: 999, maxY: 999, minZ: 0, maxZ: 0 }
            : gd.closedBounds
        );
        if (gd.statusMat) gd.statusMat.color.setHex(gd.isOpen ? 0x22c55e : 0xf59e0b);
        this.sound.playWrenchClang();
      }
    } else if (action === 'teleport_facility' && typeof extraValue === 'string') {
      const rec = this.world.facilitiesBundle.records.find((r) => r.id === extraValue);
      if (rec) {
        this.inVehicle = false;
        this.activeVehicle = null;
        this.rovPiloting = false;
        this.activeCctvId = null;
        this.playerVel.set(0, 0, 0);
        this.playerPos.set(rec.teleportPos.x, rec.teleportPos.y, rec.teleportPos.z);
        this.snapCameraNextFrame = true;
        this.sound.playPointChime();
        this.showAlert(`Arrived at ${rec.name}!`);
      }
    } else if (
      (action === 'relocate_building' ||
        action === 'rotate_building' ||
        action === 'scale_building' ||
        action === 'reset_building') &&
      typeof extraValue === 'string'
    ) {
      let buildingId = extraValue;
      let parsed: { id?: string; x?: number; z?: number; rotDeg?: number; scale?: number } | null = null;
      if (extraValue.startsWith('{')) {
        try {
          parsed = JSON.parse(extraValue);
          if (parsed?.id) buildingId = parsed.id;
        } catch {
          parsed = null;
        }
      }
      const rb = this.world.facilitiesBundle.relocatables.find((r) => r.id === buildingId);
      if (!rb) {
        this.relocateFeedback = `Building "${buildingId}" not found.`;
      } else {
        const cur = rb.currentTransform;
        let nextX = parsed?.x ?? cur.x;
        let nextZ = parsed?.z ?? cur.z;
        let nextRot = parsed?.rotDeg ?? cur.rotDeg;
        let nextScale = parsed?.scale ?? cur.scale;

        if (action === 'rotate_building' && parsed?.rotDeg === undefined) {
          nextRot = (cur.rotDeg + 90) % 360;
        } else if (action === 'reset_building') {
          nextX = rb.defaultTransform.x;
          nextZ = rb.defaultTransform.z;
          nextRot = rb.defaultTransform.rotDeg;
          nextScale = rb.defaultTransform.scale;
        }

        const res = validateAndApplyRelocation(
          this.world.facilitiesBundle.relocatables,
          this.world.facilitiesBundle.records,
          rb.id,
          nextX,
          nextZ,
          nextRot,
          nextScale,
          this.world.getTerrainHeight
        );

        if (res.ok) {
          if (rb.id === 'prim_garage') {
            this.syncPrimaryGarageBayAnchors(rb);
          }
          this.relocateFeedback = `${rb.name} moved to X:${Math.round(nextX)} Z:${Math.round(nextZ)} (${Math.round(nextRot)}°, ${nextScale.toFixed(2)}x)`;
          this.sound.playPointChime();
          this.showAlert(this.relocateFeedback);
        } else {
          this.relocateFeedback = res.reason ?? 'Relocation blocked by no-build clearance!';
          this.sound.playRadioBleep();
          this.showAlert(this.relocateFeedback);
        }
      }
    } else if (action === 'trigger_voraxis_ability' && typeof extraValue === 'string') {
      this.triggerVoraxisAbility(extraValue as VoraxisAbilityId);
    }
    this.emitTelemetry();
  }

  private syncPrimaryGarageBayAnchors(rb: DamWorld['facilitiesBundle']['relocatables'][number]): void {
    const t = rb.currentTransform;
    const rad = (t.rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const toWorldXZ = (lx: number, lz: number) => ({
      x: t.x + lx * t.scale * cos + lz * t.scale * sin,
      z: t.z - lx * t.scale * sin + lz * t.scale * cos,
    });
    const bayLocalXs = [-2.8, 2.8];
    for (let i = 0; i < 2; i++) {
      const id = `prim_garage_bay_${i + 1}`;
      const gd = this.world.facilitiesBundle.garageDoors.find((g) => g.id === id);
      const c = toWorldXZ(bayLocalXs[i], 10.25);
      const ip = toWorldXZ(bayLocalXs[i], 11.4);
      const halfSpan = 2.1 * t.scale;
      if (gd) {
        gd.closedBounds.minX = c.x - halfSpan;
        gd.closedBounds.maxX = c.x + halfSpan;
        gd.closedBounds.minY = rb.baseY;
        gd.closedBounds.maxY = rb.baseY + 4.4 * t.scale;
        gd.closedBounds.minZ = c.z - halfSpan;
        gd.closedBounds.maxZ = c.z + halfSpan;
        if (!gd.isOpen) {
          Object.assign(gd.wallBox, gd.closedBounds);
        }
      }
      const inter = this.world.interactives.find((it) => it.id === `toggle_${id}`);
      if (inter) {
        inter.position.set(ip.x, rb.baseY + 1.0 * t.scale, ip.z);
      }
    }
  }

  private evaluateUniqueHazardImpact(impact: ImpactEvent, pushZ = 20): void {
    this.botManager.evaluateImpact(this.impactManager, impact, this.world.getGroundHeight);
    if (this.respawnManager.isPlayerDowned('local_player')) return;
    const res = this.impactManager.evaluatePlayerImpact(this.getLocalPlayerSnapshot(), impact);
    if (res.killed) {
      this.health = 0;
      this.recordUniqueDeath(res, impact);
      this.triggerPlayerDeathIntoWater(res.reason, pushZ);
    } else if (res.damageApplied > 0) {
      this.health = res.remainingHealth;
      this.showAlert(`${res.deathCauseTitle}: -${res.damageApplied} HP (${res.gearBypassHint})`);
    }
  }

  private recordUniqueDeath(res: PlayerImpactResult, impact: ImpactEvent): void {
    this.lastUniqueDeath = {
      causeId: impact.kind,
      title: res.deathCauseTitle,
      criteriaMet: res.criteriaMet,
      fatalRadiusM: impact.lethalRadius,
      actualDistanceM: Math.round(res.distance3D * 10) / 10,
      altitudeDeltaM: Math.round((this.playerPos.y - impact.epicenter.y) * 10) / 10,
      gearBypassHint: res.gearBypassHint,
      timestampSec: Math.round(this.clock.getElapsedTime()),
    };
  }

  private getDisasterCallbacks(): DisasterCallbacks {
    return {
      onAlert: (msg) => this.showAlert(msg),
      onEarthquakePulse: (intensity) => {
        if (this.seismicShake < 0.15) this.sound.playExplosion();
        this.seismicShake = Math.max(this.seismicShake, intensity * 0.42);
      },
      onTriggerAircraftCrash: () => {
        this.aircraftProgress = 0.01;
        this.world.expansion.aircraftGroup.visible = true;
        this.world.expansion.crashDebrisGroup.visible = false;
        this.cinematicDirector.trigger('aircraft_crash');
        this.evaluateUniqueHazardImpact(
          {
            id: `aircraft_${++this.breakEventSeq}`,
            kind: 'aircraft_impact',
            epicenter: { x: 34, y: 10, z: 6 },
            lethalRadius: 18,
            maxRadius: 34,
            maxHazardHeight: 20,
            severity: 1.05,
          },
          18
        );
      },
      onTriggerLandslide: () => {
        this.world.expansion.landslideGroup.visible = true;
        this.cinematicDirector.trigger('landslide_surge');
        this.evaluateUniqueHazardImpact(
          {
            id: `landslide_${++this.breakEventSeq}`,
            kind: 'landslide_crush',
            epicenter: { x: 2, y: 14, z: -185 },
            lethalRadius: 20,
            maxRadius: 36,
            maxHazardHeight: 28,
            severity: 1.0,
          },
          12
        );
      },
      onTriggerPipeRupture: () => {
        const emv = this.hydro.level330.valves[2];
        if (emv) {
          emv.ruptured = true;
          emv.leaking = true;
        }
        this.world.expansion.pipeRuptureGroup.visible = true;
        this.cinematicDirector.trigger('pipe_rupture');
        this.evaluateUniqueHazardImpact(
          {
            id: `penstock_${++this.breakEventSeq}`,
            kind: 'penstock_flood',
            epicenter: { x: -16, y: 2.5, z: -20 },
            lethalRadius: 18,
            maxRadius: 30,
            maxHazardHeight: 4.8,
            severity: 1.05,
          },
          16
        );
      },
      onTriggerTransformerFire: () => {
        const txIdx = Math.random() > 0.5 ? 1 : 0;
        const tx = this.hydro.grid.transformers[txIdx];
        if (tx) {
          tx.onFire = true;
          tx.tripped = true;
          tx.tempC = 148;
        }
        const fire = this.world.expansion.fireClusters[txIdx];
        if (fire) {
          fire.active = true;
          fire.intensity = 1.0;
          fire.group.visible = true;
        }
        this.sound.playElectricalTrip();
        this.cinematicDirector.trigger('transformer_blackout');
        this.evaluateUniqueHazardImpact(
          {
            id: `arc_flash_${++this.breakEventSeq}`,
            kind: 'arc_flash',
            epicenter: { x: 30, y: 8.5, z: 4 },
            lethalRadius: 14,
            maxRadius: 24,
            severity: 1.1,
          },
          16
        );
      },
      onTriggerUnderwaterLeak: () => {
        const leak = this.world.expansion.underwaterLeaks.find((l) => !l.active);
        if (leak) {
          leak.active = true;
          leak.group.visible = true;
        }
        this.cinematicDirector.trigger('underwater_vortex');
        this.evaluateUniqueHazardImpact(
          {
            id: `intake_vortex_${++this.breakEventSeq}`,
            kind: 'intake_vortex',
            epicenter: { x: -12, y: 28, z: -56 },
            lethalRadius: 16,
            maxRadius: 32,
            severity: 1.0,
          },
          14
        );
      },
      onTriggerTurbineFault: () => {
        const running = this.turbines.filter((t) => t.active);
        const pick = running.length > 0 ? running[Math.floor(Math.random() * running.length)] : this.turbines[0];
        if (pick) {
          pick.health = Math.max(15, pick.health - 65);
          pick.active = false;
        }
        this.cinematicDirector.trigger('turbine_sabotage');
        const tx = -35 + ((pick?.id || 3) - 1) * 10;
        this.evaluateUniqueHazardImpact(
          {
            id: `turbine_shrapnel_${++this.breakEventSeq}`,
            kind: 'turbine_shrapnel',
            epicenter: { x: tx, y: 8.0, z: -8 },
            lethalRadius: 12,
            maxRadius: 22,
            severity: 1.05,
          },
          22
        );
      },
      onTriggerGateMalfunction: () => {
        if (this.hydro.primaryDam.gates.length > 0) {
          const g = this.hydro.primaryDam.gates[Math.floor(Math.random() * this.hydro.primaryDam.gates.length)];
          if (g) {
            g.jammed = true;
            g.health = Math.max(30, g.health - 45);
          }
        } else {
          const activeIdx = this.hydro.primaryDam.turbines.findIndex((t) => t.active);
          if (activeIdx >= 0) {
            this.hydro.primaryDam.turbines[activeIdx].active = false;
            this.showAlert(`PRIMARY TURBINE PT-${activeIdx + 1} TRIPPED OFF BY SURGE!`);
          }
        }
        this.cinematicDirector.trigger('primary_blowout');
      },
      onTriggerLightning: () => {
        this.lightningFlash = Math.max(this.lightningFlash, 1.35);
      },
      onTriggerBlackout: () => {
        this.hydro.grid.switchgearTripped = true;
        this.hydro.grid.blackoutActive = true;
        this.sound.playElectricalTrip();
        this.cinematicDirector.trigger('transformer_blackout', 'pip');
      },
      onTriggerSpawnFracture: () => {
        this.spawnProceduralFracture(0.58);
      },
      getConditionSnapshot: () => ({
        integrityPct: this.damIntegrity,
        reservoirLevelPct: THREE.MathUtils.clamp(((this.waterLevel - 150) / (this.criticalLevel - 150)) * 100, 0, 120),
        activeLeaks: this.world.expansion.underwaterLeaks.filter((leak) => leak.active).length,
        powerAvailablePct: this.hydro.grid.blackoutActive ? 0 : this.hydro.grid.switchgearTripped ? 35 : 100,
      }),
    };
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMove.set(x, y);
  }

  /** Mobile DIVE/SURFACE toggle; only affects the player while actually swimming. */
  public toggleDive(): void {
    if (!this.isSwimming) {
      this.showAlert('Move into a reservoir or water basin to dive.');
      return;
    }
    this.touchDiveActive = !this.touchDiveActive;
    this.showAlert(this.touchDiveActive ? 'DIVE MODE: descend below the surface.' : 'SURFACE MODE: return to the water surface.');
  }

  public setVerticalControl(dir: 'up' | 'down', active: boolean): void {
    if (dir === 'up') {
      this.verticalControlUp = active;
      if (active) this.touchDiveActive = false;
    } else {
      this.verticalControlDown = active;
    }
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
    if (e.code === 'Space') {
      if (this.cinematicDirector.isFlyoverBlockingCamera()) {
        this.skipCinematic();
      } else {
        this.triggerJump();
      }
    }
    if (e.code === 'KeyB') this.toggleCinematicPip();
    if (e.code === 'KeyR') this.triggerReload();
    if (e.code === 'KeyE') this.triggerInteract();
    if (e.code === 'KeyV') this.cycleCameraMode();
    if (e.code === 'KeyN') this.toggleAquaticVisionMode();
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

  private disposeCharacterRig(rig: CharacterRig): void {
    rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          for (let i = 0; i < mesh.material.length; i++) mesh.material[i]?.dispose();
        } else {
          mesh.material?.dispose();
        }
      }
    });
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = () => {
    this.contextLost = false;
    this.postProcessFailed = false;
    this.lastAppliedDpr = 0;
    this.clock.getDelta();
    if (!this.isSoftwareGl) {
      try {
        this.bakeOutdoorEnvironment();
      } catch {
        // Ignore transient restore environment bake failures
      }
    }
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
    this.rebuildPostProcessing();
    this.applyPixelRatio();
    this.onResize();
  };

  private onVisibilityChange = () => {
    this.verticalControlUp = false;
    this.verticalControlDown = false;
    if (!document.hidden) {
      // Discard accumulated tab-background delta so physics never spikes or tunnels
      this.clock.getDelta();
    }
  };

  private onResize = () => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.resolution.set(w, h);
    if (this.rtPass) this.rtPass.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.lastAppliedDpr = 0;
    this.applyPixelRatio();
    if (this.scene && this.camera && !this.contextLost) {
      if (this.composer && !this.isSoftwareGl && !this.postProcessFailed) {
        try {
          this.composer.render();
        } catch {
          this.renderer.render(this.scene, this.camera);
        }
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }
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
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  // =========================================================
  // COMBAT, WRENCH REPAIR & C4 SABOTAGE
  // =========================================================
  private performToolUse(): void {
    if (this.inVehicle && this.activeVehicle === 'helicopter') {
      this.triggerHelicopterAction('fire_drop');
      return;
    }

    if (this.fireCooldown > 0) return;

    if (this.equippedTool === 'grapple') {
      if (this.grappleActive) {
        this.grappleActive = false;
        this.showAlert('Grappling Hook detached.');
        return;
      }
      this.fireCooldown = 0.45;
      this.camera.getWorldDirection(_v4);
      const maxRange = 92;
      let hitDist = 0;
      // Step along camera ray against walls/floors/dam face
      for (let dist = 4; dist <= maxRange; dist += 1.6) {
        _v5.copy(this.playerPos);
        _v5.y += 1.6;
        _v5.addScaledVector(_v4, dist);
        const gy = this.world.getGroundHeight(_v5.x, _v5.y + 0.5, _v5.z);
        const inDamWall =
          _v5.x >= -96 && _v5.x <= 72 && _v5.z <= -29 && _v5.z >= -44 && _v5.y <= 70.5 && _v5.y >= 0;
        if (this.hitsWall(_v5.x, _v5.y, _v5.z) || _v5.y <= gy + 0.35 || inDamWall) {
          hitDist = dist;
          break;
        }
      }
      if (hitDist > 0) {
        this.grappleTarget.copy(_v5);
        this.grappleActive = true;
        this.onZipline = false;
        this.sound.playValveGear();
        this.showAlert(`Grapple latched (${Math.round(hitDist)}m) — Reeling in! Press [Space] to release.`);
      } else {
        this.showAlert('Grapple missed — Aim at dam concrete, roof, or terrain within 92m.');
      }
      return;
    }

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

    if (this.equippedTool === 'extinguisher') {
      this.fireCooldown = 0.25;
      this.swingTimer = 0.22;
      this.sound.playExtinguisherSpray();
      let hitAny = false;
      for (let i = 0; i < this.world.expansion.fireClusters.length; i++) {
        const fire = this.world.expansion.fireClusters[i];
        if (fire.active && this.playerPos.distanceTo(fire.pos) < 8.5) {
          fire.intensity = Math.max(0, fire.intensity - 0.36);
          hitAny = true;
          if (fire.intensity <= 0.05) {
            fire.active = false;
            fire.group.visible = false;
            this.hydro.grid.transformers.forEach((tx, idx) => {
              if (idx === i) tx.onFire = false;
            });
            this.points += 25;
            this.careerProfile.stats.repairsCompleted++;
            this.persistCareer();
            this.showAlert('Fire extinguished cleanly! (+25 pts)');
          }
        }
      }
      if (hitAny) this.emitSplash(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z, 4, 3, 2, 1.2, 2.5);
      return;
    }

    if (this.equippedTool === 'rov_ctrl') {
      this.fireCooldown = 0.4;
      this.rovDeployed = true;
      this.rovSonarTimer = 2.0;
      this.sound.playSonarPing();
      this.triggerInteract();
      return;
    }

    if (this.equippedTool === 'shield' || this.equippedTool === 'flashlight') {
      return;
    }

    // Firearms: M4A1, Pistol, Minigun, RPG
    if (this.reloadTimer > 0) return;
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

    const isRocket = this.equippedTool === 'rpg';
    const isHeavy = isRocket || this.equippedTool === 'minigun';
    this.weaponRecoil = Math.min(
      1.0,
      this.weaponRecoil + (isRocket ? 0.95 : this.equippedTool === 'minigun' ? 0.34 : this.equippedTool === 'pistol' ? 0.45 : 0.56)
    );
    this.muzzleFlashTimer = isRocket ? 0.085 : 0.055;
    this.syncFpViewmodelAppearance();
    this.sound.playGunshot(isHeavy);

    // Direction from camera look (zero heap allocation via scratch vectors + tracer pool)
    this.camera.getWorldDirection(_v4);
    _v5.copy(this.playerPos);
    _v5.y += 1.5;
    _v5.addScaledVector(_v4, 0.9);

    if (!isRocket) {
      this.spawnShellCasing(_v5, _v4);
      this.sound.playShellClink();
    }
    this.spawnSparkBurst(_v5.x, _v5.y, _v5.z, isRocket ? 10 : 5, isRocket);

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
    slot.maxLife = life;
    slot.fromPlayer = fromPlayer;
    slot.fromRaider = fromRaider;
    slot.damage = damage;
    slot.isRocket = isRocket;
    slot.vel.copy(dir).multiplyScalar(speed);

    slot.coreMesh.geometry = isRocket ? this.rocketBodyGeo : this.boltCoreGeo;
    slot.coreMesh.material = isRocket
      ? this.rocketMat
      : fromPlayer
      ? this.playerBoltMat
      : this.securityBoltMat;
    slot.trailMesh.material = isRocket
      ? this.rocketMat
      : fromPlayer
      ? this.playerTrailMat
      : this.securityTrailMat;
    slot.trailMesh.scale.set(isRocket ? 1.55 : 1, isRocket ? 1.55 : 1, isRocket ? 1.15 : 1);
    slot.finsGroup.visible = isRocket;
    slot.mesh.position.copy(origin);
    _v6.copy(origin).add(dir);
    slot.mesh.lookAt(_v6);
    slot.mesh.visible = true;
  }

  private findNearestInteractive(): InteractPrompt | null {
    if (this.inVehicle && this.activeVehicle) {
      return {
        id: 'exit_active_vehicle',
        label: this.activeVehicle.replace(/_/g, ' ').toUpperCase(),
        actionText: `Exit ${this.activeVehicle.replace(/_/g, ' ').toUpperCase()}`,
        type: 'vehicle',
        extraId: this.activeVehicle,
      };
    }

    if (this.boardedBoatId !== null) {
      const b = this.evacBoatStates[this.boardedBoatId - 1];
      if (b && b.state === 'waiting') {
        return {
          id: `evac_boat_${b.id}`,
          label: `Evacuation Boat #${b.id}`,
          actionText: `Depart Early to Evac Center (${Math.ceil(b.timer)}s left)`,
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
        if (this.playerPos.distanceTo(b.pos) < 14.5) {
          return {
            id: `evac_boat_${b.id}`,
            label: `Evacuation Boat #${b.id}`,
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

    // ROV Drone or Swimming underwater leak proximity detection
    const scannerPos = this.rovPiloting ? this.rovPos : this.playerPos;
    for (let i = 0; i < this.world.expansion.underwaterLeaks.length; i++) {
      const leak = this.world.expansion.underwaterLeaks[i];
      if (!leak.active) continue;
      const d = scannerPos.distanceTo(leak.pos);
      if (d < 7.5 && d < bestDist) {
        bestDist = d;
        best = {
          id: `underwater_leak_${leak.id}`,
          label: `Underwater Foundation Leak #${leak.id}`,
          actionText: this.rovPiloting
            ? `ROV Robotic Arm: Seal Deep Leak #${leak.id} (+45 pts)`
            : `Dive Repair: Seal Underwater Leak #${leak.id} (+45 pts)`,
          type: 'underwater_repair',
          targetIndex: i,
        };
      }
    }

    if (this.rovPiloting && (!best || best.type !== 'underwater_repair')) {
      return {
        id: 'rov_exit_pilot',
        label: 'Underwater ROV Submersible',
        actionText: 'Return to Operator Camera (Exit ROV)',
        type: 'rov_console',
      };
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

    // Active AI-planted C4 charges nearby (defenders can defuse with [E])
    if (!isRaider) {
      const c4s = this.botManager.getC4Charges();
      for (let i = 0; i < c4s.length; i++) {
        const c4 = c4s[i];
        if (!c4.active) continue;
        const d = this.playerPos.distanceTo(c4.pos);
        if (d < 5.5 && d < bestDist) {
          bestDist = d;
          best = {
            id: c4.id,
            label: `Armed Raider C4 (${Math.ceil(c4.timeRemaining)}s)`,
            actionText: `DEFUSE Armed C4 Charge (${Math.ceil(c4.timeRemaining)}s left) (+55 pts)`,
            type: 'npc_c4',
            targetIndex: i,
          };
        }
      }
    }

    // Refine SCADA terminal prompt text based on role & active breach state
    if (best && best.type === 'scada_hack') {
      if (this.scadaHackActive && !isRaider) {
        best = {
          ...best,
          type: 'counter_hack',
          actionText: `ABORT RAIDER SCADA HACK (${Math.ceil(this.scadaHackRemaining)}s left) (+65 pts)`,
        };
      } else if (isRaider && !this.scadaHackActive) {
        best = {
          ...best,
          actionText: `Initiate 15s SCADA Breach (${best.extraId})`,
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

    if (this.contextLost || (typeof document !== 'undefined' && document.hidden)) {
      if (this.isSoftwareGl) {
        this.frameId = window.setTimeout(this.tick, 120);
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
      return;
    }

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.getElapsedTime();
    this.frameCount++;

    // Smooth 60 FPS Adaptive 1080p Resolution & Mobile Shader Governor
    const rawFrameMs = rawDt * 1000;
    if (rawFrameMs > 0.1 && rawFrameMs < 250) {
      const clampedMs = Math.min(rawFrameMs, 100);
      this.frameTimeEma = this.frameTimeEma * 0.9 + clampedMs * 0.1;
      this.fps = Math.round(1000 / Math.max(1, this.frameTimeEma));

      if (this.graphics.adaptiveResolution && !this.isSoftwareGl && this.frameCount % 24 === 0) {
        const nextScale = stepAdaptiveScale({
          currentScale: this.renderScale,
          frameTimeMs: this.frameTimeEma,
          preset: this.graphics.preset,
          realisticMode: this.graphics.realisticMode,
          isMobileDevice: this.isMobileDevice,
        });
        if (nextScale !== this.renderScale) {
          this.renderScale = nextScale;
          this.applyPixelRatio();
        }
        if (this.bloomPass) {
          this.bloomPass.strength =
            this.frameTimeEma > 20.5
              ? 0.2
              : this.graphics.realisticMode
              ? 0.44
              : 0.34;
        }
        if (
          this.composer &&
          this.frameTimeEma > 24.5 &&
          (this.isMobileDevice || this.graphics.preset === 'mobile_60fps')
        ) {
          this.composer.dispose();
          this.composer = null;
          this.bloomPass = null;
          this.rtPass = null;
        }
      }
    }

    if (this.previewStage === 'intro') {
      this.introElapsed += dt;
    }

    this.updatePlayer(dt);
    this.updateCamera(dt, elapsed);
    this.updateDamSimulation(dt, elapsed);
    this.updateBotsAndMultiplayer(dt, elapsed);

    const cineStep = this.cinematicDirector.update(
      dt,
      this.playerPos,
      this.boardedBoatId !== null,
      this.activeVehicle === 'helicopter' && this.playerPos.y >= 24,
      this.onZipline
    );
    if (cineStep.escapeJustCompleted) {
      this.points += cineStep.escapeJustCompleted.bonusPoints;
      this.careerProfile.stats.escapesCompleted++;
      this.persistCareer();
      this.sound.playPointChime();
      this.showAlert(
        `UNIQUE ESCAPE COMPLETE: ${cineStep.escapeJustCompleted.title}! (+${cineStep.escapeJustCompleted.bonusPoints} pts)`
      );
    }

    // Animate 3D Escape Extraction Beacon & Mechanical Handwheels
    const activeEsc = this.cinematicDirector.getTelemetry().activeEscape;
    if (activeEsc && !activeEsc.completed && this.previewStage === 'playing') {
      this.world.outpost.escapeBeaconGroup.visible = true;
      this.world.outpost.escapeBeaconGroup.position.set(
        activeEsc.targetPos.x,
        activeEsc.targetPos.y,
        activeEsc.targetPos.z
      );
      this.world.outpost.escapeBeaconGroup.rotation.y += dt * 1.8;
    } else {
      this.world.outpost.escapeBeaconGroup.visible = false;
    }
    for (let wi = 0; wi < 2; wi++) {
      if (this.manualWheelAnimTimers[wi] > 0) {
        this.manualWheelAnimTimers[wi] = Math.max(0, this.manualWheelAnimTimers[wi] - dt);
        const wh = this.world.outpost.mechanicalWheels[wi];
        if (wh) wh.rotation.y += dt * 7.5;
      }
    }

    if (this.previewStage === 'playing') {
      this.updateTurrets(dt);
      this.updateTracers(dt);
    }
    this.updateEnvironmentVisuals(dt, elapsed);

    // Render Main Viewport with safe direct-renderer fallback if a post-processing pass fails
    if (this.composer && !this.isSoftwareGl && !this.postProcessFailed) {
      try {
        this.composer.render();
      } catch {
        this.postProcessFailed = true;
        this.composer.dispose();
        this.composer = null;
        this.bloomPass = null;
        this.rtPass = null;
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Live Director Cam Picture-in-Picture Pass (GPU only, zero-overhead scissor pass)
    if (
      this.previewStage === 'playing' &&
      this.cinematicDirector.isPipActive() &&
      !this.isSoftwareGl &&
      this.cinematicDirector.sampleCamera(dt, this.pipCamPos, this.pipCamLook)
    ) {
      const cw = this.container.clientWidth || window.innerWidth;
      const ch = this.container.clientHeight || window.innerHeight;
      const pipW = Math.min(300, Math.round(cw * 0.25));
      const pipH = Math.round((pipW * 9) / 16);
      const padX = 16;
      const padY = 92;
      if (cw > 520 && pipW > 120) {
        this.pipCamera.aspect = pipW / pipH;
        this.pipCamera.updateProjectionMatrix();
        this.pipCamera.position.copy(this.pipCamPos);
        this.pipCamera.lookAt(this.pipCamLook);

        this.renderer.setScissorTest(true);
        this.renderer.setViewport(cw - pipW - padX, padY, pipW, pipH);
        this.renderer.setScissor(cw - pipW - padX, padY, pipW, pipH);
        this.renderer.clearDepth();
        this.renderer.render(this.scene, this.pipCamera);
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, cw, ch);
      }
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

  private getLocalPlayerSnapshot(): EvaluablePlayer {
    return {
      id: 'local_player',
      position: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      health: this.health,
      maxHealth: this.maxHealth,
      isAlive: this.health > 0 && !this.respawnManager.isPlayerDowned('local_player'),
      isEvacuated: this.boardedBoatId !== null,
      inBlastShelter:
        !this.shelterDoorOpen &&
        this.playerPos.x >= 4 &&
        this.playerPos.x <= 23 &&
        this.playerPos.z >= 14 &&
        this.playerPos.z <= 33,
      inProtectedVehicle:
        (this.activeVehicle === 'helicopter' && this.playerPos.y >= 26) ||
        (this.isSubmarineVehicle(this.activeVehicle) && (this.playerPos.z < -48 || this.playerPos.z > 36)),
      shieldActive: this.equippedTool === 'shield',
      hasScuba: this.equippedTool === 'scuba' || this.inventory.includes('scuba'),
      hasGrapple: this.equippedTool === 'grapple' || this.inventory.includes('grapple'),
      inExcavator: this.inVehicle && this.activeVehicle === 'excavator',
      terrainGroundY: this.world.getGroundHeight(this.playerPos.x, this.playerPos.y, this.playerPos.z),
      barrierProtected: this.world.facilities.barrierSlots.some(
        (b) => b.built && this.playerPos.z > b.closedBounds.maxZ - 2
      ),
    };
  }

  private triggerPlayerDeathIntoWater(reason: string, pushOutZ = 18): void {
    if (this.respawnManager.isPlayerDowned('local_player')) return;
    this.respawnManager.handlePlayerDeath('local_player', reason, 2.2);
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

    // Continuous gameplay: NEVER pause during dam reconstruction or disaster events
    if (this.previewStage !== 'playing') {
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

    if (this.respawnManager.isPlayerDowned('local_player')) {
      this.downedInWaterTimer = this.respawnManager.getRemainingRespawnTime('local_player');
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

      this.respawnManager.update(dt, () => {
        this.downedInWaterTimer = 0;
        this.shatterChunks.forEach((ch) => {
          ch.mesh.visible = false;
        });
        this.playerRig.root.visible = this.cameraMode !== 'first_person';
        this.playerRig.root.rotation.x = 0;
        this.health = this.maxHealth;
        this.isSwimming = false;
        this.spawnPlayerForRole(this.role);
        this.showAlert('Respawned at team base!');
      });
      return;
    }
    this.downedInWaterTimer = 0;

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    this.weaponRecoil = THREE.MathUtils.damp(this.weaponRecoil, 0, 14, dt);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    const spinTarget =
      this.equippedTool === 'minigun' && (this.isFiring || this.isAiming) && this.reloadTimer <= 0 ? 1 : 0;
    this.minigunSpinRatio = THREE.MathUtils.damp(
      this.minigunSpinRatio,
      spinTarget,
      spinTarget > this.minigunSpinRatio ? 4.4 : 2.1,
      dt
    );
    this.minigunRotorAngle += dt * (2.5 + 44 * this.minigunSpinRatio);

    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      if (this.reloadTimer <= 0) {
        const tool = this.reloadTargetTool ?? this.equippedTool;
        const cap = tool === 'minigun' ? 120 : tool === 'rpg' ? 6 : 30;
        const needed = Math.max(0, cap - this.ammo);
        const take = Math.min(needed, this.reserveAmmo);
        this.ammo += take;
        this.reserveAmmo -= take;
        this.reloadTargetTool = null;
        this.reloadDuration = 0;
        this.syncFpViewmodelAppearance();
        this.sound.playWrenchClang();
        this.emitTelemetry();
      }
    }

    if (this.isFiring && (this.equippedTool === 'm4a1' || this.equippedTool === 'minigun')) {
      this.performToolUse();
    }

    // Handle active Grappling Hook or Canyon Zipline traversal
    if (this.onZipline) {
      const dirSign = this.ziplineDirToOutpost ? 1 : -1;
      this.ziplineProgress = THREE.MathUtils.clamp(this.ziplineProgress + dirSign * dt * 0.24, 0, 1);
      const start = this.world.outpost.ziplineStart;
      const end = this.world.outpost.ziplineEnd;
      this.world.outpost.ziplinePulley.position.lerpVectors(start, end, this.ziplineProgress);
      this.playerPos.copy(this.world.outpost.ziplinePulley.position);
      this.playerPos.y -= 1.9;
      this.playerYaw = this.ziplineDirToOutpost ? 0.3 : Math.PI + 0.3;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      animateCharacterRig(this.playerRig, 0, dt, false, 0, false);

      if (this.keys['Space'] || (this.ziplineDirToOutpost && this.ziplineProgress >= 1) || (!this.ziplineDirToOutpost && this.ziplineProgress <= 0)) {
        this.onZipline = false;
        this.playerVel.set(0, 2, 0);
        this.showAlert('Dismounted Canyon Zipline!');
      }
      return;
    }

    if (this.grappleActive) {
      _v1.subVectors(this.grappleTarget, this.playerPos);
      const dist = _v1.length();
      if (this.keys['Space'] || dist < 2.2) {
        this.grappleActive = false;
        this.playerVel.set(0, Math.min(8, Math.max(2, _v1.y * 0.5)), 0);
      } else {
        _v1.normalize();
        this.playerPos.addScaledVector(_v1, 34.0 * dt);
        this.playerRig.root.position.copy(this.playerPos);
        this.playerYaw = Math.atan2(_v1.x, _v1.z);
        this.playerRig.root.rotation.y = this.playerYaw;
        animateCharacterRig(this.playerRig, 0.3, dt, true, 0, false);
        return;
      }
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

    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const worldDx = moveX * cosY + moveZ * sinY;
    const worldDz = -moveX * sinY + moveZ * cosY;

    this.conduitPortalCooldown = Math.max(0, this.conduitPortalCooldown - dt);

    const wantAscend = Boolean(this.keys['Space'] || this.verticalControlUp);
    const wantDescend = Boolean(
      this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.keys['KeyC'] || this.verticalControlDown
    );
    const verticalSteer = wantAscend ? 1 : wantDescend ? -1 : 0;

    // 1. Submersible Underwater ROV Drone Piloting Mode (Supports Deep Lake, Primary, Secondary & both 29m Conduit Pipes)
    if (this.rovPiloting) {
      this.rovDeployed = true;
      this.rovSonarTimer = Math.max(0, this.rovSonarTimer - dt);
      const rovSpeed = 19.5;
      const ascend = verticalSteer;
      const moveGuide = { dx: worldDx, dy: ascend, dz: worldDz, ascend: wantAscend, descend: wantDescend };
      const rovPipeBefore = this.stepConduitContainment(this.rovPos, dt, false, moveGuide);
      if (rovPipeBefore) {
        this.rovPos.x += worldDx * rovSpeed * dt;
        this.rovPos.z += worldDz * rovSpeed * dt;
        this.rovPos.y += ascend * 14.0 * dt;
        this.inConduitPipe = this.stepConduitContainment(this.rovPos, 0, false, moveGuide) ?? rovPipeBefore;
      } else {
        this.inConduitPipe = null;
        if (this.rovPos.z <= -340) {
          // Deep Lake, 900-ft Sunken Plain, Descending Shaft & 150,000-ft Hadal Cavern Dome
          const tierBounds = getSubterraneanFloorAndBounds(this.rovPos.x, this.rovPos.y, this.rovPos.z);
          this.rovPos.x = THREE.MathUtils.clamp(this.rovPos.x + worldDx * rovSpeed * dt, tierBounds.minX, tierBounds.maxX);
          this.rovPos.z = THREE.MathUtils.clamp(this.rovPos.z + worldDz * rovSpeed * dt, tierBounds.minZ, tierBounds.maxZ);
          const refreshedBounds = getSubterraneanFloorAndBounds(this.rovPos.x, this.rovPos.y, this.rovPos.z);
          const minRovBed = refreshedBounds.floorY + 2.2;
          const maxRovCeil = refreshedBounds.ceilingY - 1.2;
          const vertSpd = this.rovPos.y < -40 ? 24.0 : 14.0;
          this.rovPos.y = THREE.MathUtils.clamp(this.rovPos.y + ascend * vertSpd * dt, minRovBed, maxRovCeil);
        } else if (this.rovPos.z >= 34) {
          const secMaxY = this.world.secondaryWaterMesh.position.y - 0.35;
          this.rovPos.x = THREE.MathUtils.clamp(this.rovPos.x + worldDx * rovSpeed * dt, -116, 98);
          this.rovPos.z = THREE.MathUtils.clamp(this.rovPos.z + worldDz * rovSpeed * dt, 34, 210);
          const minSecBed = this.world.getTerrainHeight(this.rovPos.x, this.rovPos.z) + 1.0;
          this.rovPos.y = THREE.MathUtils.clamp(this.rovPos.y + ascend * 10.5 * dt, minSecBed, secMaxY);
        } else {
          const upperMaxY = Math.max(38, this.world.upperWaterMesh.position.y - 0.6);
          this.rovPos.x = THREE.MathUtils.clamp(this.rovPos.x + worldDx * rovSpeed * dt, -120, 220);
          this.rovPos.z = THREE.MathUtils.clamp(this.rovPos.z + worldDz * rovSpeed * dt, -242, -48);
          this.rovPos.y = THREE.MathUtils.clamp(this.rovPos.y + ascend * 11.5 * dt, 8.5, upperMaxY);
        }
        this.inConduitPipe = this.stepConduitContainment(this.rovPos, 0, false, moveGuide);
      }
      if (this.inConduitPipe) {
        this.notifyConduitTransit(this.inConduitPipe, this.clock.getElapsedTime());
      }
      if (len > 0.08) {
        const targetYaw = Math.atan2(worldDx, worldDz);
        let diff = targetYaw - this.rovYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.rovYaw += diff * Math.min(1, dt * 8);
      }
      this.rovBattery = Math.max(12, this.rovBattery - dt * 0.45);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.root.visible = true;
      animateCharacterRig(this.playerRig, 0, dt, false, 0, false);
      return;
    }

    // 2. Full Vehicle Fleet Piloting Mode (ATV, Truck, Forklift, Excavator, Helicopter, 3-Zone Submarines, Rescue Boat)
    if (this.inVehicle && this.activeVehicle) {
      const vType = this.activeVehicle;
      const vs = this.vehicleStates[vType];
      const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
      const ascend = verticalSteer;
      const moveGuide = { dx: worldDx, dy: ascend, dz: worldDz, ascend: wantAscend, descend: wantDescend };

      if (vType === 'helicopter') {
        this.inConduitPipe = null;
        const hSpeed = 34.0;
        vs.pos.x = THREE.MathUtils.clamp(vs.pos.x + worldDx * hSpeed * dt, -310, 310);
        vs.pos.z = THREE.MathUtils.clamp(vs.pos.z + worldDz * hSpeed * dt, -1060, 960);
        const minH = Math.max(
          vs.pos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ ? PRIMORDIAL_EXPANSE_BOUNDS.floorY : 8.0,
          this.world.getGroundHeight(vs.pos.x, vs.pos.y + 4, vs.pos.z)
        );
        const maxHeliY = vs.pos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ ? PRIMORDIAL_EXPANSE_BOUNDS.ceilingY - 12 : 178;
        vs.pos.y = THREE.MathUtils.clamp(vs.pos.y + ascend * 18.0 * dt, minH, maxHeliY);
        vs.speedKmh = Math.round(len * hSpeed * 3.6);
      } else if (this.isSubmarineVehicle(vType)) {
        const pipeBefore = this.stepConduitContainment(vs.pos, dt, false, moveGuide);
        const inOceanSub = !pipeBefore && (this.oceanExpeditionActive || vs.pos.z >= OCEAN_Z_MIN - 15);
        const inDeepLakeSub = !pipeBefore && !inOceanSub && vs.pos.z <= -420;
        const inSecondarySub = !pipeBefore && !inOceanSub && vs.pos.z >= 34;
        const sSpeed = pipeBefore
          ? 22.0
          : vs.pos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ
          ? 36.0
          : inOceanSub
          ? 24.0
          : inDeepLakeSub
          ? 22.0
          : inSecondarySub
          ? 17.5
          : 19.0;
        if (pipeBefore) {
          vs.pos.x += worldDx * sSpeed * dt;
          vs.pos.z += worldDz * sSpeed * dt;
          vs.pos.y += ascend * 15.0 * dt;
          this.inConduitPipe = this.stepConduitContainment(vs.pos, 0, false, moveGuide) ?? pipeBefore;
        } else if (inOceanSub) {
          this.inConduitPipe = null;
          vs.pos.x = THREE.MathUtils.clamp(vs.pos.x + worldDx * sSpeed * dt, -310, 310);
          vs.pos.z = THREE.MathUtils.clamp(vs.pos.z + worldDz * sSpeed * dt, OCEAN_Z_MIN, 995);
          const seabedY = this.world.getTerrainHeight(vs.pos.x, vs.pos.z) + 1.4;
          vs.pos.y = THREE.MathUtils.clamp(vs.pos.y + ascend * 14.0 * dt, seabedY, OCEAN_WATER_SURFACE_Y - 0.6);
        } else if (inDeepLakeSub) {
          const tierBounds = getSubterraneanFloorAndBounds(vs.pos.x, vs.pos.y, vs.pos.z);
          vs.pos.x = THREE.MathUtils.clamp(vs.pos.x + worldDx * sSpeed * dt, tierBounds.minX, tierBounds.maxX);
          vs.pos.z = THREE.MathUtils.clamp(vs.pos.z + worldDz * sSpeed * dt, tierBounds.minZ, tierBounds.maxZ);
          const refreshedBounds = getSubterraneanFloorAndBounds(vs.pos.x, vs.pos.y, vs.pos.z);
          const maxLakeSubY =
            vs.pos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ
              ? PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY - 0.8
              : vs.pos.y > 4.0
              ? Math.max(44, this.world.expansion.upperCatchmentWater.position.y - 0.8)
              : refreshedBounds.ceilingY - 1.5;
          const bedY = refreshedBounds.floorY + 2.4;
          const vertSpd = vs.pos.y < -36 ? 30.0 : 16.0;
          vs.pos.y = THREE.MathUtils.clamp(vs.pos.y + ascend * vertSpd * dt, bedY, maxLakeSubY);
          this.inConduitPipe = this.stepConduitContainment(vs.pos, 0, false, moveGuide);
        } else if (inSecondarySub) {
          const maxSecX = vs.pos.z < 205 ? 10.5 : 140;
          const minSecX = vs.pos.z < 205 ? -114 : -150;
          vs.pos.x = THREE.MathUtils.clamp(vs.pos.x + worldDx * sSpeed * dt, minSecX, maxSecX);
          vs.pos.z = THREE.MathUtils.clamp(vs.pos.z + worldDz * sSpeed * dt, 34, 995);
          const secSurfY = vs.pos.z >= OCEAN_Z_MIN ? OCEAN_WATER_SURFACE_Y : this.world.secondaryWaterMesh.position.y;
          const secBedY = this.world.getTerrainHeight(vs.pos.x, vs.pos.z) + 1.35;
          vs.pos.y = THREE.MathUtils.clamp(vs.pos.y + ascend * 10.5 * dt, secBedY, secSurfY - 0.45);
          this.inConduitPipe = this.stepConduitContainment(vs.pos, 0, false, moveGuide);
        } else {
          const maxSubY = Math.max(40, this.world.upperWaterMesh.position.y - 0.7);
          vs.pos.x = THREE.MathUtils.clamp(vs.pos.x + worldDx * sSpeed * dt, -120, 220);
          vs.pos.z = THREE.MathUtils.clamp(vs.pos.z + worldDz * sSpeed * dt, -242, -48);
          const primBedY = Math.max(8.5, this.world.getTerrainHeight(vs.pos.x, vs.pos.z) + 1.8);
          vs.pos.y = THREE.MathUtils.clamp(vs.pos.y + ascend * 13.0 * dt, primBedY, maxSubY);
          // Apply Primary Reservoir hydrodynamic vortex / current drift to submarine
          vs.pos.addScaledVector(this.lastPrimaryHazardResult.currentPush, dt * 0.45);
          this.inConduitPipe = this.stepConduitContainment(vs.pos, 0, false, moveGuide);
        }
        if (this.inConduitPipe) {
          this.notifyConduitTransit(this.inConduitPipe, this.clock.getElapsedTime());
        }
        vs.speedKmh = Math.round(len * sSpeed * 3.6);
      } else if (this.isBoatVehicle(vType)) {
        const boatPipeBefore = this.stepConduitContainment(vs.pos, dt, false, moveGuide);
        const dyn = this.boatDynamics[vType];
        const throttleInput = -moveZ; // W (+1) / S (-1)
        const steerInput = -moveX;    // A (+1 left) / D (-1 right)
        if (boatPipeBefore) {
          const pipeSpd = 21.0;
          vs.pos.x += worldDx * pipeSpd * dt;
          vs.pos.z += worldDz * pipeSpd * dt;
          vs.pos.y += ascend * 12.0 * dt;
          this.inConduitPipe = this.stepConduitContainment(vs.pos, 0, false, moveGuide) ?? boatPipeBefore;
          this.notifyConduitTransit(this.inConduitPipe, this.clock.getElapsedTime());
          dyn.speedMs = pipeSpd * len;
          dyn.rollRad = THREE.MathUtils.damp(dyn.rollRad, 0, 8, dt);
          dyn.pitchRad = THREE.MathUtils.damp(dyn.pitchRad, 0, 8, dt);
        } else {
          this.inConduitPipe = null;
          const maxFwd = sprinting ? 31.0 : 21.5;
          const maxRev = -10.5;
          const targetSpd =
            throttleInput > 0.05
              ? throttleInput * maxFwd
              : throttleInput < -0.05
              ? throttleInput * Math.abs(maxRev)
              : 0;
          const accelRate = Math.abs(targetSpd) > Math.abs(dyn.speedMs) ? 3.2 : 2.1;
          dyn.speedMs = THREE.MathUtils.damp(dyn.speedMs, targetSpd, accelRate, dt);
          if (Math.abs(dyn.speedMs) < 0.08 && Math.abs(throttleInput) < 0.05) dyn.speedMs = 0;

          // Proportional rudder turn rate (keeps crisp dock turning even at low throttle)
          const speedFactor = THREE.MathUtils.clamp(Math.abs(dyn.speedMs) / 8.0, 0.42, 1.15);
          const turnDir = dyn.speedMs < -0.4 ? -1 : 1;
          const turnRate = 1.95 * speedFactor;
          vs.yaw += steerInput * turnRate * turnDir * dt;

          // Banking roll & planing pitch
          const targetRoll = -steerInput * THREE.MathUtils.clamp(Math.abs(dyn.speedMs) / 22.0, 0.0, 1.0) * 0.24;
          const targetPitch = -THREE.MathUtils.clamp(dyn.speedMs / 28.0, -0.3, 1.0) * 0.095;
          dyn.rollRad = THREE.MathUtils.damp(dyn.rollRad, targetRoll, 7, dt);
          dyn.pitchRad = THREE.MathUtils.damp(dyn.pitchRad, targetPitch, 6, dt);

          const fwdX = Math.sin(vs.yaw);
          const fwdZ = Math.cos(vs.yaw);
          const stepX = fwdX * dyn.speedMs * dt;
          const stepZ = fwdZ * dyn.speedMs * dt;

          const getZoneBounds = (zCoord: number) => {
            if (vType === 'boat_deep_lake') {
              return {
                minX: DEEP_LAKE_BOUNDS.minX + 6,
                maxX: DEEP_LAKE_BOUNDS.maxX - 6,
                minZ: DEEP_LAKE_BOUNDS.minZ + 6,
                maxZ: DEEP_LAKE_BOUNDS.maxZ - 3,
              };
            }
            if (vType === 'boat_primary') {
              return { minX: -120, maxX: 256, minZ: -242, maxZ: -48 };
            }
            if (vType === 'boat_ocean') {
              return { minX: -305, maxX: 305, minZ: OCEAN_Z_MIN + 2, maxZ: 995 };
            }
            return {
              minX: zCoord < 205 ? -125 : -152,
              maxX: zCoord < 205 ? 10.5 : 265,
              minZ: -5.2,
              maxZ: 426,
            };
          };

          const bounds = getZoneBounds(vs.pos.z);
          const candX = THREE.MathUtils.clamp(vs.pos.x + stepX, bounds.minX, bounds.maxX);
          const candZ = THREE.MathUtils.clamp(vs.pos.z + stepZ, bounds.minZ, bounds.maxZ);
          const surfY = this.getLocalWaterSurfaceY(vs.pos.x, vs.pos.y, vs.pos.z);

          const isNavigableWater = (tx: number, tz: number) => {
            const localSurf = this.getLocalWaterSurfaceY(tx, surfY, tz);
            const terrainY = this.world.getTerrainHeight(tx, tz);
            if (terrainY >= localSurf - 0.35) return false;
            const checkY = localSurf + 0.55;
            return (
              !this.hitsWall(tx, checkY, tz) &&
              !this.hitsWall(tx + 1.2, checkY, tz) &&
              !this.hitsWall(tx - 1.2, checkY, tz) &&
              !this.hitsWall(tx, checkY, tz + 1.2) &&
              !this.hitsWall(tx, checkY, tz - 1.2)
            );
          };

          if (isNavigableWater(candX, vs.pos.z)) {
            vs.pos.x = candX;
          } else {
            dyn.speedMs *= 0.85;
          }
          if (isNavigableWater(vs.pos.x, candZ)) {
            vs.pos.z = candZ;
          } else {
            dyn.speedMs *= 0.85;
          }

          const finalSurfY = this.getLocalWaterSurfaceY(vs.pos.x, vs.pos.y, vs.pos.z);
          const waveBob =
            Math.sin(vs.pos.x * 0.14 + vs.pos.z * 0.11 + this.clock.getElapsedTime() * 2.6) * 0.08 +
            Math.min(0.18, Math.abs(dyn.speedMs) * 0.006);
          vs.pos.y = finalSurfY + 0.08 + waveBob;
          this.inConduitPipe = this.stepConduitContainment(vs.pos, 0, false, moveGuide);

          // Bow spray & stern rooster-tail droplets (pre-allocated pool, zero-GC)
          const absSpd = Math.abs(dyn.speedMs);
          if (absSpd > 4.2 && this.frameCount % (this.graphics.realisticMode ? 2 : 4) === 0) {
            const sternX = vs.pos.x - fwdX * 3.3;
            const sternZ = vs.pos.z - fwdZ * 3.3;
            this.emitSplash(
              sternX,
              finalSurfY + 0.25,
              sternZ,
              sprinting ? 4 : 2,
              2.6,
              3.2 + absSpd * 0.14,
              0.9,
              -fwdZ * (absSpd * 0.25),
              finalSurfY - 0.05
            );
            if (absSpd > 11.0) {
              const bowX = vs.pos.x + fwdX * 2.8;
              const bowZ = vs.pos.z + fwdZ * 2.8;
              this.emitSplash(
                bowX,
                finalSurfY + 0.22,
                bowZ,
                2,
                4.2,
                2.8,
                1.4,
                0,
                finalSurfY - 0.05
              );
            }
          }
        }
        vs.speedKmh = Math.round(Math.abs(dyn.speedMs) * 3.6);
      } else {
        this.inConduitPipe = null;
        const baseSpd = vType === 'atv' ? (sprinting ? 29 : 21) : vType === 'truck' ? (sprinting ? 24 : 18) : vType === 'excavator' ? 12 : 14;
        const nx = THREE.MathUtils.clamp(vs.pos.x + worldDx * baseSpd * dt, -135, 132);
        const nz = THREE.MathUtils.clamp(vs.pos.z + worldDz * baseSpd * dt, -430, 260);
        const blockedBySlide =
          vType !== 'excavator' &&
          this.disasterDirector.landslideBlocked &&
          nx > 55 && nx < 73 && nz > -354 && nz < -336 && vs.pos.y < 84;
        if (!blockedBySlide && !this.hitsWall(nx, vs.pos.y + 0.6, vs.pos.z)) vs.pos.x = nx;
        if (!blockedBySlide && !this.hitsWall(vs.pos.x, vs.pos.y + 0.6, nz)) vs.pos.z = nz;
        const gy = this.world.getGroundHeight(vs.pos.x, vs.pos.y + 1.5, vs.pos.z);
        vs.pos.y = THREE.MathUtils.damp(vs.pos.y, Math.max(0.2, gy), 14, dt);
        vs.speedKmh = Math.round(len * baseSpd * 3.6);
      }

      if (len > 0.08 && !this.isBoatVehicle(vType)) {
        const targetYaw = Math.atan2(worldDx, worldDz);
        let diff = targetYaw - vs.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        vs.yaw += diff * Math.min(1, dt * 8);
      }

      if (vType === 'atv') {
        this.atvPos.copy(vs.pos);
        this.atvYaw = vs.yaw;
      }

      const isSub = this.isSubmarineVehicle(vType);
      this.playerPos.set(vs.pos.x, vs.pos.y + (isSub ? 0.4 : 1.0), vs.pos.z);
      this.playerYaw = vs.yaw;
      this.onGround = vType !== 'helicopter' && !isSub && !this.inConduitPipe;
      this.isSwimming = isSub || Boolean(this.inConduitPipe);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.root.visible = false;
      return;
    }

    const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const baseSpeed = this.isSwimming ? (sprinting ? 10.8 : 7.6) : sprinting ? 14.8 : 9.8;
    const speed = baseSpeed * (this.equippedTool === 'shield' ? 0.85 : 1.0);
    this.currentPlayerMoveSpeed = len * speed;

    const playerMoveGuide = { dx: worldDx, dy: verticalSteer, dz: worldDz, ascend: wantAscend, descend: wantDescend };
    const activePipeBefore = this.stepConduitContainment(this.playerPos, dt, true, playerMoveGuide);

    const inPrimordialArea = this.playerPos.z <= -870;
    const subTierBounds = inPrimordialArea
      ? getSubterraneanFloorAndBounds(this.playerPos.x, this.playerPos.y, this.playerPos.z)
      : null;
    const minBoundX =
      this.playerPos.z >= OCEAN_Z_MIN - 20
        ? -310
        : subTierBounds
        ? subTierBounds.minX
        : this.playerPos.z < -420
        ? DEEP_LAKE_BOUNDS.minX - 2
        : -154;
    const maxBoundX =
      this.playerPos.z >= OCEAN_Z_MIN - 20
        ? 310
        : subTierBounds
        ? subTierBounds.maxX
        : 228;
    const minBoundZ = subTierBounds ? subTierBounds.minZ : DEEP_LAKE_BOUNDS.minZ + 2;
    const maxBoundZ = this.playerPos.z >= OCEAN_Z_MIN - 20 ? 995 : 430;
    const nextX = THREE.MathUtils.clamp(this.playerPos.x + worldDx * speed * dt, minBoundX, maxBoundX);
    const nextZ = THREE.MathUtils.clamp(this.playerPos.z + worldDz * speed * dt, minBoundZ, maxBoundZ);

    // Check Gorge Landslide Road Blockage
    const slideBlockX =
      this.disasterDirector.landslideBlocked &&
      nextX > 56 &&
      nextX < 72 &&
      this.playerPos.z > -354 &&
      this.playerPos.z < -336 &&
      this.playerPos.y < 84;
    const slideBlockZ =
      this.disasterDirector.landslideBlocked &&
      this.playerPos.x > 56 &&
      this.playerPos.x < 72 &&
      nextZ > -354 &&
      nextZ < -336 &&
      this.playerPos.y < 84;

    // Horizontal wall collision check (bypassed inside cylindrical pipe bore where stepConduitContainment enforces the wall cleanly)
    if (activePipeBefore) {
      this.playerPos.x = nextX;
      this.playerPos.z = nextZ;
    } else {
      if (!slideBlockX && !this.hitsWall(nextX, this.playerPos.y, this.playerPos.z)) {
        this.playerPos.x = nextX;
      }
      if (!slideBlockZ && !this.hitsWall(this.playerPos.x, this.playerPos.y, nextZ)) {
        this.playerPos.z = nextZ;
      }
    }

    // Steel Ladder Vertical Climb Volume Check
    const nearLadder = this.world.expansion.ladders.find(
      (l) =>
        Math.hypot(this.playerPos.x - l.x, this.playerPos.z - l.z) < l.radius &&
        this.playerPos.y >= l.minY - 0.5 &&
        this.playerPos.y <= l.maxY + 0.8
    );
    const climbingUp = Boolean(nearLadder && (this.keys['Space'] || this.keys['KeyW']));
    const climbingDown = Boolean(
      nearLadder &&
        (this.keys['KeyS'] || this.keys['ShiftLeft'] || this.keys['ShiftRight']) &&
        this.playerPos.y > nearLadder.minY + 0.15
    );
    this.onLadder = Boolean(nearLadder && (climbingUp || climbingDown || this.playerPos.y > nearLadder.minY + 0.35));

    // Check Ground Height & Water Swimming Buoyancy across Lower Basin, Primary Reservoir, Lake, Primordial Expanse, Conduit Pipes & Flooded EMV Tunnel
    const groundY = this.world.getGroundHeight(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    const lakeSurfaceY =
      this.playerPos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ
        ? PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY
        : this.world.expansion.upperCatchmentWater.position.y;
    const primaryReservoirSurfaceY = this.world.upperWaterMesh.position.y;
    const secondaryReservoirSurfaceY = this.world.secondaryWaterMesh.position.y;
    const inTunnelFlood =
      this.playerPos.x >= 43 &&
      this.playerPos.x <= 66 &&
      this.playerPos.z >= -28 &&
      this.playerPos.z <= 8 &&
      this.hydro.level330.tunnelFloodDepth > 0.7 &&
      this.playerPos.y <= 2.0 + this.hydro.level330.tunnelFloodDepth;
    const inLakeSwim =
      ((this.playerPos.z <= DEEP_LAKE_BOUNDS.maxZ &&
        this.playerPos.z >= DEEP_LAKE_BOUNDS.minZ &&
        this.playerPos.x > DEEP_LAKE_BOUNDS.minX &&
        this.playerPos.x < DEEP_LAKE_BOUNDS.maxX &&
        (this.playerPos.y < 6.0 || groundY < lakeSurfaceY - 0.35)) ||
        (this.playerPos.z <= -340 && this.playerPos.y < 6.0) ||
        (this.playerPos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ && groundY < lakeSurfaceY - 0.35)) &&
      this.playerPos.y <= lakeSurfaceY + 0.35;
    const inPrimaryReservoirSwim =
      this.playerPos.z < -49 &&
      this.playerPos.z > -245 &&
      this.playerPos.x > -125 &&
      this.playerPos.x < 228 &&
      groundY < primaryReservoirSurfaceY - 0.35 &&
      this.playerPos.y <= primaryReservoirSurfaceY + 0.35;
    const inSecondaryReservoirSwim =
      this.playerPos.z >= -5.8 &&
      this.playerPos.z < 205 &&
      this.playerPos.x > -130 &&
      this.playerPos.x < 12 &&
      groundY < secondaryReservoirSurfaceY - 0.35 &&
      this.playerPos.y <= secondaryReservoirSurfaceY + 0.35;
    const inOceanSwim =
      this.playerPos.z >= OCEAN_Z_MIN &&
      groundY < OCEAN_WATER_SURFACE_Y - 0.35 &&
      this.playerPos.y <= OCEAN_WATER_SURFACE_Y + 0.35;
    const inLowerBasin =
      (((this.playerPos.z >= 205 && this.playerPos.z < 430) || (this.playerPos.z >= -5.8 && this.playerPos.z < 36 && this.playerPos.x < 12)) &&
        groundY < -0.5 &&
        this.playerPos.y <= Math.max(0.35, this.floodSurgeY + 0.35)) ||
      (this.floodSurgeY > 0.8 && this.playerPos.y <= this.floodSurgeY + 0.25 && this.playerPos.z > -32 && this.playerPos.z < 120);

    const activePipeAfter = this.stepConduitContainment(this.playerPos, 0, true, playerMoveGuide);
    this.inConduitPipe = activePipeAfter ?? activePipeBefore;
    if (this.inConduitPipe) {
      this.notifyConduitTransit(this.inConduitPipe, this.clock.getElapsedTime());
    }

    const localWaterSurfaceY = this.inConduitPipe
      ? this.inConduitPipe.crestY + 2.0
      : inLakeSwim
      ? lakeSurfaceY
      : inPrimaryReservoirSwim
      ? primaryReservoirSurfaceY
      : inSecondaryReservoirSwim
      ? secondaryReservoirSurfaceY
      : inOceanSwim
      ? OCEAN_WATER_SURFACE_Y
      : inTunnelFlood
      ? 2.0 + this.hydro.level330.tunnelFloodDepth
      : this.floodSurgeY;

    const inWaterBasin =
      Boolean(this.inConduitPipe) ||
      inLowerBasin ||
      inLakeSwim ||
      inPrimaryReservoirSwim ||
      inSecondaryReservoirSwim ||
      inOceanSwim ||
      inTunnelFlood;
    if (inWaterBasin && !this.isSwimming && this.playerVel.y < -4) {
      this.emitSplash(this.playerPos.x, localWaterSurfaceY + 0.2, this.playerPos.z, 18, 6.5, 7.5);
    } else if (!this.inConduitPipe && inWaterBasin && len > 0.2 && this.frameCount % 6 === 0) {
      this.emitSplash(this.playerPos.x, localWaterSurfaceY + 0.15, this.playerPos.z, 3, 2.5, 3.2);
    }
    this.isSwimming = inWaterBasin;
    if (!inWaterBasin) this.touchDiveActive = false;

    if (nearLadder && (climbingUp || climbingDown)) {
      const climbSpeed = climbingUp ? 6.4 : -5.6;
      this.playerPos.y = THREE.MathUtils.clamp(
        this.playerPos.y + climbSpeed * dt,
        nearLadder.minY,
        nearLadder.maxY
      );
      this.playerVel.y = 0;
      this.onGround = true;
    } else if (nearLadder && this.onLadder) {
      this.playerVel.y = 0;
      this.onGround = true;
    } else if (this.inConduitPipe) {
      // Zero-damage smooth 3D swim/dive inside the colossal 26m–29m dual-movement spillway conduit
      if (wantAscend) {
        this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, 10.5, 8.5, dt);
      } else if (wantDescend || this.touchDiveActive) {
        this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, -10.5, 8.5, dt);
      } else {
        this.playerVel.y *= Math.exp(-6.0 * dt);
      }
      this.playerPos.y += this.playerVel.y * dt;
      this.stepConduitContainment(this.playerPos, 0, true, playerMoveGuide);
      this.onGround = false;
      this.jetpackFuel = Math.min(100, this.jetpackFuel + 15 * dt);
    } else if (inWaterBasin) {
      // Full 3D Underwater Dive & Neutral-Buoyancy Depth Control (Space/Up ascends, Shift/C/Down dives to seabed)
      const subTier = inLakeSwim
        ? getSubterraneanFloorAndBounds(this.playerPos.x, this.playerPos.y, this.playerPos.z)
        : null;
      const diveBedY = subTier
        ? subTier.floorY + 0.85
        : inPrimaryReservoirSwim || inSecondaryReservoirSwim || inOceanSwim
        ? this.world.getTerrainHeight(this.playerPos.x, this.playerPos.z) + 0.45
        : groundY;
      const minSwimY = Math.min(localWaterSurfaceY - 0.5, diveBedY);
      const diveSpd = subTier && this.playerPos.y < -36 ? 18.0 : 8.8;
      if (wantAscend) {
        this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, diveSpd + 0.4, 8.5, dt);
      } else if (wantDescend || this.touchDiveActive) {
        this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, -diveSpd, 8.5, dt);
      } else {
        this.playerVel.y *= Math.exp(-6.2 * dt);
        if (this.playerPos.y > localWaterSurfaceY - 0.9) {
          const surfaceBuoyancy = (localWaterSurfaceY - 0.65 - this.playerPos.y) * 10.0;
          this.playerVel.y += surfaceBuoyancy * dt;
        }
      }
      if (subTier && this.playerPos.y < 4.0) {
        this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, subTier.minX, subTier.maxX);
        this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, subTier.minZ, subTier.maxZ);
      }
      this.playerPos.y += this.playerVel.y * dt;
      const maxSwimY = wantAscend ? localWaterSurfaceY + 0.25 : localWaterSurfaceY - 0.2;
      if (this.playerPos.y > maxSwimY) {
        this.playerPos.y = maxSwimY;
        this.playerVel.y = Math.min(0, this.playerVel.y);
      }
      if (inPrimaryReservoirSwim) {
        this.playerPos.addScaledVector(this.lastPrimaryHazardResult.currentPush, dt);
      }
      if (this.playerPos.y < minSwimY) {
        this.playerPos.y = minSwimY;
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

    // Dam Throat Gushing Torrent & Water Drain ΔP Hazards (never damages player inside zero-damage Cup Spillway pipes)
    if (!this.inConduitPipe) {
      this.applyHydroTorrentHazards(dt);
    }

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
    const reloadProgress =
      this.reloadTimer > 0 && this.reloadDuration > 0
        ? 1 - this.reloadTimer / this.reloadDuration
        : 0;
    animateCharacterRig(
      this.playerRig,
      this.onLadder ? (climbingUp || climbingDown ? 1.0 : 0.05) : len,
      dt,
      this.isAiming || this.isFiring,
      this.swingTimer,
      this.isSwimming,
      this.onLadder,
      {
        recoil: this.weaponRecoil,
        reloadProgress,
        barrelSpin: this.minigunRotorAngle,
        muzzleFlash: this.muzzleFlashTimer > 0,
      }
    );

    // First-person animated viewmodel
    const showFp =
      this.cameraMode === 'first_person' &&
      !this.inVehicle &&
      !this.rovPiloting &&
      (this.equippedTool === 'm4a1' ||
        this.equippedTool === 'pistol' ||
        this.equippedTool === 'minigun' ||
        this.equippedTool === 'rpg');
    this.fpWeaponGroup.visible = showFp;
    if (showFp) {
      const bob = Math.min(1, len) * Math.sin(this.clock.elapsedTime * 9.5) * 0.012;
      const aimX = this.isAiming ? 0.11 : 0.27;
      const aimY = this.isAiming ? -0.175 : -0.22;
      this.fpWeaponGroup.position.x = THREE.MathUtils.damp(this.fpWeaponGroup.position.x, aimX, 14, dt);
      this.fpWeaponGroup.position.y = THREE.MathUtils.damp(this.fpWeaponGroup.position.y, aimY + bob, 14, dt);
      const reloadDip = reloadProgress > 0 ? Math.sin(reloadProgress * Math.PI) : 0;
      this.fpWeaponRecoilGroup.position.z = this.weaponRecoil * 0.075;
      this.fpWeaponRecoilGroup.position.y = -reloadDip * 0.095;
      this.fpWeaponRecoilGroup.rotation.x = this.weaponRecoil * 0.14 - reloadDip * 0.55;
      this.fpWeaponRecoilGroup.rotation.z = reloadDip * 0.32;
      this.fpMagMesh.position.y = -0.11 - reloadDip * 0.14;
      this.fpMinigunRotor.rotation.z = this.minigunRotorAngle;
      const flashOn = this.muzzleFlashTimer > 0;
      this.fpMuzzleFlash.visible = flashOn;
      if (flashOn) {
        const fs = 0.85 + Math.random() * 0.55;
        this.fpMuzzleFlash.scale.set(fs, fs, fs * 1.4);
        this.fpMuzzleFlash.rotation.z += dt * 32;
      }
      this.fpMuzzleLight.intensity = flashOn ? 4.8 : 0;
    }
  }

  private getLocalWaterSurfaceY(x: number, y: number, z: number): number {
    if (
      z <= DEEP_LAKE_BOUNDS.maxZ &&
      z >= DEEP_LAKE_BOUNDS.minZ &&
      x > DEEP_LAKE_BOUNDS.minX &&
      x < DEEP_LAKE_BOUNDS.maxX
    ) {
      return this.world.expansion.upperCatchmentWater.position.y;
    }
    if (z < -48 && z > -245 && x > -125 && x < 228) {
      return this.world.upperWaterMesh.position.y;
    }
    if (z >= -5.8 && z < 205 && x > -130 && x < 12) {
      return this.world.secondaryWaterMesh.position.y;
    }
    if (z >= OCEAN_Z_MIN) {
      return OCEAN_WATER_SURFACE_Y;
    }
    if (
      x >= 43 &&
      x <= 66 &&
      z >= -28 &&
      z <= 8 &&
      this.hydro.level330.tunnelFloodDepth > 0.7 &&
      y <= 2.0 + this.hydro.level330.tunnelFloodDepth
    ) {
      return 2.0 + this.hydro.level330.tunnelFloodDepth;
    }
    return this.floodSurgeY;
  }

  private applyHydroTorrentHazards(dt: number): void {
    // 0. Active Turbine Runner Blades & High-Pressure Ejection Plunge (Catwalk deck below Y=4 stays cleanly passable!)
    for (let i = 0; i < this.world.turbineXs.length; i++) {
      const tb = this.turbines[i];
      if (!tb || !tb.active) continue;
      const tx = this.world.turbineXs[i];
      const inRunnerOrArc =
        Math.abs(this.playerPos.x - tx) < 2.8 &&
        this.playerPos.z >= -4.8 &&
        this.playerPos.z <= 2.4 &&
        this.playerPos.y >= 4.4 &&
        this.playerPos.y <= 9.6;
      const inPlungeBoil =
        Math.abs(this.playerPos.x - tx) < 3.0 &&
        this.playerPos.z >= 1.8 &&
        this.playerPos.z <= 6.8 &&
        this.playerPos.y < 4.4;
      if (inRunnerOrArc || inPlungeBoil) {
        this.lastUniqueDeath = {
          causeId: 'turbine_shrapnel',
          title: `TURBINE #${tb.id} HYDRO-BLADE EJECTION`,
          criteriaMet: `Entered active Turbine #${tb.id} high-pressure discharge zone (active RPM: ${tb.rpm})`,
          fatalRadiusM: 3.0,
          actualDistanceM: Math.round(Math.abs(this.playerPos.x - tx) * 10) / 10,
          altitudeDeltaM: Math.round((this.playerPos.y - 7.6) * 10) / 10,
          gearBypassHint: 'Shut down Turbine via Control Room/Tablet before entering bay',
          timestampSec: Math.round(this.clock.getElapsedTime()),
        };
        this.triggerPlayerDeathIntoWater(`Blasted into pieces & thrown into water by active Turbine ${tb.id}!`, 26);
        return;
      }
    }

    // 1. Exterior Release Valves remain dry downstream (water discharges strictly through active turbines)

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
        this.lastUniqueDeath = {
          causeId: 'breach_jet',
          title: 'THROAT BREACH HIGH-PRESSURE WATER JET',
          criteriaMet: 'Entered breached center dam throat (X:-23..-7, Y<38m) during structural fracture',
          fatalRadiusM: 16,
          actualDistanceM: Math.round(Math.abs(this.playerPos.x + 15) * 10) / 10,
          altitudeDeltaM: Math.round((this.playerPos.y - 12) * 10) / 10,
          gearBypassHint: 'Equip Aegis Shield or deploy Hard-Light Flood Barriers before crossing breach',
          timestampSec: Math.round(this.clock.getElapsedTime()),
        };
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
        this.lastUniqueDeath = {
          causeId: 'intake_vortex',
          title: 'DELTA-P DRAINAGE INTAKE ENTRAPMENT',
          criteriaMet: 'Swam past yellow hazard buoys into active Delta-P intake suction (-104<=X<=-68)',
          fatalRadiusM: 16,
          actualDistanceM: Math.round(Math.abs(this.playerPos.x + 85) * 10) / 10,
          altitudeDeltaM: 0,
          gearBypassHint: 'Never cross yellow ΔP safety buoys; use Grapple tether if pulled',
          timestampSec: Math.round(this.clock.getElapsedTime()),
        };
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

  private notifyConduitTransit(conduit: SpillwayConduitDescriptor, elapsed: number): void {
    if (elapsed - this.lastConduitNotifySec < 9.0) return;
    this.lastConduitNotifySec = elapsed;
    const isForward = this.conduitTravelDir === 1;
    const dest = isForward
      ? conduit.targetZone === 'primary_reservoir'
        ? 'Primary Reservoir'
        : 'Secondary Reservoir'
      : conduit.id === 'lake_to_primary'
      ? 'Deep Lake Opening'
      : 'Primary Reservoir Cup Opening';
    const dirLabel = isForward ? 'Opening → Exit' : 'Exit → Opening';
    this.showAlert(`${conduit.label} 29m Conduit (${dirLabel}) — Suction Transit to ${dest}`);
  }

  private stepConduitContainment(
    pos: THREE.Vector3,
    dt: number,
    allowGalleryDeckExclusion: boolean,
    moveGuide?: { dx: number; dy: number; dz: number; ascend?: boolean; descend?: boolean }
  ): SpillwayConduitDescriptor | null {
    if (allowGalleryDeckExclusion) {
      // Do not pull player off the walkable side inspection catwalks unless they step into the giant water bore
      const onPrimaryGallery =
        pos.x >= -135.2 &&
        pos.x <= -131.8 &&
        pos.z >= -80.0 &&
        pos.z <= 40.0 &&
        pos.y >= 6.0 &&
        pos.y <= 11.2;
      const onLakeGallery =
        pos.x >= -101.2 &&
        pos.x <= -97.8 &&
        pos.z >= -402.0 &&
        pos.z <= -244.0 &&
        pos.y >= 54.5 &&
        pos.y <= 60.5;
      if (onPrimaryGallery || onLakeGallery) {
        return null;
      }
    }

    const conduits = this.world.morningGlory.conduits;
    for (let cIdx = 0; cIdx < conduits.length; cIdx++) {
      const c = conduits[cIdx];

      // 1. Check Cup-Shaped Overflow Funnel Intake Mouth (Opening <-> Exit bidirectional suction)
      const dx = pos.x - c.funnelCenter.x;
      const dz = pos.z - c.funnelCenter.z;
      const distH = Math.hypot(dx, dz);

      if (
        this.conduitPortalCooldown <= 0 &&
        dt > 0 &&
        distH >= c.funnelRadius - 1.0 &&
        distH <= c.funnelRadius + 28.0 &&
        pos.y <= c.crestY + 3.0 &&
        pos.y >= c.throatY - 22.0
      ) {
        // Strong radial suction draw toward the 44m Cup Mouth (skip if player is walking above rim walkway)
        if (!(allowGalleryDeckExclusion && pos.y >= c.crestY + 1.8)) {
          const suctionFactor = 1.0 - (distH - (c.funnelRadius - 1.0)) / 29.0;
          const pullSpeed = 4.6 + Math.max(0, suctionFactor) * 8.8;
          if (distH > 0.2) {
            pos.x -= (dx / distH) * pullSpeed * dt;
            pos.z -= (dz / distH) * pullSpeed * dt;
          }
          pos.y = THREE.MathUtils.damp(pos.y, c.crestY - 0.8, 2.2, dt);
        }
      }

      if (distH <= c.funnelRadius + 2.5 && pos.y >= c.throatY - 1.5 && pos.y <= c.crestY + 2.5) {
        if (distH < c.funnelRadius - 0.7 && pos.y <= c.crestY + 1.8) {
          if (this.conduitPortalCooldown > 0) continue;

          // If riding Exit -> Opening and reaching/ascending past the crest, eject cleanly into upstream water body!
          if (
            this.conduitTravelDir === -1 &&
            (pos.y >= c.crestY + 0.45 || (moveGuide?.ascend && pos.y >= c.crestY - 0.8))
          ) {
            this.conduitPortalCooldown = 2.6;
            const outAng = distH > 0.4 ? Math.atan2(dz, dx) : 0.4;
            pos.x = c.funnelCenter.x + Math.cos(outAng) * (c.funnelRadius + 3.5);
            pos.z = c.funnelCenter.z + Math.sin(outAng) * (c.funnelRadius + 3.5);
            pos.y = c.crestY + 0.6;
            this.emitSplash(pos.x, c.crestY + 0.2, pos.z, 18, 7.0, 8.0);
            this.showAlert(`${c.label} — Emerged at Cup Opening (Exit → Opening)`);
            return null;
          }

          if (dt > 0) {
            if (!this.inConduitPipe) {
              this.conduitTravelDir = 1;
            }
            if (moveGuide?.ascend || (moveGuide && moveGuide.dy > 0.3)) {
              this.conduitTravelDir = -1;
            } else if (moveGuide?.descend || (moveGuide && moveGuide.dy < -0.3)) {
              this.conduitTravelDir = 1;
            }
            const funnelT = THREE.MathUtils.clamp((pos.y - c.throatY) / Math.max(1, c.crestY - c.throatY), 0, 1);
            const maxFunnelR = THREE.MathUtils.lerp(c.shaftRadius - 1.4, c.funnelRadius - 1.4, funnelT);
            if (distH > maxFunnelR && distH > 0.05) {
              const s = maxFunnelR / distH;
              pos.x = c.funnelCenter.x + dx * s;
              pos.z = c.funnelCenter.z + dz * s;
            }
            pos.x = THREE.MathUtils.damp(pos.x, c.funnelCenter.x, 1.5, dt);
            pos.z = THREE.MathUtils.damp(pos.z, c.funnelCenter.z, 1.5, dt);
            pos.y += (this.conduitTravelDir === 1 ? -8.4 : 11.8) * dt;
          }
          return c;
        }
      }

      // 2. Exit Portal Bidirectional Suction Field (pulls nearby water entities into Exit -> Opening)
      const distOutlet = pos.distanceTo(c.outletPos);
      if (
        this.conduitPortalCooldown <= 0 &&
        dt > 0 &&
        !this.inConduitPipe &&
        distOutlet <= c.tunnelRadius + 28.0
      ) {
        const pullPct = 1.0 - distOutlet / (c.tunnelRadius + 28.0);
        const exitPull = (4.8 + pullPct * 9.0) * dt;
        _conduitRad.copy(c.outletPos).sub(pos);
        const lenOut = _conduitRad.length();
        if (lenOut > 0.2) {
          pos.addScaledVector(_conduitRad, exitPull / lenOut);
        }
        if (distOutlet <= c.tunnelRadius + 1.8 && pos.y <= c.outletPos.y + c.tunnelRadius + 1.0) {
          this.conduitTravelDir = -1;
          c.curve.getPointAt(0.985, _conduitSamplePt);
          pos.lerp(_conduitSamplePt, 0.55);
          this.notifyConduitTransit(c, this.clock.getElapsedTime());
          return c;
        }
      }

      // 3. Sample nearest point along the 26m shaft -> circular bottom bend -> 29m middle outlet tunnel
      let bestT = 0;
      let bestDistSq = Infinity;
      const coarseSteps = 32;
      for (let i = 0; i <= coarseSteps; i++) {
        const t = i / coarseSteps;
        c.curve.getPointAt(t, _conduitSamplePt);
        const d2 = pos.distanceToSquared(_conduitSamplePt);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestT = t;
        }
      }
      const span = 1 / coarseSteps;
      let refinedT = bestT;
      for (let j = -3; j <= 3; j++) {
        const t = THREE.MathUtils.clamp(bestT + (j / 3) * span, 0, 1);
        c.curve.getPointAt(t, _conduitSamplePt);
        const d2 = pos.distanceToSquared(_conduitSamplePt);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          refinedT = t;
        }
      }

      c.curve.getPointAt(refinedT, _conduitSamplePt);
      c.curve.getTangentAt(refinedT, _conduitSampleTan);
      const junctionMix = THREE.MathUtils.smoothstep(refinedT, 0.43, 0.52);
      const innerR = THREE.MathUtils.lerp(c.shaftRadius, c.tunnelRadius, junctionMix);
      const pastOutlet =
        refinedT >= 0.99 &&
        _conduitRad.copy(pos).sub(_conduitSamplePt).dot(_conduitSampleTan) > 2.2;
      const radialDist = Math.hypot(
        pos.x - _conduitSamplePt.x,
        pos.y - _conduitSamplePt.y,
        pos.z - _conduitSamplePt.z
      );

      if (!pastOutlet && radialDist <= innerR + 1.8) {
        if (this.conduitPortalCooldown > 0 && refinedT >= 0.96) continue;

        if (this.conduitTravelDir === 1 && refinedT >= 0.985 && dt > 0) {
          // Cleanly eject at exit portal into destination reservoir
          this.conduitPortalCooldown = 2.6;
          pos.copy(c.outletPos).addScaledVector(_conduitSampleTan, 5.5);
          this.emitSplash(pos.x, pos.y + 0.2, pos.z, 20, 7.5, 8.5);
          return null;
        }

        const maxWallR = innerR - 1.4;
        if (radialDist > maxWallR && radialDist > 0.001) {
          _conduitRad
            .copy(pos)
            .sub(_conduitSamplePt)
            .multiplyScalar(maxWallR / radialDist);
          pos.copy(_conduitSamplePt).add(_conduitRad);
        }

        if (dt > 0) {
          let steerAlign = 0;
          if (moveGuide) {
            _conduitMoveVec.set(moveGuide.dx, moveGuide.dy, moveGuide.dz);
            steerAlign = _conduitMoveVec.dot(_conduitSampleTan);
            if (steerAlign > 0.22) {
              this.conduitTravelDir = 1;
            } else if (steerAlign < -0.22 || (refinedT < 0.35 && moveGuide.ascend)) {
              this.conduitTravelDir = -1;
            }
          }
          const baseDrift = refinedT < 0.44 ? 11.2 : 13.6;
          const steerBoost = Math.abs(steerAlign) * 11.5;
          pos.addScaledVector(_conduitSampleTan, this.conduitTravelDir * (baseDrift + steerBoost) * dt);
        }
        return c;
      }
    }
    return null;
  }

  private updateCamera(dt: number, elapsed: number): void {
    if (this.previewStage === 'intro') {
      // Dramatic flyover: Lake -> Primary Dam -> Primary Reservoir -> Secondary Dam Powerhouse
      const t = THREE.MathUtils.clamp(this.introElapsed / 3.8, 0, 1);
      _v1.set(
        THREE.MathUtils.lerp(-65, -24, t),
        THREE.MathUtils.lerp(88, 34, t),
        THREE.MathUtils.lerp(-140, 56, t)
      );
      _v2.set(-15, THREE.MathUtils.lerp(54, 18, t), THREE.MathUtils.lerp(-38, -14, t));
      if (this.snapCameraNextFrame) {
        this.camera.position.copy(_v1);
        this.snapCameraNextFrame = false;
      } else {
        this.camera.position.lerp(_v1, 1 - Math.exp(-3.5 * dt));
      }
      this.camera.lookAt(_v2);
      return;
    }

    if (this.previewStage === 'menu' || this.previewStage === 'mode_select') {
      // Scenic alpine & dam panoramic orbit matching the Main Page screenshot
      _v1.set(-48 + Math.sin(elapsed * 0.18) * 14, 34 + Math.cos(elapsed * 0.15) * 3, 72);
      _v2.set(-12, 24, -18);
      if (this.snapCameraNextFrame) {
        this.camera.position.copy(_v1);
        this.snapCameraNextFrame = false;
      } else {
        this.camera.position.lerp(_v1, 1 - Math.exp(-3 * dt));
      }
      this.camera.lookAt(_v2);
      return;
    }

    // Continuous camera control for players — optional Director Flyover transitions cleanly with [Space]/[B]
    if (this.cinematicDirector.isFlyoverBlockingCamera()) {
      if (this.cinematicDirector.sampleCamera(dt, _v1, _v2)) {
        this.camera.position.lerp(_v1, 1 - Math.exp(-7 * dt));
        this.camera.lookAt(_v2);
        return;
      }
    }

    const shakeMag = this.seismicShake * 0.55;
    const shakeX = shakeMag > 0.005 ? Math.sin(elapsed * 37.0) * shakeMag : 0;
    const shakeY = shakeMag > 0.005 ? Math.cos(elapsed * 43.0) * shakeMag * 0.7 : 0;

    // Morning Glory Spillway Interactive Inspection Camera Modes
    if (this.spillwayInspectionMode === 'overhead') {
      const orb = elapsed * 0.22;
      _v1.set(
        MORNING_GLORY_CENTER_X + Math.sin(orb) * 26 + shakeX,
        96 + shakeY,
        MORNING_GLORY_CENTER_Z - 34 + Math.cos(orb) * 16
      );
      _v2.set(MORNING_GLORY_CENTER_X, 55, MORNING_GLORY_CENTER_Z);
      this.camera.position.lerp(_v1, 1 - Math.exp(-7 * dt));
      this.camera.lookAt(_v2);
      return;
    }

    if (this.spillwayInspectionMode === 'cutaway') {
      const sway = Math.sin(elapsed * 0.16) * 18;
      _v1.set(-206 + shakeX, 46 + shakeY, -30 + sway);
      _v2.set(-102, 22, -36);
      this.camera.position.lerp(_v1, 1 - Math.exp(-7 * dt));
      this.camera.lookAt(_v2);
      return;
    }

    // CCTV Live Feed Camera Override
    if (this.activeCctvId !== null) {
      const camNode = this.world.facilities.cctvCameraNodes[this.activeCctvId - 1];
      if (camNode) {
        this.camera.position.lerp(camNode.pos, 1 - Math.exp(-9 * dt));
        this.camera.lookAt(camNode.lookAt);
        return;
      }
    }

    if (this.rovPiloting) {
      const camDist = this.inConduitPipe ? 5.6 : 7.4;
      const targetX = this.rovPos.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist + shakeX;
      const targetY = this.rovPos.y + 1.4 + Math.sin(this.cameraPitch) * camDist + shakeY;
      const targetZ = this.rovPos.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;
      const minRovCamY = this.inConduitPipe
        ? this.rovPos.y - 4.0
        : this.rovPos.y < 6.0 && this.rovPos.z <= -340
        ? getSubterraneanFloorAndBounds(targetX, this.rovPos.y, targetZ).floorY + 1.1
        : Math.max(1.2, this.world.getTerrainHeight(targetX, targetZ) + 0.9);
      _v1.set(targetX, Math.max(minRovCamY, targetY), targetZ);
      this.camera.position.lerp(_v1, 1 - Math.exp(-12 * dt));
      this.camera.lookAt(this.rovPos);
      return;
    }

    if (this.cameraMode === 'cinematic') {
      const ang = elapsed * 0.22;
      _v1.set(Math.cos(ang) * 95 + shakeX, 58 + Math.sin(ang * 0.7) * 14 + shakeY, -160 + Math.sin(ang) * 195);
      _v2.set(-12, 34, -220);
      this.camera.position.lerp(_v1, 1 - Math.exp(-3.5 * dt));
      this.camera.lookAt(_v2);
      return;
    }

    if (this.cameraMode === 'overview') {
      _v1.set(-15 + shakeX, 38 + shakeY, 54);
      _v2.set(-15, 11, -18);
      this.camera.position.lerp(_v1, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(_v2);
      return;
    }

    if (this.cameraMode === 'first_person' && !this.inVehicle) {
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

    // Smooth 3rd-Person Follow Orbit Camera (scales distance seamlessly per vehicle type & inside underground pipe galleries)
    const inUndergroundTunnelGallery =
      !this.inVehicle &&
      ((this.playerPos.x >= -136.5 && this.playerPos.x <= -131.0 && this.playerPos.z >= -82 && this.playerPos.z <= 42 && this.playerPos.y < 14) ||
        (this.playerPos.x >= -102.5 && this.playerPos.x <= -96.5 && this.playerPos.z >= -404 && this.playerPos.z <= -242 && this.playerPos.y >= 52 && this.playerPos.y < 66));

    let camDist =
      this.activeVehicle === 'helicopter'
        ? 15.2
        : this.activeVehicle === 'truck' || this.isSubmarineVehicle(this.activeVehicle)
        ? 13.5
        : this.inVehicle
        ? 11.2
        : this.isAiming
        ? 4.8
        : 8.5;
    if (this.inConduitPipe) {
      camDist = Math.min(camDist, 6.2);
    } else if (inUndergroundTunnelGallery) {
      camDist = Math.min(camDist, 4.8);
    }
    const focusY = this.activeVehicle === 'helicopter' ? this.playerPos.y + 2.35 : this.playerPos.y + 1.8;
    const targetX = this.playerPos.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist + shakeX;
    const targetY = focusY + Math.sin(this.cameraPitch) * camDist + shakeY;
    const targetZ = this.playerPos.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;

    const minCamY = this.inConduitPipe
      ? this.playerPos.y - 4.2
      : inUndergroundTunnelGallery
      ? this.playerPos.y + 0.35
      : this.activeVehicle === 'helicopter'
      ? Math.max(1.2 + this.floodSurgeY, this.playerPos.y + 0.95)
      : this.playerPos.y < 6.0 && this.playerPos.z <= -340
      ? getSubterraneanFloorAndBounds(targetX, this.playerPos.y, targetZ).floorY + 1.1
      : this.isBoatVehicle(this.activeVehicle)
      ? Math.max(
          this.getLocalWaterSurfaceY(targetX, this.playerPos.y, targetZ) + 0.55,
          this.world.getTerrainHeight(targetX, targetZ) + 0.75
        )
      : this.isSwimming || this.isSubmarineVehicle(this.activeVehicle)
      ? Math.max(-48, this.world.getTerrainHeight(targetX, targetZ) + 0.75)
      : 1.2 + this.floodSurgeY;
    _v1.set(targetX, Math.max(minCamY, targetY), targetZ);
    if (this.snapCameraNextFrame || this.camera.position.distanceToSquared(_v1) > 4225) {
      this.camera.position.copy(_v1);
      this.snapCameraNextFrame = false;
    } else {
      this.camera.position.lerp(_v1, 1 - Math.exp(-14 * dt));
    }
    _v2.set(this.playerPos.x, this.playerPos.y + 1.65, this.playerPos.z);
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
    ctx.strokeStyle = boat.state === 'waiting' && boat.timer <= 3 ? '#ef4444' : '#facc15';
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
      ctx.fillStyle = boat.timer <= 3 ? '#f87171' : '#fde047';
      ctx.fillText(`${Math.max(0, Math.ceil(boat.timer))}s · [E] BOARD`, 128, 72);
    } else if (boat.state === 'to_tunnel' || boat.state === 'in_tunnel') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('IN TUNNEL →', 128, 72);
    } else {
      ctx.fillStyle = '#4ade80';
      ctx.fillText('AT EVAC CENTER', 128, 72);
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
        // Cruise quickly north into Rescue Dock Berth (Z=15.5) so players can board before 20s departure
        b.pos.x = THREE.MathUtils.damp(b.pos.x, b.berthX, 4.5, dt);
        b.pos.z = THREE.MathUtils.damp(b.pos.z, 15.5, 4.2, dt);
        b.yaw = Math.PI;
        if (Math.abs(b.pos.z - 15.5) < 1.2) {
          b.pos.z = 15.5;
          b.state = 'waiting';
          b.timer = this.manualDestruction.active
            ? Math.max(0, this.manualDestruction.countdownSec - 20.0)
            : 6.0;
          b.lastDrawnSec = -1;
        }
      } else if (b.state === 'waiting') {
        view.group.visible = true;
        if (this.manualDestruction.active && this.manualDestruction.phase === 'countdown') {
          b.timer = Math.max(0, this.manualDestruction.countdownSec - 20.0);
        } else {
          b.timer -= dt;
        }
        if (b.timer <= 0) {
          b.timer = 0;
          b.state = 'to_tunnel';
          b.lastDrawnSec = -1;
          if (this.boardedBoatId === b.id) {
            this.showAlert(`Evac Boat #${b.id} departing through Mountain Tunnel to Emergency Evacuation Center!`);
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
          b.pos.x += (dx / dist) * 32 * dt;
          b.pos.z += (dz / dist) * 32 * dt;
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
          b.pos.x += (dx / dist) * 34 * dt;
          b.pos.z += (dz / dist) * 34 * dt;
          b.yaw = Math.atan2(dx, dz);
        } else {
          b.state = 'at_tower';
          b.pos.set(50 + (b.id - 1) * 4.0, 0.15, 220);
          b.yaw = Math.PI;
          b.lastDrawnSec = -1;
          // Safely disembark boarded player onto 3rd Floor Observation Deck overlooking the dams!
          if (this.boardedBoatId === b.id) {
            this.boardedBoatId = null;
            this.playerPos.set(56, 34.4, 234);
            this.playerVel.set(0, 0, 0);
            this.playerYaw = Math.PI;
            this.cameraYaw = Math.PI;
            this.cameraPitch = 0.06;
            this.sound.playPointChime();
            this.showAlert('Arrived safely at 3-Floor Emergency Evacuation Center! Watch the dam collapse from 3F Deck!');
          }
        }
      } else if (b.state === 'at_tower') {
        view.group.visible = true;
      }

      // Sync 3D boat transform + wake splash
      view.group.position.set(b.pos.x, 0.12 + Math.sin(elapsed * 2.8 + i) * 0.1, b.pos.z);
      view.group.rotation.y = b.yaw;
      (view.beacon.material as THREE.MeshBasicMaterial).color.setHex(
        b.state === 'waiting' && b.timer <= 3 && Math.sin(elapsed * 14) > 0 ? 0xef4444 : 0xfacc15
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

    // Hydrostatic Head Pressure Ratio H/H0 and Torricelli Orifice Velocity sqrt(H/H0)
    const headHeight = Math.max(20, this.waterLevel - 110);
    const headRatio = THREE.MathUtils.clamp(headHeight / 140, 0.25, 1.85);
    const torricelliSqrt = Math.sqrt(headRatio);
    this.headFactor = torricelliSqrt;

    let totalMW = 0;
    for (let i = 0; i < this.turbines.length; i++) {
      const tb = this.turbines[i];
      if (tb.health <= 20) {
        tb.jammed = true;
      } else if (!tb.jammed) {
        tb.jammed = false;
      }
    }

    // Accumulate active leak seepage & structural integrity loss across active procedural fractures + underwater leaks
    const activeUnderwaterLeaks = this.world.expansion.underwaterLeaks.filter((l) => l.active).length;
    const activeFireCount = this.world.expansion.fireClusters.filter((f) => f.active).length;

    let activeLeakCount = activeUnderwaterLeaks;
    let fractureDrain = 0;
    let integrityDrain = activeUnderwaterLeaks * 0.22 + this.disasterDirector.earthquakeIntensity * 0.55;
    for (let i = 0; i < this.fractures.length; i++) {
      const f = this.fractures[i];
      if (!f.active) continue;
      activeLeakCount++;
      f.severity = Math.min(1.0, f.severity + dt * (0.012 + Math.max(0, headRatio - 0.75) * 0.022));
      fractureDrain += (0.28 + f.severity * 0.75) * torricelliSqrt;
      integrityDrain += 0.36 + f.severity * 0.72;
    }

    // Step Two-Dam Hydro Simulation & Dynamic Disaster Director
    const prevEmvAuto = this.hydro.level330.autoTriggered;
    const hydroRes = this.hydro.step({
      dt,
      waterLevel: this.waterLevel,
      safetyLevel: this.safetyLevel,
      criticalLevel: this.criticalLevel,
      breachActive: this.breachActive,
      damIntegrity: this.damIntegrity,
      fractureDrain: fractureDrain + activeUnderwaterLeaks * 0.45,
      rainEnabled: this.weatherState.effectiveRainEnabled,
      isStorm: this.weatherState.effectiveTimeOfDay === 'storm',
      landslideBlocked: this.disasterDirector.landslideBlocked,
      earthquakeActive: this.disasterDirector.earthquakeIntensity > 0,
      floodSurgeMultiplier: this.disasterDirector.floodSurgeMultiplier,
      extremeInflowMultiplier: this.disasterDirector.extremeInflowMultiplier,
      activeFires: activeFireCount,
      turbines: this.turbines,
    });

    totalMW = hydroRes.totalMw;
    this.headFactor = hydroRes.headFactor;
    this.flowRate = hydroRes.netFlowRate;

    if (!prevEmvAuto && this.hydro.level330.autoTriggered) {
      this.sound.playValveGear();
      this.showAlert('LEVEL-330 AUTO OVERFLOW TRIGGERED! Emergency Pipe Valves opening automatically!');
    }

    // Step Structural Health Manager (Part 13)
    const builtBarriers = this.world.facilities.barrierSlots.filter((b) => b.built).length;
    const structRes = this.structural.step({
      dt,
      elapsed,
      waterLevel: this.waterLevel,
      safetyLevel: this.safetyLevel,
      upperReservoirLevel: this.hydro.primaryDam.upperReservoirLevel,
      tunnelFloodDepth: this.hydro.level330.tunnelFloodDepth,
      downstreamHeightM: hydroRes.downstreamRiverHeightM,
      earthquakeIntensity: this.disasterDirector.earthquakeIntensity,
      rupturedPipeActive: this.disasterDirector.rupturedPipeActive,
      landslideBlocked: this.disasterDirector.landslideBlocked,
      activeFires: activeFireCount,
      blackoutActive: this.hydro.grid.blackoutActive,
      underwaterLeaks: activeUnderwaterLeaks,
      activeFractures: this.fractures.filter((f) => f.active).length,
      constructedBarriers: builtBarriers,
    });

    // Update Oxygen while swimming underwater (scuba triples stamina; zero-damage inside Cup Spillway pipes!)
    if (this.inConduitPipe) {
      this.oxygenPct = Math.min(100, this.oxygenPct + 25 * dt);
    } else if (this.isSwimming && !this.isSubmarineVehicle(this.activeVehicle)) {
      const localWaterSurfaceY = this.getLocalWaterSurfaceY(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      const subSurface = this.playerPos.y < localWaterSurfaceY - 1.2;
      if (subSurface) {
        const baseDrain = this.inventory.includes('scuba') ? 1.8 : 6.5;
        const drain = baseDrain * this.lastPrimaryHazardResult.oxygenDrainMultiplier;
        this.oxygenPct = Math.max(0, this.oxygenPct - drain * dt);
        if (this.oxygenPct <= 0) {
          this.health = Math.max(0, this.health - 12 * dt);
        }
      } else {
        this.oxygenPct = Math.min(100, this.oxygenPct + 25 * dt);
      }
      if (this.lastPrimaryHazardResult.healthDamagePerSec > 0 && this.previewStage === 'playing') {
        this.health = Math.max(0, this.health - this.lastPrimaryHazardResult.healthDamagePerSec * dt);
        if (this.health <= 0) {
          this.triggerPlayerDeathIntoWater('Overwhelmed by Primary Reservoir aquatic hazard!', 18);
        }
      }
    } else {
      this.oxygenPct = Math.min(100, this.oxygenPct + 35 * dt);
    }

    // Periodic Emergency Siren audio pulse when active
    if (this.sirenActive && elapsed >= this.nextSirenPulse) {
      this.nextSirenPulse = elapsed + 2.6;
      this.sound.playSirenWail();
    }

    if (this.previewStage === 'playing') {
      this.disasterDirector.update(dt, true, this.getDisasterCallbacks());

      // Automatic firefighting pump suppresses active fires when running
      const firePump = this.hydro.pumps.find((p) => p.role === 'firefighting');
      if (firePump && firePump.running && !firePump.fault) {
        this.world.expansion.fireClusters.forEach((f, idx) => {
          if (f.active) {
            f.intensity = Math.max(0, f.intensity - dt * 0.08);
            if (f.intensity <= 0.05) {
              f.active = false;
              f.group.visible = false;
              const tx = this.hydro.grid.transformers[idx];
              if (tx) tx.onFire = false;
            }
          }
        });
      }

      // Crashing cargo aircraft ballistic sequence -> Switchyard / Plaza impact
      if (this.aircraftProgress > 0 && this.aircraftProgress < 1.0) {
        this.aircraftProgress += dt * 0.24;
        const p = Math.min(1, this.aircraftProgress);
        const ac = this.world.expansion.aircraftGroup;
        ac.visible = true;
        ac.position.set(
          THREE.MathUtils.lerp(-145, 78, p),
          THREE.MathUtils.lerp(130, 9.2, p),
          THREE.MathUtils.lerp(-160, 4, p)
        );
        ac.rotation.set(-0.32, Math.PI * 0.35, Math.sin(elapsed * 5.2) * 0.65);
        this.world.expansion.aircraftProps.forEach((pr) => {
          pr.rotation.z += dt * 36;
        });
        if (this.aircraftProgress >= 1.0) {
          ac.visible = false;
          this.world.expansion.crashDebrisGroup.visible = true;
          const crashFire = this.world.expansion.fireClusters[2];
          if (crashFire) {
            crashFire.active = true;
            crashFire.intensity = 1.0;
            crashFire.group.visible = true;
          }
          this.emitSplash(78, 9.5, 4, 24, 14, 16, 2.0, 10);
          this.sound.playExplosion();
          this.seismicShake = Math.max(this.seismicShake, 1.15);
          this.showAlert('IMPACT! Cargo Aircraft crashed by East Switchyard! Use CO₂ Extinguisher immediately!');
        }
      }

      // Manual Destruction Sequence Choreography (Zero natural/random auto-destruction!)
      const mdEvents = this.manualDestruction.step(
        dt,
        this.waterLevel,
        this.hydro.primaryDam.upperReservoirLevel
      );

      if (this.manualDestruction.active && this.manualDestruction.phase === 'countdown') {
        // Keep Primary Dam turbines jammed by raiders throughout the countdown (smooth spin-down to JAMMED stop)
        this.hydro.primaryDam.turbines.forEach((pt) => {
          pt.active = false;
          pt.jammed = true;
          pt.health = Math.min(pt.health, 15);
        });

        this.waterLevel = Math.max(this.waterLevel, mdEvents.targetWaterLevel);
        this.hydro.primaryDam.upperReservoirLevel = Math.max(
          this.hydro.primaryDam.upperReservoirLevel,
          mdEvents.targetPrimaryReservoirLevel
        );
        this.damIntegrity = Math.max(12, 100 - (1 - this.manualDestruction.countdownSec / 30.0) * 78);
        this.seismicShake = Math.max(this.seismicShake, 0.15 + (1 - this.manualDestruction.countdownSec / 30.0) * 0.45);

        if (mdEvents.spawnHoleAtIndex !== null) {
          this.spawnProceduralFracture(0.74 + Math.random() * 0.24);
          this.sound.playExplosion();
          this.showAlert('DAM WALLS CRACKING! Holes opening under extreme reservoir pressure!');
        }

        if (mdEvents.spawnBoatsNow) {
          this.evacuationActive = true;
          this.disasterStage = 'evacuating';
          this.sound.playSirenWail();
          this.cinematicDirector.trigger('breach_imminent', 'pip');
          this.showAlert('4 EVACUATION BOATS ARRIVING AT DOCK! BOARD NOW — DEPARTING AT 20s!');
          this.evacBoatStates.forEach((b, idx) => {
            b.state = 'arriving';
            b.pos.set(b.berthX, 0.15, 48);
            b.arriveDelay = idx * 0.18;
            b.timer = 6.0;
            b.lastDrawnSec = -1;
            b.passengers = 0;
          });
        }

        if (mdEvents.departBoatsNow) {
          this.evacBoatStates.forEach((b) => {
            if (b.state === 'arriving' || b.state === 'waiting') {
              b.state = 'to_tunnel';
              b.timer = 0;
              b.lastDrawnSec = -1;
            }
          });
          this.showAlert('20s MARK: 4 EVACUATION BOATS ENTERING TUNNEL TO EMERGENCY EVACUATION CENTER!');
        }
      }

      if (integrityDrain > 0 && this.manualDestruction.active && (this.disasterStage === 'normal' || this.disasterStage === 'evacuating')) {
        this.damIntegrity = Math.max(8, this.damIntegrity - integrityDrain * dt);
      }
      this.structural.applyOverallIntegritySync(
        this.manualDestruction.active
          ? Math.min(this.damIntegrity, structRes.overallIntegrityPct * 0.35 + this.damIntegrity * 0.65)
          : 100
      );

      if (!this.manualDestruction.active && this.disasterStage === 'normal') {
        // Natural destruction disabled: normal operations safely hold water below safety crest
        this.waterLevel = Math.min(294, hydroRes.waterLevel);
        this.damIntegrity = Math.max(this.damIntegrity, 96);
      } else if (!this.manualDestruction.active && (this.disasterStage === 'normal' || this.disasterStage === 'evacuating')) {
        this.waterLevel = hydroRes.waterLevel;
      }

      // Sync downstream river surge height outside breaking stage
      if (this.disasterStage !== 'breaking' && this.disasterStage !== 'reconstructing') {
        this.floodSurgeY = THREE.MathUtils.damp(this.floodSurgeY, Math.min(3.5, hydroRes.downstreamRiverHeightM), 1.8, dt);
        this.world.waterMesh.position.y = this.floodSurgeY;
        this.world.secondaryWaterMesh.position.y = this.floodSurgeY;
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

      // Trigger catastrophic collapse strictly when Manual Destruction Countdown reaches 0s!
      if (
        mdEvents.triggerCollapseNow &&
        (this.disasterStage === 'normal' || this.disasterStage === 'evacuating')
      ) {
        this.disasterStage = 'breaking';
        this.disasterTimer = 9.0;
        this.breakElapsed = 0;
        this.breakEventSeq++;
        this.playerImpactedByBreak = false;
        this.peripheralWaveHitApplied = false;
        this.seismicShake = 1.65;
        this.floodSurgeY = 0;
        this.world.waterMesh.position.y = 0;
        this.world.secondaryWaterMesh.position.y = 0;
        this.breachActive = true;
        this.damIntegrity = 0;
        this.lightningFlash = Math.max(this.lightningFlash, 1.05);
        this.sound.playDamRupture();
        this.sound.playExplosion();
        this.cinematicDirector.trigger('dam_collapse');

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

        // Individual 3D impact-radius calculation at dam collapse epicenter (Local Player + AI Bots + Remote Players)
        const collapseImpact = {
          id: `dam_collapse_${this.breakEventSeq}`,
          kind: 'dam_collapse' as const,
          epicenter: { x: -12, y: 34, z: -38 },
          lethalRadius: 36,
          maxRadius: 70,
          severity: 1.25,
          safeZoneMinZ: 216,
          safeUpstreamMaxZ: -120,
        };
        const collapseRes = this.impactManager.evaluatePlayerImpact(this.getLocalPlayerSnapshot(), collapseImpact);
        this.botManager.evaluateImpact(this.impactManager, collapseImpact, this.world.getGroundHeight);
        if (collapseRes.killed) {
          this.health = 0;
          this.playerImpactedByBreak = true;
          this.impactStatusText = collapseRes.reason;
          this.recordUniqueDeath(collapseRes, collapseImpact);
          this.triggerPlayerDeathIntoWater(collapseRes.reason, 28);
        } else if (collapseRes.damageApplied > 0) {
          this.health = collapseRes.remainingHealth;
          this.impactStatusText = `Collapse Shockwave (${Math.round(collapseRes.distance3D)}m) — -${collapseRes.damageApplied} HP`;
          this.showAlert(this.impactStatusText);
        } else {
          this.impactStatusText = `Outside Collapse Impact Radius (${Math.round(collapseRes.distance3D)}m) — Continuing live!`;
          this.showAlert('CATASTROPHIC DAM WALL BREAK! You are outside the blast core — Watch out for the tidal wave!');
        }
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
        for (const pw of this.world.damCenterParapetWallBoxes) {
          pw.minY = 999;
          pw.maxY = 999;
        }
        this.world.bigHoleGroup.visible = true;
        this.world.bigHoleGroup.scale.set(1, 1, 1);
        this.world.tidalWaveMesh.visible = true;

        // Swell downstream valley flood level physically behind the advancing bore
        const floodTarget = THREE.MathUtils.clamp((prog - 0.06) / 0.85, 0, 1) * 4.8;
        this.floodSurgeY = THREE.MathUtils.damp(this.floodSurgeY, floodTarget, 1.8, dt);
        this.world.waterMesh.position.y = this.floodSurgeY;
        this.world.secondaryWaterMesh.position.y = this.floodSurgeY;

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

        // Per-player localized impact check against sweeping tidal wave front
        const waveImpact = {
          id: `tidal_wave_${this.breakEventSeq}`,
          kind: 'tidal_wave' as const,
          epicenter: { x: -12, y: 2, z: waveZ },
          lethalRadius: 24,
          maxRadius: 88,
          waveHalfWidthX: 85,
          waveHalfDepthZ: 26,
          maxHazardHeight: 26,
          safeZoneMinZ: 216,
          severity: 1.15,
        };
        this.botManager.evaluateImpact(this.impactManager, waveImpact, this.world.getGroundHeight);
        if (!this.respawnManager.isPlayerDowned('local_player')) {
          const waveRes = this.impactManager.evaluatePlayerImpact(this.getLocalPlayerSnapshot(), waveImpact);
          if (waveRes.killed) {
            this.health = 0;
            this.playerImpactedByBreak = true;
            this.impactStatusText = waveRes.reason;
            this.recordUniqueDeath(waveRes, waveImpact);
            this.triggerPlayerDeathIntoWater(waveRes.reason, 34);
          } else if (waveRes.damageApplied > 0 && !this.peripheralWaveHitApplied) {
            this.peripheralWaveHitApplied = true;
            this.health = waveRes.remainingHealth;
            this.impactStatusText = `Tidal Surge Fringe Hit (-${waveRes.damageApplied} HP) — Still alive!`;
            this.showAlert(this.impactStatusText);
          }
        }

        if (this.disasterTimer <= 0) {
          this.disasterStage = 'survived';
          this.disasterTimer = 3.2;
          this.world.tidalWaveMesh.visible = false;
          for (let w = 0; w < this.world.waveCrestSprites.length; w++) {
            this.world.waveCrestSprites[w].visible = false;
          }
          this.survivedDisaster =
            !this.playerImpactedByBreak && !this.respawnManager.isPlayerDowned('local_player');
          if (this.survivedDisaster) {
            this.points += 250;
            this.careerProfile.stats.disastersSurvived++;
            this.persistCareer();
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
        if (this.disasterTimer <= 0) {
          this.disasterStage = 'reconstructing';
          this.manualDestruction.setPhase('reconstructing');
          this.reconstructionProgress = 0;
          this.reconstructionManager.startReconstruction('complete_collapse', this.damIntegrity);
        }
      }

      // POST-SEQUENCE DAM RECONSTRUCTION (runs ONLY after the destruction sequence completes)
      // Strictly never auto-constructs during normal operation, countdown, or active collapse wave.
      const recon = this.reconstructionManager.step({
        dt,
        damIntegrity: this.damIntegrity,
        breachActive: this.breachActive,
        collapsed: this.disasterStage === 'reconstructing' || this.damIntegrity <= 0,
        activeCollapseInProgress:
          this.disasterStage !== 'reconstructing' && !this.reconstructionManager.isReconstructing(),
        fractures: this.fractures,
        structuralSections: this.structural.sections,
        turbines: this.turbines,
        rupturedPipeActive: this.disasterDirector.rupturedPipeActive,
        underwaterLeaksActive: activeUnderwaterLeaks,
      });

      if (recon.isReconstructing) {
        this.reconstructionProgress = recon.progressPct;
        this.reconstructionPhaseLabel = recon.phase;
        this.damIntegrity = Math.max(this.damIntegrity, recon.targetDamIntegrity);

        if (recon.severity === 'complete_collapse' || this.disasterStage === 'reconstructing') {
          this.disasterStage = 'reconstructing';
          // Smoothly drain valley flood surge back to normal basin elevation
          this.floodSurgeY = THREE.MathUtils.damp(this.floodSurgeY, 0, 1.5, dt);
          this.world.waterMesh.position.y = this.floodSurgeY;
          this.world.secondaryWaterMesh.position.y = this.floodSurgeY;

          // Progressive 3D concrete monolith reconstruction animation (crane swing + rising wall + shrinking chasm)
          this.world.craneGroup.rotation.y = Math.sin(elapsed * 2.2) * 0.85;
          this.world.bigHoleGroup.visible = recon.breachHoleScale > 0.04;
          this.world.bigHoleGroup.scale.setScalar(Math.max(0.01, recon.breachHoleScale));

          const showMonolith = recon.monolithBuildRatio > 0.04;
          this.world.damCenterBreakGroup.visible = showMonolith;
          this.world.damCenterBreakGroup.scale.set(1, Math.max(0.06, recon.monolithBuildRatio), 1);

          const wallTopY = 70 * recon.monolithBuildRatio;
          this.world.damCenterWallBox.minY = 0;
          this.world.damCenterWallBox.maxY = wallTopY;
          for (const pw of this.world.damCenterParapetWallBoxes) {
            pw.minY = recon.monolithBuildRatio > 0.95 ? 70.2 : 999;
            pw.maxY = recon.monolithBuildRatio > 0.95 ? 71.8 : 999;
          }

          // Keep any player inside the rebuilding monolith footprint gently atop the rising crest without teleporting
          if (
            !this.respawnManager.isPlayerDowned('local_player') &&
            this.playerPos.x >= -28.5 &&
            this.playerPos.x <= 4.5 &&
            this.playerPos.z >= -44.5 &&
            this.playerPos.z <= -31.5 &&
            this.playerPos.y < wallTopY
          ) {
            this.playerPos.y = wallTopY;
            this.playerVel.y = Math.max(0, this.playerVel.y);
          }

          // Clear settled concrete debris progressively during debris-clearing phase
          if (recon.progressPct >= 22) {
            const debrisScale = THREE.MathUtils.clamp(1 - (recon.progressPct - 22) / 30, 0, 1);
            for (let idx = 0; idx < this.world.breachDebrisPool.length; idx++) {
              const dm = this.world.breachDebrisPool[idx].mesh;
              if (debrisScale <= 0.05) {
                dm.visible = false;
                dm.scale.setScalar(1);
              } else {
                dm.scale.setScalar(debrisScale);
              }
            }
          }

          const mistScale = THREE.MathUtils.clamp(1 - recon.progressPct / 70, 0, 1);
          for (let m = 0; m < this.world.breachMistSprites.length; m++) {
            const sp = this.world.breachMistSprites[m];
            sp.visible = mistScale > 0.05;
            if (sp.visible) {
              (sp.material as THREE.SpriteMaterial).opacity = 0.36 * mistScale;
            }
          }
        } else {
          // Cracks or partial breaks healing automatically in real-time
          if (this.damIntegrity >= 60) {
            this.breachActive = false;
          }
        }
      } else if (recon.completedThisTick) {
        const wasCollapseCycle =
          this.disasterStage === 'reconstructing' || this.evacuationActive;
        this.disasterStage = 'normal';
        this.breachActive = false;
        this.nukeUsed = false;
        this.selfDestructUsed = false;
        this.damIntegrity = 100;
        this.reconstructionProgress = 0;
        this.reconstructionPhaseLabel = 'IDLE';
        this.impactStatusText = null;
        this.clearAllFractures();
        this.structural.reset();
        this.turbines.forEach((t) => {
          t.health = 100;
          t.active = true;
          t.jammed = false;
          t.underAttack = false;
        });

        this.world.craneGroup.rotation.y = 0;
        this.world.damCenterBreakGroup.visible = true;
        this.world.damCenterBreakGroup.scale.set(1, 1, 1);
        this.world.damCenterWallBox.minY = 0;
        this.world.damCenterWallBox.maxY = 70;
        for (const pw of this.world.damCenterParapetWallBoxes) {
          pw.minY = 70.2;
          pw.maxY = 71.8;
        }
        if (wasCollapseCycle) {
          this.cinematicDirector.trigger('emergency_seal');
        }
        this.world.bigHoleGroup.visible = false;
        this.world.bigHoleGroup.scale.set(1, 1, 1);
        this.world.tidalWaveMesh.visible = false;
        for (let idx = 0; idx < this.world.breachDebrisPool.length; idx++) {
          this.world.breachDebrisPool[idx].mesh.visible = false;
          this.world.breachDebrisPool[idx].mesh.scale.setScalar(1);
        }
        for (let m = 0; m < this.world.breachMistSprites.length; m++) {
          this.world.breachMistSprites[m].visible = false;
        }
        for (let w = 0; w < this.world.waveCrestSprites.length; w++) {
          this.world.waveCrestSprites[w].visible = false;
        }

        if (wasCollapseCycle) {
          this.manualDestruction.reset();
          this.evacuationActive = false;
          this.sirenActive = false;
          this.lockdownGatesClosed = false;
          this.applyLockdownGatePhysics(false);
          this.quotaTimeLeft = 60;
          this.waterLevel = 215;
          this.survivedDisaster = false;
          this.floodSurgeY = 0;
          this.seismicShake = 0;
          this.world.waterMesh.position.y = 0;
          this.world.secondaryWaterMesh.position.y = 0;
          this.fractureSpawnTimer = 7.5;
          this.evacBoatStates.forEach((b) => {
            if (this.boardedBoatId !== b.id) {
              b.state = 'hidden';
            }
          });
          this.hydro.reset();
          this.disasterDirector.reset(this.hydro.difficulty);
          this.aircraftProgress = 0;
          this.world.expansion.aircraftGroup.visible = false;
          this.world.expansion.crashDebrisGroup.visible = false;
          this.world.expansion.landslideGroup.visible = false;
          this.world.expansion.pipeRuptureGroup.visible = false;
          this.world.expansion.fireClusters.forEach((f) => {
            f.active = false;
            f.group.visible = false;
          });
          this.world.expansion.underwaterLeaks.forEach((l) => {
            l.active = false;
            l.group.visible = false;
          });
        }
        // NOTE: NEVER call spawnPlayerForRole or PlayerRespawnManager here!
        // Surviving players remain at their exact 3D coordinates and continue playing uninterrupted.
        this.sound.playPointChime();
        this.showAlert('Dam Reconstruction Complete — Structure Restored to 100% Integrity!');
      } else {
        this.reconstructionProgress = 0;
        this.reconstructionPhaseLabel = recon.phase;
      }
    }

    // Update Primary Reservoir Height before the Secondary Dam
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

    // Smoothly slide Quantum Blast Airlock Doors & update holographic status strips
    for (let d = 0; d < this.world.specialDoors.length; d++) {
      const door = this.world.specialDoors[d];
      const target = door.isOpen ? door.openPos : door.closedPos;
      door.mesh.position.lerp(target, 1 - Math.exp(-9 * dt));
      if (door.statusMat) {
        door.statusMat.color.setHex(door.isOpen ? 0x00f0ff : 0xf43f5e);
      }
    }

    // Update Turbines (5-state physics: RUNNING, SHUTTING_DOWN, STOPPED, JAMMED, RESTARTING)
    // Stopped/Jammed rotors remain strictly stationary; jets/boils/wakes/splashes smoothly decay to zero.
    const turbineFlowArr = this.waterUniforms.uTurbineFlow.value;
    let totalDischargeFlow = 0;
    this.world.turbines.forEach((tv, idx) => {
      const st = this.turbines[idx];
      const jet = this.world.turbineJets[idx];
      const jetUniList = this.world.turbineJetUniforms[idx];
      const boilRing = this.world.secondaryBoilRings[idx] ?? jet?.children[2];
      const wakeFan = this.world.secondaryWakeFans[idx];

      const spinRatio = st.rpmRatio ?? (st.active && st.health > 20 ? 1 : 0);
      const flowRatio = st.flowRatio ?? spinRatio;
      const fxRatio = st.effectIntensity ?? flowRatio;
      const status =
        st.status ??
        (st.jammed || st.health <= 20 ? 'JAMMED' : st.active ? 'RUNNING' : 'STOPPED');
      const eff = Math.max(0.25, st.health / 100);
      const baseFlowMag = (0.58 + 0.52 * torricelliSqrt) * eff;
      const flowMag = baseFlowMag * flowRatio;
      const fxFlowMag = baseFlowMag * fxRatio;
      totalDischargeFlow += flowMag;

      if (spinRatio > 0.001) {
        tv.blades.rotation.z += dt * (4.2 + torricelliSqrt * 2.8) * (0.35 + 0.65 * eff) * spinRatio;
      }

      const coreHex =
        status === 'RUNNING'
          ? 0x38bdf8
          : status === 'RESTARTING'
          ? 0x34d399
          : status === 'SHUTTING_DOWN'
          ? 0xf59e0b
          : status === 'JAMMED'
          ? 0xef4444
          : 0x475569;
      const spriteOp =
        status === 'RUNNING'
          ? 0.72 + Math.min(0.24, flowMag * 0.16)
          : status === 'RESTARTING' || status === 'SHUTTING_DOWN'
          ? 0.28 + spinRatio * 0.45
          : status === 'JAMMED'
          ? 0.36
          : 0.14;
      tv.coreLight?.color.setHex(coreHex);
      if (tv.coreLight) {
        tv.coreLight.intensity = spinRatio > 0.001 ? 1.0 + spinRatio * (2.2 + flowMag * 1.4) : status === 'JAMMED' ? 1.4 : 0.45;
      }
      (tv.coreMesh.material as THREE.MeshBasicMaterial).color.setHex(coreHex);
      (tv.coreSprite.material as THREE.SpriteMaterial).color.setHex(coreHex);
      (tv.coreSprite.material as THREE.SpriteMaterial).opacity = spriteOp;

      if (jet) {
        const showEffects = fxRatio > 0.015;
        jet.visible = showEffects;
        if (boilRing) boilRing.visible = showEffects;
        if (wakeFan) wakeFan.visible = showEffects;
        if (showEffects) {
          const jRad = (0.42 + 0.58 * fxRatio) * (0.94 + 0.16 * fxFlowMag + Math.sin(elapsed * 18 + idx * 1.3) * 0.03 * fxRatio);
          jet.scale.set(jRad, 0.55 + 0.45 * fxRatio, 0.6 + 0.4 * fxRatio + 0.06 * fxFlowMag);
          if (boilRing) {
            boilRing.position.y = this.floodSurgeY + 0.28;
            const bScale = (0.38 + 0.62 * fxRatio) * (0.85 + 0.32 * fxFlowMag + Math.sin(elapsed * 9.5 + idx * 1.1) * 0.05 * fxRatio);
            boilRing.scale.set(bScale, bScale, 1);
          }
          if (wakeFan) {
            wakeFan.position.y = this.floodSurgeY + 0.26;
            wakeFan.scale.set((0.4 + 0.6 * fxRatio) * (0.85 + 0.25 * fxFlowMag), 1, (0.35 + 0.65 * fxRatio) * (0.78 + 0.34 * fxFlowMag));
          }
          if (fxRatio > 0.12 && this.frameCount % 4 === idx % 4) {
            const burstA = Math.max(1, Math.round((this.graphics.realisticMode ? 2 : 1) * fxRatio));
            const burstB = Math.max(1, Math.round((this.graphics.realisticMode ? 3 : 2) * fxRatio));
            this.emitSplash(
              this.world.turbineXs[idx],
              7.2,
              -1.6,
              burstA,
              2.4 * (0.4 + 0.6 * fxRatio),
              1.9,
              1.2,
              3.6 * fxFlowMag,
              this.floodSurgeY - 0.35
            );
            this.emitSplash(
              this.world.turbineXs[idx],
              this.floodSurgeY + 0.24,
              5.0,
              burstB,
              3.6 * (0.4 + 0.6 * fxRatio),
              4.2 * (0.45 + 0.65 * fxFlowMag),
              1.2,
              3.4 * fxFlowMag
            );
          }
        }
      }
      if (jetUniList) {
        for (const u of jetUniList) {
          u.uTime.value = elapsed;
          u.uFlowIntensity.value = fxRatio > 0.015 ? fxFlowMag : 0;
          u.uLightningFlash.value = this.lightningFlash;
        }
      }
      turbineFlowArr[idx] = flowMag;
    });
    this.waterUniforms.uDischargeGlow.value = totalDischargeFlow / 5;
    this.world.dischargeLight.intensity = 2.0 + (totalDischargeFlow / 5) * 26.0;

    // Update Colossal Dual Cup-Shaped Overflow Spillways, Middle Outlet Tunnels & Reservoir Plunge Jets
    updateMorningGlorySpillway(
      this.world.morningGlory,
      this.hydro.morningGlory,
      this.spillwayInspectionMode,
      this.world.upperWaterMesh.position.y,
      this.world.secondaryWaterMesh.position.y,
      elapsed,
      this.world.expansion.upperCatchmentWater.position.y,
      this.hydro.primaryDam.lakeCupFlowM3s,
      this.hydro.primaryDam.lakeCupHeadM
    );
    updateCompositeDamFeatures(
      this.world.compositeDam,
      this.hydro.compositeDam,
      elapsed,
      this.visualizationMode,
      this.world.upperWaterMesh.position.y,
      this.floodSurgeY
    );
    updateLargeDamWaterSystem(
      this.world.largeDamWater,
      this.hydro.largeDamWater,
      this.world.upperWaterMesh.position.y,
      this.floodSurgeY,
      this.world.secondaryWaterMesh.position.y,
      this.visualizationMode,
      elapsed
    );
    if (this.hydro.morningGlory.flowRateM3s > 1.0 && this.frameCount % 3 === 0) {
      const mgNorm = Math.min(1, this.hydro.morningGlory.flowRateM3s / this.hydro.morningGlory.maxCapacityM3s);
      this.emitSplash(
        THREE.MathUtils.lerp(-103.5, MORNING_GLORY_PLUNGE_POS.x, mgNorm),
        this.world.secondaryWaterMesh.position.y + 0.25,
        MORNING_GLORY_PLUNGE_POS.z,
        mgNorm > 0.4 ? 4 : 2,
        6.5,
        5.5 + mgNorm * 4.0,
        2.2
      );
    }
    if (this.hydro.primaryDam.lakeCupFlowM3s > 1.0 && this.frameCount % 3 === 0) {
      const lakeNorm = Math.min(1, this.hydro.primaryDam.lakeCupFlowM3s / 48.0);
      this.emitSplash(
        LAKE_MORNING_GLORY_PLUNGE_POS.x,
        this.world.upperWaterMesh.position.y + 0.3,
        THREE.MathUtils.lerp(-231.0, LAKE_MORNING_GLORY_PLUNGE_POS.z, lakeNorm),
        lakeNorm > 0.35 ? 4 : 2,
        6.5,
        5.5 + lakeNorm * 4.0,
        2.4,
        0,
        this.world.upperWaterMesh.position.y - 0.5
      );
    }
    // Emit 3D splash droplets at active Secondary Dam Spillway Gates (SD-SG1..5), Vertical Lift Gates (VLG-1..3), Sluices (SL-1..3) & Conduit
    if (this.frameCount % 4 === 0) {
      for (let i = 0; i < this.hydro.compositeDam.spillwayGates.length; i++) {
        const sg = this.hydro.compositeDam.spillwayGates[i];
        const vis = this.world.compositeDam.spillwayGates[i];
        if (sg && vis && sg.flowM3s > 0.25) {
          this.emitSplash(vis.baseX, this.floodSurgeY + 0.3, 11.5, 2, 3.8, 5.2, 1.4, 3.2);
        }
      }
      if (this.hydro.compositeDam.conduit.flowM3s > 0.2) {
        this.emitSplash(192.0, 12.6, 4.5, 2, 2.6, 4.4, 1.2, 2.8, 11.5);
        this.emitSplash(192.0, this.floodSurgeY + 0.25, 96.5, 2, 3.8, 4.8, 1.4, 2.6);
      }
      for (let i = 0; i < this.hydro.largeDamWater.sluiceOutlets.length; i++) {
        const sl = this.hydro.largeDamWater.sluiceOutlets[i];
        if (sl && sl.flowM3s > 0.2) {
          this.emitSplash(126.0 + i * 13.0, this.floodSurgeY + 0.3, 20.5, 2, 3.2, 4.4, 1.2, 2.8);
        }
      }
      for (let i = 0; i < this.hydro.largeDamWater.verticalLiftGates.length; i++) {
        const vg = this.hydro.largeDamWater.verticalLiftGates[i];
        if (vg && vg.flowM3s > 0.2) {
          this.emitSplash(245.1 + i * 8.2, this.floodSurgeY + 0.3, 20.0, 2, 3.8, 5.0, 1.4, 3.2);
        }
      }
      if (this.hydro.largeDamWater.outletWorks.secondaryFeedFlowM3s > 0.2) {
        this.emitSplash(
          172.0,
          this.world.secondaryWaterMesh.position.y + 0.25,
          22.0,
          2,
          3.0,
          4.0,
          1.2,
          2.6,
          this.world.secondaryWaterMesh.position.y - 0.35
        );
      }
    }

    // Rotating Red Emergency Alarm Lights in Control Room + Crimson Spill Pulse + Upper Dam Cracks + Storm Lightning
    const isCrit =
      this.evacuationActive || this.waterLevel > this.safetyLevel - 20 || this.breachActive;
    const alarmPulse = isCrit ? (Math.sin(elapsed * 8) * 0.5 + 0.5) * 28 : 0;
    this.world.alarmBeacons.forEach((b) => {
      b.rotation.y += dt * 7;
    });
    this.world.alarmLights.forEach((l) => {
      l.intensity = alarmPulse;
    });

    const crimsonPulse = 0.22 + (isCrit ? (Math.sin(elapsed * 7.5) * 0.5 + 0.5) * 0.16 : 0.04);
    for (let c = 0; c < this.world.crimsonSpillMats.length; c++) {
      this.world.crimsonSpillMats[c].opacity = crimsonPulse;
    }
    for (let c = 0; c < this.world.expansion.primaryCrimsonSpillMats.length; c++) {
      this.world.expansion.primaryCrimsonSpillMats[c].opacity = crimsonPulse;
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

    // Step Telemetry-Driven WeatherSystemManager (auto triggers rain/fog/storm on critical disasters)
    const liveStatus: DamTelemetry['status'] = this.breachActive
      ? 'BREACHED'
      : this.waterLevel >= this.criticalLevel - 22 || this.damIntegrity <= 20
      ? 'CRITICAL'
      : this.waterLevel >= this.criticalLevel - 65 ||
        this.turbines.some((t) => !t.active) ||
        activeCount >= 2
      ? 'UNSTABLE'
      : this.flowRate > 0.5
      ? 'RISING'
      : 'STABLE';
    const prevAutoCrit = this.weatherState.autoTriggeredCritical;
    this._weatherDisastersScratch.length = 0;
    for (let i = 0; i < this.disasterDirector.activeDisasters.length; i++) {
      const d = this.disasterDirector.activeDisasters[i];
      this._weatherDisastersScratch.push({ type: d.type, stage: d.stage, severity: d.severity });
    }
    this.weatherState = this.weatherManager.step({
      dt,
      elapsed,
      status: liveStatus,
      disasterStage: this.disasterStage,
      activeDisasters: this._weatherDisastersScratch,
      waterLevel: this.waterLevel,
      criticalLevel: this.criticalLevel,
      userRainEnabled: this.graphics.rainEnabled,
      userTimeOfDay: this.graphics.timeOfDay,
    });
    if (this.weatherState.effectiveTimeOfDay !== this.lastAppliedEffectiveTod) {
      this.lastAppliedEffectiveTod = this.weatherState.effectiveTimeOfDay;
      this.applyTimeOfDay(this.weatherState.effectiveTimeOfDay);
    }
    if (!prevAutoCrit && this.weatherState.autoTriggeredCritical) {
      this.showAlert(`CRITICAL WEATHER ESCALATION: ${this.weatherState.condition.toUpperCase()} active!`);
    }
    this.skyUniforms.uCloudCover.value = THREE.MathUtils.damp(
      this.skyUniforms.uCloudCover.value,
      this.weatherState.cloudCover,
      1.8,
      dt
    );

    if (
      this.weatherState.lightningFrequency > 0.01 &&
      Math.random() < dt * this.weatherState.lightningFrequency &&
      this.lightningFlash <= 0.1
    ) {
      this.lightningFlash = 1.0 + Math.random() * 0.6;
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    }
    const camPos = this.camera.position;
    let camSurfY: number | null = null;
    if (camPos.z < -42 && camPos.z > -248 && camPos.x > -125 && camPos.x < 228) {
      camSurfY = this.world.upperWaterMesh.position.y;
    } else if (camPos.z >= -5.8 && camPos.z < 205 && camPos.x > -130 && camPos.x < 12) {
      camSurfY = this.world.secondaryWaterMesh.position.y;
    } else if (camPos.z >= 205 && camPos.z < 430 && camPos.x > -180 && camPos.x < 170) {
      camSurfY = this.floodSurgeY;
    } else if (camPos.z >= OCEAN_Z_MIN) {
      camSurfY = OCEAN_WATER_SURFACE_Y;
    } else if (camPos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ) {
      camSurfY = PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY;
    } else if (
      camPos.z <= DEEP_LAKE_BOUNDS.maxZ &&
      camPos.z >= DEEP_LAKE_BOUNDS.minZ &&
      camPos.x > DEEP_LAKE_BOUNDS.minX &&
      camPos.x < DEEP_LAKE_BOUNDS.maxX
    ) {
      camSurfY = this.world.expansion.upperCatchmentWater.position.y;
    }
    const rawSubmerged = Boolean(this.inConduitPipe) || (camSurfY !== null && camPos.y < camSurfY - 0.14);
    const subDepthM = this.inConduitPipe
      ? 4.0
      : rawSubmerged
      ? Math.max(0, (camSurfY ?? 0) - camPos.y)
      : 0;
    this.cameraSubmergeBlend = THREE.MathUtils.damp(
      this.cameraSubmergeBlend,
      this.inConduitPipe ? 0.32 : rawSubmerged ? 1 : 0,
      12,
      dt
    );
    this.sound.setSubmerged(rawSubmerged, subDepthM);

    const flashMix = THREE.MathUtils.clamp(this.lightningFlash * 0.55, 0, 0.85);
    this.sunLight.intensity = this.baseSunIntensity + this.lightningFlash * 3.6;
    this.hemiLight.intensity = this.baseHemiIntensity + this.lightningFlash * 1.45;
    this.rimLight.intensity =
      this.baseRimIntensity * (0.72 + (totalDischargeFlow / 5) * 0.42) + this.lightningFlash * 1.1;
    this.skyUniforms.uTopColor.value.copy(this.baseSkyTop).lerp(this._flashColor, flashMix * 0.5);
    this.skyUniforms.uHorizonColor.value.copy(this.baseSkyHorizon).lerp(this._flashColor, flashMix * 0.72);
    this.skyUniforms.uLightningFlash.value = this.lightningFlash;

    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(this.baseFogColor).lerp(this._flashColor, flashMix * 0.65);
    const turbNorm = this.ecoMetrics.reefBioState.turbidityNormalized;
    const inPrimordialDome = camPos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ;
    const surfaceFogDensity = inPrimordialDome ? 0.00072 : this.weatherState.fogDensity;
    if (this.cameraSubmergeBlend > 0.01) {
      const inHadalSubterranean = camPos.y < 6.0 && camPos.z <= -340;
      const inDeepLakeCaveRoute = camPos.z <= -420 && camPos.y >= 6.0;
      this._tmpSubFogColor
        .copy(this._underwaterFogColor)
        .lerp(this._turbidFogColor, inHadalSubterranean ? 0.08 : turbNorm);
      fog.color.lerp(this._tmpSubFogColor, this.cameraSubmergeBlend * 0.92);
      const baseUnderDensity = inPrimordialDome
        ? 0.0014
        : inHadalSubterranean
        ? 0.0024
        : inDeepLakeCaveRoute
        ? 0.0085
        : 0.022 + turbNorm * 0.032;
      const targetDensity = THREE.MathUtils.lerp(
        surfaceFogDensity,
        baseUnderDensity,
        this.cameraSubmergeBlend
      );
      fog.density = targetDensity;
    } else {
      fog.density = surfaceFogDensity;
      if (inPrimordialDome) {
        fog.color.setHex(0x091322);
      }
    }

    this.visionModeBlend = THREE.MathUtils.damp(
      this.visionModeBlend,
      this.aquaticVisionMode ? 1.0 : 0.0,
      9,
      dt
    );
    if (this.rtPass) {
      this.rtPass.uniforms.uSubmerged.value = this.cameraSubmergeBlend;
      this.rtPass.uniforms.uSubDepth.value = subDepthM;
      this.rtPass.uniforms.uTurbidity.value = turbNorm;
      this.rtPass.uniforms.uTime.value = elapsed;
      this.rtPass.uniforms.uVisionMode.value = this.visionModeBlend;
      this.rtPass.uniforms.uInfrasoundPulse.value = this.lastTiamatResult.shaderDistortion;
    }

    this.waterUniforms.uLightningFlash.value = this.lightningFlash;

    // Update 3D Live Monitors cleanly only when texture redraw interval expires (throttled on mobile to eliminate GPU upload stutters)
    const monitorInterval = this.isMobileDevice || this.graphics.preset === 'mobile_60fps' ? 0.5 : 0.25;
    if (elapsed - this.lastMonitorUpdate >= monitorInterval) {
      this.lastMonitorUpdate = elapsed;
      this.monitors.update(this.latestTelemetry ?? this.buildTelemetrySnapshot(), elapsed);
    }

    // Update Ambience Audio continuously from live turbine spin ratios (fades to zero when all stop)
    const secSpinSum = this.turbines.reduce(
      (s, t) => s + (t.rpmRatio ?? (t.active && t.health > 20 ? 1 : 0)),
      0
    );
    const primSpinSum = this.hydro.primaryDam.turbines.reduce(
      (s, t) => s + (t.rpmRatio ?? (t.active && t.health > 20 ? 1 : 0)),
      0
    );
    this.sound.updateAmbience(secSpinSum, this.weatherState.effectiveRainEnabled, isCrit, primSpinSum);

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

  private updateTurrets(dt: number): void {
    const playerIsRaider =
      this.role === 'raider' || this.role === 'special_raider' || this.role === 'oil_raider';

    // Automated Defense Turrets target hostile Raider player if within range, otherwise patrol sweep
    this.world.turrets.forEach((tv, idx) => {
      const st = this.turrets[idx];
      if (!st.active) {
        tv.muzzleFlash.visible = false;
        return;
      }
      if (playerIsRaider && this.playerPos.distanceTo(tv.position) < 38) {
        tv.head.lookAt(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);
        if (this.frameCount % 32 === idx * 7) {
          tv.muzzleFlash.visible = true;
          _v5.copy(this.playerPos);
          _v5.y += 1.2;
          _v5.sub(tv.position).normalize();
          _v4.copy(tv.position).addScaledVector(_v5, 1.6);
          this.acquireTracer(_v4, _v5, 64, 1.4, false, false, 14, false);
        } else {
          tv.muzzleFlash.visible = false;
        }
      } else {
        tv.head.rotation.y += dt * 0.45;
        tv.muzzleFlash.visible = false;
      }
    });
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

      // Hit hostile raider player from automated facility defense turrets / AI bots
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

      // Player tracers hit opposing AI Bots & Remote Multiplayer Opponents
      if (!hit && tr.fromPlayer) {
        const hitBot = this.botManager.damageBotAtPoint(tr.mesh.position, 2.2, tr.damage);
        if (hitBot) {
          hit = true;
          if (!hitBot.isAlive) {
            this.points += 40;
            if (hitBot.faction === 'raider') this.careerProfile.stats.raidsNeutralized++;
            this.persistCareer();
            this.sound.playPointChime();
            this.showAlert(`Neutralized ${hitBot.label}! (+40 pts)`);
          }
        } else {
          for (const [rid, entry] of this.remoteRigs.entries()) {
            if (!entry.packet.isAlive) continue;
            _v1.copy(entry.curPos);
            _v1.y += 1.2;
            if (tr.mesh.position.distanceToSquared(_v1) < 1.8) {
              hit = true;
              this.mpClient.sendCombatHit(rid, tr.damage);
              break;
            }
          }
        }
      }

      if (tr.isRocket) {
        tr.mesh.rotation.z += dt * 10;
        if (this.frameCount % 2 === 0) {
          this.spawnSparkBurst(tr.mesh.position.x, tr.mesh.position.y, tr.mesh.position.z, 1, false);
        }
      }
      const trailFade = Math.max(0.15, tr.life / Math.max(0.01, tr.maxLife));
      tr.trailMesh.scale.z = (tr.isRocket ? 1.2 : 1.0) * trailFade;

      const localSurfY = this.getLocalWaterSurfaceY(
        tr.mesh.position.x,
        tr.mesh.position.y,
        tr.mesh.position.z
      );
      if (tr.mesh.position.y <= localSurfY && tr.mesh.position.y >= localSurfY - 2.5) {
        hit = true;
        this.emitSplash(tr.mesh.position.x, localSurfY + 0.15, tr.mesh.position.z, tr.isRocket ? 14 : 6, 4.5, 6.5);
      }

      if (tr.isRocket && tr.mesh.position.z <= -29.2 && tr.mesh.position.y >= 24 && tr.mesh.position.y <= 68) {
        hit = true;
        this.spawnProceduralFracture(0.75, tr.mesh.position.x, tr.mesh.position.y);
        this.damIntegrity = Math.max(0, this.damIntegrity - 12);
        this.emitSplash(tr.mesh.position.x, tr.mesh.position.y - 1.5, tr.mesh.position.z + 1.5, 10, 6, 8);
      }

      if (hit || tr.life <= 0) {
        if (hit) {
          this.spawnSparkBurst(
            tr.mesh.position.x,
            tr.mesh.position.y,
            tr.mesh.position.z,
            tr.isRocket ? 24 : 9,
            tr.isRocket
          );
          if (tr.isRocket) this.sound.playExplosion();
        }
        tr.active = false;
        tr.mesh.visible = false;
      }
    }
  }

  private updateBotsAndMultiplayer(dt: number, elapsed: number): void {
    this.heliFireDropCooldown = Math.max(0, this.heliFireDropCooldown - dt);
    this.scadaHackCooldown = Math.max(0, this.scadaHackCooldown - dt);
    this.scadaGatesJammedRemaining = Math.max(0, this.scadaGatesJammedRemaining - dt);

    // Step SCADA Hack Countdown
    if (this.scadaHackActive) {
      this.scadaHackRemaining -= dt;
      if (this.scadaHackRemaining <= 0) {
        this.scadaHackActive = false;
        this.scadaHackRemaining = 0;
        this.scadaHackCooldown = 30;
        this.applyScadaBreachLockout();
      }
    }

    // Peak MW Career Stat Tracking
    if (this.hydro.grid.totalGenerationMw > this.careerProfile.stats.peakGenerationMw) {
      this.careerProfile.stats.peakGenerationMw = this.hydro.grid.totalGenerationMw;
      if (this.frameCount % 60 === 0) this.persistCareer();
    }

    // Helicopter Rescue Winch Auto-Hoist when active and hovering low
    if (this.inVehicle && this.activeVehicle === 'helicopter' && this.heliWinchActive) {
      const hp = this.vehicleStates.helicopter.pos;
      this.heliWinchPositions[0] = hp.x;
      this.heliWinchPositions[1] = hp.y - 0.5;
      this.heliWinchPositions[2] = hp.z;
      this.heliWinchPositions[3] = hp.x;
      this.heliWinchPositions[4] = Math.max(0.2, hp.y - 16);
      this.heliWinchPositions[5] = hp.z;
      this.heliWinchLine.geometry.attributes.position.needsUpdate = true;
      this.heliWinchLine.visible = true;

      if (hp.y < 24 && this.frameCount % 20 === 0) {
        // Rescue nearby bots swept into floodwater or refill oxygen/health
        const nearbyPing = this.botManager
          .getRadarPings()
          .find((b) => b.isAlive && Math.hypot(b.x - hp.x, b.z - hp.z) < 12 && b.y <= this.floodSurgeY + 2.5);
        if (nearbyPing) {
          this.heliRescuedCount++;
          this.points += 35;
          this.persistCareer();
          this.sound.playPointChime();
          this.showAlert(`HELI WINCH: Extracted ${nearbyPing.label} from floodwater! (+35 pts)`);
        }
      }
    } else {
      this.heliWinchLine.visible = false;
    }

    // Update Grapple Hook Tether Mesh
    if (this.grappleActive) {
      this.grappleLinePositions[0] = this.playerPos.x;
      this.grappleLinePositions[1] = this.playerPos.y + 1.4;
      this.grappleLinePositions[2] = this.playerPos.z;
      this.grappleLinePositions[3] = this.grappleTarget.x;
      this.grappleLinePositions[4] = this.grappleTarget.y;
      this.grappleLinePositions[5] = this.grappleTarget.z;
      this.grappleLine.geometry.attributes.position.needsUpdate = true;
      this.grappleLine.visible = true;
      this.grappleHookMesh.position.copy(this.grappleTarget);
      this.grappleHookMesh.visible = true;
    } else {
      this.grappleLine.visible = false;
      this.grappleHookMesh.visible = false;
    }

    // Step Autonomous AI Bot Squads
    this.botManager.update({
      dt,
      elapsed,
      playing: this.previewStage === 'playing',
      playerPos: this.playerPos,
      playerRole: this.role,
      playerAlive: !this.respawnManager.isPlayerDowned('local_player'),
      floodSurgeY: this.floodSurgeY,
      turbines: this.turbines,
      fractures: this.fractures,
      getGroundHeight: this.world.getGroundHeight,
      onFireTracer: (origin, dir, speed, damage, fromRaider) => {
        this.acquireTracer(origin, dir, speed, 1.4, false, fromRaider, damage, false);
      },
      onDamageTurbine: (idx, dmg) => {
        const tb = this.turbines[idx];
        if (tb) {
          tb.health = Math.max(0, tb.health - dmg);
          tb.active = tb.health > 20;
          if (tb.health <= 20) tb.jammed = true;
          tb.underAttack = true;
        }
      },
      onRepairFracture: (idx) => {
        const f = this.fractures[idx];
        const vis = this.world.proceduralFractures[idx];
        if (f && f.active) {
          f.active = false;
          if (vis) vis.group.visible = false;
          this.damIntegrity = Math.min(100, this.damIntegrity + 6);
        }
      },
      onRepairTurbine: (idx, amount) => {
        const tb = this.turbines[idx];
        if (tb) {
          tb.health = Math.min(100, tb.health + amount);
          tb.active = tb.health > 20;
          if (tb.health > 20) tb.jammed = false;
          tb.underAttack = false;
        }
      },
      onPlantC4Alert: (msg) => {
        this.pushRadio('SEC', 'PLANT-SENSOR', msg);
        this.showAlert(msg);
      },
      onC4Detonate: (pos, turbineIdx) => {
        this.sound.playExplosion();
        const tb = this.turbines[turbineIdx];
        if (tb) {
          tb.health = Math.max(0, tb.health - 55);
          tb.active = tb.health > 20;
          if (tb.health <= 20) tb.jammed = true;
          tb.underAttack = true;
        }
        this.damIntegrity = Math.max(0, this.damIntegrity - 6);
        const c4Impact = {
          id: `npc_c4_${++this.breakEventSeq}`,
          kind: 'explosion' as const,
          epicenter: { x: pos.x, y: pos.y, z: pos.z },
          lethalRadius: 6,
          maxRadius: 15,
          severity: 1.0,
        };
        const res = this.impactManager.evaluatePlayerImpact(this.getLocalPlayerSnapshot(), c4Impact);
        this.botManager.evaluateImpact(this.impactManager, c4Impact, this.world.getGroundHeight);
        if (res.killed) {
          this.health = 0;
          this.triggerPlayerDeathIntoWater('Killed by Raider C4 blast!', 18);
        } else if (res.damageApplied > 0) {
          this.health = res.remainingHealth;
          this.showAlert(`Raider C4 detonated! (-${res.damageApplied} HP)`);
        } else {
          this.showAlert(`Raider C4 detonated on Turbine ${turbineIdx + 1}!`);
        }
      },
    });

    // Smoothly interpolate Remote Multiplayer Players & transmit local transform (~15Hz)
    for (const entry of this.remoteRigs.values()) {
      const prevX = entry.curPos.x;
      const prevZ = entry.curPos.z;
      entry.curPos.lerp(entry.targetPos, 1 - Math.exp(-12 * dt));
      const spd = Math.hypot(entry.curPos.x - prevX, entry.curPos.z - prevZ) / Math.max(0.001, dt);
      entry.rig.root.position.copy(entry.curPos);
      entry.rig.root.rotation.y = entry.targetYaw;
      animateCharacterRig(entry.rig, Math.min(1, spd / 8), dt, false, 0, entry.packet.isSwimming);
    }

    if (this.mpConnected && this.previewStage === 'playing' && elapsed - this.lastMpMoveSent >= 0.065) {
      this.lastMpMoveSent = elapsed;
      this.mpClient.sendMove({
        role: this.role,
        x: Number(this.playerPos.x.toFixed(2)),
        y: Number(this.playerPos.y.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
        yaw: Number(this.playerYaw.toFixed(3)),
        tool: this.equippedTool,
        health: Math.round(this.health),
        maxHealth: this.maxHealth,
        isAlive: !this.respawnManager.isPlayerDowned('local_player'),
        isSwimming: this.isSwimming,
      });
    }
  }

  private updateEnvironmentVisuals(dt: number, elapsed: number): void {
    const mobileMode =
      this.graphics.preset === 'mobile_60fps' ||
      (this.isMobileDevice && this.graphics.preset !== 'pc_ultra_rt');
    this.waterUniforms.uTime.value = elapsed;
    this.waterUniforms.uValvesOpen.value = 0.0;
    this.waterUniforms.uBreachActive.value = this.breachActive || this.damIntegrity < 75 ? 1.0 : 0.0;
    this.waterUniforms.uRainIntensity.value = this.weatherState.rainIntensity;
    this.waterUniforms.uRayTracedReflections.value =
      this.graphics.rayTracedReflections && !this.isSoftwareGl && !mobileMode ? 1.0 : 0.0;
    this.waterUniforms.uRealisticMode.value = this.graphics.realisticMode ? 1.0 : 0.0;
    this.waterUniforms.uMobileMode.value = mobileMode ? 1.0 : 0.0;
    this.puddleUniforms.uTime.value = elapsed;
    this.skyUniforms.uTime.value = elapsed;

    // Synchronize real-time rain wetness & capillary waterlines across terrain, concrete & roads
    const targetWet = this.weatherState.effectiveRainEnabled
      ? Math.max(0.68, this.weatherState.rainIntensity)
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
    if (this.world.weatherUniforms.uDeepLakeWaterY) {
      this.world.weatherUniforms.uDeepLakeWaterY.value = this.world.expansion.upperCatchmentWater.position.y;
    }
    this.world.weatherUniforms.uTime.value = elapsed;

    // Smoothly focus 2048px directional shadow frustum onto Primary Dam when upstream, or Secondary Dam otherwise
    const inPrimaryZone = this.playerPos.z < -250 || this.camera.position.z < -265;
    _v1.set(inPrimaryZone ? -10 : 0, inPrimaryZone ? 86 : 12, inPrimaryZone ? -414 : -10);
    this.sunFocus.lerp(_v1, 1 - Math.exp(-3.5 * dt));
    this.sunLight.position.copy(this.sunFocus).add(this.baseSunOffset);
    this.sunLight.target.position.copy(this.sunFocus);

    for (let h = 0; h < this.world.hologramMaterials.length; h++) {
      const hm = this.world.hologramMaterials[h];
      if (hm.uniforms?.uTime) hm.uniforms.uTime.value = elapsed;
    }

    // Emit realistic 3D water splashes proportional to live turbine effectIntensity (stops completely at zero)
    const splashStep = this.graphics.realisticMode ? 2 : 5;
    if (this.frameCount % splashStep === 0) {
      const dropBatch = this.graphics.realisticMode ? 4 : 1;
      for (let i = 0; i < this.world.turbineXs.length; i++) {
        const tb = this.turbines[i];
        const fx = tb ? (tb.effectIntensity ?? (tb.active && tb.health > 20 ? 1 : 0)) : 0;
        if (fx > 0.06) {
          this.emitSplash(
            this.world.turbineXs[i],
            this.floodSurgeY + 0.28,
            5.0,
            Math.max(1, Math.round(dropBatch * fx)),
            2.6 * (0.4 + 0.6 * fx),
            (this.graphics.realisticMode ? 6.2 : 4.4) * (0.35 + 0.7 * fx) * (0.75 + 0.3 * this.headFactor),
            0.75,
            3.2 * this.headFactor * fx
          );
        }
      }
    }
    if ((this.breachActive || this.damIntegrity < 75) && this.frameCount % 2 === 0) {
      this.emitSplash(-15, this.floodSurgeY + 0.3, 4.0, this.graphics.realisticMode ? 9 : 5, 8.5, 10.0);
    }
    if (this.graphics.realisticMode && this.weatherState.effectiveRainEnabled && this.frameCount % 2 === 0) {
      const rx = this.playerPos.x + (Math.random() - 0.5) * 32;
      const rz = this.playerPos.z + (Math.random() - 0.5) * 32;
      const ry = this.playerPos.z < -265
        ? (this.playerPos.y > 99 ? 104.12 : this.playerPos.y > 83 ? 88.12 : 80.12)
        : (this.playerPos.y > 4 ? 8.15 : this.floodSurgeY + 0.18);
      this.emitSplash(rx, ry, rz, 4, 2.6, 3.6, 1.4, 0, ry - 0.35);
    }

    // Subtle breathing motion & gradual flow-reactive scaling on Secondary turbine plunge & nozzle mist sprites
    for (let i = 0; i < this.world.mistSprites.length; i++) {
      const sp = this.world.mistSprites[i];
      if (i < 5) {
        const tb = this.turbines[i];
        const fx = tb ? (tb.effectIntensity ?? (tb.active && tb.health > 20 ? 1 : 0)) : 0;
        const eff = tb ? Math.max(0.25, tb.health / 100) : 0;
        const flowMag = (0.58 + 0.52 * this.headFactor) * eff * fx;
        const showMist = fx > 0.015;
        sp.visible = showMist;
        const nsp = this.world.secondaryNozzleMistSprites[i];
        if (nsp) {
          nsp.visible = showMist;
          if (showMist) {
            nsp.position.y = 6.4 + Math.sin(elapsed * 2.2 + i * 1.3) * 0.24 * fx;
            const ns = 2.8 + 2.8 * fx + flowMag * 2.4 + Math.sin(elapsed * 3.5 + i) * 0.35 * fx;
            nsp.scale.set(ns * 1.25, ns * 0.85, 1);
            (nsp.material as THREE.SpriteMaterial).opacity =
              ((this.graphics.realisticMode ? 0.30 : 0.14) + flowMag * 0.08) * fx;
          }
        }
        if (!sp.visible) continue;
        sp.position.y = this.floodSurgeY + 1.9 + Math.sin(elapsed * 1.4 + i) * 0.25 * fx;
        const mScale = 6.0 + 6.0 * fx + flowMag * 6.5;
        sp.scale.set(mScale * 1.4, mScale * 0.78, 1);
        const baseOp = (this.graphics.realisticMode ? 0.36 : 0.14) * fx;
        (sp.material as THREE.SpriteMaterial).opacity = baseOp + Math.sin(elapsed * 2.0 + i * 0.8) * 0.04 * fx;
        continue;
      }
      sp.position.y = this.floodSurgeY + (i === 5 ? 2.0 : 1.9) + Math.sin(elapsed * 1.4 + i) * 0.25;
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
      const dropFloorY = Number.isNaN(d.minY) ? minDropY : d.minY;
      if (d.life <= 0 || d.pos.y < dropFloorY) {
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

    // Update Zero-GC Brass Shell Casings InstancedMesh
    let anyCasingDirty = false;
    for (let i = 0; i < this.casings.length; i++) {
      const c = this.casings[i];
      if (!c.active) continue;
      anyCasingDirty = true;
      c.life -= dt;
      c.vel.y -= 16 * dt;
      c.pos.addScaledVector(c.vel, dt);
      c.rot.x += c.rotVel.x * dt;
      c.rot.y += c.rotVel.y * dt;
      c.rot.z += c.rotVel.z * dt;
      const groundFloor = this.world.getGroundHeight(c.pos.x, c.pos.y + 1, c.pos.z) + 0.03;
      if (c.pos.y < groundFloor) {
        c.pos.y = groundFloor;
        c.vel.y = Math.abs(c.vel.y) * 0.34;
        c.vel.x *= 0.65;
        c.vel.z *= 0.65;
      }
      if (c.life <= 0) {
        c.active = false;
        this.casingDummy.scale.set(0, 0, 0);
      } else {
        this.casingDummy.position.copy(c.pos);
        this.casingDummy.rotation.set(c.rot.x, c.rot.y, c.rot.z);
        this.casingDummy.scale.set(1, 1, 1);
      }
      this.casingDummy.updateMatrix();
      this.casingInst.setMatrixAt(i, this.casingDummy.matrix);
    }
    if (anyCasingDirty) {
      this.casingInst.instanceMatrix.needsUpdate = true;
    }

    // Update Zero-GC Muzzle & Impact Sparks InstancedMesh
    let anySparkDirty = false;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      anySparkDirty = true;
      s.life -= dt;
      s.vel.y -= 6.5 * dt;
      s.pos.addScaledVector(s.vel, dt);
      if (s.life <= 0) {
        s.active = false;
        this.sparkDummy.scale.set(0, 0, 0);
      } else {
        const sc = (s.life / s.maxLife) * 1.15;
        this.sparkDummy.position.copy(s.pos);
        this.sparkDummy.scale.set(sc, sc, sc);
      }
      this.sparkDummy.updateMatrix();
      this.sparkInst.setMatrixAt(i, this.sparkDummy.matrix);
    }
    if (anySparkDirty) {
      this.sparkInst.instanceMatrix.needsUpdate = true;
    }

    // Gentle boat bobbing on real local water surface
    for (let idx = 0; idx < this.world.boats.length; idx++) {
      const boat = this.world.boats[idx];
      const surf = this.getLocalWaterSurfaceY(boat.position.x, 0, boat.position.z);
      boat.position.y = surf + 0.08 + Math.sin(elapsed * 2.2 + idx * 1.4) * 0.09;
      boat.rotation.z = Math.sin(elapsed * 1.8 + idx) * 0.03;
    }

    // Crane hook subtle wind sway & Evacuation Center Radar / 2F Dance Floor Animation (Zero-GC)
    this.world.craneHook.rotation.z = Math.sin(elapsed * 0.9) * 0.06;
    this.world.radarDish.rotation.y = elapsed * 0.85;
    const ec = this.world.evacCenter;
    ec.discoBall.rotation.y = elapsed * 1.4;
    ec.watchBeacon.scale.setScalar(1.0 + Math.sin(elapsed * 5.0) * 0.14);
    const tileMats = ec.danceFloorMats;
    for (let t = 0; t < tileMats.length; t++) {
      const gx = Math.floor(t / 6);
      const gz = t % 6;
      const hue = ((elapsed * 0.24 + (gx + gz) * 0.12) % 1 + 1) % 1;
      const pulse = 0.85 + Math.sin(elapsed * 5.2 + gx * 0.9 + gz * 1.1) * 0.55;
      tileMats[t].emissive.setHSL(hue, 0.92, 0.52);
      tileMats[t].emissiveIntensity = pulse;
    }
    const spotMats = ec.partySpotLights;
    for (let s = 0; s < spotMats.length; s++) {
      const hue = ((elapsed * 0.31 + s * 0.25) % 1 + 1) % 1;
      spotMats[s].color.setHSL(hue, 0.95, 0.58);
    }

    // ---------------------------------------------------------
    // TWO-DAM EXPANSION VISUALS & ANIMATIONS (Zero-GC)
    // ---------------------------------------------------------
    const exp = this.world.expansion;
    exp.upperCatchmentWater.position.y = THREE.MathUtils.damp(
      exp.upperCatchmentWater.position.y,
      90.0 + (this.hydro.primaryDam.upperReservoirLevel - 80.0) * 0.34,
      2.2,
      dt
    );

    const pGates = this.hydro.primaryDam.gates;
    for (let j = 0; j < exp.primarySpillwayGates.length; j++) {
      const gate = pGates[j];
      const leaf = exp.primarySpillwayGates[j];
      if (!gate || !leaf) continue;
      const frac = THREE.MathUtils.clamp(gate.opening / 100, 0, 1);
      leaf.position.y = THREE.MathUtils.damp(leaf.position.y, 96.1 + frac * 4.1, 6.0, dt);
      leaf.rotation.x = THREE.MathUtils.damp(leaf.rotation.x, -frac * 0.45, 6.0, dt);
    }
    let activePrimarySpillFlow = 0;
    for (let j = 0; j < exp.primarySpillwayJets.length; j++) {
      const gate = pGates[j];
      const jet = exp.primarySpillwayJets[j];
      if (!jet || !gate) continue;
      const openFrac = THREE.MathUtils.clamp(gate.opening / 100, 0, 1);
      const flowing = gate.opening > 3;
      jet.visible = flowing;
      const fMag = flowing ? 0.52 + 0.72 * openFrac : 0.0;
      activePrimarySpillFlow += fMag;

      const spUnis = exp.primarySpillwayJetUniforms[j];
      if (spUnis) {
        for (let u = 0; u < spUnis.length; u++) {
          spUnis[u].uTime.value = elapsed;
          spUnis[u].uFlowIntensity.value = fMag;
          spUnis[u].uLightningFlash.value = this.lightningFlash;
        }
      }

      const spMist = exp.primarySpillwayMistSprites[j];
      if (spMist) {
        spMist.visible = flowing;
        if (flowing) {
          spMist.position.y = 77.0 + Math.sin(elapsed * 1.6 + j) * 0.28;
          const mScale = 11.5 + fMag * 5.2;
          spMist.scale.set(mScale * 1.4, mScale * 0.8, 1);
          (spMist.material as THREE.SpriteMaterial).opacity =
            (this.graphics.realisticMode ? 0.36 : 0.16) + Math.sin(elapsed * 2.0 + j) * 0.04;
        }
      }

      if (flowing) {
        const wPulse = 0.88 + 0.18 * fMag + Math.sin(elapsed * 16 + j * 1.1) * 0.025;
        jet.scale.set(wPulse, 1, 1);
        const boilRing = exp.primarySpillwayBoilRings[j];
        if (boilRing) {
          const bScale = 0.85 + 0.32 * fMag + Math.sin(elapsed * 9.5 + j * 1.1) * 0.05;
          boilRing.scale.set(bScale, bScale, 1);
        }
        const wakeFan = exp.primarySpillwayWakeFans[j];
        if (wakeFan) {
          wakeFan.scale.set(0.85 + 0.25 * fMag, 1, 0.78 + 0.34 * fMag);
        }
        if (this.frameCount % splashStep === j % splashStep) {
          const gx = 94 + j * 8;
          this.emitSplash(gx, 75.0, -380.0, this.graphics.realisticMode ? 3 : 1, 3.6, 5.0 * fMag, 1.3, 3.0 * fMag, 74.2);
        }
      }
    }
    const primSpillLight = exp.primarySpillwayDischargeLights[0];
    if (primSpillLight) {
      primSpillLight.intensity = activePrimarySpillFlow > 0.05 ? 6.0 + (activePrimarySpillFlow / 5) * 24.0 : 0.0;
    }

    // Facilities: Animated Garage Roll-Up Doors, Fans, Drainage Flow Strips & 3-Light Interior Pool
    const fBundle = this.world.facilitiesBundle;
    for (let i = 0; i < fBundle.garageDoors.length; i++) {
      const gd = fBundle.garageDoors[i];
      const targetY = gd.isOpen ? gd.openY : gd.closedY;
      const targetScaleY = gd.isOpen ? 0.14 : 1.0;
      gd.shutterMesh.position.y = THREE.MathUtils.damp(gd.shutterMesh.position.y, targetY, 7.0, dt);
      gd.shutterMesh.scale.y = THREE.MathUtils.damp(gd.shutterMesh.scale.y, targetScaleY, 7.0, dt);
    }
    for (let i = 0; i < fBundle.animatedFans.length; i++) {
      fBundle.animatedFans[i].rotation.y += dt * 6.5;
    }
    for (let i = 0; i < fBundle.animatedFlowStrips.length; i++) {
      const fs = fBundle.animatedFlowStrips[i];
      fs.mat.opacity = 0.58 + Math.sin(elapsed * 4.6 + i * 1.3) * 0.22;
    }
    if (this.interiorPointLights.length > 0) {
      let best0 = -1, best1 = -1, best2 = -1;
      let d0 = Infinity, d1 = Infinity, d2 = Infinity;
      const activeLights = fBundle.lights;
      for (let i = 0; i < activeLights.length; i++) {
        const lz = activeLights[i];
        if (!lz.lightsOn) continue;
        const dSq = lz.position.distanceToSquared(this.playerPos);
        if (dSq > 1600) continue;
        if (dSq < d0) {
          d2 = d1; best2 = best1;
          d1 = d0; best1 = best0;
          d0 = dSq; best0 = i;
        } else if (dSq < d1) {
          d2 = d1; best2 = best1;
          d1 = dSq; best1 = i;
        } else if (dSq < d2) {
          d2 = dSq; best2 = i;
        }
      }
      const picks = [best0, best1, best2];
      for (let k = 0; k < this.interiorPointLights.length; k++) {
        const pl = this.interiorPointLights[k];
        const idx = picks[k];
        if (idx >= 0) {
          const lz = activeLights[idx];
          pl.position.copy(lz.position);
          pl.color.setHex(lz.lightColor);
          pl.distance = Math.max(14, lz.radius * 1.4);
          pl.intensity = 10.5;
        } else {
          pl.intensity = 0;
        }
      }
    }
    // Primary Dam Overhead Traveling Crest Gantry Crane smooth patrol
    exp.primaryGantryCrane.position.x = -10 + Math.sin(elapsed * 0.075) * 32;
    exp.primaryGantryTrolley.position.x = Math.cos(elapsed * 0.16) * 1.4;

    // 3 Deep-Lake Cylindrical Intake Towers isolation wheels & status beacons
    for (let i = 0; i < 3; i++) {
      const intakeOpen = this.hydro.primaryDam.lakeIntakeValvesOpen[i] !== false;
      const wheel = exp.lakeIntakeValves[i];
      if (wheel) {
        wheel.rotation.y = THREE.MathUtils.damp(wheel.rotation.y, intakeOpen ? Math.PI * 3 : 0, 5.0, dt);
      }
      const bMat = exp.lakeIntakeBeacons[i];
      if (bMat) {
        bMat.color.setHex(intakeOpen ? 0x22c55e : 0xef4444);
      }
    }

    exp.primaryAlarmBeacon.rotation.y += dt * (this.hydro.primaryDam.alarmActive ? 9.5 : 1.5);

    // Primary Dam 5 Front-Mounted Secondary-Dam Style Hydro Turbines (PT-1..PT-5) — 5-State Continuous Physics
    const pTurbs = this.hydro.primaryDam.turbines;
    const primaryXs = [-29, -19, -9, 1, 11];
    const primFlowArr = this.waterUniforms.uPrimaryTurbineFlow.value;
    const primTailraceY = exp.connectingRiverMeshes[0]?.position.y ?? 80.0;
    const primDropBatch = this.graphics.realisticMode ? 4 : 1;
    let totalPrimDischargeFlow = 0;
    for (let i = 0; i < pTurbs.length; i++) {
      const pt = pTurbs[i];
      const tv = exp.primaryTurbines[i];
      const rotor = exp.primaryTurbineRotors[i];
      const jet = exp.primaryTurbineJets[i];
      const core = exp.primaryTurbineCores[i];
      const ptFlowU = exp.primaryTurbineFlowUniforms[i];
      const ptJetUnis = exp.primaryTurbineJetUniforms[i];
      const boilRing = exp.primaryBoilRings[i];
      const wakeFan = exp.primaryWakeFans[i];

      const spinRatio = pt?.rpmRatio ?? (pt && pt.active && pt.health > 20 && pt.flowM3s > 0.15 ? 1 : 0);
      const flowRatio = pt?.flowRatio ?? spinRatio;
      const fxRatio = pt?.effectIntensity ?? flowRatio;
      const status =
        pt?.status ??
        (pt?.jammed || (pt?.health ?? 0) <= 20 ? 'JAMMED' : pt?.active ? 'RUNNING' : 'STOPPED');
      const flowMag = flowRatio > 0.01 ? THREE.MathUtils.clamp((pt.flowM3s || 2.8 * flowRatio) / 2.6, 0.05, 1.25) : 0.0;
      const fxFlowMag = fxRatio > 0.015 ? Math.max(flowMag, 0.35 * fxRatio) : 0.0;
      totalPrimDischargeFlow += flowMag;
      primFlowArr[i] = flowMag;
      if (ptFlowU) {
        ptFlowU.uTime.value = elapsed;
        ptFlowU.uFlow.value = flowRatio > 0.01 ? THREE.MathUtils.clamp(flowRatio * 0.95, 0.02, 1.0) : 0.0;
      }
      if (rotor && spinRatio > 0.001) {
        rotor.rotation.z += dt * (2.6 + (pt.rpm / 60) * 1.15) * spinRatio;
      }
      const coreHex =
        status === 'RUNNING'
          ? 0x38bdf8
          : status === 'RESTARTING'
          ? 0x34d399
          : status === 'SHUTTING_DOWN'
          ? 0xf59e0b
          : status === 'JAMMED'
          ? 0xef4444
          : 0x475569;
      if (core) {
        (core.material as THREE.MeshBasicMaterial).color.setHex(coreHex);
      }
      if (tv?.coreSprite) {
        (tv.coreSprite.material as THREE.SpriteMaterial).color.setHex(coreHex);
        (tv.coreSprite.material as THREE.SpriteMaterial).opacity =
          status === 'RUNNING'
            ? 0.72 + Math.min(0.24, flowMag * 0.16)
            : status === 'RESTARTING' || status === 'SHUTTING_DOWN'
            ? 0.28 + spinRatio * 0.45
            : status === 'JAMMED'
            ? 0.36
            : 0.14;
      }
      const showFx = fxRatio > 0.015;
      if (boilRing) boilRing.visible = showFx;
      if (wakeFan) wakeFan.visible = showFx;
      if (jet) {
        jet.visible = showFx;
        if (showFx) {
          const jRad = (0.42 + 0.58 * fxRatio) * (0.94 + 0.16 * fxFlowMag + Math.sin(elapsed * 18 + i * 1.3) * 0.03 * fxRatio);
          jet.scale.set(jRad, 0.55 + 0.45 * fxRatio, 0.6 + 0.4 * fxRatio + 0.08 * fxFlowMag);
          if (boilRing) {
            boilRing.position.y = primTailraceY + 0.28;
            const bScale = (0.38 + 0.62 * fxRatio) * (0.85 + 0.32 * fxFlowMag + Math.sin(elapsed * 9.5 + i * 1.1) * 0.05 * fxRatio);
            boilRing.scale.set(bScale, bScale, 1);
          }
          if (wakeFan) {
            wakeFan.position.y = primTailraceY + 0.26;
            wakeFan.scale.set((0.4 + 0.6 * fxRatio) * (0.85 + 0.25 * fxFlowMag), 1, (0.35 + 0.65 * fxRatio) * (0.78 + 0.34 * fxFlowMag));
          }
          if (fxRatio > 0.12 && this.frameCount % splashStep === 0) {
            this.emitSplash(
              primaryXs[i],
              86.4,
              -376.4,
              Math.max(1, Math.round((this.graphics.realisticMode ? 2 : 1) * fxRatio)),
              2.4 * (0.4 + 0.6 * fxRatio),
              1.9,
              1.2,
              3.8 * fxFlowMag,
              primTailraceY - 0.35
            );
            this.emitSplash(
              primaryXs[i],
              primTailraceY + 0.28,
              -373.3,
              Math.max(1, Math.round(primDropBatch * fxRatio)),
              3.4 * (0.4 + 0.6 * fxRatio),
              (this.graphics.realisticMode ? 6.8 : 4.8) * (0.38 + 0.65 * fxRatio),
              1.1,
              3.4 * fxFlowMag,
              primTailraceY - 0.45
            );
          } else if (fxRatio > 0.18 && this.frameCount % 5 === i) {
            this.emitSplash(
              primaryXs[i],
              primTailraceY + 0.18,
              -368.5,
              1,
              3.8 * (0.4 + 0.6 * fxRatio),
              3.4 * fxRatio,
              1.4,
              2.6 * fxFlowMag,
              primTailraceY - 0.45
            );
          }
        }
      }
      if (ptJetUnis) {
        for (const u of ptJetUnis) {
          u.uTime.value = elapsed;
          u.uFlowIntensity.value = showFx ? fxFlowMag : 0;
          u.uLightningFlash.value = this.lightningFlash;
        }
      }
    }
    this.waterUniforms.uPrimaryDischargeGlow.value = totalPrimDischargeFlow / 5;
    exp.primaryDischargeLight.intensity = 2.0 + (totalPrimDischargeFlow / 5) * 26.0;

    const riverFlowNorm = THREE.MathUtils.clamp(this.hydro.connectingRiverBuffer / 22, 0.2, 1.5);
    const resSurfaceY = this.world.upperWaterMesh.position.y;
    for (let wi = 0; wi < this.world.waterfallBoilRings.length; wi++) {
      this.world.waterfallBoilRings[wi].position.y = resSurfaceY + 0.14;
      const wUni = this.world.waterfallBoilUniforms[wi];
      if (wUni) {
        wUni.uTime.value = elapsed;
        wUni.uFlowIntensity.value = 0.65 + riverFlowNorm * 0.25;
        wUni.uLightningFlash.value = this.lightningFlash;
      }
    }
    const riverPitch = -Math.PI / 2 + Math.atan2(80.0 - resSurfaceY, 116.5);
    for (let s = 0; s < exp.connectingRiverMeshes.length; s++) {
      const rm = exp.connectingRiverMeshes[s];
      if (s === 0) {
        // Index 0 is flat Primary Tailrace Plunge Basin (Y=80.0) directly beneath PT-1..PT-5
        rm.rotation.x = -Math.PI / 2;
        rm.position.y = 80.0 + Math.sin(elapsed * 2.4) * 0.04 * riverFlowNorm;
      } else {
        const segIdx = s - 1;
        rm.rotation.x = riverPitch;
        rm.position.y =
          THREE.MathUtils.lerp(80.0, resSurfaceY, (segIdx + 0.5) / 6) +
          Math.sin(elapsed * 3.0 + segIdx) * 0.04 * riverFlowNorm;
      }
    }

    // Primary Tailrace Overflow Weir Cascade Nappe & lip splash droplets
    const weirActive = totalPrimDischargeFlow > 0.05 || riverFlowNorm > 0.28;
    for (let w = 0; w < exp.primaryTailraceNappeMeshes.length; w++) {
      const wm = exp.primaryTailraceNappeMeshes[w];
      wm.visible = weirActive;
      if (weirActive) {
        wm.position.y = (w === 1 ? 0.22 : 0.0) + (primTailraceY - 80.0);
      }
    }
    if (weirActive && this.frameCount % (splashStep * 2) === 0) {
      this.emitSplash(
        -9 + (Math.random() - 0.5) * 38,
        76.4,
        -351.2,
        this.graphics.realisticMode ? 3 : 1,
        4.2,
        3.6,
        2.4,
        3.0,
        75.5
      );
    }

    // Dynamic breathing motion & gradual flow-reactive scaling on Primary turbine plunge & nozzle mist sprites
    for (let i = 0; i < exp.primaryMistSprites.length; i++) {
      const sp = exp.primaryMistSprites[i];
      if (i < 5) {
        const pt = pTurbs[i];
        const fx = pt ? (pt.effectIntensity ?? (pt.active && pt.health > 20 ? 1 : 0)) : 0;
        const flowMag = fx > 0.015 ? THREE.MathUtils.clamp((pt.flowM3s || 2.8 * fx) / 2.6, 0.2, 1.25) * fx : 0.0;
        const showMist = fx > 0.015;
        sp.visible = showMist;
        const nsp = exp.primaryNozzleMistSprites[i];
        if (nsp) {
          nsp.visible = showMist;
          if (showMist) {
            nsp.position.y = 86.4 + Math.sin(elapsed * 2.2 + i * 1.3) * 0.24 * fx;
            const ns = 2.8 + 2.8 * fx + flowMag * 2.4 + Math.sin(elapsed * 3.5 + i) * 0.35 * fx;
            nsp.scale.set(ns * 1.25, ns * 0.85, 1);
            (nsp.material as THREE.SpriteMaterial).opacity =
              ((this.graphics.realisticMode ? 0.3 : 0.14) + flowMag * 0.08) * fx;
          }
        }
        if (!sp.visible) continue;
        sp.position.y = primTailraceY + 1.9 + Math.sin(elapsed * 1.4 + i) * 0.28 * fx;
        const mScale = 6.0 + 6.0 * fx + flowMag * 6.5;
        sp.scale.set(mScale * 1.4, mScale * 0.78, 1);
        const baseOp = (this.graphics.realisticMode ? 0.38 : 0.15) * fx;
        (sp.material as THREE.SpriteMaterial).opacity = baseOp + Math.sin(elapsed * 2.0 + i * 0.8) * 0.04 * fx;
        continue;
      } else {
        sp.visible = this.hydro.primaryDam.gorgeBypassFlowM3s > 0.15;
        if (!sp.visible) continue;
        sp.position.y = resSurfaceY + 1.9 + Math.sin(elapsed * 1.4 + i) * 0.28;
      }
      const baseOp = this.graphics.realisticMode ? 0.38 : 0.15;
      (sp.material as THREE.SpriteMaterial).opacity = baseOp + Math.sin(elapsed * 2.0 + i * 0.8) * 0.04;
    }

    // Twin Gorge Siphon Pipeline sight-glasses, bypass wheels, Surge Diffuser Jet & Boil
    const gorgeFrac = THREE.MathUtils.clamp(this.hydro.primaryDam.gorgeBypassFlowM3s / 8.0, 0.0, 1.0);
    exp.gorgePipeFlowUniform.uTime.value = elapsed;
    exp.gorgePipeFlowUniform.uFlow.value = gorgeFrac;
    for (let w = 0; w < exp.gorgeBypassWheels.length; w++) {
      exp.gorgeBypassWheels[w].rotation.y = (this.hydro.primaryDam.gorgeBypassOpening / 100) * Math.PI * 5;
    }
    const gorgeActive = this.hydro.primaryDam.gorgeBypassFlowM3s > 0.15;
    exp.gorgeDiffuserFoam.visible = gorgeActive;
    exp.gorgeDiffuserFoam.position.y = resSurfaceY + 0.14;
    exp.gorgeDiffuserJetMesh.visible = gorgeActive;
    exp.gorgeDiffuserJetMesh.position.y = resSurfaceY + 0.05;
    if (gorgeActive) {
      const dScale = 0.72 + gorgeFrac * 0.68 + Math.sin(elapsed * 4.5) * 0.06;
      exp.gorgeDiffuserFoam.scale.set(dScale, dScale, 1);
      const djScale = 0.8 + gorgeFrac * 0.45 + Math.sin(elapsed * 10.0) * 0.04;
      exp.gorgeDiffuserJetMesh.scale.set(djScale, djScale, 0.85 + gorgeFrac * 0.35);
      if (this.frameCount % (splashStep * 2) === 1) {
        this.emitSplash(
          -39.4,
          resSurfaceY + 0.25,
          -238.5,
          this.graphics.realisticMode ? 3 : 1,
          3.6,
          4.4 * (0.6 + gorgeFrac),
          1.6,
          2.2,
          resSurfaceY - 0.3
        );
      }
    }
    for (let uIdx = 0; uIdx < exp.gorgeDiffuserJetUniforms.length; uIdx++) {
      const u = exp.gorgeDiffuserJetUniforms[uIdx];
      u.uTime.value = elapsed;
      u.uFlowIntensity.value = gorgeActive ? 0.45 + gorgeFrac * 0.8 : 0.0;
      u.uLightningFlash.value = this.lightningFlash;
    }

    // Secondary Dam Penstock & Generator Pipe Hall acrylic sight-glass uniforms (gradual decay to 0)
    let secFlowSum = 0;
    for (let i = 0; i < this.world.penstockFlowUniforms.length; i++) {
      const tb = this.turbines[i];
      const u = this.world.penstockFlowUniforms[i];
      const flowRatio = tb ? (tb.flowRatio ?? (tb.active && tb.health > 20 ? 1 : 0)) : 0;
      secFlowSum += flowRatio;
      u.uTime.value = elapsed;
      u.uFlow.value = flowRatio > 0.01 ? THREE.MathUtils.clamp((tb.flowM3s || 9.0) / 12.0 * flowRatio, 0.02, 1.0) : 0.0;
    }
    for (let i = 0; i < this.world.pipeHallFlowUniforms.length; i++) {
      const u = this.world.pipeHallFlowUniforms[i];
      u.uTime.value = elapsed;
      u.uFlow.value = THREE.MathUtils.clamp((secFlowSum / 5) * 0.65 + this.hydro.level330.totalDischargeM3s / 12, 0.0, 1.0);
    }

    // Level-330 EMV Handwheels, Rising Threaded Stems, Pipe Vibration, Sight-Glasses & Downstream Outlet Jets
    const emvs = this.hydro.level330.valves;
    for (let i = 0; i < 4; i++) {
      const emv = emvs[i];
      if (!emv) continue;
      const openFrac = emv.opening / 100;
      if (exp.emvPipeFlowUniforms[i]) {
        exp.emvPipeFlowUniforms[i].uTime.value = elapsed;
        exp.emvPipeFlowUniforms[i].uFlow.value = THREE.MathUtils.clamp(emv.flowM3s / 3.2, 0.0, 1.0);
      }
      if (exp.emvHandwheels[i]) {
        exp.emvHandwheels[i].rotation.y = openFrac * Math.PI * 6;
        exp.emvHandwheels[i].position.y = 6.08 + openFrac * 0.42;
      }
      if (exp.emvStems[i]) {
        exp.emvStems[i].position.y = 5.72 + openFrac * 0.42;
      }
      if (exp.emvPipeMeshes[i]) {
        const vib = emv.vibration > 0.15 ? Math.sin(elapsed * 42 + i) * 0.03 * emv.vibration : 0;
        exp.emvPipeMeshes[i].position.y = 3.45 + vib;
      }
      if (exp.emvOutletJets[i]) {
        exp.emvOutletJets[i].visible = openFrac > 0.04;
        if (exp.emvOutletJets[i].visible) {
          exp.emvOutletJets[i].scale.set(0.65 + openFrac * 0.55, 0.7 + openFrac * 0.5, 0.65 + openFrac * 0.55);
          if (this.frameCount % 6 === i) {
            this.emitSplash(69 + i * 3.2, this.floodSurgeY + 0.4, 34, 2, 4.5, 5.5);
          }
        }
      }
    }

    exp.tunnelFloodMesh.visible = this.hydro.level330.tunnelFloodDepth > 0.05;
    if (exp.tunnelFloodMesh.visible) {
      exp.tunnelFloodMesh.position.y = 1.98 + this.hydro.level330.tunnelFloodDepth;
    }
    exp.pipeRuptureGroup.visible = this.disasterDirector.rupturedPipeActive;

    if (this.hydro.treatment.active && !this.hydro.grid.blackoutActive) {
      for (let c = 0; c < exp.clarifierArms.length; c++) {
        exp.clarifierArms[c].rotation.y += dt * 0.35;
      }
    }
    for (let p = 0; p < exp.pumpCouplings.length; p++) {
      const pump = this.hydro.pumps[p];
      if (pump && pump.running && !pump.fault && !this.hydro.grid.blackoutActive) {
        exp.pumpCouplings[p].rotation.x += dt * (pump.rpm / 95);
      }
    }

    // 4x4 ATV & Submersible ROV transforms
    exp.atvGroup.position.copy(this.atvPos);
    exp.atvGroup.rotation.y = this.atvYaw;
    if (this.inVehicle && (Math.abs(this.touchMove.x) > 0.1 || Math.abs(this.touchMove.y) > 0.1 || this.keys['KeyW'] || this.keys['KeyS'])) {
      exp.atvWheels.forEach((w) => {
        w.rotation.x += dt * 14;
      });
    }

    exp.rovGroup.visible = this.rovDeployed;
    if (this.rovDeployed) {
      exp.rovGroup.position.copy(this.rovPos);
      exp.rovGroup.rotation.y = this.rovYaw;
      exp.rovLight.intensity = this.rovPiloting && this.rovLightsOn ? 28 : 0;
    }

    exp.landslideGroup.visible = this.disasterDirector.landslideBlocked;

    // Fires flicker + Underwater leaks bubble animation
    for (let i = 0; i < exp.fireClusters.length; i++) {
      const fc = exp.fireClusters[i];
      fc.group.visible = fc.active;
      if (!fc.active) continue;
      for (let f = 0; f < fc.flames.length; f++) {
        const fl = fc.flames[f];
        const flicker = (0.75 + Math.sin(elapsed * 18 + f * 1.9) * 0.25) * Math.max(0.25, fc.intensity);
        fl.scale.set(flicker, flicker * 1.15, flicker);
      }
    }

    for (let i = 0; i < exp.underwaterLeaks.length; i++) {
      const ul = exp.underwaterLeaks[i];
      ul.group.visible = ul.active;
      if (!ul.active) continue;
      ul.ring.rotation.z += dt * 1.4;
      for (let b = 0; b < ul.bubbles.length; b++) {
        const bub = ul.bubbles[b];
        bub.position.y = ((elapsed * 2.2 + b * 1.1) % 4.5);
      }
    }

    // Sync Vehicle Fleet 3D Transforms, Speed Boat Wakes/Props, Helicopter Rotors & Doors
    const fac = this.world.facilities;
    (['truck', 'forklift', 'excavator', 'helicopter', 'submarine', 'submarine_deep', 'submarine_secondary', 'boat', 'boat_primary', 'boat_deep_lake', 'boat_ocean'] as const).forEach((vt) => {
      const grp = fac.fleetGroups[vt];
      const st = this.vehicleStates[vt];
      if (grp && st) {
        if (this.isBoatVehicle(vt)) {
          const dyn = this.boatDynamics[vt];
          const surf = this.getLocalWaterSurfaceY(st.pos.x, st.pos.y, st.pos.z);
          if (this.activeVehicle !== vt) {
            st.speedKmh = 0;
            dyn.speedMs = 0;
            dyn.rollRad = THREE.MathUtils.damp(dyn.rollRad, Math.sin(elapsed * 1.7 + st.pos.x) * 0.03, 5, dt);
            dyn.pitchRad = THREE.MathUtils.damp(dyn.pitchRad, Math.cos(elapsed * 1.4 + st.pos.z) * 0.02, 5, dt);
            st.pos.y = surf + 0.08 + Math.sin(elapsed * 2.1 + st.pos.x * 0.15) * 0.07;
          }
          grp.position.copy(st.pos);
          grp.rotation.order = 'YXZ';
          grp.rotation.y = st.yaw;
          grp.rotation.x = dyn.pitchRad;
          grp.rotation.z = dyn.rollRad;
          const props = grp.userData.props as THREE.Group[] | undefined;
          if (props) {
            const propSpin = (0.8 + st.speedKmh * 0.65) * dt;
            for (let pi = 0; pi < props.length; pi++) {
              props[pi].rotation.z += propSpin * (pi === 0 ? 1 : -1);
            }
          }
          const wakeGroup = grp.userData.wakeGroup as THREE.Group | undefined;
          const wakeMat = grp.userData.wakeMat as THREE.MeshBasicMaterial | undefined;
          if (wakeGroup && wakeMat) {
            const activeWake = st.speedKmh > 2;
            wakeGroup.visible = activeWake;
            if (activeWake) {
              const wScale = THREE.MathUtils.clamp(st.speedKmh / 65, 0.3, 1.85);
              wakeGroup.scale.set(0.75 + wScale * 0.55, 1, 0.6 + wScale * 1.25 + Math.sin(elapsed * 14) * 0.08);
              wakeMat.opacity = THREE.MathUtils.clamp(0.18 + wScale * 0.42, 0.15, 0.72);
            }
          }
        } else {
          grp.position.copy(st.pos);
          grp.rotation.y = st.yaw;
        }
      }
    });
    const heliSpinSpd =
      this.activeVehicle === 'helicopter' || this.vehicleStates.helicopter.pos.y > 9.0 ? 26 : 1.2;
    fac.heliMainRotor.rotation.y += dt * heliSpinSpd;
    fac.heliTailRotor.rotation.x += dt * heliSpinSpd * 1.3;

    // Security Barrier Arm & Shelter Door sliding animation
    fac.securityGateMesh.rotation.z = THREE.MathUtils.damp(
      fac.securityGateMesh.rotation.z,
      this.lockdownGatesClosed ? 0 : Math.PI / 3.2,
      8,
      dt
    );
    fac.shelterDoorMesh.position.z = THREE.MathUtils.damp(
      fac.shelterDoorMesh.position.z,
      this.shelterDoorOpen ? 19.2 : 23.5,
      8,
      dt
    );

    // Crane Manual Sweep (yields automatically during active collapse reconstruction)
    if (!this.reconstructionManager.isReconstructing()) {
      if (this.craneSweepTimer > 0) {
        this.craneSweepTimer = Math.max(0, this.craneSweepTimer - dt);
      }
      this.world.craneGroup.rotation.y = THREE.MathUtils.damp(
        this.world.craneGroup.rotation.y,
        this.craneManualAngle,
        3.5,
        dt
      );
    }

    // AI-Driven Fish Schooling Boids + Bio-Luminescent Reef + Volumetric Sun Rays & Caustics
    if (this.reefOverpressureCineCooldown > 0) {
      this.reefOverpressureCineCooldown = Math.max(0, this.reefOverpressureCineCooldown - dt);
    }
    let activeUnderwaterLeaksCount = 0;
    for (let i = 0; i < exp.underwaterLeaks.length; i++) {
      if (exp.underwaterLeaks[i].active) activeUnderwaterLeaksCount++;
    }
    this._ecoDisasterTypesScratch.length = 0;
    for (let i = 0; i < this.disasterDirector.activeDisasters.length; i++) {
      this._ecoDisasterTypesScratch.push(this.disasterDirector.activeDisasters[i].type);
    }
    this.ecoMetrics = this.underwaterEco.update({
      dt,
      elapsed,
      upperWaterY: this.world.secondaryWaterMesh.position.y,
      primaryWaterY: this.world.upperWaterMesh.position.y,
      downstreamWaterY: this.floodSurgeY,
      waterLevel: this.waterLevel,
      turbidityNtu: this.hydro.treatment.turbidityNtu,
      activeUnderwaterLeaks: activeUnderwaterLeaksCount,
      turbines: this.turbines,
      submarinePos: this.getActiveSubmarinePos(),
      rovPos: this.rovPos,
      rovActive: this.rovDeployed,
      playerPos: this.playerPos,
      playerSwimming: this.isSwimming && !this.isSubmarineVehicle(this.activeVehicle),
      realisticMode: this.graphics.realisticMode,
      cameraSubmerged: this.cameraSubmergeBlend > 0.25,
      sunDir: this.skyUniforms.uSunDir.value,
      rainIntensity: this.weatherState.rainIntensity,
      windSpeedMs: this.weatherState.windSpeedMs,
      activeDisasterTypes: this._ecoDisasterTypesScratch,
      cameraPos: this.camera.position,
    });

    // Step Primary Reservoir Giant Wildlife + 21-Hazard Director, Secondary Ecology Layer, and Independent Ocean Biome
    const activeProbePos = this.rovPiloting
      ? this.rovPos
      : this.isSubmarineVehicle(this.activeVehicle)
      ? this.getActiveSubmarinePos()
      : this.playerPos;
    const inPrimaryBounds =
      activeProbePos.z < -43 &&
      activeProbePos.z > -245 &&
      activeProbePos.x > -125 &&
      activeProbePos.x < 228;
    const deepLakeSurfaceY = this.world.expansion.upperCatchmentWater.position.y;
    const primaryStepInput = {
      dt,
      elapsed,
      waterSurfaceY: this.world.upperWaterMesh.position.y,
      playerPos: this.playerPos,
      activePos: activeProbePos,
      inPrimaryReservoir: inPrimaryBounds,
      inSubmarine: this.isSubmarineVehicle(this.activeVehicle),
      inRov: this.rovPiloting,
      hasScuba: this.inventory.includes('scuba'),
      hasShield: this.equippedTool === 'shield',
      morningGloryFlowM3s: this.hydro.morningGlory.flowRateM3s,
      flashlightOn: this.flashlightOn,
      conduitTransfer: {
        enabled: true,
        lakeCupFlowM3s: this.hydro.primaryDam.lakeCupFlowM3s,
        primaryCupFlowM3s: this.hydro.morningGlory.flowRateM3s,
        deepLakeWaterY: deepLakeSurfaceY,
        secondaryWaterY: this.world.secondaryWaterMesh.position.y,
        lakeCupCenter: this.world.morningGlory.conduits[0].funnelCenter,
        lakeOutletPos: this.world.morningGlory.conduits[0].outletPos,
        lakeCurve: this.world.morningGlory.lakeConduitCurve,
        primaryCupCenter: this.world.morningGlory.conduits[1].funnelCenter,
        primaryOutletPos: this.world.morningGlory.conduits[1].outletPos,
        primaryCurve: this.world.morningGlory.primaryConduitCurve,
      },
    };
    this.primaryEco.update(primaryStepInput);
    this.lastPrimaryHazardResult = this.primaryHazardDirector.evaluate(primaryStepInput);
    if (
      this.lastPrimaryHazardResult.newlyTriggeredSound &&
      elapsed - this.lastHazardBeepSec > 4.0
    ) {
      this.lastHazardBeepSec = elapsed;
      if (this.lastPrimaryHazardResult.newlyTriggeredSound === 'sonar') {
        this.sound.playSonarPing();
      } else {
        this.sound.playAlarmPulse();
      }
    }
    this.secondaryEco.update(elapsed, this.world.secondaryWaterMesh.position.y);
    this.oceanEco.update(dt, elapsed, activeProbePos, mobileMode);

    this.world.deepLake.update(elapsed, this.camera.position, deepLakeSurfaceY);
    this.world.vortarixIsland.update(elapsed);
    const chernobogFear = this.aetherChernobog.getFearSource();
    const activePrimaryTurbineRatio =
      this.hydro.primaryDam.turbines.reduce(
        (sum, t) => sum + THREE.MathUtils.clamp(t.effectIntensity ?? (t.active && t.health > 10 ? 1 : 0), 0, 1),
        0
      ) / Math.max(1, this.hydro.primaryDam.turbines.length);
    const acousticEvents = this.fortyCreatures.update({
      dt,
      elapsed,
      cameraPos: this.camera.position,
      activeProbePos,
      playerPos: this.playerPos,
      playerMovingSpeed: this.currentPlayerMoveSpeed,
      boatActive:
        this.isBoatVehicle(this.activeVehicle) ||
        this.vehicleStates.boat.speedKmh > 1 ||
        this.vehicleStates.boat_primary.speedKmh > 1 ||
        this.vehicleStates.boat_deep_lake.speedKmh > 1 ||
        (inPrimaryBounds && activeProbePos.y >= this.world.upperWaterMesh.position.y - 2.5 && this.currentPlayerMoveSpeed > 5),
      boatSpeedKmh: Math.max(
        this.vehicleStates.boat.speedKmh,
        this.vehicleStates.boat_primary.speedKmh,
        this.vehicleStates.boat_deep_lake.speedKmh
      ),
      deepLakeWaterY: deepLakeSurfaceY,
      primaryWaterY: this.world.upperWaterMesh.position.y,
      secondaryWaterY: this.world.secondaryWaterMesh.position.y,
      primaryTurbineActivity: activePrimaryTurbineRatio,
      primarySpillwayFlowM3s: this.hydro.morningGlory.flowRateM3s + this.hydro.primaryDam.outflowM3s,
      secondarySpillwayFlowM3s:
        this.hydro.largeDamWater.totalMainSpillwayFlowM3s + this.hydro.largeDamWater.totalSluiceFlowM3s,
      waterTemperatureC: this.ecoMetrics.primaryReservoir.temperatureC,
      turbidityNorm: this.ecoMetrics.reefBioState.turbidityNormalized,
      isStorm: this.weatherState.telemetry.stormActive || this.weatherState.condition === 'rain',
      adaptiveScale: this.renderScale,
      mobileMode,
      chernobog: chernobogFear,
      conduitTransfer: {
        enabled: true,
        lakeCupFlowM3s: this.hydro.primaryDam.lakeCupFlowM3s,
        primaryCupFlowM3s: this.hydro.morningGlory.flowRateM3s,
        lakeCupCenter: this.world.morningGlory.conduits[0].funnelCenter,
        lakeOutletPos: this.world.morningGlory.conduits[0].outletPos,
        primaryCupCenter: this.world.morningGlory.conduits[1].funnelCenter,
        primaryOutletPos: this.world.morningGlory.conduits[1].outletPos,
        lakeCurve: this.world.morningGlory.lakeConduitCurve,
        primaryCurve: this.world.morningGlory.primaryConduitCurve,
        onCreatureTransited: (creature, fromZone, toZone) => {
          const zoneName = (z: 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir') =>
            z === 'deep_lake' ? 'Deep Lake' : z === 'primary_reservoir' ? 'Primary Reservoir' : 'Secondary Reservoir';
          const fromLabel = zoneName(fromZone);
          const toLabel = zoneName(toZone);
          this.showAlert(`${creature.codeName} (${creature.lengthMeters}m) suction-transited 29m Cup Spillway: ${fromLabel} → ${toLabel}`);
          this.pushRadio('OPS', 'HYDRO-ECO', `${creature.displayName} rode the bidirectional 29m Morning Glory suction conduit from ${fromLabel} to ${toLabel}.`);
        },
      },
    });
    if (acousticEvents.length > 0 && elapsed - this.lastCreatureVocalElapsed > 1.8) {
      this.lastCreatureVocalElapsed = elapsed;
      const ev = acousticEvents[0];
      this.sound.playCreatureVocalization(ev.signature, ev.gainScale);
    }

    // Step Tiamat-Prime (SPECIMEN-00 · The Abyssal Monarch) with Bidirectional Colossal Conduit Support
    const tZone = this.tiamatPrime.state.currentZone;
    const probeInTiamatZone =
      tZone === 'deep_lake'
        ? activeProbePos.z <= DEEP_LAKE_BOUNDS.maxZ &&
          activeProbePos.z >= DEEP_LAKE_BOUNDS.minZ &&
          activeProbePos.x >= DEEP_LAKE_BOUNDS.minX &&
          activeProbePos.x <= DEEP_LAKE_BOUNDS.maxX
        : tZone === 'primary_reservoir'
        ? inPrimaryBounds
        : activeProbePos.z >= 36 && activeProbePos.z < 205;
    let totalPTurbFlow = 0;
    for (let i = 0; i < pTurbs.length; i++) totalPTurbFlow += pTurbs[i].flowM3s;
    this.lastTiamatResult = this.tiamatPrime.update(
      {
        dt,
        elapsed,
        deepLakeWaterY: deepLakeSurfaceY,
        primaryWaterY: this.world.upperWaterMesh.position.y,
        secondaryWaterY: this.world.secondaryWaterMesh.position.y,
        primaryTurbinesActive: pTurbs.map((t) => t.active),
        primaryTurbineTotalFlowM3s: totalPTurbFlow,
        probePos: activeProbePos,
        probeInDeepLake: probeInTiamatZone,
        visionModeActive: this.aquaticVisionMode,
        acousticTestBoost: this.tiamatAcousticBoost,
        chernobog: chernobogFear,
        conduitTransfer: {
          enabled: true,
          lakeCupFlowM3s: this.hydro.primaryDam.lakeCupFlowM3s,
          primaryCupFlowM3s: this.hydro.morningGlory.flowRateM3s,
          lakeCupCenter: this.world.morningGlory.conduits[0].funnelCenter,
          lakeOutletPos: this.world.morningGlory.conduits[0].outletPos,
          lakeCurve: this.world.morningGlory.lakeConduitCurve,
          primaryCupCenter: this.world.morningGlory.conduits[1].funnelCenter,
          primaryOutletPos: this.world.morningGlory.conduits[1].outletPos,
          primaryCurve: this.world.morningGlory.primaryConduitCurve,
          onTiamatTransited: (fromZone, toZone, dir) => {
            const zName = (z: 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir') =>
              z === 'deep_lake' ? 'Deep Lake' : z === 'primary_reservoir' ? 'Primary Reservoir' : 'Secondary Reservoir';
            const modeStr = dir === 1 ? 'Opening → Exit' : 'Exit → Opening';
            this.showAlert(`TIAMAT-PRIME (240m) SUCKED THROUGH 29M CONDUIT (${modeStr}): ${zName(fromZone)} → ${zName(toZone)}!`);
            this.pushRadio('OPS', 'SEISMIC-WARN', `Apex Monarch SPECIMEN-00 completed ${modeStr} suction transit into ${zName(toZone)}.`);
          },
        },
      },
      this.fortyCreatures.deepLakeManager.creatures
    );
    this.tiamatAcousticBoost = false;

    const prevChernDiscovered = this.lastChernobogResult.discovered;
    const prevChernAwake = this.lastChernobogResult.awakened;
    this.lastChernobogResult = this.aetherChernobog.update(
      {
        dt,
        elapsed,
        probePos: activeProbePos,
        deepLakeWaterY: deepLakeSurfaceY,
        primaryWaterY: this.world.upperWaterMesh.position.y,
        secondaryWaterY: this.world.secondaryWaterMesh.position.y,
        visionModeActive: this.aquaticVisionMode,
        conduitTransfer: {
          enabled: true,
          lakeCupFlowM3s: this.hydro.primaryDam.lakeCupFlowM3s,
          primaryCupFlowM3s: this.hydro.morningGlory.flowRateM3s,
          lakeCupCenter: this.world.morningGlory.conduits[0].funnelCenter,
          lakeOutletPos: this.world.morningGlory.conduits[0].outletPos,
          lakeCurve: this.world.morningGlory.lakeConduitCurve,
          primaryCupCenter: this.world.morningGlory.conduits[1].funnelCenter,
          primaryOutletPos: this.world.morningGlory.conduits[1].outletPos,
          primaryCurve: this.world.morningGlory.primaryConduitCurve,
          onChernobogTransited: (fromZone, toZone, dir) => {
            const zName = (z: 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir') =>
              z === 'deep_lake' ? 'Deep Lake' : z === 'primary_reservoir' ? 'Primary Reservoir' : 'Secondary Reservoir';
            this.showAlert(`AETHER-CHERNOBOG SHRANK & TRANSITED 29m CUP CONDUIT (${dir === 1 ? 'OPEN→EXIT' : 'EXIT→OPEN'}) → ${zName(toZone)}!`);
          },
        },
      },
      this.fortyCreatures.deepLakeManager.creatures
    );
    if (!prevChernDiscovered && this.lastChernobogResult.discovered && !this.lastChernobogResult.awakened) {
      this.sound.playSonarPing();
      this.showAlert('COLOSSAL UNKNOWN TITAN DISCOVERED AT 150,000 FT — TABLET DOSSIER UNLOCKED!');
      this.pushRadio('OPS', 'HADAL-DISCOVERY', 'Manual deep dive confirmed a colossal dormant thermonuclear titan in the 150,000-ft cavern. Dossier Screen 23 unlocked.');
    }
    if (!prevChernAwake && this.lastChernobogResult.awakened) {
      this.sound.playTiamatInfrasound(5.0, 0.95);
      this.seismicShake = Math.max(this.seismicShake, 0.72);
      this.showAlert('AETHER-CHERNOBOG AWAKENED AT 150,000 FT — ALL RESERVOIR CREATURES FLEEING!');
      this.pushRadio('OPS', 'HADAL-ALERT', '150,000-ft Hadal Sovereign Aether-Chernobog awakened! Magneto-Plasma Barrier & Cherenkov core surging.');
    }
    this.world.hadalCavern.update(elapsed, this.camera.position, this.lastChernobogResult.cherenkovOutputPct / 100);
    this.world.primordialExpanse.update(elapsed, this.camera.position);

    // Step VORAXIS — THE CATACLYSMIC APEX (2x Chernobog, 15-state AI, 12 abilities, drains & forces Chernobog retreat on awakening!)
    const prevVoraxisDiscovered = this.lastVoraxisResult.discovered;
    const prevVoraxisAwake = this.lastVoraxisResult.awakened;
    this.lastVoraxisResult = this.voraxis.update(
      {
        dt,
        elapsed,
        probePos: activeProbePos,
        probeSpeed: this.currentPlayerMoveSpeed,
        visionModeActive: this.aquaticVisionMode,
        chernobogAwakened: this.aetherChernobog.state.awakened,
        chernobogInRetreat: Boolean(this.aetherChernobog.state.voraxisSuppressedRetreat),
      },
      this.camera.position
    );
    if (this.lastVoraxisResult.drainChernobogNow) {
      this.aetherChernobog.forceDrainAndRetreat();
      this.showAlert('VORAXIS AWAKENED! CHERNOBOG DRAINED ENERGYLESS & FORCED BACK TO 150,000-FT CAVERN!');
      this.pushRadio(
        'OPS',
        'APEX-ALERT',
        'Cataclysmic Apex VORAXIS intercepted Aether-Chernobog! Null-Core Shield drained Chernobog to 0% energy and forced retreat.'
      );
    }
    if (!prevVoraxisDiscovered && this.lastVoraxisResult.discovered) {
      this.sound.playVoraxisSoundEvent('predator_sonar');
      this.showAlert('COLOSSAL UNKNOWN TITAN VORAXIS DISCOVERED IN PRIMORDIAL EXPANSE!');
    }
    if (!prevVoraxisAwake && this.lastVoraxisResult.awakened && !this.lastVoraxisResult.drainChernobogNow) {
      this.showAlert('VORAXIS — THE CATACLYSMIC APEX HAS AWAKENED!');
    }
    for (let s = 0; s < this.lastVoraxisResult.triggeredSounds.length; s++) {
      this.sound.playVoraxisSoundEvent(this.lastVoraxisResult.triggeredSounds[s]);
    }
    if (this.lastVoraxisResult.cameraShake > 0) {
      this.seismicShake = Math.max(this.seismicShake, this.lastVoraxisResult.cameraShake);
    }
    if (activeProbePos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ) {
      const pv = this.lastVoraxisResult.pushVector;
      if (this.isSubmarineVehicle(this.activeVehicle) && this.activeVehicle) {
        this.vehicleStates[this.activeVehicle].pos.x += pv.x * dt;
        this.vehicleStates[this.activeVehicle].pos.y += pv.y * dt;
        this.vehicleStates[this.activeVehicle].pos.z += pv.z * dt;
      } else if (!this.inVehicle) {
        this.playerPos.x += pv.x * dt;
        this.playerPos.z += pv.z * dt;
      }
      if (this.lastVoraxisResult.playerDamageDelta > 0 && this.previewStage === 'playing') {
        this.health = Math.max(10, this.health - this.lastVoraxisResult.playerDamageDelta * 0.45);
      }
    }

    if (this.lastTiamatResult.intakeStrikeDelta > 0 && this.previewStage === 'playing') {
      this.damIntegrity = Math.max(12, this.damIntegrity - this.lastTiamatResult.intakeStrikeDelta * 0.45);
      this.seismicShake = Math.max(this.seismicShake, 0.55);
      if (this.lastTiamatResult.activeAlert) this.showAlert(this.lastTiamatResult.activeAlert);
    }
    this.tiamatAudioCooldown = Math.max(0, this.tiamatAudioCooldown - dt);
    if (
      (this.lastTiamatResult.pulseActive || this.lastTiamatResult.exclusionBreached) &&
      this.tiamatAudioCooldown <= 0
    ) {
      this.tiamatAudioCooldown = this.lastTiamatResult.exclusionBreached ? 2.4 : 4.6;
      this.sound.playTiamatInfrasound(
        this.lastTiamatResult.seismicPulseHz,
        this.lastTiamatResult.exclusionBreached ? 0.9 : 0.48
      );
    }

    if (this.aquaticVisionMode) {
      this.computeVisionBlips(deepLakeSurfaceY, activeProbePos);
    } else if (this.visionBlipsScratch.length > 0) {
      this.visionBlipsScratch.length = 0;
    }
    if (elapsed - this.lastAquaticSaveElapsed > 8.0 && this.previewStage === 'playing') {
      this.lastAquaticSaveElapsed = elapsed;
      const saved = this.fortyCreatures.serialize();
      saveAquaticEcosystemState(saved);
      this.lastAquaticSaveIso = saved.savedAtIso;
    }

    // Live freshwater optics: tie shader turbidity & micro-algae tint directly to dual-reservoir ecology
    this.waterUniforms.uTurbidity.value = this.ecoMetrics.reefBioState.turbidityNormalized;
    const meanAlgae =
      (this.ecoMetrics.primaryReservoir.algaeConcMgL + this.ecoMetrics.secondaryReservoir.algaeConcMgL) * 0.5;
    this.waterUniforms.uAlgaeTint.value = THREE.MathUtils.clamp((meanAlgae - 0.8) / 5.5, 0, 1);
    if (
      this.previewStage === 'playing' &&
      this.ecoMetrics.reefBioState.statusLabel === 'CRITICAL OVERPRESSURE' &&
      activeUnderwaterLeaksCount >= 2 &&
      this.reefOverpressureCineCooldown <= 0
    ) {
      this.reefOverpressureCineCooldown = 75;
      this.cinematicDirector.trigger('reef_overpressure', 'pip');
    }

    // Update Structural Section X-Ray Colors
    if (fac.xraySkeletonGroup.visible) {
      for (const sec of this.structural.sections) {
        const mesh = fac.sectionHealthMeshes[sec.id];
        if (!mesh) continue;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        if (sec.structuralIntegrity > 75) mat.color.setHex(0x22c55e);
        else if (sec.structuralIntegrity > 45) mat.color.setHex(0xf59e0b);
        else mat.color.setHex(0xef4444);
      }
    }

    // Downstream Valley Outpost Lamps (Grid Blackout sync) + Bridge Flood Sensors + SCADA Terminal Beacons
    const villagePowered = !this.hydro.grid.blackoutActive;
    for (let i = 0; i < this.world.outpost.villageLampMats.length; i++) {
      this.world.outpost.villageLampMats[i].color.setHex(villagePowered ? 0xfef08a : 0x1e293b);
    }
    const bridgeFlooded = this.floodSurgeY >= this.world.outpost.bridgeDeckY - 0.35;
    for (let i = 0; i < this.world.outpost.bridgeWarningMats.length; i++) {
      this.world.outpost.bridgeWarningMats[i].color.setHex(
        bridgeFlooded ? (Math.sin(elapsed * 10) > 0 ? 0xef4444 : 0x7f1d1d) : 0x22c55e
      );
    }
    for (let i = 0; i < this.world.outpost.scadaBeaconMats.length; i++) {
      this.world.outpost.scadaBeaconMats[i].color.setHex(
        this.scadaHackActive
          ? Math.sin(elapsed * 14) > 0
            ? 0xef4444
            : 0xf97316
          : this.scadaGatesJammedRemaining > 0
          ? 0xf59e0b
          : 0x0ea5e9
      );
    }

    // GPU-driven rain particle fall (0 CPU loop iterations)
    this.rainPoints.visible = this.weatherState.effectiveRainEnabled;
    if (this.weatherState.effectiveRainEnabled) {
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

    const scannerPos = this.rovPiloting ? this.rovPos : this.playerPos;
    let nearestLeakDist: number | null = null;
    const activeLeaksUnder = this.world.expansion.underwaterLeaks.filter((l) => l.active);
    for (const ul of activeLeaksUnder) {
      const d = scannerPos.distanceTo(ul.pos);
      if (nearestLeakDist === null || d < nearestLeakDist) nearestLeakDist = Math.round(d);
    }

    const builtBarriersCount = this.world.facilities.barrierSlots.filter((b) => b.built).length;
    const activeFireCount = this.world.expansion.fireClusters.filter((f) => f.active).length;
    const activeEmerg =
      this.evacuationActive ||
      this.sirenActive ||
      this.disasterDirector.activeDisasters.length > 0;
    const waterSurfY = this.getLocalWaterSurfaceY(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    const underDepth = Math.max(0, waterSurfY - this.playerPos.y);
    const fleet: VehicleFleetItem[] = [
      {
        id: 'atv',
        name: 'Hydro Utility 4×4 ATV',
        status: this.activeVehicle === 'atv' ? 'OPERATING' : this.disasterDirector.landslideBlocked ? 'RESTRICTED' : 'PARKED',
        location: this.world.getLocationName(this.vehicleStates.atv.pos.x, this.vehicleStates.atv.pos.y, this.vehicleStates.atv.pos.z),
        speedKmh: this.vehicleStates.atv.speedKmh,
      },
      {
        id: 'truck',
        name: 'Heavy Maintenance Truck',
        status: this.activeVehicle === 'truck' ? 'OPERATING' : this.disasterDirector.landslideBlocked ? 'RESTRICTED' : 'PARKED',
        location: this.world.getLocationName(this.vehicleStates.truck.pos.x, this.vehicleStates.truck.pos.y, this.vehicleStates.truck.pos.z),
        speedKmh: this.vehicleStates.truck.speedKmh,
      },
      {
        id: 'excavator',
        name: 'Canyon Landslide Excavator',
        status: this.activeVehicle === 'excavator' ? 'OPERATING' : 'PARKED',
        location: 'Connecting Gorge Hwy',
        speedKmh: this.vehicleStates.excavator.speedKmh,
      },
      {
        id: 'forklift',
        name: 'Workshop Electric Forklift',
        status: this.activeVehicle === 'forklift' ? 'OPERATING' : 'PARKED',
        location: 'Maintenance Workshop',
        speedKmh: this.vehicleStates.forklift.speedKmh,
      },
      {
        id: 'helicopter',
        name: 'Hydro Inspection Helicopter',
        status: this.activeVehicle === 'helicopter' ? 'OPERATING' : 'PARKED',
        location: this.world.getLocationName(this.vehicleStates.helicopter.pos.x, this.vehicleStates.helicopter.pos.y, this.vehicleStates.helicopter.pos.z),
        speedKmh: this.vehicleStates.helicopter.speedKmh,
      },
      {
        id: 'submarine_deep',
        name: 'Deep Lake Bathyscaphe (Zone 1)',
        status: this.activeVehicle === 'submarine_deep' ? 'OPERATING' : 'PARKED',
        location: 'Deep Lake Abyssal Chasm',
        speedKmh: this.vehicleStates.submarine_deep.speedKmh,
      },
      {
        id: 'submarine',
        name: 'Primary Research Submarine (Zone 2)',
        status: this.activeVehicle === 'submarine' ? 'OPERATING' : 'PARKED',
        location: 'Primary Reservoir',
        speedKmh: this.vehicleStates.submarine.speedKmh,
      },
      {
        id: 'submarine_secondary',
        name: 'Secondary Micro-Submarine (Zone 3)',
        status: this.activeVehicle === 'submarine_secondary' ? 'OPERATING' : 'PARKED',
        location: this.vehicleStates.submarine_secondary.pos.z >= OCEAN_Z_MIN ? 'Giant Ocean' : 'Secondary Reservoir',
        speedKmh: this.vehicleStates.submarine_secondary.speedKmh,
      },
      {
        id: 'boat',
        name: 'Secondary / Downstream Speed Boat',
        status: this.activeVehicle === 'boat' ? 'OPERATING' : 'PARKED',
        location: 'Secondary Reservoir & Downstream Basin',
        speedKmh: this.vehicleStates.boat.speedKmh,
      },
      {
        id: 'boat_primary',
        name: 'Primary Reservoir Speed Boat',
        status: this.activeVehicle === 'boat_primary' ? 'OPERATING' : 'PARKED',
        location: 'Primary Reservoir Jetty',
        speedKmh: this.vehicleStates.boat_primary.speedKmh,
      },
      {
        id: 'boat_deep_lake',
        name: 'Deep Lake Speed Boat',
        status: this.activeVehicle === 'boat_deep_lake' ? 'OPERATING' : 'PARKED',
        location: 'Deep Lake North Crest Jetty',
        speedKmh: this.vehicleStates.boat_deep_lake.speedKmh,
      },
      {
        id: 'boat_ocean',
        name: 'Marine Ocean Interceptor Boat',
        status: this.activeVehicle === 'boat_ocean' ? 'OPERATING' : 'PARKED',
        location: 'Marine Ocean Coastal Pier',
        speedKmh: this.vehicleStates.boat_ocean.speedKmh,
      },
    ];

    return {
      waterLevel: this.waterLevel,
      safetyLevel: this.safetyLevel,
      criticalLevel: this.criticalLevel,
      flowRate: this.flowRate,
      energyQuota: this.energyQuota,
      quotaTimeLeft: this.quotaTimeLeft,
      nukeUsed: this.nukeUsed,
      selfDestructUsed: this.selfDestructUsed,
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
      manualDestruction: this.manualDestruction.getTelemetry(
        this.evacBoatStates.some((b) => b.state === 'waiting'),
        this.evacBoatStates.some((b) => b.state === 'to_tunnel' || b.state === 'in_tunnel'),
        this.evacBoatStates.some((b) => b.state === 'at_tower')
      ),
      disasterStage: this.disasterStage,
      reconstructionProgress: this.reconstructionProgress,
      reconstructionPhase: this.reconstructionPhaseLabel,
      survivedDisaster: this.survivedDisaster,
      impactStatusText: this.impactStatusText,
      status,
      gameMode: this.gameMode,
      difficulty: this.hydro.difficulty,
      visualizationMode: this.visualizationMode,
      activeCctvId: this.activeCctvId,
      cctvCameras: this.world.facilities.cctvCameras,
      primaryDam: {
        ...this.hydro.primaryDam,
        gates: this.hydro.primaryDam.gates.map((g) => ({ ...g })),
        turbines: this.hydro.primaryDam.turbines.map((t) => ({ ...t })),
      },
      level330: {
        ...this.hydro.level330,
        valves: this.hydro.level330.valves.map((v) => ({ ...v })),
      },
      connectingRiverFlowM3s: Number(this.hydro.connectingRiverBuffer.toFixed(1)),
      downstreamRiverHeightM: Number(this.hydro.downstreamRiverHeightM.toFixed(2)),
      pumps: this.hydro.pumps.map((p) => ({ ...p })),
      treatment: { ...this.hydro.treatment },
      grid: {
        ...this.hydro.grid,
        transformers: this.hydro.grid.transformers.map((tx) => ({ ...tx })),
      },
      structuralSections: this.structural.sections.map((s) => ({ ...s })),
      emergencyResponse: {
        sirenActive: this.sirenActive || this.evacuationActive,
        lockdownGatesClosed: this.lockdownGatesClosed,
        shelterOccupancy: 0,
        shelterCapacity: 80,
        medicalTeamReady: true,
        fireSquadDispatched: activeFireCount > 0,
        rescueSquadDispatched: activeEmerg,
        lastAnnouncement: this.lastAnnouncement,
        radioFeed: this.radioFeed,
      },
      underwater: (() => {
        const probePos = this.rovPiloting
          ? this.rovPos
          : this.isSubmarineVehicle(this.activeVehicle)
          ? this.getActiveSubmarinePos()
          : this.playerPos;
        const inDeepZone = probePos.z <= -340;
        const lakeSurf = this.world.expansion.upperCatchmentWater.position.y;
        const deepProf = inDeepZone ? getDeepLakeDepthProfile(probePos.y, lakeSurf, probePos.z) : null;
        return {
          oxygenPct: Math.round(this.oxygenPct),
          waterPressureBar: Number((1.0 + (deepProf ? deepProf.depthM : underDepth) * 0.1).toFixed(2)),
          depthM: deepProf ? deepProf.depthM : Number(underDepth.toFixed(1)),
          depthFt: deepProf ? deepProf.depthFt : Math.round(underDepth * 3.28084),
          depthTierLabel: deepProf?.tierLabel,
        visibilityM: Math.round(
          this.lastPrimaryHazardResult.visibilityOverrideM !== null
            ? this.lastPrimaryHazardResult.visibilityOverrideM
            : this.playerPos.z >= OCEAN_Z_MIN
            ? Math.max(4, Math.round(this.oceanEco.getTelemetry(this.playerPos).lightPct * 0.32))
            : this.playerPos.z < -42
            ? this.ecoMetrics.primaryReservoir.clarityM
            : this.ecoMetrics.secondaryReservoir.clarityM
        ),
        samplesCollected: this.samplesCollected,
        lastSampleTurbidityNtu: this.lastSampleTurbidityNtu,
        aquaticWildlifeCount: this.ecoMetrics.simulatedPopulation,
        speciesCount: this.ecoMetrics.speciesCount,
        nearFieldFishCount: this.ecoMetrics.activeFishCount,
        submarinePiloting: this.isSubmarineVehicle(this.activeVehicle),
        reefLuminancePct: this.ecoMetrics.reefBioState.luminancePct,
        reefStatus: this.ecoMetrics.reefBioState.statusLabel,
        fishNearIntakes: this.ecoMetrics.fishNearIntakes,
        turbidityNtu: Number(this.hydro.treatment.turbidityNtu.toFixed(2)),
        primaryReservoir: this.ecoMetrics.primaryReservoir,
        secondaryReservoir: this.ecoMetrics.secondaryReservoir,
        foodWeb: this.ecoMetrics.foodWeb,
        };
      })(),
      vehicles: fleet,
      activeVehicle: this.activeVehicle,
      constructedBarriers: builtBarriersCount,
      eventHistory: this.structural.eventHistory,
      damageReplay: this.structural.damageReplay,
      activeDisasters: this.disasterDirector.activeDisasters.map((d) => ({
        id: d.id,
        type: d.type,
        title: d.title,
        stage: d.stage,
        severity: d.severity,
        timeRemaining: Math.ceil(d.timeRemaining),
        description: d.description,
        locationHint: d.locationHint,
        cascadedFrom: d.cascadedFrom,
        category: d.category,
        progressPct: d.progressPct,
        collapseRiskPct: d.collapseRiskPct,
        mechanism: d.mechanism,
        animation: d.animation,
        cause: d.cause,
        impact: d.impact,
        function: d.function,
        damage: d.damage,
        effects: d.effects,
        aftermath: d.aftermath,
        structuralDamage: d.structuralDamage,
      })),
      activeFires: this.world.expansion.fireClusters.filter((f) => f.active).length,
      landslideBlocked: this.disasterDirector.landslideBlocked,
      rupturedPipeActive: this.disasterDirector.rupturedPipeActive,
      underwaterLeaksRemaining: activeLeaksUnder.length,
      rov: {
        deployed: this.rovDeployed,
        piloting: this.rovPiloting,
        x: Math.round(this.rovPos.x),
        y: Math.round(this.rovPos.y),
        z: Math.round(this.rovPos.z),
        batteryPct: Math.round(this.rovBattery),
        lightsOn: this.rovLightsOn,
        sonarPulseTimer: this.rovSonarTimer,
        nearestLeakDist,
      },
      inVehicle: this.inVehicle,
      onLadder: this.onLadder,
      turbines: this.turbines.map((t) => ({ ...t })),
      turrets: this.turrets.map((t) => ({ ...t })),
      points: this.points,
      health: this.health,
      maxHealth: this.maxHealth,
      ammo: this.ammo,
      reserveAmmo: this.reserveAmmo,
      role: this.role,
      selectedSpawnDam: this.selectedSpawnDam,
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
      locationName: this.rovPiloting
        ? `Underwater ROV (${Math.round(this.rovPos.x)}, ${Math.round(this.rovPos.y)}, ${Math.round(this.rovPos.z)})`
        : this.world.getLocationName(this.playerPos.x, this.playerPos.y, this.playerPos.z),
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
      playerCoords: {
        x: Math.round(this.playerPos.x * 10) / 10,
        y: Math.round(this.playerPos.y * 10) / 10,
        z: Math.round(this.playerPos.z * 10) / 10,
        yaw: this.playerYaw,
      },
      bots: this.botManager.getRadarPings(),
      remotePlayers: Array.from(this.remoteRigs.values()).map((r) => ({
        id: r.packet.id,
        name: r.packet.name,
        role: r.packet.role,
        x: Math.round(r.curPos.x),
        y: Math.round(r.curPos.y),
        z: Math.round(r.curPos.z),
        health: Math.round(r.packet.health),
        isAlive: r.packet.isAlive,
      })),
      multiplayer: {
        connected: this.mpConnected,
        roomId: this.mpRoomId,
        playerId: this.mpPlayerId,
        peerCount: this.mpPeerCount,
      },
      scadaHack: {
        active: this.scadaHackActive,
        progressPct: this.scadaHackActive
          ? Math.round(((15 - this.scadaHackRemaining) / 15) * 100)
          : 0,
        timeRemaining: Math.max(0, Math.ceil(this.scadaHackRemaining)),
        location: this.scadaHackLocation,
        cooldown: Math.max(0, Math.ceil(this.scadaHackCooldown)),
        gatesJammedUntil: Math.max(0, Math.ceil(this.scadaGatesJammedRemaining)),
      },
      helicopterOps: {
        winchActive: this.heliWinchActive,
        fireDropCooldown: Math.max(0, Math.ceil(this.heliFireDropCooldown)),
        rescuedCount: this.heliRescuedCount,
      },
      downstreamVillage: {
        bridgeFlooded: this.floodSurgeY >= this.world.outpost.bridgeDeckY - 0.35,
        powerOnline: !this.hydro.grid.blackoutActive,
        buildingsInundated: this.world.outpost.buildingAnchors.filter(
          (b) => this.floodSurgeY >= b.floorY + 0.1
        ).length,
      },
      hazardMapZones: {
        collapseCenter: { x: -12, z: -38, radius: 70 },
        waveZ:
          this.disasterStage === 'breaking' && this.world.tidalWaveMesh.visible
            ? Math.round(this.world.tidalWaveMesh.position.z)
            : null,
        active: this.disasterStage === 'breaking' || this.evacuationActive,
      },
      careerStats: {
        ...this.careerProfile.stats,
        escapesCompleted: Math.max(
          this.careerProfile.stats.escapesCompleted || 0,
          this.cinematicDirector.escapesCompleted
        ),
      },
      activeC4Count: this.botManager.getC4Charges().filter((c) => c.active).length,
      onZipline: this.onZipline,
      grappleActive: this.grappleActive,
      cinematic: this.cinematicDirector.getTelemetry().cinematic,
      cinematicPreference: this.cinematicDirector.preference,
      activeEscape: this.cinematicDirector.getTelemetry().activeEscape,
      lastUniqueDeath: this.lastUniqueDeath,
      weather: this.weatherState.telemetry,
      morningGlory: { ...this.hydro.morningGlory },
      spillwayInspectionMode: this.spillwayInspectionMode,
      compositeDam: {
        ...this.hydro.compositeDam,
        spillwayGates: this.hydro.compositeDam.spillwayGates.map((g) => ({ ...g })),
        auxiliarySpillway: { ...this.hydro.compositeDam.auxiliarySpillway },
        conduit: { ...this.hydro.compositeDam.conduit },
        riprapZones: this.hydro.compositeDam.riprapZones.map((z) => ({ ...z })),
      },
      primaryGiants: this.primaryEco.getTelemetry(),
      primaryHazards: {
        totalCatalogCount: PRIMARY_RESERVOIR_HAZARDS.length,
        wildlifeCount: PRIMARY_RESERVOIR_HAZARDS.filter((h) => h.category === 'wildlife').length,
        environmentalCount: PRIMARY_RESERVOIR_HAZARDS.filter((h) => h.category === 'environmental').length,
        activeAlerts: this.lastPrimaryHazardResult.activeAlerts,
        mostUrgentWarning: this.lastPrimaryHazardResult.mostUrgentWarning,
      },
      oceanEcosystem: this.oceanEco.getTelemetry(
        this.isSubmarineVehicle(this.activeVehicle) ? this.getActiveSubmarinePos() : this.playerPos
      ),
      adaptivePerf: {
        enabled: this.graphics.adaptiveResolution,
        targetFps: 60,
        mobileShaderActive:
          this.graphics.preset === 'mobile_60fps' ||
          (this.isMobileDevice && this.graphics.preset !== 'pc_ultra_rt'),
        currentScale: Number(this.renderScale.toFixed(2)),
        frameTimeMs: Number(this.frameTimeEma.toFixed(1)),
      },
      largeDamWater: {
        ...this.hydro.largeDamWater,
        verticalLiftGates: this.hydro.largeDamWater.verticalLiftGates.map((g) => ({ ...g })),
        sluiceOutlets: this.hydro.largeDamWater.sluiceOutlets.map((s) => ({ ...s })),
        outletWorks: { ...this.hydro.largeDamWater.outletWorks },
        stillingBasin: { ...this.hydro.largeDamWater.stillingBasin },
      },
      fortyCreatures: {
        ...this.fortyCreatures.getTelemetry(
          this.world.expansion.upperCatchmentWater.position.y,
          this.world.upperWaterMesh.position.y,
          this.world.secondaryWaterMesh.position.y,
          this.rovPiloting
            ? this.rovPos
            : this.isSubmarineVehicle(this.activeVehicle)
            ? this.getActiveSubmarinePos()
            : this.playerPos
        ),
        lastSavedIso: this.lastAquaticSaveIso,
      },
      tiamatPrime: this.tiamatPrime.getTelemetry(
        this.rovPiloting
          ? this.rovPos
          : this.isSubmarineVehicle(this.activeVehicle)
          ? this.getActiveSubmarinePos()
          : this.playerPos
      ),
      aetherChernobog: this.aetherChernobog.getTelemetry(
        this.rovPiloting
          ? this.rovPos
          : this.isSubmarineVehicle(this.activeVehicle)
          ? this.getActiveSubmarinePos()
          : this.playerPos,
        this.world.expansion.upperCatchmentWater.position.y
      ),
      voraxis: this.voraxis.getTelemetry(
        this.rovPiloting
          ? this.rovPos
          : this.isSubmarineVehicle(this.activeVehicle)
          ? this.getActiveSubmarinePos()
          : this.playerPos
      ),
      visionMode: (() => {
        const probePosV = this.rovPiloting
          ? this.rovPos
          : this.isSubmarineVehicle(this.activeVehicle)
          ? this.getActiveSubmarinePos()
          : this.playerPos;
        const senseUnknownInDeepLake =
          this.aquaticVisionMode && probePosV.z <= -340 && probePosV.y <= 105;
        const chernTracked = this.aetherChernobog.state.discovered || senseUnknownInDeepLake ? 1 : 0;
        const voraxisTracked =
          this.voraxis.state.discovered || (this.aquaticVisionMode && probePosV.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ)
            ? 1
            : 0;
        return {
          enabled: this.aquaticVisionMode,
          trackedCount: this.fortyCreatures.getAllCreatures().length + 1 + chernTracked + voraxisTracked,
          alertCount: this.visionBlipsScratch.filter((b) => b.severity !== 'info').length,
          nearestTargetLabel:
            this.visionBlipsScratch.length > 0
              ? `${this.visionBlipsScratch[0].name} · ${this.visionBlipsScratch[0].distanceM}m`
              : null,
          blips: this.visionBlipsScratch.map((b) => ({ ...b })),
        };
      })(),
      weaponAnim: {
        reloading: this.reloadTimer > 0,
        reloadProgressPct:
          this.reloadTimer > 0 && this.reloadDuration > 0
            ? Math.round(Math.min(1, 1 - this.reloadTimer / this.reloadDuration) * 100)
            : 0,
        spinRatio: Number(this.minigunSpinRatio.toFixed(2)),
        caliberLabel:
          this.equippedTool === 'minigun'
            ? '7.62MM ROTARY'
            : this.equippedTool === 'rpg'
            ? '84MM HEAT'
            : this.equippedTool === 'pistol'
            ? '9MM PULSE'
            : '5.56MM GAUSS',
        chamberReady: this.reloadTimer <= 0 && this.ammo > 0,
      },
      facilitiesOverview: this.world.facilitiesBundle.records.map((rec) => {
        const lz = rec.lightZoneId
          ? this.world.facilitiesBundle.lights.find((l) => l.id === rec.lightZoneId)
          : undefined;
        const gd = rec.garageDoorId
          ? this.world.facilitiesBundle.garageDoors.find((g) => g.id === rec.garageDoorId)
          : undefined;
        const sd = rec.doorId
          ? this.world.specialDoors.find((d) => d.id === rec.doorId)
          : undefined;
        return {
          id: rec.id,
          categoryId: rec.categoryId,
          dam: rec.dam,
          name: rec.name,
          sector: rec.sector,
          lightsOn: lz ? lz.lightsOn : true,
          lightZoneId: rec.lightZoneId ?? null,
          doorOpen: gd ? gd.isOpen : sd ? sd.isOpen : null,
          doorId: rec.doorId ?? null,
          garageDoorId: rec.garageDoorId ?? null,
          relocatableId: rec.relocatableId ?? null,
          teleportPos: { ...rec.teleportPos },
        };
      }),
      relocatableBuildings: this.world.facilitiesBundle.relocatables.map((rb) => ({
        id: rb.id,
        name: rb.name,
        dam: rb.dam,
        categoryId: rb.categoryId,
        x: Math.round(rb.currentTransform.x * 10) / 10,
        z: Math.round(rb.currentTransform.z * 10) / 10,
        rotDeg: Math.round(rb.currentTransform.rotDeg),
        scale: Number(rb.currentTransform.scale.toFixed(2)),
        footprintW: rb.footprintW,
        footprintD: rb.footprintD,
        baseY: rb.baseY,
      })),
      relocateFeedback: this.relocateFeedback,
    };
  }

  private computeVisionBlips(deepLakeWaterY: number, probePos: THREE.Vector3): void {
    this.visionBlipsScratch.length = 0;
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(_camFwdScratch);

    const pushBlip = (
      id: string,
      name: string,
      zoneLabel: string,
      worldPos: THREE.Vector3 | { x: number; y: number; z: number },
      depthM: number,
      behaviorState: string,
      alertLabel: string | null,
      severity: 'info' | 'warn' | 'critical',
      isSovereign: boolean
    ) => {
      const distLore = Math.round(
        Math.hypot(worldPos.x - probePos.x, worldPos.y - probePos.y, worldPos.z - probePos.z) *
          TIAMAT_WORLD_TO_LORE_SCALE
      );
      _projVec.set(worldPos.x, worldPos.y, worldPos.z);
      _v6.copy(_projVec).sub(this.camera.position);
      const inFront = _v6.dot(_camFwdScratch) > 0;
      _projVec.project(this.camera);
      let sx = _projVec.x * 0.5 + 0.5;
      let sy = -_projVec.y * 0.5 + 0.5;
      if (!inFront) {
        sx = 1 - sx;
        sy = sy < 0.5 ? 0.94 : 0.06;
      }
      const onScreen = inFront && sx >= 0.04 && sx <= 0.96 && sy >= 0.06 && sy <= 0.92;
      sx = THREE.MathUtils.clamp(sx, 0.035, 0.965);
      sy = THREE.MathUtils.clamp(sy, 0.075, 0.925);
      this.visionBlipsScratch.push({
        id,
        name,
        zoneLabel,
        behaviorState,
        distanceM: distLore,
        depthM,
        alertLabel,
        severity,
        screenX: Number(sx.toFixed(3)),
        screenY: Number(sy.toFixed(3)),
        inFront,
        onScreen,
        isSovereign,
      });
    };

    const tTel = this.tiamatPrime.getTelemetry(probePos);
    const tiamatZoneLabel =
      tTel.currentZone === 'primary_reservoir'
        ? 'Primary Reservoir'
        : tTel.currentZone === 'secondary_reservoir'
        ? 'Secondary Reservoir'
        : 'Deep Tectonic Gorge';
    const tiamatAlert = tTel.behaviorState.startsWith('CONDUIT')
      ? `29M CONDUIT SUCTION (${tTel.behaviorState === 'CONDUIT_SUCTION_TRANSIT' ? 'OPEN→EXIT' : 'EXIT→OPEN'})`
      : tTel.exclusionBreached
      ? `EXCLUSION <150M (${tTel.seismicPulseHz.toFixed(1)}Hz)`
      : tTel.turbineIrritationPct >= 52
      ? `TURBINE IRRITATED ${tTel.turbineIrritationPct}%`
      : tTel.behaviorState === 'TERRITORIAL_PULSE'
      ? `${tTel.seismicPulseHz.toFixed(1)}Hz PULSE`
      : null;
    pushBlip(
      'specimen-00',
      'TIAMAT-PRIME [SPECIMEN-00]',
      tiamatZoneLabel,
      this.tiamatPrime.rig.root.position,
      tTel.simulatedDepthM,
      tTel.behaviorState.replace(/_/g, ' '),
      tiamatAlert,
      tTel.exclusionBreached || tTel.turbineIrritationPct >= 52
        ? 'critical'
        : tTel.behaviorState === 'ABYSSAL_DORMANCY'
        ? 'warn'
        : 'critical',
      true
    );

    const cTel = this.aetherChernobog.getTelemetry(
      probePos,
      this.world.expansion.upperCatchmentWater.position.y
    );
    const senseUnknownInDeep =
      this.aquaticVisionMode && probePos.z <= -340 && probePos.y <= 105;
    if (cTel.discovered) {
      pushBlip(
        'aether-chernobog',
        'AETHER-CHERNOBOG [150,000-FT SOVEREIGN]',
        cTel.currentZone === 'primary_reservoir'
          ? 'Primary Reservoir'
          : cTel.currentZone === 'secondary_reservoir'
          ? 'Secondary Reservoir'
          : '150,000-ft Hadal Cavern',
        this.aetherChernobog.rig.root.position,
        cTel.depthM,
        cTel.behaviorState.replace(/_/g, ' '),
        cTel.beamFiring
          ? 'GAMMA-PLASMA BEAM FIRING'
          : cTel.barrierActive
          ? 'HEXAGONAL BARRIER ACTIVE'
          : 'HADAL DORMANCY',
        cTel.awakened ? 'critical' : 'warn',
        true
      );
    } else if (senseUnknownInDeep) {
      pushBlip(
        'unknown-abyssal-signature',
        'UNKNOWN ABYSSAL BIO-SIGNATURE',
        '150,000-ft Subterranean Trench',
        this.aetherChernobog.rig.root.position,
        cTel.depthM,
        'DEEP BIO-RESONANCE',
        'ANOMALOUS MASS DETECTED — DESCEND TO INVESTIGATE',
        'warn',
        true
      );
    }

    const vTel = this.voraxis.getTelemetry(probePos);
    if (vTel.discovered || (this.aquaticVisionMode && probePos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ)) {
      pushBlip(
        'voraxis-apex',
        'VORAXIS [THE CATACLYSMIC APEX]',
        'The Primordial Expanse',
        this.voraxis.rig.root.position,
        vTel.depthM,
        vTel.behaviorState.replace(/_/g, ' '),
        vTel.activeAbilityIds.length > 0
          ? vTel.activeAbilityIds[0].replace(/_/g, ' ')
          : `${vTel.realm.toUpperCase()} REALM · ${vTel.energyPct}% EN`,
        vTel.awakened ? 'critical' : 'warn',
        true
      );
    }

    const all = this.fortyCreatures.getAllCreatures();
    for (let i = 0; i < all.length; i++) {
      const c = all[i];
      const zone = c.currentZone;
      const zoneLabel =
        zone === 'deep_lake'
          ? 'Deep Lake'
          : zone === 'primary_reservoir'
          ? 'Primary Reservoir'
          : 'Secondary Reservoir';
      const waterY =
        zone === 'deep_lake'
          ? deepLakeWaterY
          : zone === 'primary_reservoir'
          ? this.world.upperWaterMesh.position.y
          : this.world.secondaryWaterMesh.position.y;
      const depthM = Math.max(4, Math.round((waterY - c.pos.y) * 4.5));
      const sev: 'info' | 'warn' | 'critical' =
        c.alertLevel >= 0.7 ? 'critical' : c.alertLevel >= 0.4 ? 'warn' : 'info';
      const alertText =
        c.alertLevel >= 0.72
          ? `ALERT ${Math.round(c.alertLevel * 100)}%`
          : c.conduitTransit
          ? 'CONDUIT TRANSIT'
          : null;
      pushBlip(
        `creature-${c.spec.id}`,
        `${c.spec.displayName} (${c.spec.lengthMeters}m)`,
        zoneLabel,
        c.pos,
        depthM,
        c.behaviorState.replace(/_/g, ' '),
        alertText,
        sev,
        false
      );
    }

    const sevRank: Record<'critical' | 'warn' | 'info', number> = { critical: 0, warn: 1, info: 2 };
    this.visionBlipsScratch.sort((a, b) => {
      if (Boolean(a.isSovereign) !== Boolean(b.isSovereign)) return a.isSovereign ? -1 : 1;
      if (a.severity !== b.severity) {
        return sevRank[a.severity] - sevRank[b.severity];
      }
      return a.distanceM - b.distanceM;
    });
    if (this.visionBlipsScratch.length > 16) {
      this.visionBlipsScratch.length = 16;
    }
  }

  private emitTelemetry(): void {
    const snap = this.buildTelemetrySnapshot();
    this.latestTelemetry = snap;
    this.onTelemetry(snap);
  }

  public triggerVoraxisAbility(abilityId: VoraxisAbilityId): boolean {
    const ok = this.voraxis.triggerAbility(abilityId);
    if (ok) {
      if (abilityId === 'SEISMIC_ROAR') this.sound.playVoraxisSoundEvent('seismic_roar');
      else if (abilityId === 'PREDATOR_SONAR') this.sound.playVoraxisSoundEvent('predator_sonar');
      else if (abilityId === 'CATACLYSM_PULSE') this.sound.playVoraxisSoundEvent('cataclysm_pulse');
      else if (abilityId === 'STORM_WINGS' || abilityId === 'THERMAL_FLIGHT') this.sound.playVoraxisSoundEvent('storm_wings');
      else if (abilityId === 'NULL_CORE_SHIELD') this.sound.playVoraxisSoundEvent('null_shield');
      else if (abilityId === 'HYDROKINETIC_SURGE' || abilityId === 'ABYSSAL_PRESSURE_CONTROL') this.sound.playVoraxisSoundEvent('hydro_surge');
      else this.sound.playVoraxisSoundEvent('titan_strike');
      this.seismicShake = Math.max(this.seismicShake, abilityId === 'CATACLYSM_PULSE' ? 0.9 : 0.42);
      this.showAlert(`VORAXIS ACTIVATED: ${abilityId.replace(/_/g, ' ')}`);
      this.emitTelemetry();
    }
    return ok;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.mpClient?.dispose();
    this.grappleLine?.geometry.dispose();
    (this.grappleLine?.material as THREE.Material)?.dispose();
    this.grappleHookMesh?.geometry.dispose();
    (this.grappleHookMesh?.material as THREE.Material)?.dispose();
    this.heliWinchLine?.geometry.dispose();
    (this.heliWinchLine?.material as THREE.Material)?.dispose();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
    this.disposeCharacterRig(this.playerRig);
    if (this.fpWeaponGroup) {
      this.fpWeaponGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt?.dispose());
          else m.material?.dispose();
        }
      });
    }

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.sound.dispose();
    this.underwaterEco.dispose();
    this.primaryEco.dispose();
    this.primaryHazardDirector.dispose();
    this.secondaryEco.dispose();
    this.oceanEco.dispose();
    this.fortyCreatures.dispose();
    this.tiamatPrime.dispose();
    this.aetherChernobog.dispose();
    this.voraxis.dispose();
    this.world.deepLake.dispose();
    this.world.vortarixIsland.dispose();
    this.world.hadalCavern.dispose();
    this.world.primordialExpanse.dispose();
    this.texLib.dispose();
    this.monitors.dispose();
    this.boltCoreGeo.dispose();
    this.boltTrailGeo.dispose();
    this.rocketBodyGeo.dispose();
    this.rocketFinGeo.dispose();
    this.playerBoltMat.dispose();
    this.playerTrailMat.dispose();
    this.securityBoltMat.dispose();
    this.securityTrailMat.dispose();
    this.rocketMat.dispose();
    this.rocketFinMat.dispose();
    if (this.splashInst) {
      this.splashInst.geometry.dispose();
      (this.splashInst.material as THREE.Material).dispose();
    }
    if (this.casingInst) {
      this.casingInst.geometry.dispose();
      (this.casingInst.material as THREE.Material).dispose();
    }
    if (this.sparkInst) {
      this.sparkInst.geometry.dispose();
      (this.sparkInst.material as THREE.Material).dispose();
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
