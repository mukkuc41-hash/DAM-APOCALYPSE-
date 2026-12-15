import * as THREE from 'three';
import {
  DamFacilitiesBundle,
  FacilityLightZone,
  FacilityRecord,
  FacilitySector,
  RelocatableBuildingRuntime,
  RelocatableFloorBinding,
  RelocatableInteractiveBinding,
  RelocatableTransform,
  RelocatableWallBinding,
  RelocateResult,
} from './facilityRegistry';
import type { FloorZone, InteractiveZone, WallBox } from './worldBuilder';
import type { TextureLibrary } from './textures';

export interface ExclusionBox {
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Strict no-build zones protecting dams, reservoirs, spillways, rivers, roads & core buildings
export const NO_BUILD_EXCLUSIONS: ExclusionBox[] = [
  { label: 'Secondary Dam Structure', minX: -160, maxX: 270, minZ: -52, maxZ: -31 },
  { label: 'Primary Dam Structure & Spillways', minX: -162, maxX: 146, minZ: -432, maxZ: -407 },
  { label: 'Deep Lake Water Basin', minX: -240, maxX: 240, minZ: -740, maxZ: -427 },
  { label: 'Primary Reservoir Water', minX: -135, maxX: 270, minZ: -246, maxZ: -41 },
  { label: 'Primary Tailrace & Gorge Channel', minX: -48, maxX: 30, minZ: -412, maxZ: -240 },
  { label: 'Secondary Reservoir Water & Channel', minX: -135, maxX: 65, minZ: -31, maxZ: 210 },
  { label: 'East Lower Basin & Stilling Basins', minX: 110, maxX: 275, minZ: -31, maxZ: 210 },
  { label: 'Downstream Ocean & Coastal Headland', minX: -360, maxX: 360, minZ: 205, maxZ: 700 },
  { label: 'Approach Highway Road', minX: 19, maxX: 39, minZ: 12, maxZ: 220 },
  { label: 'Canyon Service Highway', minX: 55.5, maxX: 69.5, minZ: -402, maxZ: -22 },
  { label: 'Secondary Core Powerhouse & Atrium', minX: -72, maxX: 35, minZ: -33, maxZ: -7 },
  { label: 'Secondary East Apron Switchyard & Helipad', minX: 70, maxX: 114, minZ: -30, maxZ: 13 },
  { label: 'Secondary Treatment Plant & Workshop', minX: 65, maxX: 112, minZ: 13.5, maxZ: 94 },
  { label: 'Secondary Medical, Security & Operator Wing', minX: 4, maxX: 66, minZ: 13.5, maxZ: 125 },
  { label: 'Primary Core 6-Room Complex', minX: -38, maxX: 57, minZ: -412, maxZ: -371 },
];

export interface BuildingCreateSpec {
  id: string;
  categoryId: number;
  name: string;
  dam: 'primary' | 'secondary';
  sector: FacilitySector;
  centerX: number;
  centerZ: number;
  baseY: number;
  width: number;
  depth: number;
  height?: number;
  rotDeg?: number;
  roadAnchor: { x: number; z: number };
  doorSide: 'north' | 'south' | 'east' | 'west';
  doorWidth?: number;
  lightColor?: number;
  wallColor?: number;
  accentColor?: number;
  signTitle: string[];
  signFg?: string;
}

export interface BuildingMaterials {
  cleanConcreteMat: THREE.Material;
  damConcreteMat: THREE.Material;
  steelMat: THREE.Material;
  darkSteelMat: THREE.Material;
  floorTileMat: THREE.Material;
}

export interface BuiltBuildingContext {
  runtime: RelocatableBuildingRuntime;
  record: FacilityRecord;
  addLocalBox: (
    w: number,
    h: number,
    d: number,
    lx: number,
    ly: number,
    lz: number,
    mat: THREE.Material,
    collide?: boolean,
    shadow?: boolean
  ) => THREE.Mesh;
  addLocalInteractive: (
    id: string,
    label: string,
    actionText: string,
    type: InteractiveZone['type'],
    lx: number,
    ly: number,
    lz: number,
    extraId?: string,
    radius?: number
  ) => InteractiveZone;
  addLocalSign: (
    lines: string[],
    w: number,
    h: number,
    lx: number,
    ly: number,
    lz: number,
    rotY?: number,
    bg?: string,
    fg?: string
  ) => void;
}

function transformPointXZ(
  lx: number,
  lz: number,
  t: RelocatableTransform
): { x: number; z: number } {
  const rad = (t.rotDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const sx = lx * t.scale;
  const sz = lz * t.scale;
  // Match Three.js Y-axis rotation: x' = x*cos(r) + z*sin(r), z' = -x*sin(r) + z*cos(r)
  return {
    x: t.x + sx * c + sz * s,
    z: t.z - sx * s + sz * c,
  };
}

function computeRotatedLocalBoundsXZ(
  lMinX: number,
  lMaxX: number,
  lMinZ: number,
  lMaxZ: number,
  t: RelocatableTransform
): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const corners = [
    transformPointXZ(lMinX, lMinZ, t),
    transformPointXZ(lMaxX, lMinZ, t),
    transformPointXZ(lMinX, lMaxZ, t),
    transformPointXZ(lMaxX, lMaxZ, t),
  ];
  return {
    minX: Math.min(...corners.map((c) => c.x)),
    maxX: Math.max(...corners.map((c) => c.x)),
    minZ: Math.min(...corners.map((c) => c.z)),
    maxZ: Math.max(...corners.map((c) => c.z)),
  };
}

export function syncRelocatableWorldBounds(
  rb: RelocatableBuildingRuntime,
  getTerrainHeight?: (x: number, z: number) => number,
  record?: FacilityRecord
): void {
  const t = rb.currentTransform;
  rb.rootGroup.position.set(t.x, rb.baseY, t.z);
  rb.rootGroup.rotation.y = (t.rotDeg * Math.PI) / 180;
  rb.rootGroup.scale.set(t.scale, t.scale, t.scale);
  rb.rootGroup.updateMatrixWorld(true);

  // Sync plinth foundation down to terrain depth
  const ty = getTerrainHeight ? getTerrainHeight(t.x, t.z) : rb.baseY - 4;
  const plinthBottom = Math.min(rb.baseY - 0.5, ty - 2.0);
  const plinthH = Math.max(1.0, rb.baseY - plinthBottom);
  rb.plinthMesh.scale.set(t.scale, plinthH, t.scale);
  rb.plinthMesh.position.set(t.x, plinthBottom + plinthH * 0.5, t.z);
  rb.plinthMesh.rotation.y = (t.rotDeg * Math.PI) / 180;

  // Sync road connector strip between building and nearest road anchor
  const dx = t.x - rb.roadAnchor.x;
  const dz = t.z - rb.roadAnchor.z;
  const dist = Math.max(2.0, Math.hypot(dx, dz));
  rb.connectorMesh.position.set((t.x + rb.roadAnchor.x) * 0.5, rb.baseY - 0.06, (t.z + rb.roadAnchor.z) * 0.5);
  rb.connectorMesh.rotation.y = Math.atan2(dx, dz);
  rb.connectorMesh.scale.set(1, 1, dist);

  for (const f of rb.floors) {
    const b = computeRotatedLocalBoundsXZ(f.localMinX, f.localMaxX, f.localMinZ, f.localMaxZ, t);
    f.zone.minX = b.minX;
    f.zone.maxX = b.maxX;
    f.zone.minZ = b.minZ;
    f.zone.maxZ = b.maxZ;
    f.zone.y = rb.baseY + f.localY * t.scale;
  }

  for (const w of rb.walls) {
    const b = computeRotatedLocalBoundsXZ(w.localMinX, w.localMaxX, w.localMinZ, w.localMaxZ, t);
    w.box.minX = b.minX;
    w.box.maxX = b.maxX;
    w.box.minZ = b.minZ;
    w.box.maxZ = b.maxZ;
    w.box.minY = rb.baseY + w.localMinY * t.scale;
    w.box.maxY = rb.baseY + w.localMaxY * t.scale;
  }

  for (const inter of rb.interactives) {
    const p = transformPointXZ(inter.localPos.x, inter.localPos.z, t);
    inter.zone.position.set(p.x, rb.baseY + inter.localPos.y * t.scale, p.z);
    inter.zone.radius = inter.baseRadius * Math.max(1.0, t.scale);
  }

  if (rb.lightZone && rb.lightLocalPos) {
    const lp = transformPointXZ(rb.lightLocalPos.x, rb.lightLocalPos.z, t);
    rb.lightZone.position.set(lp.x, rb.baseY + rb.lightLocalPos.y * t.scale, lp.z);
  }

  if (record) {
    const tp = transformPointXZ(rb.teleportLocal.x, rb.teleportLocal.z, t);
    record.teleportPos = {
      x: Number(tp.x.toFixed(1)),
      y: Number((rb.baseY + 0.25).toFixed(1)),
      z: Number(tp.z.toFixed(1)),
    };
  }
}

export function createRelocatableBuilding(
  scene: THREE.Scene,
  tex: TextureLibrary,
  mats: BuildingMaterials,
  spec: BuildingCreateSpec,
  floors: FloorZone[],
  walls: WallBox[],
  interactives: InteractiveZone[],
  bundle: DamFacilitiesBundle,
  getTerrainHeight?: (x: number, z: number) => number
): BuiltBuildingContext {
  const h = spec.height ?? 5.4;
  const hw = spec.width * 0.5;
  const hd = spec.depth * 0.5;
  const wallT = 0.42;
  const doorW = spec.doorWidth ?? 4.0;
  const rotDeg = spec.rotDeg ?? 0;

  const rootGroup = new THREE.Group();
  scene.add(rootGroup);
  bundle.dynamicObjects.push(rootGroup);

  // Terrain-grounded foundation plinth (always reaches ground below slab!)
  const plinthMesh = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.8, 1.0, spec.depth + 0.8),
    mats.damConcreteMat
  );
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  scene.add(plinthMesh);
  bundle.dynamicObjects.push(plinthMesh);

  // Ground-level concrete walkway connector back toward dam road
  const connectorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.12, 1.0),
    mats.cleanConcreteMat
  );
  connectorMesh.receiveShadow = true;
  scene.add(connectorMesh);
  bundle.dynamicObjects.push(connectorMesh);

  const floorBindings: RelocatableFloorBinding[] = [];
  const wallBindings: RelocatableWallBinding[] = [];
  const interBindings: RelocatableInteractiveBinding[] = [];

  const registerFloor = (
    lMinX: number,
    lMaxX: number,
    lMinZ: number,
    lMaxZ: number,
    lY: number,
    name: string
  ) => {
    const zone: FloorZone = {
      minX: spec.centerX + lMinX,
      maxX: spec.centerX + lMaxX,
      minZ: spec.centerZ + lMinZ,
      maxZ: spec.centerZ + lMaxZ,
      y: spec.baseY + lY,
      name,
    };
    floors.push(zone);
    floorBindings.push({
      zone,
      localMinX: lMinX,
      localMaxX: lMaxX,
      localMinZ: lMinZ,
      localMaxZ: lMaxZ,
      localY: lY,
    });
  };

  const initialTransform: RelocatableTransform = {
    x: spec.centerX,
    z: spec.centerZ,
    rotDeg,
    scale: 1,
  };

  const addLocalBox = (
    bw: number,
    bh: number,
    bd: number,
    lx: number,
    ly: number,
    lz: number,
    mat: THREE.Material,
    collide = false,
    shadow = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = shadow;
    m.receiveShadow = true;
    rootGroup.add(m);
    if (collide) {
      const lMinX = lx - bw * 0.5;
      const lMaxX = lx + bw * 0.5;
      const lMinY = ly - bh * 0.5;
      const lMaxY = ly + bh * 0.5;
      const lMinZ = lz - bd * 0.5;
      const lMaxZ = lz + bd * 0.5;
      const wb = computeRotatedLocalBoundsXZ(lMinX, lMaxX, lMinZ, lMaxZ, initialTransform);
      const box: WallBox = {
        minX: wb.minX,
        maxX: wb.maxX,
        minY: spec.baseY + lMinY,
        maxY: spec.baseY + lMaxY,
        minZ: wb.minZ,
        maxZ: wb.maxZ,
      };
      walls.push(box);
      wallBindings.push({
        box,
        localMinX: lMinX,
        localMaxX: lMaxX,
        localMinY: lMinY,
        localMaxY: lMaxY,
        localMinZ: lMinZ,
        localMaxZ: lMaxZ,
      });
    }
    return m;
  };

  const addLocalInteractive = (
    id: string,
    label: string,
    actionText: string,
    type: InteractiveZone['type'],
    lx: number,
    ly: number,
    lz: number,
    extraId?: string,
    radius = 3.6
  ): InteractiveZone => {
    const localPos = new THREE.Vector3(lx, ly, lz);
    const wp = transformPointXZ(lx, lz, initialTransform);
    const zone: InteractiveZone = {
      id,
      label,
      actionText,
      type,
      extraId,
      position: new THREE.Vector3(wp.x, spec.baseY + ly, wp.z),
      radius,
    };
    interactives.push(zone);
    interBindings.push({ zone, localPos, baseRadius: radius });
    return zone;
  };

  const addLocalSign = (
    lines: string[],
    sw: number,
    sh: number,
    lx: number,
    ly: number,
    lz: number,
    ry = 0,
    bg = '#09111e',
    fg = '#38bdf8'
  ) => {
    const st = tex.createSignTexture(lines, { bg, fg, width: 512, height: 176 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: st }));
    m.position.set(lx, ly, lz);
    m.rotation.y = ry;
    rootGroup.add(m);
  };

  // Floor finish & walkable zones (Interior + Roof)
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width - 0.5, spec.depth - 0.5),
    mats.floorTileMat
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, 0.025, 0);
  floorMesh.receiveShadow = true;
  rootGroup.add(floorMesh);

  registerFloor(-hw - 0.4, hw + 0.4, -hd - 0.4, hd + 0.4, 0, spec.name);
  registerFloor(-hw - 0.2, hw + 0.2, -hd - 0.2, hd + 0.2, h, `${spec.name} Roof`);

  const wallMat =
    spec.wallColor !== undefined
      ? new THREE.MeshStandardMaterial({ color: spec.wallColor, roughness: 0.55, metalness: 0.18 })
      : mats.cleanConcreteMat;
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor ?? 0x0284c7,
    roughness: 0.35,
    metalness: 0.45,
  });

  // Roof slab + trim fascia + interior light fixtures
  addLocalBox(spec.width + 0.4, 0.45, spec.depth + 0.4, 0, h - 0.22, 0, mats.cleanConcreteMat, true);
  addLocalBox(spec.width + 0.5, 0.22, spec.depth + 0.5, 0, h - 0.05, 0, accentMat, false, false);

  const fixtureMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const lightZoneId = `light_${spec.id}`;
  for (const fx of [-spec.width * 0.24, spec.width * 0.24]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.85), fixtureMat);
    panel.position.set(fx, h - 0.5, 0);
    rootGroup.add(panel);
  }
  const lightZone: FacilityLightZone = {
    id: lightZoneId,
    facilityName: spec.name,
    dam: spec.dam,
    position: new THREE.Vector3(spec.centerX, spec.baseY + h * 0.65, spec.centerZ),
    radius: Math.max(spec.width, spec.depth) * 0.72,
    lightsOn: true,
    fixtureMat,
    lightColor: spec.lightColor ?? 0xf8fafc,
  };
  bundle.lights.push(lightZone);

  // Build 4 perimeter walls with a wide OPEN portal + steel lintel on doorSide
  const doorH = Math.min(3.8, h - 1.1);
  const buildSideWall = (
    side: 'north' | 'south' | 'east' | 'west',
    isDoorSide: boolean
  ) => {
    const isNS = side === 'north' || side === 'south';
    const span = isNS ? spec.width : spec.depth;
    const wallY = h * 0.5;
    const posCoord =
      side === 'north' ? -hd + wallT * 0.5
      : side === 'south' ? hd - wallT * 0.5
      : side === 'west' ? -hw + wallT * 0.5
      : hw - wallT * 0.5;

    if (!isDoorSide) {
      if (isNS) {
        addLocalBox(span, h, wallT, 0, wallY, posCoord, wallMat, true);
      } else {
        addLocalBox(wallT, h, span, posCoord, wallY, 0, wallMat, true);
      }
      return;
    }

    const sideLen = Math.max(1.0, (span - doorW) * 0.5);
    const offset = doorW * 0.5 + sideLen * 0.5;
    const lintelH = Math.max(0.8, h - doorH);
    const lintelY = doorH + lintelH * 0.5;

    if (isNS) {
      addLocalBox(sideLen, h, wallT, -offset, wallY, posCoord, wallMat, true);
      addLocalBox(sideLen, h, wallT, offset, wallY, posCoord, wallMat, true);
      addLocalBox(doorW, lintelH, wallT, 0, lintelY, posCoord, mats.darkSteelMat, true);
    } else {
      addLocalBox(wallT, h, sideLen, posCoord, wallY, -offset, wallMat, true);
      addLocalBox(wallT, h, sideLen, posCoord, wallY, offset, wallMat, true);
      addLocalBox(wallT, lintelH, doorW, posCoord, lintelY, 0, mats.darkSteelMat, true);
    }

    // Overhead entrance sign + Interior Wall Light Switch next to portal!
    const signZ = side === 'north' ? posCoord - 0.35 : side === 'south' ? posCoord + 0.35 : 0;
    const signX = side === 'west' ? posCoord - 0.35 : side === 'east' ? posCoord + 0.35 : 0;
    const signRot =
      side === 'north' ? Math.PI
      : side === 'south' ? 0
      : side === 'west' ? -Math.PI / 2
      : Math.PI / 2;
    addLocalSign(
      spec.signTitle,
      Math.min(doorW + 0.8, 5.2),
      1.15,
      signX,
      doorH + 0.55,
      signZ,
      signRot,
      '#060d1a',
      spec.signFg ?? '#38bdf8'
    );

    // Interior wall light switch right inside door jamb
    const swX = isNS ? -doorW * 0.5 - 0.65 : side === 'west' ? posCoord + 0.32 : posCoord - 0.32;
    const swZ = isNS ? (side === 'north' ? posCoord + 0.32 : posCoord - 0.32) : -doorW * 0.5 - 0.65;
    const swPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.16), mats.darkSteelMat);
    swPlate.position.set(swX, 1.45, swZ);
    rootGroup.add(swPlate);
    const swIndMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const swLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.18), swIndMat);
    swLed.position.set(swX, 1.52, swZ);
    rootGroup.add(swLed);
    lightZone.switchIndicatorMat = swIndMat;

    addLocalInteractive(
      `switch_${spec.id}`,
      `${spec.name} Lighting`,
      `Toggle Lights — ${spec.name}`,
      'light_switch',
      swX,
      1.2,
      swZ,
      lightZoneId,
      3.0
    );
  };

  buildSideWall('north', spec.doorSide === 'north');
  buildSideWall('south', spec.doorSide === 'south');
  buildSideWall('east', spec.doorSide === 'east');
  buildSideWall('west', spec.doorSide === 'west');

  const teleportLocal =
    spec.doorSide === 'north'
      ? new THREE.Vector3(0, 0.25, -hd + 2.1)
      : spec.doorSide === 'south'
      ? new THREE.Vector3(0, 0.25, hd - 2.1)
      : spec.doorSide === 'west'
      ? new THREE.Vector3(-hw + 2.1, 0.25, 0)
      : new THREE.Vector3(hw - 2.1, 0.25, 0);
  const defaultTransform: RelocatableTransform = { ...initialTransform };
  const runtime: RelocatableBuildingRuntime = {
    id: spec.id,
    name: spec.name,
    dam: spec.dam,
    categoryId: spec.categoryId,
    baseY: spec.baseY,
    footprintW: spec.width,
    footprintD: spec.depth,
    rootGroup,
    plinthMesh,
    connectorMesh,
    roadAnchor: spec.roadAnchor,
    defaultTransform: { ...defaultTransform },
    currentTransform: { ...defaultTransform },
    floors: floorBindings,
    walls: wallBindings,
    interactives: interBindings,
    lightZone,
    lightLocalPos: new THREE.Vector3(0, h * 0.65, 0),
    teleportLocal,
  };

  const tpWorld = transformPointXZ(teleportLocal.x, teleportLocal.z, defaultTransform);
  const record: FacilityRecord = {
    id: `fac_${spec.id}`,
    categoryId: spec.categoryId,
    dam: spec.dam,
    name: spec.name,
    sector: spec.sector,
    floorY: spec.baseY,
    teleportPos: { x: tpWorld.x, y: spec.baseY + 0.25, z: tpWorld.z },
    lightZoneId,
    relocatableId: spec.id,
  };

  bundle.relocatables.push(runtime);
  bundle.records.push(record);
  syncRelocatableWorldBounds(runtime, getTerrainHeight, record);

  return {
    runtime,
    record,
    addLocalBox,
    addLocalInteractive,
    addLocalSign,
  };
}

