import * as THREE from 'three';
import {
  createHologramEnergyMaterial,
  createPipeFlowMaterial,
  createSpillwayNappeMaterial,
  createTurbineBoilRingMaterial,
  createTurbineEjectionMaterial,
  DamBreakWaveUniforms,
  PipeFlowUniforms,
  TurbineJetUniforms,
} from './materials';
import { MonitorScreenRenderer, TextureLibrary } from './textures';
import {
  FloorZone,
  InteractiveZone,
  RampZone,
  WallBox,
} from './worldBuilder';

export interface LadderVolume {
  id: string;
  x: number;
  z: number;
  minY: number;
  maxY: number;
  radius: number;
}

export interface FireVisualCluster {
  id: string;
  active: boolean;
  intensity: number; // 0..1
  pos: THREE.Vector3;
  group: THREE.Group;
  flames: THREE.Mesh[];
  smoke: THREE.Sprite;
}

export interface UnderwaterLeakVisual {
  id: number;
  active: boolean;
  pos: THREE.Vector3;
  group: THREE.Group;
  ring: THREE.Mesh;
  bubbles: THREE.Mesh[];
}

export interface PrimaryTurbineVisual {
  id: number;
  blades: THREE.Group;
  coreMesh: THREE.Mesh;
  coreSprite: THREE.Sprite;
  smokePos: THREE.Vector3;
}

export interface WorldExpansionRefs {
  dynamicObjects: THREE.Object3D[];
  ladders: LadderVolume[];
  // Natural Lake water surface & Colossal Primary Dam visuals
  upperCatchmentWater: THREE.Mesh;
  connectingRiverMeshes: THREE.Mesh[];
  primarySpillwayGates: THREE.Mesh[];
  primaryOutletGates: THREE.Mesh[];
  primarySpillwayJets: THREE.Object3D[];
  primarySpillwayJetUniforms: TurbineJetUniforms[][];
  primarySpillwayBoilRings: THREE.Mesh[];
  primarySpillwayWakeFans: THREE.Mesh[];
  primarySpillwayMistSprites: THREE.Sprite[];
  primarySpillwayDischargeLights: THREE.PointLight[];
  primaryGears: THREE.Mesh[];
  primaryCounterweights: THREE.Group[];
  primarySpillwayCables: THREE.Mesh[];
  primaryCrackSprays: THREE.Mesh[];
  primarySluiceRods: THREE.Mesh[];
  primaryGantryCrane: THREE.Group;
  primaryGantryTrolley: THREE.Group;
  lakeIntakeBeacons: THREE.MeshBasicMaterial[];
  lakeIntakeValves: THREE.Group[];
  gorgeBypassWheels: THREE.Group[];
  gorgeDiffuserFoam: THREE.Mesh;
  gorgeDiffuserJetMesh: THREE.Mesh;
  gorgeDiffuserJetUniforms: TurbineJetUniforms[];
  gorgePipeFlowUniform: PipeFlowUniforms;
  primaryTurbineFlowUniforms: PipeFlowUniforms[];
  emvPipeFlowUniforms: PipeFlowUniforms[];
  nappeUniforms: DamBreakWaveUniforms[];
  primaryTurbines: PrimaryTurbineVisual[];
  primaryTurbineRotors: THREE.Group[];
  primaryTurbineJets: THREE.Object3D[];
  primaryTurbineJetUniforms: TurbineJetUniforms[][];
  primaryBoilRings: THREE.Mesh[];
  primaryWakeFans: THREE.Mesh[];
  primaryTurbineCores: THREE.Mesh[];
  primaryMistSprites: THREE.Sprite[];
  primaryNozzleMistSprites: THREE.Sprite[];
  primaryTailraceNappeMeshes: THREE.Mesh[];
  primaryPuddleGroup: THREE.Group;
  primaryCrimsonSpillMats: THREE.MeshBasicMaterial[];
  primaryDischargeLight: THREE.PointLight;
  primaryAlarmBeacon: THREE.Group;
  // Underground Level-330 EMV Tunnel & Outlet
  emvHandwheels: THREE.Group[];
  emvStems: THREE.Mesh[];
  emvPipeMeshes: THREE.Mesh[];
  emvOutletJets: THREE.Mesh[];
  tunnelFloodMesh: THREE.Mesh;
  pipeRuptureGroup: THREE.Group;
  // Treatment & Pumps & Switchyard
  clarifierArms: THREE.Group[];
  pumpCouplings: THREE.Mesh[];
  txFireAnchors: THREE.Vector3[];
  // Vehicles & ROV
  atvGroup: THREE.Group;
  atvWheels: THREE.Mesh[];
  rovGroup: THREE.Group;
  rovLight: THREE.SpotLight;
  // Disasters
  aircraftGroup: THREE.Group;
  aircraftProps: THREE.Mesh[];
  crashDebrisGroup: THREE.Group;
  landslideGroup: THREE.Group;
  fireClusters: FireVisualCluster[];
  underwaterLeaks: UnderwaterLeakVisual[];
  hologramMaterials: THREE.ShaderMaterial[];
}

export interface ExpansionMaterials {
  damConcreteMat: THREE.Material;
  cleanConcreteMat: THREE.Material;
  steelMat: THREE.Material;
  darkSteelMat: THREE.Material;
  roadMat: THREE.Material;
  floorTileMat: THREE.Material;
  waterMaterial: THREE.Material;
  puddleMaterial?: THREE.Material;
  glowTex: THREE.Texture;
}

