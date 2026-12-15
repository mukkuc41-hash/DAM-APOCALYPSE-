import * as THREE from 'three';
import { TextureLibrary, MonitorScreenRenderer } from './textures';
import { createOutboardBoat, createVehicle } from './entities';
import {
  applyRealisticSurfaceWeathering,
  createDamBreakWaveMaterial,
  createFractureLeakJetMaterial,
  createSpillwayNappeMaterial,
  createTurbineBoilRingMaterial,
  createTurbineEjectionMaterial,
  DamBreakWaveUniforms,
  FractureLeakUniforms,
  SurfaceWeatheringUniforms,
  TurbineJetUniforms,
} from './materials';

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
  type:
    | 'valve'
    | 'turbine'
    | 'turret'
    | 'control_panel'
    | 'breach'
    | 'door'
    | 'boat'
    | 'elevator'
    | 'nuke'
    | 'self_destruct'
    | 'spawner'
    | 'fracture';
  targetIndex?: number;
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
  valveDoors: THREE.Mesh[];
  spillwayGateDoors: THREE.Mesh[];
  valveGushGroup: THREE.Group;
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
  craneGroup: THREE.Group;
  craneHook: THREE.Group;
  waterMesh: THREE.Mesh;
  upperWaterMesh: THREE.Mesh;
  damCenterBreakGroup: THREE.Group;
  damCenterWallBox: WallBox;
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
  getLocationName: (x: number, y: number, z: number) => string;
  getGroundHeight: (x: number, y: number, z: number) => number;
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
  const valveDoors: THREE.Mesh[] = [];
  const spillwayGateDoors: THREE.Mesh[] = [];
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
    color: 0xfef08a,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const weatherUniforms: SurfaceWeatheringUniforms = {
    uRainWetness: { value: 0.7 },
    uWaterLineY: { value: 0.0 },
    uUpperWaterY: { value: 58.0 },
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
  // 1. WATER RESERVOIR (DOWNSTREAM + GIANT UPSTREAM) & ALPINE MOUNTAINS
  // =========================================================
  const waterGeo = new THREE.PlaneGeometry(360, 380, 84, 72);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMaterial);
  waterMesh.position.set(-10, 0, 105);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // Giant Upstream Reservoir BEFORE the Dam Wall (Z = -44..-245, dynamically rises Y=54..67)
  const upperWaterGeo = new THREE.PlaneGeometry(250, 215, 56, 48);
  upperWaterGeo.rotateX(-Math.PI / 2);
  const upperWaterMesh = new THREE.Mesh(upperWaterGeo, waterMaterial);
  upperWaterMesh.position.set(-10, 58, -148);
  upperWaterMesh.receiveShadow = true;
  scene.add(upperWaterMesh);

  // Shared Ridged-Multifractal Alpine Canyon Terrain Evaluator (used for terrain, boulders & grounded trees!)
  const ridgedFbm = (x: number, z: number): number => {
    const r1 = 1.0 - Math.abs(Math.sin(x * 0.032 + Math.cos(z * 0.028) * 1.4));
    const r2 = 1.0 - Math.abs(Math.sin(x * 0.078 - z * 0.064 + 1.2));
    const r3 = Math.sin(x * 0.17 + z * 0.14) * 0.5 + 0.5;
    return r1 * r1 * 22.0 + r2 * r2 * 9.5 + r3 * 3.8;
  };

  const getTerrainHeight = (worldX: number, worldZ: number): number => {
    const vx = worldX;
    const vz = worldZ - 20;
    const inDownstreamBasin = vx > -115 && vx < 95 && worldZ > -34 && worldZ < 155;
    const inUpstreamReservoir = vx > -122 && vx < 102 && worldZ < -43 && worldZ > -245;
    const inTunnelAndWatchtower = vx > 34 && vx < 78 && worldZ >= 125 && worldZ <= 275;

    if (inUpstreamReservoir) {
      // Smoothly slope canyon sides into the reservoir instead of a sharp shelf
      const edgeDist = Math.min(vx - -122, 102 - vx, worldZ - -245, -43 - worldZ);
      const bank = THREE.MathUtils.clamp(1.0 - edgeDist / 16.0, 0, 1);
      return 28 + bank * bank * 16;
    }
    if (inDownstreamBasin || inTunnelAndWatchtower) {
      if (inDownstreamBasin && vx > 25 && worldZ > 22 && worldZ < 58) {
        return 1.5;
      }
      return -6;
    }

    const canyonDist = Math.max(0, Math.abs(vx + 10) - 88);
    const sideLift = Math.pow(canyonDist, 1.04) * 0.92;
    const farNorthLift = worldZ < -238 ? Math.pow(-238 - worldZ, 1.03) * 0.98 : 0;
    const ridge = ridgedFbm(vx, vz) - 8.5;
    let h = Math.max(-2.5, sideLift + farNorthLift + ridge * (0.45 + Math.min(1, canyonDist / 45) * 0.65));

    if (worldZ < -40 && worldZ > -242) {
      h = Math.max(38, sideLift + 36 + ridge * 0.62);
    }
    if (vx > 20 && vx < 95 && worldZ > 15 && worldZ < 145) {
      h = Math.min(h, 9.2 + (vx - 55) * 0.19);
    }
    return h;
  };

  // High-Resolution Sculpted Alpine Valley & Snow-Capped Granite Mountain Terrain (144x144)
  const terrainGeo = new THREE.PlaneGeometry(540, 580, 144, 144);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, getTerrainHeight(vx, vz + 20));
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
    } else if (h > 50 && slope < 0.42) {
      const snowBlend = THREE.MathUtils.clamp((h - 50) / 18, 0, 1) * (1.0 - slope * 1.4);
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
  terrainMesh.position.set(0, 0, 20);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // 2 Cascading Northern Mountain Waterfalls feeding the Giant Upstream Reservoir (shader-driven fluid chutes)
  const waterfalls: THREE.Mesh[] = [];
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

    const plungeRing = new THREE.Mesh(
      new THREE.RingGeometry(wWidth * 0.45, wWidth * 1.25, 22),
      new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.54, side: THREE.DoubleSide })
    );
    plungeRing.rotation.x = -Math.PI / 2;
    plungeRing.position.set(wx, 54.6, wz + 8);
    scene.add(plungeRing);
  }

  // =========================================================
  // 2. MONUMENTAL BATTERED ARCH-GRAVITY DAM WALL + PENSTOCKS + INTAKE TOWERS
  // =========================================================
  const damCenterBreakGroup = new THREE.Group();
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
    shape.lineTo(6.0, 70.0);
    shape.lineTo(-6.0, 70.0);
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
        maxY: 70,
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
  buildDamMonolith(106, 57, true);

  // Darkened Wet Concrete Waterline Band along the upstream reservoir face (Z=-44.6..-50.8)
  const wetWaterlineL = new THREE.Mesh(
    new THREE.BoxGeometry(102, 16, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.25, metalness: 0.12 })
  );
  wetWaterlineL.position.set(-79, 56, -45.8);
  const wetWaterlineR = new THREE.Mesh(
    new THREE.BoxGeometry(106, 16, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.25, metalness: 0.12 })
  );
  wetWaterlineR.position.set(57, 56, -45.8);
  const wetWaterlineC = new THREE.Mesh(
    new THREE.BoxGeometry(32, 16, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.25, metalness: 0.12 })
  );
  wetWaterlineC.position.set(-12, 56, -45.8);
  scene.add(wetWaterlineL, wetWaterlineR);
  damCenterBreakGroup.add(wetWaterlineC);

  // 8 Sculpted Sloped Concrete Buttress Ribs (ExtrudeGeometry haunches descending cleanly onto Powerhouse Roof & Wings)
  const buttressShape = new THREE.Shape();
  buttressShape.moveTo(0, 18.6);
  buttressShape.lineTo(8.5, 18.6);
  buttressShape.lineTo(2.4, 69.2);
  buttressShape.lineTo(0, 69.2);
  buttressShape.closePath();
  const buttressGeo = new THREE.ExtrudeGeometry(buttressShape, { depth: 3.6, bevelEnabled: false });
  buttressGeo.translate(0, 0, -1.8);
  buttressGeo.rotateY(-Math.PI / 2);
  buttressGeo.computeVertexNormals();
  const bUvAttr = buttressGeo.attributes.uv;
  for (let u = 0; u < bUvAttr.count; u++) {
    bUvAttr.setXY(u, bUvAttr.getX(u) * 0.14, bUvAttr.getY(u) * 0.14);
  }
  for (const bx of [-92, -68, -44, -18, 8, 34, 62, 86]) {
    const rib = new THREE.Mesh(buttressGeo, damConcreteMat);
    rib.position.set(bx, 0, -32.0);
    rib.castShadow = true;
    rib.receiveShadow = true;
    if (bx > -28 && bx < 4) {
      damCenterBreakGroup.add(rib);
    } else {
      scene.add(rib);
    }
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

  // 6 Upstream Hydro Intake Gate Towers, aligned with the six powerhouse penstocks (Z=-49.5, Y=48..84)
  for (const ix of [-35.5, -27.3, -19.1, -10.9, -2.7, 5.5]) {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(ix, 0, -49.5);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.4, 80, 8), damConcreteMat);
    shaft.position.y = 40;
    shaft.castShadow = true;
    towerGroup.add(shaft);

    // Intake Trash-Rack Grilles below waterline
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 10, 8), darkSteelMat);
    grille.position.y = 58;
    towerGroup.add(grille);

    // Upper Hoist Machinery Cabin
    const deck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.4, 8.6), cleanConcreteMat);
    deck.position.y = 76.5;
    towerGroup.add(deck);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.2, 6.2), cleanConcreteMat);
    cabin.position.y = 79.8;
    towerGroup.add(cabin);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.7, 7.2), darkSteelMat);
    roofCap.position.y = 82.8;
    towerGroup.add(roofCap);

    // Red Aviation Beacon
    const avBulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    avBulb.position.y = 84.5;
    towerGroup.add(avBulb);

    // Access Walkway Bridge connecting Intake Tower back to Dam Crest Road
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.45, 8.2), steelMat);
    bridge.position.set(0, 70.4, 4.8);
    towerGroup.add(bridge);

    scene.add(towerGroup);
  }

  // Yellow Floating Intake Safety Boom across the Giant Upstream Reservoir (Z=-62)
  const boomMat = new THREE.MeshStandardMaterial({ map: tex.buoyStripe, roughness: 0.4 });
  for (let bx = -102; bx <= 82; bx += 6.5) {
    const bMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.2, 10), boomMat);
    bMesh.rotation.z = Math.PI / 2;
    bMesh.position.set(bx, 58.2, -62 + Math.sin((bx + 10) * 0.025) * 4.5);
    scene.add(bMesh);
  }

  // Six inclined steel penstocks feeding the six powerhouse turbine units
  for (const px of [-35.5, -27.3, -19.1, -10.9, -2.7, 5.5]) {
    const penstock = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 29, 18), darkSteelMat);
    penstock.position.set(px, 31.5, -28.2);
    penstock.rotation.x = 0.29;
    penstock.castShadow = true;
    scene.add(penstock);

    for (let k = 0; k < 4; k++) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.22, 8, 18), steelMat);
      const t = (k + 0.5) / 4;
      collar.position.set(px, THREE.MathUtils.lerp(20, 42, t), THREE.MathUtils.lerp(-24.8, -31.4, t));
      collar.rotation.x = Math.PI / 2 + 0.29;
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

  // Yellow double center stripe on Dam Crest Road (Left / Center Break / Right)
  const crestLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (const [spanW, spanX, isCenter] of [
    [101, -79.5, false],
    [32, -12, true],
    [105, 56.5, false],
  ] as Array<[number, number, boolean]>) {
    const l1 = new THREE.Mesh(new THREE.PlaneGeometry(spanW, 0.16), crestLineMat);
    l1.rotation.x = -Math.PI / 2;
    l1.position.set(spanX, 70.31, -37.05);
    const l2 = l1.clone();
    l2.position.set(spanX, 70.31, -37.35);
    if (isCenter) damCenterBreakGroup.add(l1, l2);
    else scene.add(l1, l2);
  }

  // Concrete Parapets & Steel Highway Guardrails along Dam Crest Road (Split cleanly at Center Span)
  for (const zPos of [-32.2, -42.2]) {
    addBox(102, 1.35, 0.65, -79, 70.85, zPos, cleanConcreteMat, true, false);
    addBreakBox(32, 1.35, 0.65, -12, 70.85, zPos, cleanConcreteMat, false);
    addBox(106, 1.35, 0.65, 57, 70.85, zPos, cleanConcreteMat, true, false);

    addBox(102, 0.28, 0.18, -79, 71.65, zPos, steelMat, false, false);
    addBreakBox(32, 0.28, 0.18, -12, 71.65, zPos, steelMat, false);
    addBox(106, 0.28, 0.18, 57, 71.65, zPos, steelMat, false, false);
  }
  floors.push({ minX: -125, maxX: 105, minZ: -42, maxZ: -32, y: 70.2, name: 'Dam Crest' });

  // Walkable futuristic skybridge spanning the split primary/secondary crest sections.
  // It belongs to the center break group, so it collapses with the failed center span and is rebuilt afterward.
  const crestSkybridge = new THREE.Group();
  const skyDeckMat = new THREE.MeshStandardMaterial({ color: 0x263747, metalness: 0.82, roughness: 0.24 });
  const skyGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const skyDeck = new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.55, 5.4), skyDeckMat);
  skyDeck.position.set(-12, 71.65, -37.2);
  skyDeck.castShadow = true;
  skyDeck.receiveShadow = true;
  crestSkybridge.add(skyDeck);
  for (const sideZ of [-2.55, 2.55]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(32.0, 1.35, 0.16), steelMat);
    rail.position.set(-12, 72.55, -37.2 + sideZ);
    crestSkybridge.add(rail);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(31.5, 0.07, 0.08), skyGlowMat);
    glow.position.set(-12, 72.0, -37.2 + sideZ * 0.92);
    crestSkybridge.add(glow);
  }
  for (let i = 0; i < 9; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 5.6), darkSteelMat);
    rib.position.set(-27.2 + i * 3.8, 72.25, -37.2);
    crestSkybridge.add(rib);
  }
  damCenterBreakGroup.add(crestSkybridge);
  floors.push({ minX: -28, maxX: 4, minZ: -40.0, maxZ: -34.4, y: 71.93, name: 'Primary–Secondary Dam Skybridge' });

  // 14 Twin-Arm Highway Floodlights across Dam Crest Road (zero extra PointLights; uses glow sprites!)
  const crestLampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let lx = -114; lx <= 94; lx += 16) {
    const lampParent = lx > -28 && lx < 4 ? damCenterBreakGroup : scene;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 6.2, 8), darkSteelMat);
    pole.position.set(lx, 73.3, -32.6);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.2), darkSteelMat);
    arm.position.set(lx, 76.2, -33.5);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.45), crestLampBulbMat);
    lamp.position.set(lx, 76.1, -34.4);
    const halo = new THREE.Sprite(lampGlowMat);
    halo.scale.set(5.4, 5.4, 1);
    halo.position.set(lx, 75.7, -34.4);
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
    for (const bx of [-1.4, 0, 1.4]) {
      const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.2, 8), cleanConcreteMat);
      bushing.position.set(bx, 5.4, tz);
      transformerBank.add(bushing);
    }
  }
  scene.add(transformerBank);

  const pylonCoords: Array<[number, number, number]> = [
    [76, 8.0, -23],
    [94, 24.0, -18],
    [116, 40.0, -10],
  ];
  for (let p = 0; p < pylonCoords.length; p++) {
    const [px, py, pz] = pylonCoords[p];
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

  // Distant Across-the-Lake Water Discharge Unit #1 & #2 (West side so Tunnel stays clear at X=56!)
  addBox(36, 14, 10, -22, 7, 148, damConcreteMat, false, false);
  for (const dx of [-34, -28, -22, -16, -10]) {
    const dRing = new THREE.Mesh(new THREE.CircleGeometry(2.2, 16), new THREE.MeshBasicMaterial({ color: 0x090d16 }));
    dRing.position.set(dx, 5.5, 142.8);
    dRing.rotation.y = Math.PI;
    scene.add(dRing);
  }

  // =========================================================
  // 2B. MOUNTAIN EVACUATION TUNNEL (X=56, Z=148..208) & GIANT WATCHTOWER FORTRESS (X=56, Z=238)
  // =========================================================
  const tunnelRock = new THREE.Mesh(new THREE.BoxGeometry(58, 36, 62), terrainMat);
  tunnelRock.position.set(56, 30, 178);
  scene.add(tunnelRock);
  // Hollow Concrete Tunnel Walls, Roof & Tapered Arched Portal Collar
  addBox(3.0, 14, 62, 45.5, 7, 178, damConcreteMat, true);
  addBox(3.0, 14, 62, 66.5, 7, 178, damConcreteMat, true);
  addBox(24, 3.2, 62, 56, 15.2, 178, damConcreteMat, false);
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

  // GIANT SAFE WATCHTOWER FORTRESS AT TUNNEL EXIT (X=56, Z=238, Observation Deck Y=34.4)
  addBox(18, 2.2, 14, 56, 0.9, 224, cleanConcreteMat, false);
  floors.push({ minX: 47, maxX: 65, minZ: 217, maxZ: 231, y: 2.0, name: 'Watchtower Pier' });
  for (const [lx, lz] of [[47, 230], [65, 230], [47, 246], [65, 246]]) {
    const caisson = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 2.25, 34.4, 8), damConcreteMat);
    caisson.position.set(lx, 17.2, lz);
    caisson.castShadow = true;
    scene.add(caisson);
    walls.push({ minX: lx - 1.4, maxX: lx + 1.4, minY: 0, maxY: 34.4, minZ: lz - 1.4, maxZ: lz + 1.4 });
  }
  // Red Steel Cross-Bracing Diagrid Trusses on Giant Watchtower
  for (const ty of [9, 19, 29]) {
    addBox(18, 0.75, 0.75, 56, ty, 230, redTrussMat, false, false);
    addBox(18, 0.75, 0.75, 56, ty, 246, redTrussMat, false, false);
    addBox(0.75, 0.75, 16, 47, ty, 238, redTrussMat, false, false);
    addBox(0.75, 0.75, 16, 65, ty, 238, redTrussMat, false, false);
  }
  // Main Walkable Observation Deck at Y=34.4 (faces Dam at -Z) with Glass Safety Windscreens
  addBox(24, 1.4, 24, 56, 33.7, 238, cleanConcreteMat, false);
  floors.push({ minX: 44, maxX: 68, minZ: 226, maxZ: 250, y: 34.4, name: 'Giant Safe Watchtower' });
  addBox(24, 1.25, 0.25, 56, 35.0, 226.2, glassMat, true, false);
  addBox(24, 1.25, 0.25, 56, 35.0, 249.8, glassMat, true, false);
  addBox(0.25, 1.25, 24, 44.2, 35.0, 238, glassMat, true, false);
  addBox(0.25, 1.25, 24, 67.8, 35.0, 238, glassMat, true, false);
  addBox(24, 0.14, 0.24, 56, 35.7, 226.2, steelMat, false, false);
  addBox(24, 0.14, 0.24, 56, 35.7, 249.8, steelMat, false, false);
  // Upper Watchtower Control Cabin, Helipad Roof, Searchlight Cones & Rotating Radar Dish
  addBox(10.5, 6.5, 8.5, 56, 37.6, 244, cleanConcreteMat, true);
  addBox(13, 1.0, 11, 56, 41.3, 244, darkSteelMat, false);
  const helipadRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.1, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  helipadRing.rotation.x = -Math.PI / 2;
  helipadRing.position.set(56, 41.85, 244);
  scene.add(helipadRing);

  const radarDish = new THREE.Group();
  radarDish.position.set(56, 42.4, 244);
  const rMast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.2, 8), steelMat);
  rMast.position.y = 1.1;
  const rArc = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.4, 0.9, 12, 1, true, 0, Math.PI), steelMat);
  rArc.position.set(0, 2.2, 0.3);
  rArc.rotation.x = 0.6;
  radarDish.add(rMast, rArc);
  scene.add(radarDish);

  const watchBeacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 12), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  watchBeacon.position.set(56, 45.8, 244);
  scene.add(watchBeacon);
  const wtSignTex = tex.createSignTexture(['SAFE WATCHTOWER', 'SURVIVOR FORTRESS'], {
    bg: '#064e3b',
    fg: '#a7f3d0',
    fontSize: 36,
    width: 512,
    height: 128,
  });
  const wtSign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({ map: wtSignTex }));
  wtSign.position.set(56, 39.5, 229.6);
  wtSign.rotation.y = Math.PI;
  scene.add(wtSign);

  // Stenciled "INDESTRUCTIBLE DAM POWERPLANT" giant wall decal (breaks away with center dam span!)
  const damTitleTex = tex.createSignTexture(['INDESTRUCTIBLE', 'DAM POWERPLANT'], {
    transparentBg: true,
    fg: '#1f2328',
    fontSize: 54,
    width: 1024,
    height: 320,
  });
  const damTitlePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 14),
    new THREE.MeshStandardMaterial({ map: damTitleTex, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  damTitlePlane.position.set(-15, 51, -30.7);
  damTitlePlane.rotation.x = -Math.atan2(2.2, 46);
  damCenterBreakGroup.add(damTitlePlane);

  // Intact concrete remains dry. Visible crack/leak visuals are created only by active structural fractures.
  const damCracks: THREE.Mesh[] = [];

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
  // 3. FOUR-BAY TURBINE POWERHOUSE & WALKABLE INTERIORS (Y=8..18)
  // =========================================================
  // Lower concrete foundation piers + sculpted arch ribs framing four discharge vaults
  // Piers strictly centered on bay boundaries (-40, -30, -20, -10, 0, +10) so all 5 turbine bays (-35,-25,-15,-5,+5) are dead-center!
  addBox(56, 8, 17, -15, 4, -24.5, damConcreteMat, false);
  for (const px of [-41.5, -28.5, -15.5, -2.5, 10.5]) {
    addBox(2.6, 7.6, 8.5, px, 3.8, -11.5, damConcreteMat, false);
  }
  const archGlowMat = new THREE.MeshBasicMaterial({ color: 0xbef264 });
  for (let i = 0; i < 6; i++) {
    const ax = [-35.5, -27.3, -19.1, -10.9, -2.7, 5.5][i];
    const archBack = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.4), archGlowMat);
    archBack.position.set(ax, 2.2, -15.6);
    scene.add(archBack);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.8, 8.2), damConcreteMat);
    archTop.position.set(ax, 6.0, -11.6);
    scene.add(archTop);
    const archRib = new THREE.Mesh(new THREE.TorusGeometry(3.7, 0.68, 10, 20, Math.PI), damConcreteMat);
    archRib.position.set(ax, 2.4, -7.6);
    scene.add(archRib);
    // Centered recessed steel draft-tube discharge nozzle collar & concrete sill channel inside arch center
    const nozzleCollar = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.2, 10, 22), darkSteelMat);
    nozzleCollar.position.set(ax, 2.44, -8.85);
    scene.add(nozzleCollar);
    const dischargeThroat = new THREE.Mesh(
      new THREE.CircleGeometry(1.06, 20),
      new THREE.MeshBasicMaterial({ color: 0x041224 })
    );
    dischargeThroat.position.set(ax, 2.44, -8.9);
    scene.add(dischargeThroat);
  }
  // Main Interior Floor at Y=8 (X:-42..12, Z:-32..-8)
  addBox(54, 0.8, 24, -15, 7.6, -20, floorTileMat, false);
  floors.push({ minX: -42, maxX: 12, minZ: -32, maxZ: -8, y: 8.0, name: 'Powerhouse Interior' });

  // Powerhouse Roof at Y=18 (X:-42..12, Z:-32..-8)
  addBox(56, 1.2, 26, -15, 18.0, -20, damConcreteMat, false);
  floors.push({ minX: -43, maxX: 13, minZ: -33, maxZ: -7, y: 18.6, name: 'Powerhouse Roof' });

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

  // Exterior Roof Parapet Rim
  addBox(56, 1.0, 0.6, -15, 19.1, -7.2, cleanConcreteMat, false);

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

  // Underwater Yellow-Green Spillway Discharge Glow Bar
  const dischargeLight = new THREE.PointLight(0xa3e635, 18, 42, 1.4);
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

  // Instanced flange bolts across all six turbine rings (6 * 16 = 96 bolts in 1 draw call)
  const boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.25, 6);
  boltGeo.rotateX(Math.PI / 2);
  const boltInst = new THREE.InstancedMesh(boltGeo, steelMat, 96);
  const boltDummy = new THREE.Object3D();
  let boltIdx = 0;

  // Six giant sculpted turbine housings on the front facade
  for (let i = 0; i < 6; i++) {
    const turbineNum = 6 - i;
    const tx = [-35.5, -27.3, -19.1, -10.9, -2.7, 5.5][i];
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 7.6, -5.8);

    // Chamfered Concrete Turbine Shroud
    const shroud = new THREE.Mesh(shroudGeo, damConcreteMat);
    shroud.castShadow = true;
    shroud.receiveShadow = true;
    tGroup.add(shroud);

    // Brushed Titanium & Dark Steel Flange Intake Ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.28, 10, 28), darkSteelMat);
    ring.position.z = 2.28;
    tGroup.add(ring);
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

    const cavity = new THREE.Mesh(
      new THREE.CircleGeometry(1.94, 24),
      new THREE.MeshBasicMaterial({ color: 0x05080f })
    );
    cavity.position.z = 2.52;
    tGroup.add(cavity);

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

  // Centered Animated GPU Hydraulic Water Ejection Streams + Tailrace Boil Rings (centered in each of the six bays)
  const turbineJets: THREE.Group[] = [];
  const turbineJetUniforms: TurbineJetUniforms[][] = [];
  const outerJetGeo = new THREE.CylinderGeometry(1.78, 1.04, 11.4, 18, 1, true);
  const innerJetGeo = new THREE.CylinderGeometry(0.96, 0.56, 11.2, 14, 1, true);
  const boilRingGeo = new THREE.PlaneGeometry(7.2, 7.2);
  boilRingGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < 6; i++) {
    const tx = [-35.5, -27.3, -19.1, -10.9, -2.7, 5.5][i];
    const jetGroup = new THREE.Group();
    // Anchor strictly at turbine bay horizontal center tx!
    jetGroup.position.set(tx, 0, 0);

    const outer = createTurbineEjectionMaterial(0.0);
    const inner = createTurbineEjectionMaterial(0.45);
    const boil = createTurbineBoilRingMaterial();

    // Right-handed X rotation by (PI/2 + 0.21): points +Y (vUv.y=1, radius 1.78) forward (+Z) & downward (-Y) into water
    // Center (0, 1.25, -3.2) -> upstream nozzle mouth at (0, 2.44, -8.77), downstream water plunge at (0, 0.06, +2.37)
    const outerJet = new THREE.Mesh(outerJetGeo, outer.material);
    outerJet.rotation.x = Math.PI / 2 + 0.21;
    outerJet.position.set(0, 1.25, -3.2);
    outerJet.renderOrder = 2;

    const innerJet = new THREE.Mesh(innerJetGeo, inner.material);
    innerJet.rotation.x = Math.PI / 2 + 0.21;
    innerJet.position.set(0, 1.25, -3.2);
    innerJet.renderOrder = 3;

    const boilRing = new THREE.Mesh(boilRingGeo, boil.material);
    boilRing.position.set(0, 0.09, 2.35);
    boilRing.renderOrder = 2;

    jetGroup.add(outerJet, innerJet, boilRing);
    scene.add(jetGroup);

    turbineJets.push(jetGroup);
    turbineJetUniforms.push([outer.uniforms, inner.uniforms, boil.uniforms]);
  }

  // =========================================================
  // 3B. IRON NET CATWALK PLATFORM, CANTILEVER BRACKETS & DOCK ACCESS RAMP
  // =========================================================
  // Main iron-net steel grating platform beneath the six turbine bays (X:-44..13, Z:-4.2..-0.4, Y=2.35)
  const mainNetMesh = new THREE.Mesh(new THREE.PlaneGeometry(57, 3.8), ironGrateMat);
  mainNetMesh.rotation.x = -Math.PI / 2;
  mainNetMesh.position.set(-15.5, 2.35, -2.3);
  mainNetMesh.receiveShadow = true;
  scene.add(mainNetMesh);
  floors.push({ minX: -44, maxX: 13, minZ: -4.2, maxZ: -0.4, y: 2.35, name: 'Iron Net Catwalk' });

  // West Iron Net Catwalk Extension toward Boat Dock Descent Ramp (X:-61.2..-44, Z:-4.2..-1.0, Y=2.35)
  const westNetMesh = new THREE.Mesh(new THREE.PlaneGeometry(17.2, 3.2), ironGrateMat);
  westNetMesh.rotation.x = -Math.PI / 2;
  westNetMesh.position.set(-52.6, 2.35, -2.6);
  scene.add(westNetMesh);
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

  // Rusted Iron Support Struts, Diagonal Cantilever Brackets & Safety Handrails along the Iron Net Platform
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

  // =========================================================
  // 4. INTERIOR ROOMS: SPINE CORRIDOR, MAIN CONTROL & PIPE HALL
  // =========================================================
  const vaultDoorLeafMat = new THREE.MeshStandardMaterial({
    map: tex.vaultDoorTex,
    roughness: 0.42,
    metalness: 0.65,
  });
  const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.45 });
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

    const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.0, 0.9), doorFrameMat);
    leftJamb.position.set(-2.1, 2.5, 0);
    const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.0, 0.9), doorFrameMat);
    rightJamb.position.set(2.1, 2.5, 0);
    const header = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.3, 0.9), doorFrameMat);
    header.position.set(0, 5.5, 0);
    frameGroup.add(leftJamb, rightJamb, header);

    if (overheadLines) {
      const hTex = tex.createSignTexture(overheadLines, {
        bg: '#475569',
        fg: '#f8fafc',
        fontSize: 44,
        width: 512,
        height: 160,
      });
      const hSign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.1), new THREE.MeshBasicMaterial({ map: hTex }));
      hSign.position.set(0, 5.5, 0.47);
      const hSignBack = hSign.clone();
      hSignBack.rotation.y = Math.PI;
      hSignBack.position.z = -0.47;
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
    const leafMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.9, 0.35), vaultDoorLeafMat);
    leafMesh.position.set(0, 2.45, 0);
    leafMesh.castShadow = true;
    leafGroup.add(leafMesh);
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
    });

    interactives.push({
      id,
      label,
      actionText: `Open / Close ${label}`,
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
    const rPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.4), redLaneMat);
    rPlane.rotation.x = -Math.PI / 2;
    rPlane.rotation.z = Math.PI / 2;
    rPlane.position.set(lx, 8.03, -15.4);
    scene.add(rPlane);

    const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.4), greenLaneMat);
    gPlane.rotation.x = -Math.PI / 2;
    gPlane.rotation.z = Math.PI / 2;
    gPlane.position.set(lx, 8.03, -12.6);
    scene.add(gPlane);

    const grate = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.0), grateMat);
    grate.rotation.x = -Math.PI / 2;
    grate.position.set(lx, 8.01, -14.0);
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

  interactives.push({
    id: 'nuke_console',
    label: 'NUKE ALL PLAYERS Console',
    actionText: 'Trigger Strategic Defense Strike (1×)',
    type: 'nuke',
    position: new THREE.Vector3(-14.5, 8.0, -24.0),
    radius: 3.8,
  });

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
  addNorthPlaque(tex.clickToggleTex, -24.5, 9.5, -30.55, 2.6, 1.3, -0.45);
  addNorthPlaque(tex.selfDestructTex, -15.2, 9.55, -30.55, 2.6, 1.35, -0.45);

  const greenToggleBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.22, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 1.4 })
  );
  greenToggleBtn.position.set(-24.5, 9.22, -30.2);
  scene.add(greenToggleBtn);

  const selfDestructDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 1.6 })
  );
  selfDestructDome.position.set(-15.2, 9.22, -30.15);
  scene.add(selfDestructDome);

  interactives.push({
    id: 'control_valves',
    label: 'Click to Toggle Release Valves',
    actionText: 'Toggle Emergency Release Valves',
    type: 'control_panel',
    position: new THREE.Vector3(-24.5, 8.0, -29.6),
    radius: 4.2,
  });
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
  makeMonitor(monitors.valveScreenTex, 4.8, 3.2, -11.8, 13.8, -31.0, -0.2);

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

  // ---- GENERATOR ORANGE PIPE HALL (X:-7.5..11.5, Z:-31.5..-20.5) — Screenshot 183153 & 183214 ----
  // Concrete pit trench walls around the giant orange pipes + walkway jersey divider + railing
  addBox(17.5, 0.8, 0.5, 2.0, 8.4, -23.6, cleanConcreteMat, true, false); // Concrete jersey wall
  for (let rx = -6; rx <= 10; rx += 3.2) {
    addBox(0.1, 0.9, 0.1, rx, 9.2, -23.6, steelMat, false, false);
  }
  addBox(17.5, 0.08, 0.08, 2.0, 9.6, -23.6, steelMat, false, false); // Safety handrail

  for (const pz of [-27.4, -25.1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 16.5, 16), orangePipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(1.8, 7.95, pz);
    scene.add(pipe);
    for (let fx = -5; fx <= 8.5; fx += 3.2) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.28, 16), steelMat);
      flange.rotation.z = Math.PI / 2;
      flange.position.set(fx, 7.95, pz);
      scene.add(flange);
    }
  }

  // Red 4-Post Lattice Gantry Crane + Grey Overhead Gantry Beams (Screenshot 183153)
  for (const gx of [-6.2, 9.8]) {
    for (const gz of [-29.6, -23.0]) {
      addBox(0.55, 8.2, 0.55, gx, 12.1, gz, redTrussMat, false, false);
    }
    addBox(0.45, 0.55, 7.2, gx, 16.1, -26.3, cleanConcreteMat, false, false);
  }
  addBox(16.6, 0.55, 0.55, 1.8, 16.1, -29.6, cleanConcreteMat, false, false);
  addBox(16.6, 0.55, 0.55, 1.8, 16.1, -23.0, cleanConcreteMat, false, false);

  // Giant Grey Horizontal Pressure Tank / Boiler + Industrial Console + Fire Point Sign (Screenshot 183214)
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 6.4, 18), cleanConcreteMat);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(7.6, 10.1, -29.4);
  scene.add(boiler);
  addBox(4.4, 1.15, 1.2, 7.2, 8.58, -26.4, consoleBaseMat, true, false);
  const pipeLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.55, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xef4444 })
  );
  pipeLever.position.set(6.8, 9.4, -26.2);
  pipeLever.rotation.z = -0.3;
  scene.add(pipeLever);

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

  // Sloped Concrete Dam Buttress tucked cleanly North of the Atrium-Spine Concourse
  const buttress = new THREE.Mesh(new THREE.BoxGeometry(5.2, 15.5, 10.5), damConcreteMat);
  buttress.position.set(-43.8, 15.0, -25.8);
  buttress.rotation.z = -0.24;
  scene.add(buttress);
  addWallSign(['TUPLETOP DAM', 'JOIN THE CREW'], -46.2, 16.8, -25.8, -Math.PI / 2, 5.4, 2.1, '#94a3b8', '#0f172a');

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
  addBox(1.8, 14, 1.2, -60.2, 15, -28.4, brickMat, true, false);
  addBox(1.8, 14, 1.2, -53.5, 15, -28.4, cleanConcreteMat, true, false);
  addBox(2.2, 14, 1.2, -46.8, 15, -28.4, brickMat, true, false);
  addBox(15.2, 7.6, 1.2, -53.5, 18.2, -28.4, cleanConcreteMat, false, false);
  addSpecialDoor('door_break_1', 'Break Room Door', -56.8, 8.0, -28.4, 'x', true, ['BREAK ROOM']);
  addSpecialDoor('door_cafeteria', 'Cafeteria Vault Door', -50.2, 8.0, -28.4, 'x', true, ['CAFETERIA'], 'coffee');

  // Break Room & Cafeteria Lounge Interior behind the twin Alcove Doors (X:-60.5..-45.5, Z:-31.8..-28.4)
  addBox(6.0, 0.8, 1.5, -56.5, 8.4, -30.7, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }), true, false);
  addBox(3.6, 0.85, 1.3, -49.6, 8.42, -30.7, woodMat, true, false);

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

  // Compact Atrium Reception & Security Directory Kiosk tucked cleanly beside the West Curtain Wall
  addBox(3.4, 1.05, 1.1, -63.0, 8.52, -11.4, consoleBaseMat, true, false);
  addWallSign(['DAM FACILITY HUB', 'MAIN HALL'], -63.0, 10.2, -11.4, 0, 3.0, 1.1, '#0f172a', '#e2e8f0');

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

  // ---- WATER DRAIN - ΔP RECESSED 3-BAY SPILLWAY GATEHOUSE & IRON NET GATES (SCREENSHOT 3) ----
  // Concrete piers framing 3 recessed spillway bays (X:-102..-68, Z:-9..-2)
  addBox(36, 3.5, 7, -85, 12.2, -5.5, damConcreteMat, true); // Overhead bridge beam
  addBox(36, 14, 1.5, -85, 7, -9.2, damConcreteMat, true);  // Rear dark back wall
  for (const px of [-102, -91, -79, -68]) {
    addBox(2.4, 13.5, 7, px, 6.75, -5.5, damConcreteMat, true);
  }
  // 3 Massive Iron Net Steel Grating Floodgates inside the ΔP Spillway Bays
  for (const gx of [-96.5, -85, -73.5]) {
    const netGate = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 9.6), ironGrateMat);
    netGate.position.set(gx, 5.2, -5.0);
    netGate.userData.closedY = 5.2;
    netGate.userData.openY = 14.0;
    netGate.castShadow = true;
    netGate.receiveShadow = true;
    scene.add(netGate);
    spillwayGateDoors.push(netGate);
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

  // Dock Platform & 3 Outboard Boats + 5 Independent Evacuation Rescue Boats
  addBox(24, 1.4, 5.5, -56, 0.7, 3.5, cleanConcreteMat, false);
  floors.push({ minX: -68, maxX: -44, minZ: 0.8, maxZ: 6.2, y: 1.4, name: 'Boat Dock' });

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
  for (let e = 0; e < 5; e++) {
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
  // Carve clean Yard Ramp trench at X:-72..-68, Z:-31.8..-24.8 so ramp descends unobstructed into Grand Atrium!
  addBox(38, 12, 26, -91, 6, -21, damConcreteMat, false);
  addBox(4, 12, 16.8, -70, 6, -16.4, damConcreteMat, false);
  addBox(4, 12, 2.2, -70, 6, -32.9, damConcreteMat, false);
  addBox(4, 8, 7.0, -70, 4, -28.3, damConcreteMat, false);
  floors.push({ minX: -110, maxX: -68, minZ: -34, maxZ: -8, y: 12.0, name: 'Crane Yard' });
  ramps.push({ minX: -72, maxX: -64, minZ: -31.8, maxZ: -24.8, axis: 'x', startY: 12.0, endY: 8.0, name: 'Yard Ramp' });

  // Blue Shipping Containers
  const containerMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55, metalness: 0.4 });
  addBox(6.4, 2.9, 2.6, -77, 13.45, -13, containerMat, true);
  addBox(6.4, 2.9, 2.6, -77, 13.45, -16, containerMat, true);
  addBox(6.4, 2.9, 2.6, -77, 16.35, -14.5, containerMat, true);

  // Far-Left Curved Steel Arch Quonset Hangar Tunnel (Screenshot 5)
  const leftQuonset = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 8.5, 22, 18, 1, false, 0, Math.PI),
    steelMat
  );
  leftQuonset.rotation.z = Math.PI / 2;
  leftQuonset.position.set(-88, 12.0, -18);
  scene.add(leftQuonset);
  const quonsetCrimsonGlow = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 16, 0, Math.PI),
    makeCrimsonSpillMat(0.32)
  );
  quonsetCrimsonGlow.position.set(-88, 12.2, -6.9);
  scene.add(quonsetCrimsonGlow);

  // Foreground Left Security Watchtower (Screenshot 5)
  addBox(6.5, 18, 6.5, -82, 9, 16, damConcreteMat, true);
  addBox(7.8, 3.6, 7.8, -82, 19.8, 16, darkSteelMat, true);
  addBox(7.4, 2.4, 7.4, -82, 19.6, 16, glassMat, false, false);
  const leftWtBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  leftWtBeacon.position.set(-82, 22.2, 16);
  scene.add(leftWtBeacon);

  // Left Canyon Steel Truss Power Pylons (Screenshot 4)
  const leftPylons: Array<[number, number, number]> = [
    [-76, 18, -22],
    [-106, 46, -12],
    [-136, 62, 6],
  ];
  for (let p = 0; p < leftPylons.length; p++) {
    const [px, py, pz] = leftPylons[p];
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

  // Yellow Lattice Tower Crane
  const craneGroup = new THREE.Group();
  craneGroup.position.set(-88, 12.0, -21);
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
  // Main Concrete Plaza (X:12..82, Z:-32..14, Y=8.0)
  addBox(70, 8, 46, 47, 4, -9, damConcreteMat, false);
  floors.push({ minX: 12, maxX: 82, minZ: -32, maxZ: 14, y: 8.0, name: 'Main Entrance Plaza' });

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

  // ---- GARAGE UNIT-01 BUILDING (X:16.8..31.2, Z:-25.0..-13.5, Y:8.0..15.6) — Open 4.6m Courtyard outside East Exit ----
  addBox(14.4, 7.6, 11.5, 24.0, 11.8, -19.25, cleanConcreteMat, true);
  floors.push({ minX: 16.8, maxX: 31.4, minZ: -25.2, maxZ: -13.2, y: 15.6, name: 'Garage Unit-01 Roof' });

  // Twin Recessed Grey Bay Doors + "GARAGE UNIT-01" Header Signs + Red Wall Beacons + Additive Crimson Glow Pools
  for (const gx of [20.4, 27.6]) {
    addBox(5.0, 4.9, 0.35, gx, 10.45, -13.42, darkSteelMat, false);
    addBox(4.2, 4.5, 0.45, gx, 10.25, -13.38, steelMat, false);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 14), cleanConcreteMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(gx, 10.25, -13.12);
    scene.add(handle);

    const gSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 1.15),
      new THREE.MeshBasicMaterial({ map: tex.garageUnitTex })
    );
    gSign.position.set(gx, 13.7, -13.42);
    scene.add(gSign);

    // Crimson spill plane on bay door & apron
    const bayCrimson = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.2), makeCrimsonSpillMat(0.28));
    bayCrimson.position.set(gx, 10.6, -13.05);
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

  // Sloped Concrete Ramp hugging East Side of Garage Unit-01 (X:31.4..36.0, Z:-25.2..-11.5, Y:8.0->15.6) -> flush with East Control Deck!
  const garageRampMesh = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 15.6), cleanConcreteMat);
  garageRampMesh.position.set(33.7, 11.55, -18.35);
  garageRampMesh.rotation.x = Math.atan2(7.6, 13.7);
  scene.add(garageRampMesh);
  ramps.push({
    minX: 31.4,
    maxX: 36.0,
    minZ: -25.2,
    maxZ: -11.5,
    axis: 'z',
    startY: 15.6,
    endY: 8.0,
    name: 'Garage Roof Ramp',
  });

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

  // East Upper Control Deck & Plaza Elevator House ("IN CASE OF EVACUATION: GO HERE!" + "INDESTRUCTIBLE DAM POWERPLANT")
  addBox(16, 1.2, 13, 44, 15.4, -18, cleanConcreteMat, false);
  floors.push({ minX: 36, maxX: 52, minZ: -24.5, maxZ: -11.5, y: 16.0, name: 'East Control Deck' });
  addBox(12, 5.4, 9.5, 44, 18.7, -18.5, cleanConcreteMat, true);
  addBox(11.6, 2.4, 0.25, 44, 19.0, -13.7, glassMat, false, false);
  addBox(16, 0.14, 0.18, 44, 17.0, -11.6, redTrussMat, false, false); // Red safety railing along deck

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

  // Security Checkpoint Booth + Red/White Boom Barrier across Bridge Entrance (Screenshot 3)
  addBox(6.4, 5.6, 6.4, 42.5, 10.8, 3.5, cleanConcreteMat, true);
  addBox(5.2, 1.8, 0.25, 42.5, 11.8, 0.25, glassMat, false, false);
  const cpLouver = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 2.2), new THREE.MeshStandardMaterial({ map: tex.louverVent, roughness: 0.45, metalness: 0.6 }));
  cpLouver.position.set(42.5, 14.2, 3.5);
  scene.add(cpLouver);
  addWallSign(['SECURITY', 'CHECKPOINT'], 39.2, 11.2, 3.5, -Math.PI / 2, 4.2, 1.8, '#1e293b', '#f8fafc');

  // Red & White Striped Traffic Boom Gate across Main Bridge Entrance (Z=12)
  addBox(0.9, 1.4, 0.9, 36.2, 8.7, 12.0, darkSteelMat, true);
  const boomArm = new THREE.Mesh(
    new THREE.BoxGeometry(13.8, 0.26, 0.24),
    new THREE.MeshStandardMaterial({ map: tex.redBoomStripe, roughness: 0.4 })
  );
  boomArm.position.set(29.0, 9.25, 12.0);
  scene.add(boomArm);

  // Angled White Parking Stall Stripes + Spawner Pads & Vehicles (Humvee Spawner, ATV Spawner, Engineer Van)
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

  const plazaATV = createVehicle('atv');
  plazaATV.position.set(17.5, 8.0, 2.0);
  plazaATV.rotation.y = -Math.PI * 0.22;
  scene.add(plazaATV);

  const engineerVan = createVehicle('van');
  engineerVan.position.set(22.5, 8.0, -3.8);
  engineerVan.rotation.y = 0.24;
  scene.add(engineerVan);

  // Sandbags & Concrete Jersey Barriers
  addBox(4.2, 1.6, 0.6, 20, 8.8, 10.5, cleanConcreteMat, true);
  addBox(3.5, 1.1, 1.2, 24.5, 8.55, 10.5, sandbagMat, true);

  // The former canyon footbridge was placed at Y=15.2 inside the reservoir/tailwater volume.
  // It is intentionally removed; the replacement crest skybridge is built at the dam's real crest elevation.

  // Main Asphalt Approach Road & Bridge (X:22..36, Z:14..168) -> leads into Oil Inc Outpost
  addBox(14, 1.4, 154, 29, 7.3, 91.0, roadMat, false);
  floors.push({ minX: 22, maxX: 36, minZ: 14, maxZ: 168, y: 8.0, name: 'Main Bridge Road' });
  addBox(0.5, 1.2, 114, 22.2, 8.6, 71.0, steelMat, true);
  addBox(0.5, 1.2, 114, 35.8, 8.6, 71.0, steelMat, true);

  // Streetlamps along Plaza & Bridge
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.8 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (const [lx, lz] of [[21, 18], [37, 18], [21, 46], [37, 46], [26, -12], [39, -11]]) {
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

  // ---- FAR-ROAD SPECIAL UNIT BASE OF OIL INC. OUTPOST (X:29, Z:132..168, Y=8.0) — Screenshot 7 ----
  addBox(42, 8.0, 40, 29, 4.0, 148, damConcreteMat, false);
  floors.push({ minX: 8, maxX: 50, minZ: 128, maxZ: 168, y: 8.0, name: 'Oil Inc. Outpost' });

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

  // Oil Inc Guard Tower, Boom Barriers, Oil Drums, Tank & Raider Humvee
  addBox(4.2, 14, 4.2, 13.5, 15.0, 140, darkSteelMat, true);
  addBox(5.2, 2.8, 5.2, 13.5, 22.8, 140, cleanConcreteMat, true);
  for (const bx of [21.5, 36.5]) {
    const oBoom = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.25, 0.24), new THREE.MeshStandardMaterial({ map: tex.redBoomStripe }));
    oBoom.position.set(bx, 9.2, 133);
    scene.add(oBoom);
  }
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.65 });
  for (const [dx, dz] of [[18, 143], [19.2, 143.5], [18.4, 144.6], [39, 143], [40.2, 144]]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.35, 10), drumMat);
    drum.position.set(dx, 8.68, dz);
    scene.add(drum);
  }
  const oilTank = createVehicle('tank');
  oilTank.position.set(37.5, 8.0, 138.5);
  oilTank.rotation.y = Math.PI * 0.92;
  scene.add(oilTank);
  const oilHumvee = createVehicle('humvee');
  oilHumvee.position.set(20.5, 8.0, 138.5);
  oilHumvee.rotation.y = Math.PI * 1.08;
  scene.add(oilHumvee);
  makeSpawnerPad(37.5, 134.5, 'Tank Spawner', '#f97316', 'tank');
  makeSpawnerPad(20.5, 134.5, 'Raider Humvee', '#ef4444', 'oil_humvee');

  // Instanced Olive Grass Tufts bordering the Oil Inc Outpost (zero draw-call cost)
  const grassGeo = new THREE.ConeGeometry(0.32, 0.85, 5);
  grassGeo.translate(0, 0.42, 0);
  const grassInst = new THREE.InstancedMesh(grassGeo, new THREE.MeshStandardMaterial({ color: 0x4d6b2a, roughness: 0.9 }), 48);
  const gDummy = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    const gx = 9.5 + ((i * 7.3) % 39);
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

  // ---- EMERGENCY RELEASE VALVES WING (X:44..64, Z:-22..-10) ----
  addBox(22, 12, 12, 54, 14, -18, damConcreteMat, true);
  // Concrete Stilling Basin Side Training Walls & Stepped Energy-Dissipating Baffle Blocks (InstancedMesh)
  addBox(2.0, 12, 14, 43, 6, -4, damConcreteMat, false);
  addBox(2.0, 12, 14, 65, 6, -4, damConcreteMat, false);
  const baffleGeo = new THREE.BoxGeometry(1.6, 2.2, 2.4);
  const baffleInst = new THREE.InstancedMesh(baffleGeo, damConcreteMat, 24);
  const baffleDummy = new THREE.Object3D();
  let bCount = 0;
  for (let i = 0; i < 6; i++) {
    baffleDummy.position.set(46 + i * 3.2, 0.35, -1.0);
    baffleDummy.updateMatrix();
    baffleInst.setMatrixAt(bCount++, baffleDummy.matrix);
    baffleDummy.position.set(46 + i * 3.2, 0.1, 3.5);
    baffleDummy.updateMatrix();
    baffleInst.setMatrixAt(bCount++, baffleDummy.matrix);
  }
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

  // Tall Valve Tower above tunnels
  addBox(14, 24, 8, 54, 32, -23, damConcreteMat, false);
  const valveSignTex = tex.createSignTexture(['EMERGENCY', 'RELEASE VALVES'], {
    transparentBg: true,
    fg: '#111827',
    arrowDown: true,
    width: 512,
    height: 360,
  });
  const valveSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 8.5),
    new THREE.MeshBasicMaterial({ map: valveSignTex, transparent: true })
  );
  valveSign.position.set(54, 32, -18.8);
  scene.add(valveSign);

  // Twin Giant Circular Valve Tunnels, Butterfly Gates & Gushing Spillway Torrents
  const valveGushGroup = new THREE.Group();
  valveGushGroup.visible = false;
  const valveJetMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });

  for (const vx of [49, 59]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.55, 12, 28), darkSteelMat);
    ring.position.set(vx, 13.5, -11.8);
    scene.add(ring);
    const hole = new THREE.Mesh(
      new THREE.CircleGeometry(3.3, 24),
      new THREE.MeshBasicMaterial({ color: 0x020617 })
    );
    hole.position.set(vx, 13.5, -12.0);
    scene.add(hole);

    const gate = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.45, 24), steelMat);
    gate.rotation.x = Math.PI / 2;
    gate.position.set(vx, 13.5, -11.8);
    scene.add(gate);
    valveDoors.push(gate);

    // Gushing water torrent jet blasting from each valve throat into the reservoir
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.4, 21, 14, 1, true), valveJetMat);
    jet.position.set(vx, 6.8, -3.5);
    jet.rotation.x = 0.72;
    valveGushGroup.add(jet);
  }
  scene.add(valveGushGroup);

  // Exterior Interactive Valve Wheel Pedestal
  addBox(1.4, 1.4, 1.4, 44, 8.7, -8, darkSteelMat, true);
  const valveWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.6, 0.1, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.7 })
  );
  valveWheel.position.set(44, 9.6, -7.2);
  scene.add(valveWheel);
  interactives.push({
    id: 'exterior_valves',
    label: 'Emergency Release Valves',
    actionText: 'Open / Close Spillway Valves',
    type: 'valve',
    position: new THREE.Vector3(44, 8.5, -7.2),
    radius: 4.5,
  });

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

  // Exterior Roof Access Ramp along Plaza south side (X:12..17.5, Z:-8..6, clear of Operator Hall!)
  const roofRampGeo = new THREE.BoxGeometry(5.5, 0.5, 17.5);
  const roofRampMesh = new THREE.Mesh(roofRampGeo, cleanConcreteMat);
  roofRampMesh.position.set(14.8, 13.3, -1.0);
  roofRampMesh.rotation.x = 0.65;
  scene.add(roofRampMesh);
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
  const mistMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  for (const [mx, my, mz, ms] of [
    [-35, 2.2, 1.8, 11],
    [-25, 2.3, 1.8, 11],
    [-15, 2.2, 1.8, 11],
    [-5, 2.3, 1.8, 11],
    [5, 2.2, 1.8, 11],
    [54, 3.0, 1.5, 18],
    [-84, 2.0, -2.0, 16],
  ]) {
    const sp = new THREE.Sprite(mistMat.clone());
    sp.position.set(mx, my, mz);
    sp.scale.set(ms * 1.45, ms * 0.72, 1);
    scene.add(sp);
    mistSprites.push(sp);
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
  // 9. GROUND HEIGHT & LOCATION QUERY HELPERS
  // =========================================================
  const getGroundHeight = (x: number, currentY: number, z: number): number => {
    // Check ramps first
    for (const r of ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const t =
          r.axis === 'x'
            ? THREE.MathUtils.clamp((x - r.minX) / (r.maxX - r.minX), 0, 1)
            : THREE.MathUtils.clamp((z - r.minZ) / (r.maxZ - r.minZ), 0, 1);
        const ry = THREE.MathUtils.lerp(r.startY, r.endY, t);
        if (Math.abs(currentY - ry) < 2.6) return ry;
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
    return found ? bestY : -2.2;
  };

  const getLocationName = (x: number, y: number, z: number): string => {
    if (z >= 216 && x >= 40 && x <= 74) return 'Giant Safe Watchtower';
    if (z >= 146 && z <= 212 && x >= 44 && x <= 68) return 'Evacuation Tunnel';
    if (z >= 128 && x >= 8 && x <= 50) return 'Special Unit Base of Oil Inc.';
    if (z < -42 && y > 45) return 'Upstream Water Reservoir';
    if (y > 70.8 && x >= -28 && x <= 4 && z >= -40.2 && z <= -34.2) return 'Primary–Secondary Dam Skybridge';
    if (y > 67 && z >= -44 && z <= -30) return 'Dam Crest (Enemy Road)';
    if (y > 21.5 && x >= -68 && x <= -42 && z >= -32 && z <= -8) return 'Atrium Roof';
    if (y > 17.5 && x >= -44 && x <= 14 && z >= -34 && z <= -6) return 'Powerhouse Roof';
    if (x >= -42 && x <= -8 && z >= -32 && z <= -20) return 'Main Control Room';
    if (x > -8 && x <= 12 && z >= -32 && z <= -20) return 'Generator Pipe Hall';
    if (x >= -42 && x <= 12 && z >= -20 && z <= -8) return 'Spine Corridor';
    if (x >= -60.5 && x <= -53.5 && z >= -32 && z <= -28.2) return 'Break Room';
    if (x > -53.5 && x <= -45.5 && z >= -32 && z <= -28.2) return 'Cafeteria';
    if (x >= -68 && x <= -42 && z >= -32 && z <= -8) return 'Grand Atrium Lobby';
    if (x >= -67.5 && x <= -43.5 && z >= -8.2 && z <= -4.2 && y >= 7.0) return 'Atrium Waterfront Balcony';
    if (x >= 16.5 && x <= 31.5 && z >= -25.5 && z <= -13) return 'Garage Unit-01';
    if (x >= 12 && x < 16.5 && z >= -25 && z <= -11) return 'East Plaza Courtyard';
    if (y > 15 && x >= 35 && x <= 53 && z >= -25 && z <= -11) return 'East Control Deck';
    if (x >= -110 && x <= -68 && z >= -34 && z <= -8) return 'Crane Yard';
    if (x >= -68 && x <= 13 && z >= -4.5 && z <= 0 && y >= 1.8 && y <= 5) return 'Iron Net Catwalk';
    if (x >= -68 && x <= -44 && z >= 0 && z <= 8) return 'Boat Dock';
    if (x >= -104 && x <= -68 && z >= -10 && z <= 7) return 'Water Drain - ΔP';
    if (x >= 65 && x <= 104 && z >= -14 && z <= 10) return 'East Cliff Service Walkway';
    if (x >= 40 && x <= 68 && z >= -24 && z <= -4) return 'Emergency Release Valves';
    if (x >= 12 && x <= 82 && z >= -32 && z <= 14) return 'Main Entrance Plaza';
    if (x >= 20 && x <= 38 && z > 14) return 'Approach Bridge Road';
    if (y <= 0.4) return 'Dam Reservoir (Water)';
    return 'Dam Basin';
  };

  // Freeze static architectural transform matrices for high FPS CPU performance
  const dynamicRoots = new Set<THREE.Object3D>([
    craneGroup,
    radarDish,
    valveGushGroup,
    breachGroup,
    bigHoleGroup,
    tidalWaveMesh,
    waterMesh,
    upperWaterMesh,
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
    ...valveDoors,
    ...boats,
    ...evacBoats.map((e) => e.group),
    ...specialDoors.map((d) => d.mesh),
    ...mistSprites,
    ...turbineJets,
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
    valveDoors,
    spillwayGateDoors,
    valveGushGroup,
    breachGroup,
    breachSpray,
    boats,
    evacBoats,
    turbineJets,
    turbineJetUniforms,
    craneGroup,
    craneHook,
    waterMesh,
    upperWaterMesh,
    damCenterBreakGroup,
    damCenterWallBox,
    damWallCenter,
    damWallCrestCenter,
    damTitlePlane,
    bigHoleGroup,
    tidalWaveMesh,
    breakWaveUniforms,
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
    turbineXs: [-35.5, -27.3, -19.1, -10.9, -2.7, 5.5],
    getLocationName,
    getGroundHeight,
  };
}
