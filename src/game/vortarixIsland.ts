import * as THREE from 'three';
import type { TextureLibrary } from './textures';
import type { FloorZone, InteractiveZone, RampZone, WallBox } from './worldBuilder';

export const VORTARIX_ISLAND_CENTER = { x: 145, z: -925 } as const;
export const VORTARIX_ISLAND_RADIUS = 94;
export const VORTARIX_ISLAND_OUTER_RADIUS = 116;

export const VORTARIX_JETTY_POS = { x: 122, y: 98.8, z: -835 } as const;
export const VORTARIX_SUMMIT_POS = { x: 148, y: 132.0, z: -938 } as const;
export const VORTARIX_CAVE_POS = { x: 102, y: 99.15, z: -902 } as const;

export const VORTARIX_CAVE_BOUNDS = {
  minX: 83,
  maxX: 118,
  minZ: -911,
  maxZ: -893,
  floorY: 99.1,
  roofY: 111.5,
} as const;

export const VORTARIX_ISLAND_BOUNDS = {
  centerX: VORTARIX_ISLAND_CENTER.x,
  centerZ: VORTARIX_ISLAND_CENTER.z,
  minX: 52,
  maxX: 240,
  minZ: -1020,
  maxZ: -830,
  waterlineY: 98.0,
  summitY: VORTARIX_SUMMIT_POS.y,
} as const;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic continuous elevation field for Vortarix Island inside the expanded Deep Lake.
 * Returns `-100` outside the submerged outer shoal skirt (`r > 116`), cleanly keeping
 * the Primordial Rift Tunnel (X=-68..48) and Abyssal Shaft (-12,-568) 100% unobstructed.
 */
