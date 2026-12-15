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
import {
  CompositeDamState,
  VisualizationMode,
} from './types';
import type { FloorZone, InteractiveZone, RampZone, WallBox } from './worldBuilder';

export interface CompositeSpillwayGateVisual {
  gateLeafPivot: THREE.Group;
  hoistRod: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  nappeMesh: THREE.Mesh;
  jetGroup: THREE.Group;
  jetUniforms: TurbineJetUniforms[];
  plungeFoam: THREE.Mesh;
  wakeMesh: THREE.Mesh;
  damageCrack: THREE.Mesh;
  baseX: number;
}

export interface CompositeRiprapZoneVisual {
  id: 'abutment' | 'downstream_banks' | 'earthen_upstream';
  instancedMesh: THREE.InstancedMesh;
  baseMatrices: THREE.Matrix4[];
  slumpVectors: THREE.Vector3[];
  beaconMat: THREE.MeshBasicMaterial;
}

export interface CompositeDamFeatureRefs {
  rootGroup: THREE.Group;
  eastUpperWaterMesh: THREE.Mesh;
  eastLowerWaterMesh: THREE.Mesh;
  auxTailraceWaterMesh: THREE.Mesh;
  auxFlowMesh: THREE.Mesh;
  auxJetGroup: THREE.Group;
  auxJetUniforms: TurbineJetUniforms[];
  auxPlungeFoam: THREE.Mesh;
  auxDamageMarker: THREE.Mesh;
  spillwayGates: CompositeSpillwayGateVisual[];
  conduitHandwheel: THREE.Group;
  conduitCutawayPipe: THREE.Mesh;
  conduitCoreFlowMesh: THREE.Mesh;
  conduitChuteFlowMesh: THREE.Mesh;
  conduitJetGroup: THREE.Group;
  conduitJetUniforms: TurbineJetUniforms[];
  conduitPlungeFoam: THREE.Mesh;
  conduitDamageMarker: THREE.Mesh;
  conduitBeaconMat: THREE.MeshBasicMaterial;
  earthenSeepageMesh: THREE.Mesh;
  riprapZones: CompositeRiprapZoneVisual[];
  nappeUniforms: DamBreakWaveUniforms[];
  dynamicObjects: THREE.Object3D[];
}

const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpSlumpOffset = new THREE.Vector3();

