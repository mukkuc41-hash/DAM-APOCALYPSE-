import * as THREE from 'three';
import type { DamWorld, WallBox } from './worldBuilder';

export interface WallOverlapFinding {
  indexA: number;
  indexB: number;
  boxA: WallBox;
  boxB: WallBox;
  overlapX: number;
  overlapY: number;
  overlapZ: number;
  volume: number;
}

export interface TeleportClearanceFinding {
  facilityId: string;
  facilityName: string;
  pos: { x: number; y: number; z: number };
  issue: string;
}

export interface WaterSurfaceOverlapFinding {
  nameA: string;
  nameB: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yDiff: number;
}

export interface WaterMeshRect {
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  materialType: string;
  isFakeBasic?: boolean;
}

export interface StructuralAuditReport {
  wallOverlaps: WallOverlapFinding[];
  teleportIssues: TeleportClearanceFinding[];
  waterOverlaps: WaterSurfaceOverlapFinding[];
  fakeWaterMeshes: WaterMeshRect[];
  spawnClearanceIssues: Array<{ label: string; x: number; y: number; z: number; issue: string }>;
}

function isValidWallBox(w: WallBox): boolean {
  return (
    Number.isFinite(w.minX) &&
    Number.isFinite(w.maxX) &&
    Number.isFinite(w.minY) &&
    Number.isFinite(w.maxY) &&
    Number.isFinite(w.minZ) &&
    Number.isFinite(w.maxZ) &&
    w.maxY < 500 &&
    w.maxX > w.minX + 0.01 &&
    w.maxY > w.minY + 0.01 &&
    w.maxZ > w.minZ + 0.01
  );
}

/**
 * Classifies whether two overlapping WallBoxes represent a real unintended volumetric intersection
 * rather than an intentional structural joint (corner L/T wall tie, floor/roof slab cap,
 * flush bulkhead collar, or adjacent abutment pier).
 */
export function isUnintendedWallOverlap(a: WallBox, b: WallBox): {
  overlapX: number;
  overlapY: number;
  overlapZ: number;
  unintended: boolean;
} {
  const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
  const overlapY = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
  const overlapZ = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);

  if (overlapX <= 0.15 || overlapY <= 0.15 || overlapZ <= 0.15) {
    return { overlapX, overlapY, overlapZ, unintended: false };
  }

  const aW = a.maxX - a.minX;
  const aH = a.maxY - a.minY;
  const aD = a.maxZ - a.minZ;
  const bW = b.maxX - b.minX;
  const bH = b.maxY - b.minY;
  const bD = b.maxZ - b.minZ;

  // Intentional corner / T-joint wall intersections: thin wall ends meeting perpendicular walls
  const thinAxisX = Math.min(aW, bW) <= 1.15 && overlapX <= Math.min(aW, bW) + 0.05 && overlapZ <= 1.25;
  const thinAxisZ = Math.min(aD, bD) <= 1.15 && overlapZ <= Math.min(aD, bD) + 0.05 && overlapX <= 1.25;
  if (thinAxisX || thinAxisZ) {
    return { overlapX, overlapY, overlapZ, unintended: false };
  }

  // Intentional floor/ceiling/cornice slab seating onto supporting wall top/bottom
  if (Math.min(aH, bH) <= 1.4 && overlapY <= 0.85) {
    return { overlapX, overlapY, overlapZ, unintended: false };
  }

  // Intentional thin rail / parapet / curb segments
  if ((overlapX <= 0.75 || overlapZ <= 0.75) && overlapY <= 1.5) {
    return { overlapX, overlapY, overlapZ, unintended: false };
  }

  // Intentional deep massive concrete dam monolith / abutment foundations (both >= 6m wide and deep)
  const bothMassiveConcrete =
    Math.min(aW, bW) >= 4.0 && Math.min(aD, bD) >= 4.0 && Math.min(aH, bH) >= 4.0;
  const contained =
    (a.minX >= b.minX - 0.1 && a.maxX <= b.maxX + 0.1 && a.minZ >= b.minZ - 0.1 && a.maxZ <= b.maxZ + 0.1) ||
    (b.minX >= a.minX - 0.1 && b.maxX <= a.maxX + 0.1 && b.minZ >= a.minZ - 0.1 && b.maxZ <= a.maxZ + 0.1);
  if (bothMassiveConcrete && !contained) {
    // Adjacent monolith pier/buttress tie-in with <= 2.5m overlap
    if (Math.min(overlapX, overlapZ) <= 2.5) {
      return { overlapX, overlapY, overlapZ, unintended: false };
    }
  }

  // Unintended intersection: substantial 3D volumetric overlap between distinct solids
  const unintended = overlapX > 0.75 && overlapY > 0.55 && overlapZ > 0.75;
  return { overlapX, overlapY, overlapZ, unintended };
}