export function getVortarixIslandElevation(worldX: number, worldZ: number): number {
  // Keep completely clear of Primordial Tunnel corridor (X <= 49)
  if (worldX <= 49) return -100;

  const dx = worldX - VORTARIX_ISLAND_CENTER.x;
  const dz = worldZ - VORTARIX_ISLAND_CENTER.z;
  const rawDist = Math.hypot(dx, dz);
  if (rawDist > VORTARIX_ISLAND_OUTER_RADIUS) return -100;

  const ang = Math.atan2(dz, dx);
  // Organic headland/cove shoreline radius modulation (~80..94m)
  const shoreRadius =
    86.0 +
    Math.sin(ang * 3.0 + 0.6) * 5.2 +
    Math.cos(ang * 5.0 - 1.1) * 3.0;
  const normR = rawDist / shoreRadius;

  let h: number;
  if (normR >= 1.28) {
    return -100;
  } else if (normR > 1.0) {
    // Submerged sandy & basalt shoal sloping steadily out of deep lake bed (Y ~ 28 -> 98.0)
    const shelfT = smoothstep(1.28, 1.0, normR);
    h = THREE.MathUtils.lerp(26.0, 98.0, shelfT);
  } else if (normR > 0.78) {
    // Gentle sandy/cobble shoreline & coastal terrace (98.0 -> 103.4)
    const beachT = smoothstep(1.0, 0.78, normR);
    h = THREE.MathUtils.lerp(98.0, 103.4, beachT);
  } else if (normR > 0.28) {
    // Terraced alpine slopes & granite bluffs (103.4 -> 129.0)
    const slopeT = smoothstep(0.78, 0.28, normR);
    const terraceRipple = Math.sin(slopeT * Math.PI * 3.0) * 1.1;
    h = THREE.MathUtils.lerp(103.4, 129.0, slopeT) + terraceRipple;
  } else {
    // High island crest & summit ridge
    const peakT = smoothstep(0.28, 0.0, normR);
    h = THREE.MathUtils.lerp(129.0, 132.2, peakT);
  }

  // Natural rocky relief outside flat pads
  const microRelief =
    Math.sin(worldX * 0.085 + worldZ * 0.065) * 1.05 +
    Math.cos(worldX * 0.17 - worldZ * 0.13) * 0.42;
  const microWeight = normR < 1.15 ? (1.0 - smoothstep(0.32, 0.14, normR)) * 0.85 : 0.35;
  h += microRelief * microWeight;

  // 1. Gentle South Jetty Cove Approach (around X=122, Z=-835..-848)
  const jettyDist = Math.hypot((worldX - 122) / 14, (worldZ + 840) / 10);
  if (jettyDist < 1.0 && worldZ < -836) {
    const jb = smoothstep(1.0, 0.35, jettyDist);
    h = THREE.MathUtils.lerp(h, 99.1, jb * 0.85);
  }

  // 2. Summit Outpost & Helipad Plateau (X=148, Z=-938, radius 16m flat at Y=132.0)
  const summitDist = Math.hypot(worldX - VORTARIX_SUMMIT_POS.x, worldZ - VORTARIX_SUMMIT_POS.z);
  if (summitDist < 22) {
    const sb = smoothstep(22, 13.5, summitDist);
    h = THREE.MathUtils.lerp(h, VORTARIX_SUMMIT_POS.y, sb);
  }

  // 3. Carve Walkable Coastal Sea Cave / Grotto Corridor (X=80..118, Z=-912..-892 -> flat cavern floor 99.1)
  if (
    worldX >= 76 &&
    worldX <= 122 &&
    worldZ >= VORTARIX_CAVE_BOUNDS.minZ - 5 &&
    worldZ <= VORTARIX_CAVE_BOUNDS.maxZ + 5
  ) {
    const cx = THREE.MathUtils.clamp((worldX - 80) / 36, 0, 1);
    const czDist = Math.abs(worldZ - VORTARIX_CAVE_POS.z);
    const corridorMask =
      smoothstep(13.5, 6.2, czDist) *
      smoothstep(75.5, 84.0, worldX) *
      smoothstep(123.0, 114.0, worldX);
    if (corridorMask > 0.01) {
      const caveFloorY = 98.75 + cx * 1.15;
      h = THREE.MathUtils.lerp(h, caveFloorY, corridorMask);
    }
  }

  // 4. Carve Continuous Walkable Ridge Trail (Jetty Cove -> East Flank -> Summit Outpost)
  const trailWaypoints: ReadonlyArray<readonly [number, number, number]> = [
    [122, -844, 99.2],
    [142, -854, 102.2],
    [164, -866, 106.5],
    [182, -892, 113.5],
    [186, -922, 120.8],
    [172, -948, 127.6],
    [156, -942, 131.6],
  ];
  for (let i = 0; i < trailWaypoints.length - 1; i++) {
    const [ax, az, ay] = trailWaypoints[i];
    const [bx, bz, by] = trailWaypoints[i + 1];
    const segDx = bx - ax;
    const segDz = bz - az;
    const segLenSq = segDx * segDx + segDz * segDz;
    const proj = THREE.MathUtils.clamp(
      ((worldX - ax) * segDx + (worldZ - az) * segDz) / Math.max(1, segLenSq),
      0,
      1
    );
    const px = ax + segDx * proj;
    const pz = az + segDz * proj;
    const py = THREE.MathUtils.lerp(ay, by, proj);
    const dTrail = Math.hypot(worldX - px, worldZ - pz);
    if (dTrail < 7.5) {
      const tb = smoothstep(7.5, 2.4, dTrail);
      h = THREE.MathUtils.lerp(h, py, tb * 0.92);
    }
  }

  return h;
}

export function isInsideVortarixCave(x: number, y: number, z: number): boolean {
  return (
    x >= VORTARIX_CAVE_BOUNDS.minX &&
    x <= VORTARIX_CAVE_BOUNDS.maxX &&
    z >= VORTARIX_CAVE_BOUNDS.minZ &&
    z <= VORTARIX_CAVE_BOUNDS.maxZ &&
    y >= VORTARIX_CAVE_BOUNDS.floorY - 1.5 &&
    y < VORTARIX_CAVE_BOUNDS.roofY
  );
}

