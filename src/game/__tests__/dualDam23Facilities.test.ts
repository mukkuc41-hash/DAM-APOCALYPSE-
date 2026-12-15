import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildDamWorld, DamWorld, WallBox } from '../worldBuilder';
import { MonitorScreenRenderer, TextureLibrary } from '../textures';
import { FACILITY_CATEGORIES } from '../facilityRegistry';
import { validateAndApplyRelocation } from '../buildingRelocation';
import { HydroSimulation } from '../hydroSimulation';
import { TurbineState } from '../types';

function hitsWall(walls: WallBox[], x: number, y: number, z: number, r = 0.45): boolean {
  for (const w of walls) {
    if (y + 1.6 > w.minY && y + 0.3 < w.maxY) {
      if (x + r > w.minX && x - r < w.maxX && z + r > w.minZ && z - r < w.maxZ) {
        return true;
      }
    }
  }
  return false;
}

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

describe('Dual-Dam 23 Facilities, 5+5 Spillway Gates, Internal Galleries & Building Relocation', () => {
  const prevDocument = (globalThis as { document?: unknown }).document;
  let world: DamWorld;

  before(() => {
    (globalThis as { document?: unknown }).document = {
      createElement: (tag: string) => {
        if (tag === 'canvas') {
          return {
            width: 512,
            height: 512,
            getContext: () => createMockCanvas2dContext(),
          };
        }
        return {};
      },
    };
    const scene = new THREE.Scene();
    const tex = new TextureLibrary(1, false);
    const monitors = new MonitorScreenRenderer(1);
    const waterMat = new THREE.MeshBasicMaterial();
    const puddleMat = new THREE.MeshBasicMaterial();
    world = buildDamWorld(scene, tex, monitors, waterMat, puddleMat);
  });

  after(() => {
    if (prevDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDocument;
    }
  });

  it('1. Enforces exact 5 Primary + 5 Secondary = 10 Spillway Gates with active hydraulic flow', () => {
    assert.equal(world.expansion.primarySpillwayGates.length, 5);
    assert.equal(world.expansion.primarySpillwayJets.length, 5);
    assert.equal(world.compositeDam.spillwayGates.length, 5);

    const hydro = new HydroSimulation();
    assert.equal(hydro.primaryDam.gates.length, 5);
    assert.equal(hydro.compositeDam.spillwayGates.length, 5);
    assert.equal(hydro.primaryDam.gates.length + hydro.compositeDam.spillwayGates.length, 10);

    // Verify opening Primary Dam spillway gates measurably increases primary outflow
    const turbines: TurbineState[] = Array.from({ length: 5 }, (_, i) => ({
      id: i + 1,
      health: 100,
      active: true,
      underAttack: false,
      powerOutput: 40,
      rpm: 320,
      flowM3s: 10,
    }));
    hydro.primaryDam.upperReservoirLevel = 96.0;
    hydro.step({
      dt: 0.25,
      waterLevel: 221,
      safetyLevel: 300,
      criticalLevel: 356,
      breachActive: false,
      damIntegrity: 100,
      fractureDrain: 0,
      rainEnabled: false,
      isStorm: false,
      landslideBlocked: false,
      earthquakeActive: false,
      floodSurgeMultiplier: 1.0,
      extremeInflowMultiplier: 1.0,
      activeFires: 0,
      turbines,
    });
    const closedOutflow = hydro.primaryDam.outflowM3s;

    hydro.primaryDam.gates.forEach((g) => {
      g.targetOpening = 100;
      g.opening = 100;
    });
    hydro.step({
      dt: 0.25,
      waterLevel: 221,
      safetyLevel: 300,
      criticalLevel: 356,
      breachActive: false,
      damIntegrity: 100,
      fractureDrain: 0,
      rainEnabled: false,
      isStorm: false,
      landslideBlocked: false,
      earthquakeActive: false,
      floodSurgeMultiplier: 1.0,
      extremeInflowMultiplier: 1.0,
      activeFires: 0,
      turbines,
    });
    const openOutflow = hydro.primaryDam.outflowM3s;
    assert.ok(
      openOutflow > closedOutflow + 40,
      `Expected Primary Spillway gates to raise outflow (${closedOutflow} -> ${openOutflow})`
    );
    assert.ok(hydro.primaryDam.gates.every((g) => g.flowM3s > 8), 'Every Primary Spillway gate should discharge water');
  });

  it('2. Implements all 23 canonical facility categories across BOTH Primary & Secondary Dams', () => {
    const records = world.facilitiesBundle.records;
    assert.equal(FACILITY_CATEGORIES.length, 23);

    const primCats = new Set(records.filter((r) => r.dam === 'primary').map((r) => r.categoryId));
    const secCats = new Set(records.filter((r) => r.dam === 'secondary').map((r) => r.categoryId));

    for (let catId = 1; catId <= 23; catId++) {
      assert.ok(primCats.has(catId), `Primary Dam missing facility category #${catId}`);
      assert.ok(secCats.has(catId), `Secondary Dam missing facility category #${catId}`);
    }

    // Verify all facility teleport interiors are collision-free and provide solid ground support
    for (const rec of records) {
      const { x, y, z } = rec.teleportPos;
      assert.equal(
        hitsWall(world.walls, x, y, z),
        false,
        `Facility "${rec.name}" teleport interior blocked at (${x}, ${y}, ${z})`
      );
      const gy = world.getGroundHeight(x, y + 0.5, z);
      assert.ok(
        gy >= rec.floorY - 0.5,
        `Facility "${rec.name}" lacks solid floor at (${x}, ${y}, ${z}): got ${gy}`
      );
    }
  });

  it('3. Internal Inspection (#16) & Drainage (#17) Galleries inside BOTH Dams are traversable & connected', () => {
    const galleryChecks: Array<[string, number, number, number, string]> = [
      ['Secondary Drainage Gallery West', 39.5, 8.0, -38.0, 'Secondary Dam Drainage Gallery'],
      ['Secondary Drainage Gallery Mid', 46.0, 8.0, -38.0, 'Secondary Dam Drainage Gallery'],
      ['Secondary Inspection Gallery West', 39.5, 16.0, -38.0, 'Secondary Dam Inspection Gallery'],
      ['Secondary Inspection Gallery Mid', 68.0, 16.0, -38.0, 'Secondary Dam Inspection Gallery'],
      ['Primary Inspection Gallery Entry', 59.5, 88.0, -418.25, 'Primary Dam Inspection Gallery'],
      ['Primary Inspection Gallery East', 75.0, 88.0, -418.25, 'Primary Dam Inspection Gallery'],
      ['Primary Drainage Gallery East', 75.0, 80.0, -418.25, 'Primary Dam Drainage Gallery'],
      ['Primary Drainage Gallery West', 62.0, 80.0, -418.25, 'Primary Dam Drainage Gallery'],
    ];

    for (const [label, x, y, z, expectedName] of galleryChecks) {
      assert.equal(hitsWall(world.walls, x, y, z), false, `${label} is obstructed at (${x}, ${y}, ${z})`);
      const gy = world.getGroundHeight(x, y + 0.5, z);
      assert.ok(Math.abs(gy - y) < 0.6, `${label} ground height mismatch: expected ${y}, got ${gy}`);
      assert.equal(world.getLocationName(x, y, z), expectedName);
    }

    // Internal stair shafts connect Drainage & Inspection levels continuously
    const secMidRampY = world.getGroundHeight(52.75, 14.0, -38.0);
    assert.ok(secMidRampY > 9.0 && secMidRampY < 15.0, `Secondary Gallery Stair mid=${secMidRampY}`);
    const primMidRampY = world.getGroundHeight(83.5, 86.0, -418.25);
    assert.ok(primMidRampY > 81.0 && primMidRampY < 87.0, `Primary Gallery Stair mid=${primMidRampY}`);
  });

  it('4. Garage Roll-Up Doors toggle WallBox collision and facility lights register on both dams', () => {
    assert.ok(world.facilitiesBundle.garageDoors.length >= 4);
    assert.ok(world.facilitiesBundle.lights.length >= 28);

    const bay = world.facilitiesBundle.garageDoors.find((g) => g.id === 'sec_garage_bay_1')!;
    assert.ok(bay);
    assert.equal(bay.isOpen, true);
    assert.equal(hitsWall(world.walls, 20.4, 8.2, -13.65), false);

    // Close shutter -> updates collision box
    bay.isOpen = false;
    Object.assign(bay.wallBox, bay.closedBounds);
    assert.equal(hitsWall(world.walls, 20.4, 8.2, -13.65), true);

    // Re-open shutter -> clears collision box
    bay.isOpen = true;
    Object.assign(bay.wallBox, { minX: 0, maxX: 0, minY: 999, maxY: 999, minZ: 0, maxZ: 0 });
    assert.equal(hitsWall(world.walls, 20.4, 8.2, -13.65), false);
  });

  it('5. Building Relocation validates bounds/exclusions, moves/rotates/scales Floor/Wall bounds, and resets', () => {
    const relocs = world.facilitiesBundle.relocatables;
    const records = world.facilitiesBundle.records;
    assert.ok(relocs.length >= 16, `Expected >= 16 relocatable facility buildings, got ${relocs.length}`);

    const target = relocs.find((r) => r.id === 'prim_admin')!;
    const orig = { ...target.defaultTransform };

    // 1. Reject relocating onto Primary Dam structure / reservoir
    const badDamMove = validateAndApplyRelocation(
      relocs,
      records,
      'prim_admin',
      0,
      -418,
      0,
      1.0,
      world.getTerrainHeight
    );
    assert.equal(badDamMove.ok, false);
    assert.ok(badDamMove.reason?.startsWith('Blocked:'));

    // 2. Reject overlapping sibling relocatable building
    const badSiblingMove = validateAndApplyRelocation(
      relocs,
      records,
      'prim_admin',
      103.5,
      -390.0,
      0,
      1.0,
      world.getTerrainHeight
    );
    assert.equal(badSiblingMove.ok, false);

    // 3. Valid relocation + 90 deg rotation + 1.2x scale to open plateau pocket
    const goodMove = validateAndApplyRelocation(
      relocs,
      records,
      'prim_admin',
      152.0,
      -355.0,
      90,
      1.2,
      world.getTerrainHeight
    );
    assert.equal(goodMove.ok, true, `Expected valid move to succeed, got: ${goodMove.reason}`);
    assert.equal(target.currentTransform.x, 152.0);
    assert.equal(target.currentTransform.z, -355.0);
    assert.equal(target.currentTransform.rotDeg, 90);
    assert.equal(target.currentTransform.scale, 1.2);
    assert.equal(world.getLocationName(152.0, 88.2, -355.0), target.name);

    // 4. Clean reset back to default transform
    const resetRes = validateAndApplyRelocation(
      relocs,
      records,
      'prim_admin',
      orig.x,
      orig.z,
      orig.rotDeg,
      orig.scale,
      world.getTerrainHeight
    );
    assert.equal(resetRes.ok, true);
    assert.equal(target.currentTransform.x, orig.x);
    assert.equal(target.currentTransform.z, orig.z);
  });

  it('5. Provides multi-layer parabolic water ejection jets, boil rings, wake fans, and mist on BOTH Primary and Secondary Dams', async () => {
    const { updateCompositeDamFeatures } = await import('../compositeDamFeatures');
    const { updateLargeDamWaterSystem } = await import('../largeDamWaterSystem');

    // Primary Dam: 5 Turbines + 5 Spillway Gates with 6-layer shaders, boil rings, wake fans & mist sprites
    assert.equal(world.expansion.primaryTurbineJets.length, 5);
    assert.equal(world.expansion.primaryTurbineJetUniforms.length, 5);
    assert.ok(world.expansion.primaryTurbineJetUniforms.every((arr) => arr.length >= 6));
    assert.equal(world.expansion.primarySpillwayJets.length, 5);
    assert.equal(world.expansion.primarySpillwayJetUniforms.length, 5);
    assert.equal(world.expansion.primarySpillwayBoilRings.length, 5);
    assert.equal(world.expansion.primarySpillwayWakeFans.length, 5);
    assert.equal(world.expansion.primarySpillwayMistSprites.length, 5);
    assert.equal(world.expansion.primarySpillwayDischargeLights.length, 1);

    // Secondary Dam: 5 Turbines with full 6-layer shaders + boil/wake/mist, plus 5 Spillway Gates, 3 VLGs, 3 Sluices, and Conduit
    assert.equal(world.turbineJets.length, 5);
    assert.equal(world.turbineJetUniforms.length, 5);
    assert.ok(world.turbineJetUniforms.every((arr) => arr.length >= 6));
    assert.equal(world.secondaryBoilRings.length, 5);
    assert.equal(world.secondaryWakeFans.length, 5);
    assert.equal(world.secondaryNozzleMistSprites.length, 5);

    const hydro = new HydroSimulation();
    hydro.compositeDam.spillwayGates.forEach((g) => {
      g.opening = 80;
      g.flowM3s = 14;
    });
    hydro.compositeDam.conduit.flowM3s = 3.2;
    hydro.compositeDam.auxiliarySpillway.flowM3s = 20;
    updateCompositeDamFeatures(world.compositeDam, hydro.compositeDam, 4.2, 'normal', 60.0, 0.2);

    assert.ok(world.compositeDam.spillwayGates.every((g) => g.jetGroup.visible && g.plungeFoam.visible));
    assert.ok(world.compositeDam.spillwayGates.every((g) => g.jetUniforms[0].uTime.value === 4.2 && g.jetUniforms[0].uFlowIntensity.value > 0.4));
    assert.equal(world.compositeDam.conduitJetGroup.visible, true);
    assert.equal(world.compositeDam.auxJetGroup.visible, true);

    hydro.largeDamWater.verticalLiftGates[0].flowM3s = 12;
    hydro.largeDamWater.sluiceOutlets[0].flowM3s = 3.0;
    hydro.largeDamWater.mainOverflowFlowM3s = 18;
    hydro.largeDamWater.outletWorks.secondaryFeedFlowM3s = 2.4;
    updateLargeDamWaterSystem(world.largeDamWater, hydro.largeDamWater, 60.2, 0.4, 1.2, 'normal', 5.5);

    assert.equal(world.largeDamWater.verticalGates[0].jetGroup.visible, true);
    assert.equal(world.largeDamWater.sluiceOutlets[0].jetGroup.visible, true);
    assert.equal(world.largeDamWater.secondaryFeedJetGroup.visible, true);
    assert.equal(world.largeDamWater.overflowPlungeFoam.visible, true);
    assert.ok(world.largeDamWater.sluiceOutlets[0].jetUniforms[0].uFlowIntensity.value > 0.5);

    // Verify smooth outward-then-downward parabolic curves (no upward hump above turbine nozzles) & wave-clear boil rings
    const secOuterMesh = world.turbineJets[0].children[0] as THREE.Mesh;
    secOuterMesh.geometry.computeBoundingBox();
    assert.ok((secOuterMesh.geometry.boundingBox?.max.y ?? 99) <= 9.5, 'Secondary turbine jet must exit horizontally and curve downward without an upward hump');
    assert.ok(world.secondaryBoilRings[0].position.y >= 0.25 && world.secondaryBoilRings[0].position.z >= 4.8);

    const primOuterMesh = world.expansion.primaryTurbineJets[0].children[0] as THREE.Mesh;
    primOuterMesh.geometry.computeBoundingBox();
    assert.ok((primOuterMesh.geometry.boundingBox?.max.y ?? 999) <= 89.5, 'Primary turbine jet must exit horizontally and curve downward without an upward hump');
    assert.ok(world.expansion.primaryBoilRings[0].position.y >= 80.25 && world.expansion.primaryBoilRings[0].position.z >= 4.4);
  });
});