export function hitsAnyWall(walls: WallBox[], x: number, y: number, z: number, r = 0.42): boolean {
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (!isValidWallBox(w)) continue;
    if (y + 1.55 > w.minY && y + 0.25 < w.maxY) {
      if (x + r > w.minX && x - r < w.maxX && z + r > w.minZ && z - r < w.maxZ) {
        return true;
      }
    }
  }
  return false;
}

export function collectWaterSurfaceRects(world: DamWorld, scene?: THREE.Scene): WaterMeshRect[] {
  const rects: WaterMeshRect[] = [];

  const pushPlane = (name: string, mesh: THREE.Mesh | undefined | null) => {
    if (!mesh) return;
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const matType = mat?.type ?? 'Unknown';
    const isBasic = mat instanceof THREE.MeshBasicMaterial;
    rects.push({
      name,
      minX: Number(box.min.x.toFixed(2)),
      maxX: Number(box.max.x.toFixed(2)),
      minZ: Number(box.min.z.toFixed(2)),
      maxZ: Number(box.max.z.toFixed(2)),
      y: Number(mesh.position.y.toFixed(2)),
      materialType: matType,
      isFakeBasic: isBasic,
    });
  };

  pushPlane('world.waterMesh (Downstream Giant Water Bodies)', world.waterMesh);
  pushPlane('world.upperWaterMesh (Primary Reservoir)', world.upperWaterMesh);
  pushPlane('world.secondaryWaterMesh (Secondary Reservoir)', world.secondaryWaterMesh);
  pushPlane('expansion.upperCatchmentWater (Deep Lake)', world.expansion.upperCatchmentWater);
  world.expansion.connectingRiverMeshes.forEach((m, idx) =>
    pushPlane(`expansion.connectingRiverMeshes[${idx}]`, m)
  );
  pushPlane('compositeDam.eastUpperWaterMesh', world.compositeDam.eastUpperWaterMesh);
  pushPlane('compositeDam.eastLowerWaterMesh', world.compositeDam.eastLowerWaterMesh);
  pushPlane('compositeDam.auxTailraceWaterMesh', world.compositeDam.auxTailraceWaterMesh);
  pushPlane('largeDamWater.eastForebayWaterMesh', world.largeDamWater.eastForebayWaterMesh);
  pushPlane('largeDamWater.eastDownstreamChannelWater', world.largeDamWater.eastDownstreamChannelWater);
  pushPlane('largeDamWater.downstreamRiverBridgeWater', world.largeDamWater.downstreamRiverBridgeWater);
  pushPlane('primordialExpanse.oceanSurface', world.primordialExpanse.oceanSurface);

  // Also scan scene for any stray flat water/sheen MeshBasicMaterial planes
  if (scene) {
    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const nm = (obj.name || '').toLowerCase();
      if (
        (nm.includes('water') || nm.includes('sheen')) &&
        obj.material instanceof THREE.MeshBasicMaterial
      ) {
        pushPlane(`scene:${obj.name}`, obj);
      }
    });
  }

  return rects;
}