export interface VortarixIslandRefs {
  root: THREE.Group;
  dynamicObjects: THREE.Object3D[];
  beaconHead: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function buildVortarixIsland(
  scene: THREE.Scene,
  tex: TextureLibrary,
  floors: FloorZone[],
  ramps: RampZone[],
  walls: WallBox[],
  interactives: InteractiveZone[]
): VortarixIslandRefs {
  const root = new THREE.Group();
  root.name = 'VortarixIslandRoot';
  const dynamicObjects: THREE.Object3D[] = [root];
  const disposables: Array<{ dispose: () => void }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // =========================================================
  // 1. HIGH-RES SCULPTED VOLCANIC/ALPINE ISLAND TERRAIN & COASTAL SHOALS
  // =========================================================
  const islandSpan = 232; // X: 29..261, Z: -1041..-809 (covers radius 116 cleanly)
  const segs = 128;
  const islandGeo = trackGeo(new THREE.PlaneGeometry(islandSpan, islandSpan, segs, segs));
  islandGeo.rotateX(-Math.PI / 2);

  const posAttr = islandGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const lz = posAttr.getZ(i);
    const wx = VORTARIX_ISLAND_CENTER.x + lx;
    const wz = VORTARIX_ISLAND_CENTER.z + lz;
    const dist = Math.hypot(lx, lz);
    const elev = getVortarixIslandElevation(wx, wz);
    // Skirt drops smoothly -1.4m below main terrain beyond outer radius to prevent any z-fighting seams
    const edgeDrop = smoothstep(96, 114, dist) * 1.45;
    const finalY = elev > -90 ? elev + 0.08 - edgeDrop : 22.0;
    posAttr.setY(i, finalY);
  }
  islandGeo.computeVertexNormals();

  const normAttr = islandGeo.attributes.normal;
  const vColors = new Float32Array(posAttr.count * 3);
  const cSubShoal = new THREE.Color(0x28434a);
  const cWetSand = new THREE.Color(0x8e7c5a);
  const cBeachSand = new THREE.Color(0xc2a878);
  const cCoastalGrass = new THREE.Color(0x3a6332);
  const cHighlandMoss = new THREE.Color(0x4b6a3a);
  const cBasalt = new THREE.Color(0x323944);
  const cTrailGravel = new THREE.Color(0x6e6a61);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const h = posAttr.getY(i);
    const ny = normAttr.getY(i);
    const slope = 1.0 - THREE.MathUtils.clamp(ny, 0, 1);
    const wx = VORTARIX_ISLAND_CENTER.x + posAttr.getX(i);
    const wz = VORTARIX_ISLAND_CENTER.z + posAttr.getZ(i);
    const insideCave = isInsideVortarixCave(wx, h, wz);

    if (insideCave) {
      tmpCol.copy(cBasalt).lerp(cWetSand, 0.25);
    } else if (h < 96.4) {
      tmpCol.copy(cSubShoal);
    } else if (h < 98.45) {
      tmpCol.copy(cWetSand);
    } else if (h < 101.2 && slope < 0.34) {
      const t = smoothstep(98.45, 101.2, h);
      tmpCol.copy(cWetSand).lerp(cBeachSand, 0.45 + t * 0.55);
    } else if (slope > 0.32) {
      tmpCol.copy(cBasalt);
    } else if (h > 129.0) {
      tmpCol.copy(cTrailGravel).lerp(cHighlandMoss, 0.35);
    } else {
      const grassMix = smoothstep(101.0, 114.0, h);
      tmpCol.copy(cCoastalGrass).lerp(cHighlandMoss, grassMix);
      if (slope > 0.2) tmpCol.lerp(cBasalt, smoothstep(0.2, 0.34, slope));
    }

