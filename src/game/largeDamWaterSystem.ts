import * as THREE from 'three';
import {
  buildTaperedWaterEjectionGeo,
  createSpillwayNappeMaterial,
  createTurbineBoilRingMaterial,
  createTurbineEjectionMaterial,
  DamBreakWaveUniforms,
  TurbineJetUniforms,
} from './materials';
import { TextureLibrary } from './textures';
import { LargeDamWaterSystemState, VisualizationMode } from './types';
import type { FloorZone, InteractiveZone, RampZone, WallBox } from './worldBuilder';

export interface VerticalLiftGateVisual {
  gateLeaf: THREE.Mesh;
  cableLeft: THREE.Mesh;
  cableRight: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  nappeMesh: THREE.Mesh;
  jetGroup: THREE.Group;
  jetUniforms: TurbineJetUniforms[];
  plungeFoam: THREE.Mesh;
  baseGateY: number;
}

export interface SluiceOutletVisual {
  gateLeaf: THREE.Mesh;
  ramRod: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  waterJetMesh: THREE.Mesh;
  jetGroup: THREE.Group;
  jetUniforms: TurbineJetUniforms[];
  siltPlumeMesh: THREE.Mesh;
  boilRing: THREE.Mesh;
  baseGateY: number;
}

export interface LargeDamWaterSystemRefs {
  rootGroup: THREE.Group;
  eastForebayWaterMesh: THREE.Mesh;
  eastDownstreamChannelWater: THREE.Mesh;
  downstreamRiverBridgeWater: THREE.Mesh;
  overflowWaterSheet: THREE.Mesh;
  overflowPlungeFoam: THREE.Mesh;
  overflowBoilUniforms: TurbineJetUniforms;
  verticalGates: VerticalLiftGateVisual[];
  sluiceOutlets: SluiceOutletVisual[];
  mainBasinJumpFoam: THREE.Mesh;
  mainBasinChannelFlow: THREE.Mesh;
  eastBasinJumpFoam: THREE.Mesh;
  eastBasinChannelFlow: THREE.Mesh;
  intakeTrashClogMesh: THREE.Mesh;
  intakeBeaconMat: THREE.MeshBasicMaterial;
  intakeCutawayConduit: THREE.Mesh;
  irrigationWaterMesh: THREE.Mesh;
  irrigationSprinklers: THREE.InstancedMesh;
  secondaryFeedJetMesh: THREE.Mesh;
  secondaryFeedJetGroup: THREE.Group;
  secondaryFeedJetUniforms: TurbineJetUniforms[];
  secondaryFeedBoilMesh: THREE.Mesh;
  downstreamBypassFlowMesh: THREE.Mesh;
  nappeUniforms: DamBreakWaveUniforms[];
  hydraulicJumpUniforms: {
    uTime: { value: number };
    uTurbulence: { value: number };
    uFlowIntensity: { value: number };
  };
  siltPlumeUniforms: {
    uTime: { value: number };
    uActive: { value: number };
  };
  irrigationUniforms: {
    uTime: { value: number };
    uFlow: { value: number };
  };
  dynamicObjects: THREE.Object3D[];
}