export function runStructuralAudit(
  world: DamWorld,
  scene?: THREE.Scene,
  roleSpawnCoords?: Array<{ label: string; x: number; y: number; z: number }>
): StructuralAuditReport {
  const wallOverlaps: WallOverlapFinding[] = [];
  const validWalls: Array<{ idx: number; box: WallBox }> = [];

  for (let i = 0; i < world.walls.length; i++) {
    const w = world.walls[i];
    if (isValidWallBox(w)) validWalls.push({ idx: i, box: w });
  }

  for (let i = 0; i < validWalls.length; i++) {
    const a = validWalls[i];
    for (let j = i + 1; j < validWalls.length; j++) {
      const b = validWalls[j];
      const res = isUnintendedWallOverlap(a.box, b.box);
      if (res.unintended) {
        wallOverlaps.push({
          indexA: a.idx,
          indexB: b.idx,
          boxA: a.box,
          boxB: b.box,
          overlapX: Number(res.overlapX.toFixed(2)),
          overlapY: Number(res.overlapY.toFixed(2)),
          overlapZ: Number(res.overlapZ.toFixed(2)),
          volume: Number((res.overlapX * res.overlapY * res.overlapZ).toFixed(2)),
        });
      }
    }
  }

  const teleportIssues: TeleportClearanceFinding[] = [];
  for (const rec of world.facilitiesBundle.records) {
    const { x, y, z } = rec.teleportPos;
    if (hitsAnyWall(world.walls, x, y, z, 0.38)) {
      teleportIssues.push({
        facilityId: rec.id,
        facilityName: rec.name,
        pos: rec.teleportPos,
        issue: 'Facility teleportPos collides with a solid WallBox',
      });
    }
    const gy = world.getGroundHeight(x, y + 0.6, z);
    if (Math.abs(gy - y) > 1.25) {
      teleportIssues.push({
        facilityId: rec.id,
        facilityName: rec.name,
        pos: rec.teleportPos,
        issue: `Facility teleportPos y=${y} mismatches groundHeight=${gy.toFixed(2)}`,
      });
    }
  }

  const waterRects = collectWaterSurfaceRects(world, scene);
  const waterOverlaps: WaterSurfaceOverlapFinding[] = [];
  for (let i = 0; i < waterRects.length; i++) {
    const a = waterRects[i];
    for (let j = i + 1; j < waterRects.length; j++) {
      const b = waterRects[j];
      const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
      const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
      const dy = Math.abs(a.y - b.y);
      if (ox > 0.35 && oz > 0.35 && dy < 1.2) {
        waterOverlaps.push({
          nameA: a.name,
          nameB: b.name,
          minX: Number(Math.max(a.minX, b.minX).toFixed(2)),
          maxX: Number(Math.min(a.maxX, b.maxX).toFixed(2)),
          minZ: Number(Math.max(a.minZ, b.minZ).toFixed(2)),
          maxZ: Number(Math.min(a.maxZ, b.maxZ).toFixed(2)),
          yDiff: Number(dy.toFixed(2)),
        });
      }
    }
  }

  const fakeWaterMeshes = waterRects.filter((r) => r.isFakeBasic);

  const spawnClearanceIssues: Array<{ label: string; x: number; y: number; z: number; issue: string }> = [];
  if (roleSpawnCoords) {
    for (const sp of roleSpawnCoords) {
      if (hitsAnyWall(world.walls, sp.x, sp.y, sp.z, 0.42)) {
        spawnClearanceIssues.push({ ...sp, issue: 'Spawn collides with WallBox' });
      }
      const gy = world.getGroundHeight(sp.x, sp.y + 1.0, sp.z);
      if (sp.y < gy - 0.5) {
        spawnClearanceIssues.push({ ...sp, issue: `Spawn y=${sp.y} below groundHeight=${gy.toFixed(2)}` });
      }
    }
  }

  return {
    wallOverlaps,
    teleportIssues,
    waterOverlaps,
    fakeWaterMeshes,
    spawnClearanceIssues,
  };
}
