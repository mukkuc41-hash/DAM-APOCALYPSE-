import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildDamWorld, DamWorld } from '../worldBuilder';
import { MonitorScreenRenderer, TextureLibrary } from '../textures';
import { createRealisticPuddleMaterial, createReservoirWaterMaterial } from '../materials';
import { runStructuralAudit } from '../structuralAudit';
import { getModFractionSpawn, MOD_FRACTION_CATEGORIES } from '../types';
import { FORTY_AQUATIC_CREATURES } from '../aquaticCreatureRegistry';
import { TiamatPrimeManager } from '../tiamatPrime';
import { AetherChernobogManager } from '../aetherChernobog';
import { VoraxisManager } from '../voraxisTitan';

function createMockCanvas2dContext() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    imageSmoothingEnabled: true,
    save: noop,
    restore: noop,
    scale: noop,
    rotate: noop,
    translate: noop,
    transform: noop,
    setTransform: noop,
    resetTransform: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (text: string) => ({ width: text.length * 7 }),
    setLineDash: noop,
    getLineDash: () => [],
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createPattern: () => ({}),
    drawImage: noop,
    createImageData: (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    putImageData: noop,
  };
}

describe('Structural Audit, Real Water, Speed Boats & MOD FRACTION System', () => {
  const prevDocument = (globalThis as { document?: unknown }).document;
  let scene: THREE.Scene;
  let world: DamWorld;

  before(() => {
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        width: 512,
        height: 512,
        style: {},
        getContext: () => createMockCanvas2dContext(),
      }),
    };
    scene = new THREE.Scene();
    const water = createReservoirWaterMaterial();
    const puddle = createRealisticPuddleMaterial();
    world = buildDamWorld(
      scene,
      new TextureLibrary(1, false),
      new MonitorScreenRenderer(1),
      water.material,
      puddle.material
    );
  });

  after(() => {
    (globalThis as { document?: unknown }).document = prevDocument;
  });

  it('passes automated structural audit with zero wall overlaps, teleport issues, water overlaps, fake water meshes, or spawn collisions', () => {
    const spawns = MOD_FRACTION_CATEGORIES.flatMap((cat) =>
      cat.entries.map((entry) => {
        const sp = getModFractionSpawn(entry.role, entry.spawnDam);
        return { label: entry.label, x: sp.x, y: sp.y, z: sp.z };
      })
    );
    const report = runStructuralAudit(world, scene, spawns);
    assert.equal(report.wallOverlaps.length, 0);
    assert.equal(report.teleportIssues.length, 0);
    assert.equal(report.waterOverlaps.length, 0);
    assert.equal(report.fakeWaterMeshes.length, 0);
    assert.equal(report.spawnClearanceIssues.length, 0);
  });

  it('deploys 4 interactive high-detail speed boats across all navigable water bodies over deep water', () => {
    const boatSpecs: Array<{
      key: 'boat' | 'boat_primary' | 'boat_deep_lake' | 'boat_ocean';
      interactiveId: string;
      expectedWaterY: number;
    }> = [
      { key: 'boat', interactiveId: 'board_patrol_boat', expectedWaterY: 0 },
      { key: 'boat_primary', interactiveId: 'board_boat_primary', expectedWaterY: 58 },
      { key: 'boat_deep_lake', interactiveId: 'board_boat_deep_lake', expectedWaterY: 98 },
      { key: 'boat_ocean', interactiveId: 'board_boat_ocean', expectedWaterY: -2 },
    ];

    for (const spec of boatSpecs) {
      const group = world.facilities.fleetGroups[spec.key];
      assert.ok(group, `Missing fleetGroup for ${spec.key}`);
      const props = group.userData.props as THREE.Object3D[] | undefined;
      assert.ok(Array.isArray(props) && props.length === 2, `${spec.key} must have twin outboard propellers`);
      assert.ok(group.userData.wakeGroup, `${spec.key} must have pre-allocated 3D wakeGroup`);

      const interactive = world.interactives.find((i) => i.extraId === spec.key);
      assert.ok(interactive && interactive.id === spec.interactiveId, `Missing boarding interactive for ${spec.key}`);

      const terrainY = world.getTerrainHeight(group.position.x, group.position.z);
      assert.ok(
        terrainY < spec.expectedWaterY - 0.35,
        `${spec.key} terrainY=${terrainY.toFixed(2)} must be below waterSurface=${spec.expectedWaterY}`
      );
      assert.ok(Number.isFinite(group.position.y));
    }
  });

  it('defines exact MOD FRACTION categories, labels, and Dam 1 / Dam 2 spawn coordinates', () => {
    const expectedCategories = [
      { title: 'ENGINEER', labels: ['Engineer Dam 1', 'Engineer Dam 2'] },
      { title: 'RAIDERS', labels: ['Raiders Dam 1', 'Raiders Dam 2'] },
      { title: 'OPERATORS', labels: ['Operator Dam 1', 'Operator Dam 2'] },
      { title: 'OIL RAIDERS', labels: ['Oil Raiders Dam 1'] },
      { title: 'SECURITY', labels: ['Security Dam 1', 'Security Dam 2'] },
      { title: 'SPECIAL RAIDERS', labels: ['Special Raiders Dam', 'Special Raiders Dam 2'] },
      { title: 'ADMIN GOD MODE', labels: ['Admin God Mode Dam 1', 'Admin God Mode Dam 2'] },
      { title: 'ADMIN SECURITY', labels: ['Admin Security Dam 1', 'Admin Security Dam 2'] },
    ];

    assert.equal(MOD_FRACTION_CATEGORIES.length, 8);
    let totalEntries = 0;

    MOD_FRACTION_CATEGORIES.forEach((cat, idx) => {
      assert.equal(cat.category, expectedCategories[idx].title);
      assert.deepEqual(
        cat.entries.map((e) => e.label),
        expectedCategories[idx].labels
      );
      for (const entry of cat.entries) {
        totalEntries++;
        const sp = getModFractionSpawn(entry.role, entry.spawnDam);
        if (entry.spawnDam === 'dam1') {
          assert.ok(sp.z <= -370, `${entry.label} must spawn at Primary Dam (z <= -370), got ${sp.z}`);
        } else {
          assert.ok(sp.z >= -44, `${entry.label} must spawn at Secondary Dam (z >= -44), got ${sp.z}`);
        }
      }
    });

    assert.equal(totalEntries, 15);
  });

  it('strictly preserves giants, 3-floor evacuation center, 23+23 facilities, 5+5 gates, and 40 aquatic creatures', () => {
    assert.equal(typeof TiamatPrimeManager, 'function');
    assert.equal(typeof AetherChernobogManager, 'function');
    assert.equal(typeof VoraxisManager, 'function');
    assert.equal(FORTY_AQUATIC_CREATURES.length, 40);
    assert.equal(world.compositeDam.spillwayGates.length, 5);
    assert.equal(world.expansion.primarySpillwayGates.length, 5);
    assert.ok(world.facilitiesBundle.records.length >= 46);
    assert.equal(new Set(world.facilitiesBundle.records.filter((r) => r.dam === 'primary').map((r) => r.categoryId)).size, 23);
    assert.equal(new Set(world.facilitiesBundle.records.filter((r) => r.dam === 'secondary').map((r) => r.categoryId)).size, 23);
    assert.ok(world.evacCenter && world.floors.filter((f) => f.name.includes('Evac')).length >= 3);
  });
});