function boxesOverlap(
  a: { minX: number; maxX: number; minZ: number; maxZ: number },
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  pad = 0.8
): boolean {
  return !(
    a.maxX + pad <= b.minX ||
    a.minX - pad >= b.maxX ||
    a.maxZ + pad <= b.minZ ||
    a.minZ - pad >= b.maxZ
  );
}

export function validateAndApplyRelocation(
  relocatables: RelocatableBuildingRuntime[],
  records: FacilityRecord[],
  buildingId: string,
  targetX: number,
  targetZ: number,
  rotDeg: number,
  scale: number,
  getTerrainHeight?: (x: number, z: number) => number
): RelocateResult {
  const rb = relocatables.find((r) => r.id === buildingId);
  if (!rb) {
    return { ok: false, reason: `Unknown building id "${buildingId}"` };
  }

  const clampedScale = THREE.MathUtils.clamp(Number.isFinite(scale) ? scale : 1, 0.85, 1.35);
  const normRot = Number.isFinite(rotDeg) ? ((rotDeg % 360) + 360) % 360 : 0;

  if (!Number.isFinite(targetX) || !Number.isFinite(targetZ)) {
    return { ok: false, reason: 'Invalid coordinates' };
  }
  if (targetX < -230 || targetX > 230 || targetZ < -420 || targetZ > 200) {
    return { ok: false, reason: 'Outside dam reservation perimeter bounds' };
  }

  const candidate: RelocatableTransform = {
    x: targetX,
    z: targetZ,
    rotDeg: normRot,
    scale: clampedScale,
  };
  const footprint = computeRotatedLocalBoundsXZ(
    -rb.footprintW * 0.5,
    rb.footprintW * 0.5,
    -rb.footprintD * 0.5,
    rb.footprintD * 0.5,
    candidate
  );

  // Check strict no-build exclusions (dams, reservoirs, spillways, roads, existing core buildings)
  for (const ex of NO_BUILD_EXCLUSIONS) {
    if (boxesOverlap(footprint, ex, 0.4)) {
      return { ok: false, reason: `Blocked: Overlaps ${ex.label}` };
    }
  }

  // Check against sibling relocatable buildings
  for (const other of relocatables) {
    if (other.id === rb.id) continue;
    const ob = computeRotatedLocalBoundsXZ(
      -other.footprintW * 0.5,
      other.footprintW * 0.5,
      -other.footprintD * 0.5,
      other.footprintD * 0.5,
      other.currentTransform
    );
    if (boxesOverlap(footprint, ob, 0.8)) {
      return { ok: false, reason: `Blocked: Overlaps ${other.name}` };
    }
  }

  rb.currentTransform = candidate;
  const rec = records.find((r) => r.relocatableId === rb.id);
  syncRelocatableWorldBounds(rb, getTerrainHeight, rec);
  return { ok: true };
}