function seededRand(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function buildChuteWaterGeometry(
  width: number,
  startY: number,
  startZ: number,
  endY: number,
  endZ: number,
  segsZ = 22
): THREE.BufferGeometry {
  const segX = 12;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((segX + 1) * (segsZ + 1) * 3);
  const uvs = new Float32Array((segX + 1) * (segsZ + 1) * 2);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  for (let iz = 0; iz <= segsZ; iz++) {
    const v = iz / segsZ;
    const z = THREE.MathUtils.lerp(startZ, endZ, v);
    const y = THREE.MathUtils.lerp(startY, endY, Math.pow(v, 1.08));
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width;
      positions[ptr++] = x;
      positions[ptr++] = y + Math.sin(u * Math.PI) * 0.14;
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

function buildOgeeNappeGeometry(width: number): THREE.BufferGeometry {
  const segX = 10;
  const segV = 18;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((segX + 1) * (segV + 1) * 3);
  const uvs = new Float32Array((segX + 1) * (segV + 1) * 2);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Flows from spillway crest Z=-37.5, Y=57.2 down curved ogee face to Z=+9.5, Y=0.4
    const z = THREE.MathUtils.lerp(-37.5, 9.5, Math.pow(v, 0.88));
    const y = THREE.MathUtils.lerp(57.2, 0.35, 0.25 * v + 0.75 * v * v);
    const flare = 1.0 + v * 0.18;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width * flare;
      positions[ptr++] = x;
      positions[ptr++] = y + Math.sin(u * Math.PI) * 0.22;
      positions[ptr++] = z;
      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iv * (segX + 1) + ix;
      const b = a + 1;
      const c = (iv + 1) * (segX + 1) + ix;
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

export function buildCompositeDamFeatures(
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
): CompositeDamFeatureRefs {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'Composite Dam Architectural Complex';
  scene.add(rootGroup);

  const dynamicObjects: THREE.Object3D[] = [];
  const nappeUniforms: DamBreakWaveUniforms[] = [];

  const nappeStreamMat = createSpillwayNappeMaterial(true);
  const nappeFoamMat = createSpillwayNappeMaterial(false);
  nappeUniforms.push(nappeStreamMat.uniforms, nappeFoamMat.uniforms);

  const addPlaque = (
    lines: string[],
    x: number,
    y: number,
    z: number,
    rotY = 0,
    w = 9.5,
    h = 2.6,
    bg = '#0f172a',
    fg = '#e2e8f0'
  ) => {
    const signTex = tex.createSignTexture(lines, { bg, fg, width: 512, height: 150, fontSize: 38 });
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.35, h + 0.35, 0.28),
      mats.darkSteelMat
    );
    frame.position.set(x, y, z);
    frame.rotation.y = rotY;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
    );
    face.position.set(x + Math.sin(rotY) * 0.16, y, z + Math.cos(rotY) * 0.16);
    face.rotation.y = rotY;
    rootGroup.add(frame, face);
  };

  // =========================================================
  // 1. WATER EXTENSIONS FOR EAST WING (PRIMARY & DOWNSTREAM TAILRACE)
  // =========================================================
  const eastUpperGeo = new THREE.PlaneGeometry(117, 198.9, 28, 44);
  eastUpperGeo.rotateX(-Math.PI / 2);
  const eastUpperWaterMesh = new THREE.Mesh(eastUpperGeo, waterMaterial);
  eastUpperWaterMesh.position.set(173.5, 58, -145.55);
  eastUpperWaterMesh.receiveShadow = true;
  eastUpperWaterMesh.renderOrder = 2;
  rootGroup.add(eastUpperWaterMesh);
  dynamicObjects.push(eastUpperWaterMesh);

  const eastLowerGeo = new THREE.PlaneGeometry(99, 195, 24, 44);
  eastLowerGeo.rotateX(-Math.PI / 2);
  const eastLowerWaterMesh = new THREE.Mesh(eastLowerGeo, waterMaterial);
  eastLowerWaterMesh.position.set(165.5, 0, 107.5);
  eastLowerWaterMesh.receiveShadow = true;
  eastLowerWaterMesh.renderOrder = 2;
  rootGroup.add(eastLowerWaterMesh);
  dynamicObjects.push(eastLowerWaterMesh);

  const auxTailGeo = new THREE.PlaneGeometry(23, 26, 8, 8);
  auxTailGeo.rotateX(-Math.PI / 2);
  const auxTailraceWaterMesh = new THREE.Mesh(auxTailGeo, waterMaterial);
  auxTailraceWaterMesh.position.set(-141.5, 0, 29);
  auxTailraceWaterMesh.receiveShadow = true;
  rootGroup.add(auxTailraceWaterMesh);
  dynamicObjects.push(auxTailraceWaterMesh);

  // =========================================================
  // 2. HYDROPOWER PLANT INTEGRATION TRIM (X=-42..+12, preserves all doors/ramps/catwalk)
  // =========================================================
  addPlaque(
    ['HYDROPOWER PLANT', '5-UNIT TURBINE HALL & INTAKE PENSTOCKS'],
    -15,
    21.6,
    -7.9,
    0,
    14.5,
    3.1,
    '#0c4a6e',
    '#e0f2fe'
  );
  // Tailrace concrete framing wing buttress tying Powerhouse cleanly toward East Spillway apron
  const phTie = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.2, 12.0), mats.damConcreteMat);
  phTie.position.set(13.2, 4.0, -14.0);
  phTie.castShadow = true;
  phTie.receiveShadow = true;
  rootGroup.add(phTie);
  walls.push({ minX: 12.1, maxX: 14.3, minY: -0.1, maxY: 7.95, minZ: -20.0, maxZ: -8.0 });

  // =========================================================
  // 3. LEFT-FLANK AUXILIARY SPILLWAY (X=-156..-130, Z=-68..+38)
  // =========================================================
  const auxGroup = new THREE.Group();
  auxGroup.name = 'Left Auxiliary Spillway';
  rootGroup.add(auxGroup);

  // Concrete Overflow Weir Entrance & Abutment Crest Walkway at X=-149.2..-134.8, Z=-62..-52
  const auxWeirSlab = new THREE.Mesh(new THREE.BoxGeometry(14.4, 9.2, 10.0), mats.damConcreteMat);
  auxWeirSlab.position.set(-142.0, 56.6, -57.0); // top Y = 61.2m
  auxWeirSlab.castShadow = true;
  auxWeirSlab.receiveShadow = true;
  auxGroup.add(auxWeirSlab);
  walls.push({ minX: -149.2, maxX: -134.8, minY: 52.0, maxY: 61.2, minZ: -62.0, maxZ: -52.0 });

  const auxWeirLip = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 14.0, 12), mats.cleanConcreteMat);
  auxWeirLip.rotation.z = Math.PI / 2;
  auxWeirLip.position.set(-142.0, 61.2, -59.5);
  auxGroup.add(auxWeirLip);

  // Training Wing Walls around Weir & Sloped Chute (X=-149..-133, Z=-54..+26)
  const chuteRunZ = 80.0; // -54 -> +26
  const chuteDropY = 59.8; // 61.2 -> 1.4
  const chuteLen = Math.hypot(chuteRunZ, chuteDropY);
  const chuteAngle = Math.atan2(chuteDropY, chuteRunZ);

  const auxChuteFloor = new THREE.Mesh(
    new THREE.BoxGeometry(14.0, 1.8, chuteLen),
    mats.damConcreteMat
  );
  auxChuteFloor.position.set(-142.0, (61.2 + 1.4) * 0.5 - 0.9, (-54 + 26) * 0.5);
  auxChuteFloor.rotation.x = chuteAngle;
  auxChuteFloor.receiveShadow = true;
  auxGroup.add(auxChuteFloor);

  for (const wallX of [-149.2, -134.8]) {
    const cWall = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 4.8, chuteLen + 2.0),
      mats.cleanConcreteMat
    );
    cWall.position.set(wallX, (61.2 + 1.4) * 0.5 + 1.4, (-54 + 26) * 0.5);
    cWall.rotation.x = chuteAngle;
    cWall.castShadow = true;
    auxGroup.add(cWall);
    walls.push({ minX: wallX - 0.7, maxX: wallX + 0.7, minY: 0, maxY: 64.0, minZ: -55.0, maxZ: 27.0 });
  }

  // Concrete chute dissipation basin at Z=+22..+32
  const auxBasinFloor = new THREE.Mesh(new THREE.BoxGeometry(18.0, 2.2, 12.0), mats.damConcreteMat);
  auxBasinFloor.position.set(-142.0, -0.5, 29.0);
  auxGroup.add(auxBasinFloor);
  for (const bx of [-146, -142, -138]) {
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 1.8), mats.cleanConcreteMat);
    baffle.position.set(bx, 1.2, 26.5);
    auxGroup.add(baffle);
  }

  // Walkable Aux Spillway Inspection Catwalk joining West Dam Crest (X=-130, Y=70.2)
  const auxCatwalk = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.7, 12.0), mats.cleanConcreteMat);
  auxCatwalk.position.set(-134.1, 69.85, -39.0);
  auxGroup.add(auxCatwalk);
  floors.push({
    minX: -138.2,
    maxX: -130.0,
    minZ: -45.0,
    maxZ: -33.0,
    y: 70.2,
    name: 'Auxiliary Spillway Inspection Deck',
  });

  // Weir Control Kiosk & [E] Interactive
  const auxConsole = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.2), mats.darkSteelMat);
  auxConsole.position.set(-134.5, 70.9, -41.5);
  auxGroup.add(auxConsole);
  interactives.push({
    id: 'aux_spillway_ctrl',
    label: 'Auxiliary Spillway Weir & Chute',
    actionText: 'Inspect / Clear Auxiliary Spillway Weir',
    type: 'aux_spillway',
    position: new THREE.Vector3(-134.5, 70.2, -40.5),
    radius: 4.5,
  });

  // Animated water flow sheet & plunge foam down Aux Spillway
  const auxFlowGeo = buildChuteWaterGeometry(12.6, 61.3, -58.5, 0.8, 27.5, 24);
  const auxFlowMesh = new THREE.Mesh(auxFlowGeo, nappeStreamMat.material);
  auxFlowMesh.position.set(-142.0, 0, 0);
  auxFlowMesh.visible = false;
  auxFlowMesh.renderOrder = 3;
  auxGroup.add(auxFlowMesh);
  dynamicObjects.push(auxFlowMesh);

  const auxJetCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 61.5, -58.5),
    new THREE.Vector3(0, 44.5, -14.0),
    new THREE.Vector3(0, 0.35, 29.0)
  );
  const auxOuterGeo = buildTaperedWaterEjectionGeo(auxJetCurve, 2.2, 2.8, 26, 14, 2.2);
  const auxInnerGeo = buildTaperedWaterEjectionGeo(auxJetCurve, 1.35, 1.7, 26, 12, 2.0);
  const auxOuterMat = createTurbineEjectionMaterial(0.12, 'secondary', tex.secondaryWaterCascadeTex);
  const auxInnerMat = createTurbineEjectionMaterial(0.68, 'secondary', tex.secondaryWaterCascadeTex);
  const auxBoilMat = createTurbineBoilRingMaterial('secondary');
  const auxJetGroup = new THREE.Group();
  auxJetGroup.position.set(-142.0, 0, 0);
  const auxOuterMesh = new THREE.Mesh(auxOuterGeo, auxOuterMat.material);
  auxOuterMesh.renderOrder = 3;
  const auxInnerMesh = new THREE.Mesh(auxInnerGeo, auxInnerMat.material);
  auxInnerMesh.renderOrder = 4;
  auxJetGroup.add(auxOuterMesh, auxInnerMesh);
  auxJetGroup.visible = false;
  auxGroup.add(auxJetGroup);
  dynamicObjects.push(auxJetGroup);

  const auxPlungeGeo = new THREE.PlaneGeometry(15.2, 15.2);
  auxPlungeGeo.rotateX(-Math.PI / 2);
  const auxPlungeFoam = new THREE.Mesh(auxPlungeGeo, auxBoilMat.material);
  auxPlungeFoam.position.set(-142.0, 0.25, 29.0);
  auxPlungeFoam.visible = false;
  auxPlungeFoam.renderOrder = 3;
  auxGroup.add(auxPlungeFoam);
  dynamicObjects.push(auxPlungeFoam);
  const auxJetUniforms: TurbineJetUniforms[] = [auxOuterMat.uniforms, auxInnerMat.uniforms, auxBoilMat.uniforms];

  const auxDamageMarker = new THREE.Mesh(
    new THREE.DodecahedronGeometry(3.2, 0),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.92 })
  );
  auxDamageMarker.position.set(-142.0, 62.6, -54.0);
  auxDamageMarker.visible = false;
  auxGroup.add(auxDamageMarker);
  dynamicObjects.push(auxDamageMarker);

  addPlaque(
    ['AUXILIARY SPILLWAY', 'WEST ABUTMENT OVERFLOW CHUTE'],
    -136.0,
    74.2,
    -44.0,
    0,
    9.2,
    2.4,
    '#0f172a',
    '#38bdf8'
  );

  // =========================================================
  // 4. CONCRETE DAM EXTENSION + 5 SPILLWAY GATES (X=+110..+158, Z=-44..-32)
  // =========================================================
  const spillwayGroup = new THREE.Group();
  spillwayGroup.name = 'Concrete Dam 5-Bay Spillway';
  rootGroup.add(spillwayGroup);

  // Transition Concrete Monolith Wing (X=+110..+117.6, Y=0..67.8) matching battered Dam Monolith profile
  const transShape = new THREE.Shape();
  transShape.moveTo(-13, 0);
  transShape.lineTo(6, 0);
  transShape.lineTo(6, 22);
  transShape.lineTo(8.2, 24);
  transShape.lineTo(6, 67.8);
  transShape.lineTo(-6, 67.8);
  transShape.closePath();
  const transGeo = new THREE.ExtrudeGeometry(transShape, { depth: 7.6, bevelEnabled: false });
  transGeo.translate(0, 0, -3.8);
  transGeo.rotateY(-Math.PI / 2);
  transGeo.computeVertexNormals();
  const eastTransitionWall = new THREE.Mesh(transGeo, mats.damConcreteMat);
  eastTransitionWall.position.set(113.8, 0, -38.0);
  eastTransitionWall.castShadow = true;
  eastTransitionWall.receiveShadow = true;
  spillwayGroup.add(eastTransitionWall);
  walls.push({ minX: 110.0, maxX: 117.6, minY: 0, maxY: 67.8, minZ: -44.0, maxZ: -32.0 });

  // Ogee Concrete Spillway Weir Body & Curved Chute (X=+120..+158, Z=-44..+10)
  const ogeeShape = new THREE.Shape();
  ogeeShape.moveTo(-12, 0);
  ogeeShape.lineTo(48, 0);
  ogeeShape.lineTo(48, 1.5);
  ogeeShape.lineTo(26, 22.0);
  ogeeShape.lineTo(6, 56.5);
  ogeeShape.lineTo(-4, 56.5);
  ogeeShape.lineTo(-12, 0);
  const ogeeGeo = new THREE.ExtrudeGeometry(ogeeShape, { depth: 38.0, bevelEnabled: false });
  ogeeGeo.translate(0, 0, -19.0);
  ogeeGeo.rotateY(-Math.PI / 2);
  ogeeGeo.computeVertexNormals();
  const ogeeMesh = new THREE.Mesh(ogeeGeo, mats.damConcreteMat);
  ogeeMesh.position.set(139.0, 0, -38.0);
  ogeeMesh.castShadow = true;
  ogeeMesh.receiveShadow = true;
  spillwayGroup.add(ogeeMesh);
  walls.push({ minX: 120.0, maxX: 158.0, minY: 0, maxY: 56.5, minZ: -44.0, maxZ: -32.0 });

  // Spillway Chute Sloped Concrete Wing Retaining Abutments + Stepped Chute Ribs + Stilling Basin Baffle Blocks
  const wingChuteShape = new THREE.Shape();
  wingChuteShape.moveTo(-4, 0);
  wingChuteShape.lineTo(50, 0);
  wingChuteShape.lineTo(26, 28.0);
  wingChuteShape.lineTo(6, 62.0);
  wingChuteShape.lineTo(-4, 62.0);
  wingChuteShape.closePath();
  const wingChuteGeo = new THREE.ExtrudeGeometry(wingChuteShape, { depth: 2.6, bevelEnabled: false });
  wingChuteGeo.translate(0, 0, -1.3);
  wingChuteGeo.rotateY(-Math.PI / 2);
  wingChuteGeo.computeVertexNormals();
  for (const twx of [118.9, 159.1]) {
    const tWall = new THREE.Mesh(wingChuteGeo, mats.cleanConcreteMat);
    tWall.position.set(twx, 0, -38.0);
    tWall.castShadow = true;
    tWall.receiveShadow = true;
    spillwayGroup.add(tWall);
    walls.push({ minX: twx - 1.3, maxX: twx + 1.3, minY: 0, maxY: 62.0, minZ: -40.0, maxZ: 12.0 });
  }
  // Stepped concrete energy-dissipator ribs down the ogee spillway face
  for (let s = 0; s < 8; s++) {
    const t = (s + 0.5) / 8;
    const stepY = THREE.MathUtils.lerp(52.0, 4.0, t);
    const stepZ = THREE.MathUtils.lerp(-30.0, 7.5, t);
    const stepRib = new THREE.Mesh(new THREE.BoxGeometry(36.5, 1.1, 2.2), mats.cleanConcreteMat);
    stepRib.position.set(139.0, stepY, stepZ);
    stepRib.receiveShadow = true;
    spillwayGroup.add(stepRib);
  }
  const stillingFloor = new THREE.Mesh(new THREE.BoxGeometry(40.0, 2.0, 17.5), mats.damConcreteMat);
  stillingFloor.position.set(139.0, -1.6, 15.75);
  spillwayGroup.add(stillingFloor);
  for (let bi = 0; bi < 8; bi++) {
    const bBlock = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.4), mats.cleanConcreteMat);
    bBlock.position.set(123.5 + bi * 4.4, -0.35, 16.5);
    spillwayGroup.add(bBlock);
  }
  // Walkable Steel Truss Stilling Basin Observation Bridge (X=117.5..160.5, Z=22.0, Y=6.4) + Access Stairs
  const sbDeck = new THREE.Mesh(new THREE.BoxGeometry(43.0, 0.55, 3.6), mats.steelMat);
  sbDeck.position.set(139.0, 6.125, 22.0);
  sbDeck.castShadow = true;
  spillwayGroup.add(sbDeck);
  for (const rz of [20.3, 23.7]) {
    const sbRail = new THREE.Mesh(new THREE.BoxGeometry(43.0, 1.0, 0.14), mats.darkSteelMat);
    sbRail.position.set(139.0, 6.9, rz);
    spillwayGroup.add(sbRail);
    walls.push({ minX: 117.5, maxX: 160.5, minY: 6.4, maxY: 7.5, minZ: rz - 0.12, maxZ: rz + 0.12 });
  }
  for (const px of [118.2, 159.8]) {
    const sbPier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7.6, 4.0), mats.damConcreteMat);
    sbPier.position.set(px, 2.2, 22.0);
    spillwayGroup.add(sbPier);
  }
  floors.push({ minX: 117.5, maxX: 160.5, minZ: 20.2, maxZ: 23.8, y: 6.4, name: 'Concrete Spillway Stilling Basin Bridge' });

  // Continuous Concrete Crest Roadway & Side Parapets spanning X=+110..+158 at Y=70.2
  const eastConcDeck = new THREE.Mesh(new THREE.BoxGeometry(48.0, 2.4, 12.0), mats.damConcreteMat);
  eastConcDeck.position.set(134.0, 69.0, -36.6);
  const eastConcRoad = new THREE.Mesh(new THREE.BoxGeometry(48.0, 0.14, 7.8), mats.roadMat);
  eastConcRoad.position.set(134.0, 70.22, -37.2);
  spillwayGroup.add(eastConcDeck, eastConcRoad);
  floors.push({
    minX: 105.0,
    maxX: 158.0,
    minZ: -42.5,
    maxZ: -31.8,
    y: 70.2,
    name: 'Concrete Spillway Crest Road',
  });

  // Guardrails along Spillway Crest (solid!)
  for (const rz of [-42.2, -32.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(48.0, 1.05, 0.45), mats.darkSteelMat);
    rail.position.set(134.0, 70.72, rz);
    spillwayGroup.add(rail);
    walls.push({ minX: 110.0, maxX: 158.0, minY: 70.2, maxY: 71.3, minZ: rz - 0.25, maxZ: rz + 0.25 });
  }

  // 6 Tapered Architectural Concrete Spillway Piers + Overhead Yellow Hoist Gantry + 5 Radial Tainter Gates
  const yellowGantryMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.36,
    metalness: 0.38,
  });
  const pierXs = [121.0, 128.2, 135.4, 142.6, 149.8, 157.0];
  const tallPierShape = new THREE.Shape();
  tallPierShape.moveTo(-6.8, 0);
  tallPierShape.lineTo(7.4, 0);
  tallPierShape.lineTo(5.6, 18.8);
  tallPierShape.lineTo(-6.8, 18.8);
  tallPierShape.closePath();
  const tallPierGeo = new THREE.ExtrudeGeometry(tallPierShape, { depth: 1.65, bevelEnabled: false });
  tallPierGeo.translate(0, 0, -0.825);
  tallPierGeo.rotateY(-Math.PI / 2);
  tallPierGeo.computeVertexNormals();
  for (const px of pierXs) {
    const pier = new THREE.Mesh(tallPierGeo, mats.cleanConcreteMat);
    pier.position.set(px, 49.0, -37.2);
    pier.castShadow = true;
    pier.receiveShadow = true;
    spillwayGroup.add(pier);
    walls.push({ minX: px - 0.85, maxX: px + 0.85, minY: 56.5, maxY: 67.8, minZ: -44.0, maxZ: -30.0 });
    const gantryPost = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.45, 1.1), yellowGantryMat);
    gantryPost.position.set(px, 71.925, -41.0);
    spillwayGroup.add(gantryPost);
    walls.push({ minX: px - 0.45, maxX: px + 0.45, minY: 70.2, maxY: 73.65, minZ: -41.55, maxZ: -40.45 });
  }
  const gantryBridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(38.5, 0.9, 1.4), yellowGantryMat);
  gantryBridgeBeam.position.set(139.0, 74.1, -41.0);
  const gantryTopRail = new THREE.Mesh(new THREE.BoxGeometry(38.5, 0.25, 1.8), mats.darkSteelMat);
  gantryTopRail.position.set(139.0, 74.65, -41.0);
  spillwayGroup.add(gantryBridgeBeam, gantryTopRail);
  walls.push({ minX: 119.75, maxX: 158.25, minY: 73.65, maxY: 74.8, minZ: -41.9, maxZ: -40.1 });

  const spillwayGates: CompositeSpillwayGateVisual[] = [];
  const tainterMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    normalMap: tex.brushedMetal.normalMap,
    roughness: 0.34,
    metalness: 0.84,
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.4,
    metalness: 0.55,
  });

  const sdSpillCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 57.6, -34.0),
    new THREE.Vector3(0, 41.5, -5.0),
    new THREE.Vector3(0, 0.25, 11.5)
  );
  const sdOuterGeo = buildTaperedWaterEjectionGeo(sdSpillCurve, 1.55, 1.38, 28, 16, 1.48);
  const sdInnerGeo = buildTaperedWaterEjectionGeo(sdSpillCurve, 0.96, 0.78, 28, 14, 1.35);
  const sdSprayGeo = buildTaperedWaterEjectionGeo(sdSpillCurve, 1.72, 2.25, 24, 14, 1.52);
  const sdBoilGeo = new THREE.PlaneGeometry(10.6, 10.6);
  sdBoilGeo.rotateX(-Math.PI / 2);
  const sdWakeGeo = new THREE.PlaneGeometry(6.4, 16.0, 1, 8);
  sdWakeGeo.rotateX(-Math.PI / 2);
  const sdWakeUv = sdWakeGeo.attributes.uv;
  for (let u = 0; u < sdWakeUv.count; u++) {
    sdWakeUv.setY(u, 1.0 - sdWakeUv.getY(u));
  }

  for (let gi = 0; gi < 5; gi++) {
    const gx = (pierXs[gi] + pierXs[gi + 1]) * 0.5;
    const pivot = new THREE.Group();
    pivot.position.set(gx, 62.5, -35.2); // trunnion pivot point downstream

    // Curved Tainter Skinplate Shield + Structural Steel Ribs
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(5.8, 5.8, 5.7, 14, 1, true, -Math.PI * 0.28, Math.PI * 0.56),
      tainterMat
    );
    shield.rotation.z = Math.PI / 2;
    shield.position.set(0, -3.4, -3.8);
    pivot.add(shield);

    for (const ry of [-4.6, -3.2, -1.8]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 0.35), mats.steelMat);
      rib.position.set(0, ry, -9.55);
      pivot.add(rib);
    }

    for (const ax of [-2.4, 2.4]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.35, 5.6), armMat);
      arm.position.set(ax, -2.5, -2.6);
      arm.rotation.x = 0.42;
      pivot.add(arm);
    }
    spillwayGroup.add(pivot);
    dynamicObjects.push(pivot);

    // Overhead hydraulic hoist pedestal + winch drum on Crest North Edge
    const hoistPedestal = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 1.5), yellowGantryMat);
    hoistPedestal.position.set(gx, 71.1, -40.8);
    const hoistRod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7.6, 8), mats.steelMat);
    hoistRod.position.set(gx, 66.5, -40.2);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), beaconMat);
    beacon.position.set(gx, 72.3, -40.8);
    spillwayGroup.add(hoistPedestal, hoistRod, beacon);
    dynamicObjects.push(hoistRod);

    // Parabolic Waterfall Nappe + Multi-Layer Cyan Ejection Torrent & Radial Boil Ring
    const nappeMesh = new THREE.Mesh(buildOgeeNappeGeometry(5.5), nappeStreamMat.material);
    nappeMesh.position.set(gx, 0, 0);
    nappeMesh.visible = false;
    nappeMesh.renderOrder = 3;
    spillwayGroup.add(nappeMesh);
    dynamicObjects.push(nappeMesh);

    const sdOuter = createTurbineEjectionMaterial(0.14, 'secondary', tex.secondaryWaterCascadeTex);
    const sdInner = createTurbineEjectionMaterial(0.72, 'secondary', tex.secondaryWaterCascadeTex);
    const sdSpray = createTurbineEjectionMaterial(-0.18, 'secondary', tex.secondaryWaterCascadeTex);
    const sdWakeMat = createTurbineEjectionMaterial(0.28, 'secondary', tex.secondaryWaterCascadeTex);
    const sdBoil = createTurbineBoilRingMaterial('secondary');

    const jetGroup = new THREE.Group();
    jetGroup.position.set(gx, 0, 0);
    const sdOuterMesh = new THREE.Mesh(sdOuterGeo, sdOuter.material);
    sdOuterMesh.renderOrder = 3;
    const sdInnerMesh = new THREE.Mesh(sdInnerGeo, sdInner.material);
    sdInnerMesh.renderOrder = 4;
    const sdSprayMesh = new THREE.Mesh(sdSprayGeo, sdSpray.material);
    sdSprayMesh.renderOrder = 5;
    const sdWakeMesh = new THREE.Mesh(sdWakeGeo, sdWakeMat.material);
    sdWakeMesh.position.set(0, 0.26, 19.5);
    sdWakeMesh.renderOrder = 2;
    jetGroup.add(sdOuterMesh, sdInnerMesh, sdSprayMesh, sdWakeMesh);
    jetGroup.visible = false;
    spillwayGroup.add(jetGroup);
    dynamicObjects.push(jetGroup);

    const plungeFoam = new THREE.Mesh(sdBoilGeo, sdBoil.material);
    plungeFoam.position.set(gx, 0.28, 11.5);
    plungeFoam.visible = false;
    plungeFoam.renderOrder = 3;
    spillwayGroup.add(plungeFoam);
    dynamicObjects.push(plungeFoam);

    const damageCrack = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 4.6),
      new THREE.MeshBasicMaterial({
        map: tex.crackDecal,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    damageCrack.position.set(gx, 60.5, -33.2);
    damageCrack.visible = false;
    spillwayGroup.add(damageCrack);
    dynamicObjects.push(damageCrack);

    interactives.push({
      id: `composite_spillway_gate_${gi + 1}`,
      label: `Spillway Gate SD-SG${gi + 1}`,
      actionText: `Operate / Repair Spillway Gate #${gi + 1}`,
      type: 'spillway_gate',
      targetIndex: gi,
      position: new THREE.Vector3(gx, 70.2, -37.2),
      radius: 4.2,
    });

    spillwayGates.push({
      gateLeafPivot: pivot,
      hoistRod,
      beaconMat,
      nappeMesh,
      jetGroup,
      jetUniforms: [sdOuter.uniforms, sdInner.uniforms, sdSpray.uniforms, sdWakeMat.uniforms, sdBoil.uniforms],
      plungeFoam,
      wakeMesh: sdWakeMesh,
      damageCrack,
      baseX: gx,
    });
  }

  addPlaque(
    ['CONCRETE DAM · 5 SPILLWAY GATES', 'RADIAL TAINTER GATES (SD-SG1 TO SG5)'],
    139.0,
    75.2,
    -35.0,
    0,
    13.5,
    2.8,
    '#111827',
    '#38bdf8'
  );

  // =========================================================
  // 5. EARTHEN DAM WING (X=+158..+228, Z=-56..-16, CREST Y=70.2)
  // =========================================================
  const earthenGroup = new THREE.Group();
  earthenGroup.name = 'Earthen Dam Wing';
  rootGroup.add(earthenGroup);

  const turfMat = new THREE.MeshStandardMaterial({
    color: 0x3b6e31,
    normalMap: tex.rockCliff.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
    metalness: 0.02,
  });
  const clayCoreMat = new THREE.MeshStandardMaterial({
    color: 0x71563b,
    roughness: 0.95,
    metalness: 0.02,
  });

  // Trapezoidal Earthfill Prism spanning X=+158..+228
  const earthShape = new THREE.Shape();
  earthShape.moveTo(-22.0, 0);
  earthShape.lineTo(22.0, 0);
  earthShape.lineTo(6.0, 69.8);
  earthShape.lineTo(-6.0, 69.8);
  earthShape.closePath();
  const earthGeo = new THREE.ExtrudeGeometry(earthShape, { depth: 66.8, bevelEnabled: false });
  earthGeo.translate(0, 0, -33.4);
  earthGeo.rotateY(-Math.PI / 2);
  earthGeo.computeVertexNormals();
  const earthEmbankment = new THREE.Mesh(earthGeo, turfMat);
  earthEmbankment.position.set(193.8, 0, -37.2);
  earthEmbankment.castShadow = true;
  earthEmbankment.receiveShadow = true;
  earthenGroup.add(earthEmbankment);

  // Clay Impervious Core Plinth (hidden under embankment until cutaway inspection)
  const clayCore = new THREE.Mesh(new THREE.BoxGeometry(65.0, 66.0, 4.8), clayCoreMat);
  clayCore.position.set(193.8, 33.0, -37.2);
  clayCore.visible = false;
  earthenGroup.add(clayCore);

  // Solid collision for Earthen Dam body + Continuous Crest Service Road X=+158..+226, Y=70.2
  walls.push({ minX: 160.4, maxX: 227.2, minY: 0, maxY: 69.8, minZ: -52.0, maxZ: -20.0 });
  const earthenCrestRoad = new THREE.Mesh(new THREE.BoxGeometry(68.0, 0.4, 9.6), mats.roadMat);
  earthenCrestRoad.position.set(192.0, 70.0, -37.2);
  earthenCrestRoad.receiveShadow = true;
  earthenGroup.add(earthenCrestRoad);
  floors.push({
    minX: 158.0,
    maxX: 226.0,
    minZ: -42.5,
    maxZ: -31.8,
    y: 70.2,
    name: 'Earthen Dam Crest Road',
  });

  // Crest guardrails along Earthen Dam (leaving X=189.6..194.4 open on North Z=-42.2 for Intake Tower Bridge!)
  const southEarthRail = new THREE.Mesh(new THREE.BoxGeometry(68.0, 1.0, 0.4), mats.darkSteelMat);
  southEarthRail.position.set(192.0, 70.7, -32.2);
  const northEarthRailW = new THREE.Mesh(new THREE.BoxGeometry(31.6, 1.0, 0.4), mats.darkSteelMat);
  northEarthRailW.position.set(173.8, 70.7, -42.2);
  const northEarthRailE = new THREE.Mesh(new THREE.BoxGeometry(31.6, 1.0, 0.4), mats.darkSteelMat);
  northEarthRailE.position.set(210.2, 70.7, -42.2);
  earthenGroup.add(southEarthRail, northEarthRailW, northEarthRailE);

  // Earthen Seepage/Saturation Warning Decal on Downstream Slope
  const earthenSeepageMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(36.0, 14.0),
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  earthenSeepageMesh.position.set(193.0, 26.0, -25.2);
  earthenSeepageMesh.rotation.x = -0.22;
  earthenSeepageMesh.visible = false;
  earthenGroup.add(earthenSeepageMesh);
  dynamicObjects.push(earthenSeepageMesh);

  addPlaque(
    ['EARTHEN DAM WING', 'ZONES EARTHFILL EMBANKMENT & CLAY CORE'],
    208.0,
    74.2,
    -35.0,
    0,
    11.5,
    2.5,
    '#14532d',
    '#dcfce7'
  );

  // =========================================================
  // 6. RESERVOIR INTAKE TOWER + UNDERGROUND CONDUIT PIPE + CONDUIT OUTLET PIPE (X=+192)
  // =========================================================
  const conduitGroup = new THREE.Group();
  conduitGroup.name = 'Intake Tower & Underground Conduit System';
  rootGroup.add(conduitGroup);

  // 6A. Reservoir Intake Tower at (192, 0..77, -82)
  const intakeShaftLower = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.6, 12.0, 8), mats.damConcreteMat);
  intakeShaftLower.position.set(192.0, 32.0, -82.0);
  intakeShaftLower.castShadow = true;
  intakeShaftLower.receiveShadow = true;
  const intakeGrille = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 10.0, 8), mats.darkSteelMat);
  intakeGrille.position.set(192.0, 43.0, -82.0);
  const intakeShaftUpper = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 20.8, 8), mats.damConcreteMat);
  intakeShaftUpper.position.set(192.0, 58.4, -82.0);
  intakeShaftUpper.castShadow = true;
  intakeShaftUpper.receiveShadow = true;
  const intakeDeck = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.4, 8.8), mats.cleanConcreteMat);
  intakeDeck.position.set(192.0, 69.5, -82.0);
  const intakeCabin = new THREE.Mesh(new THREE.BoxGeometry(6.4, 5.2, 6.4), mats.darkSteelMat);
  intakeCabin.position.set(192.0, 72.8, -82.0);
  const intakeRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.7, 7.2), mats.steelMat);
  intakeRoof.position.set(192.0, 75.75, -82.0);
  conduitGroup.add(intakeShaftLower, intakeGrille, intakeShaftUpper, intakeDeck, intakeCabin, intakeRoof);

  // Walkable Intake Tower Access Bridge from Earthen Dam Crest (Z=-42 -> Z=-78, Y=70.2)
  const intakeBridge = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.6, 39.0), mats.steelMat);
  intakeBridge.position.set(192.0, 69.9, -60.5);
  conduitGroup.add(intakeBridge);
  for (const bx of [190.35, 193.65]) {
    const bRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 39.0), mats.darkSteelMat);
    bRail.position.set(bx, 70.65, -60.5);
    conduitGroup.add(bRail);
    walls.push({ minX: bx - 0.1, maxX: bx + 0.1, minY: 70.2, maxY: 71.7, minZ: -80.0, maxZ: -41.5 });
  }
  floors.push(
    { minX: 190.2, maxX: 193.8, minZ: -80.5, maxZ: -41.5, y: 70.2, name: 'East Intake Tower Bridge' },
    { minX: 187.6, maxX: 196.4, minZ: -86.4, maxZ: -77.6, y: 70.2, name: 'East Intake Tower Deck' }
  );
  walls.push({ minX: 188.8, maxX: 195.2, minY: 70.2, maxY: 76.0, minZ: -85.2, maxZ: -78.8 });

  addPlaque(
    ['INTAKE TOWER', 'CONDUIT INTAKE GATE & TRASH RACK'],
    192.0,
    78.6,
    -82.0,
    0,
    9.5,
    2.4,
    '#0f172a',
    '#38bdf8'
  );

  // 6B. Underground Conduit Pipe (Intake Tower -> Sub-Earthen Dam -> Conduit Outlet)
  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(192.0, 42.0, -82.0),
    new THREE.Vector3(192.0, 36.0, -64.0),
    new THREE.Vector3(192.0, 26.0, -40.0),
    new THREE.Vector3(192.0, 16.0, -13.0),
  ]);
  const conduitCutawayPipe = new THREE.Mesh(
    new THREE.TubeGeometry(conduitCurve, 32, 2.05, 14, false),
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.78,
      transparent: true,
      opacity: 0.45,
    })
  );
  conduitCutawayPipe.visible = false;
  conduitGroup.add(conduitCutawayPipe);
  dynamicObjects.push(conduitCutawayPipe);

  const conduitCoreFlowMesh = new THREE.Mesh(
    new THREE.TubeGeometry(conduitCurve, 32, 1.35, 12, false),
    nappeStreamMat.material
  );
  conduitCoreFlowMesh.visible = false;
  conduitGroup.add(conduitCoreFlowMesh);
  dynamicObjects.push(conduitCoreFlowMesh);

  // Surface dashed blueprint corridor markers across reservoir floor & earthen slope (echoing diagram's dotted line!)
  const dashMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
  for (let z = -76; z <= -18; z += 4.2) {
    const t = (z + 82) / 67.5;
    const markerY = z <= -44 ? 58.35 : z <= -32 ? 70.32 : THREE.MathUtils.lerp(69.5, 17.8, (z + 32) / 17.5);
    if (t < 0 || t > 1) continue;
    for (const dx of [-1.4, 1.4]) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 2.2), dashMat);
      dash.position.set(192.0 + dx, markerY, z);
      conduitGroup.add(dash);
    }
  }

  // 6C. Conduit Outlet Pipe Portal, Sluice Handwheel & Open Concrete Discharge Chute (Z=-13.0..+98)
  const outletHeadwall = new THREE.Mesh(new THREE.BoxGeometry(10.0, 8.5, 4.5), mats.damConcreteMat);
  outletHeadwall.position.set(192.0, 16.5, -13.0);
  outletHeadwall.castShadow = true;
  outletHeadwall.receiveShadow = true;
  const outletPipeNozzle = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 4.2, 16), mats.darkSteelMat);
  outletPipeNozzle.rotation.x = Math.PI / 2;
  outletPipeNozzle.position.set(192.0, 16.0, -11.4);
  const outletPipeBore = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 16),
    new THREE.MeshBasicMaterial({ color: 0x050912, side: THREE.DoubleSide })
  );
  outletPipeBore.position.set(192.0, 16.0, -9.25);
  conduitGroup.add(outletHeadwall, outletPipeNozzle, outletPipeBore);

  // Operator walkway pad beside Conduit Outlet Valve + [E] Handwheel
  const outletWalkPad = new THREE.Mesh(new THREE.BoxGeometry(9.0, 1.4, 6.0), mats.cleanConcreteMat);
  outletWalkPad.position.set(184.5, 14.8, -14.0);
  conduitGroup.add(outletWalkPad);
  floors.push({
    minX: 180.0,
    maxX: 189.0,
    minZ: -17.0,
    maxZ: -11.0,
    y: 15.5,
    name: 'Conduit Outlet Valve Pad',
  });

  const conduitHandwheel = new THREE.Group();
  conduitHandwheel.position.set(189.0, 17.8, -13.2);
  const hwRim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.12, 8, 18), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
  const hwSpoke1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.65, 6), mats.steelMat);
  const hwSpoke2 = hwSpoke1.clone();
  hwSpoke2.rotation.z = Math.PI / 2;
  conduitHandwheel.add(hwRim, hwSpoke1, hwSpoke2);
  conduitGroup.add(conduitHandwheel);
  dynamicObjects.push(conduitHandwheel);

  const conduitBeaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const conduitBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), conduitBeaconMat);
  conduitBeacon.position.set(192.0, 21.4, -14.5);
  conduitGroup.add(conduitBeacon);

  interactives.push({
    id: 'conduit_outlet_valve_ctrl',
    label: 'Conduit Outlet Pipe Valve',
    actionText: 'Operate / Repair Conduit Outlet Valve',
    type: 'conduit_valve',
    position: new THREE.Vector3(187.0, 15.5, -13.5),
    radius: 5.5,
  });

  // Open Rectangular Concrete Discharge Chute descending Z=-12..+98 from Y=14.0 -> Y=0.2
  const cChuteLen = Math.hypot(110.0, 13.8);
  const cChuteAngle = Math.atan2(13.8, 110.0);
  const cChuteFloor = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.4, cChuteLen), mats.damConcreteMat);
  cChuteFloor.position.set(192.0, 6.4, 43.0);
  cChuteFloor.rotation.x = cChuteAngle;
  cChuteFloor.receiveShadow = true;
  conduitGroup.add(cChuteFloor);

  for (const cwx of [187.5, 196.5]) {
    const cw = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, cChuteLen), mats.cleanConcreteMat);
    cw.position.set(cwx, 7.6, 43.0);
    cw.rotation.x = cChuteAngle;
    conduitGroup.add(cw);
  }

  const conduitChuteFlowMesh = new THREE.Mesh(
    buildChuteWaterGeometry(6.8, 14.5, -11.5, 0.35, 97.5, 24),
    nappeStreamMat.material
  );
  conduitChuteFlowMesh.position.set(192.0, 0, 0);
  conduitChuteFlowMesh.visible = false;
  conduitChuteFlowMesh.renderOrder = 3;
  conduitGroup.add(conduitChuteFlowMesh);
  dynamicObjects.push(conduitChuteFlowMesh);

  // Pressurized Conduit Nozzle Parabolic Cyan Ejection Arc + Impact & Toe Radial Boil Rings
  const condJetCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 16.0, -9.2),
    new THREE.Vector3(0, 15.85, -1.0),
    new THREE.Vector3(0, 12.1, 4.5)
  );
  const condOuterMat = createTurbineEjectionMaterial(0.14, 'secondary', tex.secondaryWaterCascadeTex);
  const condInnerMat = createTurbineEjectionMaterial(0.72, 'secondary', tex.secondaryWaterCascadeTex);
  const condSprayMat = createTurbineEjectionMaterial(-0.2, 'secondary', tex.secondaryWaterCascadeTex);
  const condBoilMat = createTurbineBoilRingMaterial('secondary');

  const conduitJetGroup = new THREE.Group();
  conduitJetGroup.position.set(192.0, 0, 0);
  const condOuterMesh = new THREE.Mesh(buildTaperedWaterEjectionGeo(condJetCurve, 1.38, 1.15, 22, 16, 1.0), condOuterMat.material);
  condOuterMesh.renderOrder = 3;
  const condInnerMesh = new THREE.Mesh(buildTaperedWaterEjectionGeo(condJetCurve, 0.85, 0.62, 22, 12, 1.0), condInnerMat.material);
  condInnerMesh.renderOrder = 4;
  const condSprayMesh = new THREE.Mesh(buildTaperedWaterEjectionGeo(condJetCurve, 1.48, 1.95, 20, 12, 1.0), condSprayMat.material);
  condSprayMesh.renderOrder = 5;
  const condImpactBoil = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6).rotateX(-Math.PI / 2), condBoilMat.material);
  condImpactBoil.position.set(0, 12.45, 4.5);
  condImpactBoil.renderOrder = 3;
  conduitJetGroup.add(condOuterMesh, condInnerMesh, condSprayMesh, condImpactBoil);
  conduitJetGroup.visible = false;
  conduitGroup.add(conduitJetGroup);
  dynamicObjects.push(conduitJetGroup);

  const conduitPlungeGeo = new THREE.PlaneGeometry(11.4, 11.4);
  conduitPlungeGeo.rotateX(-Math.PI / 2);
  const conduitPlungeFoam = new THREE.Mesh(conduitPlungeGeo, condBoilMat.material);
  conduitPlungeFoam.position.set(192.0, 0.25, 96.5);
  conduitPlungeFoam.visible = false;
  conduitPlungeFoam.renderOrder = 3;
  const conduitJetUniforms: TurbineJetUniforms[] = [
    condOuterMat.uniforms,
    condInnerMat.uniforms,
    condSprayMat.uniforms,
    condBoilMat.uniforms,
  ];
  conduitGroup.add(conduitPlungeFoam);
  dynamicObjects.push(conduitPlungeFoam);

  const conduitDamageMarker = new THREE.Mesh(
    new THREE.SphereGeometry(1.8, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72 })
  );
  conduitDamageMarker.position.set(192.0, 16.0, -11.5);
  conduitDamageMarker.visible = false;
  conduitGroup.add(conduitDamageMarker);
  dynamicObjects.push(conduitDamageMarker);

  addPlaque(
    ['CONDUIT OUTLET PIPE', 'RIGHT-FLANK PRESSURIZED DISCHARGE TROUGH'],
    192.0,
    24.2,
    -13.5,
    0,
    10.5,
    2.5,
    '#0f172a',
    '#38bdf8'
  );

  // =========================================================
  // 7. EROSION PROTECTION — SCULPTED GRANITE RIPRAP BOULDER REVETMENTS (InstancedMesh)
  // =========================================================
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const boulderMat = new THREE.MeshStandardMaterial({
    map: tex.rockCliff.map,
    normalMap: tex.rockCliff.normalMap,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughness: 0.9,
    metalness: 0.06,
  });

  const buildRiprapZone = (
    id: CompositeRiprapZoneVisual['id'],
    specs: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }>,
    beaconPos: THREE.Vector3,
    interactPos: THREE.Vector3,
    label: string
  ): CompositeRiprapZoneVisual => {
    const inst = new THREE.InstancedMesh(boulderGeo, boulderMat, specs.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    const baseMatrices: THREE.Matrix4[] = [];
    const slumpVectors: THREE.Vector3[] = [];
    const c = new THREE.Color();

    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const rx = seededRand(i * 1.7 + 3) * Math.PI * 2;
      const ry = seededRand(i * 2.3 + 7) * Math.PI * 2;
      const rz = seededRand(i * 3.1 + 11) * Math.PI * 2;
      _tmpPos.set(sp.x, sp.y, sp.z);
      _tmpQuat.setFromEuler(new THREE.Euler(rx, ry, rz));
      _tmpScale.set(sp.sx, sp.sy, sp.sz);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      inst.setMatrixAt(i, _tmpMat);
      baseMatrices.push(_tmpMat.clone());
      slumpVectors.push(
        new THREE.Vector3((seededRand(i + 1) - 0.5) * 1.6, -2.4 - seededRand(i + 5) * 1.4, (seededRand(i + 9) - 0.5) * 1.6)
      );

      const shade = 0.42 + seededRand(i * 4.7 + 19) * 0.28;
      c.setRGB(shade * 0.96, shade * 1.0, shade * 1.06);
      inst.setColorAt(i, c);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    rootGroup.add(inst);
    dynamicObjects.push(inst);

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), beaconMat);
    beacon.position.copy(beaconPos);
    rootGroup.add(beacon);

    interactives.push({
      id: `riprap_zone_${id}`,
      label,
      actionText: `Inspect / Restore ${label}`,
      type: 'riprap_repair',
      extraId: id,
      position: interactPos,
      radius: 5.5,
    });

    return { id, instancedMesh: inst, baseMatrices, slumpVectors, beaconMat };
  };

  // Zone A: Left Abutment Riprap Armoring flanking Auxiliary Spillway & Concrete Dam West End
  const abutmentSpecs: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  for (let i = 0; i < 64; i++) {
    const row = Math.floor(i / 8);
    const col = i % 8;
    const x = -135.5 + col * 1.55 + (seededRand(i + 10) - 0.5) * 0.8;
    const z = -51.5 + row * 2.45 + (seededRand(i + 20) - 0.5) * 0.8;
    const y = 55.0 + row * 1.85 + (seededRand(i + 30) - 0.5) * 0.6;
    const s = 1.05 + seededRand(i + 40) * 0.75;
    abutmentSpecs.push({ x, y, z, sx: s * 1.15, sy: s * 0.85, sz: s * 1.05 });
  }

  // Zone B: Left & Right Downstream Bank Riprap lining Downstream Canyon Channel
  const downstreamSpecs: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  for (let i = 0; i < 72; i++) {
    const z = 26.0 + (i % 36) * 3.1;
    const isLeft = i < 36;
    const x = (isLeft ? -97.0 : 161.0) + (seededRand(i + 100) - 0.5) * 4.5;
    const y = 0.35 + ((i % 3) * 0.75) + (seededRand(i + 200) - 0.5) * 0.4;
    const s = 1.15 + seededRand(i + 300) * 0.95;
    downstreamSpecs.push({ x, y, z, sx: s * 1.2, sy: s * 0.82, sz: s * 1.1 });
  }

  // Zone C: Upstream Earthen Dam Riprap Waterline Armor along Primary Reservoir
  const earthenUpstreamSpecs: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  for (let i = 0; i < 84; i++) {
    const col = i % 28;
    const tier = Math.floor(i / 28);
    const x = 159.0 + col * 2.4 + (seededRand(i + 400) - 0.5) * 0.6;
    const z = -50.8 + tier * 2.25 + (seededRand(i + 500) - 0.5) * 0.6;
    const y = 54.0 + tier * 3.8 + (seededRand(i + 600) - 0.5) * 0.5;
    const s = 1.05 + seededRand(i + 700) * 0.72;
    earthenUpstreamSpecs.push({ x, y, z, sx: s * 1.15, sy: s * 0.85, sz: s });
  }

  const riprapZones: CompositeRiprapZoneVisual[] = [
    buildRiprapZone(
      'abutment',
      abutmentSpecs,
      new THREE.Vector3(-129.0, 71.4, -39.0),
      new THREE.Vector3(-129.0, 70.2, -37.2),
      'Left Abutment Erosion Protection'
    ),
    buildRiprapZone(
      'downstream_banks',
      downstreamSpecs,
      new THREE.Vector3(160.0, 4.2, 16.0),
      new THREE.Vector3(156.0, 70.2, -37.2),
      'Downstream Bank Riprap Armor'
    ),
    buildRiprapZone(
      'earthen_upstream',
      earthenUpstreamSpecs,
      new THREE.Vector3(174.0, 71.4, -42.0),
      new THREE.Vector3(174.0, 70.2, -39.0),
      'Earthen Upstream Riprap Armor'
    ),
  ];

  addPlaque(
    ['EROSION PROTECTION', 'GRANITE RIPRAP REVETMENTS'],
    160.0,
    5.8,
    18.0,
    0,
    8.2,
    2.2,
    '#1e293b',
    '#f8fafc'
  );

  return {
    rootGroup,
    eastUpperWaterMesh,
    eastLowerWaterMesh,
    auxTailraceWaterMesh,
    auxFlowMesh,
    auxJetGroup,
    auxJetUniforms,
    auxPlungeFoam,
    auxDamageMarker,
    spillwayGates,
    conduitHandwheel,
    conduitCutawayPipe,
    conduitCoreFlowMesh,
    conduitChuteFlowMesh,
    conduitJetGroup,
    conduitJetUniforms,
    conduitPlungeFoam,
    conduitDamageMarker,
    conduitBeaconMat,
    earthenSeepageMesh,
    riprapZones,
    nappeUniforms,
    dynamicObjects,
  };
}