function createHydraulicJumpShader() {
  const uniforms = {
    uTime: { value: 0 },
    uTurbulence: { value: 0.2 },
    uFlowIntensity: { value: 0.1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uTurbulence;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float jumpWave = sin(vUv.y * 18.0 - uTime * (6.0 + uTurbulence * 7.0)) * cos(vUv.x * 12.0 + uTime * 3.5);
        float rollerBump = exp(-pow((vUv.y - 0.36) * 4.2, 2.0)) * (0.25 + uTurbulence * 0.95);
        p.y += (jumpWave * 0.18 * (0.3 + uTurbulence) + rollerBump * 0.42) * smoothstep(0.0, 0.15, vUv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uTurbulence;
      uniform float uFlowIntensity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float speed = 2.8 + uTurbulence * 4.8;
        float f1 = noise(vec2(vUv.x * 11.0, vUv.y * 9.0 - uTime * speed));
        float f2 = noise(vec2(vUv.x * 23.0 + 3.1, vUv.y * 17.0 - uTime * speed * 1.45));
        float jumpBand = exp(-pow((vUv.y - 0.34) * 3.5, 2.0));
        float foam = clamp(f1 * 0.55 + f2 * 0.55 + jumpBand * 0.45, 0.0, 1.0);

        float edgeFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
        float tailCalm = 1.0 - smoothstep(0.72, 1.0, vUv.y) * 0.45;
        float alpha = clamp((0.18 + uFlowIntensity * 0.72) * (0.45 + foam * 0.55) * edgeFade * tailCalm, 0.0, 0.93);
        if (alpha < 0.03) discard;

        vec3 tealBase = vec3(0.09, 0.55, 0.78);
        vec3 whiteFoam = vec3(0.95, 0.99, 1.0);
        vec3 col = mix(tealBase, whiteFoam, smoothstep(0.32, 0.84, foam * (0.6 + uTurbulence * 0.55)));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  return { material, uniforms };
}

function createSiltPlumeShader() {
  const uniforms = {
    uTime: { value: 0 },
    uActive: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uActive;
      varying vec2 vUv;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        if (uActive < 0.02) discard;
        float swirl = noise(vec2(vUv.x * 7.0 + sin(vUv.y * 5.0 - uTime * 2.5) * 0.4, vUv.y * 6.0 - uTime * 3.6));
        float cloud = noise(vec2(vUv.x * 13.0, vUv.y * 11.0 - uTime * 5.2));
        float d = clamp(swirl * 0.6 + cloud * 0.55, 0.0, 1.0);
        float sideFade = smoothstep(0.0, 0.2, vUv.x) * (1.0 - smoothstep(0.8, 1.0, vUv.x));
        float endFade = (1.0 - smoothstep(0.75, 1.0, vUv.y)) * smoothstep(0.0, 0.08, vUv.y);
        float alpha = clamp((0.35 + d * 0.62) * sideFade * endFade * uActive, 0.0, 0.88);
        vec3 mudDark = vec3(0.45, 0.31, 0.16);
        vec3 siltLight = vec3(0.76, 0.58, 0.34);
        gl_FragColor = vec4(mix(mudDark, siltLight, d), alpha);
      }
    `,
  });
  return { material, uniforms };
}

function createIrrigationWaterShader() {
  const uniforms = {
    uTime: { value: 0 },
    uFlow: { value: 0.4 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlow;
      varying vec2 vUv;
      void main() {
        float wave1 = sin(vUv.y * 28.0 - uTime * (2.5 + uFlow * 5.5) + vUv.x * 6.0);
        float wave2 = cos(vUv.y * 16.0 - uTime * (1.8 + uFlow * 3.8) - vUv.x * 8.0);
        float shimmer = clamp(0.5 + 0.25 * wave1 + 0.25 * wave2, 0.0, 1.0);
        vec3 emeraldCanal = vec3(0.05, 0.58, 0.52);
        vec3 aquaHighlight = vec3(0.32, 0.92, 0.82);
        vec3 col = mix(emeraldCanal, aquaHighlight, shimmer * (0.4 + uFlow * 0.55));
        float alpha = clamp(0.62 + uFlow * 0.28, 0.55, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  return { material, uniforms };
}

function buildSlopedSpillwayWaterGeo(
  width: number,
  startY: number,
  startZ: number,
  endY: number,
  endZ: number,
  segsZ = 20
): THREE.BufferGeometry {
  const segX = 10;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((segX + 1) * (segsZ + 1) * 3);
  const uvs = new Float32Array((segX + 1) * (segsZ + 1) * 2);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  for (let iz = 0; iz <= segsZ; iz++) {
    const v = iz / segsZ;
    const z = THREE.MathUtils.lerp(startZ, endZ, v);
    const y = THREE.MathUtils.lerp(startY, endY, 0.35 * v + 0.65 * v * v);
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width;
      positions[ptr++] = x;
      positions[ptr++] = y + Math.sin(u * Math.PI) * 0.12;
      positions[ptr++] = z;
      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;
    }
  }
  for (let iz = 0; iz < segsZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = (iz + 1) * (segX + 1) + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export function buildLargeDamWaterSystem(
  scene: THREE.Scene,
  tex: TextureLibrary,
  mats: {
    damConcreteMat: THREE.MeshStandardMaterial;
    cleanConcreteMat: THREE.MeshStandardMaterial;
    steelMat: THREE.MeshStandardMaterial;
    darkSteelMat: THREE.MeshStandardMaterial;
    roadMat: THREE.MeshStandardMaterial;
  },
  floors: FloorZone[],
  ramps: RampZone[],
  walls: WallBox[],
  interactives: InteractiveZone[],
  waterMaterial: THREE.Material
): LargeDamWaterSystemRefs {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'Large Dam Water-Management System';
  scene.add(rootGroup);

  const dynamicObjects: THREE.Object3D[] = [];
  const nappeUniforms: DamBreakWaveUniforms[] = [];

  const nappeStreamMat = createSpillwayNappeMaterial(true);
  const nappeFoamMat = createSpillwayNappeMaterial(false);
  nappeUniforms.push(nappeStreamMat.uniforms, nappeFoamMat.uniforms);

  const hydraulicJumpShader = createHydraulicJumpShader();
  const siltPlumeShader = createSiltPlumeShader();
  const irrigationShader = createIrrigationWaterShader();

  const addPlaque = (
    lines: string[],
    x: number,
    y: number,
    z: number,
    rotY = 0,
    w = 9.5,
    h = 2.4,
    bg = '#0f172a',
    fg = '#38bdf8'
  ) => {
    const signTex = tex.createSignTexture(lines, { bg, fg, width: 512, height: 150, fontSize: 36 });
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.35, h + 0.35, 0.25),
      mats.darkSteelMat
    );
    frame.position.set(x, y, z);
    frame.rotation.y = rotY;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
    );
    face.position.set(x + Math.sin(rotY) * 0.15, y, z + Math.cos(rotY) * 0.15);
    face.rotation.y = rotY;
    rootGroup.add(frame, face);
  };

  // =========================================================
  // 1. MAIN SPILLWAY USBR STILLING BASIN + DOWNSTREAM CHANNEL
  //    X = +117..+161, Z = +12..+208 (seamless continuation of 5 Radial Spillway Bays)
  // =========================================================
  const mainBasinGroup = new THREE.Group();
  mainBasinGroup.name = 'Main Spillway Stilling Basin & Downstream Channel';
  rootGroup.add(mainBasinGroup);

  // Extended reinforced concrete apron floor (Z=+25..+60, cleanly joining Z=+17 floor from compositeDamFeatures)
  const mainApron = new THREE.Mesh(new THREE.BoxGeometry(42.0, 2.2, 36.0), mats.damConcreteMat);
  mainApron.position.set(139.0, -1.2, 42.5);
  mainApron.receiveShadow = true;
  mainBasinGroup.add(mainApron);

  // Left & Right Stilling Basin Training Walls (Z=+12..+60, flush with upstream chute walls at X=119.8, 158.2)
  for (const wx of [118.4, 159.6]) {
    const tWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.2, 48.0), mats.damConcreteMat);
    tWall.position.set(wx, 2.4, 36.0);
    tWall.castShadow = true;
    tWall.receiveShadow = true;
    mainBasinGroup.add(tWall);
    walls.push({ minX: wx - 1.2, maxX: wx + 1.2, minY: -2, maxY: 6.5, minZ: 12.0, maxZ: 60.0 });
  }

  // Row 1: Chute Blocks at Z=+11.5 (submerged at toe transition, visible cleanly beneath translucent water)
  for (let i = 0; i < 7; i++) {
    const cx = 122.5 + i * 5.5;
    const chuteBlock = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.8, 2.2), mats.cleanConcreteMat);
    chuteBlock.position.set(cx, -0.35, 11.5);
    chuteBlock.castShadow = true;
    mainBasinGroup.add(chuteBlock);
  }

  // Row 2: USBR Type-III Baffle Piers at Z=+31.5 (catching hydraulic jump, clearly visible beneath tailwater!)
  for (let i = 0; i < 6; i++) {
    const bx = 123.5 + i * 6.2;
    const bafflePier = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.2, 3.0), mats.cleanConcreteMat);
    bafflePier.position.set(bx, -0.45, 31.5);
    bafflePier.castShadow = true;
    mainBasinGroup.add(bafflePier);
  }

  // Row 3: Sloped Dentated End Sill at Z=+57.5
  const endSill = new THREE.Mesh(new THREE.BoxGeometry(40.0, 2.2, 3.2), mats.cleanConcreteMat);
  endSill.position.set(139.0, -0.6, 57.5);
  endSill.rotation.x = -0.25;
  mainBasinGroup.add(endSill);

  // Downstream Channel Concrete Guide Revetments (Z=+60..+206) connecting to Downstream River
  for (const rwx of [118.4, 159.6]) {
    const revetment = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.4, 146.0), mats.damConcreteMat);
    revetment.position.set(rwx, 1.0, 133.0);
    revetment.receiveShadow = true;
    mainBasinGroup.add(revetment);
    walls.push({ minX: rwx - 1.1, maxX: rwx + 1.1, minY: -1.2, maxY: 3.2, minZ: 60.0, maxZ: 206.0 });
  }

  // Animated Hydraulic Jump Boil & Whitewater Sheet over Main Stilling Basin (Z=+10..+58)
  const mainBasinJumpFoam = new THREE.Mesh(
    new THREE.PlaneGeometry(38.0, 48.0, 16, 28),
    hydraulicJumpShader.material
  );
  mainBasinJumpFoam.rotation.x = -Math.PI / 2;
  mainBasinJumpFoam.position.set(139.0, 0.35, 34.0);
  mainBasinJumpFoam.renderOrder = 4;
  mainBasinGroup.add(mainBasinJumpFoam);
  dynamicObjects.push(mainBasinJumpFoam);

  // Downstream Spillway Channel Calmer Transition Flow (Z=+58..+208)
  const mainBasinChannelFlow = new THREE.Mesh(
    new THREE.PlaneGeometry(37.5, 150.0, 12, 24),
    nappeStreamMat.material
  );
  mainBasinChannelFlow.rotation.x = -Math.PI / 2;
  mainBasinChannelFlow.position.set(139.0, 0.16, 133.0);
  mainBasinChannelFlow.renderOrder = 3;
  mainBasinGroup.add(mainBasinChannelFlow);
  dynamicObjects.push(mainBasinChannelFlow);

  // Walkable Inspection Walkway on Main Stilling Basin East Training Wall (X=159.6, Y=6.5, Z=12..60)
  // Joined cleanly to Plaza/Dam toe via stepped concrete access ramp at X=159.6..165, Z=12..24
  const basinWalkDeck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 48.0), mats.cleanConcreteMat);
  basinWalkDeck.position.set(159.6, 6.25, 36.0);
  mainBasinGroup.add(basinWalkDeck);
  floors.push({
    minX: 157.8,
    maxX: 161.4,
    minZ: 12.0,
    maxZ: 60.0,
    y: 6.5,
    name: 'Stilling Basin Inspection Walkway',
  });
  const basinAccessRamp = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 16.0), mats.cleanConcreteMat);
  basinAccessRamp.position.set(162.8, 3.2, 52.0);
  basinAccessRamp.rotation.x = -0.39;
  mainBasinGroup.add(basinAccessRamp);
  ramps.push({
    minX: 160.7,
    maxX: 164.9,
    minZ: 44.0,
    maxZ: 60.0,
    axis: 'z',
    startY: 6.5,
    endY: 0.4,
    name: 'Stilling Basin Access Ramp',
  });

  addPlaque(
    ['USBR STILLING BASIN', 'CHUTE BLOCKS · BAFFLE PIERS · HYDRAULIC JUMP'],
    159.6,
    9.2,
    24.0,
    -Math.PI / 2,
    10.5,
    2.4
  );

  // =========================================================
  // 2. THREE LOW-LEVEL SLUICE GATE OUTLETS (SL-1..3 at X=126, 139, 152)
  //    Integrated through Lower Ogee Concrete Toe discharging into Main Stilling Basin
  // =========================================================
  const sluiceGroup = new THREE.Group();
  sluiceGroup.name = 'Low-Level Sluice Gate Outlets';
  rootGroup.add(sluiceGroup);

  const sluiceOutlets: SluiceOutletVisual[] = [];
  const sluiceXs = [126.0, 139.0, 152.0];
  const sluiceSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.82,
  });

  const slJetCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 4.1, 7.8),
    new THREE.Vector3(0, 3.9, 15.8),
    new THREE.Vector3(0, 0.25, 20.5)
  );
  const slOuterGeo = buildTaperedWaterEjectionGeo(slJetCurve, 1.32, 1.12, 22, 16, 1.0);
  const slInnerGeo = buildTaperedWaterEjectionGeo(slJetCurve, 0.78, 0.56, 22, 12, 1.0);
  const slSprayGeo = buildTaperedWaterEjectionGeo(slJetCurve, 1.44, 1.88, 20, 12, 1.0);
  const slBoilGeo = new THREE.PlaneGeometry(9.6, 9.6);
  slBoilGeo.rotateX(-Math.PI / 2);

  for (let si = 0; si < sluiceXs.length; si++) {
    const sx = sluiceXs[si];
    // Concrete portal frame integrated cleanly at Z=+3.5..+7.5, Y=2.0..10.5
    const headwall = new THREE.Mesh(new THREE.BoxGeometry(8.2, 8.6, 4.2), mats.damConcreteMat);
    headwall.position.set(sx, 6.2, 5.5);
    headwall.castShadow = true;
    headwall.receiveShadow = true;
    sluiceGroup.add(headwall);
    walls.push({ minX: sx - 4.1, maxX: sx + 4.1, minY: 1.9, maxY: 10.5, minZ: 3.4, maxZ: 7.6 });

    // Dark recessed concrete sluice culvert throat flush on portal face behind sliding gate leaf
    const culvertBore = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.2),
      new THREE.MeshBasicMaterial({ color: 0x050912, side: THREE.DoubleSide })
    );
    culvertBore.position.set(sx, 4.6, 7.62);
    sluiceGroup.add(culvertBore);

    // Vertical sliding steel sluice gate leaf
    const baseGateY = 4.6;
    const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.0, 0.55), sluiceSteelMat);
    gateLeaf.position.set(sx, baseGateY, 7.6);
    gateLeaf.castShadow = true;
    sluiceGroup.add(gateLeaf);
    dynamicObjects.push(gateLeaf);

    // Overhead hydraulic ram housing & chrome cylinder rod
    const ramCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 3.6, 10), mats.darkSteelMat);
    ramCylinder.position.set(sx, 11.4, 7.6);
    const ramRod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.6, 8), mats.steelMat);
    ramRod.position.set(sx, 8.4, 7.6);
    sluiceGroup.add(ramCylinder, ramRod);
    dynamicObjects.push(ramRod);

    // Status beacon
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), beaconMat);
    beacon.position.set(sx, 13.4, 7.6);
    sluiceGroup.add(beacon);

    // Pressurized high-velocity sluice discharge sheet + Parabolic Cyan Ejection Arc
    const jetGeo = buildSlopedSpillwayWaterGeo(3.8, 3.4, 7.8, 0.35, 22.0, 14);
    const waterJetMesh = new THREE.Mesh(jetGeo, nappeStreamMat.material);
    waterJetMesh.position.set(sx, 0, 0);
    waterJetMesh.visible = false;
    waterJetMesh.renderOrder = 4;
    sluiceGroup.add(waterJetMesh);
    dynamicObjects.push(waterJetMesh);

    const slOuter = createTurbineEjectionMaterial(0.12, 'secondary', tex.secondaryWaterCascadeTex);
    const slInner = createTurbineEjectionMaterial(0.72, 'secondary', tex.secondaryWaterCascadeTex);
    const slSpray = createTurbineEjectionMaterial(-0.2, 'secondary', tex.secondaryWaterCascadeTex);
    const slBoil = createTurbineBoilRingMaterial('secondary');
    const jetGroup = new THREE.Group();
    jetGroup.position.set(sx, 0, 0);
    const slOuterMesh = new THREE.Mesh(slOuterGeo, slOuter.material);
    slOuterMesh.renderOrder = 4;
    const slInnerMesh = new THREE.Mesh(slInnerGeo, slInner.material);
    slInnerMesh.renderOrder = 5;
    const slSprayMesh = new THREE.Mesh(slSprayGeo, slSpray.material);
    slSprayMesh.renderOrder = 6;
    jetGroup.add(slOuterMesh, slInnerMesh, slSprayMesh);
    jetGroup.visible = false;
    sluiceGroup.add(jetGroup);
    dynamicObjects.push(jetGroup);

    // Brown-ochre sediment-management flush plume
    const siltGeo = buildSlopedSpillwayWaterGeo(4.8, 3.2, 8.0, 0.42, 34.0, 16);
    const siltPlumeMesh = new THREE.Mesh(siltGeo, siltPlumeShader.material);
    siltPlumeMesh.position.set(sx, 0, 0);
    siltPlumeMesh.visible = false;
    siltPlumeMesh.renderOrder = 5;
    sluiceGroup.add(siltPlumeMesh);
    dynamicObjects.push(siltPlumeMesh);

    // Radial glowing cyan-white plunge boil ring at jet impact
    const boilRing = new THREE.Mesh(slBoilGeo, slBoil.material);
    boilRing.position.set(sx, 0.42, 20.5);
    boilRing.visible = false;
    boilRing.renderOrder = 4;
    sluiceGroup.add(boilRing);
    dynamicObjects.push(boilRing);

    sluiceOutlets.push({
      gateLeaf,
      ramRod,
      beaconMat,
      waterJetMesh,
      jetGroup,
      jetUniforms: [slOuter.uniforms, slInner.uniforms, slSpray.uniforms, slBoil.uniforms],
      siltPlumeMesh,
      boilRing,
      baseGateY,
    });

    // Interactive [E] along Stilling Basin East Walkway & Dam Toe
    interactives.push({
      id: `sluice_outlet_${si + 1}`,
      label: `Low-Level Sluice Outlet SL-${si + 1}`,
      actionText: `Operate / Flush Silt on Sluice SL-${si + 1}`,
      type: 'sluice_gate',
      targetIndex: si,
      position: new THREE.Vector3(159.4, 6.5, 14.0 + si * 3.5),
      radius: 4.5,
    });
  }

  // =========================================================
  // 3. EAST MAIN OVERFLOW CREST + 3 VERTICAL LIFT SPILLWAY GATES
  //    + EAST CHUTE + EAST STILLING BASIN + EAST DOWNSTREAM CHANNEL
  //    X = +228..+266 (cleanly adjoining Earthen Dam Wing ending at X=+228!)
  // =========================================================
  const eastSpillwayGroup = new THREE.Group();
  eastSpillwayGroup.name = 'Main Overflow Crest & Vertical Lift Gates Complex';
  rootGroup.add(eastSpillwayGroup);

  // Forebay Water Extension (X=+232..+266, Z=-245..-45.0) flush against East Overflow Crest Weir
  const eastForebayGeo = new THREE.PlaneGeometry(34, 200, 14, 36);
  eastForebayGeo.rotateX(-Math.PI / 2);
  const eastForebayWaterMesh = new THREE.Mesh(eastForebayGeo, waterMaterial);
  eastForebayWaterMesh.position.set(249.0, 58.0, -145.0);
  eastForebayWaterMesh.receiveShadow = true;
  eastForebayWaterMesh.renderOrder = 2;
  eastSpillwayGroup.add(eastForebayWaterMesh);
  dynamicObjects.push(eastForebayWaterMesh);

  // Main Concrete Overflow Crest Weir (X=+228..+241, Z=-44..-32, crest Y=59.8m)
  const overflowWeirBody = new THREE.Mesh(new THREE.BoxGeometry(13.0, 60.8, 12.0), mats.damConcreteMat);
  overflowWeirBody.position.set(234.5, 29.4, -38.0);
  overflowWeirBody.castShadow = true;
  overflowWeirBody.receiveShadow = true;
  eastSpillwayGroup.add(overflowWeirBody);

  const overflowCrestCap = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 12.6, 16, 1, false, 0, Math.PI),
    mats.cleanConcreteMat
  );
  overflowCrestCap.rotation.z = Math.PI / 2;
  overflowCrestCap.position.set(234.5, 59.8, -38.0);
  eastSpillwayGroup.add(overflowCrestCap);
  walls.push({ minX: 228.0, maxX: 241.0, minY: 0, maxY: 60.5, minZ: -44.0, maxZ: -32.0 });

  // Vertical Lift Gate Base Weir Sill (X=+241..+266, Z=-44..-32, sill top Y=55.8m)
  const vlgWeirSill = new THREE.Mesh(new THREE.BoxGeometry(25.0, 56.8, 12.0), mats.damConcreteMat);
  vlgWeirSill.position.set(253.5, 27.4, -38.0);
  vlgWeirSill.castShadow = true;
  vlgWeirSill.receiveShadow = true;
  eastSpillwayGroup.add(vlgWeirSill);
  walls.push({ minX: 241.0, maxX: 266.0, minY: 0, maxY: 56.2, minZ: -44.0, maxZ: -32.0 });

  // East Wing Abutment Concrete Pier Wall (X=+266.8..+272)
  const eastAbutmentPier = new THREE.Mesh(new THREE.BoxGeometry(5.2, 74.0, 22.0), mats.damConcreteMat);
  eastAbutmentPier.position.set(269.4, 37.0, -37.2);
  eastSpillwayGroup.add(eastAbutmentPier);
  walls.push({ minX: 266.8, maxX: 272.0, minY: 0, maxY: 74.0, minZ: -48.0, maxZ: -26.0 });

  // Continuous Walkable Crest Service Bridge across X=+226..+267 at Y=70.2
  const eastCrestBridge = new THREE.Mesh(new THREE.BoxGeometry(41.0, 1.8, 10.6), mats.cleanConcreteMat);
  eastCrestBridge.position.set(246.5, 69.3, -37.2);
  const eastCrestRoad = new THREE.Mesh(new THREE.BoxGeometry(41.0, 0.16, 7.6), mats.roadMat);
  eastCrestRoad.position.set(246.5, 70.22, -37.2);
  eastSpillwayGroup.add(eastCrestBridge, eastCrestRoad);
  floors.push({
    minX: 226.0,
    maxX: 267.0,
    minZ: -42.5,
    maxZ: -31.8,
    y: 70.2,
    name: 'Main Overflow & Vertical Gate Crest Bridge',
  });
  for (const rz of [-42.2, -32.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(41.0, 1.0, 0.42), mats.darkSteelMat);
    rail.position.set(246.5, 70.7, rz);
    eastSpillwayGroup.add(rail);
    walls.push({ minX: 226.0, maxX: 267.0, minY: 70.2, maxY: 71.25, minZ: rz - 0.25, maxZ: rz + 0.25 });
  }

  // 4 Tapered Concrete Gate Bay Piers + Yellow Overhead Gantry Bridge for 3 Vertical Lift Gates (VLG-1..3)
  const vlgYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.36,
    metalness: 0.38,
  });
  const vlgPierXs = [241.85, 249.2, 257.4, 265.15];
  for (const px of vlgPierXs) {
    const pierLower = new THREE.Mesh(new THREE.BoxGeometry(1.7, 15.4, 14.2), mats.cleanConcreteMat);
    pierLower.position.set(px, 60.7, -37.2);
    pierLower.castShadow = true;
    const gantryTower = new THREE.Mesh(new THREE.BoxGeometry(1.7, 7.4, 6.4), mats.cleanConcreteMat);
    gantryTower.position.set(px, 73.9, -40.8);
    gantryTower.castShadow = true;
    eastSpillwayGroup.add(pierLower, gantryTower);
    walls.push({ minX: px - 0.85, maxX: px + 0.85, minY: 56.2, maxY: 68.4, minZ: -44.3, maxZ: -30.1 });
    walls.push({ minX: px - 0.85, maxX: px + 0.85, minY: 70.2, maxY: 77.6, minZ: -44.0, maxZ: -37.6 });
  }
  const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(27.0, 2.0, 4.4), vlgYellowMat);
  gantryBeam.position.set(253.3, 78.6, -39.2);
  eastSpillwayGroup.add(gantryBeam);
  walls.push({ minX: 239.8, maxX: 266.8, minY: 77.6, maxY: 79.6, minZ: -41.4, maxZ: -37.0 });

  const verticalGates: VerticalLiftGateVisual[] = [];
  const vlgGateMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.84,
  });

  const vlgJetCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 56.4, -35.0),
    new THREE.Vector3(0, 42.0, -2.0),
    new THREE.Vector3(0, 0.45, 20.0)
  );
  const vlgOuterGeo = buildTaperedWaterEjectionGeo(vlgJetCurve, 1.72, 1.50, 28, 16, 1.56);
  const vlgInnerGeo = buildTaperedWaterEjectionGeo(vlgJetCurve, 1.06, 0.88, 28, 14, 1.44);
  const vlgSprayGeo = buildTaperedWaterEjectionGeo(vlgJetCurve, 1.92, 2.52, 24, 14, 1.60);
  const vlgBoilGeo = new THREE.PlaneGeometry(10.8, 10.8);
  vlgBoilGeo.rotateX(-Math.PI / 2);

  for (let vi = 0; vi < 3; vi++) {
    const gx = (vlgPierXs[vi] + vlgPierXs[vi + 1]) * 0.5;
    const baseGateY = 59.0;
    const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(6.7, 7.6, 0.85), vlgGateMat);
    gateLeaf.position.set(gx, baseGateY, -39.2);
    gateLeaf.castShadow = true;
    for (const ry of [-2.4, 0, 2.4]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 1.08), mats.steelMat);
      rib.position.set(0, ry, 0);
      gateLeaf.add(rib);
    }
    eastSpillwayGroup.add(gateLeaf);
    dynamicObjects.push(gateLeaf);

    // Twin overhead electric winch drums & steel lifting cables
    const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 3.8, 12), vlgYellowMat);
    winchDrum.rotation.z = Math.PI / 2;
    winchDrum.position.set(gx, 80.2, -39.2);
    const cableLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 18.0, 6), mats.steelMat);
    cableLeft.position.set(gx - 2.3, 70.0, -39.2);
    const cableRight = cableLeft.clone();
    cableRight.position.x = gx + 2.3;
    eastSpillwayGroup.add(winchDrum, cableLeft, cableRight);
    dynamicObjects.push(cableLeft, cableRight);

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), beaconMat);
    beacon.position.set(gx, 81.4, -39.2);
    eastSpillwayGroup.add(beacon);

    // Animated spillway discharge sheet + Parabolic Cyan Ejection Stream down East Chute
    const vlgNappeGeo = buildSlopedSpillwayWaterGeo(6.4, 56.2, -36.5, 0.5, 18.0, 20);
    const nappeMesh = new THREE.Mesh(vlgNappeGeo, nappeStreamMat.material);
    nappeMesh.position.set(gx, 0, 0);
    nappeMesh.visible = false;
    nappeMesh.renderOrder = 3;
    eastSpillwayGroup.add(nappeMesh);
    dynamicObjects.push(nappeMesh);

    const vlgOuter = createTurbineEjectionMaterial(0.14, 'secondary', tex.secondaryWaterCascadeTex);
    const vlgInner = createTurbineEjectionMaterial(0.72, 'secondary', tex.secondaryWaterCascadeTex);
    const vlgSpray = createTurbineEjectionMaterial(-0.18, 'secondary', tex.secondaryWaterCascadeTex);
    const vlgBoil = createTurbineBoilRingMaterial('secondary');
    const jetGroup = new THREE.Group();
    jetGroup.position.set(gx, 0, 0);
    const vlgOuterMesh = new THREE.Mesh(vlgOuterGeo, vlgOuter.material);
    vlgOuterMesh.renderOrder = 3;
    const vlgInnerMesh = new THREE.Mesh(vlgInnerGeo, vlgInner.material);
    vlgInnerMesh.renderOrder = 4;
    const vlgSprayMesh = new THREE.Mesh(vlgSprayGeo, vlgSpray.material);
    vlgSprayMesh.renderOrder = 5;
    jetGroup.add(vlgOuterMesh, vlgInnerMesh, vlgSprayMesh);
    jetGroup.visible = false;
    eastSpillwayGroup.add(jetGroup);
    dynamicObjects.push(jetGroup);

    const plungeFoam = new THREE.Mesh(vlgBoilGeo, vlgBoil.material);
    plungeFoam.position.set(gx, 0.34, 20.0);
    plungeFoam.visible = false;
    plungeFoam.renderOrder = 3;
    eastSpillwayGroup.add(plungeFoam);
    dynamicObjects.push(plungeFoam);

    verticalGates.push({
      gateLeaf,
      cableLeft,
      cableRight,
      beaconMat,
      nappeMesh,
      jetGroup,
      jetUniforms: [vlgOuter.uniforms, vlgInner.uniforms, vlgSpray.uniforms, vlgBoil.uniforms],
      plungeFoam,
      baseGateY,
    });

    interactives.push({
      id: `vertical_lift_gate_${vi + 1}`,
      label: `Vertical Lift Spillway Gate VLG-${vi + 1}`,
      actionText: `Operate / Repair Vertical Gate VLG-${vi + 1}`,
      type: 'vertical_gate',
      targetIndex: vi,
      position: new THREE.Vector3(gx, 70.2, -37.2),
      radius: 4.2,
    });
  }

  // East Wide Sloping Concrete Spillway Chute (X=+228..+266, Z=-31.5..+18, Y=59.8 -> 0.4)
  const eastChuteRun = 49.5;
  const eastChuteDrop = 59.4;
  const eastChuteLen = Math.hypot(eastChuteRun, eastChuteDrop);
  const eastChuteAngle = Math.atan2(eastChuteDrop, eastChuteRun);
  const eastChuteFloor = new THREE.Mesh(
    new THREE.BoxGeometry(38.0, 2.0, eastChuteLen),
    mats.damConcreteMat
  );
  eastChuteFloor.position.set(247.0, (59.8 + 0.4) * 0.5 - 1.1, (-31.5 + 18.0) * 0.5);
  eastChuteFloor.rotation.x = eastChuteAngle;
  eastChuteFloor.receiveShadow = true;
  eastSpillwayGroup.add(eastChuteFloor);

  for (const twx of [228.2, 265.8]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.0, 6.2, eastChuteLen), mats.cleanConcreteMat);
    wall.position.set(twx, (59.8 + 0.4) * 0.5 + 1.5, (-31.5 + 18.0) * 0.5);
    wall.rotation.x = eastChuteAngle;
    eastSpillwayGroup.add(wall);
  }

  // Animated Overflow Crest Water Sheet (X=+228..+240, Z=-38..+18)
  const overflowWaterSheet = new THREE.Mesh(
    buildSlopedSpillwayWaterGeo(11.6, 59.95, -38.0, 0.5, 18.0, 22),
    nappeStreamMat.material
  );
  overflowWaterSheet.position.set(234.5, 0, 0);
  overflowWaterSheet.visible = false;
  overflowWaterSheet.renderOrder = 3;
  eastSpillwayGroup.add(overflowWaterSheet);
  dynamicObjects.push(overflowWaterSheet);

  const overflowBoilShader = createTurbineBoilRingMaterial();
  const overflowPlungeGeo = new THREE.PlaneGeometry(14.5, 14.5);
  overflowPlungeGeo.rotateX(-Math.PI / 2);
  const overflowPlungeFoam = new THREE.Mesh(overflowPlungeGeo, overflowBoilShader.material);
  overflowPlungeFoam.position.set(234.5, 0.35, 20.5);
  overflowPlungeFoam.visible = false;
  overflowPlungeFoam.renderOrder = 3;
  eastSpillwayGroup.add(overflowPlungeFoam);
  dynamicObjects.push(overflowPlungeFoam);

  // East Stilling Basin (X=+228..+266, Z=+18..+58) + Baffle Piers + End Sill
  const eastBasinFloor = new THREE.Mesh(new THREE.BoxGeometry(39.0, 2.2, 40.0), mats.damConcreteMat);
  eastBasinFloor.position.set(247.0, -1.2, 38.0);
  eastSpillwayGroup.add(eastBasinFloor);
  for (const twx of [228.2, 265.8]) {
    const tWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.6, 40.0), mats.damConcreteMat);
    tWall.position.set(twx, 2.2, 38.0);
    eastSpillwayGroup.add(tWall);
    walls.push({ minX: twx - 1.1, maxX: twx + 1.1, minY: -2, maxY: 6.0, minZ: 18.0, maxZ: 58.0 });
  }
  for (let i = 0; i < 6; i++) {
    const bx = 232.0 + i * 6.0;
    const bp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.0, 2.6), mats.cleanConcreteMat);
    bp.position.set(bx, 1.1, 31.0);
    eastSpillwayGroup.add(bp);
  }
  const eastEndSill = new THREE.Mesh(new THREE.BoxGeometry(37.0, 2.0, 2.8), mats.cleanConcreteMat);
  eastEndSill.position.set(247.0, 1.0, 56.5);
  eastEndSill.rotation.x = -0.24;
  eastSpillwayGroup.add(eastEndSill);

  const eastBasinJumpFoam = new THREE.Mesh(
    new THREE.PlaneGeometry(36.0, 40.0, 14, 24),
    hydraulicJumpShader.material
  );
  eastBasinJumpFoam.rotation.x = -Math.PI / 2;
  eastBasinJumpFoam.position.set(247.0, 0.32, 37.5);
  eastBasinJumpFoam.renderOrder = 4;
  eastSpillwayGroup.add(eastBasinJumpFoam);

  // Walkable Steel Truss Stilling Basin Inspection Footbridge (X=225..269, Z=48.0, Y=8.4)
  const eastBridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(44.0, 0.6, 3.8), mats.steelMat);
  eastBridgeDeck.position.set(247.0, 8.1, 48.0);
  eastBridgeDeck.castShadow = true;
  eastSpillwayGroup.add(eastBridgeDeck);
  for (const rz of [46.2, 49.8]) {
    const trussRail = new THREE.Mesh(new THREE.BoxGeometry(44.0, 1.05, 0.14), mats.darkSteelMat);
    trussRail.position.set(247.0, 8.95, rz);
    eastSpillwayGroup.add(trussRail);
    walls.push({ minX: 225.0, maxX: 269.0, minY: 8.4, maxY: 9.6, minZ: rz - 0.12, maxZ: rz + 0.12 });
  }
  for (const px of [226.2, 267.8]) {
    const endPier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 9.5, 4.2), mats.damConcreteMat);
    endPier.position.set(px, 3.25, 48.0);
    eastSpillwayGroup.add(endPier);
  }
  floors.push({ minX: 225.0, maxX: 269.0, minZ: 46.1, maxZ: 49.9, y: 8.4, name: 'East Stilling Basin Truss Bridge' });
  dynamicObjects.push(eastBasinJumpFoam);

  // East Downstream Discharge Channel (Z=+58..+208) + River Water Extension into Downstream River
  for (const rwx of [228.2, 265.8]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 150.0), mats.damConcreteMat);
    bank.position.set(rwx, 1.0, 133.0);
    eastSpillwayGroup.add(bank);
  }
  const eastDownstreamChannelWater = new THREE.Mesh(
    new THREE.PlaneGeometry(37.5, 147.0, 12, 24),
    waterMaterial
  );
  eastDownstreamChannelWater.rotation.x = -Math.PI / 2;
  eastDownstreamChannelWater.position.set(247.0, 0.0, 131.5);
  eastSpillwayGroup.add(eastDownstreamChannelWater);
  dynamicObjects.push(eastDownstreamChannelWater);

  const eastBasinChannelFlow = new THREE.Mesh(
    new THREE.PlaneGeometry(35.0, 147.0, 10, 20),
    nappeStreamMat.material
  );
  eastBasinChannelFlow.rotation.x = -Math.PI / 2;
  eastBasinChannelFlow.position.set(247.0, 0.16, 131.5);
  eastBasinChannelFlow.renderOrder = 3;
  eastSpillwayGroup.add(eastBasinChannelFlow);
  dynamicObjects.push(eastBasinChannelFlow);

  // Wide downstream river junction water sheet connecting East Channel & Irrigation tail cleanly at X>=170, Z>=205
  const downstreamRiverBridgeWater = new THREE.Mesh(
    new THREE.PlaneGeometry(103.0, 51.0, 18, 12),
    waterMaterial
  );
  downstreamRiverBridgeWater.rotation.x = -Math.PI / 2;
  downstreamRiverBridgeWater.position.set(221.5, 0.0, 230.5);
  eastSpillwayGroup.add(downstreamRiverBridgeWater);
  dynamicObjects.push(downstreamRiverBridgeWater);

  addPlaque(
    ['MAIN OVERFLOW & VERTICAL GATES', 'VLG-1..3 + EAST OVERFLOW CHUTE -> RIVER'],
    247.0,
    83.0,
    -37.2,
    0,
    13.5,
    2.6
  );

  // =========================================================
  // 4. OUTLET WORKS: INTAKE SCREENING STRUCTURE + 3 DISTINGUISHABLE PATHWAYS
  //    (1) Secondary Reservoir Feed | (2) Irrigation Aqueduct Canal | (3) Downstream Bypass
  // =========================================================
  const outletWorksGroup = new THREE.Group();
  outletWorksGroup.name = 'Outlet Works & Multi-Pathway Distribution';
  rootGroup.add(outletWorksGroup);

  // 4A. Intake Trash-Rack Screening Structure at (208, Y=30..74, -82)
  // Joined cleanly to East Intake Tower Deck (X=196.4) via steel access catwalk
  const screenTowerBridge = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.55, 3.8), mats.steelMat);
  screenTowerBridge.position.set(202.0, 69.9, -82.0);
  outletWorksGroup.add(screenTowerBridge);
  floors.push({
    minX: 196.0,
    maxX: 212.5,
    minZ: -84.8,
    maxZ: -79.2,
    y: 70.2,
    name: 'Outlet Works Screening Platform',
  });

  const screenHousing = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 42.0, 8), mats.damConcreteMat);
  screenHousing.position.set(208.0, 49.0, -82.0);
  const screenDeck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.2, 6.2), mats.cleanConcreteMat);
  screenDeck.position.set(208.0, 69.5, -82.0);
  outletWorksGroup.add(screenHousing, screenDeck);

  // Visible fine steel trash-rack bar screen cage (Y=36..58)
  for (let bi = 0; bi < 8; bi++) {
    const ang = (bi / 8) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 22.0, 0.28), mats.steelMat);
    bar.position.set(208.0 + Math.cos(ang) * 4.15, 47.0, -82.0 + Math.sin(ang) * 4.15);
    outletWorksGroup.add(bar);
  }
  const intakeTrashClogMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(4.35, 4.35, 9.0, 10, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x3f6212,
      roughness: 0.95,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    })
  );
  intakeTrashClogMesh.position.set(208.0, 52.0, -82.0);
  outletWorksGroup.add(intakeTrashClogMesh);
  dynamicObjects.push(intakeTrashClogMesh);

  const intakeBeaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const intakeBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), intakeBeaconMat);
  intakeBeacon.position.set(208.0, 73.2, -82.0);
  outletWorksGroup.add(intakeBeacon);

  const screenCabinet = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 1.4), mats.darkSteelMat);
  screenCabinet.position.set(208.0, 71.2, -83.2);
  outletWorksGroup.add(screenCabinet);

  interactives.push({
    id: 'outlet_works_console',
    label: 'Outlet Works Trash-Rack & Distribution',
    actionText: 'Clean Intake Screens / Cycle Distribution Valves',
    type: 'outlet_works',
    position: new THREE.Vector3(208.0, 70.2, -81.5),
    radius: 5.0,
  });

  // Cutaway-visible Subsurface Conduit connecting Intake Screen (208, 40, -82) -> Splitter Vault (206, 6, +8)
  const owCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(208.0, 40.0, -82.0),
    new THREE.Vector3(208.0, 32.0, -56.0),
    new THREE.Vector3(208.0, 18.0, -30.0),
    new THREE.Vector3(208.0, 6.2, 8.0),
  ]);
  const intakeCutawayConduit = new THREE.Mesh(
    new THREE.TubeGeometry(owCurve, 28, 1.65, 12, false),
    new THREE.MeshStandardMaterial({
      color: 0x14b8a6,
      transparent: true,
      opacity: 0.55,
      roughness: 0.35,
    })
  );
  intakeCutawayConduit.visible = false;
  outletWorksGroup.add(intakeCutawayConduit);
  dynamicObjects.push(intakeCutawayConduit);

  // 4B. PATHWAY 1: Secondary Reservoir Feed Connection (X=+172, Z=-12..+44)
  // Crisp cyan-blue discharge pipe & plunge boil feeding Secondary Reservoir
  const secVault = new THREE.Mesh(new THREE.BoxGeometry(6.8, 6.4, 5.2), mats.damConcreteMat);
  secVault.position.set(172.0, 4.2, -12.0);
  const secPipe = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 12.0, 14), mats.darkSteelMat);
  secPipe.rotation.x = Math.PI / 2;
  secPipe.position.set(172.0, 3.6, -5.0);
  outletWorksGroup.add(secVault, secPipe);

  const secondaryFeedJetMesh = new THREE.Mesh(
    buildSlopedSpillwayWaterGeo(2.8, 3.4, 1.0, 0.25, 22.0, 14),
    nappeStreamMat.material
  );
  secondaryFeedJetMesh.position.set(172.0, 0, 0);
  secondaryFeedJetMesh.visible = false;
  secondaryFeedJetMesh.renderOrder = 4;
  outletWorksGroup.add(secondaryFeedJetMesh);
  dynamicObjects.push(secondaryFeedJetMesh);

  const secFeedCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 3.6, 1.0),
    new THREE.Vector3(0, 3.45, 13.0),
    new THREE.Vector3(0, 0.25, 22.0)
  );
  const secOuterMat = createTurbineEjectionMaterial(0.12, 'secondary', tex.secondaryWaterCascadeTex);
  const secInnerMat = createTurbineEjectionMaterial(0.72, 'secondary', tex.secondaryWaterCascadeTex);
  const secSprayMat = createTurbineEjectionMaterial(-0.2, 'secondary', tex.secondaryWaterCascadeTex);
  const secBoilMat = createTurbineBoilRingMaterial('secondary');
  const secondaryFeedJetGroup = new THREE.Group();
  secondaryFeedJetGroup.position.set(172.0, 0, 0);
  const sfOuterMesh = new THREE.Mesh(buildTaperedWaterEjectionGeo(secFeedCurve, 1.15, 0.96, 22, 16, 1.0), secOuterMat.material);
  sfOuterMesh.renderOrder = 4;
  const sfInnerMesh = new THREE.Mesh(buildTaperedWaterEjectionGeo(secFeedCurve, 0.72, 0.52, 22, 12, 1.0), secInnerMat.material);
  sfInnerMesh.renderOrder = 5;
  const sfSprayMesh = new THREE.Mesh(buildTaperedWaterEjectionGeo(secFeedCurve, 1.28, 1.65, 20, 12, 1.0), secSprayMat.material);
  sfSprayMesh.renderOrder = 6;
  secondaryFeedJetGroup.add(sfOuterMesh, sfInnerMesh, sfSprayMesh);
  secondaryFeedJetGroup.visible = false;
  outletWorksGroup.add(secondaryFeedJetGroup);
  dynamicObjects.push(secondaryFeedJetGroup);

  const secBoilGeo = new THREE.PlaneGeometry(9.6, 9.6);
  secBoilGeo.rotateX(-Math.PI / 2);
  const secondaryFeedBoilMesh = new THREE.Mesh(secBoilGeo, secBoilMat.material);
  secondaryFeedBoilMesh.position.set(172.0, 0.32, 22.0);
  secondaryFeedBoilMesh.visible = false;
  secondaryFeedBoilMesh.renderOrder = 4;
  const secondaryFeedJetUniforms: TurbineJetUniforms[] = [
    secOuterMat.uniforms,
    secInnerMat.uniforms,
    secSprayMat.uniforms,
    secBoilMat.uniforms,
  ];
  outletWorksGroup.add(secondaryFeedBoilMesh);
  dynamicObjects.push(secondaryFeedBoilMesh);

  // 4C. PATHWAY 2: Irrigation Water Distribution Canal (X=+204..+218, Z=+10..+196, Y=3.8m)
  // Visually distinct Emerald-Teal concrete aqueduct on piers + irrigated crop beds!
  const canalWallMat = mats.cleanConcreteMat;
  const canalFloor = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.9, 186.0), mats.damConcreteMat);
  canalFloor.position.set(211.0, 3.0, 103.0);
  outletWorksGroup.add(canalFloor);
  for (const cwx of [205.8, 216.2]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 186.0), canalWallMat);
    wall.position.set(cwx, 4.2, 103.0);
    outletWorksGroup.add(wall);
  }
  // Support concrete piers along canal length
  for (let pz = 18; pz <= 190; pz += 24) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(8.8, 5.2, 2.2), mats.damConcreteMat);
    pier.position.set(211.0, 0.4, pz);
    outletWorksGroup.add(pier);
  }
  // Emerald-teal animated irrigation water ribbon
  const irrigationWaterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 184.0, 8, 24),
    irrigationShader.material
  );
  irrigationWaterMesh.rotation.x = -Math.PI / 2;
  irrigationWaterMesh.position.set(211.0, 4.25, 103.0);
  irrigationWaterMesh.renderOrder = 4;
  outletWorksGroup.add(irrigationWaterMesh);
  dynamicObjects.push(irrigationWaterMesh);

  // Irrigated Agricultural Terrace Plots adjacent to Irrigation Canal (Z=95..185)
  const cropPlotGeo = new THREE.BoxGeometry(6.5, 0.35, 12.0);
  const cropRowMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.88 });
  const irrigationSprinklers = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.25, 0.9, 6),
    cropRowMat,
    24
  );
  const dummy = new THREE.Object3D();
  let spIdx = 0;
  for (let row = 0; row < 6; row++) {
    const pz = 104 + row * 14;
    const plot = new THREE.Mesh(
      cropPlotGeo,
      new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.94 })
    );
    plot.position.set(220.5, 2.4, pz);
    outletWorksGroup.add(plot);
    for (let col = 0; col < 4; col++) {
      dummy.position.set(218.2 + col * 1.4, 2.9, pz);
      dummy.updateMatrix();
      irrigationSprinklers.setMatrixAt(spIdx++, dummy.matrix);
    }
  }
  irrigationSprinklers.instanceMatrix.needsUpdate = true;
  outletWorksGroup.add(irrigationSprinklers);

  addPlaque(
    ['IRRIGATION AQUEDUCT CANAL', 'EMERALD AGRICULTURAL SUPPLY LINE'],
    211.0,
    8.2,
    58.0,
    0,
    9.5,
    2.2,
    '#064e3b',
    '#6ee7b7'
  );

  // 4D. PATHWAY 3: Downstream River Bypass Conduit (X=+180, Z=+56..+208)
  const bypassChannelFloor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.0, 152.0), mats.damConcreteMat);
  bypassChannelFloor.position.set(179.0, -0.6, 132.0);
  outletWorksGroup.add(bypassChannelFloor);

  const downstreamBypassFlowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 150.0, 6, 18),
    nappeStreamMat.material
  );
  downstreamBypassFlowMesh.rotation.x = -Math.PI / 2;
  downstreamBypassFlowMesh.position.set(179.0, 0.22, 132.0);
  downstreamBypassFlowMesh.renderOrder = 3;
  outletWorksGroup.add(downstreamBypassFlowMesh);
  dynamicObjects.push(downstreamBypassFlowMesh);

  dynamicObjects.push(rootGroup);

  return {
    rootGroup,
    eastForebayWaterMesh,
    eastDownstreamChannelWater,
    downstreamRiverBridgeWater,
    overflowWaterSheet,
    overflowPlungeFoam,
    overflowBoilUniforms: overflowBoilShader.uniforms,
    verticalGates,
    sluiceOutlets,
    mainBasinJumpFoam,
    mainBasinChannelFlow,
    eastBasinJumpFoam,
    eastBasinChannelFlow,
    intakeTrashClogMesh,
    intakeBeaconMat,
    intakeCutawayConduit,
    irrigationWaterMesh,
    irrigationSprinklers,
    secondaryFeedJetMesh,
    secondaryFeedJetGroup,
    secondaryFeedJetUniforms,
    secondaryFeedBoilMesh,
    downstreamBypassFlowMesh,
    nappeUniforms,
    hydraulicJumpUniforms: hydraulicJumpShader.uniforms,
    siltPlumeUniforms: siltPlumeShader.uniforms,
    irrigationUniforms: irrigationShader.uniforms,
    dynamicObjects,
  };
}

export function updateLargeDamWaterSystem(
  refs: LargeDamWaterSystemRefs,
  state: LargeDamWaterSystemState,
  upperWaterY: number,
  downstreamWaterY: number,
  secondaryWaterY: number,
  visMode: VisualizationMode,
  elapsed: number
): void {
  refs.eastForebayWaterMesh.position.y = upperWaterY;
  refs.eastDownstreamChannelWater.position.y = downstreamWaterY;
  refs.downstreamRiverBridgeWater.position.y = downstreamWaterY;

  for (const u of refs.nappeUniforms) {
    u.uTime.value = elapsed;
  }

  // Main Concrete Overflow Crest Sheet
  const overflowActive = state.mainOverflowFlowM3s > 0.2;
  refs.overflowWaterSheet.visible = overflowActive;
  refs.overflowPlungeFoam.visible = overflowActive;
  refs.overflowBoilUniforms.uTime.value = elapsed;
  refs.overflowBoilUniforms.uFlowIntensity.value = overflowActive
    ? THREE.MathUtils.clamp(state.mainOverflowFlowM3s / 24, 0.5, 1.25)
    : 0.0;
  if (overflowActive) {
    const s = THREE.MathUtils.clamp(0.85 + state.mainOverflowFlowM3s / 32, 0.85, 1.45);
    refs.overflowPlungeFoam.scale.set(s, s, 1);
  }

  // Vertical Lift Spillway Gates (VLG-1..3)
  for (let i = 0; i < refs.verticalGates.length; i++) {
    const vis = refs.verticalGates[i];
    const st = state.verticalLiftGates[i];
    if (!vis || !st) continue;

    const liftY = (st.opening / 100) * 6.8;
    vis.gateLeaf.position.y = vis.baseGateY + liftY;
    const cableLen = Math.max(4.0, 18.0 - liftY);
    vis.cableLeft.scale.y = cableLen / 18.0;
    vis.cableLeft.position.y = 79.0 - cableLen * 0.5;
    vis.cableRight.scale.y = cableLen / 18.0;
    vis.cableRight.position.y = 79.0 - cableLen * 0.5;

    const active = st.flowM3s > 0.15;
    vis.nappeMesh.visible = active;
    vis.jetGroup.visible = active;
    vis.plungeFoam.visible = active;
    const fNorm = active ? THREE.MathUtils.clamp(st.flowM3s / 14, 0.55, 1.25) : 0.0;
    for (let u = 0; u < vis.jetUniforms.length; u++) {
      vis.jetUniforms[u].uTime.value = elapsed;
      vis.jetUniforms[u].uFlowIntensity.value = fNorm;
    }
    if (active) {
      vis.jetGroup.scale.set(0.88 + fNorm * 0.2 + Math.sin(elapsed * 16 + i) * 0.025, 1, 1);
      const fScale = THREE.MathUtils.clamp(0.82 + st.flowM3s / 16, 0.82, 1.42);
      vis.plungeFoam.scale.set(fScale, fScale, 1);
    }

    vis.beaconMat.color.setHex(
      st.jammed ? 0xef4444 : st.opening > 5 ? 0x22d3ee : 0x22c55e
    );
  }

  // 3 Low-Level Sluice Outlets (SL-1..3)
  let anyFlush = false;
  for (let i = 0; i < refs.sluiceOutlets.length; i++) {
    const vis = refs.sluiceOutlets[i];
    const st = state.sluiceOutlets[i];
    if (!vis || !st) continue;

    const liftY = (st.opening / 100) * 3.6;
    vis.gateLeaf.position.y = vis.baseGateY + liftY;
    vis.ramRod.position.y = 8.4 + liftY * 0.65;

    const active = st.flowM3s > 0.15;
    vis.waterJetMesh.visible = active;
    vis.jetGroup.visible = active;
    vis.boilRing.visible = active;
    vis.boilRing.position.y = Math.max(0.34, downstreamWaterY + 0.28);

    const sNorm = active ? THREE.MathUtils.clamp(st.flowM3s / 3.0, 0.62, 1.25) : 0.0;
    for (let u = 0; u < vis.jetUniforms.length; u++) {
      vis.jetUniforms[u].uTime.value = elapsed;
      vis.jetUniforms[u].uFlowIntensity.value = sNorm;
    }
    if (active) {
      vis.jetGroup.scale.set(0.88 + sNorm * 0.18 + Math.sin(elapsed * 18 + i) * 0.025, 1, 1);
      const bScale = 0.84 + sNorm * 0.34 + Math.sin(elapsed * 9 + i) * 0.04;
      vis.boilRing.scale.set(bScale, bScale, 1);
    }

    const flush = active && st.sedimentFlushActive;
    vis.siltPlumeMesh.visible = flush;
    if (flush) anyFlush = true;

    vis.beaconMat.color.setHex(
      st.jammed
        ? 0xef4444
        : flush
        ? 0xd97706
        : active
        ? 0x22d3ee
        : 0x22c55e
    );
  }
  refs.siltPlumeUniforms.uTime.value = elapsed;
  refs.siltPlumeUniforms.uActive.value = anyFlush ? 1.0 : 0.0;

  // Main & East Stilling Basins Hydraulic Jump Shader
  const turb = THREE.MathUtils.clamp(state.stillingBasin.turbulenceIdx, 0, 1);
  const basinFlowNorm = THREE.MathUtils.clamp(state.stillingBasin.inflowM3s / 70, 0.05, 1.0);
  refs.hydraulicJumpUniforms.uTime.value = elapsed;
  refs.hydraulicJumpUniforms.uTurbulence.value = turb;
  refs.hydraulicJumpUniforms.uFlowIntensity.value = basinFlowNorm;

  const jumpY = Math.max(0.32, downstreamWaterY + 0.18);
  refs.mainBasinJumpFoam.position.y = jumpY;
  refs.mainBasinChannelFlow.position.y = Math.max(0.14, downstreamWaterY + 0.08);
  refs.mainBasinChannelFlow.visible = state.stillingBasin.outflowM3s > 0.5;

  const eastActive = state.mainOverflowFlowM3s + state.verticalLiftGates.reduce((s, g) => s + g.flowM3s, 0) > 0.3;
  refs.eastBasinJumpFoam.position.y = jumpY;
  refs.eastBasinJumpFoam.visible = eastActive;
  refs.eastBasinChannelFlow.position.y = Math.max(0.14, downstreamWaterY + 0.08);
  refs.eastBasinChannelFlow.visible = eastActive;

  // Outlet Works: Trash-Rack Clog Visual + Cutaway Conduit + 3 Pathways
  const clogMat = refs.intakeTrashClogMesh.material as THREE.MeshStandardMaterial;
  clogMat.opacity = THREE.MathUtils.clamp(state.outletWorks.screenClogPct / 100, 0, 0.88);
  refs.intakeBeaconMat.color.setHex(
    state.outletWorks.screenClogPct > 55
      ? 0xef4444
      : state.outletWorks.status === 'THROTTLED'
      ? 0xf59e0b
      : 0x22c55e
  );
  refs.intakeCutawayConduit.visible =
    visMode === 'xray_dam' || visMode === 'concrete_cutaway' || visMode === 'blueprint_3d';

  // Pathway 1: Secondary Feed Jet
  const secActive = state.outletWorks.secondaryFeedFlowM3s > 0.15;
  refs.secondaryFeedJetMesh.visible = secActive;
  refs.secondaryFeedJetGroup.visible = secActive;
  refs.secondaryFeedBoilMesh.visible = secActive;
  refs.secondaryFeedBoilMesh.position.y = Math.max(0.32, secondaryWaterY + 0.26);
  const sfNorm = secActive ? THREE.MathUtils.clamp(state.outletWorks.secondaryFeedFlowM3s / 2.8, 0.58, 1.25) : 0.0;
  for (let u = 0; u < refs.secondaryFeedJetUniforms.length; u++) {
    refs.secondaryFeedJetUniforms[u].uTime.value = elapsed;
    refs.secondaryFeedJetUniforms[u].uFlowIntensity.value = sfNorm;
  }
  if (secActive) {
    refs.secondaryFeedJetGroup.scale.set(0.88 + sfNorm * 0.18 + Math.sin(elapsed * 18) * 0.025, 1, 1);
    const sfBoilScale = 0.82 + sfNorm * 0.34 + Math.sin(elapsed * 9) * 0.04;
    refs.secondaryFeedBoilMesh.scale.set(sfBoilScale, sfBoilScale, 1);
  }

  // Pathway 2: Irrigation Aqueduct Canal
  refs.irrigationUniforms.uTime.value = elapsed;
  refs.irrigationUniforms.uFlow.value = THREE.MathUtils.clamp(
    state.outletWorks.irrigationFlowM3s / 14,
    0.05,
    1.0
  );
  refs.irrigationWaterMesh.visible = state.outletWorks.irrigationFlowM3s > 0.05;

  // Pathway 3: Downstream Bypass Flow
  refs.downstreamBypassFlowMesh.visible = state.outletWorks.downstreamBypassFlowM3s > 0.15;
  refs.downstreamBypassFlowMesh.position.y = Math.max(0.16, downstreamWaterY + 0.1);
}