export function buildWorldExpansion(
  scene: THREE.Scene,
  tex: TextureLibrary,
  mats: ExpansionMaterials,
  floors: FloorZone[],
  ramps: RampZone[],
  walls: WallBox[],
  interactives: InteractiveZone[],
  getTerrainHeight?: (x: number, z: number) => number,
  monitors?: MonitorScreenRenderer
): WorldExpansionRefs {
  const dynamicObjects: THREE.Object3D[] = [];
  const ladders: LadderVolume[] = [];

  const {
    damConcreteMat,
    cleanConcreteMat,
    steelMat,
    darkSteelMat,
    roadMat,
    floorTileMat,
    waterMaterial,
    puddleMaterial,
    glowTex,
  } = mats;

  const yellowSafetyMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.4,
    metalness: 0.35,
  });
  const redValveMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.45,
  });
  const bluePipeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.38,
    metalness: 0.55,
  });
  const emeraldPipeMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.42,
    metalness: 0.5,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.3,
    metalness: 0.85,
  });
  const cyanCoreMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const violetCoilMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
  const hologramMaterials: THREE.ShaderMaterial[] = [];
  const { material: primaryHoloMat } = createHologramEnergyMaterial(0x00f0ff, 0.45);
  hologramMaterials.push(primaryHoloMat);

  const jetMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x00f0ff,
    emissiveIntensity: 0.48,
    transparent: true,
    opacity: 0.72,
    roughness: 0.15,
  });

  const addStaticBox = (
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

  // Helper to attach directional signage cleanly
  const addSign = (
    lines: string[],
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    bg = '#0f172a',
    fg = '#f8fafc',
    dangerHeader = false
  ) => {
    const signTex = tex.createSignTexture(lines, { bg, fg, dangerHeader });
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    scene.add(m);
  };

  // =========================================================
  // 1. CONTINUOUS CANYON SERVICE ROAD (Main Plaza Y=8 -> Primary Dam Y=88)
  // =========================================================
  // Climbs along East Canyon Bench X = 60..70, Z = -32..-400 (368m run, +80m climb)
  const roadStartZ = -32;
  const roadEndZ = -402;
  const roadStartY = 8.0;
  const roadEndY = 88.0;
  const roadX = 64.5;
  const roadWidth = 9.0;

  const roadLen = Math.hypot(roadEndZ - roadStartZ, roadEndY - roadStartY);
  const roadSlopeAngle = Math.atan2(roadEndY - roadStartY, roadStartZ - roadEndZ);
  const serviceRoadDeck = new THREE.Mesh(new THREE.BoxGeometry(roadWidth, 1.2, roadLen), roadMat);
  serviceRoadDeck.position.set(roadX, (roadStartY + roadEndY) / 2 - 0.6, (roadStartZ + roadEndZ) / 2);
  serviceRoadDeck.rotation.x = roadSlopeAngle;
  serviceRoadDeck.receiveShadow = true;
  serviceRoadDeck.castShadow = true;
  scene.add(serviceRoadDeck);

  // Guardrails (split cleanly at Gorge Inspection Bridge Z=-328..-322) & Grounded Support Pylons along the Gorge Service Viaduct
  for (let i = 1; i <= 11; i++) {
    const t = i / 12;
    const py = THREE.MathUtils.lerp(roadStartY, roadEndY, t);
    const pz = THREE.MathUtils.lerp(roadStartZ, roadEndZ, t);
    const terrainY = getTerrainHeight ? getTerrainHeight(roadX, pz) : py - 24;
    const minY = Math.min(py - 24.6, terrainY - 1.5);
    const maxY = py - 0.6;
    const pHeight = Math.max(2.0, maxY - minY);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, pHeight, 1.4), damConcreteMat);
    pillar.position.set(roadX, minY + pHeight / 2, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);
    walls.push({
      minX: roadX - 0.7,
      maxX: roadX + 0.7,
      minY,
      maxY,
      minZ: pz - 0.7,
      maxZ: pz + 0.7,
    });
  }
  const addHighwayRailSpan = (rx: number, zStart: number, zEnd: number) => {
    const t0 = (roadStartZ - zStart) / (roadStartZ - roadEndZ);
    const t1 = (roadStartZ - zEnd) / (roadStartZ - roadEndZ);
    const y0 = THREE.MathUtils.lerp(roadStartY, roadEndY, t0);
    const y1 = THREE.MathUtils.lerp(roadStartY, roadEndY, t1);
    const spanLen = Math.hypot(zStart - zEnd, y1 - y0);
    const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, spanLen), darkSteelMat);
    rMesh.position.set(rx, (y0 + y1) / 2 + 0.55, (zStart + zEnd) / 2);
    rMesh.rotation.x = roadSlopeAngle;
    scene.add(rMesh);

    const optLine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, spanLen), cyanCoreMat);
    optLine.position.set(rx + (rx < roadX ? 0.05 : -0.05), (y0 + y1) / 2 + 1.16, (zStart + zEnd) / 2);
    optLine.rotation.x = roadSlopeAngle;
    scene.add(optLine);

    // Stepped solid guardrail collision segments matching the slope
    const segs = Math.max(2, Math.round(Math.abs(zStart - zEnd) / 18));
    for (let s = 0; s < segs; s++) {
      const sz0 = THREE.MathUtils.lerp(zStart, zEnd, s / segs);
      const sz1 = THREE.MathUtils.lerp(zStart, zEnd, (s + 1) / segs);
      const sy0 = THREE.MathUtils.lerp(y0, y1, s / segs);
      const sy1 = THREE.MathUtils.lerp(y0, y1, (s + 1) / segs);
      walls.push({
        minX: rx - 0.2,
        maxX: rx + 0.2,
        minY: Math.min(sy0, sy1),
        maxY: Math.max(sy0, sy1) + 1.4,
        minZ: Math.min(sz0, sz1),
        maxZ: Math.max(sz0, sz1),
      });
    }
  };
  // West highway rail leaves a 6.4m portal gap at Z=-328.2..-321.8 for Gorge Inspection Bridge!
  addHighwayRailSpan(roadX - roadWidth / 2 + 0.2, -32, -321.8);
  addHighwayRailSpan(roadX - roadWidth / 2 + 0.2, -328.2, -402);
  addHighwayRailSpan(roadX + roadWidth / 2 - 0.2, -32, -402);

  // Register continuous walkable/drivable ramp for Service Road (minZ -> maxZ so startY is Primary Dam high end)
  ramps.push({
    minX: roadX - roadWidth / 2 - 0.5,
    maxX: roadX + roadWidth / 2 + 0.5,
    minZ: roadEndZ,
    maxZ: roadStartZ,
    axis: 'z',
    startY: roadEndY,
    endY: roadStartY,
    name: 'Canyon Service Highway',
  });

  // Gravel Pull-Out Pad at Z=-340..-328 for Plasma Gorge Excavator (flush with highway west edge X=60.0)
  addStaticBox(8.0, 4.0, 12.0, 56.0, 71.5, -334, damConcreteMat, true);
  for (const bz of [-338, -330]) {
    const ty = getTerrainHeight ? getTerrainHeight(56.0, bz) : 44.0;
    const minY = Math.min(68.0, ty - 1.5);
    const maxY = 69.5;
    const bH = Math.max(2.0, maxY - minY);
    addStaticBox(7.6, bH, 2.2, 56.0, minY + bH / 2, bz, damConcreteMat, true);
  }
  floors.push({ minX: 52.0, maxX: 60.5, minZ: -340.0, maxZ: -328.0, y: 73.5, name: 'Gorge Excavator Pull-Out' });
  ramps.push({ minX: 57.5, maxX: 61.5, minZ: -340.0, maxZ: -328.0, axis: 'x', startY: 73.5, endY: 73.3, name: 'Excavator Apron Ramp' });

  // =========================================================
  // 2. NATURAL LAKE, COLOSSAL PRIMARY DAM & OUTLET GORGE
  // =========================================================
  // Natural / Deep Lake Water Sheet upstream of the Primary Dam (X=-316..316, Z=-1062..-426.2, flush with dam batter)
  const upperCatchWaterGeo = new THREE.PlaneGeometry(632, 635.8, 72, 76);
  upperCatchWaterGeo.rotateX(-Math.PI / 2);
  const upperCatchmentWater = new THREE.Mesh(upperCatchWaterGeo, waterMaterial);
  upperCatchmentWater.position.set(0, 98.0, -744.1);
  upperCatchmentWater.receiveShadow = true;
  upperCatchmentWater.renderOrder = 2;
  scene.add(upperCatchmentWater);
  dynamicObjects.push(upperCatchmentWater);

  // Northern Catchment Feeding Waterfall Mesh at expanded Deep Lake northern gorge (behind Vortarix Island)
  const catchmentFall = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 46, 8, 12),
    jetMat
  );
  catchmentFall.position.set(-12, 118, -1056);
  catchmentFall.rotation.x = 0.24;
  scene.add(catchmentFall);

  // Shared Additive Lamp Glow Sprite Material (matches Secondary Dam cyber plasma pylons & turbine core halos)
  const primLampGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // COLOSSAL PRIMARY DAM — Unified Secondary Dam Architectural Design (X=-158..+142, Crest Y=104.0, Foundation Y=32.0)
  // 1) Sculpted Battered Arch-Gravity Monolith Profile (UV-scaled weathered concrete + upstream batter + flared downstream haunch)
  const buildPrimaryDamMonolith = (
    width: number,
    centerX: number,
    opts: {
      topY?: number;
      downstreamHaunch?: boolean;
      haunchTopY?: number;
      collide?: boolean;
    } = {}
  ) => {
    const topY = opts.topY ?? 101.0;
    const baseY = 32.0;
    const haunchLowY = 56.0;
    const haunchPeakY = 58.0;
    const haunchTopY = opts.haunchTopY ?? topY;
    const downstreamHaunch = opts.downstreamHaunch ?? true;
    const upBaseZ = -11.75; // Z = -430.0 (clears Deep-Lake Intake shafts at Z=-433.8)
    const upTopZ = THREE.MathUtils.lerp(upBaseZ, -7.75, (topY - baseY) / (101.0 - baseY));

    const shape = new THREE.Shape();
    shape.moveTo(upBaseZ, baseY);
    shape.lineTo(7.75, baseY);
    if (downstreamHaunch) {
      shape.lineTo(7.75, haunchLowY);
      shape.lineTo(10.15, haunchPeakY);
      if (haunchTopY < topY - 0.5) {
        shape.lineTo(7.75, haunchTopY);
        shape.lineTo(7.75, topY);
      } else {
        shape.lineTo(7.75, topY);
      }
    } else {
      shape.lineTo(7.75, topY);
    }
    shape.lineTo(upTopZ, topY);
    shape.closePath();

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
    mesh.position.set(centerX, 0, -418.25);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (opts.collide !== false) {
      walls.push({
        minX: centerX - width / 2,
        maxX: centerX + width / 2,
        minY: baseY,
        maxY: topY,
        minZ: -426.0,
        maxZ: -410.5,
      });
    }
  };

  // Continuous Primary Dam across ALL 300m: West Flank, 5-Turbine Core, Internal Gallery Block (X=56..90), 5-Gate Spillway Sill (X=90..132), East Flank (X=132..142)
  buildPrimaryDamMonolith(86, -115, { topY: 101.0, downstreamHaunch: true });
  buildPrimaryDamMonolith(16, -64, { topY: 101.0, downstreamHaunch: true });
  buildPrimaryDamMonolith(24, -44, { topY: 101.0, downstreamHaunch: true, haunchTopY: 80.2 });
  buildPrimaryDamMonolith(44, -10, { topY: 101.0, downstreamHaunch: true, haunchTopY: 88.0 });
  buildPrimaryDamMonolith(44, 34, { topY: 101.0, downstreamHaunch: true, haunchTopY: 80.2 });

  // Gallery Section visual shell (X=56..90) with split WallBoxes leaving Internal Inspection (Y=88..92.2) & Drainage (Y=80..84.2) Galleries unobstructed
  buildPrimaryDamMonolith(34, 73, { topY: 101.0, downstreamHaunch: true, collide: false });
  walls.push(
    { minX: 56.0, maxX: 90.0, minY: 32.0, maxY: 79.95, minZ: -426.0, maxZ: -410.5 }, // Solid concrete below Drainage Gallery (keeps X=56..90, Y<=79.95 solid!)
    { minX: 56.0, maxX: 90.0, minY: 80.0, maxY: 101.0, minZ: -426.0, maxZ: -420.4 }, // North upstream wall behind galleries
    { minX: 56.0, maxX: 79.0, minY: 84.2, maxY: 87.95, minZ: -420.4, maxZ: -416.1 }, // Floor slab between Drainage & Inspection (open X=79..90 stair shaft)
    { minX: 56.0, maxX: 90.0, minY: 92.2, maxY: 101.0, minZ: -420.4, maxZ: -416.1 }, // Roof slab above Inspection Gallery
    { minX: 56.0, maxX: 90.0, minY: 80.0, maxY: 87.95, minZ: -416.1, maxZ: -410.5 }, // South wall lower tier (solid)
    { minX: 56.0, maxX: 57.5, minY: 88.0, maxY: 101.0, minZ: -416.1, maxZ: -410.5 }, // South wall west of Inspection portal (X=57.5..61.5 open!)
    { minX: 61.5, maxX: 90.0, minY: 88.0, maxY: 101.0, minZ: -416.1, maxZ: -410.5 }, // South wall east of Inspection portal
    { minX: 57.5, maxX: 61.5, minY: 92.2, maxY: 101.0, minZ: -416.1, maxZ: -410.5 }  // South wall lintel above Inspection portal
  );
  // East 5-Gate Spillway Ogee Sill (X=90..132, Y=92.8) + Solid East Flank (X=132..142)
  buildPrimaryDamMonolith(42, 111, { topY: 92.8, downstreamHaunch: false, collide: false });
  buildPrimaryDamMonolith(10, 137, { topY: 101.0, downstreamHaunch: true });

  // Wing Foundation Aprons cleanly beneath Y=32 monoliths (Y = 27..32)
  addStaticBox(86, 5, 22, -115, 29.5, -418.25, cleanConcreteMat, true);
  addStaticBox(86, 5, 22, 99, 29.5, -418.25, cleanConcreteMat, true);

  // Darkened Wet Concrete Waterline Band mounted flush along full 300m sloped upstream Deep-Lake face (X=-158..+142)
  const primWetWaterlineMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.25,
    metalness: 0.12,
  });
  const primWetSlopeAngle = Math.atan2(4.0, 69.0);
  const fullWaterBand = new THREE.Mesh(new THREE.BoxGeometry(300, 10.4, 0.2), primWetWaterlineMat);
  fullWaterBand.position.set(-8, 95.8, -426.42);
  fullWaterBand.rotation.x = primWetSlopeAngle;
  scene.add(fullWaterBand);

  // Sculpted Sloped Concrete Buttress Ribs with Steel Expansion Spines (kept clear of 5 Spillway Bays X=90..132 & Plaza Deck Y>=85)
  for (const bx of [-143, -119, -95, -76, -58, 64, 86, 136]) {
    const baseY = 37.0;
    const ribTopY = bx === 64 ? 85.0 : 101.0;
    const ribShape = new THREE.Shape();
    ribShape.moveTo(0.0, baseY);
    ribShape.lineTo(6.2, baseY);
    ribShape.lineTo(2.4, ribTopY);
    ribShape.lineTo(0.0, ribTopY);
    ribShape.lineTo(2.4, 58.0);
    ribShape.lineTo(0.0, 56.0);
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
    rib.position.set(bx, 0, -410.5);
    rib.castShadow = true;
    rib.receiveShadow = true;
    scene.add(rib);

    walls.push({ minX: bx - 1.8, maxX: bx + 1.8, minY: baseY, maxY: ribTopY, minZ: -410.5, maxZ: -404.3 });
    addStaticBox(8.5, 5.0, 10.5, bx, 34.5, -399.05, cleanConcreteMat, true);

    const slopeLen = Math.hypot(6.2 - 2.4, 101.0 - baseY) - 0.8;
    const slopeAngle = Math.atan2(6.2 - 2.4, 101.0 - baseY);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.95, slopeLen, 0.7), darkSteelMat);
    spine.position.set(bx, (baseY + 101.0) * 0.5, -406.05);
    spine.rotation.x = -slopeAngle;
    scene.add(spine);
  }
  // Upper Shoulder Framing Buttress Ribs cleanly above Powerhouse Roof (Y=98.2..101.0)
  for (const bx of [-38, 18]) {
    const baseY = 98.2;
    const upperRibShape = new THREE.Shape();
    upperRibShape.moveTo(0.0, baseY);
    upperRibShape.lineTo(2.6, baseY);
    upperRibShape.lineTo(1.8, 101.0);
    upperRibShape.lineTo(0.0, 101.0);
    upperRibShape.closePath();

    const uRibGeo = new THREE.ExtrudeGeometry(upperRibShape, { depth: 2.6, bevelEnabled: false });
    uRibGeo.translate(0, 0, -1.3);
    uRibGeo.rotateY(-Math.PI / 2);
    uRibGeo.computeVertexNormals();
    const uUv = uRibGeo.attributes.uv;
    for (let u = 0; u < uUv.count; u++) {
      uUv.setXY(u, uUv.getX(u) * 0.14, uUv.getY(u) * 0.14);
    }
    const uRib = new THREE.Mesh(uRibGeo, cleanConcreteMat);
    uRib.position.set(bx, 0, -410.5);
    uRib.castShadow = true;
    uRib.receiveShadow = true;
    scene.add(uRib);
  }

  // Dam Crest Overhang Concrete Deck & Two-Lane Asphalt Roadway across full 300m span (Y=101..104)
  addStaticBox(86, 3.0, 12.0, -115, 102.5, -418.0, damConcreteMat, true);
  addStaticBox(128, 3.0, 12.0, -8, 102.5, -418.0, damConcreteMat, true);
  addStaticBox(86, 3.0, 12.0, 99, 102.5, -418.0, damConcreteMat, true);

  addStaticBox(86, 0.14, 7.8, -115, 104.02, -418.0, roadMat, false, false);
  addStaticBox(128, 0.14, 7.8, -8, 104.02, -418.0, roadMat, false, false);
  addStaticBox(86, 0.14, 7.8, 99, 104.02, -418.0, roadMat, false, false);

  // Glowing Cyan Inductive Mag-Lane Center Strips on Primary Dam Crest Road
  for (const laneZ of [-417.85, -418.15]) {
    const laneStrip = new THREE.Mesh(new THREE.PlaneGeometry(299, 0.14), cyanCoreMat);
    laneStrip.rotation.x = -Math.PI / 2;
    laneStrip.position.set(-8, 104.1, laneZ);
    scene.add(laneStrip);
  }

  floors.push(
    { minX: -158, maxX: -72, minZ: -425, maxZ: -411, y: 104.0, name: 'Primary Dam West Crest Extension' },
    { minX: -72, maxX: 56, minZ: -425, maxZ: -411, y: 104.0, name: 'Primary Dam Crest Bridge' },
    { minX: 56, maxX: 142, minZ: -425, maxZ: -411, y: 104.0, name: 'Primary Dam East Crest Extension' }
  );

  // Walkable Steel Access Bridge from Primary Dam West Crest (X=-96, Z=-424, Y=104) to Deep Lake Cup Spillway Crest Ring (Z=-459.5, Y=102.7)
  const lakeBridgeLen = Math.hypot(35.5, 1.3);
  const lakeBridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, lakeBridgeLen), steelMat);
  lakeBridgeDeck.position.set(-96, 103.12, -441.75);
  lakeBridgeDeck.rotation.x = -Math.atan2(1.3, 35.5);
  lakeBridgeDeck.castShadow = true;
  lakeBridgeDeck.receiveShadow = true;
  scene.add(lakeBridgeDeck);
  for (const rOff of [-2.1, 2.1]) {
    const bRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, lakeBridgeLen), darkSteelMat);
    bRail.position.set(-96 + rOff, 103.85, -441.75);
    bRail.rotation.x = -Math.atan2(1.3, 35.5);
    scene.add(bRail);
  }
  ramps.push({
    minX: -98.2,
    maxX: -93.8,
    minZ: -459.8,
    maxZ: -423.8,
    axis: 'z',
    startY: 102.7,
    endY: 104.0,
    name: 'Deep Lake Cup Spillway Bridge',
  });

  // Obsidian Titanium Parapets & Holographic Energy Barriers across FULL 300m Primary Dam Crest
  const addPrimarySegmentedParapet = (
    zPos: number,
    segments: Array<[number, number]>
  ) => {
    for (const [minX, maxX] of segments) {
      const w = maxX - minX;
      const cx = (minX + maxX) / 2;
      addStaticBox(w, 0.85, 0.65, cx, 104.425, zPos, darkSteelMat, true, false);
      const hb = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.05), primaryHoloMat);
      hb.position.set(cx, 105.32, zPos);
      scene.add(hb);
      walls.push({ minX, maxX, minY: 104.0, maxY: 105.8, minZ: zPos - 0.34, maxZ: zPos + 0.34 });
    }
  };
  addPrimarySegmentedParapet(-423.8, [
    [-158.0, -98.4],
    [-93.6, -50.2],
    [-45.8, -12.2],
    [-7.8, 25.8],
    [30.2, 142.0],
  ]);
  addPrimarySegmentedParapet(-412.2, [
    [-158.0, -15.6],
    [-4.4, 21.2],
    [24.8, 51.0],
    [56.5, 142.0],
  ]);

  // Architectural Crest Identity Sign for Primary Dam (matches Secondary Dam framed crest sign on south parapet)
  const primaryDamSignTex = tex.createSignTexture(
    ['PRIMARY DAM', '5-TURBINE HYDRO-CORE POWERHOUSE'],
    { bg: '#111827', fg: '#f8fafc', width: 512, height: 180 }
  );
  for (const postX of [74.8, 89.2]) {
    addStaticBox(0.36, 4.4, 0.36, postX, 106.2, -412.2, darkSteelMat, false);
  }
  const primaryDamSignFrame = new THREE.Mesh(
    new THREE.BoxGeometry(15.2, 4.2, 0.42),
    darkSteelMat
  );
  primaryDamSignFrame.position.set(82, 109.2, -412.2);
  const primaryDamSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 3.5),
    new THREE.MeshBasicMaterial({ map: primaryDamSignTex, side: THREE.DoubleSide })
  );
  primaryDamSign.position.set(82, 109.2, -411.96);
  scene.add(primaryDamSignFrame, primaryDamSign);

  // Holographic Cyber Emblem on Battered Downstream Flanks
  const primEmblemTex = tex.createSignTexture(
    ['AEGIS PRIMARY CORE MK.IX', '5-TURBINE ARCH-GRAVITY DAM'],
    {
      transparentBg: true,
      fg: '#38bdf8',
      fontSize: 44,
      width: 1024,
      height: 320,
    }
  );
  const primBatterAngle = -Math.atan2(2.4, 43.0);
  for (const ex of [-107, 117.5]) {
    const emblem = new THREE.Mesh(
      new THREE.PlaneGeometry(17.5, 5.5),
      new THREE.MeshBasicMaterial({
        map: primEmblemTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    emblem.position.set(ex, 79.5, -409.05);
    emblem.rotation.x = primBatterAngle;
    scene.add(emblem);
  }

  // Keyed Granite/Concrete Canyon Thrust Abutment Blocks flush outside Primary Dam ends (X=-176..-158 & +142..+160)
  for (const abx of [-167, 151]) {
    addStaticBox(18, 72, 24, abx, 68, -418, damConcreteMat, true);
    addStaticBox(20, 4.5, 26, abx, 29.75, -418, cleanConcreteMat, true);
  }

  // Vertical Bronze Monolith Contraction Joint Seals & Concrete Pilasters aligned along battered downstream face
  const bronzeJointMat = new THREE.MeshStandardMaterial({ color: 0x92632a, roughness: 0.38, metalness: 0.72 });
  for (const jx of [-131, -85, -66, -44, 24, 46, 74, 95]) {
    const isShoulder = jx > -50 && jx < 50;
    const pilH = isShoulder ? 12.0 : 42.5;
    const pilY = isShoulder ? 94.5 : 79.5;
    const pilZ = isShoulder ? -410.45 : -409.3;
    const pilRot = isShoulder ? 0 : primBatterAngle;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.72, pilH, 0.55), cleanConcreteMat);
    pil.position.set(jx, pilY, pilZ);
    pil.rotation.x = pilRot;
    const seal = new THREE.Mesh(new THREE.BoxGeometry(0.22, pilH, 0.65), bronzeJointMat);
    seal.position.set(jx, pilY, pilZ + 0.08);
    seal.rotation.x = pilRot;
    scene.add(pil, seal);
  }

  // Continuous Architectural Crest Cornice Coping & Instanced Cantilever Corbel Brackets
  for (const [cx0, cx1, cz] of [
    [-158, -98.5, -426.15],
    [-93.5, -50.3, -426.15],
    [-45.7, -12.3, -426.15],
    [-7.7, 25.7, -426.15],
    [30.3, 142, -426.15],
    [-158, -15.8, -410.15],
    [-4.2, 20.5, -410.15],
    [25.5, 50.5, -410.15],
    [57.5, 142, -410.15],
  ] as Array<[number, number, number]>) {
    addStaticBox(cx1 - cx0, 0.9, 1.35, (cx0 + cx1) * 0.5, 101.45, cz, cleanConcreteMat, false);
  }
  const primCorbelGeo = new THREE.BoxGeometry(1.1, 2.4, 2.0);
  const primCorbelCoords: Array<[number, number]> = [];
  for (let cx = -150; cx <= 134; cx += 8.8) {
    const clearUp = Math.abs(cx + 96) > 3.2 && Math.abs(cx + 48) > 3.2 && Math.abs(cx + 10) > 3.2 && Math.abs(cx - 28) > 3.2;
    const clearDown = (cx < -16.0 || cx > -4.0) && Math.abs(cx - 23) > 3.0 && (cx < 50.0 || cx > 58.0);
    if (clearUp) primCorbelCoords.push([cx, -425.95]);
    if (clearDown) primCorbelCoords.push([cx, -410.45]);
  }
  const primCorbelInst = new THREE.InstancedMesh(primCorbelGeo, cleanConcreteMat, primCorbelCoords.length);
  const primCorbelDummy = new THREE.Object3D();
  for (let i = 0; i < primCorbelCoords.length; i++) {
    const [cx, cz] = primCorbelCoords[i];
    primCorbelDummy.position.set(cx, 100.15, cz);
    primCorbelDummy.rotation.x = cz < -418 ? -0.35 : 0.35;
    primCorbelDummy.updateMatrix();
    primCorbelInst.setMatrixAt(i, primCorbelDummy.matrix);
  }
  primCorbelInst.instanceMatrix.needsUpdate = true;
  scene.add(primCorbelInst);

  // 3 Standalone Deep-Lake Intake Towers (X = -48, -10, +28, Z = -433.8)
  const lakeIntakeBeacons: THREE.MeshBasicMaterial[] = [];
  const lakeIntakeValves: THREE.Group[] = [];
  const lakeTowerXs = [-48, -10, 28];
  const lakeTowerLabels = ['PT-1 LAKE VALVE', 'PT-2/3 LAKE VALVE', 'PT-4/5 LAKE VALVE'];
  lakeTowerXs.forEach((ix, tIdx) => {
    const tGrp = new THREE.Group();
    tGrp.position.set(ix, 0, -433.8);

    const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.4, 48, 8), damConcreteMat);
    lowerShaft.position.y = 56;
    lowerShaft.castShadow = true;
    lowerShaft.receiveShadow = true;
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 15, 8), darkSteelMat);
    grille.position.y = 87.5;
    tGrp.add(lowerShaft, grille);

    for (const ry of [83, 88, 93]) {
      const rackRing = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.22, 8, 24), steelMat);
      rackRing.rotation.x = Math.PI / 2;
      rackRing.position.y = ry;
      tGrp.add(rackRing);
    }
    const statorHalo = new THREE.Mesh(new THREE.TorusGeometry(4.55, 0.2, 8, 24), cyanCoreMat);
    statorHalo.rotation.x = Math.PI / 2;
    statorHalo.position.y = 95.2;
    tGrp.add(statorHalo);

    const wetCollar = new THREE.Mesh(new THREE.CylinderGeometry(3.68, 3.68, 5.2, 8), primWetWaterlineMat);
    wetCollar.position.y = 97.6;
    const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 5.2, 8), damConcreteMat);
    upperShaft.position.y = 101.0;
    upperShaft.castShadow = true;
    tGrp.add(wetCollar, upperShaft);

    const intakeStub = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 8.2, 12), darkSteelMat);
    intakeStub.rotation.x = Math.PI / 2;
    intakeStub.position.set(0, 91.0, 4.1);
    tGrp.add(intakeStub);

    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.0, 8.8), cleanConcreteMat);
    topDeck.position.y = 103.5;
    topDeck.castShadow = true;
    topDeck.receiveShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.4, 4.6), darkSteelMat);
    cabin.position.set(0, 106.2, -1.6);
    cabin.castShadow = true;
    const cabinTrim = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.24, 4.85), cyanCoreMat);
    cabinTrim.position.set(0, 108.1, -1.6);
    const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.65, 5.4), steelMat);
    cabinRoof.position.set(0, 108.7, -1.6);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.25, 4.2, 8), steelMat);
    spire.position.set(0, 111.1, -1.6);
    tGrp.add(topDeck, cabin, cabinTrim, cabinRoof, spire);

    const bMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    lakeIntakeBeacons.push(bMat);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), bMat);
    beacon.position.set(0, 113.4, -1.6);
    tGrp.add(beacon);

    const valvePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 1.45, 10), darkSteelMat);
    valvePedestal.position.set(0, 104.72, 2.1);
    const valveWheel = new THREE.Group();
    valveWheel.position.set(0, 105.65, 2.1);
    const vRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 18), redValveMat);
    vRim.rotation.x = Math.PI / 2;
    const vSpoke1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 6), steelMat);
    vSpoke1.rotation.z = Math.PI / 2;
    const vSpoke2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 6), steelMat);
    vSpoke2.rotation.x = Math.PI / 2;
    valveWheel.add(vRim, vSpoke1, vSpoke2);
    tGrp.add(valvePedestal, valveWheel);
    lakeIntakeValves.push(valveWheel);
    dynamicObjects.push(valveWheel);

    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.55, 6.4), steelMat);
    bridgeDeck.position.set(0, 103.725, 7.2);
    tGrp.add(bridgeDeck);
    for (const rx of [-1.9, 1.9]) {
      const bRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 6.4), darkSteelMat);
      bRail.position.set(rx, 104.5, 7.2);
      tGrp.add(bRail);
      walls.push({ minX: ix + rx - 0.12, maxX: ix + rx + 0.12, minY: 104.0, maxY: 105.5, minZ: -429.6, maxZ: -423.6 });
    }
    scene.add(tGrp);

    floors.push(
      { minX: ix - 2.0, maxX: ix + 2.0, minZ: -429.6, maxZ: -423.5, y: 104.0, name: `Deep-Lake Intake ${tIdx + 1} Bridge` },
      { minX: ix - 4.4, maxX: ix + 4.4, minZ: -438.2, maxZ: -429.4, y: 104.0, name: `Deep-Lake Intake Tower ${tIdx + 1}` }
    );
    walls.push(
      { minX: ix - 2.8, maxX: ix + 2.8, minY: 104.0, maxY: 109.0, minZ: -437.7, maxZ: -433.1 },
      { minX: ix - 4.5, maxX: ix + 4.5, minY: 104.0, maxY: 105.2, minZ: -438.3, maxZ: -438.0 },
      { minX: ix - 4.5, maxX: ix - 4.3, minY: 104.0, maxY: 105.2, minZ: -438.2, maxZ: -429.4 },
      { minX: ix + 4.3, maxX: ix + 4.5, minY: 104.0, maxY: 105.2, minZ: -438.2, maxZ: -429.4 }
    );
    addSign([`INTAKE TOWER ${tIdx + 1}`, lakeTowerLabels[tIdx]], 4.2, 1.3, ix, 107.6, -431.4, 0, '#050a14', '#38bdf8');
    interactives.push({
      id: `primary_intake_valve_${tIdx + 1}`,
      label: `Lake Intake Tower ${tIdx + 1} (${lakeTowerLabels[tIdx].replace(' LAKE VALVE', '')})`,
      actionText: `Toggle ${lakeTowerLabels[tIdx]} Isolation Valve`,
      type: 'primary_intake_valve',
      targetIndex: tIdx,
      position: new THREE.Vector3(ix, 104.0, -431.4),
      radius: 4.5,
    });
  });

  // 18 Sleek Angled Cyber Plasma Pylon Floodlights across Primary Dam Crest
  for (let lx = -146; lx <= 134; lx += 16) {
    if (lx > -17 && lx < -3) continue;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.4, 0.34), darkSteelMat);
    pole.position.set(lx, 107.1, -412.6);
    pole.rotation.x = 0.08;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.4), steelMat);
    arm.position.set(lx, 110.1, -413.6);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.48), cyanCoreMat);
    lamp.position.set(lx, 110.0, -414.55);
    const halo = new THREE.Sprite(primLampGlowMat);
    halo.scale.set(5.8, 5.8, 1);
    halo.position.set(lx, 109.6, -414.55);
    scene.add(pole, arm, lamp, halo);
  }

  // Steel Gantry Rail I-Beams running along outer parapet curbs (X=-68..+52, Z=-423.2 & -412.8)
  for (const rz of [-423.2, -412.8]) {
    addStaticBox(120, 0.28, 0.32, -8, 104.7, rz, steelMat, false, false);
  }
  const primaryGantryCrane = new THREE.Group();
  primaryGantryCrane.position.set(-10, 104.8, -418.0);
  for (const lx of [-3.6, 3.6]) {
    for (const lz of [-5.2, 5.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.2, 0.65), yellowSafetyMat);
      leg.position.set(lx, 3.6, lz);
      leg.castShadow = true;
      primaryGantryCrane.add(leg);
    }
    const sillBeam = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 11.4), darkSteelMat);
    sillBeam.position.set(lx, 0.3, 0);
    primaryGantryCrane.add(sillBeam);
  }
  for (const gx of [-3.6, 3.6]) {
    const bridgeGirder = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.15, 11.8), yellowSafetyMat);
    bridgeGirder.position.set(gx, 7.3, 0);
    bridgeGirder.castShadow = true;
    primaryGantryCrane.add(bridgeGirder);
  }
  const primaryGantryTrolley = new THREE.Group();
  primaryGantryTrolley.position.set(0, 8.05, 0);
  const trolleyCab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 2.4), darkSteelMat);
  const trolleyDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 12), steelMat);
  trolleyDrum.rotation.z = Math.PI / 2;
  trolleyDrum.position.y = -0.35;
  const spreaderBar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 0.8), yellowSafetyMat);
  spreaderBar.position.y = -2.1;
  for (const rz of [-0.55, 0.55]) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), steelMat);
    cable.position.set(0, -1.15, rz);
    primaryGantryTrolley.add(cable);
  }
  primaryGantryTrolley.add(trolleyCab, trolleyDrum, spreaderBar);
  primaryGantryCrane.add(primaryGantryTrolley);
  scene.add(primaryGantryCrane);
  dynamicObjects.push(primaryGantryCrane);

  // Spare Steel Stop-Log Bulkheads stacked cleanly on East Crest Apron (X=38, Z=-422.2)
  for (let sl = 0; sl < 3; sl++) {
    addStaticBox(8.6, 0.65, 1.0, 38, 104.35 + sl * 0.68, -422.2, steelMat, true, false);
  }

  // Empty legacy spillway arrays preserved for clean non-breaking WorldExpansionRefs compatibility
  const primarySpillwayGates: THREE.Mesh[] = [];
  const primaryOutletGates: THREE.Mesh[] = [];
  const primarySpillwayJets: THREE.Object3D[] = [];
  const primarySpillwayJetUniforms: TurbineJetUniforms[][] = [];
  const primarySpillwayBoilRings: THREE.Mesh[] = [];
  const primarySpillwayWakeFans: THREE.Mesh[] = [];
  const primarySpillwayMistSprites: THREE.Sprite[] = [];
  const primarySpillwayDischargeLights: THREE.PointLight[] = [];
  const primaryGears: THREE.Mesh[] = [];
  const primaryCounterweights: THREE.Group[] = [];
  const primarySpillwayCables: THREE.Mesh[] = [];
  const primaryCrackSprays: THREE.Mesh[] = [];
  const primarySluiceRods: THREE.Mesh[] = [];
  const nappeUniforms: DamBreakWaveUniforms[] = [];

  // =========================================================
  // 2B. PRIMARY DAM 5-BAY TURBINE POWERHOUSE & SECONDARY-DAM STYLE 5 FRONT TURBINES
  // =========================================================
  const primaryTurbineRotors: THREE.Group[] = [];
  const primaryTurbineJets: THREE.Object3D[] = [];
  const primaryTurbineJetUniforms: TurbineJetUniforms[][] = [];
  const primaryBoilRings: THREE.Mesh[] = [];
  const primaryWakeFans: THREE.Mesh[] = [];
  const primaryTurbineCores: THREE.Mesh[] = [];
  const primaryTurbineFlowUniforms: PipeFlowUniforms[] = [];
  const primaryTurbines: PrimaryTurbineVisual[] = [];

  const primaryTurbineXs = [-29, -19, -9, 1, 11];
  const primPipeIntakeMap = [-48, -10, -10, 28, 28];

  // Grounded concrete tailrace foundation piers, splitter piers & bay infills under Primary Powerhouse (Floor Y=88.0 -> Base Y=72.0)
  addStaticBox(55, 15.2, 18, -9, 79.6, -401.5, damConcreteMat, false);
  for (const px of [-34, -24, -14, -4, 6, 16]) {
    addStaticBox(2.6, 15.2, 6.0, px, 79.6, -389.5, damConcreteMat, false);
    if (px >= -24 && px <= 6) {
      addStaticBox(1.5, 5.2, 3.2, px, 79.4, -380.6, cleanConcreteMat, false);
      // Wet tailrace waterline sleeve at Y=80.0 where jets plunge past splitter piers
      addStaticBox(1.62, 2.2, 3.32, px, 80.1, -380.6, primWetWaterlineMat, false, false);
    }
  }
  for (const tx of primaryTurbineXs) {
    addStaticBox(7.4, 15.2, 6.0, tx, 79.6, -389.5, damConcreteMat, false);
    addStaticBox(7.52, 2.4, 0.28, tx, 80.2, -386.45, primWetWaterlineMat, false, false);
  }
  // Canyon piers anchoring Primary Powerhouse plinth into gorge floor
  for (const gx of [-30, -10, 10]) {
    const ty = getTerrainHeight ? getTerrainHeight(gx, -395) : 52.0;
    const pH = Math.max(4.0, 72.5 - (ty - 1.5));
    addStaticBox(4.2, pH, 6.0, gx, (ty - 1.5) + pH / 2, -396.0, damConcreteMat, true);
  }

  // Primary Powerhouse Main Interior Floor (X=-36.5..+18.5, Z=-410.5..-386.5, Y=88.0) & Roof (Y=98.2, clears Twin-Dam Bridge!)
  addStaticBox(55, 0.8, 24, -9, 87.6, -398.5, floorTileMat, false);
  floors.push({ minX: -36.5, maxX: 18.5, minZ: -410.5, maxZ: -386.5, y: 88.0, name: 'Primary Powerhouse Interior' });

  addStaticBox(55.4, 0.8, 24.4, -9, 97.8, -398.5, damConcreteMat, true);
  addStaticBox(55.0, 0.25, 23.6, -9, 97.25, -398.5, cleanConcreteMat, false, false);
  floors.push({ minX: -36.5, maxX: 18.5, minZ: -410.5, maxZ: -386.5, y: 98.2, name: 'Primary Powerhouse Roof' });
  // Powerhouse Roof perimeter railings (split cleanly at X=18.5 Z=-390 for Meeting Roof stair link)
  addStaticBox(55.4, 0.9, 0.4, -9, 98.65, -386.5, darkSteelMat, true, false);
  addStaticBox(55.4, 0.9, 0.4, -9, 98.65, -410.5, darkSteelMat, true, false);
  addStaticBox(0.4, 0.9, 24.0, -36.5, 98.65, -398.5, darkSteelMat, true, false);

  // Powerhouse Panoramic Front Glass Observation Wall (Z=-386.5) overlooking the 5 Front Turbines & Outlet Gorge
  const primGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.08,
    metalness: 0.14,
    transparent: true,
    opacity: 0.34,
    clearcoat: 1.0,
    envMapIntensity: 1.45,
    depthWrite: false,
  });
  addStaticBox(55.0, 4.5, 0.4, -9.0, 90.25, -386.5, damConcreteMat, true);
  addStaticBox(54.4, 4.8, 0.22, -9.0, 94.9, -386.5, primGlassMat, false, false);
  for (const mx of [-34, -24, -14, -4, 6, 16]) {
    addStaticBox(0.7, 5.2, 0.7, mx, 94.9, -386.5, damConcreteMat, true);
  }
  // Crimson Interior Spill Glow visible through Primary Powerhouse panoramic glass + Overhead Red Gantry Beam (matches Secondary Dam)
  const primaryCrimsonSpillMats: THREE.MeshBasicMaterial[] = [];
  const primCrimsonMat = new THREE.MeshBasicMaterial({
    color: 0xff1e2d,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  primaryCrimsonSpillMats.push(primCrimsonMat);
  const primControlWindowGlow = new THREE.Mesh(new THREE.PlaneGeometry(48, 3.8), primCrimsonMat);
  primControlWindowGlow.position.set(-9.0, 94.8, -386.85);
  scene.add(primControlWindowGlow);
  addStaticBox(52.0, 0.55, 0.75, -9.0, 96.15, -392.0, redValveMat, false, false);
  addStaticBox(3.2, 0.9, 1.6, -9.0, 95.55, -392.0, darkSteelMat, false, false);

  // Underwater Cherenkov Cyan Spillway Discharge Glow Light illuminating PT-1..PT-5 & Tailrace Water
  const primaryDischargeLight = new THREE.PointLight(0x00f0ff, 22, 54, 1.3);
  primaryDischargeLight.position.set(-9.0, 82.6, -377.5);
  scene.add(primaryDischargeLight);
  const primCageBulbMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

  // Secondary-Dam Style Chamfered Concrete Turbine Shroud Geometry + 80 Instanced Flange Bolts
  const primShroudShape = new THREE.Shape();
  primShroudShape.moveTo(-3.6, -2.55);
  primShroudShape.lineTo(3.6, -2.55);
  primShroudShape.lineTo(3.6, 1.95);
  primShroudShape.lineTo(2.75, 2.75);
  primShroudShape.lineTo(-2.75, 2.75);
  primShroudShape.lineTo(-3.6, 1.95);
  primShroudShape.closePath();
  const primShroudGeo = new THREE.ExtrudeGeometry(primShroudShape, {
    depth: 4.5,
    bevelEnabled: true,
    bevelSize: 0.14,
    bevelThickness: 0.14,
    bevelSegments: 2,
  });
  primShroudGeo.translate(0, 0, -2.25);
  primShroudGeo.computeVertexNormals();
  const psUv = primShroudGeo.attributes.uv;
  for (let u = 0; u < psUv.count; u++) {
    psUv.setXY(u, psUv.getX(u) * 0.2, psUv.getY(u) * 0.2);
  }

  const primBoltGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.25, 6);
  primBoltGeo.rotateX(Math.PI / 2);
  const primBoltInst = new THREE.InstancedMesh(primBoltGeo, steelMat, 80);
  const primBoltDummy = new THREE.Object3D();
  let primBoltIdx = 0;

  const PRIM_JET_MID_Z = -377.9;
  const buildPrimaryTaperedJetGeo = (radiusStart: number, radiusEnd: number, tubularSegs = 24, radialSegs = 16) => {
    // Eject horizontally outward from the turbine outlet face (Z_w=-382.0) and curve smoothly downward over the catwalk into the tailrace (Z_w=-373.3).
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 87.6, -4.1),
      new THREE.Vector3(0, 87.55, 2.6),
      new THREE.Vector3(0, 79.65, 4.6)
    );
    const geo = new THREE.TubeGeometry(curve, tubularSegs, radiusStart, radialSegs, false);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const centerTmp = new THREE.Vector3();
    for (let v = 0; v < pos.count; v++) {
      const origU = uv.getX(v);
      const origV = uv.getY(v);
      curve.getPointAt(THREE.MathUtils.clamp(origU, 0, 1), centerTmp);
      const radialScale = THREE.MathUtils.lerp(1.0, radiusEnd / radiusStart, origU);
      pos.setXYZ(
        v,
        centerTmp.x + (pos.getX(v) - centerTmp.x) * radialScale,
        centerTmp.y + (pos.getY(v) - centerTmp.y) * radialScale,
        centerTmp.z + (pos.getZ(v) - centerTmp.z) * radialScale
      );
      uv.setXY(v, origV, origU);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const primOuterJetGeo = buildPrimaryTaperedJetGeo(1.50, 1.18, 24, 18);
  const primInnerJetGeo = buildPrimaryTaperedJetGeo(0.90, 0.56, 24, 14);
  const primSpraySheathGeo = buildPrimaryTaperedJetGeo(1.56, 2.18, 24, 16);
  const primNozzleCollarGeo = new THREE.CylinderGeometry(1.48, 2.02, 1.5, 18, 1, true);
  primNozzleCollarGeo.rotateX(Math.PI / 2);
  const primBoilRingGeo = new THREE.PlaneGeometry(10.2, 10.2);
  primBoilRingGeo.rotateX(-Math.PI / 2);
  const primWakeFanGeo = new THREE.PlaneGeometry(6.8, 18.0, 1, 8);
  primWakeFanGeo.rotateX(-Math.PI / 2);
  const wakeUv = primWakeFanGeo.attributes.uv;
  for (let u = 0; u < wakeUv.count; u++) {
    wakeUv.setY(u, 1.0 - wakeUv.getY(u));
  }

  primaryTurbineXs.forEach((ptx, ptIdx) => {
    const ptNum = ptIdx + 1;
    const intakeOriginX = primPipeIntakeMap[ptIdx];

    // 1. Upstream Submerged Deep-Lake Intake Bellmouth & Trash-Rack Bars (flush on sloped upstream face Z=-426.75, Y=91)
    const intakeCollar = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.3, 10, 22), darkSteelMat);
    intakeCollar.position.set(ptx, 91.0, -426.75);
    scene.add(intakeCollar);
    for (let bar = -2; bar <= 2; bar++) {
      const rackBar = new THREE.Mesh(new THREE.BoxGeometry(0.13, 3.4, 0.24), steelMat);
      rackBar.position.set(ptx + bar * 0.52, 91.0, -426.9);
      scene.add(rackBar);
    }

    // 2. Internal Penstock Conduit inside Primary Dam concrete body feeding Hydro-Generator Room (Z=-433.8 -> -409.5)
    const intPenCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(intakeOriginX, 91.0, -432.0),
      new THREE.Vector3(ptx, 91.0, -425.0),
      new THREE.Vector3(ptx, 89.2, -417.5),
      new THREE.Vector3(ptx, 89.2, -410.4),
    ]);
    const intPenstock = new THREE.Mesh(new THREE.TubeGeometry(intPenCurve, 18, 1.28, 12, false), darkSteelMat);
    scene.add(intPenstock);

    // 3. Acrylic Sight-Glass Collar inside Primary Turbine & Generator Room showing live flow velocity
    const ptFlowMat = createPipeFlowMaterial(0x38bdf8);
    primaryTurbineFlowUniforms.push(ptFlowMat.uniforms);
    const sightCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 1.75, 16, 1, true), ptFlowMat.material);
    sightCollar.rotation.x = Math.PI / 2;
    sightCollar.position.set(ptx, 89.2, -409.9);
    sightCollar.renderOrder = 3;
    scene.add(sightCollar);

    // 4. Giant Secondary-Dam Style Front-Mounted Turbine Shroud + Ring + Bolts + Draft Tube + Runner (Y=87.6, Z=-384.3)
    const tGroup = new THREE.Group();
    tGroup.position.set(ptx, 87.6, -384.3);

    const shroud = new THREE.Mesh(primShroudGeo, damConcreteMat);
    shroud.castShadow = true;
    shroud.receiveShadow = true;
    tGroup.add(shroud);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.28, 10, 28), darkSteelMat);
    ring.position.z = 2.28;
    const statorHalo = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.08, 8, 28), cyanCoreMat);
    statorHalo.position.z = 2.42;
    const innerRing = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.0, 24), darkSteelMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.z = 2.0;
    tGroup.add(ring, statorHalo, innerRing);

    for (let k = 0; k < 16; k++) {
      const ang = (k * Math.PI * 2) / 16;
      primBoltDummy.position.set(ptx + Math.cos(ang) * 2.15, 87.6 + Math.sin(ang) * 2.15, -384.3 + 2.52);
      primBoltDummy.updateMatrix();
      primBoltInst.setMatrixAt(primBoltIdx++, primBoltDummy.matrix);
    }

    const draftBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.94, 1.94, 3.0, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x0b1524, roughness: 0.35, metalness: 0.78, side: THREE.DoubleSide })
    );
    draftBarrel.rotation.x = Math.PI / 2;
    draftBarrel.position.z = 1.05;
    const draftBackGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.88, 24),
      new THREE.MeshBasicMaterial({ color: 0x064e63 })
    );
    draftBackGlow.position.z = -0.35;
    tGroup.add(draftBarrel, draftBackGlow);

    const blades = new THREE.Group();
    blades.position.z = 2.6;
    const rHub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.42, 16), steelMat);
    rHub.rotation.x = Math.PI / 2;
    const rSpinner = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.58, 16), darkSteelMat);
    rSpinner.rotation.x = Math.PI / 2;
    rSpinner.position.z = 0.35;
    blades.add(rHub, rSpinner);
    for (let b = 0; b < 12; b++) {
      const ang = (b * Math.PI * 2) / 12;
      const rBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.76, 0.05), steelMat);
      rBlade.position.set(Math.cos(ang) * 1.02, Math.sin(ang) * 1.02, 0);
      rBlade.rotation.z = ang + Math.PI / 2;
      rBlade.rotation.y = 0.44;
      rBlade.rotation.x = 0.12;
      blades.add(rBlade);
    }
    tGroup.add(blades);

    const coreDisc = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    coreDisc.position.z = 3.05;
    const coreHalo = new THREE.Sprite(primLampGlowMat);
    coreHalo.scale.set(4.5, 4.5, 1);
    coreHalo.position.z = 3.15;
    tGroup.add(coreDisc, coreHalo);

    const cageLamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.45), primCageBulbMat);
    cageLamp.position.set(0, 2.75, 2.35);
    const cageHalo = new THREE.Sprite(primLampGlowMat);
    cageHalo.scale.set(3.4, 2.4, 1);
    cageHalo.position.set(0, 2.75, 2.65);
    tGroup.add(cageLamp, cageHalo);

    const tLabelTex = tex.createSignTexture([`TURBINE PT-${ptNum}`], {
      transparentBg: true,
      fg: '#f1f5f9',
      fontSize: 48,
      width: 384,
      height: 96,
    });
    const tSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.1),
      new THREE.MeshBasicMaterial({
        map: tLabelTex,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    tSign.position.set(0, -2.15, 2.44);
    tGroup.add(tSign);

    scene.add(tGroup);
    walls.push({
      minX: ptx - 3.6,
      maxX: ptx + 3.6,
      minY: 85.05,
      maxY: 90.35,
      minZ: -386.55,
      maxZ: -382.05,
    });

    primaryTurbines.push({
      id: ptNum,
      blades,
      coreMesh: coreDisc,
      coreSprite: coreHalo,
      smokePos: new THREE.Vector3(ptx, 89.5, -382.0),
    });
    primaryTurbineRotors.push(blades);
    primaryTurbineCores.push(coreDisc);
    dynamicObjects.push(blades);

    // 5. Multi-Layer Animated GPU Ejection Stream arching over Iron Net Catwalk into Tailrace Basin Water (Y=80.0)
    const jetGroup = new THREE.Group();
    jetGroup.position.set(ptx, 0, PRIM_JET_MID_Z);
    const outer = createTurbineEjectionMaterial(0.18, 'primary', tex.primaryWaterVortexTex);
    const inner = createTurbineEjectionMaterial(0.75, 'primary', tex.primaryWaterVortexTex);
    const spraySheath = createTurbineEjectionMaterial(-0.2, 'primary', tex.primaryWaterVortexTex);
    const nozzleCollar = createTurbineEjectionMaterial(0.38, 'primary', tex.primaryWaterVortexTex);
    const wakeFanMat = createTurbineEjectionMaterial(0.28, 'primary', tex.primaryWaterVortexTex);
    const boil = createTurbineBoilRingMaterial('primary');

    const outerJet = new THREE.Mesh(primOuterJetGeo, outer.material);
    outerJet.renderOrder = 2;
    const innerJet = new THREE.Mesh(primInnerJetGeo, inner.material);
    innerJet.renderOrder = 3;
    const sprayJet = new THREE.Mesh(primSpraySheathGeo, spraySheath.material);
    sprayJet.renderOrder = 4;
    const collarMesh = new THREE.Mesh(primNozzleCollarGeo, nozzleCollar.material);
    collarMesh.position.set(0, 87.55, -3.5);
    collarMesh.renderOrder = 3;
    const boilRing = new THREE.Mesh(primBoilRingGeo, boil.material);
    boilRing.position.set(0, 80.28, 4.6);
    boilRing.renderOrder = 2;
    const wakeFan = new THREE.Mesh(primWakeFanGeo, wakeFanMat.material);
    wakeFan.position.set(0, 80.26, 12.8);
    wakeFan.renderOrder = 2;

    jetGroup.add(outerJet, innerJet, sprayJet, collarMesh, boilRing, wakeFan);
    scene.add(jetGroup);

    primaryTurbineJets.push(jetGroup);
    primaryBoilRings.push(boilRing);
    primaryWakeFans.push(wakeFan);
    primaryTurbineJetUniforms.push([
      outer.uniforms,
      inner.uniforms,
      spraySheath.uniforms,
      nozzleCollar.uniforms,
      wakeFanMat.uniforms,
      boil.uniforms,
    ]);
    dynamicObjects.push(jetGroup);
  });
  primBoltInst.instanceMatrix.needsUpdate = true;
  scene.add(primBoltInst);

  // Volumetric Turbine Plunge & Nozzle Spray Mist Billboards
  const primaryMistSprites: THREE.Sprite[] = [];
  const primaryNozzleMistSprites: THREE.Sprite[] = [];
  const primMistMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  for (const ptx of primaryTurbineXs) {
    const sp = new THREE.Sprite(primMistMat.clone());
    sp.position.set(ptx, 82.0, -373.3);
    sp.scale.set(14.5 * 1.4, 14.5 * 0.78, 1);
    scene.add(sp);
    primaryMistSprites.push(sp);
    dynamicObjects.push(sp);

    const nsp = new THREE.Sprite(primMistMat.clone());
    nsp.position.set(ptx, 86.4, -378.4);
    nsp.scale.set(6.8, 4.6, 1);
    scene.add(nsp);
    primaryNozzleMistSprites.push(nsp);
    dynamicObjects.push(nsp);
  }
  const gorgeMistSp = new THREE.Sprite(primMistMat.clone());
  gorgeMistSp.position.set(-39.4, 60.2, -238.5);
  gorgeMistSp.scale.set(17 * 1.45, 17 * 0.75, 1);
  scene.add(gorgeMistSp);
  primaryMistSprites.push(gorgeMistSp);
  dynamicObjects.push(gorgeMistSp);

  // Primary Dam Iron Net Grating Catwalk Platform under Turbines PT-1..PT-5 (X=-36.5..+13.5, Z=-382.7..-378.9, Y=82.35)
  const primGrateMat = new THREE.MeshStandardMaterial({
    map: tex.ironGrate.map,
    normalMap: tex.ironGrate.normalMap,
    alphaTest: 0.3,
    transparent: true,
    roughness: 0.65,
    metalness: 0.8,
    side: THREE.DoubleSide,
  });
  const primNetMesh = new THREE.Mesh(new THREE.PlaneGeometry(50.0, 3.8), primGrateMat);
  primNetMesh.rotation.x = -Math.PI / 2;
  primNetMesh.position.set(-11.5, 82.35, -380.8);
  primNetMesh.receiveShadow = true;
  scene.add(primNetMesh);
  floors.push({ minX: -36.5, maxX: 13.5, minZ: -382.7, maxZ: -378.9, y: 82.35, name: 'Primary Iron Net Catwalk' });

  for (let rx = -35; rx <= 12; rx += 6) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6), darkSteelMat);
    post.position.set(rx, 82.9, -379.0);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 3.6), darkSteelMat);
    strut.position.set(rx, 82.24, -380.8);
    const diagBrace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.2), steelMat);
    diagBrace.position.set(rx, 81.4, -381.4);
    diagBrace.rotation.x = 0.55;
    scene.add(post, strut, diagBrace);
  }
  const pTopRail = new THREE.Mesh(new THREE.BoxGeometry(50.0, 0.08, 0.08), steelMat);
  pTopRail.position.set(-11.5, 83.45, -379.0);
  scene.add(pTopRail);
  walls.push({ minX: -36.5, maxX: 13.5, minY: 82.35, maxY: 83.6, minZ: -379.1, maxZ: -378.9 });

  // Steel Staircase linking Primary Iron Net Catwalk (X=13.5, Y=82.35) up to Primary Cafeteria West Terrace Door (X=18.5, Y=88.0)
  const pNetStairLen = Math.hypot(6.0, 5.65);
  const pNetStair = new THREE.Mesh(new THREE.BoxGeometry(pNetStairLen, 0.35, 3.4), steelMat);
  pNetStair.position.set(16.0, 85.18, -380.8);
  pNetStair.rotation.z = Math.atan2(5.65, 6.0);
  scene.add(pNetStair);
  for (const nz of [-382.4, -379.2]) {
    const nRail = new THREE.Mesh(new THREE.BoxGeometry(pNetStairLen, 0.95, 0.12), darkSteelMat);
    nRail.position.set(16.0, 85.85, nz);
    nRail.rotation.z = Math.atan2(5.65, 6.0);
    scene.add(nRail);
  }
  ramps.push({
    minX: 13.0,
    maxX: 19.0,
    minZ: -382.7,
    maxZ: -378.9,
    axis: 'x',
    startY: 82.35,
    endY: 88.0,
    name: 'Primary Iron Net Staircase',
  });

  // =========================================================
  // 2C. PRIMARY DAM 6 FULL EXPLORABLE, FUNCTIONAL INTERIOR ROOMS (Y=88.0)
  // =========================================================
  const pWallH = 6.0;
  const pWallY = 91.0;
  const pCeilingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 });
  const pWoodMat = new THREE.MeshStandardMaterial({
    map: tex.woodPlank.map,
    normalMap: tex.woodPlank.normalMap,
    roughnessMap: tex.woodPlank.roughnessMap,
    roughness: 0.55,
    metalness: 0.08,
  });
  const pDeskMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.38, metalness: 0.68 });
  const pWhiteDeskMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  const pChairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.62 });
  const pKitchenSteelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.88 });
  const pUpholsteryMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
  const pRugMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 });
  const pPlantMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 });
  const pTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });

  const makePrimaryMonitor = (map: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry = 0) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, h + 0.28, 0.18), darkSteelMat);
    frame.position.set(x, y, z);
    frame.rotation.y = ry;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
    face.position.set(0, 0, 0.11);
    frame.add(face);
    scene.add(frame);
  };

  // Helper to build a composite swivel office/meeting chair (zero floating primitives!)
  const addSwivelChair = (cx: number, cy: number, cz: number, ry: number, accentMat: THREE.Material = pChairMat) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.rotation.y = ry;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 8), darkSteelMat);
    base.position.y = 0.04;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.4, 8), steelMat);
    stem.position.y = 0.25;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.54), accentMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.1), accentMat);
    back.position.set(0, 0.84, -0.24);
    cg.add(base, stem, seat, back);
    scene.add(cg);
  };

  // --- ROOM 1: PRIMARY TURBINE & GENERATOR ROOM (X=-36.5..+18.5, Z=-410.5..-399.0 + Spine Corridor Z=-399.0..-386.5, Y=88.0) ---
  // Partition wall along Z=-399.0 separating Generator Hall from Spine Corridor with 2 open portals (X=-19 & X=+6) & glass bays
  addStaticBox(15.5, 3.6, 0.5, -28.75, 89.8, -399.0, cleanConcreteMat, true); // X=-36.5..-21.0 lower
  addStaticBox(15.5, 3.6, 0.5, -28.75, 95.8, -399.0, cleanConcreteMat, true); // upper
  addStaticBox(15.0, 2.4, 0.18, -28.75, 92.8, -399.0, primGlassMat, false, false);
  addStaticBox(21.0, 3.6, 0.5, -6.5, 89.8, -399.0, cleanConcreteMat, true); // X=-17.0..+4.0 lower
  addStaticBox(21.0, 3.6, 0.5, -6.5, 95.8, -399.0, cleanConcreteMat, true); // upper
  addStaticBox(20.4, 2.4, 0.18, -6.5, 92.8, -399.0, primGlassMat, false, false);
  addStaticBox(10.5, 3.6, 0.5, 13.25, 89.8, -399.0, cleanConcreteMat, true); // X=+8.0..+18.5 lower
  addStaticBox(10.5, 3.6, 0.5, 13.25, 95.8, -399.0, cleanConcreteMat, true); // upper
  addStaticBox(10.0, 2.4, 0.18, 13.25, 92.8, -399.0, primGlassMat, false, false);
  // Portal headers above X=-19 & X=+6 archways (Y=93.2..97.6)
  addStaticBox(4.2, 4.4, 0.5, -19.0, 95.4, -399.0, cleanConcreteMat, true);
  addStaticBox(4.2, 4.4, 0.5, 6.0, 95.4, -399.0, cleanConcreteMat, true);
  addSign(['TURBINE & GENERATOR HALL', '5× SYNCHRONOUS UNITS'], 5.2, 1.3, 6.0, 93.8, -398.65, 0, '#050a14', '#38bdf8');
  addSign(['POWERHOUSE SPINE', 'CONTROL · MEETING · LOBBY →'], 5.6, 1.3, 18.1, 93.4, -390.0, -Math.PI / 2, '#050a14', '#4ade80');

  // West Balcony Doorway at X=-36.5 (Z=-407.0 open to West Gorge Deck & Gorge Pipe Catwalk, Spine closed south of -404)
  addStaticBox(0.6, 9.6, 3.2, -36.5, 92.8, -408.9, cleanConcreteMat, true);
  addStaticBox(0.6, 9.6, 16.5, -36.5, 92.8, -394.75, cleanConcreteMat, true);
  addStaticBox(0.6, 5.2, 4.0, -36.5, 95.0, -405.3, cleanConcreteMat, true);
  addSign(['← GORGE SIPHON', 'VALVE CATWALK'], 3.6, 1.1, -36.1, 93.2, -405.3, Math.PI / 2, '#050a14', '#facc15');

  // East Partition Wall at X=+18.5 between Powerhouse & Meeting/Cafeteria Wing (with open doorway X=18.5, Z=-390 into Meeting Room!)
  addStaticBox(0.6, 9.6, 18.0, 18.5, 92.8, -401.5, cleanConcreteMat, true); // Z=-410.5..-392.5
  addStaticBox(0.6, 5.2, 5.0, 18.5, 95.0, -390.0, cleanConcreteMat, true); // Header over Z=-392.5..-387.5 portal
  addStaticBox(0.6, 9.6, 1.4, 18.5, 92.8, -386.8, cleanConcreteMat, true);

  // 5 Cylindrical Synchronous Hydro-Generators (PG-1..PG-5 at Z=-409.1, leaving (10, 88.2, -407) completely open!)
  primaryTurbineXs.forEach((ptx, idx) => {
    const ptNum = idx + 1;
    const genGrp = new THREE.Group();
    genGrp.position.set(ptx, 88.0, -409.1);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.55, 0.7, 16), cleanConcreteMat);
    plinth.position.y = 0.35;
    const stator = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.28, 2.3, 18), darkSteelMat);
    stator.position.y = 1.85;
    stator.castShadow = true;
    const exciterHalo = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.07, 8, 24), cyanCoreMat);
    exciterHalo.rotation.x = Math.PI / 2;
    exciterHalo.position.y = 2.65;
    const rotorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.65, 14), copperMat);
    rotorCap.position.y = 3.3;
    const slipRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 8, 18), yellowSafetyMat);
    slipRing.rotation.x = Math.PI / 2;
    slipRing.position.y = 3.68;
    const busbarL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8), copperMat);
    busbarL.position.set(-0.45, 5.6, 0);
    const busbarR = busbarL.clone();
    busbarR.position.x = 0.45;
    genGrp.add(plinth, stator, exciterHalo, rotorCap, slipRing, busbarL, busbarR);
    scene.add(genGrp);
    walls.push({ minX: ptx - 1.35, maxX: ptx + 1.35, minY: 88.0, maxY: 92.2, minZ: -410.4, maxZ: -407.8 });

    // Local Unit Control Pedestal (placed at Spine Corridor South Window Bay so Generator aisle stays spacious)
    const pedX = ptx;
    const pedZ = -388.4;
    addStaticBox(1.8, 1.15, 0.95, pedX, 88.58, pedZ, pDeskMat, true, false);
    const pedScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 0.56),
      new THREE.MeshBasicMaterial({ map: monitors?.turbineScreenTex ?? tex.pcScreenTex })
    );
    pedScreen.position.set(pedX, 91.22 - 88.0 + 86.0, pedZ - 0.12); // y=89.22
    pedScreen.position.set(pedX, 89.22, pedZ - 0.12);
    pedScreen.rotation.x = -Math.PI / 3;
    pedScreen.rotation.y = Math.PI;
    scene.add(pedScreen);
    addSign([`PG-${ptNum} / PT-${ptNum}`, 'SYNCHRONOUS UNIT'], 2.4, 0.75, ptx, 92.3, -409.0, 0, '#050a14', '#38bdf8');

    interactives.push({
      id: `primary_turbine_${ptNum}`,
      label: `Primary Turbine PT-${ptNum} & Generator PG-${ptNum}`,
      actionText: `Toggle / Repair Primary Hydro Unit PT-${ptNum}`,
      type: 'primary_turbine',
      targetIndex: idx,
      position: new THREE.Vector3(pedX, 88.0, pedZ - 1.0),
      radius: 4.4,
    });
  });

  // Overhead Busduct + Red Indoor Gantry Crane + Cooling Pipe Manifold in Primary Generator Hall
  addStaticBox(44, 0.55, 0.85, -9, 95.8, -409.1, copperMat, false, false);
  addStaticBox(48, 0.55, 0.75, -9, 95.6, -403.5, redValveMat, false, false);
  addStaticBox(3.4, 0.95, 2.2, -14, 94.9, -403.5, darkSteelMat, false, false);
  for (const pipeZ of [-402.8, -401.2]) {
    const coolPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 28, 12), bluePipeMat);
    coolPipe.rotation.z = Math.PI / 2;
    coolPipe.position.set(-14, 88.45, pipeZ);
    scene.add(coolPipe);
    walls.push({ minX: -28, maxX: 0, minY: 88.0, maxY: 89.2, minZ: pipeZ - 0.42, maxZ: pipeZ + 0.42 });
  }
  // Generator Diagnostics Console on East Generator Wall (X=16.5, Z=-403.5)
  addStaticBox(1.2, 2.4, 3.8, 17.5, 89.2, -403.5, new THREE.MeshStandardMaterial({ map: tex.serverRackTex, roughness: 0.35, metalness: 0.65 }), true, false);
  interactives.push({
    id: 'facility_primary_generator',
    label: 'Primary Generator Room Exciter Panel',
    actionText: 'Synchronize & Repair All 5 Primary Hydro Units',
    type: 'facility_station',
    extraId: 'primary_generator',
    position: new THREE.Vector3(16.0, 88.0, -403.5),
    radius: 4.0,
  });

  // --- ROOM 2: PRIMARY CONTROL ROOM (X=36..51, Z=-408..-396, Y=88..94.05 — preserves exact tested coords!) ---
  addStaticBox(15.6, 0.5, 12.6, 43.5, 93.8, -402, darkSteelMat, true); // Solid roof deck
  addStaticBox(15.8, 0.2, 12.8, 43.5, 94.1, -402, cyanCoreMat, false, false);
  floors.push({ minX: 35.7, maxX: 51.3, minZ: -408.3, maxZ: -395.7, y: 94.05, name: 'Primary Control Pod Roof' });
  for (let ly = 88.4; ly <= 94.1; ly += 0.55) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), cyanCoreMat);
    rung.rotation.y = Math.PI / 2;
    rung.rotation.z = Math.PI / 2;
    rung.position.set(35.5, ly, -402);
    scene.add(rung);
  }
  ladders.push({ id: 'primary_pod_roof_ladder', x: 35.5, z: -402, minY: 88, maxY: 94.2, radius: 1.8 });
  addStaticBox(15, 5.6, 0.6, 43.5, 90.8, -408, cleanConcreteMat, true); // back wall
  addStaticBox(0.6, 5.6, 12, 51, 90.8, -402, cleanConcreteMat, true); // right wall
  addStaticBox(0.6, 5.6, 12, 36, 90.8, -402, cleanConcreteMat, true); // left wall
  addStaticBox(5.5, 5.6, 0.6, 39, 90.8, -396, cleanConcreteMat, true); // front L
  addStaticBox(3.5, 5.6, 0.6, 49.25, 90.8, -396, cleanConcreteMat, true); // front R (open doorway X=41.75..47.5)
  addSign(['PRIMARY CONTROL ROOM', '5-TURBINE SCADA COMMAND'], 7.2, 1.7, 43.5, 93.0, -395.5, 0, '#050a14', '#00f0ff');
  floors.push({ minX: 36, maxX: 51, minZ: -408, maxZ: -396, y: 88.0, name: 'Primary Control Room' });

  // Diamond-plate hazard floor pit + 6 Live Monitors + 2 Operator Workstations + Server Rack inside Primary Control Room
  const primControlFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(11.6, 7.2),
    new THREE.MeshStandardMaterial({ map: tex.diamondPlate.map, normalMap: tex.diamondPlate.normalMap, roughness: 0.42, metalness: 0.72 })
  );
  primControlFloor.rotation.x = -Math.PI / 2;
  primControlFloor.position.set(43.5, 88.03, -402.0);
  scene.add(primControlFloor);
  const primHazardMat = new THREE.MeshBasicMaterial({ map: tex.hazardStripe });
  for (const [hx, hz, hw, hd] of [
    [43.5, -398.3, 12.0, 0.3],
    [43.5, -405.7, 12.0, 0.3],
  ] as Array<[number, number, number, number]>) {
    const hStrip = new THREE.Mesh(new THREE.PlaneGeometry(hw, hd), primHazardMat);
    hStrip.rotation.x = -Math.PI / 2;
    hStrip.position.set(hx, 88.04, hz);
    scene.add(hStrip);
  }
  // 6 Live SCADA Overhead Monitors along North Wall (Z=-407.45)
  const monMaps = monitors
    ? [monitors.quotaScreenTex, monitors.statusScreenTex, monitors.turbineScreenTex, monitors.flowScreenTex, monitors.waterScreenTex, monitors.primaryScreenTex]
    : [tex.sideMonitorTex, tex.pcScreenTex, tex.sideMonitorTex, tex.pcScreenTex, tex.sideMonitorTex, tex.pcScreenTex];
  monMaps.forEach((mTex, mi) => {
    makePrimaryMonitor(mTex, 2.05, 1.45, 37.8 + mi * 2.25, 91.95, -407.5, 0);
  });
  // Central Holographic Control Desk + Flanking Operator PCs & Server Bank
  addStaticBox(5.2, 1.15, 1.6, 44.5, 88.58, -403.8, pDeskMat, true);
  const primHoloScreen = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.5), primaryHoloMat);
  primHoloScreen.position.set(44.5, 90.05, -404.0);
  scene.add(primHoloScreen);
  for (const px of [38.6, 49.0]) {
    addStaticBox(2.2, 0.9, 1.1, px, 88.45, -402.6, pWhiteDeskMat, true, false);
    const mon = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65), new THREE.MeshBasicMaterial({ map: tex.pcScreenTex }));
    mon.position.set(px, 89.3, -402.95);
    scene.add(mon);
    addSwivelChair(px, 88.0, -401.6, Math.PI);
  }
  addStaticBox(1.2, 3.8, 1.4, 37.3, 89.9, -406.5, new THREE.MeshStandardMaterial({ map: tex.serverRackTex, roughness: 0.35, metalness: 0.65 }), true, false);

  interactives.push({
    id: 'primary_panel_ctrl',
    label: 'Primary Hydro-Core Hologram Desk',
    actionText: 'Open Tablet / Synchronize All 5 Primary Turbines',
    type: 'primary_panel',
    position: new THREE.Vector3(44.5, 89.0, -402.6),
    radius: 4.0,
  });

  // Primary Rotating Cyber Beacon
  const primaryAlarmBeacon = new THREE.Group();
  primaryAlarmBeacon.position.set(45, 94.5, -396.5);
  const beaconCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.48, 0.9, 8),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff })
  );
  beaconCone.rotation.z = Math.PI / 2;
  primaryAlarmBeacon.add(beaconCone);
  scene.add(primaryAlarmBeacon);
  dynamicObjects.push(primaryAlarmBeacon);

  // --- ROOM 3: PRIMARY DAM LOBBY (X=36.0..55.5, Z=-396.0..-384.5, Y=88.0..94.2) ---
  // Grounded concrete pad & foundation piers under East 4-Room Complex (flush edge-to-edge, zero overlaps!)
  addStaticBox(36, 3.0, 14.5, 38, 86.5, -403.25, cleanConcreteMat, true); // X=20..56, Z=-410.5..-396
  addStaticBox(13.5, 3.0, 14.5, 62.75, 86.5, -403.25, cleanConcreteMat, true); // X=56..69.5, Z=-410.5..-396
  addStaticBox(37.0, 1.2, 23.5, 37.0, 87.4, -384.25, cleanConcreteMat, true); // X=18.5..55.5, Z=-396..-372.5
  addStaticBox(14.0, 1.2, 12.0, 62.5, 87.4, -390.0, cleanConcreteMat, true); // X=55.5..69.5, Z=-396..-384
  for (const [px, pz] of [[21, -375], [37, -375], [53, -375], [21, -392], [53, -392]] as Array<[number, number]>) {
    const ty = getTerrainHeight ? getTerrainHeight(px, pz) : 58.0;
    const pH = Math.max(4.0, 87.0 - (ty - 1.5));
    addStaticBox(2.2, pH, 2.2, px, (ty - 1.5) + pH / 2, pz, damConcreteMat, true);
  }
  floors.push(
    { minX: 18.5, maxX: 69.5, minZ: -426, maxZ: -384, y: 88.0, name: 'Primary Dam East Complex' },
    { minX: 18.5, maxX: 55.5, minZ: -384.5, maxZ: -372.5, y: 88.0, name: 'Primary Cafeteria & Break Wing' }
  );

  // Tile surface & roof across Lobby / Meeting / Cafeteria / Break Wing (X=18.5..55.5, Z=-396.0..-372.5, Y=88.0..94.2)
  const wingTile = new THREE.Mesh(new THREE.PlaneGeometry(36.8, 23.2), floorTileMat);
  wingTile.rotation.x = -Math.PI / 2;
  wingTile.position.set(37.0, 88.02, -384.25);
  wingTile.receiveShadow = true;
  scene.add(wingTile);
  addStaticBox(37.4, 0.7, 23.8, 37.0, 94.05, -384.25, cleanConcreteMat, true);
  addStaticBox(37.0, 0.25, 23.4, 37.0, 93.6, -384.25, pCeilingMat, false, false);
  floors.push({ minX: 18.3, maxX: 55.7, minZ: -396.1, maxZ: -372.4, y: 94.4, name: 'Primary East Wing Roof' });
  // Ramp stairs from Wing Roof (X=18.5, Y=94.4) up onto Primary Powerhouse Roof (Y=98.2)
  const wingRoofStairLen = Math.hypot(5.0, 3.8);
  const wingRoofStair = new THREE.Mesh(new THREE.BoxGeometry(wingRoofStairLen, 0.35, 3.4), steelMat);
  wingRoofStair.position.set(18.5, 96.3, -390.0);
  wingRoofStair.rotation.z = -Math.atan2(3.8, 5.0);
  scene.add(wingRoofStair);
  ramps.push({ minX: 16.0, maxX: 21.0, minZ: -391.8, maxZ: -388.2, axis: 'x', startY: 98.2, endY: 94.4, name: 'Primary Wing-Powerhouse Roof Stairs' });

  // Lobby Perimeter Walls:
  // North wall = Control Room South wall at Z=-396 (X=36..51) + short stub X=51..55.5 at Z=-396
  addStaticBox(4.5, pWallH, 0.5, 53.25, pWallY, -396.0, cleanConcreteMat, true);
  // East Glazed Entrance Wall at X=55.5 (Z=-396..-384.5) with wide OPEN 4.4m Lobby Entrance Portal (Z=-392.2..-387.8)
  addStaticBox(0.5, pWallH, 3.8, 55.5, pWallY, -394.1, primGlassMat, true, false);
  addStaticBox(0.5, pWallH, 3.3, 55.5, pWallY, -386.15, primGlassMat, true, false);
  addStaticBox(0.5, 2.2, 4.4, 55.5, 92.9, -390.0, darkSteelMat, true);
  addSign(['PRIMARY DAM LOBBY', 'VISITOR & CREW ENTRANCE'], 4.2, 1.1, 55.85, 93.0, -390.0, Math.PI / 2, '#050a14', '#38bdf8');
  // West Partition X=36.0 (between Meeting Room & Lobby) with OPEN 4.0m doorway (Z=-392..-388)
  addStaticBox(0.45, pWallH, 4.0, 36.0, pWallY, -394.0, cleanConcreteMat, true);
  addStaticBox(0.45, pWallH, 3.5, 36.0, pWallY, -386.25, cleanConcreteMat, true);
  addStaticBox(0.45, 2.2, 4.0, 36.0, 92.9, -390.0, cleanConcreteMat, true);
  // South Partition Z=-384.5 (separating Lobby/Meeting from Break/Cafeteria) with 2 OPEN doorways:
  // Meeting -> Cafeteria at X=27.25 (open X=25.25..29.25); Lobby -> Break Room at X=46.5 (open X=44.5..48.5)
  addStaticBox(6.75, pWallH, 0.45, 21.875, pWallY, -384.5, cleanConcreteMat, true);
  addStaticBox(15.25, pWallH, 0.45, 36.875, pWallY, -384.5, cleanConcreteMat, true);
  addStaticBox(7.0, pWallH, 0.45, 52.0, pWallY, -384.5, cleanConcreteMat, true);
  addStaticBox(4.0, 2.2, 0.45, 27.25, 92.9, -384.5, cleanConcreteMat, true);
  addStaticBox(4.0, 2.2, 0.45, 46.5, 92.9, -384.5, cleanConcreteMat, true);

  // Lobby Furnishings: Curved Reception Desk + Chair, Miniature Hydro-Turbine Exhibit, Security Turnstiles, Lounge Sofas, Directory, Plants
  addStaticBox(4.4, 1.08, 1.1, 49.5, 88.54, -393.4, pDeskMat, true, false);
  const lobMon = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65), new THREE.MeshBasicMaterial({ map: tex.pcScreenTex }));
  lobMon.position.set(49.5, 89.45, -393.3);
  scene.add(lobMon);
  addSwivelChair(49.5, 88.0, -394.4, 0);
  // Miniature Rotating Hydro-Turbine Showcase Plinth
  addStaticBox(1.8, 1.0, 1.8, 41.2, 88.5, -390.0, darkSteelMat, true, false);
  const miniRunner = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 10, 20), cyanCoreMat);
  miniRunner.position.set(41.2, 89.8, -390.0);
  scene.add(miniRunner);
  // Security Turnstiles inside Entrance + Lounge Sofas
  for (const tz of [-391.4, -388.6]) {
    addStaticBox(0.35, 1.0, 0.8, 53.4, 88.5, tz, steelMat, true, false);
  }
  addStaticBox(2.6, 0.78, 1.0, 39.2, 88.39, -386.2, pUpholsteryMat, true, false);
  addStaticBox(1.8, 0.45, 0.9, 39.2, 88.22, -387.7, pWoodMat, true, false);
  // Potted Lobby Planter
  addStaticBox(1.1, 0.6, 1.1, 53.8, 88.3, -385.8, darkSteelMat, true, false);
  const lobTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.6, 7), pTrunkMat);
  lobTrunk.position.set(53.8, 89.4, -385.8);
  const lobLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.85, 9, 8), pPlantMat);
  lobLeaf.position.set(53.8, 90.4, -385.8);
  scene.add(lobTrunk, lobLeaf);
  addSign(['PRIMARY DAM DIRECTORY', 'N: CONTROL · W: MEETING · S: BREAK'], 4.2, 1.3, 49.5, 90.8, -395.6, 0, '#050a14', '#38bdf8');
  interactives.push({
    id: 'facility_primary_lobby',
    label: 'Primary Dam Lobby Concierge Desk',
    actionText: 'Inspect Facility Directory & Claim Ops Briefing',
    type: 'facility_station',
    extraId: 'primary_lobby',
    position: new THREE.Vector3(49.5, 88.0, -392.2),
    radius: 4.0,
  });

  // --- ROOM 4: PRIMARY MEETING ROOM (X=18.5..36.0, Z=-396.0..-384.5, Y=88.0..94.2) ---
  // North wall along Z=-396.0 (X=18.5..36.0)
  addStaticBox(17.5, pWallH, 0.45, 27.25, pWallY, -396.0, cleanConcreteMat, true);
  // Long Executive Wood Conference Table + 8 Chairs + 3D Holographic Dam Map Projector + Briefing Wall Screen + Credenza
  addStaticBox(7.2, 0.82, 2.5, 27.25, 88.41, -390.2, pWoodMat, true, false);
  for (let ci = 0; ci < 4; ci++) {
    const cx = 24.5 + ci * 1.8;
    addSwivelChair(cx, 88.0, -392.0, 0, pUpholsteryMat);
    addSwivelChair(cx, 88.0, -388.4, Math.PI, pUpholsteryMat);
  }
  const holoDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.12, 18), darkSteelMat);
  holoDisc.position.set(27.25, 88.88, -390.2);
  const holoProj = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 0.9), primaryHoloMat);
  holoProj.position.set(27.25, 89.45, -390.2);
  scene.add(holoDisc, holoProj);
  makePrimaryMonitor(monitors?.primaryScreenTex ?? tex.sideMonitorTex, 5.2, 2.6, 27.25, 91.2, -395.65, 0);
  addStaticBox(3.4, 0.95, 0.85, 21.0, 88.48, -395.1, pWoodMat, true, false);
  addSign(['PRIMARY TACTICAL', 'MEETING ROOM →'], 3.8, 1.0, 35.6, 92.8, -390.0, -Math.PI / 2, '#050a14', '#facc15');
  interactives.push({
    id: 'facility_primary_meeting',
    label: 'Primary Tactical Meeting Hologram',
    actionText: 'Run Tactical Defense Briefing (+15 pts & Resupply)',
    type: 'facility_station',
    extraId: 'primary_meeting',
    position: new THREE.Vector3(27.25, 88.0, -388.0),
    radius: 4.5,
  });

  // --- ROOM 5: PRIMARY CAFETERIA (X=18.5..37.5, Z=-384.5..-372.5, Y=88.0..94.2) ---
  // West Wall X=18.5 (Z=-384.5..-372.5) with OPEN Stair Balcony Doorway (Z=-382.6..-379.0) out to Iron Net Staircase!
  addStaticBox(0.45, pWallH, 2.0, 18.5, pWallY, -383.5, primGlassMat, true, false);
  addStaticBox(0.45, pWallH, 6.5, 18.5, pWallY, -375.75, primGlassMat, true, false);
  addStaticBox(0.45, 2.2, 3.6, 18.5, 92.9, -380.8, darkSteelMat, true);
  // South Panoramic Glazed Wall Z=-372.5 overlooking Primary Turbines & Gorge
  addStaticBox(19.0, 1.2, 0.45, 28.0, 88.6, -372.5, cleanConcreteMat, true);
  addStaticBox(19.0, 3.8, 0.22, 28.0, 91.1, -372.5, primGlassMat, true, false);
  addStaticBox(19.0, 1.0, 0.45, 28.0, 93.5, -372.5, cleanConcreteMat, true);
  // East Partition X=37.5 (Cafeteria <-> Break Room) with OPEN 3.6m doorway (Z=-380.3..-376.7)
  addStaticBox(0.45, pWallH, 4.2, 37.5, pWallY, -382.4, cleanConcreteMat, true);
  addStaticBox(0.45, pWallH, 4.2, 37.5, pWallY, -374.6, cleanConcreteMat, true);
  addStaticBox(0.45, 2.2, 3.6, 37.5, 92.9, -378.5, cleanConcreteMat, true);

  // Stainless Kitchen Counter + Sneeze Guard + Espresso Bar + Refrigerated Drink Case + 4 Dining Sets + Pendant Lamps
  addStaticBox(6.4, 1.05, 1.25, 33.4, 88.52, -383.5, pKitchenSteelMat, true, false);
  addStaticBox(6.2, 0.75, 0.12, 33.4, 89.42, -382.92, primGlassMat, false, false);
  addStaticBox(1.1, 0.72, 0.7, 31.4, 89.4, -383.5, darkSteelMat, false, false); // Espresso machine
  for (let ft = 0; ft < 3; ft++) {
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.14, 0.55),
      new THREE.MeshStandardMaterial({ color: ft === 0 ? 0xf97316 : ft === 1 ? 0x22c55e : 0xfacc15, roughness: 0.4 })
    );
    tray.position.set(33.2 + ft * 1.15, 89.1, -383.45);
    scene.add(tray);
  }
  addStaticBox(1.3, 2.4, 0.9, 20.6, 89.2, -383.6, pKitchenSteelMat, true, false); // Double cold fridge
  for (const [dx, dz] of [[23.2, -376.0], [29.6, -376.0], [23.2, -380.6], [31.5, -379.5]] as Array<[number, number]>) {
    addStaticBox(2.2, 0.8, 1.15, dx, 88.4, dz, pWoodMat, true, false);
    addStaticBox(1.9, 0.46, 0.42, dx, 88.23, dz - 0.85, steelMat, true, false);
    addStaticBox(1.9, 0.46, 0.42, dx, 88.23, dz + 0.85, steelMat, true, false);
    const pShade = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.25, 12), yellowSafetyMat);
    pShade.position.set(dx, 91.6, dz);
    scene.add(pShade);
  }
  addSign(['PRIMARY CAFETERIA', 'HOT MEALS & ESPRESSO'], 4.2, 1.1, 33.4, 91.6, -384.1, 0, '#0f172a', '#facc15');
  interactives.push({
    id: 'facility_primary_cafeteria',
    label: 'Primary Cafeteria Serving Counter',
    actionText: 'Eat Hot Meal & Espresso (+50 HP & Full Stamina)',
    type: 'facility_station',
    extraId: 'primary_cafeteria',
    position: new THREE.Vector3(33.4, 88.0, -382.2),
    radius: 4.0,
  });

  // --- ROOM 6: PRIMARY BREAK ROOM (X=37.5..55.5, Z=-384.5..-372.5, Y=88.0..94.2) ---
  // East Wall X=55.5 (Z=-384.5..-372.5) + South Glazed Wall Z=-372.5 (X=37.5..55.5)
  addStaticBox(0.45, pWallH, 12.0, 55.5, pWallY, -378.5, cleanConcreteMat, true);
  addStaticBox(18.0, 1.2, 0.45, 46.5, 88.6, -372.5, cleanConcreteMat, true);
  addStaticBox(18.0, 3.8, 0.22, 46.5, 91.1, -372.5, primGlassMat, true, false);
  addStaticBox(18.0, 1.0, 0.45, 46.5, 93.5, -372.5, cleanConcreteMat, true);
  // Plush Sectional Sofa, Rug, Coffee Table, Wall Smart TV, 2 Vending Machines, Kitchenette & Crew Lockers
  const brRug = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 4.6), pRugMat);
  brRug.rotation.x = -Math.PI / 2;
  brRug.position.set(47.0, 88.03, -377.5);
  scene.add(brRug);
  addStaticBox(4.8, 0.85, 1.2, 47.0, 88.42, -375.5, pUpholsteryMat, true, false); // Back sofa
  addStaticBox(1.2, 0.85, 2.8, 44.0, 88.42, -377.4, pUpholsteryMat, true, false); // L-chaise
  addStaticBox(2.2, 0.48, 1.1, 47.2, 88.24, -377.8, pWoodMat, true, false); // Coffee table
  makePrimaryMonitor(tex.sideMonitorTex, 3.8, 2.1, 47.0, 91.2, -373.0, Math.PI); // Lounge Smart TV
  for (const [vx, vCol] of [[39.6, 0x0284c7], [41.6, 0xdc2626]] as Array<[number, number]>) {
    addStaticBox(1.3, 2.4, 1.0, vx, 89.2, -383.6, new THREE.MeshStandardMaterial({ color: vCol, roughness: 0.4, metalness: 0.5 }), true, false);
    const vGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.4), cyanCoreMat);
    vGlass.position.set(vx, 89.5, -383.05);
    scene.add(vGlass);
  }
  addStaticBox(1.3, 2.4, 4.4, 54.4, 89.2, -381.2, steelMat, true, false); // Crew lockers
  addStaticBox(1.2, 1.0, 3.6, 54.4, 88.5, -375.8, pWhiteDeskMat, true, false); // Break kitchenette
  addSign(['CREW BREAK ROOM', 'LOUNGE · VENDING · LOCKERS'], 4.2, 1.1, 46.5, 92.8, -384.1, 0, '#0f172a', '#4ade80');
  interactives.push({
    id: 'facility_primary_breakroom',
    label: 'Primary Crew Break Lounge',
    actionText: 'Rest & Grab Supplies (+35 HP & Ammo)',
    type: 'facility_station',
    extraId: 'primary_breakroom',
    position: new THREE.Vector3(41.0, 88.0, -382.0),
    radius: 4.2,
  });

  // Primary Tailrace Plunge Basin Water Sheet (Y=80.0, directly below the 5 Front Turbines) + Connecting Gorge Channel (Z=-372..-242)
  const primTailraceWaterGeo = new THREE.PlaneGeometry(64, 26, 48, 22);
  primTailraceWaterGeo.rotateX(-Math.PI / 2);
  const primTailraceWater = new THREE.Mesh(primTailraceWaterGeo, waterMaterial);
  primTailraceWater.position.set(-9, 80.0, -374.5);
  primTailraceWater.receiveShadow = true;
  primTailraceWater.renderOrder = 2;
  scene.add(primTailraceWater);
  dynamicObjects.push(primTailraceWater);

  const connectingRiverMeshes: THREE.Mesh[] = [primTailraceWater];
  const segCount = 6;
  const riverZStart = -361.5;
  const riverZEnd = -245.0;
  const riverSpanZ = riverZEnd - riverZStart; // 116.5m
  const segZLen = riverSpanZ / segCount;
  const segPlaneLen = Math.hypot(segZLen, (80.0 - 58.0) / segCount);
  const initPitch = -Math.PI / 2 + Math.atan2(80.0 - 58.0, riverSpanZ);
  for (let s = 0; s < segCount; s++) {
    const t = (s + 0.5) / segCount;
    const sz = THREE.MathUtils.lerp(riverZStart, riverZEnd, t);
    const sy = THREE.MathUtils.lerp(80.0, 58.0, t);
    const riverSeg = new THREE.Mesh(
      new THREE.PlaneGeometry(46, segPlaneLen, 18, 16),
      waterMaterial
    );
    riverSeg.rotation.x = initPitch;
    riverSeg.position.set(-12, sy, sz);
    riverSeg.receiveShadow = true;
    riverSeg.renderOrder = 2;
    scene.add(riverSeg);
    connectingRiverMeshes.push(riverSeg);
    dynamicObjects.push(riverSeg);
  }

  // Primary Tailrace Overflow Weir Cascade Nappe spilling from Tailrace Basin (Y=80.0, Z=-362.5) into Gorge Chute (Y=76.2, Z=-351.0)
  const buildTailraceWeirNappeGeo = (spanX: number, yDrop: number, zRun: number): THREE.BufferGeometry => {
    const segX = 28;
    const segY = 14;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array((segX + 1) * (segY + 1) * 3);
    const uvs = new Float32Array((segX + 1) * (segY + 1) * 2);
    const indices: number[] = [];
    let p = 0;
    let q = 0;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const halfW = THREE.MathUtils.lerp(spanX, spanX * 0.94, v) * 0.5;
      const z = -362.5 + zRun * Math.pow(v, 0.88);
      const y = 80.05 - yDrop * (0.25 * v + 0.75 * v * v);
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const xn = u * 2 - 1;
        const rib = Math.sin(xn * 15.0) * 0.18 * v;
        positions[p++] = -9.0 + xn * halfW;
        positions[p++] = y + rib * 0.45;
        positions[p++] = z + (1 - xn * xn) * 0.45 * v + rib * 0.25;
        uvs[q++] = u;
        uvs[q++] = v;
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
  const tailraceWeirCoreMat = createSpillwayNappeMaterial(true);
  const tailraceWeirFoamMat = createSpillwayNappeMaterial(false);
  nappeUniforms.push(tailraceWeirCoreMat.uniforms, tailraceWeirFoamMat.uniforms);
  const tailraceWeirCore = new THREE.Mesh(buildTailraceWeirNappeGeo(48, 3.85, 11.5), tailraceWeirCoreMat.material);
  tailraceWeirCore.renderOrder = 2;
  const tailraceWeirFoam = new THREE.Mesh(buildTailraceWeirNappeGeo(50, 3.65, 12.2), tailraceWeirFoamMat.material);
  tailraceWeirFoam.position.set(0, 0.22, 0.35);
  tailraceWeirFoam.renderOrder = 3;
  scene.add(tailraceWeirCore, tailraceWeirFoam);
  const primaryTailraceNappeMeshes: THREE.Mesh[] = [tailraceWeirCore, tailraceWeirFoam];
  dynamicObjects.push(tailraceWeirCore, tailraceWeirFoam);

  // Reflective Realistic Rain Puddles on Primary Dam Crest, Powerhouse Roof & Decks (toggled with realisticMode)
  const primaryPuddleGroup = new THREE.Group();
  primaryPuddleGroup.visible = false;
  if (puddleMaterial) {
    const primPuddleSpecs: Array<[number, number, number, number, number]> = [
      [-24, 104.12, -418.2, 6.8, 3.8],
      [6, 104.12, -417.8, 6.4, 3.6],
      [-58, 104.12, -418.0, 5.8, 3.4],
      [34, 104.12, -418.1, 6.2, 3.6],
      [-22, 98.23, -396.5, 7.2, 5.4],
      [-2, 98.23, -400.0, 6.2, 4.6],
      [58, 88.03, -392.0, 6.0, 4.4],
      [-45, 88.03, -407.0, 5.6, 3.8],
    ];
    const pGeo = new THREE.PlaneGeometry(1, 1);
    pGeo.rotateX(-Math.PI / 2);
    primPuddleSpecs.forEach(([px, py, pz, sx, sz], idx) => {
      const pm = new THREE.Mesh(pGeo, puddleMaterial);
      pm.position.set(px, py, pz);
      pm.scale.set(sx, 1, sz);
      pm.rotation.y = idx * 0.85;
      primaryPuddleGroup.add(pm);
    });
  }
  scene.add(primaryPuddleGroup);
  dynamicObjects.push(primaryPuddleGroup);

  // Extended West Lower Terrace (X=-56..-36.5, Z=-410.5..-404, Y=88.0) linking Generator Room West Door to Gorge Siphon Catwalk!
  addStaticBox(19.5, 0.7, 6.5, -46.25, 87.65, -407.25, cleanConcreteMat, false);
  addStaticBox(8.0, 1.0, 0.16, -39.5, 88.5, -404.1, darkSteelMat, true, false);
  addStaticBox(9.2, 1.0, 0.16, -51.4, 88.5, -404.1, darkSteelMat, true, false);
  floors.push({ minX: -56, maxX: -36.5, minZ: -410.5, maxZ: -404, y: 88.0, name: 'Primary Gorge Valve Terrace' });

  // Broad East Access Stairway linking Arrival Plaza (Z=-396, Y=88) up to Primary Dam Crest (Z=-412, Y=104)
  const primStairLen = Math.hypot(16, 16);
  const primStairTreads = 48;
  const pTreadGeo = new THREE.BoxGeometry(4.6, 0.28, 16.0 / primStairTreads + 0.04);
  const pTreadEdgeGeo = new THREE.BoxGeometry(4.68, 0.055, 0.13);
  const pTreadsInst = new THREE.InstancedMesh(pTreadGeo, cleanConcreteMat, primStairTreads);
  const pEdgesInst = new THREE.InstancedMesh(pTreadEdgeGeo, yellowSafetyMat, primStairTreads);
  const pStairDummy = new THREE.Object3D();
  for (let i = 0; i < primStairTreads; i++) {
    const t = (i + 0.5) / primStairTreads;
    const sz = THREE.MathUtils.lerp(-396.0, -412.0, t);
    const sy = THREE.MathUtils.lerp(88.0, 104.0, t);
    pStairDummy.position.set(54.0, sy - 0.12, sz);
    pStairDummy.updateMatrix();
    pTreadsInst.setMatrixAt(i, pStairDummy.matrix);
    pStairDummy.position.set(54.0, sy + 0.04, sz - 0.1);
    pStairDummy.updateMatrix();
    pEdgesInst.setMatrixAt(i, pStairDummy.matrix);
  }
  pTreadsInst.instanceMatrix.needsUpdate = true;
  pEdgesInst.instanceMatrix.needsUpdate = true;
  pTreadsInst.castShadow = true;
  pTreadsInst.receiveShadow = true;
  pEdgesInst.castShadow = false;
  scene.add(pTreadsInst, pEdgesInst);

  const primStairStringer = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, primStairLen), darkSteelMat);
  primStairStringer.position.set(54.0, 96.0 - 0.42, -404.0);
  primStairStringer.rotation.x = Math.atan2(16, 16);
  scene.add(primStairStringer);
  for (const srX of [51.7, 56.3]) {
    const sr = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, primStairLen), yellowSafetyMat);
    sr.position.set(srX, 97.0, -404.0);
    sr.rotation.x = Math.atan2(16, 16);
    scene.add(sr);
  }
  ramps.push({
    minX: 51.6,
    maxX: 56.4,
    minZ: -412.0,
    maxZ: -396.0,
    axis: 'z',
    startY: 104.0,
    endY: 88.0,
    name: 'Primary Crest Access Stairs',
  });
  floors.push({ minX: 51.5, maxX: 56.5, minZ: -416, maxZ: -411, y: 104.0, name: 'Primary East Stair Crest Landing' });

  // Vertical Service Ladder up Primary Dam Wall to Crest (X = 23, Z = -410.2, Y = 88 -> 104)
  for (let ly = 88.5; ly < 104.2; ly += 0.75) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), cyanCoreMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(23, ly, -410.2);
    scene.add(rung);
  }
  addStaticBox(0.12, 16.5, 0.12, 22.45, 96.2, -410.2, darkSteelMat, false);
  addStaticBox(0.12, 16.5, 0.12, 23.55, 96.2, -410.2, darkSteelMat, false);
  addStaticBox(3.4, 0.5, 2.2, 23, 103.75, -410.9, cleanConcreteMat, false);
  floors.push({ minX: 21.2, maxX: 24.8, minZ: -412.5, maxZ: -409.5, y: 104.0, name: 'Primary Ladder Crest Landing' });
  ladders.push({ id: 'primary_crest_ladder', x: 23, z: -410.2, minY: 88, maxY: 104.2, radius: 2.0 });
  interactives.push({
    id: 'ladder_primary_crest',
    label: 'Primary Dam Cyber Access Ladder',
    actionText: 'Ascend to Primary Hydro-Core Crest',
    type: 'ladder',
    position: new THREE.Vector3(23, 88.8, -410.0),
    radius: 3.2,
  });

  // Mid-Gorge Futuristic Inspection Bridge (X = -42..60, Z = -325) joining Canyon Service Highway flush at X=60!
  addStaticBox(98, 1.0, 5.5, 7, 71.5, -325, darkSteelMat, true);
  const gorgeJoinMesh = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.0, 5.5), darkSteelMat);
  gorgeJoinMesh.position.set(58.0, 71.2, -325);
  gorgeJoinMesh.rotation.z = -Math.atan2(0.65, 4.5);
  scene.add(gorgeJoinMesh);
  // West Cliff Overlook Platform (X=-52..-42, Z=-328..-322, Y=72.0) + Grounded Concrete Piers
  // (West face X=-52 opens directly onto the West Canyon Pipe Tour Ramp to Lake Tunnel Interior Gallery!)
  addStaticBox(10, 1.2, 6.4, -47, 71.4, -325, cleanConcreteMat, true);
  // West Canyon Pipe Tour Ramp (X=-52 -> -99.5, Z=-327.6..-322.4, Y=72.0 -> 56.8) entering Lake Middle Outlet Tunnel Gallery!
  const pipeTourSpanLen = Math.hypot(47.5, 15.2);
  const pipeTourPitch = Math.atan2(15.2, 47.5);
  const pipeTourDeck = new THREE.Mesh(new THREE.BoxGeometry(pipeTourSpanLen, 0.45, 5.2), steelMat);
  pipeTourDeck.position.set(-75.75, 64.18, -325);
  pipeTourDeck.rotation.z = pipeTourPitch;
  pipeTourDeck.castShadow = true;
  pipeTourDeck.receiveShadow = true;
  scene.add(pipeTourDeck);
  for (const rZ of [-327.5, -322.5]) {
    const tRail = new THREE.Mesh(new THREE.BoxGeometry(pipeTourSpanLen, 1.0, 0.14), darkSteelMat);
    tRail.position.set(-75.75, 64.9, rZ);
    tRail.rotation.z = pipeTourPitch;
    scene.add(tRail);
  }
  ramps.push({
    minX: -99.8,
    maxX: -51.8,
    minZ: -327.8,
    maxZ: -322.2,
    axis: 'x',
    startY: 56.8,
    endY: 72.0,
    name: 'Lake Pipe Tour Skybridge',
  });

  // Short West Entry Ramp from Left Lower Dam Terrace (X=-124..-133.5, Z=-26..-22, Y=8.55 -> 7.7) into Primary Tunnel Interior Gallery
  const primGalleryLinkLen = Math.hypot(9.5, 0.85);
  const primGalleryLink = new THREE.Mesh(new THREE.BoxGeometry(primGalleryLinkLen, 0.4, 3.8), steelMat);
  primGalleryLink.position.set(-128.75, 7.92, -24.0);
  primGalleryLink.rotation.z = Math.atan2(0.85, 9.5);
  scene.add(primGalleryLink);
  ramps.push({
    minX: -133.8,
    maxX: -123.5,
    minZ: -26.0,
    maxZ: -22.0,
    axis: 'x',
    startY: 7.7,
    endY: 8.55,
    name: 'Primary Pipe Gallery Access',
  });
  for (const [apx, apMaxY] of [[-47, 70.8], [58, 70.7]] as Array<[number, number]>) {
    const ty = getTerrainHeight ? getTerrainHeight(apx, -325) : 44.0;
    const minY = Math.min(apMaxY - 2.0, ty - 1.5);
    const pH = Math.max(2.0, apMaxY - minY);
    addStaticBox(3.4, pH, 4.6, apx, minY + pH / 2, -325, damConcreteMat, true);
  }
  for (const bz of [-327.6, -322.4]) {
    const bHolo = new THREE.Mesh(new THREE.PlaneGeometry(108, 1.05), primaryHoloMat);
    bHolo.position.set(4, 72.5, bz);
    scene.add(bHolo);
    walls.push({ minX: -52, maxX: 60.0, minY: 71.3, maxY: 73.2, minZ: bz - 0.18, maxZ: bz + 0.18 });
  }
  for (const px of [-18, 10, 38]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.24, 8, 20, Math.PI), steelMat);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(px, 72.0, -325);
    const archGlow = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.08, 6, 20, Math.PI), cyanCoreMat);
    archGlow.rotation.y = Math.PI / 2;
    archGlow.position.set(px, 72.0, -325);
    scene.add(arch, archGlow);
  }
  floors.push({ minX: -52, maxX: 56, minZ: -328.0, maxZ: -322.0, y: 72.0, name: 'Gorge Inspection Bridge' });
  ramps.push({ minX: 55.8, maxX: 60.5, minZ: -328.0, maxZ: -322.0, axis: 'x', startY: 72.0, endY: 71.35, name: 'Gorge Bridge Highway Link' });
  addSign(['QUANTUM GORGE TRANSIT SPAN'], 7.5, 1.5, 58, 74.2, -325, -Math.PI / 2, '#050a14', '#00f0ff');

  // EXPLORABLE CONNECTING GORGE STEEL TRANSFER & SIPHON PIPELINE (Primary Dam -> Gorge -> Primary Reservoir Surge Diffuser)
  const gorgePipeFlow = createPipeFlowMaterial(0x0ea5e9);
  const gorgePipeFlowUniform = gorgePipeFlow.uniforms;
  const gorgeBypassWheels: THREE.Group[] = [];

  // 1. Sloped Gorge Pipeline Inspection Catwalk Upper (Z=-404..-328.4, Y=88.0 -> 72.0 at X=-46.8..-43.2, landing flush onto West Cliff Overlook!)
  const upperPipeWalkLen = Math.hypot(75.6, 16.0);
  const upperPipeWalkPitch = Math.atan2(16.0, 75.6);
  const upperPipeWalkDeck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, upperPipeWalkLen), steelMat);
  upperPipeWalkDeck.position.set(-45.0, 79.78, -366.2);
  upperPipeWalkDeck.rotation.x = upperPipeWalkPitch;
  upperPipeWalkDeck.receiveShadow = true;
  scene.add(upperPipeWalkDeck);
  for (const rOff of [-1.72, 1.72]) {
    const gRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, upperPipeWalkLen), darkSteelMat);
    gRail.position.set(-45.0 + rOff, 80.5, -366.2);
    gRail.rotation.x = upperPipeWalkPitch;
    scene.add(gRail);
    walls.push({ minX: -45.0 + rOff - 0.1, maxX: -45.0 + rOff + 0.1, minY: 72.0, maxY: 89.2, minZ: -404.0, maxZ: -328.4 });
  }
  ramps.push({
    minX: -46.8,
    maxX: -43.2,
    minZ: -404.2,
    maxZ: -328.0,
    axis: 'z',
    startY: 88.0,
    endY: 72.0,
    name: 'Gorge Pipeline Upper Catwalk',
  });

  // 2. Lower Gorge Diffuser Inspection Catwalk (Z=-322.0..-248.0, Y=72.0 -> 61.5 at X=-46.8..-43.2) + Diffuser Overlook Deck
  const lowerPipeWalkLen = Math.hypot(74.0, 10.5);
  const lowerPipeWalkPitch = Math.atan2(10.5, 74.0);
  const lowerPipeWalkDeck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, lowerPipeWalkLen), steelMat);
  lowerPipeWalkDeck.position.set(-45.0, 66.52, -285.0);
  lowerPipeWalkDeck.rotation.x = lowerPipeWalkPitch;
  lowerPipeWalkDeck.receiveShadow = true;
  scene.add(lowerPipeWalkDeck);
  for (const rOff of [-1.72, 1.72]) {
    const gRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, lowerPipeWalkLen), darkSteelMat);
    gRail.position.set(-45.0 + rOff, 67.25, -285.0);
    gRail.rotation.x = lowerPipeWalkPitch;
    scene.add(gRail);
    walls.push({ minX: -45.0 + rOff - 0.1, maxX: -45.0 + rOff + 0.1, minY: 61.5, maxY: 73.2, minZ: -321.8, maxZ: -248.0 });
  }
  ramps.push({
    minX: -46.8,
    maxX: -43.2,
    minZ: -322.2,
    maxZ: -248.0,
    axis: 'z',
    startY: 72.0,
    endY: 61.5,
    name: 'Gorge Pipeline Lower Catwalk',
  });
  // Primary Reservoir Diffuser Viewing Deck (X=-48..-36, Z=-248..-242, Y=61.5)
  addStaticBox(12.0, 1.0, 6.2, -42.0, 61.0, -245.0, cleanConcreteMat, true);
  floors.push({ minX: -48.0, maxX: -36.0, minZ: -248.2, maxZ: -241.8, y: 61.5, name: 'Primary Reservoir Diffuser Deck' });

  // 3. Twin Ø 1.7m Flanged Steel Siphon Pipelines (X=-40.8 & -38.0, Z=-411 -> -244) + Concrete Saddles + Acrylic Sight-Glasses
  for (const gpx of [-40.8, -38.0]) {
    const gpCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(gpx, 84.5, -411.5),
      new THREE.Vector3(gpx, 81.8, -404.0),
      new THREE.Vector3(gpx, 69.2, -325.0),
      new THREE.Vector3(gpx, 59.0, -248.0),
      new THREE.Vector3(gpx, 57.2, -243.5),
    ]);
    const gPipe = new THREE.Mesh(new THREE.TubeGeometry(gpCurve, 34, 0.84, 12, false), bluePipeMat);
    gPipe.castShadow = true;
    scene.add(gPipe);
    walls.push({ minX: gpx - 0.9, maxX: gpx + 0.9, minY: 56.5, maxY: 85.8, minZ: -404.0, maxZ: -328.2 });
    walls.push({ minX: gpx - 0.9, maxX: gpx + 0.9, minY: 56.5, maxY: 70.5, minZ: -321.8, maxZ: -248.2 });
    walls.push({ minX: gpx - 0.9, maxX: gpx + 0.9, minY: 56.5, maxY: 60.2, minZ: -248.2, maxZ: -245.8 });

    // Bolted steel flanges & concrete thrust saddles down the canyon slope
    for (let si = 0; si <= 6; si++) {
      const st = si / 6;
      const sz = THREE.MathUtils.lerp(-402, -250, st);
      const sy = THREE.MathUtils.lerp(81.5, 59.3, st);
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.3, 14), darkSteelMat);
      flange.rotation.x = Math.PI / 2 + 0.145;
      flange.position.set(gpx, sy, sz);
      scene.add(flange);

      if (si % 2 === 0) {
        const ty = getTerrainHeight ? getTerrainHeight(gpx, sz) : 43.0;
        const pH = Math.max(2.0, sy - 0.6 - (ty - 1.5));
        const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.6, pH, 1.8), damConcreteMat);
        saddle.position.set(gpx, (ty - 1.5) + pH / 2, sz);
        saddle.castShadow = true;
        scene.add(saddle);
      }
    }

    // 3 Acrylic Pressurized Sight-Glass Flow Collars along each Gorge Pipeline!
    for (const [sgZ, sgY] of [[-396.0, 80.5], [-334.0, 70.6], [-258.0, 60.4]]) {
      const sgSleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.92, 0.92, 5.2, 16, 1, true),
        gorgePipeFlow.material
      );
      sgSleeve.rotation.x = Math.PI / 2 + 0.145;
      sgSleeve.position.set(gpx, sgY, sgZ);
      sgSleeve.renderOrder = 3;
      scene.add(sgSleeve);
    }
  }

  // Primary Reservoir Submerged Surge Diffuser Headwall, Jet Plume & Animated Boil Ring at Z=-243.5
  addStaticBox(8.6, 5.4, 3.6, -39.4, 57.5, -244.0, damConcreteMat, true);
  const gorgeDiffuserBoil = createTurbineBoilRingMaterial('primary');
  const gorgeDiffuserFoamGeo = new THREE.PlaneGeometry(16.0, 16.0);
  gorgeDiffuserFoamGeo.rotateX(-Math.PI / 2);
  const gorgeDiffuserFoam = new THREE.Mesh(gorgeDiffuserFoamGeo, gorgeDiffuserBoil.material);
  gorgeDiffuserFoam.position.set(-39.4, 58.25, -238.5);
  gorgeDiffuserFoam.renderOrder = 2;
  scene.add(gorgeDiffuserFoam);
  dynamicObjects.push(gorgeDiffuserFoam);

  const gorgeDiffCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, -0.4, -3.2),
    new THREE.Vector3(0, 0.35, 0.2),
    new THREE.Vector3(0, 0.15, 3.2)
  );
  const gorgeDiffJetGeo = new THREE.TubeGeometry(gorgeDiffCurve, 18, 1.55, 14, false);
  const gdPos = gorgeDiffJetGeo.attributes.position;
  const gdUv = gorgeDiffJetGeo.attributes.uv;
  const gdTmp = new THREE.Vector3();
  for (let v = 0; v < gdPos.count; v++) {
    const origU = gdUv.getX(v);
    const origV = gdUv.getY(v);
    gorgeDiffCurve.getPointAt(THREE.MathUtils.clamp(origU, 0, 1), gdTmp);
    const sc = THREE.MathUtils.lerp(1.0, 1.65, origU);
    gdPos.setXYZ(
      v,
      gdTmp.x + (gdPos.getX(v) - gdTmp.x) * sc,
      gdTmp.y + (gdPos.getY(v) - gdTmp.y) * sc,
      gdTmp.z + (gdPos.getZ(v) - gdTmp.z) * sc
    );
    gdUv.setXY(v, origV, origU);
  }
  gorgeDiffJetGeo.computeVertexNormals();
  const gorgeDiffJetMat = createTurbineEjectionMaterial(0.32, 'primary', tex.primaryWaterVortexTex);
  const gorgeDiffuserJetMesh = new THREE.Mesh(gorgeDiffJetGeo, gorgeDiffJetMat.material);
  gorgeDiffuserJetMesh.position.set(-39.4, 58.2, -239.2);
  gorgeDiffuserJetMesh.renderOrder = 3;
  scene.add(gorgeDiffuserJetMesh);
  dynamicObjects.push(gorgeDiffuserJetMesh);
  const gorgeDiffuserJetUniforms: TurbineJetUniforms[] = [gorgeDiffJetMat.uniforms, gorgeDiffuserBoil.uniforms];

  // Two [E] Gorge Bypass Butterfly Valve Stations (Upper Catwalk Entrance & West Cliff Overlook)
  for (const [vIdx, vx, vy, vz] of [
    [0, -43.2, 88.0, -404.5],
    [1, -43.2, 72.0, -327.0],
  ] as Array<[number, number, number, number]>) {
    const vPed = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.2, 10), darkSteelMat);
    vPed.position.set(vx, vy + 0.6, vz);
    const vWheel = new THREE.Group();
    vWheel.position.set(vx, vy + 1.35, vz);
    const vRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.07, 8, 16), yellowSafetyMat);
    vRim.rotation.x = Math.PI / 2;
    const vSpk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.88, 6), steelMat);
    vSpk.rotation.z = Math.PI / 2;
    vWheel.add(vRim, vSpk);
    scene.add(vPed, vWheel);
    gorgeBypassWheels.push(vWheel);
    dynamicObjects.push(vWheel);

    interactives.push({
      id: `gorge_bypass_valve_${vIdx + 1}`,
      label: `Gorge Siphon Bypass Valve #${vIdx + 1}`,
      actionText: 'Throttle / Open Twin Gorge Siphon Pipeline',
      type: 'gorge_bypass_valve',
      targetIndex: vIdx,
      position: new THREE.Vector3(vx - 0.8, vy, vz),
      radius: 4.0,
    });
  }
  addSign(['TWIN GORGE SIPHON', 'PRIMARY -> RESERVOIR PIPE'], 5.8, 1.6, -39.4, 73.8, -327.0, 0, '#050a14', '#38bdf8');

  // =========================================================
  // 3. SECONDARY DAM UNDERGROUND LEVEL-330 EMV PIPE TUNNEL & OUTLET ROUTE
  // =========================================================
  // Accessible Hatch Stairwell on Plaza East (X = 56..63, Z = 2..12, Y = 8.0 down to Y = 2.0)
  // South edge (Z=12) is WIDE OPEN for smooth entry from Main Entrance Plaza; North drop edge (Z=1.8) is guarded!
  addStaticBox(0.5, 2.8, 10.6, 55.7, 9.0, 7.0, yellowSafetyMat, true);
  addStaticBox(0.5, 2.8, 10.6, 63.3, 9.0, 7.0, yellowSafetyMat, true);
  addStaticBox(8.0, 2.8, 0.5, 59.5, 9.0, 1.8, yellowSafetyMat, true);
  addSign(
    ['UNDERGROUND PIPE TUNNEL', 'LEVEL 330 EMERGENCY VALVES', 'ENTER STAIRS ↓'],
    7.4,
    2.2,
    59.5,
    11.6,
    12.0,
    Math.PI,
    '#dc2626',
    '#ffffff',
    true
  );

  // Stairway ramp descending North into tunnel chamber (Z = 12 down to Z = 2, Y = 8.0 down to Y = 2.0)
  const stairLen = Math.hypot(10, 6);
  const stairMesh = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.5, stairLen), darkSteelMat);
  stairMesh.position.set(59.5, 4.75, 7.0);
  stairMesh.rotation.x = Math.atan2(6, 10);
  scene.add(stairMesh);
  ramps.push({
    minX: 56.0,
    maxX: 63.0,
    minZ: 2.0,
    maxZ: 12.2,
    axis: 'z',
    startY: 2.0,
    endY: 8.0,
    name: 'EMV Tunnel Access Stairs',
  });

  // Underground Concrete Tunnel Chamber (X = 43..66, Z = -28..+12, Floor Y = 2.0, Roof Y = 7.4..8.0)
  addStaticBox(24, 0.6, 40, 54.5, 1.7, -8, cleanConcreteMat, true); // Floor
  floors.push({ minX: 43.2, maxX: 65.8, minZ: -28, maxZ: 12, y: 2.0, name: 'Underground EMV Pipe Tunnel' });
  addStaticBox(0.6, 5.6, 40, 43.0, 4.6, -8, damConcreteMat, true); // West wall
  addStaticBox(0.6, 5.6, 40, 66.0, 4.6, -8, damConcreteMat, true); // East wall
  addStaticBox(23.5, 5.6, 0.6, 54.5, 4.6, -28.0, damConcreteMat, true); // North bulkhead wall
  addStaticBox(13.0, 2.3, 0.6, 49.5, 6.25, 12.0, damConcreteMat, true); // South bulkhead upper lintel above manifold (X=43..56)
  addStaticBox(3.0, 2.3, 0.6, 64.5, 6.25, 12.0, damConcreteMat, true); // South bulkhead upper lintel east of stairs (X=63..66)
  // Concrete EMV Manifold Junction Chamber seamlessly connecting tunnel pipes (Z=10) to outlet muzzles (Z=14)
  addStaticBox(21.0, 3.2, 4.0, 54.5, 3.5, 12.0, damConcreteMat, false);

  // Overhead Cryo-Cyan LED Light Arrays & Glow Sprites inside Tunnel
  for (let lz = -22; lz <= 2; lz += 8) {
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.18, 0.45),
      cyanCoreMat
    );
    bulb.position.set(54.5, 7.2, lz);
    scene.add(bulb);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x38bdf8, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending })
    );
    glow.position.set(54.5, 6.7, lz);
    glow.scale.set(6.8, 6.8, 1);
    scene.add(glow);
  }

  // Drainage Sump Trench Water Level Mesh (rises visibly during Pipe Rupture or Flood)
  const tunnelFloodMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(22.5, 34.5),
    waterMaterial
  );
  tunnelFloodMesh.rotation.x = -Math.PI / 2;
  tunnelFloodMesh.position.set(54.5, 1.9, -10);
  tunnelFloodMesh.visible = false;
  scene.add(tunnelFloodMesh);
  dynamicObjects.push(tunnelFloodMesh);

  // Elevated Steel Grating Catwalk ABOVE the 4 Massive EMV Steel Pipes (X = 44.0..58.0, Z = -14.2..-7.8, Y = 5.15)
  // Positioned over pipes on West side so East Stair Landing (X=56..63, Z=2) & main tunnel aisle (X=56..65) stay 100% unobstructed!
  addStaticBox(14.0, 0.25, 6.2, 51.0, 5.02, -11, darkSteelMat, false);
  addStaticBox(14.0, 1.0, 0.12, 51.0, 5.65, -14.05, steelMat, false);
  addStaticBox(10.6, 1.0, 0.12, 49.3, 5.65, -7.95, steelMat, false); // Leaves X=54.6..58.0 open at South side for Ladder!
  walls.push(
    { minX: 44.0, maxX: 58.0, minY: 5.15, maxY: 6.2, minZ: -14.15, maxZ: -13.95 },
    { minX: 44.0, maxX: 54.6, minY: 5.15, maxY: 6.2, minZ: -8.05, maxZ: -7.85 }
  );
  floors.push({ minX: 44.0, maxX: 58.0, minZ: -14.2, maxZ: -7.8, y: 5.15, name: 'EMV Elevated Valve Walkway' });

  // Vertical Steel Ladder climbing onto Elevated Grating Catwalk (X = 56.4, Z = -7.5, Y = 2.0 -> 5.15)
  for (let ly = 2.2; ly <= 5.15; ly += 0.45) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), cyanCoreMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(56.4, ly, -7.7);
    scene.add(rung);
  }
  addStaticBox(0.08, 3.4, 0.08, 55.95, 3.6, -7.7, darkSteelMat, false);
  addStaticBox(0.08, 3.4, 0.08, 56.85, 3.6, -7.7, darkSteelMat, false);
  ladders.push({ id: 'emv_tunnel_ladder', x: 56.4, z: -7.5, minY: 2.0, maxY: 5.15, radius: 1.9 });
  interactives.push({
    id: 'ladder_emv_catwalk',
    label: 'Steel Valve Walkway Ladder',
    actionText: 'Climb Ladder Above EMV Pipes',
    type: 'ladder',
    position: new THREE.Vector3(56.4, 2.6, -7.2),
    radius: 2.8,
  });

  // 4 Large Level-330 Emergency Pipes (X = 45.5, 48.5, 51.5, 54.5) with SOLID WallBoxes & Pressurized Sight-Glasses
  const emvHandwheels: THREE.Group[] = [];
  const emvStems: THREE.Mesh[] = [];
  const emvPipeMeshes: THREE.Mesh[] = [];
  const emvPipeFlowUniforms: PipeFlowUniforms[] = [];
  const pipePositionsX = [45.5, 48.5, 51.5, 54.5];

  pipePositionsX.forEach((px, idx) => {
    // Heavy main industrial pipeline (Y = 3.45, Z = -28..+10)
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 38, 16), steelMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(px, 3.45, -9);
    pipe.castShadow = true;
    scene.add(pipe);
    emvPipeMeshes.push(pipe);
    dynamicObjects.push(pipe);
    walls.push({ minX: px - 0.9, maxX: px + 0.9, minY: 2.0, maxY: 4.35, minZ: -28, maxZ: 10 });

    // Acrylic Pressurized Flow Sight-Glass Collar around EMV pipe (Z = -19..-15)
    const emvFlow = createPipeFlowMaterial(0x00f0ff);
    emvPipeFlowUniforms.push(emvFlow.uniforms);
    const emvSight = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 3.8, 16, 1, true), emvFlow.material);
    emvSight.rotation.x = Math.PI / 2;
    emvSight.position.set(px, 3.45, -17.0);
    emvSight.renderOrder = 3;
    scene.add(emvSight);

    // Bolted steel flange collars, glowing cryogenic rings & pipe support cradles
    for (const fz of [-22, -14, -6, 2]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.3, 16), darkSteelMat);
      flange.rotation.x = Math.PI / 2;
      flange.position.set(px, 3.45, fz);
      const glowCollar = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.055, 6, 18), cyanCoreMat);
      glowCollar.position.set(px, 3.45, fz);
      scene.add(flange, glowCollar);
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 0.6), damConcreteMat);
      saddle.position.set(px, 2.35, fz);
      scene.add(saddle);
    }

    // Cyber Pressure Transducer Collar on pipe shoulder
    const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 12), cyanCoreMat);
    gaugeBody.rotation.x = Math.PI / 2;
    gaugeBody.position.set(px + 0.9, 4.15, -5.0);
    scene.add(gaugeBody);

    // Valve Actuator Housing sitting directly ABOVE pipe beneath walkway
    const actuatorHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 1.2, 12), darkSteelMat);
    actuatorHousing.position.set(px, 4.6, -11.0);
    scene.add(actuatorHousing);

    // Rising Actuated Shaft emerging above walkway (Y = 5.15..6.35)
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.15, 8), cyanCoreMat);
    stem.position.set(px, 5.72, -11.0);
    scene.add(stem);
    emvStems.push(stem);
    dynamicObjects.push(stem);

    // Spoked Cyber-Ring Valve Handwheel Assembly right at Chest Height (Y = 6.08) on the Walkway
    const wheelGrp = new THREE.Group();
    wheelGrp.position.set(px, 6.08, -11.0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.06, 10, 20), redValveMat);
    rim.rotation.x = Math.PI / 2;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 16), cyanCoreMat);
    innerRing.rotation.x = Math.PI / 2;
    wheelGrp.add(rim, innerRing);
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 6), steelMat);
      spoke.rotation.z = Math.PI / 2;
      spoke.rotation.y = (s * Math.PI) / 3;
      wheelGrp.add(spoke);
    }
    scene.add(wheelGrp);
    emvHandwheels.push(wheelGrp);
    dynamicObjects.push(wheelGrp);

    interactives.push({
      id: `emv_wheel_${idx + 1}`,
      label: `EMV-${idx + 1} Cyber Valve Wheel`,
      actionText: `Rotate EMV-${idx + 1} Quantum Bypass Wheel`,
      type: 'emv_wheel',
      targetIndex: idx,
      position: new THREE.Vector3(px, 5.15, -10.8),
      radius: 2.3,
    });
  });

  // Pipe Rupture Hazard Spray Group inside Tunnel (visible when pipe_rupture is active)
  const pipeRuptureGroup = new THREE.Group();
  pipeRuptureGroup.position.set(54.5, 3.6, -4.0);
  const ruptureJet = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6.5, 12, 1, true), jetMat);
  ruptureJet.rotation.z = -Math.PI / 2.4;
  ruptureJet.position.set(2.5, 0.4, 0);
  pipeRuptureGroup.add(ruptureJet);
  pipeRuptureGroup.visible = false;
  scene.add(pipeRuptureGroup);
  dynamicObjects.push(pipeRuptureGroup);
  interactives.push({
    id: 'pipe_rupture_repair',
    label: 'Ruptured EMV Manifold Pipe',
    actionText: 'Clamp & Weld Ruptured Emergency Pipe',
    type: 'pipe_repair',
    position: new THREE.Vector3(57.2, 2.2, -4.0),
    radius: 3.8,
  });

  // Downstream Emergency Outlet Tunnel Portal & Concrete Discharge Chute (X = 52..65.5, Z = +14..+50, cleanly clear of Treatment Service Road!)
  addStaticBox(13.5, 2.2, 36, 58.75, 2.4, 32, damConcreteMat, false); // Concrete chute bed
  addStaticBox(1.2, 5.0, 36, 52.2, 4.5, 32, damConcreteMat, true); // Chute W wall
  addStaticBox(1.2, 5.0, 36, 65.3, 4.5, 32, damConcreteMat, true); // Chute E wall
  addSign(['EMERGENCY OUTLET', 'LEVEL-330 DISCHARGE'], 8.0, 2.0, 58.75, 6.6, 14.2, 0, '#991b1b', '#f8fafc');

  const emvOutletJets: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const ox = 54.4 + i * 2.9;
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 3.0, 14), darkSteelMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(ox, 3.4, 15.5);
    scene.add(muzzle);

    const oJet = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.55, 22, 12), jetMat);
    oJet.rotation.x = Math.PI / 2.2;
    oJet.position.set(ox, 2.2, 28);
    oJet.visible = false;
    scene.add(oJet);
    emvOutletJets.push(oJet);
    dynamicObjects.push(oJet);
  }

  // =========================================================
  // 4. ELECTRICAL SWITCHYARD & BACKUP DIESEL GENERATOR (X = 72..92, Z = -28..-2, Y = 8.0)
  // =========================================================
  const switchyardPadMark = new THREE.Mesh(new THREE.PlaneGeometry(22, 28), cleanConcreteMat);
  switchyardPadMark.rotation.x = -Math.PI / 2;
  switchyardPadMark.position.set(82, 8.02, -15);
  switchyardPadMark.receiveShadow = true;
  scene.add(switchyardPadMark);
  floors.push({ minX: 71, maxX: 93, minZ: -29, maxZ: -1, y: 8.0, name: '230kV Electrical Switchyard' });
  addSign(['230kV SWITCHYARD', 'HIGH VOLTAGE'], 6.5, 1.8, 72, 10.5, -15, -Math.PI / 2, '#facc15', '#09090b');

  // Transformers TX-ALPHA & TX-BETA with glowing Plasma Field Coils
  const txFireAnchors = [new THREE.Vector3(80, 9.8, -22), new THREE.Vector3(80, 9.8, -10)];
  txFireAnchors.forEach((tp, idx) => {
    addStaticBox(4.8, 3.4, 4.2, tp.x, 9.7, tp.z, darkSteelMat, true);
    for (const sideX of [-2.6, 2.6]) {
      addStaticBox(0.4, 2.2, 3.6, tp.x + sideX, 9.3, tp.z, steelMat, false); // Side cooling radiator banks
    }
    for (const bx of [-1.2, 0, 1.2]) {
      const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.4, 8), darkSteelMat);
      bush.position.set(tp.x + bx, 12.1, tp.z);
      const coilRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 14), idx === 0 ? cyanCoreMat : violetCoilMat);
      coilRing.rotation.x = Math.PI / 2;
      coilRing.position.set(tp.x + bx, 12.6, tp.z);
      scene.add(bush, coilRing);
    }
    interactives.push({
      id: `tx_breaker_${idx}`,
      label: idx === 0 ? 'TX-ALPHA Quantum Core' : 'TX-BETA Quantum Core',
      actionText: 'Reset High-Voltage Breaker / Inspect Core',
      type: 'breaker',
      targetIndex: idx,
      position: new THREE.Vector3(tp.x - 3.6, 8.8, tp.z),
      radius: 3.5,
    });
  });

  // Main Switchgear & Backup Fusion-Diesel Unit (X = 87, Z = -15)
  addStaticBox(5.5, 3.2, 7.5, 87, 9.6, -15, darkSteelMat, true);
  addStaticBox(5.65, 0.22, 7.65, 87, 10.9, -15, cyanCoreMat, false, false);
  interactives.push({
    id: 'main_grid_breaker',
    label: 'Switchyard Breaker & Backup Fusion Console',
    actionText: 'Reset Main Grid Switchgear / Toggle Backup',
    type: 'breaker',
    targetIndex: 99,
    position: new THREE.Vector3(83.8, 8.8, -15),
    radius: 3.8,
  });

  // =========================================================
  // 5. WATER TREATMENT PLANT & 7 WORKING PUMPING STATIONS (X = 68..108, Z = +38..+92)
  // =========================================================
  addStaticBox(44, 10.0, 56, 88, 3.0, 65, cleanConcreteMat, true); // Elevated concrete pad at Y = 8.0
  floors.push({ minX: 66, maxX: 110, minZ: 37, maxZ: 93, y: 8.0, name: 'Water Treatment & Pumping Plant' });

  // Service Road Link from South East Plaza (Z=14..37, X=66..76, Y=8.0) abutting Apron and Treatment Pad cleanly
  addStaticBox(10, 8.0, 23, 71, 4.0, 25.5, roadMat, true);
  floors.push({ minX: 66, maxX: 76, minZ: 14, maxZ: 37, y: 8.0, name: 'Treatment Plant Service Road' });

  addSign(['BIO-FILTRATION & PUMP CORE', 'QUANTUM PURIFICATION · 7 PUMPS'], 10.5, 2.4, 71, 11.2, 38.2, 0, '#050a14', '#00f0ff');

  // 2 Circular Sedimentation Clarifiers with Rotating Skimmer Arms + Solid Containment Walls
  const clarifierArms: THREE.Group[] = [];
  for (const cz of [48, 64]) {
    const cx = 86.0;
    const basinWall = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 7.0, 2.2, 24, 1, true),
      darkSteelMat
    );
    basinWall.position.set(cx, 9.1, cz);
    scene.add(basinWall);
    // Solid octagonal containment collision without self-overlapping WallBoxes
    walls.push(
      { minX: cx - 6.8, maxX: cx + 6.8, minY: 8.0, maxY: 11.2, minZ: cz - 4.6, maxZ: cz + 4.6 },
      { minX: cx - 4.6, maxX: cx + 4.6, minY: 8.0, maxY: 11.2, minZ: cz - 6.8, maxZ: cz - 4.6 },
      { minX: cx - 4.6, maxX: cx + 4.6, minY: 8.0, maxY: 11.2, minZ: cz + 4.6, maxZ: cz + 6.8 }
    );

    const holoRim = new THREE.Mesh(
      new THREE.CylinderGeometry(6.9, 6.9, 0.9, 24, 1, true),
      primaryHoloMat
    );
    holoRim.position.set(cx, 10.6, cz);
    scene.add(holoRim);

    const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(6.5, 24), waterMaterial);
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.set(cx, 9.85, cz);
    scene.add(waterDisc);

    const arm = new THREE.Group();
    arm.position.set(cx, 10.2, cz);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.35, 0.9), steelMat);
    const armBeam = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.14, 0.14), cyanCoreMat);
    armBeam.position.y = 0.25;
    arm.add(bridge, armBeam);
    scene.add(arm);
    clarifierArms.push(arm);
    dynamicObjects.push(arm);
  }

  // 2 Large Clean-Water Storage Tanks & Disinfection Building with glowing cyan bands
  for (const tz of [80, 89]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 7.0, 20), darkSteelMat);
    tank.position.set(85, 11.5, tz);
    tank.castShadow = true;
    const band = new THREE.Mesh(new THREE.TorusGeometry(4.28, 0.1, 6, 24), cyanCoreMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(85, 13.8, tz);
    scene.add(tank, band);
    walls.push({ minX: 80.8, maxX: 89.2, minY: 8, maxY: 15, minZ: tz - 4.2, maxZ: tz + 4.2 });
  }

  // Treatment Control Booth
  addStaticBox(6.5, 3.6, 6.0, 98, 9.8, 46, darkSteelMat, true);
  interactives.push({
    id: 'treatment_control_desk',
    label: 'Water Treatment Plant Console',
    actionText: 'Maintain Filters, Disinfection & Screening',
    type: 'treatment_ctrl',
    position: new THREE.Vector3(94.2, 8.8, 46),
    radius: 4.0,
  });

  // 7 Working Mag-Drive Pumping Skids with Solid Collisions & Stator Collars (X = 100.5, Z = 54..85.2)
  const pumpCouplings: THREE.Mesh[] = [];
  const pumpMats = [bluePipeMat, emeraldPipeMat, darkSteelMat, redValveMat, bluePipeMat, redValveMat, steelMat];
  for (let p = 0; p < 7; p++) {
    const pz = 54 + p * 5.2;
    addStaticBox(4.2, 0.5, 2.6, 100.5, 8.25, pz, damConcreteMat, true);
    walls.push({ minX: 98.4, maxX: 102.6, minY: 8.0, maxY: 9.8, minZ: pz - 1.3, maxZ: pz + 1.3 });
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.2, 12), pumpMats[p]);
    housing.rotation.z = Math.PI / 2;
    housing.position.set(100.0, 9.05, pz);
    const stator = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 6, 16), cyanCoreMat);
    stator.rotation.y = Math.PI / 2;
    stator.position.set(100.0, 9.05, pz);
    scene.add(housing, stator);

    const spinRotor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.85, 0.85), steelMat);
    spinRotor.position.set(101.7, 9.05, pz);
    scene.add(spinRotor);
    pumpCouplings.push(spinRotor);
    dynamicObjects.push(spinRotor);

    interactives.push({
      id: `pump_skid_${p}`,
      label: `Mag-Pump Station #${p + 1}`,
      actionText: `Toggle / Repair Mag-Pump #${p + 1}`,
      type: 'pump_skid',
      targetIndex: p,
      position: new THREE.Vector3(97.5, 8.8, pz),
      radius: 2.8,
    });
  }

  // =========================================================
  // 6. DRIVABLE CYBER-ROVER ATV, HYDRO-POD ROV & STEALTH TILT-ROTOR
  // =========================================================
  // Cyber-Rover Utility ATV parked cleanly on East Plaza (X = 34, Z = -2, Y = 8.0)
  const atvGroup = new THREE.Group();
  atvGroup.position.set(34, 8.0, -2);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 4.1), darkSteelMat);
  body.position.y = 0.95;
  body.castShadow = true;
  atvGroup.add(body);
  const atvTrim = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.14, 4.16), cyanCoreMat);
  atvTrim.position.y = 1.02;
  atvGroup.add(atvTrim);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 1.9), steelMat);
  cab.position.set(0, 1.85, -0.2);
  atvGroup.add(cab);
  const atvWheels: THREE.Mesh[] = [];
  for (const [wx, wz] of [
    [-1.15, 1.25],
    [1.15, 1.25],
    [-1.15, -1.25],
    [1.15, -1.25],
  ]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.38, 12), darkSteelMat);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.48, wz);
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 12), cyanCoreMat);
    rimRing.rotation.y = Math.PI / 2;
    rimRing.position.set(wx > 0 ? 0.2 : -0.2, 0, 0);
    wh.add(rimRing);
    atvGroup.add(wh);
    atvWheels.push(wh);
  }
  scene.add(atvGroup);
  dynamicObjects.push(atvGroup);
  interactives.push({
    id: 'drive_service_atv',
    label: 'Cyber-Rover 4×4 ATV',
    actionText: 'Drive Cyber-Rover 4×4 (Fast Twin-Dam Transit)',
    type: 'vehicle',
    position: new THREE.Vector3(34, 8.8, -2),
    radius: 4.5,
  });

  // Submersible Cyber-ROV Drone (armored titanium pod, twin cyan ion thrusters, front spotlight)
  const rovGroup = new THREE.Group();
  rovGroup.position.set(-48, 52, -55);
  const rovBody = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.85, 1.8), darkSteelMat);
  rovGroup.add(rovBody);
  const rovCam = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), cyanCoreMat);
  rovCam.position.set(0, 0, -0.92);
  rovGroup.add(rovCam);
  for (const tx of [-0.72, 0.72]) {
    const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.7, 10), steelMat);
    thruster.rotation.x = Math.PI / 2;
    thruster.position.set(tx, 0, 0.65);
    const tGlow = new THREE.Mesh(new THREE.CircleGeometry(0.18, 10), cyanCoreMat);
    tGlow.position.set(tx, 0, 1.02);
    rovGroup.add(thruster, tGlow);
  }
  const rovLight = new THREE.SpotLight(0xbae6fd, 0, 46, Math.PI / 4, 0.5, 1.1);
  rovLight.position.set(0, 0.2, -0.9);
  const rovTarget = new THREE.Object3D();
  rovTarget.position.set(0, -0.5, -12);
  rovGroup.add(rovTarget);
  rovLight.target = rovTarget;
  rovGroup.add(rovLight);
  rovGroup.visible = false;
  scene.add(rovGroup);
  dynamicObjects.push(rovGroup);

  interactives.push({
    id: 'rov_launch_station',
    label: 'Cyber-ROV Launch Bay',
    actionText: 'Deploy / Pilot Abyss Cyber-ROV',
    type: 'rov_console',
    position: new THREE.Vector3(-48, 1.6, 4.0),
    radius: 4.2,
  });

  // Stealth Tilt-Rotor VTOL Cargo Aircraft (disaster event)
  const aircraftGroup = new THREE.Group();
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.85, 13.5, 12), darkSteelMat);
  fuselage.rotation.x = Math.PI / 2;
  aircraftGroup.add(fuselage);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.28, 2.5), steelMat);
  wing.position.set(0, 0.55, -0.8);
  aircraftGroup.add(wing);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.8, 2.2), darkSteelMat);
  tailFin.position.set(0, 1.6, 5.4);
  aircraftGroup.add(tailFin);
  const aircraftProps: THREE.Mesh[] = [];
  for (const px of [-4.2, 4.2]) {
    const nacelle = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.14, 8, 18), cyanCoreMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(px, 0.45, -2.0);
    aircraftGroup.add(nacelle);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.14), steelMat);
    prop.position.set(px, 0.45, -2.0);
    aircraftGroup.add(prop);
    aircraftProps.push(prop);
  }
  aircraftGroup.visible = false;
  scene.add(aircraftGroup);
  dynamicObjects.push(aircraftGroup);

  const crashDebrisGroup = new THREE.Group();
  crashDebrisGroup.position.set(78, 8.2, 4);
  for (let i = 0; i < 6; i++) {
    const chunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.9 + (i % 3) * 0.55, 0),
      i % 2 === 0 ? darkSteelMat : yellowSafetyMat
    );
    chunk.position.set((i - 2.5) * 2.1, 0.5, ((i * 7) % 5) - 2);
    chunk.rotation.set(i, i * 0.5, 0);
    crashDebrisGroup.add(chunk);
  }
  crashDebrisGroup.visible = false;
  scene.add(crashDebrisGroup);
  dynamicObjects.push(crashDebrisGroup);

  // Gorge Landslide Obstacle blocking Connecting Gorge Road & River at Z = -345
  const landslideGroup = new THREE.Group();
  landslideGroup.position.set(64, 77, -345);
  const rockSlideMat = new THREE.MeshStandardMaterial({ color: 0x4b4237, roughness: 0.95 });
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8 + (i % 4) * 1.1, 1), rockSlideMat);
    b.position.set(((i % 4) - 1.5) * 2.4, (i % 3) * 1.3, Math.floor(i / 4) * 2.8 - 2.8);
    landslideGroup.add(b);
  }
  landslideGroup.visible = false;
  scene.add(landslideGroup);
  dynamicObjects.push(landslideGroup);
  interactives.push({
    id: 'gorge_landslide_clear',
    label: 'Gorge Road Landslide Blockage',
    actionText: 'Excavate & Clear Landslide Debris',
    type: 'landslide_clear',
    position: new THREE.Vector3(64, 76.5, -340),
    radius: 7.5,
  });

  // Pre-allocated Fire Clusters (Switchyard TX-A, TX-B, Crash Site, Primary Workshop)
  const firePositions: Array<[string, number, number, number]> = [
    ['fire_tx_alpha', 80, 9.8, -22],
    ['fire_tx_beta', 80, 9.8, -10],
    ['fire_crash_site', 78, 8.6, 4],
    ['fire_primary_ws', 50, 88.6, -412],
  ];
  const fireClusters: FireVisualCluster[] = firePositions.map(([id, fx, fy, fz], idx) => {
    const group = new THREE.Group();
    group.position.set(fx, fy, fz);
    const flames: THREE.Mesh[] = [];
    for (let f = 0; f < 3; f++) {
      const fl = new THREE.Mesh(
        new THREE.ConeGeometry(0.85 - f * 0.15, 2.8 - f * 0.4, 7),
        new THREE.MeshBasicMaterial({
          color: f === 0 ? 0xf97316 : f === 1 ? 0xef4444 : 0xfacc15,
          transparent: true,
          opacity: 0.85,
        })
      );
      fl.position.set((f - 1) * 0.65, 1.2, (f % 2) * 0.4 - 0.2);
      group.add(fl);
      flames.push(fl);
    }
    const smoke = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x334155, transparent: true, opacity: 0.65 })
    );
    smoke.position.set(0, 4.8, 0);
    smoke.scale.set(6.5, 6.5, 1);
    group.add(smoke);
    group.visible = false;
    scene.add(group);
    dynamicObjects.push(group);

    interactives.push({
      id: `extinguish_${id}`,
      label: `Active Facility Fire (${id.replace('fire_', '').toUpperCase()})`,
      actionText: 'Extinguish Fire (CO₂ / Hydrant)',
      type: 'extinguish',
      targetIndex: idx,
      position: new THREE.Vector3(fx, fy, fz),
      radius: 6.2,
    });

    return {
      id,
      active: false,
      intensity: 0,
      pos: new THREE.Vector3(fx, fy, fz),
      group,
      flames,
      smoke,
    };
  });

  // Pre-allocated Underwater Reservoir Intake Leaks & Deep Seepage Targets
  const leakCoords: Array<[number, number, number]> = [
    [-46, 44, -68],
    [-10, 40, -56],
    [22, 46, -72],
  ];
  const underwaterLeaks: UnderwaterLeakVisual[] = leakCoords.map(([lx, ly, lz], idx) => {
    const group = new THREE.Group();
    group.position.set(lx, ly, lz);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.0, 0.25, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    const bubbles: THREE.Mesh[] = [];
    for (let b = 0; b < 4; b++) {
      const bub = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.78 })
      );
      bub.position.set((b - 1.5) * 0.6, b * 1.4, 0);
      group.add(bub);
      bubbles.push(bub);
    }
    group.visible = false;
    scene.add(group);
    dynamicObjects.push(group);

    return {
      id: idx + 1,
      active: false,
      pos: new THREE.Vector3(lx, ly, lz),
      group,
      ring,
      bubbles,
    };
  });

  return {
    dynamicObjects,
    ladders,
    upperCatchmentWater,
    connectingRiverMeshes,
    primarySpillwayGates,
    primaryOutletGates,
    primarySpillwayJets,
    primarySpillwayJetUniforms,
    primarySpillwayBoilRings,
    primarySpillwayWakeFans,
    primarySpillwayMistSprites,
    primarySpillwayDischargeLights,
    primaryGears,
    primaryCounterweights,
    primarySpillwayCables,
    primaryCrackSprays,
    primarySluiceRods,
    primaryGantryCrane,
    primaryGantryTrolley,
    lakeIntakeBeacons,
    lakeIntakeValves,
    gorgeBypassWheels,
    gorgeDiffuserFoam,
    gorgeDiffuserJetMesh,
    gorgeDiffuserJetUniforms,
    gorgePipeFlowUniform,
    primaryTurbineFlowUniforms,
    emvPipeFlowUniforms,
    primaryTurbines,
    primaryTurbineRotors,
    primaryTurbineJets,
    primaryTurbineJetUniforms,
    primaryBoilRings,
    primaryWakeFans,
    primaryTurbineCores,
    primaryMistSprites,
    primaryNozzleMistSprites,
    primaryTailraceNappeMeshes,
    primaryPuddleGroup,
    primaryCrimsonSpillMats,
    primaryDischargeLight,
    primaryAlarmBeacon,
    emvHandwheels,
    emvStems,
    emvPipeMeshes,
    emvOutletJets,
    tunnelFloodMesh,
    pipeRuptureGroup,
    clarifierArms,
    pumpCouplings,
    txFireAnchors,
    atvGroup,
    atvWheels,
    rovGroup,
    rovLight,
    aircraftGroup,
    aircraftProps,
    crashDebrisGroup,
    landslideGroup,
    fireClusters,
    underwaterLeaks,
    hologramMaterials,
    nappeUniforms,
  };
}
