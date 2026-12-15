import * as THREE from 'three';
import { TextureLibrary, MonitorScreenRenderer } from './textures';
import { createOutboardBoat, createVehicle } from './entities';
import { buildWorldExpansion, WorldExpansionRefs } from './worldExpansion';
import {
  buildFacilitiesAndFleet,
  FacilitiesAndFleetRefs,
} from './worldFacilitiesAndFleet';
import {
  buildOutpostAndSpecialProps,
  OutpostAndPropsRefs,
} from './worldOutpostAndProps';
import {
  buildInteriorWing,
  InteriorWingRefs,
} from './worldInteriorWing';
import { InteractPrompt } from './types';
import {
  applyRealisticSurfaceWeathering,
  buildTaperedWaterEjectionGeo,
  createDamBreakWaveMaterial,
  createFractureLeakJetMaterial,
  createHologramEnergyMaterial,
  createPipeFlowMaterial,
  createSpillwayNappeMaterial,
  createTurbineBoilRingMaterial,
  createTurbineEjectionMaterial,
  DamBreakWaveUniforms,
  FractureLeakUniforms,
  PipeFlowUniforms,
  SurfaceWeatheringUniforms,
  TurbineJetUniforms,
} from './materials';
import {
  buildMorningGlorySpillway,
  LAKE_MORNING_GLORY_CENTER_X,
  LAKE_MORNING_GLORY_CENTER_Z,
  MORNING_GLORY_CENTER_X,
  MORNING_GLORY_CENTER_Z,
  MorningGlorySpillwayRefs,
} from './morningGlorySpillway';
import {
  buildCompositeDamFeatures,
  CompositeDamFeatureRefs,
} from './compositeDamFeatures';
import {
  buildLargeDamWaterSystem,
  LargeDamWaterSystemRefs,
} from './largeDamWaterSystem';
import {
  getOceanHabitatAt,
  getOceanSeabedHeight,
  OCEAN_COASTAL_BARRIER_Z_MIN,
  OCEAN_Z_MIN,
} from './oceanEcosystem';
import {
  buildDeepLakeExpansion,
  DEEP_LAKE_BOUNDS,
  DeepLakeExpansionRefs,
  getDeepLakeBedHeight,
  getDeepLakeVerticalTier,
  getSubterraneanFloorAndBounds,
} from './deepLakeExpansion';
import {
  buildHadalCavernExpansion,
  HadalCavernExpansionRefs,
} from './hadalCavernExpansion';
import {
  buildVortarixIsland,
  isInsideVortarixCave,
  VORTARIX_CAVE_BOUNDS,
  VORTARIX_ISLAND_BOUNDS,
  VORTARIX_JETTY_POS,
  VORTARIX_SUMMIT_POS,
  VortarixIslandRefs,
} from './vortarixIsland';
import {
  buildPrimordialExpanse,
  PrimordialExpanseRefs,
} from './primordialExpanse';
import { DamFacilitiesBundle } from './facilityRegistry';
import { buildPrimarySpillwayGatesAndDualGalleries } from './galleriesAndPrimaryGates';
import { buildFacilitiesPartA } from './facilityBuildersA';
import { buildFacilitiesPartB } from './facilityBuildersB';
import { buildEmergencyEvacuationCenter, EvacCenterRefs } from './evacuationCenter';

export interface FloorZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  name: string;
}

export interface WallBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface RampZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  startY: number;
  endY: number;
  name: string;
}

export interface InteractiveZone {
  id: string;
  label: string;
  actionText: string;
  type: InteractPrompt['type'];
  targetIndex?: number;
  extraId?: string;
  position: THREE.Vector3;
  radius: number;
}

export interface ProceduralFractureVisual {
  group: THREE.Group;
  crackMesh: THREE.Mesh;
  crackMat: THREE.MeshBasicMaterial;
  leakJetMesh: THREE.Mesh;
  leakUniforms: FractureLeakUniforms;
}

export interface TurbineVisual {
  id: number;
  blades: THREE.Group;
  coreLight?: THREE.PointLight;
  coreMesh: THREE.Mesh;
  coreSprite: THREE.Sprite;
  smokePos: THREE.Vector3;
}

export interface TurretVisual {
  id: string;
  head: THREE.Group;
  muzzleFlash: THREE.Mesh;
  position: THREE.Vector3;
}

export interface SpecialDoor {
  id: string;
  label: string;
  mesh: THREE.Group;
  closedPos: THREE.Vector3;
  openPos: THREE.Vector3;
  isOpen: boolean;
  wallBox: WallBox;
  closedBounds: WallBox;
  statusMat?: THREE.MeshBasicMaterial;
}

export interface BreachDebrisChunk {
  mesh: THREE.Mesh;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  delay: number;
  splashed: boolean;
  settled: boolean;
}

export interface DamWorld {
  floors: FloorZone[];
  ramps: RampZone[];
  walls: WallBox[];
  interactives: InteractiveZone[];
  specialDoors: SpecialDoor[];
  turbines: TurbineVisual[];
  turrets: TurretVisual[];
  alarmBeacons: THREE.Group[];
  alarmLights: THREE.PointLight[];
  breachGroup: THREE.Group;
  breachSpray: THREE.Mesh;
  boats: THREE.Group[];
  evacBoats: Array<{
    group: THREE.Group;
    timerCanvas: HTMLCanvasElement;
    timerTex: THREE.CanvasTexture;
    beacon: THREE.Mesh;
  }>;
  turbineJets: THREE.Group[];
  turbineJetUniforms: TurbineJetUniforms[][];
  secondaryBoilRings: THREE.Mesh[];
  secondaryWakeFans: THREE.Mesh[];
  secondaryNozzleMistSprites: THREE.Sprite[];
  waterfallBoilRings: THREE.Mesh[];
  waterfallBoilUniforms: TurbineJetUniforms[];
  dischargeLight: THREE.PointLight;
  penstockFlowUniforms: PipeFlowUniforms[];
  pipeHallFlowUniforms: PipeFlowUniforms[];
  craneGroup: THREE.Group;
  craneHook: THREE.Group;
  waterMesh: THREE.Mesh;
  upperWaterMesh: THREE.Mesh;
  secondaryWaterMesh: THREE.Mesh;
  damCenterBreakGroup: THREE.Group;
  damCenterWallBox: WallBox;
  damCenterParapetWallBoxes: WallBox[];
  damWallCenter: THREE.Mesh;
  damWallCrestCenter: THREE.Mesh;
  damTitlePlane: THREE.Mesh;
  bigHoleGroup: THREE.Group;
  tidalWaveMesh: THREE.Mesh;
  breakWaveUniforms: DamBreakWaveUniforms[];
  breachDebrisPool: BreachDebrisChunk[];
  breachMistSprites: THREE.Sprite[];
  waveCrestSprites: THREE.Sprite[];
  valleyMistSprites: THREE.Sprite[];
  proceduralFractures: ProceduralFractureVisual[];
  puddleGroup: THREE.Group;
  mistSprites: THREE.Sprite[];
  waterfalls: THREE.Mesh[];
  radarDish: THREE.Group;
  damCracks: THREE.Mesh[];
  crimsonSpillMats: THREE.MeshBasicMaterial[];
  weatherUniforms: SurfaceWeatheringUniforms;
  damMaterials: {
    damConcrete: THREE.MeshStandardMaterial;
    cleanConcrete: THREE.MeshStandardMaterial;
    road: THREE.MeshStandardMaterial;
    steel: THREE.MeshStandardMaterial;
    terrain: THREE.MeshStandardMaterial;
    floorTile: THREE.MeshStandardMaterial;
  };
  turbineXs: number[];
  expansion: WorldExpansionRefs;
  facilities: FacilitiesAndFleetRefs;
  outpost: OutpostAndPropsRefs;
  interiorWing: InteriorWingRefs;
  morningGlory: MorningGlorySpillwayRefs;
  compositeDam: CompositeDamFeatureRefs;
  largeDamWater: LargeDamWaterSystemRefs;
  deepLake: DeepLakeExpansionRefs;
  hadalCavern: HadalCavernExpansionRefs;
  primordialExpanse: PrimordialExpanseRefs;
  vortarixIsland: VortarixIslandRefs;
  facilitiesBundle: DamFacilitiesBundle;
  evacCenter: EvacCenterRefs;
  hologramMaterials: THREE.ShaderMaterial[];
  getLocationName: (x: number, y: number, z: number) => string;
  getGroundHeight: (x: number, y: number, z: number) => number;
  getTerrainHeight: (x: number, z: number) => number;
}