export function updateCompositeDamFeatures(
  refs: CompositeDamFeatureRefs,
  state: CompositeDamState,
  elapsed: number,
  vizMode: VisualizationMode,
  waterUpperY: number,
  waterLowerY: number
): void {
  // Sync extended East & Aux tailrace water surfaces identically to main reservoir levels
  refs.eastUpperWaterMesh.position.y = waterUpperY;
  refs.eastLowerWaterMesh.position.y = waterLowerY;
  refs.auxTailraceWaterMesh.position.y = waterLowerY;

  for (let i = 0; i < refs.nappeUniforms.length; i++) {
    refs.nappeUniforms[i].uTime.value = elapsed;
  }

  // 1. Auxiliary Spillway flow & obstruction visual
  const auxActive = state.auxiliarySpillway.flowM3s > 0.25;
  refs.auxFlowMesh.visible = auxActive;
  refs.auxJetGroup.visible = auxActive;
  refs.auxPlungeFoam.visible = auxActive;
  const auxNorm = auxActive ? THREE.MathUtils.clamp(state.auxiliarySpillway.flowM3s / 38.0, 0.45, 1.25) : 0.0;
  for (let i = 0; i < refs.auxJetUniforms.length; i++) {
    refs.auxJetUniforms[i].uTime.value = elapsed;
    refs.auxJetUniforms[i].uFlowIntensity.value = auxNorm;
  }
  if (auxActive) {
    refs.auxFlowMesh.scale.set(0.65 + auxNorm * 0.35, 1, 1);
    refs.auxJetGroup.scale.set(0.85 + auxNorm * 0.25, 1, 1);
    refs.auxPlungeFoam.position.y = waterLowerY + 0.28;
    refs.auxPlungeFoam.scale.setScalar(0.82 + auxNorm * 0.42 + Math.sin(elapsed * 8.0) * 0.05);
  }
  refs.auxDamageMarker.visible =
    state.auxiliarySpillway.obstructed || state.auxiliarySpillway.health < 65;

  // 2. 5 Concrete Spillway Radial Tainter Gates + Parabolic Cyan Ejection Torrents
  for (let i = 0; i < refs.spillwayGates.length; i++) {
    const vis = refs.spillwayGates[i];
    const gState = state.spillwayGates[i];
    if (!gState) continue;

    const openFrac = gState.opening / 100;
    vis.gateLeafPivot.rotation.x = openFrac * 0.62 + (gState.sabotaged ? 0.08 : 0);
    vis.gateLeafPivot.position.y = 62.5 + openFrac * 3.8;
    vis.hoistRod.position.y = 66.5 + openFrac * 2.2;

    if (gState.sabotaged || gState.health < 50) {
      vis.beaconMat.color.setHex(0xef4444);
    } else if (gState.jammed) {
      vis.beaconMat.color.setHex(0xf59e0b);
    } else if (openFrac > 0.05) {
      vis.beaconMat.color.setHex(0x38bdf8);
    } else {
      vis.beaconMat.color.setHex(0x22c55e);
    }

    vis.damageCrack.visible = gState.sabotaged || gState.health < 70;

    const flowing = gState.flowM3s > 0.25;
    vis.nappeMesh.visible = flowing;
    vis.jetGroup.visible = flowing;
    vis.plungeFoam.visible = flowing;
    const fNorm = flowing ? THREE.MathUtils.clamp(gState.flowM3s / 18.0, 0.55, 1.25) : 0.0;
    for (let u = 0; u < vis.jetUniforms.length; u++) {
      vis.jetUniforms[u].uTime.value = elapsed;
      vis.jetUniforms[u].uFlowIntensity.value = fNorm;
    }
    if (flowing) {
      vis.nappeMesh.scale.set(0.72 + fNorm * 0.28, 1, 1);
      vis.jetGroup.scale.set(0.86 + fNorm * 0.22 + Math.sin(elapsed * 16 + i) * 0.025, 1, 1);
      vis.plungeFoam.position.y = waterLowerY + 0.28;
      vis.wakeMesh.position.y = waterLowerY + 0.26;
      vis.plungeFoam.scale.setScalar(0.84 + fNorm * 0.44 + Math.sin(elapsed * 9 + i) * 0.05);
    }
  }

  // 3. Underground Conduit Cutaway, Handwheel & Conduit Outlet Parabolic Jet Discharge
  const isXrayOrFlow =
    vizMode === 'xray_dam' ||
    vizMode === 'concrete_cutaway' ||
    vizMode === 'blueprint_3d' ||
    vizMode === 'water_flow_map';
  refs.conduitCutawayPipe.visible = isXrayOrFlow;
  refs.conduitCoreFlowMesh.visible = isXrayOrFlow && state.conduit.flowM3s > 0.1;

  const valveFrac = state.conduit.outletValveOpening / 100;
  refs.conduitHandwheel.rotation.z = valveFrac * Math.PI * 5;
  refs.conduitBeaconMat.color.setHex(
    state.conduit.outletHealth < 60 || state.conduit.conduitPipeHealth < 60
      ? 0xef4444
      : state.conduit.jammed
      ? 0xf59e0b
      : state.conduit.flowM3s > 0.2
      ? 0x38bdf8
      : 0x22c55e
  );

  const conduitFlowing = state.conduit.flowM3s > 0.15;
  refs.conduitChuteFlowMesh.visible = conduitFlowing;
  refs.conduitJetGroup.visible = conduitFlowing;
  refs.conduitPlungeFoam.visible = conduitFlowing;
  const cNorm = conduitFlowing ? THREE.MathUtils.clamp(state.conduit.flowM3s / 4.2, 0.6, 1.25) : 0.0;
  for (let u = 0; u < refs.conduitJetUniforms.length; u++) {
    refs.conduitJetUniforms[u].uTime.value = elapsed;
    refs.conduitJetUniforms[u].uFlowIntensity.value = cNorm;
  }
  if (conduitFlowing) {
    refs.conduitChuteFlowMesh.scale.set(0.65 + cNorm * 0.35, 1, 1);
    refs.conduitJetGroup.scale.set(0.88 + cNorm * 0.18 + Math.sin(elapsed * 18) * 0.025, 1, 1);
    refs.conduitPlungeFoam.position.y = waterLowerY + 0.24;
    refs.conduitPlungeFoam.scale.setScalar(0.86 + cNorm * 0.42 + Math.sin(elapsed * 9) * 0.04);
  }
  refs.conduitDamageMarker.visible =
    state.conduit.outletHealth < 65 || state.conduit.conduitPipeHealth < 65;

  // 4. Earthen Dam Seepage & Riprap Slump Response
  refs.earthenSeepageMesh.visible =
    state.earthenDamHealth < 75 || state.earthenSeepageM3s > 0.9;

  for (let zi = 0; zi < refs.riprapZones.length; zi++) {
    const zVis = refs.riprapZones[zi];
    const zState = state.riprapZones.find((r) => r.id === zVis.id);
    if (!zState) continue;

    const dmgFrac = THREE.MathUtils.clamp((100 - zState.health) / 100, 0, 1);
    zVis.beaconMat.color.setHex(
      zState.health < 55 ? 0xef4444 : zState.health < 85 ? 0xf59e0b : 0x22c55e
    );

    if (dmgFrac > 0.02 || zVis.instancedMesh.userData.lastDmgFrac !== 0) {
      for (let bi = 0; bi < zVis.baseMatrices.length; bi++) {
        zVis.baseMatrices[bi].decompose(_tmpPos, _tmpQuat, _tmpScale);
        _tmpSlumpOffset.copy(zVis.slumpVectors[bi]).multiplyScalar(dmgFrac);
        _tmpPos.add(_tmpSlumpOffset);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        zVis.instancedMesh.setMatrixAt(bi, _tmpMat);
      }
      zVis.instancedMesh.instanceMatrix.needsUpdate = true;
      zVis.instancedMesh.userData.lastDmgFrac = dmgFrac;
    }
  }
}