    vColors[i * 3] = tmpCol.r;
    vColors[i * 3 + 1] = tmpCol.g;
    vColors[i * 3 + 2] = tmpCol.b;
  }
  islandGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));

  const islandTerrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: tex.rockCliff.map,
      normalMap: tex.rockCliff.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: tex.rockCliff.roughnessMap,
      roughness: 0.9,
      metalness: 0.04,
      envMapIntensity: 0.85,
    })
  );
  const islandTerrainMesh = new THREE.Mesh(islandGeo, islandTerrainMat);
  islandTerrainMesh.position.set(VORTARIX_ISLAND_CENTER.x, 0, VORTARIX_ISLAND_CENTER.z);
  islandTerrainMesh.castShadow = true;
  islandTerrainMesh.receiveShadow = true;
  root.add(islandTerrainMesh);

  // Materials for Composite Island Architecture
  const weatheredConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.concreteDam.map,
      normalMap: tex.concreteDam.normalMap,
      roughness: 0.88,
      metalness: 0.06,
      color: 0x94a3b8,
    })
  );
  const darkTimberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3d28,
      roughness: 0.86,
      metalness: 0.05,
    })
  );
  const anodizedSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.78,
    })
  );
  const outpostHullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.42,
      metalness: 0.32,
    })
  );
  const solarPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.16,
      metalness: 0.85,
    })
  );
  const caveBasaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.rockCliff.map,
      normalMap: tex.rockCliff.normalMap,
      color: 0x262f3b,
      roughness: 0.94,
      metalness: 0.06,
    })
  );
  const crystalGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.5,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.9,
    })
  );
  const amberLanternMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  const cyanBeaconMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );

  // =========================================================
  // 2. VORTARIX RESEARCH JETTY & MOORING PIER (South Cove: X=122, Z=-835)
  // =========================================================
  const jettyGroup = new THREE.Group();
  jettyGroup.position.set(VORTARIX_JETTY_POS.x, 0, VORTARIX_JETTY_POS.z);

  const deckGeo = trackGeo(new THREE.BoxGeometry(8.4, 0.55, 16.0));
  const jettyDeck = new THREE.Mesh(deckGeo, darkTimberMat);
  jettyDeck.position.set(0, 98.55, 0);
  jettyDeck.castShadow = true;
  jettyDeck.receiveShadow = true;
  jettyGroup.add(jettyDeck);

  // Concrete stone pier head + 6 submerged pilings
  const pierHeadGeo = trackGeo(new THREE.BoxGeometry(9.2, 5.4, 4.2));
  const pierHead = new THREE.Mesh(pierHeadGeo, weatheredConcreteMat);
  pierHead.position.set(0, 96.2, 6.2);
  pierHead.castShadow = true;
  pierHead.receiveShadow = true;
  jettyGroup.add(pierHead);

  const pilingGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 12, 10));
  for (const px of [-3.6, 3.6]) {
    for (const pz of [-6.0, 0.0, 6.0]) {
      const piling = new THREE.Mesh(pilingGeo, anodizedSteelMat);
      piling.position.set(px, 93.4, pz);
      jettyGroup.add(piling);
    }
  }

  // Mooring bollards & amber marine lanterns on pier corners
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.26, 0.85, 10));
  const lanternBulbGeo = trackGeo(new THREE.SphereGeometry(0.24, 10, 10));
  for (const bx of [-3.6, 3.6]) {
    for (const bz of [-6.6, 6.8]) {
      const bollard = new THREE.Mesh(bollardGeo, anodizedSteelMat);
      bollard.position.set(bx, 99.2, bz);
      jettyGroup.add(bollard);
      if (bz > 0 || bz < -5) {
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 8)), anodizedSteelMat);
        post.position.set(bx * 0.92, 99.55, bz);
        const bulb = new THREE.Mesh(lanternBulbGeo, amberLanternMat);
        bulb.position.set(bx * 0.92, 100.38, bz);
        jettyGroup.add(post, bulb);
      }
    }
  }
  root.add(jettyGroup);

  floors.push({
    minX: VORTARIX_JETTY_POS.x - 4.3,
    maxX: VORTARIX_JETTY_POS.x + 4.3,
    minZ: VORTARIX_JETTY_POS.z - 8.2,
    maxZ: VORTARIX_JETTY_POS.z + 8.2,
    y: 98.85,
    name: 'Vortarix Research Jetty',
  });
  ramps.push({
    minX: VORTARIX_JETTY_POS.x - 4.0,
    maxX: VORTARIX_JETTY_POS.x + 4.0,
    minZ: VORTARIX_JETTY_POS.z - 12.0,
    maxZ: VORTARIX_JETTY_POS.z - 7.8,
    axis: 'z',
    startY: 99.1,
    endY: 98.85,
    name: 'Vortarix Jetty Beach Ramp',
  });
  interactives.push({
    id: 'vortarix_jetty_terminal',
    label: 'Vortarix Research Jetty · Mooring Manifest',
    actionText: 'Inspect Landing Manifest & Mooring Beacon (+15 pts)',
    type: 'facility_station',
    extraId: 'vortarix_jetty',
    position: new THREE.Vector3(VORTARIX_JETTY_POS.x, 99.4, VORTARIX_JETTY_POS.z + 5.8),
    radius: 3.6,
  });

  // =========================================================
  // 3. EXPLORABLE COASTAL BASALT SEA CAVE & CRYSTAL GROTTO
  //    Walkable corridor: X=84..116, Z=-909..-895, Floor Y~99.1
  // =========================================================
  const caveGroup = new THREE.Group();
  caveGroup.name = 'VortarixSeaCave';

  // Arched rock ceiling slabs spanning over the cave mouth (Y=109..114)
  const archSpanGeo = trackGeo(new THREE.DodecahedronGeometry(1, 1));
  const roofBlocks: Array<[number, number, number, number, number, number, number]> = [
    [91, 111.2, -902, 10.5, 4.4, 15.0, 0.12],
    [101, 112.4, -902, 12.0, 4.8, 15.5, -0.08],
    [111, 113.2, -902, 11.5, 5.2, 15.0, 0.18],
    [117.5, 105.5, -902, 6.2, 12.0, 16.5, 0.05], // rear cavern rock wall closure
  ];
  for (const [rx, ry, rz, sx, sy, sz, rot] of roofBlocks) {
    const slab = new THREE.Mesh(archSpanGeo, caveBasaltMat);
    slab.position.set(rx, ry, rz);
    slab.scale.set(sx * 0.65, sy * 0.65, sz * 0.65);
    slab.rotation.set(rot, rot * 1.3, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    caveGroup.add(slab);
  }

  // Side basalt buttresses forming clear wide entrance flanks (Z=-911 & Z=-893)
  for (const cz of [-911.2, -892.8]) {
    for (let cx = 86; cx <= 116; cx += 6.5) {
      const col = new THREE.Mesh(archSpanGeo, caveBasaltMat);
      col.position.set(cx, 104.2, cz);
      col.scale.set(4.6, 6.2, 3.6);
      col.rotation.set(cx * 0.1, cz * 0.2, 0.1);
      col.castShadow = true;
      col.receiveShadow = true;
      caveGroup.add(col);
    }
  }
  // Solid WallBoxes along cave flanks & rear wall so player walks cleanly inside the open corridor
  walls.push(
    { minX: 84, maxX: 118, minY: 98, maxY: 112, minZ: -913.5, maxZ: -909.5 },
    { minX: 84, maxX: 118, minY: 98, maxY: 112, minZ: -894.5, maxZ: -890.5 },
    { minX: 115.5, maxX: 120.5, minY: 98, maxY: 112, minZ: -910.5, maxZ: -893.5 }
  );
  // Roof plateau FloorZone for helicopters/jetpacks landing above the cave ridge
  floors.push({
    minX: 85,
    maxX: 118,
    minZ: -911,
    maxZ: -893,
    y: 113.4,
    name: 'Vortarix Sea Cave Bluff Crest',
  });

  // Hanging basalt stalactites & bioluminescent crystal veins inside cavern
  const stalactiteGeo = trackGeo(new THREE.ConeGeometry(0.55, 3.2, 6));
  for (let s = 0; s < 10; s++) {
    const sx = 89 + (s % 5) * 5.4;
    const sz = -906.5 + Math.floor(s / 5) * 9.0;
    const st = new THREE.Mesh(stalactiteGeo, caveBasaltMat);
    st.position.set(sx, 108.4, sz);
    st.rotation.x = Math.PI;
    caveGroup.add(st);
  }
  const caveCrystalGeo = trackGeo(new THREE.OctahedronGeometry(0.95, 0));
  for (let c = 0; c < 9; c++) {
    const cx = 90 + c * 2.8;
    const cz = c % 2 === 0 ? -907.8 : -896.2;
    const cry = new THREE.Mesh(caveCrystalGeo, crystalGlowMat);
    cry.position.set(cx, 100.1 + (c % 3) * 0.4, cz);
    cry.scale.set(0.7, 1.6 + (c % 2) * 0.5, 0.7);
    cry.rotation.set(0.25 * (c % 2 === 0 ? 1 : -1), c * 0.8, 0.15);
    caveGroup.add(cry);
  }
  const caveLight = new THREE.PointLight(0x22d3ee, 2.4, 34, 1.4);
  caveLight.position.set(104, 104.5, -902);
  caveGroup.add(caveLight);
  root.add(caveGroup);

  interactives.push({
    id: 'vortarix_cave_specimen',
    label: 'Coastal Basalt Sea Cave · Crystal Specimen',
    actionText: 'Scan Bioluminescent Specimen & Rift Survey (+25 pts)',
    type: 'facility_station',
    extraId: 'vortarix_cave',
    position: new THREE.Vector3(112, 100.3, -902),
    radius: 3.8,
  });

  // =========================================================
  // 4. SUMMIT RESEARCH OUTPOST, HELIPAD & ROTATING BEACON TOWER
  //    Center: (148, 132.0, -938)
  // =========================================================
  const outpostGroup = new THREE.Group();
  outpostGroup.position.set(VORTARIX_SUMMIT_POS.x, VORTARIX_SUMMIT_POS.y, VORTARIX_SUMMIT_POS.z);

  // Concrete summit pad + VTOL landing apron
  const padGeo = trackGeo(new THREE.CylinderGeometry(14.5, 15.8, 1.2, 24));
  const padMesh = new THREE.Mesh(padGeo, weatheredConcreteMat);
  padMesh.position.set(0, -0.5, 0);
  padMesh.receiveShadow = true;
  outpostGroup.add(padMesh);

  // Luminous helipad landing circle + 'V' marker
  const heliRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(4.4, 4.95, 32)),
    amberLanternMat
  );
  heliRing.rotation.x = -Math.PI / 2;
  heliRing.position.set(-4.2, 0.14, 3.2);
  outpostGroup.add(heliRing);

  // Composite 6-Part Research Shelter Pod (shifted NE of helipad circle at local +4.8, -4.6)
  const podGroup = new THREE.Group();
  podGroup.position.set(4.8, 0, -4.6);

  const podPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.7, 5.8)), weatheredConcreteMat);
  podPlinth.position.set(0, 0.35, 0);
  const podHull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.6, 3.4, 5.2)), outpostHullMat);
  podHull.position.set(0, 2.4, 0);
  podHull.castShadow = true;
  podHull.receiveShadow = true;
  const podRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.1, 0.45, 5.7)), anodizedSteelMat);
  podRoof.position.set(0, 4.3, 0);
  const viewportBay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 1.35, 0.35)), solarPanelMat);
  viewportBay.position.set(0, 2.55, 2.65);
  const solarWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.14, 2.8)), solarPanelMat);
  solarWing.position.set(0, 4.95, -0.6);
  solarWing.rotation.x = 0.34;
  const dishMast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 2.4, 8)), anodizedSteelMat);
  dishMast.position.set(-2.4, 5.5, 1.6);
  podGroup.add(podPlinth, podHull, podRoof, viewportBay, solarWing, dishMast);
  outpostGroup.add(podGroup);

  walls.push({
    minX: VORTARIX_SUMMIT_POS.x + 1.4,
    maxX: VORTARIX_SUMMIT_POS.x + 8.2,
    minY: VORTARIX_SUMMIT_POS.y,
    maxY: VORTARIX_SUMMIT_POS.y + 4.6,
    minZ: VORTARIX_SUMMIT_POS.z - 7.3,
    maxZ: VORTARIX_SUMMIT_POS.z - 1.9,
  });

  // Rotating Vortarix Beacon Tower (local -7.5, -5.8)
  const towerBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.4, 2.6)), weatheredConcreteMat);
  towerBase.position.set(-7.5, 0.7, -5.8);
  const latticeShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.88, 10.5, 6)), anodizedSteelMat);
  latticeShaft.position.set(-7.5, 6.4, -5.8);
  latticeShaft.castShadow = true;
  outpostGroup.add(towerBase, latticeShaft);

  const beaconHead = new THREE.Group();
  beaconHead.position.set(-7.5, 12.1, -5.8);
  const prismCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.85, 0)), cyanBeaconMat);
  const prismCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 0.25, 12)), anodizedSteelMat);
  prismCollar.position.y = -0.65;
  beaconHead.add(prismCore, prismCollar);
  outpostGroup.add(beaconHead);
  dynamicObjects.push(beaconHead);

  root.add(outpostGroup);

  floors.push({
    minX: VORTARIX_SUMMIT_POS.x - 14.5,
    maxX: VORTARIX_SUMMIT_POS.x + 14.5,
    minZ: VORTARIX_SUMMIT_POS.z - 14.5,
    maxZ: VORTARIX_SUMMIT_POS.z + 14.5,
    y: VORTARIX_SUMMIT_POS.y + 0.1,
    name: 'Vortarix Summit Helipad & Research Outpost',
  });
  interactives.push({
    id: 'vortarix_summit_beacon',
    label: 'Vortarix Summit Optical Beacon & Helipad',
    actionText: 'Sync Island Optical Beacon & Lake Telemetry (+30 pts)',
    type: 'facility_station',
    extraId: 'vortarix_beacon',
    position: new THREE.Vector3(VORTARIX_SUMMIT_POS.x + 1.2, VORTARIX_SUMMIT_POS.y + 1.4, VORTARIX_SUMMIT_POS.z - 2.0),
    radius: 4.0,
  });

  // =========================================================
  // 5. INSTANCED ALPINE PINES, BASALT BOULDERS & SHORELINE FERNS
  // =========================================================
  const isClearPropZone = (wx: number, wz: number): boolean => {
    if (Math.hypot(wx - VORTARIX_SUMMIT_POS.x, wz - VORTARIX_SUMMIT_POS.z) < 17.5) return false;
    if (Math.hypot(wx - VORTARIX_JETTY_POS.x, wz - VORTARIX_JETTY_POS.z) < 12.5) return false;
    if (wx >= 74 && wx <= 122 && wz >= -916 && wz <= -888) return false;
    // Keep hiking trail corridor clear
    const trailPts: ReadonlyArray<readonly [number, number]> = [
      [122, -844],
      [142, -854],
      [164, -866],
      [182, -892],
      [186, -922],
      [172, -948],
      [156, -942],
    ];
    for (const [tx, tz] of trailPts) {
      if (Math.hypot(wx - tx, wz - tz) < 7.5) return false;
    }
    return true;
  };

  // Deterministic pseudo-random helper
  const hash01 = (seed: number): number => {
    const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return s - Math.floor(s);
  };

  const treeCoords: Array<{ x: number; y: number; z: number; scale: number; yaw: number; tint: number }> = [];
  for (let i = 0; i < 420 && treeCoords.length < 110; i++) {
    const a = hash01(i * 3 + 1) * Math.PI * 2;
    const r = 18 + hash01(i * 3 + 2) * 58;
    const wx = VORTARIX_ISLAND_CENTER.x + Math.cos(a) * r;
    const wz = VORTARIX_ISLAND_CENTER.z + Math.sin(a) * r;
    const wy = getVortarixIslandElevation(wx, wz);
    if (wy < 101.6 || wy > 130.5 || !isClearPropZone(wx, wz)) continue;
    treeCoords.push({
      x: wx,
      y: wy,
      z: wz,
      scale: 0.85 + hash01(i * 3 + 3) * 0.45,
      yaw: hash01(i * 5 + 4) * Math.PI * 2,
      tint: hash01(i * 7 + 5),
    });
  }

  if (treeCoords.length > 0) {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 3.0, 7));
    trunkGeo.translate(0, 1.5, 0);
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3424, roughness: 0.92, metalness: 0.02 }));
    const crownLowerGeo = trackGeo(new THREE.ConeGeometry(1.85, 4.2, 7));
    crownLowerGeo.translate(0, 4.1, 0);
    const crownUpperGeo = trackGeo(new THREE.ConeGeometry(1.3, 3.4, 7));
    crownUpperGeo.translate(0, 6.2, 0);
    const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.04 }));

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const crownLowInst = new THREE.InstancedMesh(crownLowerGeo, crownMat, treeCoords.length);
    const crownHighInst = new THREE.InstancedMesh(crownUpperGeo, crownMat, treeCoords.length);
    trunkInst.castShadow = true;
    crownLowInst.castShadow = true;
    crownHighInst.castShadow = true;

    const dummy = new THREE.Object3D();
    const pineA = new THREE.Color(0x1f4b2c);
    const pineB = new THREE.Color(0x2d6237);
    const cTmp = new THREE.Color();

    for (let i = 0; i < treeCoords.length; i++) {
      const t = treeCoords[i];
      dummy.position.set(t.x, t.y - 0.15, t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      crownLowInst.setMatrixAt(i, dummy.matrix);
      crownHighInst.setMatrixAt(i, dummy.matrix);

      cTmp.copy(pineA).lerp(pineB, t.tint);
      crownLowInst.setColorAt(i, cTmp);
      crownHighInst.setColorAt(i, cTmp);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    crownLowInst.instanceMatrix.needsUpdate = true;
    crownHighInst.instanceMatrix.needsUpdate = true;
    if (crownLowInst.instanceColor) crownLowInst.instanceColor.needsUpdate = true;
    if (crownHighInst.instanceColor) crownHighInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownLowInst.computeBoundingSphere();
    crownHighInst.computeBoundingSphere();
    root.add(trunkInst, crownLowInst, crownHighInst);
  }

  // Coastal & Bluff Basalt Boulders (InstancedMesh)
  const boulderCoords: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw: number; tint: number }> = [];
  for (let i = 0; i < 360 && boulderCoords.length < 90; i++) {
    const a = hash01(i * 11 + 21) * Math.PI * 2;
    const r = 24 + hash01(i * 11 + 22) * 72;
    const wx = VORTARIX_ISLAND_CENTER.x + Math.cos(a) * r;
    const wz = VORTARIX_ISLAND_CENTER.z + Math.sin(a) * r;
    const wy = getVortarixIslandElevation(wx, wz);
    if (wy < 95.5 || !isClearPropZone(wx, wz)) continue;
    const sc = 0.85 + hash01(i * 11 + 23) * 2.1;
    boulderCoords.push({
      x: wx,
      y: wy,
      z: wz,
      sx: sc * (0.9 + hash01(i + 4) * 0.4),
      sy: sc * (0.65 + hash01(i + 5) * 0.35),
      sz: sc * (0.9 + hash01(i + 6) * 0.4),
      yaw: hash01(i + 7) * Math.PI * 2,
      tint: hash01(i + 8),
    });
  }
  if (boulderCoords.length > 0) {
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.0, 0));
    const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.08 }));
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, boulderCoords.length);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const slateA = new THREE.Color(0x3a4350);
    const slateB = new THREE.Color(0x525b68);
    const cTmp = new THREE.Color();
    for (let i = 0; i < boulderCoords.length; i++) {
      const b = boulderCoords[i];
      dummy.position.set(b.x, b.y + b.sy * 0.3, b.z);
      dummy.rotation.set(b.tint * 0.5, b.yaw, b.tint * 0.3);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
      cTmp.copy(slateA).lerp(slateB, b.tint);
      rockInst.setColorAt(i, cTmp);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    root.add(rockInst);
  }

  scene.add(root);

  return {
    root,
    dynamicObjects,
    beaconHead,
    update: (elapsed: number) => {
      beaconHead.rotation.y = elapsed * 1.45;
      crystalGlowMat.emissiveIntensity = 1.25 + Math.sin(elapsed * 2.4) * 0.38;
    },
    dispose: () => {
      root.parent?.remove(root);
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
      disposables.length = 0;
    },
  };
}