export function buildDamWorld(
  scene: THREE.Scene,
  tex: TextureLibrary,
  monitors: MonitorScreenRenderer,
  waterMaterial: THREE.Material,
  puddleMaterial: THREE.Material
): DamWorld {
  const floors: FloorZone[] = [];
  const ramps: RampZone[] = [];
  const walls: WallBox[] = [];
  const interactives: InteractiveZone[] = [];
  const specialDoors: SpecialDoor[] = [];
  const turbines: TurbineVisual[] = [];
  const turrets: TurretVisual[] = [];
  const alarmBeacons: THREE.Group[] = [];
  const alarmLights: THREE.PointLight[] = [];
  const boats: THREE.Group[] = [];

  // Shared additive glow sprite texture (zero-overhead replacement for per-lamp PointLights)
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 64;
  glowCanvas.height = 64;
  const gCtx = glowCanvas.getContext('2d')!;
  const grad = gCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  const lampGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const hologramMaterials: THREE.ShaderMaterial[] = [];
  const { material: holoBarrierMat } = createHologramEnergyMaterial(0x00f0ff, 0.44);
  hologramMaterials.push(holoBarrierMat);

  const weatherUniforms: SurfaceWeatheringUniforms = {
    uRainWetness: { value: 0.7 },
    uWaterLineY: { value: 0.0 },
    uUpperWaterY: { value: 58.0 },
    uTime: { value: 0.0 },
    uSpillwayCutaway: { value: 0.0 },
  };

  // Shared PBR Materials (physically calibrated normals, reflections, and world-space moisture/weathering)
  const damConcreteMat = new THREE.MeshStandardMaterial({
    map: tex.concreteDam.map,
    normalMap: tex.concreteDam.normalMap,
    normalScale: new THREE.Vector2(1.55, 1.55),
    roughnessMap: tex.concreteDam.roughnessMap,
    roughness: 0.88,
    metalness: 0.06,
    envMapIntensity: 0.95,
  });
  applyRealisticSurfaceWeathering(damConcreteMat, weatherUniforms, 'concrete');

  const cleanConcreteMat = new THREE.MeshStandardMaterial({
    map: tex.concreteClean.map,
    normalMap: tex.concreteClean.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: tex.concreteClean.roughnessMap,
    roughness: 0.74,
    metalness: 0.06,
    envMapIntensity: 0.95,
  });
  applyRealisticSurfaceWeathering(cleanConcreteMat, weatherUniforms, 'concrete');

  const steelMat = new THREE.MeshStandardMaterial({
    map: tex.brushedMetal.map,
    normalMap: tex.brushedMetal.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: tex.brushedMetal.roughnessMap,
    roughness: 0.3,
    metalness: 0.9,
    envMapIntensity: 1.45,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    normalMap: tex.brushedMetal.normalMap,
    roughness: 0.36,
    metalness: 0.86,
    envMapIntensity: 1.35,
  });

  const roadMat = new THREE.MeshStandardMaterial({
    map: tex.asphaltRoad.map,
    normalMap: tex.asphaltRoad.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: tex.asphaltRoad.roughnessMap,
    roughness: 0.7,
    metalness: 0.1,
    envMapIntensity: 1.05,
  });
  applyRealisticSurfaceWeathering(roadMat, weatherUniforms, 'road');

  const floorTileMat = new THREE.MeshStandardMaterial({
    map: tex.floorTile.map,
    normalMap: tex.floorTile.normalMap,
    roughnessMap: tex.floorTile.roughnessMap,
    roughness: 0.5,
    metalness: 0.12,
    envMapIntensity: 1.0,
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    map: tex.ceilingGrid.map,
    normalMap: tex.ceilingGrid.normalMap,
    roughness: 0.85,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.woodPlank.map,
    normalMap: tex.woodPlank.normalMap,
    roughnessMap: tex.woodPlank.roughnessMap,
    roughness: 0.65,
    metalness: 0.04,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.06,
    metalness: 0.12,
    transparent: true,
    opacity: 0.34,
    clearcoat: 1.0,
    envMapIntensity: 1.5,
    depthWrite: false,
  });

  const orangePipeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.32,
    metalness: 0.55,
  });

  const redTrussMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.45,
    metalness: 0.65,
  });

  const ironGrateMat = new THREE.MeshStandardMaterial({
    map: tex.ironGrate.map,
    normalMap: tex.ironGrate.normalMap,
    roughness: 0.55,
    metalness: 0.78,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
  });

  const rustIronMat = new THREE.MeshStandardMaterial({
    color: 0x6b3a24,
    roughness: 0.78,
    metalness: 0.55,
  });

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide = false,
    shadow = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    scene.add(m);
    if (collide) {
      walls.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return m;
  };

  // =========================================================
  // 1. SECONDARY RESERVOIR, GIANT DOWNSTREAM WATER BODIES & ALPINE MOUNTAINS
  // =========================================================
  const waterGeo = new THREE.PlaneGeometry(360, 225, 84, 52);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMaterial);
  waterMesh.position.set(-10, 0, 317.5);
  waterMesh.receiveShadow = true;
  waterMesh.renderOrder = 2;
  scene.add(waterMesh);

  // Primary Reservoir AFTER the Primary Dam and BEFORE the Secondary Dam (Z = -245..-46.1, flush against upstream dam batter)
  const upperWaterGeo = new THREE.PlaneGeometry(250, 198.9, 56, 44);
  upperWaterGeo.rotateX(-Math.PI / 2);
  const upperWaterMesh = new THREE.Mesh(upperWaterGeo, waterMaterial);
  upperWaterMesh.position.set(-10, 58, -145.55);
  upperWaterMesh.receiveShadow = true;
  upperWaterMesh.renderOrder = 2;
  scene.add(upperWaterMesh);

  // Shared Ridged-Multifractal Alpine Canyon Terrain Evaluator (used for terrain, boulders & grounded trees!)
  const ridgedFbm = (x: number, z: number): number => {
    const r1 = 1.0 - Math.abs(Math.sin(x * 0.032 + Math.cos(z * 0.028) * 1.4));
    const r2 = 1.0 - Math.abs(Math.sin(x * 0.078 - z * 0.064 + 1.2));
    const r3 = Math.sin(x * 0.17 + z * 0.14) * 0.5 + 0.5;
    return r1 * r1 * 22.0 + r2 * r2 * 9.5 + r3 * 3.8;
  };

  // Secondary Reservoir AFTER the Secondary Dam (X = -130..+12, Z = -5.8..+205):
  // stays flush against the powerhouse tailrace apron and 100% clear of the East Plaza,
  // Cryo-Medical, Treatment Plant, Operator Wing, and Special Unit foundations.
  const secondaryWaterGeo = new THREE.PlaneGeometry(142, 210.8, 44, 56);
  secondaryWaterGeo.rotateX(-Math.PI / 2);
  const secondaryWaterMesh = new THREE.Mesh(secondaryWaterGeo, waterMaterial);
  secondaryWaterMesh.position.set(-59, 0, 99.6);
  secondaryWaterMesh.receiveShadow = true;
  secondaryWaterMesh.renderOrder = 2;
  scene.add(secondaryWaterMesh);

  // Giant downstream water bodies begin beyond the secondary reservoir outlet channel.
  // The main water mesh already occupies this downstream segment; the secondary surface
  // meets it edge-to-edge at Z=205 for a continuous waterway.

  const getTerrainHeight = (worldX: number, worldZ: number): number => {
    const vx = worldX;
    const vz = worldZ - 20;
    const inDownstreamBasin = vx > -115 && vx < 95 && worldZ > -34 && worldZ < 205;
    const inGiantWaterBody = vx > -180 && vx < 160 && worldZ >= 205 && worldZ < 430;
    const inPrimaryReservoir = vx > -122 && vx < 102 && worldZ < -43 && worldZ > -245;
    const inTunnelAndWatchtower = vx > 34 && vx < 78 && worldZ >= 125 && worldZ <= 275;
    const inLake =
      vx > DEEP_LAKE_BOUNDS.minX &&
      vx < DEEP_LAKE_BOUNDS.maxX &&
      worldZ <= DEEP_LAKE_BOUNDS.maxZ &&
      worldZ >= DEEP_LAKE_BOUNDS.minZ;
    const inConnectingGorge = vx > -170 && vx < 150 && worldZ <= -242 && worldZ > -422;

    let h: number;
    if (worldZ >= 430) {
      return getOceanSeabedHeight(worldX, worldZ);
    }
    if (inLake) {
      h = getDeepLakeBedHeight(vx, worldZ);
    } else if (inConnectingGorge) {
      // Broad, deeper outlet gorge below the colossal Primary Dam, descending toward
      // the Primary Reservoir and leaving the existing bridge/support routes intact.
      const gorgeT = THREE.MathUtils.clamp((worldZ - -415) / 172, 0, 1);
      const bedY = THREE.MathUtils.lerp(42, 44, gorgeT);
      const sideBank = Math.max(0, (Math.abs(vx + 12) - 116) / 34);
      h = bedY + sideBank * sideBank * 18;
    } else if (inPrimaryReservoir) {
      // Deep central basin (Y ~ 9..16m), geological trench & submerged valley relief inside Primary Reservoir
      const edgeDist = Math.min(vx - -122, 102 - vx, worldZ - -245, -43 - worldZ);
      const bank = THREE.MathUtils.clamp(1.0 - edgeDist / 22.0, 0, 1);
      const centerDist = Math.hypot((vx + 10) * 0.85, worldZ + 144);
      const trenchDepth = THREE.MathUtils.clamp(1.0 - centerDist / 76.0, 0, 1);
      const valleyRidge = Math.sin(vx * 0.08) * Math.cos(worldZ * 0.07) * 3.8;
      h = 26 - trenchDepth * 16.5 + valleyRidge * (1 - bank * 0.7) + bank * bank * 18;
    } else if (inGiantWaterBody) {
      const oceanBank = Math.max(0, (Math.abs(vx + 12) - 126) / 38);
      h = -7 + oceanBank * oceanBank * 18;
    } else if (inDownstreamBasin || inTunnelAndWatchtower) {
      if (inDownstreamBasin && vx > 25 && worldZ > 22 && worldZ < 98) {
        h = 1.5;
      } else if (worldZ > 175) {
        const riverBank = Math.max(0, (Math.abs(vx + 12) - 42) / 38);
        h = -5 + riverBank * riverBank * 16;
      } else {
        h = -6;
      }
    } else {
      const canyonDist = Math.max(0, Math.abs(vx + 10) - 88);
      const sideLift = Math.pow(canyonDist, 1.04) * 0.92;
      const catchmentNorthLift = worldZ < -1060 ? Math.pow(-1060 - worldZ, 1.08) * 1.15 : 0;
      const ridge = ridgedFbm(vx, vz) - 8.5;
      h = Math.max(-2.5, sideLift + catchmentNorthLift + ridge * (0.45 + Math.min(1, canyonDist / 45) * 0.65));

      if (worldZ <= -242 && worldZ >= -1085) {
        const northBase = worldZ < -422 ? 96 : THREE.MathUtils.lerp(48, 86, THREE.MathUtils.clamp((-242 - worldZ) / 180, 0, 1));
        h = Math.max(northBase, sideLift + northBase + ridge * 0.65);
      } else if (worldZ < -40 && worldZ > -242) {
        h = Math.max(38, sideLift + 36 + ridge * 0.62);
      }
      if (vx > 20 && vx < 115 && worldZ > -420 && worldZ < 145) {
        const roadMax = worldZ < -32
          ? THREE.MathUtils.lerp(7.45, 86.2, THREE.MathUtils.clamp((-32 - worldZ) / 375, 0, 1))
          : 7.45;
        h = Math.min(h, roadMax);
      }
    }

    // Bench terrain cleanly beneath all dry structural decks, access yards, ramps, crests & tunnels
    if (vx >= -160 && vx <= 144 && worldZ >= -427 && worldZ <= -409) {
      h = Math.min(h, 101.2);
    }
    if (vx >= 18 && vx <= 70 && worldZ >= -428 && worldZ <= -392) {
      h = Math.min(h, 86.0);
    }
    if (vx >= 58 && vx <= 71 && worldZ >= -405 && worldZ <= -30) {
      const hwyMax = THREE.MathUtils.lerp(7.2, 86.6, THREE.MathUtils.clamp((-32 - worldZ) / 370, 0, 1));
      h = Math.min(h, hwyMax);
    }
    if (vx >= -126 && vx <= -117 && worldZ >= -31 && worldZ <= -16) {
      h = Math.min(h, 26.8);
    }
    if (vx >= -119 && vx <= -109 && worldZ >= -28 && worldZ <= -20) {
      h = Math.min(h, 11.2);
    }
    if (vx >= 16 && vx <= 116 && worldZ >= -34 && worldZ <= 96) {
      h = Math.min(h, 7.45);
    }
    if (vx >= 42 && vx <= 70 && worldZ >= 136 && worldZ <= 218) {
      h = Math.min(h, 0.4);
    }

    // Carve clean collision-free beds for West Auxiliary Spillway & East Spillway/Earthen/Intake wings (preserving -128..116!)
    if (vx >= -158 && vx <= -129 && worldZ >= -68 && worldZ <= 36) {
      const auxT = THREE.MathUtils.clamp((worldZ - -54) / 80, 0, 1);
      const auxBed = worldZ < -54 ? 54.0 : THREE.MathUtils.lerp(58.5, -2.5, auxT);
      h = Math.min(h, auxBed);
    }
    if (vx >= 102 && vx <= 234 && worldZ > -245 && worldZ < -43) {
      const eastBank = THREE.MathUtils.clamp((vx - 216) / 18, 0, 1);
      const resEdge = THREE.MathUtils.clamp((-43 - worldZ) / 14, 0, 1);
      h = Math.min(h, THREE.MathUtils.lerp(44, 28, resEdge) + eastBank * eastBank * 18);
    }
    if (vx >= 118 && vx <= 160 && worldZ >= -34 && worldZ < 205) {
      const spT = THREE.MathUtils.clamp((worldZ - -34) / 44, 0, 1);
      h = Math.min(h, worldZ >= 10 ? -5.5 : THREE.MathUtils.lerp(46.0, -5.5, spT));
    }
    if (vx >= 160 && vx <= 230 && worldZ >= -32 && worldZ < 105) {
      const cT = THREE.MathUtils.clamp((worldZ - -14) / 112, 0, 1);
      const conduitBench = worldZ < -14 ? 14.0 : THREE.MathUtils.lerp(13.2, -4.5, cT);
      h = Math.min(h, conduitBench);
    }
    return h;
  };

  // High-Resolution Sculpted Two-Dam Alpine Valley Terrain (184 x 224 grid covering Z = -1110..+410)
  const terrainGeo = new THREE.PlaneGeometry(980, 1520, 184, 224);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, getTerrainHeight(vx, vz - 350));
  }
  terrainGeo.computeVertexNormals();
  const normAttr = terrainGeo.attributes.normal;
  const colors = new Float32Array(posAttr.count * 3);
  const cShoreSlate = new THREE.Color(0x28323c);
  const cLoam = new THREE.Color(0x2c4625);
  const cAlpineRock = new THREE.Color(0x525760);
  const cGraniteCliff = new THREE.Color(0x3a3f47);
  const cSnow = new THREE.Color(0xf1f7ff);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const h = posAttr.getY(i);
    const ny = normAttr.getY(i);
    const slope = 1.0 - THREE.MathUtils.clamp(ny, 0, 1);

    if (h < 2.8) {
      tmpColor.copy(cShoreSlate);
    } else if (h > 64 && slope < 0.44) {
      const snowBlend = THREE.MathUtils.clamp((h - 64) / 28, 0, 1) * (1.0 - slope * 1.35);
      tmpColor.copy(cAlpineRock).lerp(cSnow, THREE.MathUtils.clamp(snowBlend, 0, 1));
    } else {
      const vegFactor = THREE.MathUtils.clamp(1.0 - slope * 2.4, 0, 1) * (1.0 - THREE.MathUtils.clamp((h - 14) / 30, 0, 1));
      tmpColor.copy(slope > 0.35 ? cGraniteCliff : cAlpineRock).lerp(cLoam, vegFactor * 0.85);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: tex.rockCliff.map,
    normalMap: tex.rockCliff.normalMap,
    normalScale: new THREE.Vector2(2.15, 2.15),
    roughnessMap: tex.rockCliff.roughnessMap,
    roughness: 0.88,
    metalness: 0.05,
    envMapIntensity: 0.85,
  });
  applyRealisticSurfaceWeathering(terrainMat, weatherUniforms, 'terrain');
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.position.set(0, 0, -350);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  const deepLake = buildDeepLakeExpansion(scene, getTerrainHeight);
  const vortarixIsland = buildVortarixIsland(scene, tex, floors, ramps, walls, interactives);
  const hadalCavern = buildHadalCavernExpansion(scene);
  const primordialExpanse = buildPrimordialExpanse(scene);

  // 2 Cascading Northern Mountain Waterfalls feeding the Lake (shader-driven fluid chutes)
  const waterfalls: THREE.Mesh[] = [];
  const waterfallBoilRings: THREE.Mesh[] = [];
  const waterfallBoilUniforms: TurbineJetUniforms[] = [];
  const breakWaveUniforms: DamBreakWaveUniforms[] = [];
  const wfNappe = createSpillwayNappeMaterial(false);
  breakWaveUniforms.push(wfNappe.uniforms);

  for (const [wx, wy, wz, wWidth, wHeight] of [
    [-72, 76, -240, 13, 60],
    [44, 78, -240, 15, 64],
  ] as Array<[number, number, number, number, number]>) {
    const wfGeo = new THREE.PlaneGeometry(wWidth, wHeight, 10, 18);
    const wfPos = wfGeo.attributes.position;
    for (let k = 0; k < wfPos.count; k++) {
      const lx = wfPos.getX(k);
      const ly = wfPos.getY(k);
      const downT = 0.5 - ly / wHeight;
      wfPos.setZ(k, downT * downT * 7.5 + Math.cos((lx / wWidth) * Math.PI) * 1.4);
    }
    wfGeo.computeVertexNormals();
    const wf = new THREE.Mesh(wfGeo, wfNappe.material);
    wf.position.set(wx, wy, wz);
    scene.add(wf);
    waterfalls.push(wf);

    const wfBoil = createTurbineBoilRingMaterial('secondary');
    waterfallBoilUniforms.push(wfBoil.uniforms);
    const wfBoilGeo = new THREE.PlaneGeometry(wWidth * 1.9, wWidth * 1.9);
    wfBoilGeo.rotateX(-Math.PI / 2);
    const wfBoilMesh = new THREE.Mesh(wfBoilGeo, wfBoil.material);
    wfBoilMesh.position.set(wx, 58.14, wz + 8);
    wfBoilMesh.renderOrder = 3;
    scene.add(wfBoilMesh);
    waterfallBoilRings.push(wfBoilMesh);
  }

  // =========================================================
  // 2. MONUMENTAL BATTERED ARCH-GRAVITY DAM WALL + PENSTOCKS + INTAKE TOWERS
  // =========================================================
  const damCenterBreakGroup = new THREE.Group();
  const damCenterParapetWallBoxes: WallBox[] = [];
  const extraLadders: Array<{ id: string; x: number; z: number; minY: number; maxY: number; radius: number }> = [];
  scene.add(damCenterBreakGroup);

  const addBreakBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    shadow = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    damCenterBreakGroup.add(m);
    return m;
  };

  // Sculpted Battered Gravity-Dam Monolith Profile (vertical rear at Z=-32 below Y=22 so Powerhouse & Control Room stay clear,
  // tapering upstream to Z=-51 at foundation and upper face haunch Y=22..70)
  const buildDamMonolith = (
    width: number,
    centerX: number,
    collide: boolean,
    parent: THREE.Object3D = scene
  ): { mesh: THREE.Mesh; wallBox: WallBox | null } => {
    const shape = new THREE.Shape();
    shape.moveTo(-13.0, 0);
    shape.lineTo(6.0, 0);
    shape.lineTo(6.0, 22.0);
    shape.lineTo(8.2, 24.0);
    shape.lineTo(6.0, 67.8);
    shape.lineTo(-6.0, 67.8);
    shape.lineTo(-13.0, 0);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: false,
      steps: 1,
    });
    geo.translate(0, 0, -width / 2);
    geo.rotateY(-Math.PI / 2);
    geo.computeVertexNormals();
    const uvAttr = geo.attributes.uv;
    for (let u = 0; u < uvAttr.count; u++) {
      uvAttr.setXY(u, uvAttr.getX(u) * 0.14, uvAttr.getY(u) * 0.14);
    }

    const mesh = new THREE.Mesh(geo, damConcreteMat);
    mesh.position.set(centerX, 0, -38);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    let wallBox: WallBox | null = null;
    if (collide) {
      wallBox = {
        minX: centerX - width / 2,
        maxX: centerX + width / 2,
        minY: 0,
        maxY: 67.8,
        minZ: -44,
        maxZ: -32,
      };
      walls.push(wallBox);
    }
    return { mesh, wallBox };
  };

  // Left & Right permanent battered monoliths + Center 32m section (X: -28..+4) that blasts into a VERY BIG HOLE
  buildDamMonolith(102, -79, true);
  const centerMonolith = buildDamMonolith(32, -12, true, damCenterBreakGroup);
  const damWallCenter = centerMonolith.mesh;
  const damCenterWallBox: WallBox = centerMonolith.wallBox!;
  // East monolith (X=4..110): keep visual shell intact and split WallBoxes around Internal Drainage (Y=8..12.2) & Inspection (Y=16..20.4) Galleries (X=36..102)
  buildDamMonolith(106, 57, false);
  walls.push(
    { minX: 4, maxX: 36, minY: 0, maxY: 67.8, minZ: -44, maxZ: -32 },
    { minX: 102, maxX: 110, minY: 0, maxY: 67.8, minZ: -44, maxZ: -32 },
    { minX: 36, maxX: 102, minY: 0, maxY: 7.95, minZ: -44, maxZ: -32 },
    { minX: 36, maxX: 102, minY: 8.0, maxY: 67.8, minZ: -44, maxZ: -40.2 },
    { minX: 36, maxX: 47.5, minY: 12.2, maxY: 15.95, minZ: -40.2, maxZ: -35.8 },
    { minX: 58.0, maxX: 102, minY: 12.2, maxY: 15.95, minZ: -40.2, maxZ: -35.8 },
    { minX: 36, maxX: 102, minY: 20.4, maxY: 67.8, minZ: -40.2, maxZ: -35.8 },
    { minX: 36, maxX: 37.5, minY: 8.0, maxY: 67.8, minZ: -35.8, maxZ: -32 },
    { minX: 41.5, maxX: 102, minY: 8.0, maxY: 67.8, minZ: -35.8, maxZ: -32 },
    { minX: 37.5, maxX: 41.5, minY: 12.2, maxY: 15.95, minZ: -35.8, maxZ: -32 },
    { minX: 37.5, maxX: 41.5, minY: 20.2, maxY: 67.8, minZ: -35.8, maxZ: -32 }
  );

  // Darkened Wet Concrete Waterline Band mounted flush along the sloped upstream reservoir face
  const wetWaterlineMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.25, metalness: 0.12 });
  const wetSlopeAngle = Math.atan2(7.0, 67.8);
  for (const [ww, wx, parent] of [
    [102, -79, scene],
    [106, 57, scene],
    [32, -12, damCenterBreakGroup],
  ] as Array<[number, number, THREE.Object3D]>) {
    const wwMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, 16, 0.18), wetWaterlineMat);
    wwMesh.position.set(wx, 56, -45.32);
    wwMesh.rotation.x = wetSlopeAngle;
    parent.add(wwMesh);
  }

  // 8 Sculpted Sloped Concrete Buttress Ribs flush on rear face and clear of staircases (Z=-25.6..-22.4)
  const emFinMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const ribSpecs: Array<[number, number]> = [
    [-102, 12.0],
    [-68, 22.0],
    [-44, 22.6],
    [-18, 18.6],
    [8, 18.6],
    [34, 8.0],
    [62, 8.0],
    [86, 8.0],
  ];
  for (const [bx, baseY] of ribSpecs) {
    const ribParent = bx > -28 && bx < 4 ? damCenterBreakGroup : scene;
    const ribShape = new THREE.Shape();
    const backStartX = baseY <= 22.0 ? 0.0 : baseY <= 24.0 ? (baseY - 22.0) * 1.1 : 2.2 * ((67.8 - baseY) / 43.8);
    ribShape.moveTo(backStartX, baseY);
    ribShape.lineTo(6.2, baseY);
    ribShape.lineTo(2.4, 67.8);
    ribShape.lineTo(0.0, 67.8);
    if (baseY < 24.0) {
      ribShape.lineTo(2.2, 24.0);
    }
    if (baseY < 22.0) {
      ribShape.lineTo(0.0, 22.0);
    }
    ribShape.closePath();
    const ribGeo = new THREE.ExtrudeGeometry(ribShape, { depth: 3.6, bevelEnabled: false });
    ribGeo.translate(0, 0, -1.8);
    ribGeo.rotateY(-Math.PI / 2);
    ribGeo.computeVertexNormals();
    const rUvAttr = ribGeo.attributes.uv;
    for (let u = 0; u < rUvAttr.count; u++) {
      rUvAttr.setXY(u, rUvAttr.getX(u) * 0.14, rUvAttr.getY(u) * 0.14);
    }
    const rib = new THREE.Mesh(ribGeo, cleanConcreteMat);
    rib.position.set(bx, 0, -32.0);
    rib.castShadow = true;
    rib.receiveShadow = true;
    ribParent.add(rib);

    walls.push({ minX: bx - 1.8, maxX: bx + 1.8, minY: baseY, maxY: 67.8, minZ: -31.8, maxZ: -26.2 });

    // Tapered architectural steel expansion spine aligned cleanly along the front slope
    const slopeLen = Math.hypot(6.2 - 2.4, 67.8 - baseY) - 0.8;
    const slopeAngle = Math.atan2(6.2 - 2.4, 67.8 - baseY);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.95, slopeLen, 0.7), darkSteelMat);
    spine.position.set(bx, (baseY + 67.8) * 0.5, -27.45);
    spine.rotation.x = -slopeAngle;
    ribParent.add(spine);
  }

  // Instanced Cantilever Corbel Brackets beneath Dam Crest Overhang (Y=67.6, Z=-31.5)
  const corbelGeo = new THREE.BoxGeometry(1.1, 2.6, 2.2);
  const permanentCorbelXs: number[] = [];
  for (let i = 0; i < 26; i++) {
    const cx = -120 + i * 8.8;
    if (cx > -28.5 && cx < 4.5) {
      const cMesh = new THREE.Mesh(corbelGeo, cleanConcreteMat);
      cMesh.position.set(cx, 67.4, -31.6);
      cMesh.rotation.x = 0.35;
      damCenterBreakGroup.add(cMesh);
    } else {
      permanentCorbelXs.push(cx);
    }
  }
  const corbelInst = new THREE.InstancedMesh(corbelGeo, cleanConcreteMat, permanentCorbelXs.length);
  const cDummy = new THREE.Object3D();
  for (let i = 0; i < permanentCorbelXs.length; i++) {
    cDummy.position.set(permanentCorbelXs[i], 67.4, -31.6);
    cDummy.rotation.x = 0.35;
    cDummy.updateMatrix();
    corbelInst.setMatrixAt(i, cDummy.matrix);
  }
  corbelInst.instanceMatrix.needsUpdate = true;
  scene.add(corbelInst);

  // Secondary Dam: 10 Vertical Bronze Monolith Contraction Joint Seals & Canyon Thrust Abutments
  const secBronzeMat = new THREE.MeshStandardMaterial({ color: 0x92632a, roughness: 0.38, metalness: 0.72 });
  for (const jx of [-114, -92, -56, -34, 18, 46, 74, 96]) {
    addBox(0.65, 44.0, 0.48, jx, 45.6, -31.85, cleanConcreteMat, false, false);
    addBox(0.2, 44.0, 0.56, jx, 45.6, -31.78, secBronzeMat, false, false);
  }
  // Flush west flank canyon thrust abutment joining monoliths cleanly to Aux spillway
  addBox(4.0, 68.0, 22.0, -132.0, 34.0, -37.5, damConcreteMat, true);

  // 4 Upstream Hydro Intake Gate Towers clear of battered upstream wall (Z=-54.8)
  for (const [towerIdx, ix] of [-75, -35, 15, 55].entries()) {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(ix, 0, -54.8);

    const shaftLower = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.4, 53, 8), damConcreteMat);
    shaftLower.position.y = 26.5;
    shaftLower.castShadow = true;
    towerGroup.add(shaftLower);

    // Intake Trash-Rack Grilles below waterline + Titanium Rib Collar
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 10, 8), darkSteelMat);
    grille.position.y = 58;
    towerGroup.add(grille);

    const shaftUpper = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 12.8, 8), damConcreteMat);
    shaftUpper.position.y = 69.4;
    shaftUpper.castShadow = true;
    towerGroup.add(shaftUpper);

    const statorHalo = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.2, 8, 24), emFinMat);
    statorHalo.rotation.x = Math.PI / 2;
    statorHalo.position.y = 63.2;
    towerGroup.add(statorHalo);

    // Upper Hoist Machinery Pod + Holographic Trim
    const deck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.4, 8.6), cleanConcreteMat);
    deck.position.y = 76.5;
    towerGroup.add(deck);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.2, 6.2), darkSteelMat);
    cabin.position.y = 79.8;
    towerGroup.add(cabin);
    const cabinTrim = new THREE.Mesh(new THREE.BoxGeometry(6.45, 0.24, 6.45), emFinMat);
    cabinTrim.position.y = 82.1;
    towerGroup.add(cabinTrim);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.7, 7.2), steelMat);
    roofCap.position.y = 82.8;
    towerGroup.add(roofCap);

    // Futuristic Plasma Beacon Spire
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.25, 4.5, 8), steelMat);
    spire.position.y = 85.4;
    towerGroup.add(spire);
    const avBulb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), emFinMat);
    avBulb.position.y = 87.8;
    towerGroup.add(avBulb);

    // Access Walkway Bridge connecting Intake Tower back to Dam Crest Road (Y=70.6) + Service Ladder up to Deck (Y=77.2)
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 8.8), steelMat);
    bridge.position.set(0, 70.32, 8.4);
    towerGroup.add(bridge);
    for (const rdx of [-1.45, 1.45]) {
      const bRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 8.8), darkSteelMat);
      bRail.position.set(rdx, 71.05, 8.4);
      towerGroup.add(bRail);
      walls.push({ minX: ix + rdx - 0.1, maxX: ix + rdx + 0.1, minY: 70.2, maxY: 71.7, minZ: -50.8, maxZ: -42.0 });
    }
    for (let ly = 70.7; ly <= 77.2; ly += 0.55) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), emFinMat);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, ly, 4.5);
      towerGroup.add(rung);
    }
    for (const rdx of [-0.45, 0.45]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 6.8, 0.1), darkSteelMat);
      rail.position.set(rdx, 73.9, 4.5);
      towerGroup.add(rail);
    }

    scene.add(towerGroup);

    // Walkable Floors & Solid Collisions for Intake Bridge, Upper Deck, Perimeter Rails & Cabin
    floors.push(
      { minX: ix - 1.6, maxX: ix + 1.6, minZ: -50.8, maxZ: -41.2, y: 70.6, name: `Intake Tower ${towerIdx + 1} Bridge` },
      { minX: ix - 4.3, maxX: ix + 4.3, minZ: -59.1, maxZ: -50.5, y: 77.2, name: `Intake Tower ${towerIdx + 1} Deck` }
    );
    walls.push(
      { minX: ix - 3.1, maxX: ix + 3.1, minY: 77.2, maxY: 83.2, minZ: -57.9, maxZ: -51.7 },
      { minX: ix - 4.3, maxX: ix + 4.3, minY: 77.2, maxY: 78.4, minZ: -59.2, maxZ: -59.0 },
      { minX: ix - 4.3, maxX: ix - 4.1, minY: 77.2, maxY: 78.4, minZ: -59.1, maxZ: -50.5 },
      { minX: ix + 4.1, maxX: ix + 4.3, minY: 77.2, maxY: 78.4, minZ: -59.1, maxZ: -50.5 }
    );
    extraLadders.push({
      id: `intake_tower_ladder_${towerIdx + 1}`,
      x: ix,
      z: -50.3,
      minY: 70.4,
      maxY: 77.3,
      radius: 1.9,
    });
  }

  // Yellow Floating Intake Safety Boom across the Lake (Z=-62)
  const boomMat = new THREE.MeshStandardMaterial({ map: tex.buoyStripe, roughness: 0.4 });
  for (let bx = -102; bx <= 82; bx += 6.5) {
    const bMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.2, 10), boomMat);
    bMesh.rotation.z = Math.PI / 2;
    bMesh.position.set(bx, 58.2, -62 + Math.sin((bx + 10) * 0.025) * 4.5);
    scene.add(bMesh);
  }

  // 5 Massive Internal Steel Penstock Conduits routed from Primary Reservoir intakes (Z=-47, Y=43.5)
  // down inside the dam monolith & subterranean foundation manifold (Y=4.4) directly into each Turbine back (Z=-7.8, Y=7.6),
  // staying strictly clear of Powerhouse Roof (Y=18.6), Control Room & Pipe Hall interiors.
  const penstockFlowUniforms: PipeFlowUniforms[] = [];
  for (const px of [-35, -25, -15, -5, 5]) {
    const penCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px, 43.5, -47.0),
      new THREE.Vector3(px, 26.0, -40.2),
      new THREE.Vector3(px, 12.0, -37.2),
      new THREE.Vector3(px, 4.4, -33.6),
      new THREE.Vector3(px, 4.4, -12.0),
      new THREE.Vector3(px, 7.6, -7.8),
    ]);
    const penstock = new THREE.Mesh(new THREE.TubeGeometry(penCurve, 28, 1.55, 14, false), darkSteelMat);
    penstock.castShadow = true;
    scene.add(penstock);

    // Acrylic Pressurized Flow Sight-Glass Collar at turbine inlet neck (Z=-9.8, Y=6.2)
    const pFlowMat = createPipeFlowMaterial(0x00f0ff);
    penstockFlowUniforms.push(pFlowMat.uniforms);
    const pSight = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 2.2, 16, 1, true), pFlowMat.material);
    pSight.rotation.x = Math.PI / 2 - 0.65;
    pSight.position.set(px, 6.2, -9.8);
    pSight.renderOrder = 3;
    scene.add(pSight);

    for (const [cy, cz, rx] of [
      [43.5, -47.0, 0],
      [26.0, -40.2, 0.35],
      [4.4, -22.0, Math.PI / 2],
      [7.6, -7.8, Math.PI / 2],
    ]) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.2, 8, 18), steelMat);
      collar.position.set(px, cy, cz);
      collar.rotation.x = rx;
      scene.add(collar);
    }
  }

  // Dam Crest Concrete Deck & Two-Lane Asphalt Roadway at Y=70.2 (Split at X=-28..+4 so center dam break shears cleanly!)
  addBox(102, 2.4, 12.0, -79, 69, -36.6, damConcreteMat, false);
  const damWallCrestCenter = addBreakBox(32, 2.4, 12.0, -12, 69, -36.6, damConcreteMat);
  addBox(106, 2.4, 12.0, 57, 69, -36.6, damConcreteMat, false);

  addBox(102, 0.14, 7.8, -79, 70.22, -37.2, roadMat, false, false);
  addBreakBox(32, 0.14, 7.8, -12, 70.22, -37.2, roadMat, false);
  addBox(106, 0.14, 7.8, 57, 70.22, -37.2, roadMat, false, false);

  // Glowing Cyan Inductive Mag-Lane Center Strips on Dam Crest Road (Left / Center Break / Right)
  const crestLineMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  for (const [spanW, spanX, isCenter] of [
    [101, -79.5, false],
    [32, -12, true],
    [105, 56.5, false],
  ] as Array<[number, number, boolean]>) {
    const l1 = new THREE.Mesh(new THREE.PlaneGeometry(spanW, 0.14), crestLineMat);
    l1.rotation.x = -Math.PI / 2;
    l1.position.set(spanX, 70.31, -37.05);
    const l2 = l1.clone();
    l2.position.set(spanX, 70.31, -37.35);
    if (isCenter) damCenterBreakGroup.add(l1, l2);
    else scene.add(l1, l2);
  }

  // Obsidian Titanium Parapets & Holographic Energy Barriers along Dam Crest Road
  // Split cleanly with portal openings for:
  // - Connecting Bridge at Z=-42.2 (X=-15.5..-4.5)
  // - Two Ladders (X=-121, +101) and Two Staircases (X=-41, +21) at Z=-32.2
  const addSegmentedParapet = (
    zPos: number,
    segments: Array<{ minX: number; maxX: number; isCenter?: boolean }>
  ) => {
    for (const seg of segments) {
      const w = seg.maxX - seg.minX;
      const cx = (seg.minX + seg.maxX) / 2;
      if (seg.isCenter) {
        addBreakBox(w, 0.85, 0.65, cx, 70.65, zPos, darkSteelMat, false);
        const hb = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.05), holoBarrierMat);
        hb.position.set(cx, 71.55, zPos);
        damCenterBreakGroup.add(hb);
        const pWall: WallBox = {
          minX: seg.minX,
          maxX: seg.maxX,
          minY: 70.2,
          maxY: 71.8,
          minZ: zPos - 0.33,
          maxZ: zPos + 0.33,
        };
        walls.push(pWall);
        damCenterParapetWallBoxes.push(pWall);
      } else {
        addBox(w, 0.85, 0.65, cx, 70.65, zPos, darkSteelMat, true, false);
        const hb = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.05), holoBarrierMat);
        hb.position.set(cx, 71.55, zPos);
        scene.add(hb);
      }
    }
  };
  addSegmentedParapet(-32.2, [
    { minX: -130, maxX: -123.5 },
    { minX: -118.5, maxX: -43.5 },
    { minX: -38.5, maxX: -28 },
    { minX: -28, maxX: 4, isCenter: true },
    { minX: 4, maxX: 18.5 },
    { minX: 23.5, maxX: 98.5 },
    { minX: 103.5, maxX: 110 },
  ]);
  addSegmentedParapet(-42.2, [
    { minX: -130, maxX: -76.6 },
    { minX: -73.4, maxX: -36.6 },
    { minX: -33.4, maxX: -28 },
    { minX: -28, maxX: -15.6, isCenter: true },
    { minX: -4.4, maxX: 4, isCenter: true },
    { minX: 4, maxX: 13.4 },
    { minX: 16.6, maxX: 53.4 },
    { minX: 56.6, maxX: 110 },
  ]);
  floors.push({ minX: -125, maxX: 105, minZ: -42, maxZ: -32, y: 70.2, name: 'Dam Crest' });
  // Clear architectural identity for the downstream Secondary Dam (anchored to south crest parapet).
  const secondaryDamSignTexture = tex.createSignTexture(
    ['SECONDARY DAM', 'POWERHOUSE & LEVEL-330 CONTROL'],
    { bg: '#111827', fg: '#f8fafc', width: 512, height: 180 }
  );
  for (const postX of [74.8, 89.2]) {
    addBox(0.36, 4.4, 0.36, postX, 72.4, -32.2, darkSteelMat, false);
  }
  const secondaryDamSignFrame = new THREE.Mesh(
    new THREE.BoxGeometry(15.2, 4.2, 0.42),
    darkSteelMat
  );
  secondaryDamSignFrame.position.set(82, 75.4, -32.2);
  const secondaryDamSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 3.5),
    new THREE.MeshBasicMaterial({ map: secondaryDamSignTexture, side: THREE.DoubleSide })
  );
  secondaryDamSign.position.set(82, 75.4, -31.96);
  scene.add(secondaryDamSignFrame, secondaryDamSign);


  // 14 Sleek Angled Cyber Plasma Pylon Floodlights across Dam Crest Road (zero extra PointLights; uses cyan glow sprites!)
  const crestLampBulbMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  for (let lx = -114; lx <= 94; lx += 16) {
    const lampParent = lx > -28 && lx < 4 ? damCenterBreakGroup : scene;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.4, 0.34), darkSteelMat);
    pole.position.set(lx, 73.3, -32.6);
    pole.rotation.x = 0.08;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.4), steelMat);
    arm.position.set(lx, 76.3, -33.6);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.48), crestLampBulbMat);
    lamp.position.set(lx, 76.2, -34.55);
    const halo = new THREE.Sprite(lampGlowMat);
    halo.scale.set(5.8, 5.8, 1);
    halo.position.set(lx, 75.8, -34.55);
    lampParent.add(pole, arm, lamp, halo);
  }

  // Dam Crest Raider Outpost Props
  const crestCrateMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  for (const [cx, cz] of [[-48, -39.5], [-46.2, -39.5], [-47, -38.8], [-12, -39.5], [18, -39.5], [20, -39.5]]) {
    if (cx > -28 && cx < 4) addBreakBox(1.4, 1.1, 1.2, cx, 70.75, cz, crestCrateMat, false);
    else addBox(1.4, 1.1, 1.2, cx, 70.75, cz, crestCrateMat, true, false);
  }
  for (const [ox, oz] of [[-42, -35.0], [-36, -35.0], [-20, -35.0], [10, -35.0]]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 8), coneMat);
    cone.position.set(ox, 70.65, oz);
    (ox > -28 && ox < 4 ? damCenterBreakGroup : scene).add(cone);
  }
  const crestLoadout = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 2.6, 0.35),
    [darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat, new THREE.MeshBasicMaterial({ map: tex.loadoutBoard }), darkSteelMat]
  );
  crestLoadout.position.set(-34, 71.55, -40.8);
  scene.add(crestLoadout);

  const spawnerTex = tex.createSignTexture(['VEHICLE', 'SPAWNER'], { bg: '#78350f', fg: '#fef3c7', fontSize: 44, width: 256, height: 160 });
  const spawnerSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshBasicMaterial({ map: spawnerTex }));
  spawnerSign.position.set(-41, 71.9, -40.5);
  scene.add(spawnerSign);

  const crestBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 10), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  crestBeacon.position.set(-42, 70.6, -31.2);
  scene.add(crestBeacon);

  // High-Voltage Step-Up Transformer Bank & 4 Steel Lattice Transmission Pylons (East Canyon Grid)
  const transformerBank = new THREE.Group();
  transformerBank.position.set(70, 8.0, -23);
  for (const tz of [-3.5, 3.5]) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.4, 3.8), darkSteelMat);
    body.position.set(0, 2.2, tz);
    body.castShadow = true;
    transformerBank.add(body);
    walls.push({
      minX: 70 - 2.6,
      maxX: 70 + 2.6,
      minY: 8.0,
      maxY: 13.0,
      minZ: -23 + tz - 1.9,
      maxZ: -23 + tz + 1.9,
    });
    for (const bx of [-1.4, 0, 1.4]) {
      const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.2, 8), cleanConcreteMat);
      bushing.position.set(bx, 5.4, tz);
      transformerBank.add(bushing);
    }
  }
  scene.add(transformerBank);

  const pylonCoords: Array<[number, number, number]> = [
    [74.5, 8.0, -30.5],
    [93.0, 8.0, -4.5],
    [115.0, Math.max(0, getTerrainHeight(115, -18)), -18.0],
  ];
  for (let p = 0; p < pylonCoords.length; p++) {
    const [px, py, pz] = pylonCoords[p];
    if (p === 2) {
      addBox(4.4, 2.8, 4.4, px, py - 1.2, pz, damConcreteMat, true);
    }
    const pylon = new THREE.Group();
    pylon.position.set(px, py, pz);
    const legOffsets = [
      [-1.8, -1.8],
      [1.8, -1.8],
      [-1.8, 1.8],
      [1.8, 1.8],
    ];
    for (const [lx, lz] of legOffsets) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 28, 6), steelMat);
      leg.position.set(lx * 0.65, 14, lz * 0.65);
      leg.rotation.z = lx > 0 ? 0.06 : -0.06;
      leg.rotation.x = lz > 0 ? -0.06 : 0.06;
      pylon.add(leg);
    }
    for (const armY of [19, 25]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.45, 0.45), steelMat);
      arm.position.y = armY;
      pylon.add(arm);
    }
    scene.add(pylon);

    if (p < pylonCoords.length - 1) {
      const [nx, ny, nz] = pylonCoords[p + 1];
      for (const cableOffset of [-3.6, 3.6]) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(px + cableOffset, py + 24.5, pz),
          new THREE.Vector3((px + nx) * 0.5 + cableOffset, (py + ny) * 0.5 + 20.5, (pz + nz) * 0.5),
          new THREE.Vector3(nx + cableOffset, ny + 24.5, nz)
        );
        const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.07, 5, false), darkSteelMat);
        scene.add(cable);
      }
    }
  }

  // Distant Across-the-Lake Water Discharge Unit (placed West of Tunnel & South of Village at Z=182)
  addBox(36, 14, 10, -22, 7, 182, damConcreteMat, false, false);
  for (const dx of [-34, -28, -22, -16, -10]) {
    const dRing = new THREE.Mesh(new THREE.CircleGeometry(2.2, 16), new THREE.MeshBasicMaterial({ color: 0x090d16 }));
    dRing.position.set(dx, 5.5, 176.8);
    dRing.rotation.y = Math.PI;
    scene.add(dRing);
  }

  // =========================================================
  // 2B. MOUNTAIN EVACUATION TUNNEL (X=56, Z=148..208) & 3-FLOOR EMERGENCY EVACUATION CENTER
  // =========================================================
  addBox(24, 12.2, 62, 56, 22.9, 178, terrainMat, false, false); // Tunnel overburden cap (Y<=29m keeps 3F Deck dam view clear!)
  addBox(14, 30.0, 62, 75, 15.0, 178, terrainMat, false, false); // East ridge wall (Y<=30m)
  addBox(8, 28.0, 42, 40, 14.0, 188, terrainMat, false, false);  // West ridge flank south of Oil Inc Outpost (Y<=28m)
  // Hollow Concrete Tunnel Walls, Roof & Tapered Arched Portal Collar
  addBox(3.0, 14, 62, 45.5, 7, 178, damConcreteMat, true);
  addBox(3.0, 14, 62, 66.5, 7, 178, damConcreteMat, true);
  addBox(24, 2.8, 62, 56, 15.4, 178, damConcreteMat, false);
  for (const pz of [146.8, 209.2]) {
    const portalArch = new THREE.Mesh(new THREE.TorusGeometry(9.6, 1.4, 10, 24, Math.PI), cleanConcreteMat);
    portalArch.position.set(56, 7.5, pz);
    scene.add(portalArch);
  }
  const tunnelSignTex = tex.createSignTexture(['EVACUATION TUNNEL', 'TO SAFE WATCHTOWER'], {
    bg: '#0f172a',
    fg: '#38bdf8',
    fontSize: 34,
    width: 512,
    height: 128,
  });
  const tunnelSign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({ map: tunnelSignTex }));
  tunnelSign.position.set(56, 15.6, 146.4);
  tunnelSign.rotation.y = Math.PI;
  scene.add(tunnelSign);
  for (let lz = 152; lz <= 204; lz += 10) {
    const tLamp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 0.5), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    tLamp.position.set(56, 13.4, lz);
    scene.add(tLamp);
    for (const sideX of [47.2, 64.8]) {
      const chevron = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, 1.6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      chevron.position.set(sideX, 5.2, lz);
      scene.add(chevron);
    }
  }

  // Continuous Pedestrian Overpass & Raised East Canal Catwalk (keeps X=47..61.5 canal clear for Evac Boats!)
  addBox(20.5, 0.8, 6.2, 54.75, 7.6, 138.0, cleanConcreteMat, false); // Canal Overpass Bridge (Oil Inc X=44.5 -> East Bank X=65, Y=8.0)
  addBox(16.0, 0.9, 0.3, 52.5, 8.5, 135.0, steelMat, true, false);
  addBox(16.0, 0.9, 0.3, 52.5, 8.5, 141.0, steelMat, true, false);
  floors.push({ minX: 44.5, maxX: 65.0, minZ: 135.0, maxZ: 141.0, y: 8.0, name: 'Evacuation Canal Overpass' });

  const canalRampLen = Math.hypot(7.0, 6.0);
  const canalRampMesh = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, canalRampLen), cleanConcreteMat);
  canalRampMesh.position.set(63.2, 4.8, 144.5);
  canalRampMesh.rotation.x = Math.atan2(6.0, 7.0);
  scene.add(canalRampMesh);
  ramps.push({
    minX: 61.3,
    maxX: 65.0,
    minZ: 141.0,
    maxZ: 148.0,
    axis: 'z',
    startY: 8.0,
    endY: 2.0,
    name: 'Evacuation Tunnel Descent Ramp',
  });

  // Raised East Side Tunnel Pedestrian Catwalk (X=61.3..65.0, Z=148..217, Y=2.0) + Solid Handrail
  addBox(3.7, 2.2, 69.0, 63.15, 0.9, 182.5, cleanConcreteMat, false);
  addBox(0.18, 1.1, 69.0, 61.4, 2.55, 182.5, steelMat, true, false);
  floors.push({ minX: 61.3, maxX: 65.0, minZ: 148.0, maxZ: 217.0, y: 2.0, name: 'Evacuation Tunnel Walkway' });

  // HUGE 3-FLOOR FURNISHED EMERGENCY EVACUATION CENTER AT TUNNEL EXIT (X=30..82, Z=217..272)
  const evacCenter = buildEmergencyEvacuationCenter({
    scene,
    tex,
    floors,
    ramps,
    walls,
    interactives,
    extraLadders,
    materials: {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      glassMat,
      redTrussMat,
      floorTileMat,
      pcScreenTex: tex.pcScreenTex,
    },
  });
  const radarDish = evacCenter.radarDish;

  // Holographic Cyber Emblem "AEGIS HYDRO-CORE MK.IX // INDESTRUCTIBLE DAM" (breaks away with center dam span!)
  const damTitleTex = tex.createSignTexture(['AEGIS HYDRO-CORE MK.IX', 'INDESTRUCTIBLE DAM'], {
    transparentBg: true,
    fg: '#38bdf8',
    fontSize: 48,
    width: 1024,
    height: 320,
  });
  const damTitlePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 14),
    new THREE.MeshBasicMaterial({ map: damTitleTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  damTitlePlane.position.set(-15, 51, -30.7);
  damTitlePlane.rotation.x = -Math.atan2(2.2, 46);
  damCenterBreakGroup.add(damTitlePlane);

  // 3 Baseline Concrete Seepage Decals on Dam Face (grow darker as head pressure rises)
  const damCracks: THREE.Mesh[] = [];
  const crackDecalCoords: Array<[number, number, number, number, number]> = [
    [-34, 48.5, -30.9, 7.8, 0.2],
    [-6, 47.0, -30.85, 6.8, -0.35],
    [13.5, 55.5, -31.25, 8.6, 0.15],
  ];
  for (let ci = 0; ci < crackDecalCoords.length; ci++) {
    const [cx, cy, cz, cSize, cRot] = crackDecalCoords[ci];
    const cMat = new THREE.MeshBasicMaterial({
      map: tex.crackVariants[ci % tex.crackVariants.length],
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const crackMesh = new THREE.Mesh(new THREE.PlaneGeometry(cSize, cSize), cMat);
    crackMesh.position.set(cx, cy, cz);
    crackMesh.rotation.set(-Math.atan2(2.2, 46), 0, cRot);
    (cx > -28 && cx < 4 ? damCenterBreakGroup : scene).add(crackMesh);
    damCracks.push(crackMesh);
  }

  // Procedural Structural Stress Fracture Pool (10 slots triggered dynamically under high pressure / sabotage)
  const proceduralFractures: ProceduralFractureVisual[] = [];
  const fractureJetGeo = new THREE.CylinderGeometry(0.18, 0.78, 16, 10, 1, true);
  fractureJetGeo.translate(0, -8, 0);
  for (let fi = 0; fi < 10; fi++) {
    const fGroup = new THREE.Group();
    fGroup.visible = false;

    const fCrackMat = new THREE.MeshBasicMaterial({
      map: tex.crackVariants[fi % tex.crackVariants.length],
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const crackMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fCrackMat);
    crackMesh.rotation.x = -Math.atan2(2.2, 46);
    fGroup.add(crackMesh);

    const fLeak = createFractureLeakJetMaterial();
    const leakJetMesh = new THREE.Mesh(fractureJetGeo, fLeak.material);
    leakJetMesh.position.set(0, -0.35, 0.45);
    leakJetMesh.rotation.x = -0.22;
    fGroup.add(leakJetMesh);

    scene.add(fGroup);
    proceduralFractures.push({
      group: fGroup,
      crackMesh,
      crackMat: fCrackMat,
      leakJetMesh,
      leakUniforms: fLeak.uniforms,
    });
  }

  // Central Dam Throat Breach Fracture & Gushing Torrent Group
  const breachGroup = new THREE.Group();
  breachGroup.position.set(-15, 36, -30.5);
  breachGroup.visible = false;
  const crackMat = new THREE.MeshBasicMaterial({ color: 0x05070a });
  const crackMain = new THREE.Mesh(new THREE.BoxGeometry(6.2, 22, 1.8), crackMat);
  const crackSide = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.6, 1.8), crackMat);
  crackSide.rotation.z = 0.35;
  const breachSprayMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const breachSpray = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 7.4, 38, 14, 1, true),
    breachSprayMat
  );
  breachSpray.position.set(0, -17, 6.2);
  breachSpray.rotation.x = 0.34;
  const breachCoreJet = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 3.8, 36, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  breachCoreJet.position.set(0, -17, 5.4);
  breachCoreJet.rotation.x = 0.31;
  breachGroup.add(crackMain, crackSide, breachSpray, breachCoreJet);
  scene.add(breachGroup);

  // CATASTROPHIC DAM FAILURE CHASM:
  // 1) Sculpted Jagged Extruded Concrete Fracture Shoulders + Bent Steel Rebar
  // 2) Gravity-Parabolic Spillway Nappe BufferGeometry (crest-to-basin waterfall torrent)
  // 3) Volumetric Plunge-Pool Spray Mist Cluster + 38-Chunk Exploding Concrete Debris Pool
  // 4) True 3D Sculpted Asymmetric Breaking Tsunami Bore + Wave Crest Plumes
  const bigHoleGroup = new THREE.Group();
  bigHoleGroup.position.set(-12, 34, -38);
  bigHoleGroup.visible = false;

  // Shattered stepped concrete breach sill & jagged core slabs at chasm floor
  const holeSill = new THREE.Mesh(new THREE.BoxGeometry(33, 14, 18), damConcreteMat);
  holeSill.position.set(0, -27, -2);
  bigHoleGroup.add(holeSill);

  const tornCoreMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    map: tex.concreteDam.map,
    normalMap: tex.concreteDam.normalMap,
    normalScale: new THREE.Vector2(1.9, 1.9),
    roughness: 0.92,
    metalness: 0.05,
  });

  // Sculpted jagged fractured concrete wall cross-sections on Left (X=-16) & Right (X=+16)
  const buildJaggedShoulder = (side: -1 | 1): THREE.Mesh => {
    const s = new THREE.Shape();
    s.moveTo(-2.5 * side, -21);
    s.lineTo(1.2 * side, -21);
    s.lineTo(2.4 * side, -13);
    s.lineTo(0.8 * side, -5);
    s.lineTo(2.7 * side, 3);
    s.lineTo(0.4 * side, 12);
    s.lineTo(2.1 * side, 21);
    s.lineTo(-0.3 * side, 29);
    s.lineTo(1.6 * side, 35);
    s.lineTo(-2.5 * side, 36.2);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 13.5,
      bevelEnabled: true,
      bevelSize: 0.28,
      bevelThickness: 0.35,
      bevelSegments: 2,
    });
    g.translate(0, 0, -6.75);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, tornCoreMat);
    m.position.set(side * 15.2, 0, 0.2);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  bigHoleGroup.add(buildJaggedShoulder(-1), buildJaggedShoulder(1));

  // Protruding fractured concrete monolith chunks & severed asphalt overhang teeth
  for (const [sx, sy, sz, sw, sh, sd, rx, rz] of [
    [-14.5, 34.4, -0.6, 4.4, 2.2, 11.2, 0.12, -0.18],
    [14.5, 34.4, -0.6, 4.4, 2.2, 11.2, -0.1, 0.18],
    [-13.4, 14.0, 2.2, 3.6, 6.2, 6.4, 0.16, 0.22],
    [13.4, 10.5, 2.0, 3.8, 7.0, 6.2, 0.12, -0.24],
    [-7.5, -18.5, 3.2, 6.5, 3.8, 7.0, 0.25, 0.12],
    [6.8, -19.2, 3.4, 7.0, 3.4, 6.8, 0.22, -0.14],
  ] as Array<[number, number, number, number, number, number, number, number]>) {
    const chunk = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), tornCoreMat);
    chunk.position.set(sx, sy, sz);
    chunk.rotation.set(rx, 0, rz);
    chunk.castShadow = true;
    chunk.receiveShadow = true;
    bigHoleGroup.add(chunk);
  }

  // 28 Crooked Exposed Rusted Steel Rebar Rods jutting from both torn wall shoulders
  const rebarMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.56, metalness: 0.78 });
  for (let r = 0; r < 28; r++) {
    const side = r % 2 === 0 ? -1 : 1;
    const ry = -16 + r * 1.92;
    const rebarLen = 3.4 + (r % 5) * 0.85;
    const rebar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, rebarLen, 6), rebarMat);
    rebar.position.set(side * (13.3 - (r % 3) * 0.55), ry, -3.5 + (r % 7) * 1.35);
    rebar.rotation.z = side * (1.28 + (r % 4) * 0.18);
    rebar.rotation.x = ((r % 3) - 1) * 0.34;
    bigHoleGroup.add(rebar);
  }

  // Custom Gravity-Parabolic Spillway Nappe BufferGeometry (36 x 28 segments)
  // Flows from upstream throat (Y=+26 relative -> world Y=60, Z=-8 -> world Z=-46) arcing out over the breach
  // and flaring into the downstream basin (Y=-36 relative -> world Y=-2, Z=+46 -> world Z=+8)
  const buildParabolicNappeGeo = (widthCrest: number, widthPlunge: number, yDrop: number, zReach: number): THREE.BufferGeometry => {
    const segX = 32;
    const segY = 26;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array((segX + 1) * (segY + 1) * 3);
    const uvs = new Float32Array((segX + 1) * (segY + 1) * 2);
    const indices: number[] = [];

    let ptr = 0;
    let uvPtr = 0;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY; // 0 at crest throat -> 1 at plunge basin
      const halfW = THREE.MathUtils.lerp(widthCrest, widthPlunge, Math.pow(v, 0.85)) * 0.5;
      // Ballistic parabolic drop + forward jet surge
      const zCenter = THREE.MathUtils.lerp(-6.5, zReach, Math.pow(v, 0.76));
      const yCenter = 24.5 - yDrop * (0.28 * v + 0.72 * v * v);
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const xNorm = u * 2 - 1;
        const x = xNorm * halfW;
        // Slight central bulge & fluted water ribs
        const archZ = (1.0 - xNorm * xNorm) * (2.6 + v * 4.5);
        const flute = Math.sin(xNorm * 11.0) * 0.55 * v;
        positions[ptr++] = x;
        positions[ptr++] = yCenter + flute * 0.35;
        positions[ptr++] = zCenter + archZ + flute * 0.45;
        uvs[uvPtr++] = u;
        uvs[uvPtr++] = v;
      }
    }
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iy * (segX + 1) + ix;
        const b = a + 1;
        const c = (iy + 1) * (segX + 1) + ix;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  };

  const nappeCoreMat = createSpillwayNappeMaterial(true);
  const nappeFoamMat = createSpillwayNappeMaterial(false);
  breakWaveUniforms.push(nappeCoreMat.uniforms, nappeFoamMat.uniforms);

  const holeCoreCascade = new THREE.Mesh(buildParabolicNappeGeo(25.0, 42.0, 60.0, 48.0), nappeCoreMat.material);
  holeCoreCascade.renderOrder = 2;

  const holeCascade = new THREE.Mesh(buildParabolicNappeGeo(28.5, 54.0, 58.0, 54.0), nappeFoamMat.material);
  holeCascade.position.set(0, 1.4, 2.2);
  holeCascade.renderOrder = 3;

  // Swirling foaming plunge-pool apron at base of dam cascade
  const holeSplashCrown = new THREE.Mesh(
    new THREE.RingGeometry(10.0, 29.0, 28, 3),
    nappeFoamMat.material
  );
  holeSplashCrown.rotation.x = -Math.PI / 2;
  holeSplashCrown.position.set(0, -33.6, 46);
  holeSplashCrown.renderOrder = 3;

  bigHoleGroup.add(holeCoreCascade, holeCascade, holeSplashCrown);
  scene.add(bigHoleGroup);

  // Volumetric Plunge-Pool Spray Mist Billboards inside breach zone (animated in DamEngine)
  const breachMistSprites: THREE.Sprite[] = [];
  for (let m = 0; m < 26; m++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: m % 3 === 0 ? 0xe0f2fe : 0xf8fafc,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    sp.visible = false;
    scene.add(sp);
    breachMistSprites.push(sp);
  }

  // Physical Concrete Monolith & Steel Debris Explosion Pool (38 zero-GC chunks)
  const breachDebrisPool: BreachDebrisChunk[] = [];
  const rebarDebrisMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.8 });
  for (let i = 0; i < 38; i++) {
    const isGirder = i >= 30;
    const isRoadSlab = i >= 22 && i < 30;
    const sx = isGirder ? 0.55 : isRoadSlab ? 4.2 + (i % 3) * 1.1 : 2.6 + (i % 4) * 1.15;
    const sy = isGirder ? 0.55 : isRoadSlab ? 1.4 : 2.5 + (i % 3) * 1.3;
    const sz = isGirder ? 6.2 : isRoadSlab ? 3.8 : 2.4 + (i % 3) * 0.95;
    const geom = isGirder
      ? new THREE.BoxGeometry(sx, sy, sz)
      : new THREE.DodecahedronGeometry(Math.max(sx, sy, sz) * 0.52, 0);
    if (!isGirder) {
      geom.scale(sx / Math.max(sx, sy, sz), sy / Math.max(sx, sy, sz), sz / Math.max(sx, sy, sz));
    }
    const mat = isGirder ? rebarDebrisMat : isRoadSlab ? roadMat : tornCoreMat;
    const chunkMesh = new THREE.Mesh(geom, mat);
    chunkMesh.castShadow = true;
    chunkMesh.visible = false;
    scene.add(chunkMesh);

    const col = i % 6;
    const row = Math.floor(i / 6);
    const hx = -25 + col * 5.2 + ((i * 1.7) % 2.4);
    const hy = isRoadSlab ? 68 : 22 + row * 7.8;
    const hz = -34 + (i % 3) * 1.4;
    breachDebrisPool.push({
      mesh: chunkMesh,
      homePos: new THREE.Vector3(hx, hy, hz),
      pos: new THREE.Vector3(hx, hy, hz),
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      delay: (i % 5) * 0.085,
      splashed: false,
      settled: false,
    });
  }

  // TRUE 3D ASYMMETRIC BREAKING TSUNAMI BORE MESH (84x24 sculpted overturning wave profile!)
  const waveWaterMat = createDamBreakWaveMaterial(false);
  const waveFoamMat = createDamBreakWaveMaterial(true);
  breakWaveUniforms.push(waveWaterMat.uniforms, waveFoamMat.uniforms);

  const buildBreakingTsunamiBoreGeo = (spanX: number, baseHeight: number, crestOffset: number): THREE.BufferGeometry => {
    const segX = 80;
    const segP = 24;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array((segX + 1) * (segP + 1) * 3);
    const uvs = new Float32Array((segX + 1) * (segP + 1) * 2);
    const indices: number[] = [];

    let ptr = 0;
    let uvPtr = 0;
    for (let ip = 0; ip <= segP; ip++) {
      const v = ip / segP; // 0 = rear flood bore -> 0.68 = overturning curling crest lip -> 1.0 = plunge toe
      let py = 0;
      let pz = 0;
      if (v < 0.68) {
        const t = v / 0.68;
        py = baseHeight * (0.28 + 0.72 * Math.sin(t * Math.PI * 0.5));
        pz = THREE.MathUtils.lerp(-24.0, 5.5, Math.pow(t, 1.35));
      } else {
        // Steep concave overturning lip plunging down to water level
        const t = (v - 0.68) / 0.32;
        const curlAngle = t * Math.PI * 0.92;
        py = baseHeight * (0.98 - 0.98 * Math.pow(t, 1.45)) + Math.sin(curlAngle) * 2.2;
        pz = 5.5 + Math.sin(curlAngle) * 5.8 - t * 2.2;
      }

      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const xNorm = u * 2 - 1;
        const x = xNorm * (spanX * 0.5);
        // Parabolic bore crown (tallest & slightly leading in center valley, tapering smoothly at canyon walls)
        const archEnvelope = 1.0 - 0.32 * xNorm * xNorm;
        const leadBow = (1.0 - xNorm * xNorm) * 8.5;
        const craggy = Math.sin(x * 0.16) * 1.15 + Math.cos(x * 0.42) * 0.55;
        positions[ptr++] = x;
        positions[ptr++] = Math.max(-1.0, (py + crestOffset + craggy * 0.6) * archEnvelope);
        positions[ptr++] = pz + leadBow + craggy * 0.45;
        uvs[uvPtr++] = u;
        uvs[uvPtr++] = v;
      }
    }
    for (let ip = 0; ip < segP; ip++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = ip * (segX + 1) + ix;
        const b = a + 1;
        const c = (ip + 1) * (segX + 1) + ix;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  };

  const tidalGeo = buildBreakingTsunamiBoreGeo(176, 22.5, 0.0);
  const tidalWaveMesh = new THREE.Mesh(tidalGeo, waveWaterMat.material);
  tidalWaveMesh.renderOrder = 2;

  const foamCurlGeo = buildBreakingTsunamiBoreGeo(182, 23.4, 0.9);
  const foamCurlMesh = new THREE.Mesh(foamCurlGeo, waveFoamMat.material);
  foamCurlMesh.position.set(0, 0.4, 1.15);
  foamCurlMesh.renderOrder = 3;
  tidalWaveMesh.add(foamCurlMesh);

  tidalWaveMesh.position.set(-12, 0.0, -24);
  tidalWaveMesh.visible = false;
  scene.add(tidalWaveMesh);

  // 24 Churning Spray Plume Sprites anchored along the breaking wave's curling crest
  const waveCrestSprites: THREE.Sprite[] = [];
  for (let w = 0; w < 24; w++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: w % 2 === 0 ? 0xf8fafc : 0xdbeafe,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    );
    sp.visible = false;
    scene.add(sp);
    waveCrestSprites.push(sp);
  }

  interactives.push({
    id: 'breach_repair',
    label: 'Dam Structural Breach',
    actionText: 'Repair Dam Fracture (+25 pts)',
    type: 'breach',
    position: new THREE.Vector3(-15, 18, -30),
    radius: 10,
  });

  // =========================================================
  // 3. 5-BAY TURBINE POWERHOUSE & WALKABLE INTERIORS (Y=8..18)
  // =========================================================
  // Solid reinforced concrete tailrace foundation piers, beveled splitter piers & bay infills below Floor Y=7.2
  addBox(54, 7.2, 16, -15, 3.6, -24.0, damConcreteMat, false);
  for (const px of [-40, -30, -20, -10, 0, 10]) {
    addBox(2.6, 7.2, 8.0, px, 3.6, -12.0, damConcreteMat, false);
    if (px >= -30 && px <= 0) {
      // Submerged tailrace draft-tube concrete splitter piers (strictly below Y=2.35 Iron Net Catwalk)
      addBox(1.5, 4.8, 3.2, px, -0.4, -2.0, cleanConcreteMat, false);
    }
  }
  for (let i = 0; i < 5; i++) {
    const ax = -35 + i * 10;
    addBox(7.4, 7.2, 8.0, ax, 3.6, -12.0, damConcreteMat, false);
  }
  // Powerhouse Interior Overhead Maintenance Gantry Beam & Trolley (Y=16.0, strictly above player headroom)
  addBox(52.0, 0.55, 0.75, -15.0, 16.2, -16.0, redTrussMat, false, false);
  addBox(3.2, 0.9, 1.6, -15.0, 15.6, -16.0, darkSteelMat, false, false);
  // Main Interior Floor at Y=8 (X:-42..12, Z:-32..-8)
  addBox(54, 0.8, 24, -15, 7.6, -20, floorTileMat, false);
  floors.push({ minX: -42, maxX: 12, minZ: -32, maxZ: -8, y: 8.0, name: 'Powerhouse Interior' });

  // Powerhouse Roof at Y=18.6 (X:-42..12, Z:-32..-8) + Flush Access Landing (X=13..17.6, Z=-12.2..-7.8)
  addBox(56, 1.2, 26, -15, 18.0, -20, damConcreteMat, false);
  addBox(4.6, 0.8, 4.4, 15.3, 18.2, -10.0, cleanConcreteMat, false);
  floors.push(
    { minX: -43, maxX: 13, minZ: -33, maxZ: -7, y: 18.6, name: 'Powerhouse Roof' },
    { minX: 12.0, maxX: 17.6, minZ: -12.2, maxZ: -7.8, y: 18.6, name: 'Roof Access Landing' }
  );

  // Jagged Black Roof Breach Hole Decal + Dark Pit on Powerhouse Roof (Screenshot 4)
  const roofBreachHole = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 7.2),
    new THREE.MeshBasicMaterial({
      map: tex.crackDecal,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  roofBreachHole.rotation.x = -Math.PI / 2;
  roofBreachHole.position.set(-22, 18.63, -17.5);
  scene.add(roofBreachHole);

  // Ceiling inside powerhouse
  addBox(53, 0.3, 23, -15, 17.2, -20, ceilingMat, false, false);

  // Solid Exterior Roof Parapet Rims (open at X=11.8..17.6 for Roof Access Ramp & X=12.8..-18..-22 for Skybridge)
  addBox(54.8, 1.0, 0.6, -15.6, 19.1, -7.2, cleanConcreteMat, true);
  addBox(56.0, 1.0, 0.6, -15.0, 19.1, -32.7, cleanConcreteMat, true);
  addBox(0.6, 1.0, 6.0, 12.7, 19.1, -15.0, cleanConcreteMat, true);
  addBox(0.6, 1.0, 10.8, 12.7, 19.1, -27.4, cleanConcreteMat, true);

  // Front Upper Observation Glass Wall (Z=-8.2, Y=12.5..17.4)
  addBox(54, 4.5, 0.4, -15, 10.25, -8.2, damConcreteMat, true); // Lower solid apron
  addBox(54, 4.8, 0.25, -15, 15.0, -8.2, glassMat, false, false); // Observation windows
  for (let px = -40; px <= 10; px += 10) {
    addBox(0.7, 5.2, 0.7, px, 15.0, -8.2, damConcreteMat, true);
  }

  // Crimson Interior Spill Glow visible through Control Room upper observation windows (Screenshots 1, 3, 12)
  const crimsonSpillMats: THREE.MeshBasicMaterial[] = [];
  const makeCrimsonSpillMat = (opacity: number) => {
    const m = new THREE.MeshBasicMaterial({
      color: 0xff1e2d,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    crimsonSpillMats.push(m);
    return m;
  };
  const controlWindowGlow = new THREE.Mesh(new THREE.PlaneGeometry(46, 3.8), makeCrimsonSpillMat(0.24));
  controlWindowGlow.position.set(-15, 14.8, -8.5);
  scene.add(controlWindowGlow);

  // Underwater Cherenkov Cyan Spillway Discharge Glow Bar
  const dischargeLight = new THREE.PointLight(0x00f0ff, 20, 46, 1.35);
  dischargeLight.position.set(-15, 2.6, -6.5);
  scene.add(dischargeLight);

  // Chamfered Concrete Turbine Shroud Geometry (ExtrudeGeometry + tangents for realistic beveled hoods)
  const shroudShape = new THREE.Shape();
  shroudShape.moveTo(-3.6, -2.55);
  shroudShape.lineTo(3.6, -2.55);
  shroudShape.lineTo(3.6, 1.95);
  shroudShape.lineTo(2.75, 2.75);
  shroudShape.lineTo(-2.75, 2.75);
  shroudShape.lineTo(-3.6, 1.95);
  shroudShape.closePath();
  const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
    depth: 4.5,
    bevelEnabled: true,
    bevelSize: 0.14,
    bevelThickness: 0.14,
    bevelSegments: 2,
  });
  shroudGeo.translate(0, 0, -2.25);
  shroudGeo.computeVertexNormals();
  const sUvAttr = shroudGeo.attributes.uv;
  for (let u = 0; u < sUvAttr.count; u++) {
    sUvAttr.setXY(u, sUvAttr.getX(u) * 0.2, sUvAttr.getY(u) * 0.2);
  }

  // Instanced Flange Bolts across all 5 Turbine Rings (5 * 16 = 80 bolts in 1 draw call)
  const boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.25, 6);
  boltGeo.rotateX(Math.PI / 2);
  const boltInst = new THREE.InstancedMesh(boltGeo, steelMat, 80);
  const boltDummy = new THREE.Object3D();
  let boltIdx = 0;

  // 5 Giant Sculpted Turbine Housings (TURBINE 5 -> TURBINE 1) on Front Facade
  for (let i = 0; i < 5; i++) {
    const turbineNum = 5 - i;
    const tx = -35 + i * 10;
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 7.6, -5.8);

    // Chamfered Concrete Turbine Shroud
    const shroud = new THREE.Mesh(shroudGeo, damConcreteMat);
    shroud.castShadow = true;
    shroud.receiveShadow = true;
    tGroup.add(shroud);

    // Brushed Titanium & Cyber Stator Halo Intake Ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.28, 10, 28), darkSteelMat);
    ring.position.z = 2.28;
    tGroup.add(ring);
    const statorHalo = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.08, 8, 28), emFinMat);
    statorHalo.position.z = 2.42;
    tGroup.add(statorHalo);
    const innerRing = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.0, 24), darkSteelMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.z = 2.0;
    tGroup.add(innerRing);

    for (let k = 0; k < 16; k++) {
      const ang = (k * Math.PI * 2) / 16;
      boltDummy.position.set(tx + Math.cos(ang) * 2.15, 7.6 + Math.sin(ang) * 2.15, -5.8 + 2.52);
      boltDummy.updateMatrix();
      boltInst.setMatrixAt(boltIdx++, boltDummy.matrix);
    }

    // Open steel draft-tube nozzle barrel behind runner + pressurized Cherenkov backplate
    const draftBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.94, 1.94, 3.0, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x0b1524, roughness: 0.35, metalness: 0.78, side: THREE.DoubleSide })
    );
    draftBarrel.rotation.x = Math.PI / 2;
    draftBarrel.position.z = 1.05;
    tGroup.add(draftBarrel);

    const draftBackGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.88, 24),
      new THREE.MeshBasicMaterial({ color: 0x064e63 })
    );
    draftBackGlow.position.z = -0.35;
    tGroup.add(draftBackGlow);

    // Rotating 12-Blade Airfoil Hydro-Intake Fan + Conical Nose Spinner
    const blades = new THREE.Group();
    blades.position.z = 2.6;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.42, 16), steelMat);
    hub.rotation.x = Math.PI / 2;
    blades.add(hub);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.58, 16), darkSteelMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.z = 0.35;
    blades.add(spinner);

    for (let b = 0; b < 12; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.76, 0.05), steelMat);
      const ang = (b * Math.PI * 2) / 12;
      blade.position.set(Math.cos(ang) * 1.02, Math.sin(ang) * 1.02, 0);
      blade.rotation.z = ang + Math.PI / 2;
      blade.rotation.y = 0.44;
      blade.rotation.x = 0.12;
      blades.add(blade);
    }
    tGroup.add(blades);

    // Glowing Core Hub + Additive Glow Sprite (zero fragment-shader light overhead)
    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    coreMesh.position.z = 3.05;
    tGroup.add(coreMesh);

    const coreSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coreSprite.scale.set(4.5, 4.5, 1);
    coreSprite.position.z = 3.15;
    tGroup.add(coreSprite);

    // Overhead Industrial Bay Floodlight Housing + Halos
    const cageLamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.45), crestLampBulbMat);
    cageLamp.position.set(0, 2.75, 2.35);
    tGroup.add(cageLamp);

    // Stenciled "TURBINE X" Sign
    const tLabelTex = tex.createSignTexture([`TURBINE ${turbineNum}`], {
      transparentBg: true,
      fg: '#e2e8f0',
      fontSize: 48,
      width: 384,
      height: 96,
    });
    const tSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.1),
      new THREE.MeshBasicMaterial({ map: tLabelTex, transparent: true })
    );
    tSign.position.set(0, -2.15, 2.42);
    tGroup.add(tSign);

    scene.add(tGroup);
    walls.push({
      minX: tx - 3.6,
      maxX: tx + 3.6,
      minY: 5.05,
      maxY: 10.35,
      minZ: -8.05,
      maxZ: -3.55,
    });

    turbines.push({
      id: turbineNum,
      blades,
      coreMesh,
      coreSprite,
      smokePos: new THREE.Vector3(tx, 9.5, -3.5),
    });

    interactives.push({
      id: `turbine_${turbineNum}`,
      label: `Turbine ${turbineNum}`,
      actionText: `Repair / Sabotage Turbine ${turbineNum}`,
      type: 'turbine',
      targetIndex: turbineNum - 1,
      position: new THREE.Vector3(tx, 8.0, -7.2),
      radius: 4.5,
    });
  }
  boltInst.instanceMatrix.needsUpdate = true;
  scene.add(boltInst);

  // Centered Multi-Layer Animated GPU Hydraulic Water Ejection Streams ejecting horizontally out of the 5 Turbines (Y=7.6, Z=-3.2)
  // and curving cleanly downward over the Iron Net Catwalk (Z=-4.2..-0.4, Y=2.35..3.45) into Secondary Reservoir water at Z=5.0!
  const secJetCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 7.6, -3.2),
    new THREE.Vector3(0, 7.55, 3.0),
    new THREE.Vector3(0, -0.35, 5.0)
  );
  const turbineJets: THREE.Group[] = [];
  const turbineJetUniforms: TurbineJetUniforms[][] = [];
  const secondaryBoilRings: THREE.Mesh[] = [];
  const secondaryWakeFans: THREE.Mesh[] = [];

  const outerJetGeo = buildTaperedWaterEjectionGeo(secJetCurve, 1.48, 1.12, 24, 18, 1.0);
  const innerJetGeo = buildTaperedWaterEjectionGeo(secJetCurve, 0.88, 0.58, 24, 14, 1.0);
  const spraySheathGeo = buildTaperedWaterEjectionGeo(secJetCurve, 1.56, 2.18, 24, 16, 1.0);
  const nozzleCollarGeo = new THREE.CylinderGeometry(1.46, 1.98, 1.45, 18, 1, true);
  nozzleCollarGeo.rotateX(Math.PI / 2);
  const boilRingGeo = new THREE.PlaneGeometry(10.0, 10.0);
  boilRingGeo.rotateX(-Math.PI / 2);
  const wakeFanGeo = new THREE.PlaneGeometry(6.8, 18.0, 1, 8);
  wakeFanGeo.rotateX(-Math.PI / 2);
  const secWakeUv = wakeFanGeo.attributes.uv;
  for (let u = 0; u < secWakeUv.count; u++) {
    secWakeUv.setY(u, 1.0 - secWakeUv.getY(u));
  }

  for (let i = 0; i < 5; i++) {
    const tx = -35 + i * 10;
    const jetGroup = new THREE.Group();
    // Anchor strictly at turbine bay horizontal center tx!
    jetGroup.position.set(tx, 0, 0);

    const outer = createTurbineEjectionMaterial(0.08, 'secondary', tex.secondaryWaterCascadeTex);
    const inner = createTurbineEjectionMaterial(0.68, 'secondary', tex.secondaryWaterCascadeTex);
    const spraySheath = createTurbineEjectionMaterial(-0.20, 'secondary', tex.secondaryWaterCascadeTex);
    const nozzleCollar = createTurbineEjectionMaterial(0.36, 'secondary', tex.secondaryWaterCascadeTex);
    const wakeFanMat = createTurbineEjectionMaterial(0.28, 'secondary', tex.secondaryWaterCascadeTex);
    const boil = createTurbineBoilRingMaterial('secondary');

    const outerJet = new THREE.Mesh(outerJetGeo, outer.material);
    outerJet.renderOrder = 2;

    const innerJet = new THREE.Mesh(innerJetGeo, inner.material);
    innerJet.renderOrder = 3;

    const boilRing = new THREE.Mesh(boilRingGeo, boil.material);
    boilRing.position.set(0, 0.28, 5.0);
    boilRing.renderOrder = 2;

    const sprayJet = new THREE.Mesh(spraySheathGeo, spraySheath.material);
    sprayJet.renderOrder = 4;

    const collarMesh = new THREE.Mesh(nozzleCollarGeo, nozzleCollar.material);
    collarMesh.position.set(0, 7.55, -2.55);
    collarMesh.renderOrder = 3;

    const wakeFan = new THREE.Mesh(wakeFanGeo, wakeFanMat.material);
    wakeFan.position.set(0, 0.26, 13.2);
    wakeFan.renderOrder = 2;

    jetGroup.add(outerJet, innerJet, boilRing, sprayJet, collarMesh, wakeFan);
    scene.add(jetGroup);

    turbineJets.push(jetGroup);
    secondaryBoilRings.push(boilRing);
    secondaryWakeFans.push(wakeFan);
    turbineJetUniforms.push([
      outer.uniforms,
      inner.uniforms,
      boil.uniforms,
      spraySheath.uniforms,
      nozzleCollar.uniforms,
      wakeFanMat.uniforms,
    ]);
  }

  // =========================================================
  // 3B. IRON NET CATWALK PLATFORM, CANTILEVER BRACKETS & DOCK ACCESS RAMP
  // =========================================================
  // Main Iron Net Steel Grating Platform under Turbines 5..1 (X:-42.8..13, Z:-4.2..-0.4, Y=2.35)
  const mainNetMesh = new THREE.Mesh(new THREE.PlaneGeometry(55.8, 3.8), ironGrateMat);
  mainNetMesh.rotation.x = -Math.PI / 2;
  mainNetMesh.position.set(-14.9, 2.35, -2.3);
  mainNetMesh.receiveShadow = true;
  scene.add(mainNetMesh);
  floors.push({ minX: -44, maxX: 13, minZ: -4.2, maxZ: -0.4, y: 2.35, name: 'Iron Net Catwalk' });

  // West Iron Net Catwalk Extension (X:-61.2..-44, Z:-4.2..-1.8, clear of Dock Access Ramp Z=-1.8..+1.4) + Bridge Spur
  const westNetMesh = new THREE.Mesh(new THREE.PlaneGeometry(17.2, 2.4), ironGrateMat);
  westNetMesh.rotation.x = -Math.PI / 2;
  westNetMesh.position.set(-52.6, 2.35, -3.0);
  const westNetJoin = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), ironGrateMat);
  westNetJoin.rotation.x = -Math.PI / 2;
  westNetJoin.position.set(-43.4, 2.35, -3.0);
  scene.add(westNetMesh, westNetJoin);
  floors.push({ minX: -61.2, maxX: -44, minZ: -4.2, maxZ: -1.0, y: 2.35, name: 'Spillway Iron Net Catwalk' });

  // Sloped Iron Net Access Ramp from Boat Dock (Y=1.4) up to Iron Net Catwalk (Y=2.35)
  const rampGeo = new THREE.PlaneGeometry(4.4, 3.2);
  rampGeo.rotateX(-Math.PI / 2);
  const dockNetRamp = new THREE.Mesh(rampGeo, ironGrateMat);
  dockNetRamp.rotation.z = 0.21;
  dockNetRamp.position.set(-45, 1.88, -0.2);
  scene.add(dockNetRamp);
  ramps.push({
    minX: -47.2,
    maxX: -42.8,
    minZ: -1.8,
    maxZ: 1.4,
    axis: 'x',
    startY: 1.4,
    endY: 2.35,
    name: 'Iron Net Access Ramp',
  });

  // Iron Net-to-Plaza Steel Staircase linking East End of Iron Net Catwalk (Y=2.35) up to Main Entrance Plaza (Y=8.0)
  const eastNetStairLen = Math.hypot(6.7, 5.65);
  const eastNetStair = new THREE.Mesh(new THREE.BoxGeometry(eastNetStairLen, 0.35, 3.6), steelMat);
  eastNetStair.position.set(15.15, 5.18, -2.3);
  eastNetStair.rotation.z = Math.atan2(5.65, 6.7);
  scene.add(eastNetStair);
  for (const nz of [-4.0, -0.6]) {
    const nRail = new THREE.Mesh(new THREE.BoxGeometry(eastNetStairLen, 0.95, 0.12), rustIronMat);
    nRail.position.set(15.15, 5.85, nz);
    nRail.rotation.z = Math.atan2(5.65, 6.7);
    scene.add(nRail);
  }
  ramps.push({
    minX: 11.8,
    maxX: 18.5,
    minZ: -4.2,
    maxZ: -0.4,
    axis: 'x',
    startY: 2.35,
    endY: 8.0,
    name: 'Iron Net Plaza Staircase',
  });

  // Rusted Iron Support Struts, Diagonal Cantilever Brackets & Solid Safety Handrails along the Iron Net Platform
  for (let rx = -60; rx <= 12; rx += 6) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6), rustIronMat);
    post.position.set(rx, 2.9, -0.5);
    scene.add(post);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 3.6), rustIronMat);
    strut.position.set(rx, 2.24, -2.3);
    scene.add(strut);
    const diagBrace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.2), rustIronMat);
    diagBrace.position.set(rx, 1.4, -2.9);
    diagBrace.rotation.x = 0.55;
    scene.add(diagBrace);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(73.2, 0.08, 0.08), rustIronMat);
  topRail.position.set(-24.6, 3.45, -0.5);
  scene.add(topRail);
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(73.2, 0.06, 0.06), rustIronMat);
  midRail.position.set(-24.6, 2.95, -0.5);
  scene.add(midRail);
  // Solid rail collision segments leaving X=-47.2..-42.8 open for the Boat Dock Ramp!
  walls.push(
    { minX: -61.2, maxX: -47.2, minY: 2.35, maxY: 3.6, minZ: -0.6, maxZ: -0.4 },
    { minX: -42.8, maxX: 11.8, minY: 2.35, maxY: 3.6, minZ: -0.6, maxZ: -0.4 }
  );

  // =========================================================
  // 4. INTERIOR ROOMS: SPINE CORRIDOR, MAIN CONTROL & PIPE HALL
  // =========================================================
  const vaultDoorLeafMat = new THREE.MeshStandardMaterial({
    map: tex.vaultDoorTex,
    roughness: 0.28,
    metalness: 0.85,
    envMapIntensity: 1.45,
  });
  const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.82 });
  const { material: doorHoloMat } = createHologramEnergyMaterial(0x00f0ff, 0.36);
  hologramMaterials.push(doorHoloMat);

  const brickMat = new THREE.MeshStandardMaterial({
    map: tex.brickWall.map,
    normalMap: tex.brickWall.normalMap,
    roughness: 0.88,
    metalness: 0.04,
  });

  const addSpecialDoor = (
    id: string,
    label: string,
    x: number,
    y: number,
    z: number,
    axis: 'x' | 'z',
    startOpen = false,
    overheadLines?: string[],
    subIcon?: 'coffee'
  ) => {
    const frameGroup = new THREE.Group();
    frameGroup.position.set(x, y, z);
    if (axis === 'z') frameGroup.rotation.y = Math.PI / 2;

    const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.05, 0.96), doorFrameMat);
    leftJamb.position.set(-2.12, 2.52, 0);
    const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.05, 0.96), doorFrameMat);
    rightJamb.position.set(2.12, 2.52, 0);
    const header = new THREE.Mesh(new THREE.BoxGeometry(4.9, 1.35, 0.96), doorFrameMat);
    header.position.set(0, 5.5, 0);

    // Biometric Scanner Pylon Strips + Top Status Beacon Strip
    const jambStripL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.7, 1.02), emFinMat);
    jambStripL.position.set(-1.82, 2.45, 0);
    const jambStripR = jambStripL.clone();
    jambStripR.position.set(1.82, 2.45, 0);

    const statusMat = new THREE.MeshBasicMaterial({ color: startOpen ? 0x00f0ff : 0xf43f5e });
    const statusStrip = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 1.04), statusMat);
    statusStrip.position.set(0, 4.82, 0);

    frameGroup.add(leftJamb, rightJamb, header, jambStripL, jambStripR, statusStrip);

    if (overheadLines) {
      const hTex = tex.createSignTexture(overheadLines, {
        bg: '#09111e',
        fg: '#38bdf8',
        fontSize: 44,
        width: 512,
        height: 160,
      });
      const hSign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.1), new THREE.MeshBasicMaterial({ map: hTex }));
      hSign.position.set(0, 5.5, 0.5);
      const hSignBack = hSign.clone();
      hSignBack.rotation.y = Math.PI;
      hSignBack.position.z = -0.5;
      frameGroup.add(hSign, hSignBack);
    }

    if (subIcon === 'coffee') {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.22, 0.36, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
      );
      cup.position.set(0, 4.72, 0.52);
      const coffee = new THREE.Mesh(
        new THREE.CircleGeometry(0.24, 12),
        new THREE.MeshBasicMaterial({ color: 0x7c2d12 })
      );
      coffee.rotation.x = -Math.PI / 2;
      coffee.position.set(0, 4.91, 0.52);
      frameGroup.add(cup, coffee);
    }
    scene.add(frameGroup);

    const leafGroup = new THREE.Group();
    const leafMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.85, 0.34), vaultDoorLeafMat);
    leafMesh.position.set(0, 2.42, 0);
    leafMesh.castShadow = true;
    const holoMembrane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.65), doorHoloMat);
    holoMembrane.position.set(0, 2.42, 0.21);
    const holoMembraneBack = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.65), doorHoloMat);
    holoMembraneBack.position.set(0, 2.42, -0.21);
    holoMembraneBack.rotation.y = Math.PI;
    leafGroup.add(leafMesh, holoMembrane, holoMembraneBack);
    if (axis === 'z') leafGroup.rotation.y = Math.PI / 2;

    const closedPos = new THREE.Vector3(x, y, z);
    const openPos = axis === 'x' ? new THREE.Vector3(x + 3.55, y, z) : new THREE.Vector3(x, y, z + 3.55);
    leafGroup.position.copy(startOpen ? openPos : closedPos);
    scene.add(leafGroup);

    const closedBounds: WallBox =
      axis === 'x'
        ? { minX: x - 1.9, maxX: x + 1.9, minY: y, maxY: y + 5.0, minZ: z - 0.5, maxZ: z + 0.5 }
        : { minX: x - 0.5, maxX: x + 0.5, minY: y, maxY: y + 5.0, minZ: z - 1.9, maxZ: z + 1.9 };

    const wallBox: WallBox = startOpen
      ? { minX: 0, maxX: 0, minY: 999, maxY: 999, minZ: 0, maxZ: 0 }
      : { ...closedBounds };
    walls.push(wallBox);

    specialDoors.push({
      id,
      label,
      mesh: leafGroup,
      closedPos,
      openPos,
      isOpen: startOpen,
      wallBox,
      closedBounds,
      statusMat,
    });

    interactives.push({
      id,
      label,
      actionText: `Actuate Cyber Airlock — ${label}`,
      type: 'door',
      targetIndex: specialDoors.length - 1,
      position: new THREE.Vector3(x, y, z),
      radius: 4.8,
    });
  };

  const addWallSign = (
    lines: string[],
    x: number,
    y: number,
    z: number,
    ry: number,
    w = 4.2,
    h = 1.6,
    bg = '#1e293b',
    fg = '#f8fafc'
  ) => {
    const st = tex.createSignTexture(lines, { bg, fg, width: 512, height: 192 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: st }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
  };

  // Partition wall along Z=-20.2 separating Spine Corridor from Main Control & Generator Pipe Hall
  // Main Control doorway at X=-24.0; Generator Pipe Hall doorway at X=+2.0; interior observation windows along Main Control!
  // Left Main Control windowed wall (X:-42..-26.2)
  addBox(15.8, 3.8, 0.6, -34.1, 9.9, -20.2, cleanConcreteMat, true);
  addBox(15.8, 2.2, 0.6, -34.1, 16.1, -20.2, cleanConcreteMat, true);
  addBox(15.2, 3.2, 0.18, -34.1, 13.4, -20.2, glassMat, false, false);
  // Right Main Control windowed wall (X:-21.8..-8.0)
  addBox(13.8, 3.8, 0.6, -14.9, 9.9, -20.2, cleanConcreteMat, true);
  addBox(13.8, 2.2, 0.6, -14.9, 16.1, -20.2, cleanConcreteMat, true);
  addBox(13.2, 3.2, 0.18, -14.9, 13.4, -20.2, glassMat, false, false);
  // Generator Pipe Hall wall sections (X:-8..-0.2 and X:4.2..12)
  addBox(7.8, 9.2, 0.6, -4.1, 12.6, -20.2, cleanConcreteMat, true);
  addBox(7.8, 9.2, 0.6, 8.1, 12.6, -20.2, cleanConcreteMat, true);
  // Divider between Main Control (X:-42..-8) and Generator Pipe Hall (X:-8..12) with open 4.2m connecting doorway (Z:-28.0..-23.8)
  addBox(0.6, 9.2, 3.8, -8, 12.6, -29.9, cleanConcreteMat, true);
  addBox(0.6, 9.2, 3.6, -8, 12.6, -22.0, cleanConcreteMat, true);
  addBox(0.6, 4.0, 4.4, -8, 15.2, -25.9, cleanConcreteMat, true);
  addWallSign(['GENERATOR', 'PIPE HALL →'], -8.35, 13.8, -25.9, -Math.PI / 2, 3.8, 1.0, '#1e293b', '#38bdf8');
  addWallSign(['← MAIN', 'CONTROL'], -7.65, 13.8, -25.9, Math.PI / 2, 3.8, 1.0, '#1e293b', '#facc15');
  // Pipe Hall east wall (X=11.9, Z:-31.5..-20.1)
  addBox(0.6, 9.2, 11.4, 11.9, 12.6, -25.8, cleanConcreteMat, true);

  // Special Blast Doors in Corridor Partition (both start OPEN for smooth navigation)
  addSpecialDoor('door_main_control', 'Main Control Blast Door', -24.0, 8.0, -20.2, 'x', true, ['MAIN CONTROL']);
  addSpecialDoor('door_pipe_hall', 'Generator Pipe Hall Door', 2.0, 8.0, -20.2, 'x', true, ['GENERATOR ROOM']);

  // ---- SPINE CORRIDOR (X:-42..12, Z:-20..-8.2, Y=8) — Screenshot 183043 & 183051 ----
  const redLaneMat = new THREE.MeshStandardMaterial({ map: tex.arrowRed, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1 });
  const greenLaneMat = new THREE.MeshStandardMaterial({ map: tex.arrowGreen, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1 });
  const grateMat = new THREE.MeshStandardMaterial({ map: tex.diamondPlate.map, normalMap: tex.diamondPlate.normalMap, roughness: 0.45, metalness: 0.75 });
  const cautionMat = new THREE.MeshBasicMaterial({ map: tex.cautionPlaque });

  for (let lx = -38; lx <= 8; lx += 4) {
    const rPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.8), redLaneMat);
    rPlane.rotation.x = -Math.PI / 2;
    rPlane.rotation.z = Math.PI / 2;
    rPlane.position.set(lx, 8.026, -15.5);
    scene.add(rPlane);

    const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.8), greenLaneMat);
    gPlane.rotation.x = -Math.PI / 2;
    gPlane.rotation.z = Math.PI / 2;
    gPlane.position.set(lx, 8.028, -12.5);
    scene.add(gPlane);

    const grate = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.0), grateMat);
    grate.rotation.x = -Math.PI / 2;
    grate.position.set(lx, 8.022, -14.0);
    scene.add(grate);

    if (lx % 8 === 0) {
      const cPlaque = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.85), cautionMat);
      cPlaque.rotation.x = -Math.PI / 2;
      cPlaque.position.set(lx, 8.04, -14.0);
      scene.add(cPlaque);
    }
  }

  // Spine Corridor Signage & Interactive Boards (Screenshot 183051)
  const buyPointsBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 2.4),
    new THREE.MeshBasicMaterial({ map: tex.buyPointsBoard })
  );
  buyPointsBoard.position.set(-14.5, 10.6, -19.85);
  scene.add(buyPointsBoard);

  const loadoutBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 2.5),
    new THREE.MeshBasicMaterial({ map: tex.loadoutBoard })
  );
  loadoutBoard.position.set(-33.5, 10.6, -19.85);
  scene.add(loadoutBoard);

  // Louvered HVAC Wall Vents along upper Spine Corridor walls
  const ventMat = new THREE.MeshStandardMaterial({ map: tex.louverVent, roughness: 0.45, metalness: 0.6 });
  for (const vx of [-34, -20, -4, 6]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 0.2), ventMat);
    vent.position.set(vx, 15.6, -19.82);
    scene.add(vent);
  }

  // Ceiling recessed light panels + Double-sided Hanging Water Level Monitor + CCTV Camera
  const lightPanelMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (let cx = -36; cx <= 8; cx += 9) {
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), lightPanelMat);
    lp.rotation.x = Math.PI / 2;
    lp.position.set(cx, 17.02, -14.0);
    scene.add(lp);
  }

  const hangingScreen = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 2.1, 0.25),
    [
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      new THREE.MeshBasicMaterial({ map: monitors.waterScreenTex }),
      new THREE.MeshBasicMaterial({ map: monitors.waterScreenTex }),
    ]
  );
  hangingScreen.position.set(-15, 14.8, -14.0);
  hangingScreen.rotation.y = Math.PI / 2;
  scene.add(hangingScreen);

  // Corner CCTV Security Camera
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.26, 0.68), cleanConcreteMat);
  camBody.position.set(10.5, 16.4, -9.2);
  camBody.rotation.set(0.35, -0.6, 0);
  scene.add(camBody);

  // Server Racks with blinking LED face & Stacked Olive Ammo Crates in Spine Corridor
  const serverMat = new THREE.MeshStandardMaterial({ map: tex.serverRackTex, roughness: 0.35, metalness: 0.65 });
  for (let sx = -39; sx <= -32; sx += 2.2) {
    addBox(1.4, 3.8, 1.2, sx, 9.9, -9.8, serverMat, true, false);
  }
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x3f4d36, roughness: 0.75, metalness: 0.2 });
  addBox(1.6, 1.1, 1.2, -4, 8.55, -10.2, crateMat, true, false);
  addBox(1.4, 0.9, 1.0, -4, 9.55, -10.2, crateMat, false, false);
  addBox(1.6, 1.1, 1.2, 5.5, 8.55, -10.2, crateMat, true, false);

  // Sandbag Checkpoints tucked cleanly along North/South walls so East Plaza Exit runway stays wide open!
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.92 });
  addBox(3.4, 1.05, 1.0, 6.4, 8.52, -9.3, sandbagMat, true, false);
  addBox(3.4, 1.05, 1.0, 6.4, 8.52, -18.8, sandbagMat, true, false);
  addWallSign(['MAIN PLAZA', 'EXIT →'], 11.4, 13.9, -13.9, -Math.PI / 2, 4.4, 1.15, '#0f172a', '#4ade80');
  addWallSign(['← MAIN HALL', '(ATRIUM)'], -41.4, 14.0, -15.2, Math.PI / 2, 4.8, 1.25, '#0f172a', '#38bdf8');

  // ---- MAIN CONTROL ROOM (X:-41..-8, Z:-31.6..-20.5) — Screenshots 6, 8, 9, 10, 11, 13 ----
  // Recessed diamondPlate central metal floor pit outlined cleanly by continuous yellow-and-black hazard stripe border
  const diamondFloorMat = new THREE.MeshStandardMaterial({
    map: tex.diamondPlate.map,
    normalMap: tex.diamondPlate.normalMap,
    roughness: 0.42,
    metalness: 0.72,
    envMapIntensity: 1.2,
  });
  const diamondPit = new THREE.Mesh(new THREE.PlaneGeometry(29.0, 7.6), diamondFloorMat);
  diamondPit.rotation.x = -Math.PI / 2;
  diamondPit.position.set(-24.5, 8.03, -25.8);
  diamondPit.receiveShadow = true;
  scene.add(diamondPit);

  const hazardBorderMat = new THREE.MeshBasicMaterial({ map: tex.hazardStripe });
  for (const [hx, hz, hw, hd] of [
    [-24.5, -21.85, 29.8, 0.42],
    [-24.5, -29.75, 29.8, 0.42],
    [-39.2, -25.8, 0.42, 8.32],
    [-9.8, -25.8, 0.42, 8.32],
  ] as Array<[number, number, number, number]>) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(hw, hd), hazardBorderMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(hx, 8.045, hz);
    scene.add(strip);
  }

  // 4 Angled Foreground Control Island Consoles (incl. NUKE ALL PLAYERS console!)
  const consoleBaseMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.38, metalness: 0.68 });
  const consoleScreenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const islandConsoles: Array<{ x: number; z: number; ry: number; isNuke?: boolean }> = [
    { x: -34.5, z: -24.5, ry: 0.14 },
    { x: -28.0, z: -24.8, ry: 0.05 },
    { x: -21.0, z: -24.8, ry: -0.05 },
    { x: -14.5, z: -24.5, ry: -0.14, isNuke: true },
  ];
  const buttonInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.18, 0.08, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    islandConsoles.length * 6
  );
  const bDummy = new THREE.Object3D();
  const bCol = new THREE.Color();
  const btnPalette = [0xef4444, 0xfacc15, 0x38bdf8, 0x22c55e, 0xf97316, 0xef4444];
  let bIdx = 0;

  islandConsoles.forEach((ic) => {
    const ig = new THREE.Group();
    ig.position.set(ic.x, 8.0, ic.z);
    ig.rotation.y = ic.ry;
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.12, 1.3), consoleBaseMat);
    base.position.y = 0.56;
    ig.add(base);
    walls.push({ minX: ic.x - 1.9, maxX: ic.x + 1.9, minY: 8.0, maxY: 9.3, minZ: ic.z - 0.7, maxZ: ic.z + 0.7 });

    if (ic.isNuke) {
      const nPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 1.05),
        new THREE.MeshBasicMaterial({ map: tex.nukeConsoleTex })
      );
      nPlate.position.set(0, 1.15, 0.05);
      nPlate.rotation.x = -Math.PI / 2.6;
      ig.add(nPlate);

      const nukeBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.22, 16),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 1.5 })
      );
      nukeBtn.position.set(0.9, 1.24, 0.28);
      ig.add(nukeBtn);
    } else {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.65), consoleScreenMat);
      panel.position.set(0, 1.16, 0.12);
      panel.rotation.x = -Math.PI / 3;
      ig.add(panel);
    }
    scene.add(ig);

    for (let k = 0; k < 6; k++) {
      bDummy.position.set(ic.x - 1.2 + k * 0.48, 9.15, ic.z + 0.36);
      bDummy.updateMatrix();
      buttonInst.setMatrixAt(bIdx, bDummy.matrix);
      bCol.setHex(btnPalette[k]);
      buttonInst.setColorAt(bIdx, bCol);
      bIdx++;
    }
  });
  buttonInst.instanceMatrix.needsUpdate = true;
  if (buttonInst.instanceColor) buttonInst.instanceColor.needsUpdate = true;
  scene.add(buttonInst);

  interactives.push(
    {
      id: 'nuke_console',
      label: 'NUKE ALL PLAYERS Console',
      actionText: 'Trigger Strategic Defense Strike (1×)',
      type: 'nuke',
      position: new THREE.Vector3(-14.5, 8.0, -24.0),
      radius: 3.8,
    },
    {
      id: 'facility_secondary_control',
      label: 'Secondary SCADA Telemetry Desk',
      actionText: 'Synchronize Hydro Telemetry & Boost Units (+10 pts)',
      type: 'facility_station',
      extraId: 'secondary_control',
      position: new THREE.Vector3(-28.0, 8.0, -24.8),
      radius: 4.0,
    }
  );

  // North Wall Lower Consoles, Green "Click to toggle" Switch, Red "SELF DESTRUCTION" Button & 3 Safety Plaques
  for (const nx of [-34, -29, -24.5, -20, -15]) {
    addBox(4.2, 1.1, 1.2, nx, 8.55, -30.9, consoleBaseMat, true, false);
  }
  const addNorthPlaque = (map: THREE.Texture, x: number, y: number, z: number, w: number, h: number, rx = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
    m.position.set(x, y, z);
    m.rotation.x = rx;
    scene.add(m);
  };
  addNorthPlaque(tex.securityNoticeTex, -34.0, 10.6, -31.35, 3.8, 2.1);
  addNorthPlaque(tex.operatorNoteTex, -29.2, 10.6, -31.35, 3.8, 2.1);
  addNorthPlaque(tex.warningPlaqueTex, -20.0, 10.6, -31.35, 3.8, 2.1);
  addNorthPlaque(tex.selfDestructTex, -15.2, 9.55, -30.55, 2.6, 1.35, -0.45);

  const selfDestructDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 1.6 })
  );
  selfDestructDome.position.set(-15.2, 9.22, -30.15);
  scene.add(selfDestructDome);
  interactives.push({
    id: 'self_destruction_btn',
    label: 'SELF DESTRUCTION Switch',
    actionText: 'Trigger Emergency Structural Stress Drill (1×)',
    type: 'self_destruct',
    position: new THREE.Vector3(-15.2, 8.0, -29.6),
    radius: 3.8,
  });

  // Left & Right Side Wall Large Black Screens + East-Corner Server Bank, Creators Plaque, Corner Tree & 4 Operator PCs
  const makeMonitor = (map: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry = 0) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.2), darkSteelMat);
    frame.position.set(x, y, z);
    frame.rotation.y = ry;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
    face.position.set(0, 0, 0.12);
    frame.add(face);
    scene.add(frame);
  };
  makeMonitor(tex.sideMonitorTex, 5.8, 3.6, -41.4, 12.0, -26.0, Math.PI / 2);
  makeMonitor(tex.sideMonitorTex, 5.8, 3.6, -8.55, 12.0, -26.0, -Math.PI / 2);

  // 4 Glowing RGB Server Racks + Creators Plaque + Potted Tree in East Corner
  const ctrlServerMat = new THREE.MeshStandardMaterial({ map: tex.serverRackTex, roughness: 0.32, metalness: 0.72 });
  for (const sx of [-11.5, -10.1]) {
    for (const sz of [-29.8, -28.0]) {
      addBox(1.15, 3.9, 1.35, sx, 9.95, sz, ctrlServerMat, true, false);
    }
  }
  const creatorsSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.6),
    new THREE.MeshBasicMaterial({ map: tex.creatorsPlaqueTex })
  );
  creatorsSign.position.set(-10.8, 12.8, -31.35);
  scene.add(creatorsSign);

  // Potted Green Corner Tree (Screenshot 6)
  addBox(1.4, 0.8, 1.4, -39.8, 8.4, -29.8, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }), true, false);
  const cTreeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.2, 7), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
  cTreeTrunk.position.set(-39.8, 9.8, -29.8);
  const cTreeCrown = new THREE.Mesh(new THREE.SphereGeometry(1.15, 9, 8), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 }));
  cTreeCrown.position.set(-39.8, 11.4, -29.8);
  scene.add(cTreeTrunk, cTreeCrown);

  // 4 White PC Workstations + Blue Monitors + Rolling Chairs along South Control Desk Row (Screenshot 9)
  const whiteDeskMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  const chairBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 });
  const blueMonMat = new THREE.MeshBasicMaterial({ map: tex.pcScreenTex });
  for (const px of [-37.0, -33.2, -16.8, -13.0]) {
    addBox(2.4, 0.9, 1.15, px, 8.45, -21.8, whiteDeskMat, true, false);
    const mon = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.68), blueMonMat);
    mon.position.set(px, 9.35, -21.65);
    mon.rotation.y = Math.PI;
    scene.add(mon);
    addBox(0.85, 1.25, 0.8, px, 8.65, -22.75, chairBlackMat, false, false);
  }

  // Overhead Silver HVAC Duct Box across Control Room Ceiling + 6 Giant Overhead Live Screens
  addBox(30, 1.1, 1.6, -24.5, 16.5, -23.0, steelMat, false, false);
  makeMonitor(monitors.quotaScreenTex, 4.6, 3.2, -37.8, 13.8, -31.0, 0.2);
  makeMonitor(monitors.statusScreenTex, 4.4, 3.2, -32.6, 13.8, -31.3, 0.08);
  makeMonitor(monitors.turbineScreenTex, 5.2, 3.5, -27.2, 13.8, -31.4, 0);
  makeMonitor(monitors.flowScreenTex, 3.2, 3.4, -22.2, 13.8, -31.4, 0);
  makeMonitor(monitors.waterScreenTex, 5.2, 3.3, -17.2, 13.8, -31.3, -0.08);
  makeMonitor(monitors.primaryScreenTex, 4.8, 3.2, -11.8, 13.8, -31.0, -0.2);

  // Control Room Ceiling Light + Red Emergency Alarm Beacons (within 6-PointLight budget)
  const controlRoomLight = new THREE.PointLight(0xe0f2fe, 15, 34, 1.3);
  controlRoomLight.position.set(-24.5, 16.0, -25.5);
  scene.add(controlRoomLight);

  for (const bx of [-36, -24, -13]) {
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(bx, 16.7, -26.0);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff2222 })
    );
    beaconGroup.add(bulb);
    scene.add(beaconGroup);
    alarmBeacons.push(beaconGroup);
  }
  const centralAlarmLight = new THREE.PointLight(0xff1e1e, 0, 36, 1.3);
  centralAlarmLight.position.set(-24, 15.8, -26.0);
  scene.add(centralAlarmLight);
  alarmLights.push(centralAlarmLight);

  // ---- GENERATOR ORANGE PIPE HALL (X:-7.5..11.5, Z:-31.5..-20.5) ----
  // Concrete jersey divider & giant orange pipes leave wide unobstructed aisles at X=-7.7..-4.0 & X=9.0..11.6 + Steel Crossover Catwalk!
  addBox(13.0, 0.8, 0.5, 2.5, 8.4, -23.6, cleanConcreteMat, true, false); // Concrete jersey wall (X:-4..9)
  for (let rx = -3.8; rx <= 8.8; rx += 3.15) {
    addBox(0.1, 0.9, 0.1, rx, 9.2, -23.6, steelMat, false, false);
  }
  addBox(13.0, 0.08, 0.08, 2.5, 9.6, -23.6, steelMat, false, false); // Safety handrail

  const pipeHallFlowUniforms: PipeFlowUniforms[] = [];
  for (const pz of [-27.4, -25.1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 12.6, 16), orangePipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(2.5, 7.95, pz);
    scene.add(pipe);
    walls.push({ minX: -3.8, maxX: 8.8, minY: 7.1, maxY: 9.0, minZ: pz - 0.95, maxZ: pz + 0.95 });

    // Illuminated Acrylic Flow Sight-Glass Collar at X=-1.2 (clear of Crossover Catwalk X=1..4)
    const phFlowMat = createPipeFlowMaterial(0x0ea5e9);
    pipeHallFlowUniforms.push(phFlowMat.uniforms);
    const phSight = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.2, 16, 1, true), phFlowMat.material);
    phSight.rotation.z = Math.PI / 2;
    phSight.position.set(-1.2, 7.95, pz);
    phSight.renderOrder = 3;
    scene.add(phSight);

    for (let fx = -2.8; fx <= 8.0; fx += 3.6) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.28, 16), steelMat);
      flange.rotation.z = Math.PI / 2;
      flange.position.set(fx, 7.95, pz);
      scene.add(flange);
    }
  }

  // Steel Crossover Catwalk spanning cleanly over both Giant Orange Pipes (X=1.0..4.0)
  addBox(3.0, 0.25, 3.8, 2.5, 9.28, -26.25, darkSteelMat, false, false);
  floors.push({ minX: 1.0, maxX: 4.0, minZ: -28.2, maxZ: -24.4, y: 9.4, name: 'Pipe Hall Crossover' });
  const pipeRampN = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 2.1), steelMat);
  pipeRampN.position.set(2.5, 8.7, -28.9);
  pipeRampN.rotation.x = Math.atan2(1.4, 1.5);
  const pipeRampS = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 2.1), steelMat);
  pipeRampS.position.set(2.5, 8.7, -23.6);
  pipeRampS.rotation.x = -Math.atan2(1.4, 1.5);
  scene.add(pipeRampN, pipeRampS);
  ramps.push(
    { minX: 1.0, maxX: 4.0, minZ: -29.6, maxZ: -28.1, axis: 'z', startY: 8.0, endY: 9.4, name: 'Pipe Catwalk North Stairs' },
    { minX: 1.0, maxX: 4.0, minZ: -24.5, maxZ: -22.9, axis: 'z', startY: 9.4, endY: 8.0, name: 'Pipe Catwalk South Stairs' }
  );

  // Red 4-Post Lattice Gantry Crane + Grey Overhead Gantry Beams
  for (const gx of [-6.2, 9.8]) {
    for (const gz of [-29.6, -23.0]) {
      addBox(0.55, 8.2, 0.55, gx, 12.1, gz, redTrussMat, false, false);
    }
    addBox(0.45, 0.55, 7.2, gx, 16.1, -26.3, cleanConcreteMat, false, false);
  }
  addBox(16.6, 0.55, 0.55, 1.8, 16.1, -29.6, cleanConcreteMat, false, false);
  addBox(16.6, 0.55, 0.55, 1.8, 16.1, -23.0, cleanConcreteMat, false, false);

  // Giant Grey Horizontal Pressure Tank / Boiler on steel saddles (clearance below minY=9.75 so aisles remain walkable) + Console clear of aisle
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 6.4, 18), cleanConcreteMat);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(7.6, 11.5, -29.4);
  scene.add(boiler);
  addBox(0.35, 1.8, 1.2, 4.7, 8.9, -29.4, darkSteelMat, true, false);
  addBox(0.35, 1.8, 1.2, 10.5, 8.9, -29.4, darkSteelMat, true, false);
  walls.push({ minX: 4.4, maxX: 10.8, minY: 9.75, maxY: 13.25, minZ: -31.15, maxZ: -27.65 });

  // 2 Cylindrical Synchronous Turbo-Generator Units (SG-1 & SG-2) mounted directly over the Penstock Manifolds (X=6.2)
  const genCopperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.34, metalness: 0.78 });
  const genCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const [gz, gIdx] of [[-27.4, 1], [-25.1, 2]] as Array<[number, number]>) {
    const sg = new THREE.Group();
    sg.position.set(6.2, 8.0, gz);
    const stator = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.5, 16), darkSteelMat);
    stator.position.y = 1.65;
    stator.castShadow = true;
    const exciterHalo = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.06, 8, 20), genCyanMat);
    exciterHalo.rotation.x = Math.PI / 2;
    exciterHalo.position.y = 2.18;
    const rotorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.75, 0.48, 12), genCopperMat);
    rotorCap.position.y = 2.62;
    sg.add(stator, exciterHalo, rotorCap);
    // Copper vertical busbars rising from Z=-26.9/-25.1 clear of the north boiler to overhead busduct
    const busZ = gIdx === 1 ? 0.5 : 0.0;
    for (const bx of [-0.32, 0.32]) {
      const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.4, 8), genCopperMat);
      bus.position.set(bx, 4.7, busZ);
      sg.add(bus);
    }
    scene.add(sg);
    walls.push({ minX: 5.1, maxX: 7.3, minY: 9.05, maxY: 10.6, minZ: gz - 1.0, maxZ: gz + 1.0 });
  }
  addBox(7.2, 0.42, 0.75, 6.2, 14.9, -26.0, genCopperMat, false, false);
  addWallSign(['TURBINE & GENERATOR ROOM', 'SG-1 & SG-2 SYNCHRONOUS UNITS'], 2.0, 13.6, -31.4, 0, 5.6, 1.3, '#0f172a', '#38bdf8');

  addBox(3.6, 1.15, 1.1, -2.4, 8.58, -30.5, consoleBaseMat, true, false);
  const pipeHallConsoleScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.72),
    new THREE.MeshBasicMaterial({ map: monitors.turbineScreenTex })
  );
  pipeHallConsoleScreen.position.set(-2.4, 9.35, -30.2);
  pipeHallConsoleScreen.rotation.x = -Math.PI / 3.4;
  scene.add(pipeHallConsoleScreen);
  const pipeLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.55, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xef4444 })
  );
  pipeLever.position.set(-1.0, 9.4, -30.3);
  pipeLever.rotation.z = -0.3;
  scene.add(pipeLever);
  interactives.push({
    id: 'facility_secondary_generator',
    label: 'Secondary Generator Exciter Console',
    actionText: 'Repair & Synchronize All 5 Secondary Turbines',
    type: 'facility_station',
    extraId: 'secondary_generator',
    position: new THREE.Vector3(-2.4, 8.0, -30.2),
    radius: 4.2,
  });

  const fpSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.05),
    new THREE.MeshBasicMaterial({ map: tex.firePointSign })
  );
  fpSign.position.set(11.65, 10.6, -24.8);
  fpSign.rotation.y = -Math.PI / 2;
  scene.add(fpSign);
  const extinguisherMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.4 });
  const extPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.0, 10), extinguisherMat);
  extPipe.position.set(11.4, 8.5, -24.8);
  scene.add(extPipe);

  // =========================================================
  // 5. LEFT WING: REDESIGNED GRAND ATRIUM LOBBY (MAIN HALL) & MULTI-EXIT HUB
  // =========================================================
  // Grand Atrium Floor at Y=8 (X:-68..-42, Z:-32..-8)
  addBox(26, 0.8, 24, -55, 7.6, -20, floorTileMat, false);
  floors.push({ minX: -68, maxX: -42, minZ: -32, maxZ: -8, y: 8.0, name: 'Grand Atrium Lobby' });

  // High 2-story Atrium Roof framed around Luminous Skylight Bays (Y=22.0)
  addBox(26, 1.2, 6.5, -55, 22.0, -28.75, damConcreteMat, false);
  addBox(26, 1.2, 6.5, -55, 22.0, -11.25, damConcreteMat, false);
  addBox(6.5, 1.2, 11.0, -64.75, 22.0, -20.0, damConcreteMat, false);
  addBox(6.5, 1.2, 11.0, -45.25, 22.0, -20.0, damConcreteMat, false);
  addBox(13.2, 0.35, 11.2, -55.0, 22.0, -20.0, glassMat, false, false);
  for (const tx of [-59, -55, -51]) {
    addBox(0.35, 0.7, 11.2, tx, 21.55, -20.0, darkSteelMat, false, false);
  }
  floors.push({ minX: -68, maxX: -42, minZ: -32, maxZ: -8, y: 22.6, name: 'Atrium Roof' });
  // Steel Roof Stairway linking Powerhouse Roof (Y=18.6) up to Atrium Roof (Y=22.6) + Perimeter Safety Railings
  const atriumStairLen = Math.hypot(6.0, 4.0);
  const atriumStairDeck = new THREE.Mesh(new THREE.BoxGeometry(atriumStairLen, 0.35, 3.8), steelMat);
  atriumStairDeck.position.set(-40.0, 20.5, -24.5);
  atriumStairDeck.rotation.z = -Math.atan2(4.0, 6.0);
  scene.add(atriumStairDeck);
  ramps.push({
    minX: -43.0,
    maxX: -37.0,
    minZ: -26.5,
    maxZ: -22.5,
    axis: 'x',
    startY: 22.6,
    endY: 18.6,
    name: 'Atrium Roof Access Stairs',
  });
  addBox(26, 0.9, 0.4, -55, 23.05, -31.8, darkSteelMat, true, false);
  addBox(26, 0.9, 0.4, -55, 23.05, -8.2, darkSteelMat, true, false);
  addBox(0.4, 0.9, 24, -67.8, 23.05, -20.0, darkSteelMat, true, false);
  addBox(0.4, 0.9, 5.5, -42.2, 23.05, -29.25, darkSteelMat, true, false);
  addBox(0.4, 0.9, 14.5, -42.2, 23.05, -15.25, darkSteelMat, true, false);

  // SOUTH WALL (Z=-8.2): Towering 2-Story Curtain Wall with WIDE OPEN 8m WATERFRONT PORTAL (X:-59..-51, Y:8..13.5)!
  addBox(9.0, 13.5, 0.25, -63.5, 15.0, -8.2, glassMat, true, false);
  addBox(9.0, 13.5, 0.25, -46.5, 15.0, -8.2, glassMat, true, false);
  addBox(8.2, 8.2, 0.25, -55.0, 17.6, -8.2, glassMat, false, false); // Transom above open doorway
  for (const mx of [-67.5, -63.2, -59.1, -50.9, -46.8, -42.5]) {
    addBox(0.55, 14, 0.55, mx, 15, -8.2, damConcreteMat, true);
  }
  addBox(8.6, 0.55, 0.7, -55.0, 13.7, -8.2, darkSteelMat, false, false);
  addWallSign(['WATERFRONT BALCONY', '& BOAT DOCK ↓'], -55.0, 14.7, -8.62, Math.PI, 5.2, 1.25, '#0f172a', '#38bdf8');
  addWallSign(['MAIN HALL', 'ENTRANCE ↑'], -55.0, 14.7, -7.78, 0, 4.8, 1.2, '#0f172a', '#4ade80');

  // Exterior Waterfront Balcony Deck outside Main Hall South Portal (X:-67.5..-43.5, Z:-8.2..-4.2, Y=8.0)
  addBox(24.0, 0.7, 4.0, -55.5, 7.65, -6.2, cleanConcreteMat, false);
  floors.push({ minX: -67.5, maxX: -43.5, minZ: -8.2, maxZ: -4.2, y: 8.0, name: 'Atrium Waterfront Balcony' });
  // Balcony Safety Railings (open at X:-67.5..-61.5 for Boat Dock Descent Ramp!)
  addBox(18.0, 0.14, 0.16, -52.5, 9.0, -4.3, steelMat, true, false);
  addBox(0.16, 0.14, 4.0, -43.6, 9.0, -6.2, steelMat, true, false);
  for (let brx = -61.5; brx <= -43.5; brx += 3.0) {
    addBox(0.12, 1.05, 0.12, brx, 8.52, -4.3, darkSteelMat, false, false);
  }

  // Boat Dock Descent Ramp (X:-67.5..-61.5, Z:-4.4..+1.6, descending Y=8.0 -> Y=1.4 onto Boat Dock!)
  const dockRampMesh = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.5, 8.94), cleanConcreteMat);
  dockRampMesh.position.set(-64.5, 4.46, -1.55);
  dockRampMesh.rotation.x = Math.atan2(6.6, 6.0);
  dockRampMesh.castShadow = true;
  dockRampMesh.receiveShadow = true;
  scene.add(dockRampMesh);
  for (const rSide of [-67.35, -61.65]) {
    const rampRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 8.94), steelMat);
    rampRail.position.set(rSide, 5.2, -1.55);
    rampRail.rotation.x = Math.atan2(6.6, 6.0);
    scene.add(rampRail);
  }
  ramps.push({
    minX: -67.5,
    maxX: -61.5,
    minZ: -4.4,
    maxZ: 1.6,
    axis: 'z',
    startY: 8.0,
    endY: 1.4,
    name: 'Atrium Boat Dock Ramp',
  });

  // EAST ATRIUM WALL (X=-42): Wide 8.0m Architectural Concourse Passage to Spine Corridor (Z:-19.2..-11.2, Y:8..14.8)
  addBox(0.7, 14, 12.8, -42, 15, -25.6, cleanConcreteMat, true);
  addBox(0.7, 14, 3.2, -42, 15, -9.6, cleanConcreteMat, true);
  addBox(0.7, 7.2, 8.2, -42, 18.4, -15.2, cleanConcreteMat, true);
  addBox(0.9, 6.8, 0.6, -42, 11.4, -19.2, darkSteelMat, false, false);
  addBox(0.9, 6.8, 0.6, -42, 11.4, -11.2, darkSteelMat, false, false);
  addWallSign(['POWERHOUSE', '& CONTROL →'], -42.42, 13.9, -15.2, -Math.PI / 2, 5.0, 1.25, '#0f172a', '#4ade80');

  // Architectural Dam Heritage Plaque mounted flush on East Atrium Wall North of Concourse (zero roof/room intersection)
  addBox(0.28, 3.2, 6.2, -42.45, 16.5, -25.8, damConcreteMat, false, false);
  addWallSign(['TUPLETOP DAM', 'JOIN THE CREW'], -42.62, 16.5, -25.8, -Math.PI / 2, 5.4, 2.1, '#94a3b8', '#0f172a');

  // WEST ATRIUM WALL (X=-68): Wide 7.0m Open Crane Yard Exit Portal at Z:-31.8..-24.8!
  addBox(0.7, 14, 16.8, -68, 15, -16.4, cleanConcreteMat, true);
  addBox(0.7, 4.5, 7.2, -68, 19.75, -28.3, cleanConcreteMat, true);
  addBox(0.9, 9.5, 0.5, -68, 12.75, -24.8, darkSteelMat, false, false);
  addWallSign(['← CRANE YARD', 'EXIT RAMP'], -67.5, 16.2, -28.3, Math.PI / 2, 5.0, 1.3, '#0f172a', '#facc15');

  // Visible Sloped Concrete Ramp from Main Hall (Y=8.0) up through West Portal into Crane Yard (Y=12.0)
  const yardRampMesh = new THREE.Mesh(new THREE.BoxGeometry(8.94, 0.55, 6.6), cleanConcreteMat);
  yardRampMesh.position.set(-68.0, 9.76, -28.3);
  yardRampMesh.rotation.z = -Math.atan2(4.0, 8.0);
  yardRampMesh.castShadow = true;
  yardRampMesh.receiveShadow = true;
  scene.add(yardRampMesh);
  for (const yrZ of [-31.4, -25.2]) {
    const yRail = new THREE.Mesh(new THREE.BoxGeometry(8.94, 0.95, 0.12), steelMat);
    yRail.position.set(-68.0, 10.55, yrZ);
    yRail.rotation.z = -Math.atan2(4.0, 8.0);
    scene.add(yRail);
  }

  // Back Brick-Pilastered Recessed Alcove (Z=-28.4) with OPEN side-by-side BREAK ROOM & CAFETERIA Doors!
  addBox(1.8, 6.4, 1.2, -60.2, 11.2, -28.4, brickMat, true, false);
  addBox(1.8, 6.4, 1.2, -53.5, 11.2, -28.4, cleanConcreteMat, true, false);
  addBox(2.2, 6.4, 1.2, -46.8, 11.2, -28.4, brickMat, true, false);
  addBox(15.2, 7.0, 1.2, -53.5, 17.9, -28.4, cleanConcreteMat, false, false);
  addSpecialDoor('door_break_1', 'Break Room Door', -56.8, 8.0, -28.4, 'x', true, ['BREAK ROOM']);
  addSpecialDoor('door_cafeteria', 'Cafeteria Vault Door', -50.2, 8.0, -28.4, 'x', true, ['CAFETERIA'], 'coffee');

  // Break Room & Cafeteria Alcove Interiors behind the twin Doors (X:-60.5..-45.5, Z:-31.8..-28.4)
  const loungeSofaMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
  const kitchenSteelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.88 });
  // Break Room: Plush sofa, rug, glowing vending machine, kitchenette & Smart TV
  const brLoungeRug = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.2), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.94 }));
  brLoungeRug.rotation.x = -Math.PI / 2;
  brLoungeRug.position.set(-56.8, 8.02, -30.1);
  scene.add(brLoungeRug);
  addBox(3.2, 0.78, 1.05, -56.9, 8.39, -31.1, loungeSofaMat, true, false); // Break sofa
  addBox(1.1, 2.25, 0.95, -59.6, 9.12, -31.0, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.5 }), true, false); // Vending machine
  const vendGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.3), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  vendGlow.position.set(-59.6, 9.4, -30.5);
  scene.add(vendGlow);
  addBox(1.8, 0.95, 0.95, -54.5, 8.48, -31.1, whiteDeskMat, true, false); // Break kitchenette + microwave
  addBox(0.7, 0.45, 0.5, -54.5, 9.18, -31.1, darkSteelMat, false, false);
  makeMonitor(tex.sideMonitorTex, 2.4, 1.35, -56.9, 10.6, -31.65, 0);
  interactives.push({
    id: 'facility_secondary_breakroom',
    label: 'Crew Break Room Lounge',
    actionText: 'Rest & Grab Supplies (+35 HP & Ammo)',
    type: 'facility_station',
    extraId: 'secondary_breakroom',
    position: new THREE.Vector3(-56.8, 8.0, -29.3),
    radius: 4.0,
  });

  // Cafeteria Serving Line: Brushed steel counter, sneeze guard, espresso machine, hot trays & cold drink case
  addBox(3.4, 0.95, 1.05, -50.6, 8.48, -31.0, kitchenSteelMat, true, false);
  addBox(3.2, 0.65, 0.1, -50.6, 9.28, -30.52, glassMat, false, false);
  addBox(0.85, 0.65, 0.55, -51.7, 9.28, -31.0, darkSteelMat, false, false); // Espresso machine
  for (let ft = 0; ft < 3; ft++) {
    const pan = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.12, 0.45),
      new THREE.MeshStandardMaterial({ color: ft === 0 ? 0xf97316 : ft === 1 ? 0x22c55e : 0xfacc15, roughness: 0.4 })
    );
    pan.position.set(-50.7 + ft * 0.78, 9.0, -30.98);
    scene.add(pan);
  }
  addBox(1.25, 2.3, 0.95, -47.2, 9.15, -31.0, kitchenSteelMat, true, false); // Cold drink display fridge
  interactives.push({
    id: 'facility_secondary_cafeteria',
    label: 'Cafeteria Serving Counter',
    actionText: 'Eat Hot Meal & Espresso (+50 HP & Full Stamina)',
    type: 'facility_station',
    extraId: 'secondary_cafeteria',
    position: new THREE.Vector3(-50.2, 8.0, -29.4),
    radius: 4.0,
  });

  // Furnished Explorable Cafeteria Dining Hall (X:-53.4..-42.4, Z:-27.8..-20.2) — Center (-49.3, 8.0, -23.3) unobstructed!
  addBox(0.4, 4.0, 2.4, -53.4, 10.0, -26.6, brickMat, true); // West dining partition North
  addBox(0.4, 4.0, 1.4, -53.4, 10.0, -20.9, brickMat, true); // West dining partition South
  addBox(2.6, 4.0, 0.4, -52.1, 10.0, -20.2, brickMat, true); // South partition West
  addBox(4.4, 4.0, 0.4, -44.7, 10.0, -20.2, brickMat, true); // South partition East
  addWallSign(['CAFETERIA', 'DINING HALL'], -49.0, 11.4, -20.0, Math.PI, 3.6, 1.0, '#1e293b', '#facc15');
  for (const tz of [-25.8, -22.2]) {
    addBox(1.8, 0.82, 1.1, -45.6, 8.41, tz, woodMat, true, false); // Dining table
    addBox(1.6, 0.46, 0.42, -45.6, 8.23, tz - 0.82, steelMat, true, false); // North bench
    addBox(1.6, 0.46, 0.42, -45.6, 8.23, tz + 0.82, steelMat, true, false); // South bench
    const pLamp = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
    pLamp.position.set(-45.6, 11.4, tz);
    scene.add(pLamp);
  }
  addBox(0.9, 1.05, 2.0, -52.4, 8.525, -26.4, consoleBaseMat, true, false); // Beverage & tray station

  // Giant Glowing White 3D Wrench Sculpture suspended above the Break Room / Cafeteria Alcove
  const wrenchGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const wrenchGroup = new THREE.Group();
  wrenchGroup.position.set(-53.5, 17.6, -26.4);
  wrenchGroup.rotation.z = -0.58;
  const wShaft = new THREE.Mesh(new THREE.BoxGeometry(0.95, 7.2, 0.45), wrenchGlowMat);
  const wHead = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.2, 0.5), wrenchGlowMat);
  wHead.position.y = 3.6;
  const wJawCut = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.56), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
  wJawCut.position.y = 4.2;
  const wTail = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.5, 16), wrenchGlowMat);
  wTail.rotation.x = Math.PI / 2;
  wTail.position.y = -3.6;
  wrenchGroup.add(wShaft, wHead, wJawCut, wTail);
  scene.add(wrenchGroup);

  // Curved Concrete Elevator Cylinder Tower on Left Atrium + Blue ↑↓ Elevator Sign
  const elevTower = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 14, 18), cleanConcreteMat);
  elevTower.position.set(-64.2, 15, -17.5);
  scene.add(elevTower);
  walls.push({ minX: -68, maxX: -60.4, minY: 8, maxY: 22, minZ: -21.5, maxZ: -13.5 });

  // Twin steel Elevator doors + Blue ↑↓ Sign on Curved Tower
  addBox(0.25, 4.4, 2.8, -60.25, 10.2, -17.5, steelMat, false, false);
  const elevSignMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 2.2),
    new THREE.MeshBasicMaterial({ map: tex.elevatorSign })
  );
  elevSignMesh.position.set(-60.08, 13.6, -17.5);
  elevSignMesh.rotation.y = Math.PI / 2;
  scene.add(elevSignMesh);

  interactives.push({
    id: 'atrium_elevator',
    label: 'Atrium Express Elevator',
    actionText: 'Ride Elevator to Powerhouse Roof',
    type: 'elevator',
    position: new THREE.Vector3(-59.2, 8.0, -17.5),
    radius: 4.0,
  });

  // Powerhouse Roof Elevator Return Terminal
  addBox(1.4, 2.6, 1.4, -38.0, 19.9, -18.0, steelMat, true, false);
  const roofElevSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.4),
    new THREE.MeshBasicMaterial({ map: tex.elevatorSign })
  );
  roofElevSign.position.set(-38.0, 20.3, -17.28);
  scene.add(roofElevSign);
  interactives.push({
    id: 'atrium_elevator_roof',
    label: 'Roof Elevator Hatch',
    actionText: 'Ride Elevator to Grand Atrium Lobby',
    type: 'elevator',
    position: new THREE.Vector3(-38.0, 18.6, -18.0),
    radius: 4.0,
  });

  // Atrium Reception Desk, Swivel Chair, Monitor, Lounge Seating, Security Turnstiles & Directory Kiosk
  addBox(3.4, 1.05, 1.1, -63.0, 8.52, -11.4, consoleBaseMat, true, false);
  const atriumDeskMon = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.6), blueMonMat);
  atriumDeskMon.position.set(-63.0, 9.38, -11.2);
  scene.add(atriumDeskMon);
  addBox(0.8, 1.15, 0.8, -63.0, 8.58, -12.35, chairBlackMat, false, false);
  for (const tx of [-59.4, -50.6]) {
    addBox(0.85, 1.0, 0.35, tx, 8.5, -9.8, steelMat, true, false); // Security turnstiles flanking waterfront portal
  }
  addBox(3.2, 0.78, 1.0, -64.5, 8.39, -23.1, loungeSofaMat, true, false); // Visitor lounge bench north of elevator
  addWallSign(['DAM FACILITY HUB', 'MAIN HALL'], -63.0, 10.2, -11.4, 0, 3.0, 1.1, '#0f172a', '#e2e8f0');
  interactives.push({
    id: 'facility_secondary_lobby',
    label: 'Atrium Lobby Concierge Desk',
    actionText: 'Inspect Secondary Dam Directory & Ops Briefing',
    type: 'facility_station',
    extraId: 'secondary_lobby',
    position: new THREE.Vector3(-61.0, 8.0, -11.4),
    radius: 4.0,
  });

  // Indoor Planter Trees flanking the South Waterfront Exit + Wall Sconces + Fire Extinguishers
  const planterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const indoorLeafMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.78 });
  const indoorTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  for (const px of [-61.8, -46.8]) {
    addBox(1.8, 0.65, 1.8, px, 8.32, -10.0, planterMat, true, false);
    const it = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.6, 8), indoorTrunkMat);
    it.position.set(px, 9.7, -10.0);
    const il = new THREE.Mesh(new THREE.SphereGeometry(1.35, 10, 8), indoorLeafMat);
    il.position.set(px, 11.4, -10.0);
    scene.add(it, il);
  }
  for (const [ex, ez] of [[-59.8, -22.6], [-47.0, -26.8]]) {
    const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.0, 10), extinguisherMat);
    ext.position.set(ex, 8.5, ez);
    scene.add(ext);
  }
  for (const [sx, sy, sz] of [[-60.2, 12.2, -27.5], [-46.8, 12.2, -27.5], [-60.0, 12.2, -14.2], [-60.0, 12.2, -21.2]]) {
    const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.3), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
    sconce.position.set(sx, sy, sz);
    scene.add(sconce);
  }

  const atriumLight = new THREE.PointLight(0xf1f5f9, 18, 38, 1.2);
  atriumLight.position.set(-55, 20, -18);
  scene.add(atriumLight);

  // ---- WATER DRAIN - ΔP RECESSED 3-BAY SPILLWAY GATEHOUSE, YELLOW GANTRY & SUBMERGED BAFFLE APRON ----
  const drainYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36, metalness: 0.35 });
  // Tapered concrete piers framing 3 recessed spillway bays (X:-102..-68, Z:-8.2..-1) with Watchtower Catwalk Archway at X=-84.2..-79.8
  addBox(18.8, 1.4, 7, -93.6, 15.5, -4.6, cleanConcreteMat, true);  // West overhead beam over bays (Y=14.8..16.2)
  addBox(12.8, 1.4, 7, -73.4, 15.5, -4.6, cleanConcreteMat, true);  // East overhead beam over bays (Y=14.8..16.2)
  addBox(4.4, 1.4, 7, -82.0, 15.5, -4.6, cleanConcreteMat, true);    // Archway lintel high above Watchtower Catwalk (Y=12.0!)
  addBox(36, 0.75, 1.2, -85, 17.3, -2.2, drainYellowMat, false, false); // Yellow overhead hoist gantry beam
  addBox(36, 14, 1.5, -85, 7, -7.45, damConcreteMat, true);  // Rear dark back wall (flush south of Crane Yard Z=-8.2!)
  for (const px of [-102, -91, -79, -68]) {
    addBox(2.4, 14.8, 5.7, px, 7.4, -3.85, cleanConcreteMat, true);
    addBox(1.1, 0.75, 1.1, px, 16.575, -2.2, drainYellowMat, false, false);
  }
  // 3 Massive Recessed Steel Grating + Ribbed Gate Leaves inside the ΔP Spillway Bays
  for (const gx of [-96.5, -85, -73.5]) {
    const netGate = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 9.6), ironGrateMat);
    netGate.position.set(gx, 5.2, -5.0);
    scene.add(netGate);
    const hoistPin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.2, 8), steelMat);
    hoistPin.position.set(gx, 12.1, -3.2);
    scene.add(hoistPin);
  }
  // Sloped stepped apron & row of submerged concrete baffle blocks at ΔP outlet toe (visible through translucent water!)
  addBox(34, 1.4, 8.5, -85, -1.6, 2.5, damConcreteMat, false, false);
  for (let bi = 0; bi < 7; bi++) {
    addBox(2.0, 1.8, 2.0, -98.5 + bi * 4.5, -0.55, 4.8, cleanConcreteMat, false, false);
  }
  const drainSignTex = tex.createSignTexture(['WATER DRAIN - ΔP', 'DANGER - STAY AWAY'], {
    dangerHeader: true,
    bg: '#d1d5db',
    fg: '#111827',
    width: 512,
    height: 220,
  });
  const drainSign = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 4.4),
    new THREE.MeshBasicMaterial({ map: drainSignTex })
  );
  drainSign.position.set(-85, 8.2, -1.8);
  scene.add(drainSign);

  // Rusted Red Steel "DANGER DROWNING HAZARD / WARNING" Foreground Post (Screenshot 2)
  const addDangerPost = (px: number, py: number, pz: number, ry = 0) => {
    const postGroup = new THREE.Group();
    postGroup.position.set(px, py, pz);
    postGroup.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, 0.18), rustIronMat);
    frame.position.set(-0.7, 1.7, 0);
    const frame2 = frame.clone();
    frame2.position.set(0.7, 1.7, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 0.5), rustIronMat);
    box.position.set(0, 1.0, 0);
    const dTex = tex.createSignTexture(['DANGER', 'DROWNING', 'HAZARD'], {
      dangerHeader: true,
      bg: '#e5e7eb',
      fg: '#111827',
      width: 256,
      height: 192,
    });
    const dSign = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.05), new THREE.MeshBasicMaterial({ map: dTex, side: THREE.DoubleSide }));
    dSign.position.set(0, 2.75, 0.12);
    const wTex = tex.createSignTexture(['WARNING'], {
      bg: '#b91c1c',
      fg: '#ffffff',
      width: 256,
      height: 80,
    });
    const wSign = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.45), new THREE.MeshBasicMaterial({ map: wTex, side: THREE.DoubleSide }));
    wSign.position.set(0, 1.95, 0.12);
    postGroup.add(frame, frame2, box, dSign, wSign);
    scene.add(postGroup);
  };
  addDangerPost(-45.5, 1.4, 5.4, -0.4);
  addDangerPost(-66.5, 1.4, 5.2, 0.35);

  // Floating Yellow Safety Buoys across Spillway Channel
  const buoyMat = new THREE.MeshStandardMaterial({ map: tex.buoyStripe, roughness: 0.45 });
  for (let i = 0; i < 8; i++) {
    const buoy = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.6, 12), buoyMat);
    buoy.rotation.z = Math.PI / 2;
    buoy.position.set(-96 + i * 4.4, 0.15, 5.2 + Math.sin(i * 0.5) * 1.1);
    scene.add(buoy);
  }

  // Dock Platform, Swim Climb-Out Ladder & 3 Outboard Boats + 5 Independent Evacuation Rescue Boats
  addBox(24, 1.4, 5.5, -56, 0.7, 3.5, cleanConcreteMat, false);
  floors.push({ minX: -68, maxX: -44, minZ: 0.8, maxZ: 6.2, y: 1.4, name: 'Boat Dock' });
  for (let ly = -1.2; ly <= 1.5; ly += 0.45) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), steelMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(-56, ly, 6.32);
    scene.add(rung);
  }
  addBox(0.1, 3.0, 0.1, -56.45, 0.0, 6.32, darkSteelMat, false, false);
  addBox(0.1, 3.0, 0.1, -55.55, 0.0, 6.32, darkSteelMat, false, false);
  extraLadders.push({ id: 'boat_dock_swim_ladder', x: -56.0, z: 6.3, minY: -1.5, maxY: 1.5, radius: 2.0 });

  for (let b = 0; b < 3; b++) {
    const boat = createOutboardBoat(b === 0 ? 0x7c2d12 : 0x451a03);
    boat.position.set(-63 + b * 8.5, 0.1, 11.5);
    boat.rotation.y = Math.PI + (b - 1) * 0.14;
    scene.add(boat);
    boats.push(boat);
  }

  const evacBoats: Array<{
    group: THREE.Group;
    timerCanvas: HTMLCanvasElement;
    timerTex: THREE.CanvasTexture;
    beacon: THREE.Mesh;
  }> = [];
  for (let e = 0; e < 4; e++) {
    const eGroup = createOutboardBoat(0xea580c);
    eGroup.scale.set(1.25, 1.25, 1.25);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    beacon.position.set(0, 1.9, -1.2);
    eGroup.add(beacon);

    const tCanvas = document.createElement('canvas');
    tCanvas.width = 256;
    tCanvas.height = 96;
    const tTex = new THREE.CanvasTexture(tCanvas);
    tTex.colorSpace = THREE.SRGBColorSpace;
    const signSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tTex, transparent: true }));
    signSp.position.set(0, 3.1, 0);
    signSp.scale.set(3.8, 1.45, 1);
    eGroup.add(signSp);

    eGroup.visible = false;
    scene.add(eGroup);
    evacBoats.push({ group: eGroup, timerCanvas: tCanvas, timerTex: tTex, beacon });
  }

  // ---- LEFT UPPER YARD: YELLOW LATTICE TOWER CRANE, QUONSET HANGAR, PYLONS & WATCHTOWER ----
  // Carve clean Yard Ramp trench at X:-72..-68, Z:-31.8..-24.8, flush South of Secondary Dam (Z=-32.0) & North of ΔP back wall (Z=-8.2)!
  addBox(38, 12, 23.8, -91, 6, -20.1, damConcreteMat, false);
  addBox(4, 12, 16.6, -70, 6, -16.5, damConcreteMat, false);
  addBox(4, 8, 7.0, -70, 4, -28.3, damConcreteMat, false);
  floors.push({ minX: -110, maxX: -68, minZ: -32, maxZ: -8, y: 12.0, name: 'Crane Yard' });
  ramps.push({ minX: -72, maxX: -64, minZ: -31.8, maxZ: -24.8, axis: 'x', startY: 12.0, endY: 8.0, name: 'Yard Ramp' });

  // Blue Shipping Containers
  const containerMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55, metalness: 0.4 });
  addBox(6.4, 2.9, 2.6, -77, 13.45, -13, containerMat, true);
  addBox(6.4, 2.9, 2.6, -77, 13.45, -16, containerMat, true);
  addBox(6.4, 2.9, 2.6, -77, 16.35, -14.5, containerMat, true);

  // Far-Left Curved Steel Arch Quonset Hangar Tunnel (Open-ended passable tunnel + solid side curbs)
  const leftQuonset = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 8.5, 22, 18, 1, true, 0, Math.PI),
    steelMat
  );
  leftQuonset.rotation.z = Math.PI / 2;
  leftQuonset.position.set(-88, 12.0, -18);
  scene.add(leftQuonset);
  walls.push(
    { minX: -96.5, maxX: -95.5, minY: 12.0, maxY: 16.0, minZ: -29.0, maxZ: -7.0 },
    { minX: -80.5, maxX: -79.5, minY: 12.0, maxY: 16.0, minZ: -29.0, maxZ: -7.0 }
  );
  const quonsetCrimsonGlow = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 16, 0, Math.PI),
    makeCrimsonSpillMat(0.32)
  );
  quonsetCrimsonGlow.position.set(-88, 12.2, -6.9);
  scene.add(quonsetCrimsonGlow);

  // Foreground Left Security Watchtower + Steel Catwalk Bridge from Crane Yard + Ladder to Roof (Y=21.6)
  addBox(6.5, 18, 6.5, -82, 9, 16, damConcreteMat, true);
  addBox(7.8, 3.6, 7.8, -82, 19.8, 16, darkSteelMat, true);
  addBox(7.4, 2.4, 7.4, -82, 19.6, 16, glassMat, false, false);
  floors.push({ minX: -85.9, maxX: -78.1, minZ: 12.1, maxZ: 19.9, y: 21.6, name: 'Left Security Watchtower Roof' });
  addBox(4.0, 0.7, 21.0, -82, 11.65, 2.3, darkSteelMat, false);
  addBox(0.16, 1.0, 21.0, -83.9, 12.5, 2.3, steelMat, true, false);
  addBox(0.16, 1.0, 21.0, -80.1, 12.5, 2.3, steelMat, true, false);
  floors.push({ minX: -84.0, maxX: -80.0, minZ: -8.2, maxZ: 12.8, y: 12.0, name: 'Watchtower Steel Catwalk' });
  for (let ly = 12.3; ly <= 21.6; ly += 0.55) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), steelMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(-82, ly, 12.4);
    scene.add(rung);
  }
  addBox(0.12, 9.8, 0.12, -82.45, 16.9, 12.4, darkSteelMat, false, false);
  addBox(0.12, 9.8, 0.12, -81.55, 16.9, 12.4, darkSteelMat, false, false);
  extraLadders.push({ id: 'left_watchtower_ladder', x: -82.0, z: 12.4, minY: 12.0, maxY: 21.7, radius: 1.9 });
  const leftWtBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  leftWtBeacon.position.set(-82, 22.2, 16);
  scene.add(leftWtBeacon);

  // Grounded Left Canyon Steel Truss Power Pylons on West Canyon Ridge
  const leftPylons: Array<[number, number, number]> = [
    [-114, Math.max(0, getTerrainHeight(-114, -4)), -4],
    [-122, Math.max(0, getTerrainHeight(-122, 18)), 18],
    [-132, Math.max(0, getTerrainHeight(-132, 42)), 42],
  ];
  for (let p = 0; p < leftPylons.length; p++) {
    const [px, py, pz] = leftPylons[p];
    addBox(4.2, 3.0, 4.2, px, py - 1.3, pz, damConcreteMat, true);
    const lp = new THREE.Group();
    lp.position.set(px, py, pz);
    for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 24, 6), steelMat);
      leg.position.set(lx * 0.65, 12, lz * 0.65);
      lp.add(leg);
    }
    for (const armY of [16, 21]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.4, 0.4), steelMat);
      arm.position.y = armY;
      lp.add(arm);
    }
    scene.add(lp);
  }

  // Boat Dock White Parking Stripes (Screenshot 5)
  const whiteStripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  for (let ds = -65; ds <= -47; ds += 4.5) {
    const dLine = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 4.2), whiteStripeMat);
    dLine.rotation.x = -Math.PI / 2;
    dLine.position.set(ds, 1.43, 3.5);
    scene.add(dLine);
  }

  // Yellow Lattice Tower Crane (with solid mast WallBox, positioned West of Quonset Hangar)
  const craneGroup = new THREE.Group();
  craneGroup.position.set(-103, 12.0, -21);
  walls.push({ minX: -104.4, maxX: -101.6, minY: 12.0, maxY: 40.0, minZ: -22.4, maxZ: -19.6 });
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.55 });
  const mast = new THREE.Mesh(new THREE.BoxGeometry(2.8, 28, 2.8), craneMat);
  mast.position.y = 14;
  mast.castShadow = true;
  craneGroup.add(mast);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.0, 3.6), craneMat);
  cab.position.set(0, 29.5, 0);
  craneGroup.add(cab);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 28), craneMat);
  boom.position.set(0, 32, 10);
  boom.rotation.x = -0.35;
  craneGroup.add(boom);

  const craneHook = new THREE.Group();
  craneHook.position.set(0, 26, 20);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 12, 6), darkSteelMat);
  cable.position.y = 5.5;
  const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 1.1), darkSteelMat);
  craneHook.add(cable, hookBlock);
  craneGroup.add(craneHook);
  scene.add(craneGroup);

  // =========================================================
  // 6. EAST WING: GARAGE UNIT-01, ELEVATOR, SECURITY CHECKPOINT, FOOTBRIDGE & OIL INC BASE
  // =========================================================
  // Segmented Main Concrete Plaza (leaves Underground EMV Pipe Tunnel chamber X=43..66 & Stairwell X=56..63, Z=2..12 open!)
  // and continues seamlessly across East Apron (X=66..113) to Switchyard, Helipad & Workshop!
  addBox(31, 8, 46, 27.5, 4, -9, damConcreteMat, false); // West Plaza X=12..43
  addBox(23, 0.7, 34, 54.5, 7.65, -15, damConcreteMat, false); // Ceiling above EMV Tunnel X=43..66, Z=-32..2
  addBox(13, 0.7, 12, 49.5, 7.65, 8.0, damConcreteMat, false); // West of stairwell X=43..56, Z=2..14
  addBox(7, 8, 2, 59.5, 4, 13.0, damConcreteMat, false); // Stairwell South Entry Lip X=56..63, Z=12..14
  addBox(3, 0.7, 12, 64.5, 7.65, 8.0, damConcreteMat, false); // East of stairwell X=63..66, Z=2..14
  addBox(47, 8, 43, 89.5, 4, -7.5, damConcreteMat, false); // Continuous East Apron X=66..113, Z=-29..14
  addBox(16, 8, 3, 74.0, 4, -30.5, damConcreteMat, false); // North Apron X=66..82, Z=-32..-29
  floors.push(
    { minX: 12, maxX: 43, minZ: -32, maxZ: 14, y: 8.0, name: 'Main Entrance Plaza' },
    { minX: 43, maxX: 66, minZ: -32, maxZ: 2.0, y: 8.0, name: 'Main Entrance Plaza' },
    { minX: 43, maxX: 56, minZ: 2.0, maxZ: 14, y: 8.0, name: 'Main Entrance Plaza' },
    { minX: 56, maxX: 63, minZ: 12.0, maxZ: 14, y: 8.0, name: 'EMV Tunnel Entry' },
    { minX: 63, maxX: 66, minZ: 2.0, maxZ: 14, y: 8.0, name: 'Main Entrance Plaza' },
    { minX: 66, maxX: 113, minZ: -29, maxZ: 14, y: 8.0, name: 'East Canyon Apron' },
    { minX: 66, maxX: 82, minZ: -32, maxZ: -29, y: 8.0, name: 'Main Entrance Plaza' }
  );

  // Powerhouse East Exterior Wall with WIDE OPEN 5.4m MAIN ENTRANCE PLAZA PORTAL (Z:-16.6..-11.2, Y:8..13.2)!
  addBox(0.5, 9.8, 3.7, 12.1, 12.9, -18.45, cleanConcreteMat, true);
  addBox(0.5, 9.8, 3.1, 12.1, 12.9, -9.65, cleanConcreteMat, true);
  addBox(0.5, 4.8, 5.6, 12.1, 15.4, -13.9, cleanConcreteMat, true);
  addSpecialDoor('door_east_plaza', 'Main Plaza Blast Exit', 12.1, 8.0, -13.9, 'z', true, ['MAIN ENTRANCE']);

  for (const hz of [-10.0, -18.2]) {
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.5, 1.8), new THREE.MeshStandardMaterial({ map: tex.louverVent, roughness: 0.45, metalness: 0.6 }));
    hvac.position.set(12.45, 14.8, hz);
    scene.add(hvac);
  }
  const sideCctv = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.3), cleanConcreteMat);
  sideCctv.position.set(12.6, 13.8, -9.6);
  sideCctv.rotation.y = 0.5;
  scene.add(sideCctv);

  // Green Open-Lid Dumpster tucked North of Plaza Exit + 2 Angled Concrete Jersey Barriers clear of doorway
  const dumpsterMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.65, metalness: 0.3 });
  addBox(1.8, 1.5, 2.4, 14.0, 8.75, -18.8, dumpsterMat, true);
  const dumpLid = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 2.4), dumpsterMat);
  dumpLid.position.set(13.2, 9.9, -18.8);
  dumpLid.rotation.z = 0.95;
  scene.add(dumpLid);

  for (const [bx, bz, bry] of [[14.2, -6.8, 0.18], [17.8, -6.8, 0.12]] as Array<[number, number, number]>) {
    const jb = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.05, 0.65), cleanConcreteMat);
    jb.position.set(bx, 8.52, bz);
    jb.rotation.y = bry;
    jb.castShadow = true;
    scene.add(jb);
    walls.push({ minX: bx - 1.4, maxX: bx + 1.4, minY: 8.0, maxY: 9.2, minZ: bz - 0.5, maxZ: bz + 0.5 });
  }
  addWallSign(['DANGER', 'AUTHORIZED ONLY'], 12.42, 11.4, -9.7, Math.PI / 2, 1.6, 1.1, '#f8fafc', '#dc2626');
  addWallSign(['WARNING', 'HIGH PRESSURE'], 12.42, 9.9, -9.7, Math.PI / 2, 1.6, 1.2, '#facc15', '#111827');

  // Giant Vertical Orange Pressurized Pipes rising behind Plaza Courtyard + Crimson Portal Spill
  for (const px of [13.2, 15.6]) {
    const vPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 22, 16), orangePipeMat);
    vPipe.position.set(px, 19.0, -26.2);
    scene.add(vPipe);
    for (const fy of [12, 17, 22, 27]) {
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.35, 16), steelMat);
      fl.position.set(px, fy, -26.2);
      scene.add(fl);
    }
  }
  const pipeCrimsonBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 18), makeCrimsonSpillMat(0.36));
  pipeCrimsonBackdrop.position.set(15.2, 18.0, -24.5);
  scene.add(pipeCrimsonBackdrop);

  // ---- HOLLOW EXPLORABLE GARAGE UNIT-01 BUILDING (X:16.8..31.2, Z:-25.0..-13.5, Y:8.0..15.6) ----
  // Interior tile surface (resting at Y=8.015 without intersecting plaza slab), Roof Slab & Perimeter Walls
  const garageFloorSurface = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 11.1), floorTileMat);
  garageFloorSurface.rotation.x = -Math.PI / 2;
  garageFloorSurface.position.set(24.0, 8.015, -19.25);
  garageFloorSurface.receiveShadow = true;
  scene.add(garageFloorSurface);
  addBox(14.4, 0.6, 11.5, 24.0, 15.3, -19.25, cleanConcreteMat, true);
  addBox(14.4, 7.0, 0.4, 24.0, 11.5, -24.8, cleanConcreteMat, true); // North wall
  addBox(0.4, 7.0, 10.7, 17.0, 11.5, -19.25, cleanConcreteMat, true); // West wall
  addBox(0.4, 7.0, 10.7, 31.0, 11.5, -19.25, cleanConcreteMat, true); // East wall
  addBox(1.1, 7.0, 0.4, 17.75, 11.5, -13.7, cleanConcreteMat, true); // South-West pier
  addBox(3.0, 7.0, 0.4, 24.0, 11.5, -13.7, cleanConcreteMat, true); // South-Center pier
  addBox(1.1, 7.0, 0.4, 30.25, 11.5, -13.7, cleanConcreteMat, true); // South-East pier
  addBox(4.2, 2.4, 0.4, 20.4, 13.8, -13.7, cleanConcreteMat, true); // West bay lintel
  addBox(4.2, 2.4, 0.4, 27.6, 13.8, -13.7, cleanConcreteMat, true); // East bay lintel
  floors.push(
    { minX: 16.8, maxX: 31.2, minZ: -25.0, maxZ: -13.5, y: 8.0, name: 'Garage Unit-01 Interior' },
    { minX: 16.8, maxX: 31.4, minZ: -25.2, maxZ: -13.2, y: 15.6, name: 'Garage Unit-01 Roof' }
  );
  // Solid Garage Workbench & Tool Cabinets inside East/West bays (leaving X=20.4 & X=27.6 aisles completely open)
  addBox(1.8, 1.0, 4.2, 29.6, 8.5, -19.8, darkSteelMat, true);
  addBox(1.0, 2.2, 2.8, 18.0, 9.1, -21.2, steelMat, true);
  addBox(2.4, 0.12, 0.65, 24.0, 14.8, -19.2, new THREE.MeshBasicMaterial({ color: 0xf8fafc }), false, false);

  // Twin Open Overhead Shutter Frames + "GARAGE UNIT-01" Header Signs + Red Wall Beacons
  for (const gx of [20.4, 27.6]) {
    addBox(4.2, 0.48, 0.32, gx, 12.34, -13.66, steelMat, false); // Rolled-up overhead door shutter

    const gSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 1.15),
      new THREE.MeshBasicMaterial({ map: tex.garageUnitTex })
    );
    gSign.position.set(gx, 13.9, -13.48);
    scene.add(gSign);

    const bayCrimson = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.6), makeCrimsonSpillMat(0.18));
    bayCrimson.position.set(gx, 10.3, -13.46);
    scene.add(bayCrimson);
  }
  // Red wall beacons + wide crimson ground spill puddle
  for (const rx of [17.3, 30.7]) {
    const rBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff1e2d }));
    rBeacon.position.set(rx, 13.2, -13.28);
    scene.add(rBeacon);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xff1e2d,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(6.5, 6.5, 1);
    halo.position.set(rx, 13.2, -12.9);
    scene.add(halo);
  }
  const garageFloorGlow = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), makeCrimsonSpillMat(0.26));
  garageFloorGlow.rotation.x = -Math.PI / 2;
  garageFloorGlow.position.set(23.5, 8.04, -10.0);
  scene.add(garageFloorGlow);

  // Dedicated 1 crimson PointLight for authentic PBR normal-map specular response on Garage Unit-01 & Orange Pipes (well within 6-light cap)
  const garageCrimsonLight = new THREE.PointLight(0xff2233, 22, 28, 1.3);
  garageCrimsonLight.position.set(18.5, 13.0, -10.5);
  scene.add(garageCrimsonLight);

  // Sloped Concrete Ramp hugging East Side of Garage Unit-01 + Top Landing joining Garage Roof & East Control Deck!
  const garageRampMesh = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 15.6), cleanConcreteMat);
  garageRampMesh.position.set(33.7, 11.55, -18.35);
  garageRampMesh.rotation.x = Math.atan2(7.6, 13.7);
  scene.add(garageRampMesh);
  addBox(5.0, 0.6, 5.2, 33.7, 15.3, -22.6, cleanConcreteMat, false);
  floors.push({ minX: 31.2, maxX: 36.2, minZ: -25.2, maxZ: -19.8, y: 15.6, name: 'Garage Roof Ramp Landing' });
  ramps.push(
    {
      minX: 31.4,
      maxX: 36.0,
      minZ: -25.2,
      maxZ: -11.5,
      axis: 'z',
      startY: 15.6,
      endY: 8.0,
      name: 'Garage Roof Ramp',
    },
    {
      minX: 35.4,
      maxX: 36.8,
      minZ: -24.5,
      maxZ: -19.8,
      axis: 'x',
      startY: 15.6,
      endY: 16.0,
      name: 'Garage Deck Step',
    }
  );

  // Steel Skybridge Ramp linking Garage Unit-01 Roof (X:16.8, Y=15.6) up to Powerhouse Roof (X:12.8, Y=18.6)!
  const skybridgeLen = Math.hypot(4.2, 3.0);
  const skybridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(skybridgeLen, 0.45, 4.0), steelMat);
  skybridgeDeck.position.set(14.9, 16.9, -20.0);
  skybridgeDeck.rotation.z = -Math.atan2(3.0, 4.2);
  scene.add(skybridgeDeck);
  for (const sbZ of [-21.9, -18.1]) {
    const sbRail = new THREE.Mesh(new THREE.BoxGeometry(skybridgeLen, 0.95, 0.12), redTrussMat);
    sbRail.position.set(14.9, 17.6, sbZ);
    sbRail.rotation.z = -Math.atan2(3.0, 4.2);
    scene.add(sbRail);
    walls.push({ minX: 12.8, maxX: 17.0, minY: 16.0, maxY: 19.6, minZ: sbZ - 0.1, maxZ: sbZ + 0.1 });
  }
  ramps.push({
    minX: 12.8,
    maxX: 17.0,
    minZ: -22.0,
    maxZ: -18.0,
    axis: 'x',
    startY: 18.6,
    endY: 15.6,
    name: 'Powerhouse Skybridge',
  });

  // East Upper Control Deck & Hollow Explorable Secondary Dam Meeting Room (X:38..50, Z:-23.3..-13.65, Y:16.0..21.4)
  addBox(16, 1.2, 13, 44, 15.4, -18, cleanConcreteMat, false);
  floors.push(
    { minX: 36, maxX: 52, minZ: -24.5, maxZ: -11.5, y: 16.0, name: 'East Control Deck' },
    { minX: 37.9, maxX: 50.1, minZ: -23.4, maxZ: -13.6, y: 21.4, name: 'Secondary Meeting Room Roof' }
  );
  // Roof, North Wall, West Wall, East Wall & Glazed South Wall with 4.0m Open Doorway (X=42..46, Z=-13.85)
  addBox(12.2, 0.5, 9.7, 44, 21.15, -18.5, cleanConcreteMat, true);
  addBox(12.0, 5.2, 0.4, 44, 18.6, -23.1, cleanConcreteMat, true);
  addBox(0.4, 5.2, 9.4, 38.2, 18.6, -18.5, cleanConcreteMat, true);
  addBox(0.4, 5.2, 9.4, 49.8, 18.6, -18.5, cleanConcreteMat, true);
  for (const sx of [40.0, 48.0]) {
    addBox(4.0, 1.2, 0.35, sx, 16.6, -13.85, cleanConcreteMat, true);
    addBox(4.0, 1.6, 0.35, sx, 20.4, -13.85, cleanConcreteMat, true);
    addBox(3.8, 2.4, 0.18, sx, 18.4, -13.85, glassMat, false, false);
  }
  addBox(4.2, 1.8, 0.4, 44.0, 20.3, -13.85, darkSteelMat, true);
  addWallSign(['MEETING &', 'BRIEFING ROOM'], 44.0, 20.3, -13.6, 0, 3.8, 1.1, '#09111e', '#38bdf8');
  // Meeting Room Interior Tile Inlay, Conference Table, 6 Swivel Chairs, 3D Holo Projector, Briefing Monitor & Credenza
  const meetTile = new THREE.Mesh(new THREE.PlaneGeometry(11.1, 8.8), floorTileMat);
  meetTile.rotation.x = -Math.PI / 2;
  meetTile.position.set(44.0, 16.02, -18.5);
  scene.add(meetTile);
  addBox(5.2, 0.82, 2.1, 44.0, 16.41, -18.5, woodMat, true, false);
  for (const cx of [42.2, 44.0, 45.8]) {
    addBox(0.65, 1.05, 0.65, cx, 16.52, -19.95, chairBlackMat, false, false);
    addBox(0.65, 1.05, 0.65, cx, 16.52, -17.05, chairBlackMat, false, false);
  }
  const secMeetHoloBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.1, 16), darkSteelMat);
  secMeetHoloBase.position.set(44.0, 16.87, -18.5);
  const secMeetHolo = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 0.8), holoBarrierMat);
  secMeetHolo.position.set(44.0, 17.35, -18.5);
  scene.add(secMeetHoloBase, secMeetHolo);
  makeMonitor(monitors.primaryScreenTex, 4.6, 2.3, 44.0, 19.0, -22.75, 0);
  addBox(0.85, 0.9, 3.0, 39.0, 16.45, -18.5, woodMat, true, false); // Refreshment credenza
  const meetLightPanel = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), lightPanelMat);
  meetLightPanel.rotation.x = Math.PI / 2;
  meetLightPanel.position.set(44.0, 20.85, -18.5);
  scene.add(meetLightPanel);
  interactives.push({
    id: 'facility_secondary_meeting',
    label: 'Secondary Dam Meeting Room Holo Table',
    actionText: 'Run Tactical Defense Briefing (+15 pts & Resupply)',
    type: 'facility_station',
    extraId: 'secondary_meeting',
    position: new THREE.Vector3(44.0, 16.0, -16.6),
    radius: 4.5,
  });
  addBox(13.5, 0.14, 0.18, 42.75, 17.0, -11.6, redTrussMat, true, false); // Red safety railing along deck (wide opening X=49.5..52)

  // Underneath East Deck (Plaza Level Y=8.0): Evacuation Elevator House
  addBox(9.2, 7.2, 7.6, 44, 11.6, -15.5, damConcreteMat, true);
  addBox(3.4, 4.6, 0.3, 44, 10.3, -11.6, steelMat, false, false);
  const evacSignMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 2.2),
    new THREE.MeshBasicMaterial({ map: tex.evacGoHereTex })
  );
  evacSignMesh.position.set(44, 13.7, -11.55);
  scene.add(evacSignMesh);
  addWallSign(['INDESTRUCTIBLE', 'DAM POWERPLANT'], 39.32, 11.4, -15.5, -Math.PI / 2, 5.2, 2.2, '#334155', '#f8fafc');
  interactives.push({
    id: 'plaza_elevator',
    label: 'Evacuation Express Elevator',
    actionText: 'Ride Elevator up to Powerhouse Roof',
    type: 'elevator',
    position: new THREE.Vector3(44, 8.0, -10.8),
    radius: 4.5,
  });

  // Security Checkpoint Booth + Raised Open Boom Barrier across Bridge Entrance (Z=12)
  addBox(6.4, 5.6, 6.4, 42.5, 10.8, 3.5, cleanConcreteMat, true);
  addBox(5.2, 1.8, 0.25, 42.5, 11.8, 0.25, glassMat, false, false);
  const cpLouver = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 2.2), new THREE.MeshStandardMaterial({ map: tex.louverVent, roughness: 0.45, metalness: 0.6 }));
  cpLouver.position.set(42.5, 14.2, 3.5);
  scene.add(cpLouver);
  addWallSign(['SECURITY', 'CHECKPOINT'], 39.2, 11.2, 3.5, -Math.PI / 2, 4.2, 1.8, '#1e293b', '#f8fafc');

  // Red & White Striped Traffic Boom Gate raised open at Bridge Entrance (Z=12)
  addBox(0.9, 1.4, 0.9, 36.2, 8.7, 12.0, darkSteelMat, true);
  const boomArm = new THREE.Mesh(
    new THREE.BoxGeometry(13.8, 0.26, 0.24),
    new THREE.MeshStandardMaterial({ map: tex.redBoomStripe, roughness: 0.4 })
  );
  boomArm.position.set(30.4, 12.2, 12.0);
  boomArm.rotation.z = -0.45;
  scene.add(boomArm);

  // Angled White Parking Stall Stripes + Spawner Pads & Solid Static Vehicles
  for (let px = 14; px <= 34; px += 4.8) {
    const pLine = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 6.8), whiteStripeMat);
    pLine.rotation.x = -Math.PI / 2;
    pLine.rotation.z = 0.24;
    pLine.position.set(px, 8.03, -2.5);
    scene.add(pLine);
  }
  const makeSpawnerPad = (x: number, z: number, title: string, accent: string, kind: string) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 2.2), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 }));
    pad.position.set(x, 8.14, z);
    const post = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 0.25), darkSteelMat);
    post.position.set(x, 9.2, z - 0.8);
    walls.push({ minX: x - 1.1, maxX: x + 1.1, minY: 8.0, maxY: 9.9, minZ: z - 1.0, maxZ: z - 0.6 });
    const sTex = tex.createSignTexture([title, 'PRESS [E]'], { bg: '#0f172a', fg: accent, fontSize: 38, width: 384, height: 160 });
    const sFace = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.15), new THREE.MeshBasicMaterial({ map: sTex }));
    sFace.position.set(x, 9.2, z - 0.66);
    scene.add(pad, post, sFace);
    interactives.push({
      id: `spawner_${kind}`,
      label: title,
      actionText: `Deploy Field Supply Kit (+Ammo & Heal)`,
      type: 'spawner',
      position: new THREE.Vector3(x, 8.0, z),
      radius: 3.6,
    });
  };
  makeSpawnerPad(35.0, 7.5, 'Humvee Spawner', '#facc15', 'humvee');
  makeSpawnerPad(15.5, 7.5, 'ATV Spawner', '#38bdf8', 'atv');

  const plazaHumvee = createVehicle('humvee');
  plazaHumvee.position.set(30.5, 8.0, -3.5);
  plazaHumvee.rotation.y = Math.PI * 0.14;
  scene.add(plazaHumvee);
  walls.push({ minX: 29.1, maxX: 31.9, minY: 8.0, maxY: 10.4, minZ: -5.8, maxZ: -1.2 });

  const plazaATV = createVehicle('atv');
  plazaATV.position.set(17.5, 8.0, 2.0);
  plazaATV.rotation.y = -Math.PI * 0.22;
  scene.add(plazaATV);
  walls.push({ minX: 16.4, maxX: 18.6, minY: 8.0, maxY: 9.8, minZ: 0.4, maxZ: 3.6 });

  const engineerVan = createVehicle('van');
  engineerVan.position.set(22.5, 8.0, -3.8);
  engineerVan.rotation.y = 0.24;
  scene.add(engineerVan);
  walls.push({ minX: 21.1, maxX: 23.9, minY: 8.0, maxY: 10.6, minZ: -6.3, maxZ: -1.3 });

  // Sandbags & Concrete Jersey Barriers
  addBox(4.2, 1.6, 0.6, 20, 8.8, 10.5, cleanConcreteMat, true);
  addBox(3.5, 1.1, 1.2, 24.5, 8.55, 10.5, sandbagMat, true);

  // Canyon Suspension Footbridge (level at Y=15.5) with West Deck Connector & East Descent Ramp down to East Apron (Y=8.0)
  const footBridgeLen = 40;
  const footAngleY = -0.30; // X=64.9,Z=-8.9 -> X=103.1,Z=+2.9
  const footDeck = new THREE.Mesh(new THREE.BoxGeometry(footBridgeLen, 0.45, 3.2), woodMat);
  footDeck.position.set(84, 15.28, -3.0);
  footDeck.rotation.y = footAngleY;
  scene.add(footDeck);
  for (const fz of [-1.45, 1.45]) {
    const cableBar = new THREE.Mesh(new THREE.BoxGeometry(footBridgeLen, 0.12, 0.12), steelMat);
    cableBar.position.set(84 + fz * Math.sin(-footAngleY), 16.3, -3.0 + fz * Math.cos(footAngleY));
    cableBar.rotation.y = footAngleY;
    scene.add(cableBar);
  }
  // Subdivided walkable diagonal strips + solid handrail WallBoxes along the Canyon Suspension Footbridge
  for (let s = 0; s < 8; s++) {
    const x0 = 64.5 + s * 4.85;
    const x1 = x0 + 5.2;
    const xm = (x0 + x1) * 0.5;
    const zm = -3.0 + (xm - 84) * Math.tan(-footAngleY);
    floors.push({ minX: x0, maxX: x1, minZ: zm - 1.9, maxZ: zm + 1.9, y: 15.5, name: 'Canyon Suspension Footbridge' });
    walls.push(
      { minX: x0, maxX: x1, minY: 15.5, maxY: 16.7, minZ: zm - 1.85, maxZ: zm - 1.55 },
      { minX: x0, maxX: x1, minY: 15.5, maxY: 16.7, minZ: zm + 1.55, maxZ: zm + 1.85 }
    );
  }
  // West Footbridge Connector Walkway joining East Control Deck (X=52, Y=16.0) to Footbridge West End (X=64.9, Z=-8.9, Y=15.5)
  addBox(14.5, 0.45, 3.6, 58.2, 15.52, -9.2, woodMat, false);
  ramps.push({
    minX: 50.8,
    maxX: 65.2,
    minZ: -11.3,
    maxZ: -7.2,
    axis: 'x',
    startY: 16.0,
    endY: 15.5,
    name: 'Footbridge West Approach',
  });
  // East Footbridge Landing & Descent Ramp down onto East Canyon Apron (Y=8.0)
  addBox(4.8, 0.45, 4.4, 102.5, 15.28, 2.9, woodMat, false);
  floors.push({ minX: 100.0, maxX: 105.0, minZ: 0.7, maxZ: 5.2, y: 15.5, name: 'Footbridge East Landing' });
  const eastFootRampLen = Math.hypot(12.0, 7.5);
  const eastFootRamp = new THREE.Mesh(new THREE.BoxGeometry(eastFootRampLen, 0.45, 3.6), steelMat);
  eastFootRamp.position.set(95.0, 11.6, 3.0);
  eastFootRamp.rotation.z = Math.atan2(7.5, 12.0);
  scene.add(eastFootRamp);
  ramps.push({
    minX: 89.0,
    maxX: 101.0,
    minZ: 1.0,
    maxZ: 5.0,
    axis: 'x',
    startY: 8.0,
    endY: 15.5,
    name: 'Footbridge East Ramp',
  });

  // Main Asphalt Approach Road & Bridge (X:22..36, Z:14..128) -> abuts Oil Inc Outpost (Z=128..168) cleanly
  // Guardrails split cleanly at Z=19.5..27.5 (West Medical Bay), Z=18.5..26.0 (East Security), & Z=98.0..105.0 (Big Gallery Entry)
  addBox(14, 1.4, 114, 29, 7.3, 71.0, roadMat, false);
  for (const pz of [42, 66, 90, 114]) {
    for (const px of [24.5, 33.5]) {
      addBox(2.2, 12.6, 2.4, px, 0.3, pz, damConcreteMat, false);
    }
  }
  floors.push({ minX: 22, maxX: 36, minZ: 14, maxZ: 168, y: 8.0, name: 'Main Bridge Road' });
  addBox(0.5, 1.2, 5.5, 22.2, 8.6, 16.75, steelMat, true);
  addBox(0.5, 1.2, 100.5, 22.2, 8.6, 77.75, steelMat, true);
  addBox(0.5, 1.2, 4.5, 35.8, 8.6, 16.25, steelMat, true);
  addBox(0.5, 1.2, 72.0, 35.8, 8.6, 62.0, steelMat, true);
  addBox(0.5, 1.2, 23.0, 35.8, 8.6, 116.5, steelMat, true);

  // Streetlamps along Plaza & Bridge
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.8 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (const [lx, lz] of [[21, 18], [37, 18], [22.5, 46], [35.5, 46], [26, -12], [39, -11]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 7.5, 8), lampPostMat);
    pole.position.set(lx, 11.75, lz);
    scene.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.55), lampBulbMat);
    head.position.set(lx, 15.5, lz);
    scene.add(head);
    const halo = new THREE.Sprite(lampGlowMat);
    halo.scale.set(6.5, 6.5, 1);
    halo.position.set(lx, 15.1, lz);
    scene.add(halo);
  }

  // ---- FAR-ROAD SPECIAL UNIT BASE OF OIL INC. OUTPOST (X:8..44.5, Z:128..168, Y=8.0) ----
  addBox(36.5, 8.0, 40, 26.25, 4.0, 148, damConcreteMat, false);
  floors.push({ minX: 8, maxX: 44.5, minZ: 128, maxZ: 168, y: 8.0, name: 'Oil Inc. Outpost' });

  // Dark Charcoal Quonset Bunker facing -Z with "SPECIAL UNIT BASE OF OIL INC." Signage & Glowing Amber Interior
  const oilBunkerMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.65, metalness: 0.45 });
  const oilBunker = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.2, 20, 20, 1, false, 0, Math.PI), oilBunkerMat);
  oilBunker.rotation.z = Math.PI / 2;
  oilBunker.rotation.y = Math.PI / 2;
  oilBunker.position.set(29, 8.0, 156);
  scene.add(oilBunker);
  walls.push({ minX: 17, maxX: 41, minY: 8.0, maxY: 20, minZ: 147, maxZ: 166 });

  const oilGlowDoor = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 4.8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  oilGlowDoor.position.set(29, 10.4, 145.8);
  oilGlowDoor.rotation.y = Math.PI;
  scene.add(oilGlowDoor);

  const oilSignPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 3.2),
    new THREE.MeshBasicMaterial({ map: tex.oilIncSign })
  );
  oilSignPlane.position.set(29, 15.2, 145.6);
  oilSignPlane.rotation.y = Math.PI;
  scene.add(oilSignPlane);

  // Oil Inc Guard Tower, Raised Open Boom Barriers, Solid Oil Drums, Tank & Raider Humvee
  addBox(4.2, 14, 4.2, 13.5, 15.0, 140, darkSteelMat, true);
  addBox(5.2, 2.8, 5.2, 13.5, 23.4, 140, cleanConcreteMat, true);
  for (const bx of [21.5, 36.5]) {
    const oBoom = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.25, 0.24), new THREE.MeshStandardMaterial({ map: tex.redBoomStripe }));
    oBoom.position.set(bx, 11.2, 133);
    oBoom.rotation.z = 0.35;
    scene.add(oBoom);
  }
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.65 });
  for (const [dx, dz] of [[18, 143], [19.2, 143.5], [18.4, 144.6], [39, 143], [40.2, 144]]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.35, 10), drumMat);
    drum.position.set(dx, 8.68, dz);
    scene.add(drum);
    walls.push({ minX: dx - 0.5, maxX: dx + 0.5, minY: 8.0, maxY: 9.4, minZ: dz - 0.5, maxZ: dz + 0.5 });
  }
  const oilTank = createVehicle('tank');
  oilTank.position.set(37.5, 8.0, 138.5);
  oilTank.rotation.y = Math.PI * 0.92;
  scene.add(oilTank);
  walls.push({ minX: 35.6, maxX: 39.4, minY: 8.0, maxY: 10.8, minZ: 135.4, maxZ: 141.6 });
  const oilHumvee = createVehicle('humvee');
  oilHumvee.position.set(20.5, 8.0, 138.5);
  oilHumvee.rotation.y = Math.PI * 1.08;
  scene.add(oilHumvee);
  walls.push({ minX: 19.1, maxX: 21.9, minY: 8.0, maxY: 10.4, minZ: 136.2, maxZ: 140.8 });
  makeSpawnerPad(37.5, 134.5, 'Tank Spawner', '#f97316', 'tank');
  makeSpawnerPad(20.5, 134.5, 'Raider Humvee', '#ef4444', 'oil_humvee');

  // Instanced Olive Grass Tufts bordering the Oil Inc Outpost (zero draw-call cost)
  const grassGeo = new THREE.ConeGeometry(0.32, 0.85, 5);
  grassGeo.translate(0, 0.42, 0);
  const grassInst = new THREE.InstancedMesh(grassGeo, new THREE.MeshStandardMaterial({ color: 0x4d6b2a, roughness: 0.9 }), 48);
  const gDummy = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    const gx = 9.5 + ((i * 7.3) % 34);
    const gz = 129 + ((i * 11.7) % 37);
    gDummy.position.set(gx, 8.0, gz);
    gDummy.rotation.y = i * 1.1;
    const gs = 0.7 + ((i * 0.29) % 0.6);
    gDummy.scale.set(gs, gs, gs);
    gDummy.updateMatrix();
    grassInst.setMatrixAt(i, gDummy.matrix);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  scene.add(grassInst);

  // Stepped Energy-Dissipating Baffle Blocks in West ΔP Drain Channel (InstancedMesh)
  const baffleGeo = new THREE.BoxGeometry(1.6, 2.2, 2.4);
  const baffleInst = new THREE.InstancedMesh(baffleGeo, damConcreteMat, 12);
  const baffleDummy = new THREE.Object3D();
  let bCount = 0;
  for (let i = 0; i < 6; i++) {
    baffleDummy.position.set(-98 + i * 5.2, 0.25, 1.5);
    baffleDummy.updateMatrix();
    baffleInst.setMatrixAt(bCount++, baffleDummy.matrix);
    baffleDummy.position.set(-95.5 + i * 5.2, 0.05, 4.0);
    baffleDummy.updateMatrix();
    baffleInst.setMatrixAt(bCount++, baffleDummy.matrix);
  }
  baffleInst.instanceMatrix.needsUpdate = true;
  scene.add(baffleInst);

  // =========================================================
  // 7. DUAL-BARREL DEFENSE TURRETS (ROOF + GARAGE UNIT-01 + CORRIDOR + CONTROL)
  // =========================================================
  const turretCoords: Array<{ id: string; label: string; pos: [number, number, number] }> = [
    { id: 'turret_roof_left', label: 'Roof Turret West', pos: [-29, 18.6, -15] },
    { id: 'turret_roof_right', label: 'Roof Turret East', pos: [-1, 18.6, -15] },
    { id: 'turret_garage', label: 'Garage Unit-01 Turret', pos: [21.3, 15.6, -19.0] },
    { id: 'turret_corridor', label: 'Corridor Turret', pos: [8.5, 8.0, -16.8] },
  ];

  const hazardMat = new THREE.MeshStandardMaterial({ map: tex.hazardStripe, roughness: 0.5 });

  turretCoords.forEach((tc) => {
    const base = new THREE.Group();
    base.position.set(tc.pos[0], tc.pos[1], tc.pos[2]);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 2.6), hazardMat);
    pad.position.y = 0.15;
    base.add(pad);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.85, 14), darkSteelMat);
    pedestal.position.y = 0.7;
    base.add(pedestal);

    const head = new THREE.Group();
    head.position.y = 1.25;
    const gunHousing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 1.35), steelMat);
    head.add(gunHousing);
    // Twin Dual-Barrel Design (Screenshots 3, 4)
    for (const bx of [-0.24, 0.24]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.65, 8), darkSteelMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(bx, 0.05, 1.15);
      head.add(barrel);
    }

    const muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    muzzleFlash.position.set(0, 0.05, 2.08);
    muzzleFlash.visible = false;
    head.add(muzzleFlash);

    base.add(head);
    scene.add(base);
    walls.push({
      minX: tc.pos[0] - 1.25,
      maxX: tc.pos[0] + 1.25,
      minY: tc.pos[1],
      maxY: tc.pos[1] + 1.8,
      minZ: tc.pos[2] - 1.25,
      maxZ: tc.pos[2] + 1.25,
    });

    turrets.push({
      id: tc.id,
      head,
      muzzleFlash,
      position: new THREE.Vector3(tc.pos[0], tc.pos[1] + 1.2, tc.pos[2]),
    });

    interactives.push({
      id: tc.id,
      label: tc.label,
      actionText: `Repair / Sabotage ${tc.label}`,
      type: 'turret',
      targetIndex: turrets.length - 1,
      position: new THREE.Vector3(tc.pos[0], tc.pos[1], tc.pos[2]),
      radius: 4.0,
    });
  });

  // Exterior Roof Access Ramp along Plaza south side (X:12..17.6, Z:-8..6) + stepped side handrails
  const roofRampGeo = new THREE.BoxGeometry(5.5, 0.5, 17.5);
  const roofRampMesh = new THREE.Mesh(roofRampGeo, cleanConcreteMat);
  roofRampMesh.position.set(14.8, 13.3, -1.0);
  roofRampMesh.rotation.x = 0.65;
  scene.add(roofRampMesh);
  for (const rSideX of [12.15, 17.45]) {
    for (let s = 0; s < 5; s++) {
      const z0 = -8.0 + (s / 5) * 14.0;
      const z1 = -8.0 + ((s + 1) / 5) * 14.0;
      const y0 = 18.6 - (s / 5) * 10.6;
      const y1 = 18.6 - ((s + 1) / 5) * 10.6;
      walls.push({ minX: rSideX - 0.12, maxX: rSideX + 0.12, minY: Math.min(y0, y1), maxY: Math.max(y0, y1) + 1.2, minZ: z0, maxZ: z1 });
    }
  }
  ramps.push({
    minX: 12.0,
    maxX: 17.6,
    minZ: -8.0,
    maxZ: 6.0,
    axis: 'z',
    startY: 18.6,
    endY: 8.0,
    name: 'Roof Access Ramp',
  });

  // =========================================================
  // 8. MULTI-TIERED ALPINE SPRUCE TREES & SHORELINE GRANITE BOULDERS
  // =========================================================
  const treeCount = 150;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.44, 4.4, 7);
  trunkGeo.translate(0, 2.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2614, roughness: 0.94 });

  const tierLowGeo = new THREE.ConeGeometry(2.75, 4.6, 8);
  tierLowGeo.translate(0, 4.8, 0);
  const tierMidGeo = new THREE.ConeGeometry(2.15, 4.4, 8);
  tierMidGeo.translate(0, 7.2, 0);
  const tierTopGeo = new THREE.ConeGeometry(1.35, 3.8, 8);
  tierTopGeo.translate(0, 9.6, 0);

  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x264e23, roughness: 0.86, metalness: 0.02 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const tierLow = new THREE.InstancedMesh(tierLowGeo, canopyMat, treeCount);
  const tierMid = new THREE.InstancedMesh(tierMidGeo, canopyMat, treeCount);
  const tierTop = new THREE.InstancedMesh(tierTopGeo, canopyMat, treeCount);
  trunks.castShadow = true;
  tierLow.castShadow = true;
  tierMid.castShadow = false;
  tierTop.castShadow = false;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let placed = 0;

  // Deterministic grounded conifer placement across canyon ridges and shores
  for (let i = 0; i < 560 && placed < treeCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const tx = side === 1 ? 45 + ((i * 19.3) % 86) : -128 + ((i * 17.7) % 52);
    const tz = 16 + ((i * 29.1) % 125);
    if (tx > 18 && tx < 44 && tz > 10) continue; // Keep road & plaza clear
    if (tx > -112 && tx < -64 && tz < 15) continue; // Keep crane yard & spillway clear

    const ty = getTerrainHeight(tx, tz);
    if (ty < 1.0 || ty > 38) continue;

    dummy.position.set(tx, ty - 0.45, tz);
    dummy.rotation.set(((i % 5) - 2) * 0.02, (i * 1.7) % (Math.PI * 2), ((i % 3) - 1) * 0.02);
    const sc = 0.82 + ((i * 0.37) % 0.65);
    dummy.scale.set(sc, sc * (0.95 + ((i * 0.23) % 0.32)), sc);
    dummy.updateMatrix();

    trunks.setMatrixAt(placed, dummy.matrix);
    tierLow.setMatrixAt(placed, dummy.matrix);
    tierMid.setMatrixAt(placed, dummy.matrix);
    tierTop.setMatrixAt(placed, dummy.matrix);
    tint.setHSL(0.27 + ((i * 0.011) % 0.06), 0.42, 0.2 + ((i * 0.017) % 0.13));
    tierLow.setColorAt(placed, tint);
    tierMid.setColorAt(placed, tint);
    tierTop.setColorAt(placed, tint);
    placed++;
  }
  for (const inst of [trunks, tierLow, tierMid, tierTop]) {
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
  }
  scene.add(trunks, tierLow, tierMid, tierTop);

  // 140 Instanced Granite Shoreline & Talus Boulders along canyon banks & rocky cliffs
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const boulderMat = new THREE.MeshStandardMaterial({
    map: tex.rockCliff.map,
    normalMap: tex.rockCliff.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.84,
    metalness: 0.06,
  });
  const boulderCount = 140;
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  let bPlaced = 0;
  for (let i = 0; i < 420 && bPlaced < boulderCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const bx = side === 1 ? 42 + ((i * 21.7) % 92) : -125 + ((i * 15.9) % 58);
    const bz = -180 + ((i * 31.3) % 320);
    if (bx > 16 && bx < 45 && bz > 8) continue;
    if (bx > -114 && bx < -62 && bz > -38 && bz < 18) continue;
    if (bz < -36 && bz > -52) continue;

    const by = getTerrainHeight(bx, bz);
    if (by < -1.5 || by > 56) continue;

    dummy.position.set(bx, by - 0.35, bz);
    dummy.rotation.set(i * 0.7, i * 1.9, i * 1.1);
    const sx = 1.4 + ((i * 0.73) % 2.8);
    const sy = 0.9 + ((i * 0.41) % 1.9);
    const sz = 1.3 + ((i * 0.59) % 2.6);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    boulders.setMatrixAt(bPlaced, dummy.matrix);
    tint.setHSL(0.58, 0.06, 0.38 + ((i * 0.023) % 0.18));
    boulders.setColorAt(bPlaced, tint);
    bPlaced++;
  }
  boulders.count = bPlaced;
  boulders.instanceMatrix.needsUpdate = true;
  if (boulders.instanceColor) boulders.instanceColor.needsUpdate = true;
  boulders.computeBoundingSphere();
  scene.add(boulders);

  // =========================================================
  // 8B. REALISTIC MODE WATER PUDDLES, TURBINE MIST & ALPINE VALLEY HAZE
  // =========================================================
  const puddleGroup = new THREE.Group();
  puddleGroup.visible = false;
  const puddleSpecs: Array<[number, number, number, number, number]> = [
    [22, 8.03, 5.5, 5.8, 4.2],
    [32, 8.03, 1.5, 6.2, 4.6],
    [16, 8.03, -6.5, 4.6, 3.8],
    [29, 8.03, 28.0, 6.8, 5.4],
    [28, 8.03, 52.0, 5.5, 4.8],
    [26, 8.03, 78.0, 6.4, 5.2],
    [-55, 1.43, 3.5, 6.5, 2.8],
    [-82, 12.03, -15.0, 7.2, 5.5],
    [-20, 18.63, -17.5, 7.6, 5.8],
    [-4, 18.63, -21.0, 6.4, 4.6],
    [-28, 70.32, -37.2, 6.8, 3.6],
    [6, 70.32, -37.0, 5.8, 3.4],
  ];
  const puddleGeo = new THREE.PlaneGeometry(1, 1);
  puddleGeo.rotateX(-Math.PI / 2);
  puddleSpecs.forEach(([px, py, pz, sx, sz], idx) => {
    const pm = new THREE.Mesh(puddleGeo, puddleMaterial);
    pm.position.set(px, py, pz);
    pm.scale.set(sx, 1, sz);
    pm.rotation.y = idx * 0.7;
    puddleGroup.add(pm);
  });
  scene.add(puddleGroup);

  const mistSprites: THREE.Sprite[] = [];
  const secondaryNozzleMistSprites: THREE.Sprite[] = [];
  const mistMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  for (const [mx, my, mz, ms] of [
    [-35, 1.8, 5.0, 13.5],
    [-25, 1.8, 5.0, 13.5],
    [-15, 1.8, 5.0, 13.5],
    [-5, 1.8, 5.0, 13.5],
    [5, 1.8, 5.0, 13.5],
    [-84, 2.0, -2.0, 16],
  ]) {
    const sp = new THREE.Sprite(mistMat.clone());
    sp.position.set(mx, my, mz);
    sp.scale.set(ms * 1.45, ms * 0.72, 1);
    scene.add(sp);
    mistSprites.push(sp);
    if (mx >= -35 && mx <= 5) {
      const nsp = new THREE.Sprite(mistMat.clone());
      nsp.position.set(mx, 6.4, -0.4);
      nsp.scale.set(6.8, 4.6, 1);
      scene.add(nsp);
      secondaryNozzleMistSprites.push(nsp);
    }
  }

  // Soft Atmospheric Alpine Valley Mist Layers drifting in upstream gorge & canyon ridges
  const valleyMistSprites: THREE.Sprite[] = [];
  for (const [vx, vy, vz, vs] of [
    [-68, 62, -215, 58],
    [42, 64, -215, 62],
    [-92, 46, -125, 68],
    [68, 48, -125, 66],
    [-108, 22, 42, 74],
    [94, 24, 58, 72],
    [-105, 18, 115, 78],
    [98, 20, 128, 74],
  ]) {
    const vm = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xcbe2fa,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    );
    vm.position.set(vx, vy, vz);
    vm.scale.set(vs * 1.75, vs * 0.55, 1);
    scene.add(vm);
    valleyMistSprites.push(vm);
  }

  // =========================================================
  // 8B. TWO-DAM WORLD EXPANSION (PRIMARY DAM, UNDERGROUND EMV TUNNEL, SWITCHYARD, TREATMENT & PUMPS)
  // =========================================================
  const expansion = buildWorldExpansion(
    scene,
    tex,
    {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      roadMat,
      floorTileMat,
      waterMaterial,
      puddleMaterial,
      glowTex,
    },
    floors,
    ramps,
    walls,
    interactives,
    getTerrainHeight,
    monitors
  );
  expansion.ladders.push(...extraLadders);


  // =========================================================
  // TWO-DAM CREST CONNECTOR BRIDGE + SECONDARY DAM ACCESS SYSTEM
  // =========================================================
  // Retain the existing Canyon Service Highway. This additional elevated bridge
  // connects the actual Primary Dam crest (Y=104) to the Main/Secondary Dam crest
  // (Y=70.2), crossing the Primary Reservoir and outlet gorge as continuous walkable geometry.
  const crestConnector = new THREE.Group();
  crestConnector.name = 'Primary-to-Secondary Dam Crest Connector Bridge';
  const bridgeStartZ = -411.0, bridgeEndZ = -42.0;
  const bridgeStartY = 104.0, bridgeEndY = 70.2;
  const bridgeLength = Math.hypot(bridgeEndZ - bridgeStartZ, bridgeStartY - bridgeEndY);
  const bridgeAngle = Math.atan2(bridgeStartY - bridgeEndY, bridgeEndZ - bridgeStartZ);
  const bridgeMidZ = (bridgeStartZ + bridgeEndZ) / 2;
  const bridgeMidY = (bridgeStartY + bridgeEndY) / 2;
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.05, bridgeLength), roadMat);
  bridgeDeck.position.set(-10, bridgeMidY, bridgeMidZ);
  bridgeDeck.rotation.x = bridgeAngle;
  bridgeDeck.castShadow = true; bridgeDeck.receiveShadow = true;
  crestConnector.add(bridgeDeck);
  const bridgeUnderbeam = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.72, bridgeLength), darkSteelMat);
  bridgeUnderbeam.position.set(-10, bridgeMidY - 0.78, bridgeMidZ);
  bridgeUnderbeam.rotation.x = bridgeAngle;
  crestConnector.add(bridgeUnderbeam);
  for (const sideX of [-5.05, 5.05]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.65, bridgeLength), steelMat);
    rail.position.set(-10 + sideX, bridgeMidY + 1.05, bridgeMidZ);
    rail.rotation.x = bridgeAngle;
    crestConnector.add(rail);
    const lowerChord = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, bridgeLength), darkSteelMat);
    lowerChord.position.set(-10 + sideX, bridgeMidY - 0.05, bridgeMidZ);
    lowerChord.rotation.x = bridgeAngle;
    crestConnector.add(lowerChord);
    const topChord = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, bridgeLength), steelMat);
    topChord.position.set(-10 + sideX, bridgeMidY + 2.05, bridgeMidZ);
    topChord.rotation.x = bridgeAngle;
    crestConnector.add(topChord);
  }
  // Repeated cross-bracing gives the long span a proper through-truss silhouette.
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const z = THREE.MathUtils.lerp(bridgeStartZ, bridgeEndZ, t);
    const y = THREE.MathUtils.lerp(bridgeStartY, bridgeEndY, t);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.18, 0.18), steelMat);
    cross.position.set(-10, y + 1.8, z);
    crestConnector.add(cross);
    // Bridge expansion joint & dashed lane markings along deck surface
    const joint = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.04, 0.24), darkSteelMat);
    joint.position.set(-10, y + 0.54, z);
    joint.rotation.x = bridgeAngle;
    crestConnector.add(joint);
    if (i < 30 && i % 2 === 0) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 4.8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      dash.position.set(-10, y + 0.55, z + 6.0);
      dash.rotation.x = bridgeAngle;
      crestConnector.add(dash);
    }
    for (const sx of [-4.75, 4.75]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.7, 0.18), darkSteelMat);
      post.position.set(-10 + sx, y + 0.95, z);
      crestConnector.add(post);
    }
  }
  // Piers are grounded against the actual gorge/reservoir terrain, not suspended props.
  for (const z of [-92, -148, -204, -260, -316, -372]) {
    const t = (z - bridgeStartZ) / (bridgeEndZ - bridgeStartZ);
    const deckY = THREE.MathUtils.lerp(bridgeStartY, bridgeEndY, t);
    const bedY = getTerrainHeight(-10, z);
    const pierHeight = Math.max(3.5, deckY - bedY - 1.0);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.8, pierHeight, 3.2), damConcreteMat);
    pier.position.set(-10, bedY + pierHeight / 2, z);
    pier.castShadow = true; pier.receiveShadow = true;
    crestConnector.add(pier);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 5.0), darkSteelMat);
    cap.position.set(-10, deckY - 1.0, z);
    crestConnector.add(cap);
  }
  const bridgeEdgeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const sx of [-4.55, 4.55]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, bridgeLength - 4), bridgeEdgeMat);
    edge.position.set(-10 + sx, bridgeMidY + 0.62, bridgeMidZ);
    edge.rotation.x = bridgeAngle;
    crestConnector.add(edge);
  }
  scene.add(crestConnector);
  ramps.push({
    minX: -15.5, maxX: -4.5, minZ: bridgeStartZ, maxZ: bridgeEndZ,
    axis: 'z', startY: bridgeStartY, endY: bridgeEndY,
    name: 'Primary–Secondary Dam Crest Connector Bridge',
  });
  floors.push(
    { minX: -16, maxX: -4, minZ: -425, maxZ: -410, y: 104.0, name: 'Primary Dam Bridge Landing' },
    { minX: -16, maxX: -4, minZ: -44, maxZ: -39, y: 70.2, name: 'Secondary Dam Bridge Landing' },
  );
  for (const sx of [-5.25, 5.25]) {
    walls.push({ minX: -10 + sx - 0.22, maxX: -10 + sx + 0.22, minY: 70, maxY: 106, minZ: -412, maxZ: -41 });
  }

  // Two full-height fixed ladders on the exposed downstream side of the Secondary Dam (Left + Right),
  // anchored to heavy steel wall-mounting towers and flush crest access walkways at Y=70.2.
  const accessMetal = new THREE.MeshStandardMaterial({ color: 0x8295a3, metalness: 0.82, roughness: 0.32 });
  const accessDarkMetal = new THREE.MeshStandardMaterial({ color: 0x263744, metalness: 0.78, roughness: 0.42 });
  const accessSafetyYellow = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.22, roughness: 0.52, emissive: 0x5b3900, emissiveIntensity: 0.18 });
  const ladderRungGeo = new THREE.CylinderGeometry(0.075, 0.075, 1.25, 8);
  ladderRungGeo.rotateZ(Math.PI / 2);
  const ladderRungCount = 98;
  for (const side of [{ x: -121.0, z: -18.5, name: 'LEFT' }, { x: 101.0, z: -29.0, name: 'RIGHT' }]) {
    const ladderZ = side.z;
    const baseY = getTerrainHeight(side.x, -24.0) + 0.55;
    const ladderHeight = 70.2 - baseY;
    const ladder = new THREE.Group();
    ladder.name = `${side.name} SECONDARY DAM ACCESS LADDER`;
    for (const dx of [-0.68, 0.68]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, ladderHeight + 1.05, 0.18), accessMetal);
      rail.position.set(side.x + dx, baseY + (ladderHeight + 1.05) / 2, ladderZ);
      ladder.add(rail);
    }
    // Structural steel backing spine & wall standoffs anchoring the ladder to the crest walkway tower
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.45, ladderHeight, 0.45), accessDarkMetal);
    spine.position.set(side.x, baseY + ladderHeight / 2, ladderZ - 0.58);
    ladder.add(spine);
    for (let by = baseY + 3.0; by < 70.0; by += 4.5) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.62), accessDarkMetal);
      bracket.position.set(side.x, by, ladderZ - 0.28);
      ladder.add(bracket);
    }
    const rungs = new THREE.InstancedMesh(ladderRungGeo, accessMetal, ladderRungCount);
    const rungDummy = new THREE.Object3D();
    for (let i = 0; i < ladderRungCount; i++) {
      rungDummy.position.set(side.x, baseY + 0.25 + i * ((ladderHeight - 0.45) / (ladderRungCount - 1)), ladderZ);
      rungDummy.updateMatrix(); rungs.setMatrixAt(i, rungDummy.matrix);
    }
    rungs.instanceMatrix.needsUpdate = true;
    ladder.add(rungs);
    scene.add(ladder);
    expansion.ladders.push({ id: `main_dam_${side.name.toLowerCase()}_ladder`, x: side.x, z: ladderZ, minY: baseY, maxY: 70.2, radius: 1.9 });
    interactives.push({
      id: `main_dam_${side.name.toLowerCase()}_ladder_prompt`,
      label: `${side.name} Secondary Dam Ladder`,
      actionText: `Hold [SPACE] or [W] to climb ${side.name.toLowerCase()} ladder`,
      type: 'ladder',
      extraId: `main_dam_${side.name.toLowerCase()}_ladder`,
      position: new THREE.Vector3(side.x, baseY + 0.8, ladderZ),
      radius: 3.0,
    });
    const ladderBaseY = side.name === 'RIGHT' ? 8.0 : baseY;
    if (side.name === 'LEFT') {
      const lowerLanding = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.55, 11.5), cleanConcreteMat);
      lowerLanding.position.set(side.x, ladderBaseY - 0.25, -24.5);
      scene.add(lowerLanding);
    }
    floors.push({ minX: side.x - 3.5, maxX: side.x + 3.5, minZ: -31.0, maxZ: -17.0, y: ladderBaseY, name: `${side.name} Secondary Dam Lower Terrace` });

    // Elevated crest walkway flush at Y=70.2 joining cleanly up to Crest South Parapet (Z=-30.6)
    const topWalkZ = (ladderZ - 30.6) * 0.5;
    const topWalkLen = Math.abs(ladderZ - (-30.6));
    const ladderTopWalk = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.5, topWalkLen), cleanConcreteMat);
    ladderTopWalk.position.set(side.x, 69.95, topWalkZ);
    ladderTopWalk.castShadow = true; ladderTopWalk.receiveShadow = true;
    scene.add(ladderTopWalk);
    for (const rdx of [-2.25, 2.25]) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, Math.max(0.8, topWalkLen - 1.2)), accessSafetyYellow);
      topRail.position.set(side.x + rdx, 70.7, topWalkZ);
      scene.add(topRail);
    }
    floors.push({ minX: side.x - 2.4, maxX: side.x + 2.4, minZ: -38.0, maxZ: ladderZ + 1.0, y: 70.2, name: `${side.name} Secondary Dam Ladder Crest Walkway` });
  }

  // West Crane-to-Dam Switchback Ramp (Crane Yard Y=12.0 -> Left Lower Terrace)
  const leftTerraceY = getTerrainHeight(-121.0, -24.0) + 0.55;
  const westConnLen = Math.hypot(8.5, Math.abs(leftTerraceY - 12.0));
  const westConnMesh = new THREE.Mesh(new THREE.BoxGeometry(westConnLen, 0.5, 5.2), cleanConcreteMat);
  westConnMesh.position.set(-113.75, (leftTerraceY + 12.0) * 0.5 - 0.25, -24.0);
  westConnMesh.rotation.z = -Math.atan2(leftTerraceY - 12.0, 8.5);
  scene.add(westConnMesh);
  ramps.push({
    minX: -118.0,
    maxX: -109.5,
    minZ: -26.8,
    maxZ: -21.2,
    axis: 'x',
    startY: leftTerraceY,
    endY: 12.0,
    name: 'West Dam Access Ramp',
  });

  // East Canyon Apron spans X=66..113 at Y=8.0 directly up to Right Secondary Dam Terrace (Z=-29..14)
  ramps.push({
    minX: 89.0,
    maxX: 98.0,
    minZ: -30.2,
    maxZ: -25.8,
    axis: 'x',
    startY: 8.0,
    endY: 8.0,
    name: 'East Dam Access Ramp',
  });

  // Exactly two broad industrial staircases, one at each end of the Secondary Dam.
  const staircaseTreads = 200;
  const stairRun = 80.0 / staircaseTreads;
  for (const side of [{ name: 'LEFT', startX: -121.0, direction: 1 }, { name: 'RIGHT', startX: 101.0, direction: -1 }]) {
    const stairZ = -24.0;
    const stairBaseY = side.name === 'RIGHT' ? 8.0 : getTerrainHeight(side.startX, stairZ) + 0.55;
    const stairRise = (70.2 - stairBaseY) / staircaseTreads;
    const treadGeo = new THREE.BoxGeometry(stairRun + 0.035, 0.30, 3.2);
    const treads = new THREE.InstancedMesh(treadGeo, cleanConcreteMat, staircaseTreads);
    const treadEdgeGeo = new THREE.BoxGeometry(0.13, 0.055, 3.28);
    const treadEdges = new THREE.InstancedMesh(treadEdgeGeo, accessSafetyYellow, staircaseTreads);
    const stairDummy = new THREE.Object3D();
    for (let i = 0; i < staircaseTreads; i++) {
      const x = side.startX + side.direction * (i + 0.5) * stairRun;
      const y = stairBaseY + (i + 0.5) * stairRise;
      stairDummy.position.set(x, y, stairZ);
      stairDummy.updateMatrix(); treads.setMatrixAt(i, stairDummy.matrix);
      stairDummy.position.set(x + side.direction * stairRun * 0.36, y + 0.17, stairZ);
      stairDummy.updateMatrix(); treadEdges.setMatrixAt(i, stairDummy.matrix);
    }
    treads.instanceMatrix.needsUpdate = true;
    treadEdges.instanceMatrix.needsUpdate = true;
    treadEdges.castShadow = false;
    scene.add(treadEdges);
    treads.castShadow = true; treads.receiveShadow = true;
    scene.add(treads);
    // Inclined stringer beam and vertical concrete support piers beneath staircase
    const stairLength = Math.hypot(80.0, 70.2 - stairBaseY);
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(stairLength, 0.55, 2.8), accessDarkMetal);
    stringer.position.set((side.startX + side.startX + side.direction * 80) / 2, (stairBaseY + 70.2) / 2 - 0.38, stairZ);
    stringer.rotation.z = side.direction === 1 ? Math.atan2(70.2 - stairBaseY, 80.0) : -Math.atan2(70.2 - stairBaseY, 80.0);
    scene.add(stringer);
    for (const pt of [0.25, 0.5, 0.75, 0.96]) {
      const px = side.startX + side.direction * 80 * pt;
      const py = stairBaseY + (70.2 - stairBaseY) * pt;
      let bed = getTerrainHeight(px, stairZ);
      // Support piers sit cleanly on roofs/slabs rather than piercing interiors or tunnels
      if (px >= -68 && px <= -42) bed = Math.max(bed, 22.6);
      else if (px >= 16 && px <= 32) bed = Math.max(bed, 15.6);
      else if (px >= 35 && px <= 53) bed = Math.max(bed, 21.4);
      else if (px >= 53 && px <= 68) bed = Math.max(bed, 8.0);
      if (py - bed < 1.2) continue;
      const colH = py - bed;
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, colH, 2.2), damConcreteMat);
      col.position.set(px, bed + colH / 2 - 0.15, stairZ);
      scene.add(col);
    }
    const minX = Math.min(side.startX, side.startX + side.direction * 80);
    const maxX = Math.max(side.startX, side.startX + side.direction * 80);
    ramps.push({
      minX, maxX, minZ: stairZ - 1.8, maxZ: stairZ + 1.8, axis: 'x',
      startY: side.direction === 1 ? stairBaseY : 70.2,
      endY: side.direction === 1 ? 70.2 : stairBaseY,
      name: `${side.name} Secondary Dam Staircase`,
    });
    floors.push({ minX: side.startX - 3, maxX: side.startX + 3, minZ: stairZ - 3, maxZ: stairZ + 3, y: stairBaseY, name: `${side.name} Staircase Lower Landing` });
    for (const edgeZ of [stairZ - 1.75, stairZ + 1.75]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(80.0, 0.22, 0.22), accessSafetyYellow);
      rail.position.set((side.startX + side.startX + side.direction * 80) / 2, (stairBaseY + 70.2) / 2 + 1.0, edgeZ);
      rail.rotation.z = side.direction === 1 ? Math.atan2(70.2 - stairBaseY, 80.0) : -Math.atan2(70.2 - stairBaseY, 80.0);
      scene.add(rail);
      // 12 stepped collision boxes following the slope so floors underneath (East Deck / Powerhouse Roof) stay 100% clear!
      const railSegs = 12;
      for (let rs = 0; rs < railSegs; rs++) {
        const sx0 = THREE.MathUtils.lerp(side.startX, side.startX + side.direction * 80, rs / railSegs);
        const sx1 = THREE.MathUtils.lerp(side.startX, side.startX + side.direction * 80, (rs + 1) / railSegs);
        const sy0 = THREE.MathUtils.lerp(stairBaseY, 70.2, rs / railSegs);
        const sy1 = THREE.MathUtils.lerp(stairBaseY, 70.2, (rs + 1) / railSegs);
        walls.push({
          minX: Math.min(sx0, sx1),
          maxX: Math.max(sx0, sx1),
          minY: Math.min(sy0, sy1),
          maxY: Math.max(sy0, sy1) + 1.4,
          minZ: edgeZ - 0.12,
          maxZ: edgeZ + 0.12,
        });
      }
      for (let k = 0; k <= 20; k++) {
        const t = k / 20;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.15, 0.13), accessDarkMetal);
        post.position.set(side.startX + side.direction * 80 * t, stairBaseY + (70.2 - stairBaseY) * t + 0.55, edgeZ);
        scene.add(post);
      }
    }
    if (side.name === 'LEFT') {
      const lowerLanding = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.5, 5.0), cleanConcreteMat);
      lowerLanding.position.set(side.startX, stairBaseY - 0.25, stairZ);
      scene.add(lowerLanding);
    }
    const accessSign = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.35, 0.16), new THREE.MeshStandardMaterial({ color: 0x102b38, emissive: 0x075985, emissiveIntensity: 0.55, roughness: 0.42 }));
    accessSign.position.set(side.startX, stairBaseY + 2.0, stairZ + 2.25);
    scene.add(accessSign);

    // Flush elevated landing at Y=70.2 joining the upper stair flight seamlessly to Dam Crest Road edge (Z=-30.6)
    const topX = side.startX + side.direction * 80;
    const topWalk = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.5, 6.6), cleanConcreteMat);
    topWalk.position.set(topX, 69.95, -27.3);
    topWalk.castShadow = true; topWalk.receiveShadow = true;
    scene.add(topWalk);
    floors.push({ minX: topX - 2.5, maxX: topX + 2.5, minZ: -38.0, maxZ: -24.0, y: 70.2, name: `${side.name} Secondary Dam Staircase Crest Landing` });
  }

  const facilities = buildFacilitiesAndFleet(
    scene,
    tex,
    {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      roadMat,
      floorTileMat,
      waterMaterial,
      glowTex,
    },
    floors,
    ramps,
    walls,
    interactives
  );

  const outpost = buildOutpostAndSpecialProps(
    scene,
    {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      roadMat,
    },
    floors,
    ramps,
    walls,
    interactives
  );

  const morningGlory = buildMorningGlorySpillway(
    scene,
    {
      damConcrete: damConcreteMat,
      cleanConcrete: cleanConcreteMat,
      steel: steelMat,
      darkSteel: darkSteelMat,
    },
    walls
  );
  floors.push(...morningGlory.conduitFloors);
  ramps.push(...morningGlory.conduitRamps);
  walls.push(...morningGlory.conduitWalls);

  const compositeDam = buildCompositeDamFeatures(
    scene,
    tex,
    {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      roadMat,
    },
    floors,
    ramps,
    walls,
    interactives,
    waterMaterial
  );

  const interiorWing = buildInteriorWing(
    scene,
    tex,
    {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      floorTileMat,
    },
    floors,
    ramps,
    walls,
    interactives
  );

  const largeDamWater = buildLargeDamWaterSystem(
    scene,
    tex,
    {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      roadMat,
    },
    floors,
    ramps,
    walls,
    interactives,
    waterMaterial
  );

  // =========================================================
  // 8B. PRIMARY 5 SPILLWAY GATES, DUAL INTERNAL GALLERIES & ALL 23 FACILITIES
  // =========================================================
  const facilitiesBundle: DamFacilitiesBundle = {
    records: [],
    lights: [],
    garageDoors: [],
    relocatables: [],
    animatedFans: [],
    animatedFlowStrips: [],
    dynamicObjects: [],
    monitorPlanes: [],
  };

  const gatesAndGalleries = buildPrimarySpillwayGatesAndDualGalleries(
    scene,
    tex,
    {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      roadMat,
      floorTileMat,
      waterMaterial,
    },
    floors,
    ramps,
    walls,
    interactives,
    facilitiesBundle
  );
  expansion.primarySpillwayGates.push(...gatesAndGalleries.primarySpillwayGates);
  expansion.primarySpillwayJets.push(...gatesAndGalleries.primarySpillwayJets);
  expansion.primarySpillwayJetUniforms.push(...gatesAndGalleries.primarySpillwayJetUniforms);
  expansion.primarySpillwayBoilRings.push(...gatesAndGalleries.primarySpillwayBoilRings);
  expansion.primarySpillwayWakeFans.push(...gatesAndGalleries.primarySpillwayWakeFans);
  expansion.primarySpillwayMistSprites.push(...gatesAndGalleries.primarySpillwayMistSprites);
  expansion.primarySpillwayDischargeLights.push(gatesAndGalleries.primarySpillwayDischargeLight);
  expansion.nappeUniforms.push(...gatesAndGalleries.nappeUniforms);
  expansion.dynamicObjects.push(...gatesAndGalleries.dynamicObjects);

  buildFacilitiesPartA({
    scene,
    tex,
    monitors,
    mats: {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      roadMat,
      floorTileMat,
    },
    floors,
    walls,
    interactives,
    bundle: facilitiesBundle,
    getTerrainHeight,
  });

  buildFacilitiesPartB({
    scene,
    tex,
    monitors,
    mats: {
      damConcreteMat,
      cleanConcreteMat,
      steelMat,
      darkSteelMat,
      roadMat,
      floorTileMat,
    },
    floors,
    ramps,
    walls,
    interactives,
    bundle: facilitiesBundle,
    getTerrainHeight,
  });

  // =========================================================
  // 9. GROUND HEIGHT & LOCATION QUERY HELPERS
  // =========================================================
  const getGroundHeight = (x: number, currentY: number, z: number): number => {
    if (z <= -1080 || (currentY < 6.0 && z <= -340)) {
      return getSubterraneanFloorAndBounds(x, currentY, z).floorY;
    }
    // Check ramps first
    for (const r of ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const t =
          r.axis === 'x'
            ? THREE.MathUtils.clamp((x - r.minX) / (r.maxX - r.minX), 0, 1)
            : THREE.MathUtils.clamp((z - r.minZ) / (r.maxZ - r.minZ), 0, 1);
        const ry = THREE.MathUtils.lerp(r.startY, r.endY, t);
        if (Math.abs(currentY - ry) < 3.4) return ry;
      }
    }

    // Check floor platforms closest at or below currentY + step height
    let bestY = -2.2;
    let found = false;
    for (const f of floors) {
      if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
        if (f.y <= currentY + 2.4 && (!found || f.y > bestY)) {
          bestY = f.y;
          found = true;
        }
      }
    }
    if (found) return bestY;

    // Continuous terrain fallback across canyon hills, Vortarix Island beaches/trails & reservoirs
    return Math.max(-2.2, Math.min(140, getTerrainHeight(x, z)));
  };

  const getLocationName = (x: number, y: number, z: number): string => {
    if (
      Math.hypot(x - LAKE_MORNING_GLORY_CENTER_X, z - LAKE_MORNING_GLORY_CENTER_Z) < 27
    ) {
      return 'Deep Lake Cup-Shaped Overflow Spillway';
    }
    if (x >= -124 && x <= -88 && z >= -475 && z <= -236 && y >= 38 && y < 74) {
      return x >= -102 ? 'Lake Conduit Interior Tour Gallery' : 'Lake Middle Outlet Tunnel (29m Bore)';
    }
    if (x >= -158 && x <= -124 && z >= -114 && z <= 64 && y < 22) {
      return x >= -136 ? 'Primary Conduit Interior Tour Gallery' : 'Primary Middle Outlet Tunnel (29m Bore)';
    }
    if (z <= -1080) {
      if (y < -175) return 'Primordial Expanse — Underground Ocean';
      if (Math.hypot(x + 12, z + 2060) < 165) return 'Voraxis Sanctuary & Nesting Caldera';
      if (Math.hypot(x + 345, z + 1800) < 110 || Math.hypot(x - 395, z + 1880) < 110) {
        return 'Primordial Expanse — Geothermal Chamber';
      }
      if (Math.abs(x) > 250 && z > -1650 && z < -1250) {
        return 'Primordial Expanse — Ancient Underground Forest';
      }
      return 'The Primordial Expanse';
    }
    if (z <= -340 && y < 4.0) {
      const tier = getDeepLakeVerticalTier(y, z);
      if (tier === 'primordial_tunnel') return 'Northern Abyssal Rift Tunnel → Primordial Expanse';
      if (tier === 'sunken_plain_900ft') return '900-ft Sunken Plain & Wrecks';
      if (tier === 'descending_shaft') return 'Descending Abyssal Shaft (900 → 150,000 ft)';
      return '150,000-ft Hadal Cavern Dome';
    }
    if (
      z < -426 &&
      z >= DEEP_LAKE_BOUNDS.minZ &&
      x > DEEP_LAKE_BOUNDS.minX &&
      x < DEEP_LAKE_BOUNDS.maxX
    ) {
      if (isInsideVortarixCave(x, y, z)) {
        return 'Vortarix Island · Coastal Basalt Sea Cave';
      }
      if (Math.hypot(x - VORTARIX_JETTY_POS.x, z - VORTARIX_JETTY_POS.z) < 11) {
        return 'Vortarix Island · Research Jetty';
      }
      if (Math.hypot(x - VORTARIX_SUMMIT_POS.x, z - VORTARIX_SUMMIT_POS.z) < 18 && y >= 129) {
        return 'Vortarix Island · Summit Research Outpost';
      }
      if (
        x >= VORTARIX_ISLAND_BOUNDS.minX &&
        x <= VORTARIX_ISLAND_BOUNDS.maxX &&
        z >= VORTARIX_ISLAND_BOUNDS.minZ &&
        z <= VORTARIX_ISLAND_BOUNDS.maxZ &&
        getTerrainHeight(x, z) >= VORTARIX_ISLAND_BOUNDS.waterlineY - 0.15
      ) {
        return y >= 114 ? 'Vortarix Island · Highland Ridge' : 'Vortarix Island · Coastal Shoreline';
      }
      return y < 48 ? 'Deep Lake Abyssal Chasm (3x)' : 'Deep Lake (3x Expanded)';
    }
    if (z >= -426 && z <= -394 && x >= 56 && x <= 90 && z >= -421 && z <= -415.5) {
      if (y >= 87.5 && y < 93.0) return 'Primary Dam Inspection Gallery';
      if (y >= 79.5 && y < 85.0) return 'Primary Dam Drainage Gallery';
    }
    if (z >= -426 && z <= -372 && x >= -40 && x <= 70) {
      if (y > 100) return 'Primary Dam Crest';
      if (y >= 93.8 && y <= 100 && x >= -37 && x <= 56) {
        return x <= 18.5 ? 'Primary Powerhouse Roof' : 'Primary East Wing Roof';
      }
      if (x >= 36.0 && x <= 51.5 && z >= -408.5 && z <= -396.0) return 'Primary Control Room';
      if (x >= -36.5 && x <= 18.5 && z >= -410.5 && z <= -386.5) return 'Primary Turbine & Generator Room';
      if (x >= 36.0 && x <= 55.8 && z > -396.0 && z <= -384.5) return 'Primary Dam Lobby';
      if (x >= 18.5 && x < 36.0 && z >= -396.0 && z <= -384.5) return 'Primary Meeting Room';
      if (x >= 18.5 && x <= 37.5 && z > -384.5 && z <= -372.0) return 'Primary Cafeteria';
      if (x > 37.5 && x <= 55.8 && z > -384.5 && z <= -372.0) return 'Primary Break Room';
      if (x >= -37 && x <= 19 && z >= -383.5 && z <= -378.5 && y >= 81.5 && y <= 87.5) {
        return 'Primary Iron Net Catwalk';
      }
      if (z <= -394) return 'Primary Dam Complex';
    }
    if (z >= -426 && z <= -394) {
      if (y > 100) return 'Primary Dam Crest';
      return 'Primary Dam Complex';
    }
    // Check relocatable facility wings dynamically by updated world floor bounds
    for (const rb of facilitiesBundle.relocatables) {
      const f = rb.floors[0]?.zone;
      if (f && x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ && y >= rb.baseY - 0.5 && y < rb.baseY + 5.8) {
        return rb.name;
      }
    }
    if (x > -17 && x < -3 && z >= -411 && z <= -42 && y > 70) return 'Twin-Dam Crest Connector Bridge';
    if (z > -394 && z < -242) {
      if (x >= 56 && x <= 74) return 'Canyon Service Highway';
      if (z >= -332 && z <= -318) return 'Gorge Inspection Bridge';
      return 'Primary Dam Outlet Gorge';
    }
    if (x >= 43 && x <= 66 && z >= -28 && z <= 12 && y < 7.2) {
      return y >= 4.4 ? 'EMV Elevated Valve Walkway' : 'Underground EMV Pipe Tunnel';
    }
    if (x >= 70 && x <= 94 && z >= -29 && z <= -1 && y >= 7) return '230kV Electrical Switchyard';
    if (x >= 66 && x <= 112 && z >= 36 && z <= 94 && y >= 7) return 'Water Treatment & Pumping Plant';
    if (x >= 52 && x <= 66 && z >= 14 && z <= 52) return 'Level-330 Emergency Outlet Chute';
    if (z >= 216 && z <= 274 && x >= 28 && x <= 84) {
      if (y >= 41.0) return 'Evac Center · Helipad Roof';
      if (y >= 33.5) return 'Evac Center · 3F Observation Deck';
      if (y >= 13.0) return 'Evac Center · 2F Party, Lounge & Restaurant';
      return 'Evac Center · 1F Entrance & Reception';
    }
    if (z >= 146 && z <= 215 && x >= 44 && x <= 68) return 'Evacuation Tunnel';
    if (z >= 128 && z <= 168 && x >= 8 && x <= 44.5) return 'Special Unit Base of Oil Inc.';
    if (
      Math.hypot(x - MORNING_GLORY_CENTER_X, z - MORNING_GLORY_CENTER_Z) < 26
    ) {
      return 'Morning Glory Bell-Mouth Spillway';
    }
    if (Math.hypot(x - 192, z + 82) < 12) return 'Intake Tower (East Conduit)';
    if (x <= -129 && x >= -158 && z >= -68 && z <= 38) return 'Auxiliary Spillway';
    if (x >= 120 && x <= 158 && z >= -46 && z <= 10) return 'Concrete Dam · 5 Spillway Gates & Sluices';
    if (x >= 117 && x <= 162 && z > 10 && z <= 60) return 'Main Spillway USBR Stilling Basin';
    if (x >= 228 && x <= 268 && z >= -46 && z <= 18) return 'East Overflow Crest & Vertical Lift Gates';
    if (x >= 228 && x <= 268 && z > 18 && z <= 58) return 'East Spillway Stilling Basin';
    if (x >= 204 && x <= 223 && z >= 10 && z <= 198) return 'Irrigation Water Distribution Canal';
    if (Math.hypot(x - 208, z + 82) < 9) return 'Outlet Works Screening Platform';
    if (x >= 184 && x <= 200 && z >= -18 && z <= 98) return 'Conduit Outlet Pipe & Chute';
    if (x >= 158 && x <= 228 && z >= -52 && z <= -18) return 'Earthen Dam Wing';
    if (z < -42 && z > -245 && x > -122 && x < 268) return 'Primary Reservoir';
    if (x < -38 && x > -126 && z >= -27.5 && z <= -20.5 && y > 20 && y < 69.5) return 'Left Secondary Dam Staircase';
    if (x > 18 && x < 106 && z >= -27.5 && z <= -20.5 && y > 16 && y < 69.5) return 'Right Secondary Dam Staircase';
    if (y > 67 && z >= -44 && z <= -30) return 'Secondary Dam Crest (Service Road)';
    if (y > 21.5 && x >= -68 && x <= -42 && z >= -32 && z <= -8) return 'Atrium Roof';
    if (y > 17.5 && x >= -44 && x <= 14 && z >= -34 && z <= -6) return 'Powerhouse Roof';
    if (x >= -42 && x <= -8 && z >= -32 && z <= -20) return 'Secondary Dam Control Room';
    if (x > -8 && x <= 12 && z >= -32 && z <= -20) return 'Secondary Turbine & Generator Room';
    if (x >= -42 && x <= 12 && z >= -20 && z <= -8) return 'Spine Corridor';
    if (x >= -60.5 && x <= -53.5 && z >= -32 && z <= -28.2) return 'Break Room';
    if (x > -53.5 && x <= -45.5 && z >= -32 && z <= -28.2) return 'Cafeteria';
    if (x >= -53.5 && x <= -43.5 && z > -28.2 && z <= -20.0 && y < 14.0) return 'Cafeteria Dining Hall';
    if (x >= -68 && x <= -42 && z >= -32 && z <= -8) return 'Grand Atrium Lobby';
    if (x >= -67.5 && x <= -43.5 && z >= -8.2 && z <= -4.2 && y >= 7.0) return 'Atrium Waterfront Balcony';
    if (x >= 16.5 && x <= 31.5 && z >= -25.5 && z <= -13) return 'Garage Unit-01';
    if (x >= 12 && x < 16.5 && z >= -25 && z <= -11) return 'East Plaza Courtyard';
    if (y > 15 && x >= 35 && x <= 53 && z >= -25 && z <= -11) {
      if (x >= 38 && x <= 50 && z >= -23.5 && z <= -13.7 && y < 21.2) return 'Secondary Dam Meeting Room';
      return 'East Control Deck';
    }
    if (x >= -110 && x <= -68 && z >= -32 && z <= -8) return 'Crane Yard';
    if (x >= -68 && x <= 13 && z >= -4.5 && z <= 0 && y >= 1.8 && y <= 5) return 'Iron Net Catwalk';
    if (x >= -68 && x <= -44 && z >= 0 && z <= 8) return 'Boat Dock';
    if (x >= -104 && x <= -68 && z >= -10 && z <= 7) return 'Water Drain - ΔP';
    if (x >= 64 && x <= 105 && z >= -14 && z <= 10 && y >= 12.0) return 'Canyon Suspension Footbridge';
    if (x >= 4 && x <= 23 && z >= 14 && z <= 33 && y >= 7) return 'Medical Bay & Blast Shelter';
    if (x >= 36 && x <= 52 && z >= 14 && z <= 30 && y >= 7) return 'Security & CCTV Command Center';
    if (x >= 40.5 && x <= 47.5 && z > 29.2 && z < 50.2 && y >= 7) return 'Security-Operator Skyway Bridge';
    for (const room of interiorWing.operatorRooms) {
      if (
        x >= room.bounds.minX &&
        x <= room.bounds.maxX &&
        z >= room.bounds.minZ &&
        z <= room.bounds.maxZ &&
        y >= 7 &&
        y < 14
      ) {
        return `Operator Room ${room.code}`;
      }
    }
    if (x >= 38 && x <= 64.5 && z >= 50.2 && z < 86 && y >= 7) return 'Operator Wing Corridor';
    if (x >= 36 && x <= 65.5 && z >= 86 && z <= 118 && y >= 7) return 'Big Exhibition Gallery';
    if (x >= 76 && x <= 105 && z >= 9 && z <= 35 && y >= 14.0) return 'Secondary Storage & Equipment Warehouse';
    if (x >= 76 && x <= 105 && z >= 9 && z <= 35 && y >= 7) return 'Maintenance Workshop & Fleet Yard';
    if (x >= 71.5 && x <= 83.5 && z >= 0.5 && z <= 12.5 && y >= 7) return 'Secondary Electrical Switchgear Room';
    if (x >= 70.5 && x <= 86.5 && z >= 148.5 && z <= 161.5 && y >= 7) return 'Secondary Backup Power Room';
    if (x >= 89.5 && x <= 105.5 && z >= 148.5 && z <= 161.5 && y >= 7) return 'Secondary Fire Protection Room';
    if (x >= 66 && x <= 110 && z >= 136 && z <= 146 && y >= 7) return 'Secondary Parking Area';
    if (x >= 94 && x <= 133 && z >= -362 && z <= -347 && y >= 87) return 'Primary Parking Area';
    if (x >= 35.5 && x <= 103 && z >= -40.5 && z <= -35.5) {
      if (y >= 15.5 && y < 21.0) return 'Secondary Dam Inspection Gallery';
      if (x <= 58.5 && y >= 7.5 && y < 13.0) return 'Secondary Dam Drainage Gallery';
    }
    if (x >= 95 && x <= 113 && z >= -28 && z <= -8 && y >= 7) return 'East Canyon Helipad';
    if (x >= 12 && x <= 113 && z >= -32 && z <= 14) return 'Main Entrance Plaza';
    if (x >= 20 && x <= 38 && z > 14) return 'Approach Bridge Road';
    if (z >= OCEAN_Z_MIN) return `Ocean · ${getOceanHabitatAt(x, y, z).name}`;
    if (z >= OCEAN_COASTAL_BARRIER_Z_MIN) return 'Coastal Barrier Headland';
    if (z >= 205) return 'Giant Downstream Water Bodies';
    if (z >= -8 && z < 36 && y <= 4) return 'Secondary Dam Tailrace';
    if (z >= 36 && z < 205) return 'Secondary Reservoir';
    if (y <= 0.4) return 'Downstream River Basin';
    return 'Dam Basin';
  };

  // Freeze static architectural transform matrices for high FPS CPU performance
  const dynamicRoots = new Set<THREE.Object3D>([
    craneGroup,
    radarDish,
    breachGroup,
    bigHoleGroup,
    tidalWaveMesh,
    waterMesh,
    upperWaterMesh,
    secondaryWaterMesh,
    damCenterBreakGroup,
    damWallCenter,
    damWallCrestCenter,
    damTitlePlane,
    puddleGroup,
    ...breachDebrisPool.map((d) => d.mesh),
    ...breachMistSprites,
    ...waveCrestSprites,
    ...valleyMistSprites,
    ...proceduralFractures.map((f) => f.group),
    ...turbines.map((t) => t.blades),
    ...turrets.map((t) => t.head),
    ...alarmBeacons,
    ...boats,
    ...evacBoats.map((e) => e.group),
    ...specialDoors.map((d) => d.mesh),
    ...mistSprites,
    ...secondaryNozzleMistSprites,
    ...turbineJets,
    ...waterfallBoilRings,
    ...expansion.dynamicObjects,
    ...facilities.dynamicObjects,
    ...outpost.dynamicObjects,
    ...interiorWing.dynamicObjects,
    ...morningGlory.dynamicObjects,
    ...compositeDam.dynamicObjects,
    ...largeDamWater.dynamicObjects,
    ...facilitiesBundle.dynamicObjects,
    ...evacCenter.dynamicObjects,
    ...vortarixIsland.dynamicObjects,
  ]);
  scene.traverse((obj) => {
    let isDyn = dynamicRoots.has(obj);
    let p = obj.parent;
    while (!isDyn && p) {
      if (dynamicRoots.has(p)) isDyn = true;
      p = p.parent;
    }
    if (!isDyn) {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    }
  });

  return {
    floors,
    ramps,
    walls,
    interactives,
    specialDoors,
    turbines,
    turrets,
    alarmBeacons,
    alarmLights,
    breachGroup,
    breachSpray,
    boats,
    evacBoats,
    turbineJets,
    turbineJetUniforms,
    secondaryBoilRings,
    secondaryWakeFans,
    secondaryNozzleMistSprites,
    waterfallBoilRings,
    waterfallBoilUniforms,
    dischargeLight,
    penstockFlowUniforms,
    pipeHallFlowUniforms,
    craneGroup,
    craneHook,
    waterMesh,
    upperWaterMesh,
    secondaryWaterMesh,
    damCenterBreakGroup,
    damCenterWallBox,
    damCenterParapetWallBoxes,
    damWallCenter,
    damWallCrestCenter,
    damTitlePlane,
    bigHoleGroup,
    tidalWaveMesh,
    breakWaveUniforms: [...breakWaveUniforms, ...expansion.nappeUniforms],
    breachDebrisPool,
    breachMistSprites,
    waveCrestSprites,
    valleyMistSprites,
    proceduralFractures,
    puddleGroup,
    mistSprites,
    waterfalls,
    radarDish,
    damCracks,
    crimsonSpillMats,
    weatherUniforms,
    damMaterials: {
      damConcrete: damConcreteMat,
      cleanConcrete: cleanConcreteMat,
      road: roadMat,
      steel: steelMat,
      terrain: terrainMat,
      floorTile: floorTileMat,
    },
    turbineXs: [-35, -25, -15, -5, 5],
    expansion,
    facilities,
    outpost,
    interiorWing,
    morningGlory,
    compositeDam,
    largeDamWater,
    deepLake,
    hadalCavern,
    primordialExpanse,
    vortarixIsland,
    facilitiesBundle,
    evacCenter,
    hologramMaterials: [
      ...hologramMaterials,
      ...expansion.hologramMaterials,
      ...facilities.hologramMaterials,
    ],
    getLocationName,
    getGroundHeight,
    getTerrainHeight,
  };
}
