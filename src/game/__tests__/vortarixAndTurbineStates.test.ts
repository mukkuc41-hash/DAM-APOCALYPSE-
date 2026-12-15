import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { HydroSimulation } from '../hydroSimulation';
import {
  ABYSSAL_SHAFT_CENTER,
  DEEP_LAKE_BOUNDS,
  PRIMORDIAL_TUNNEL_BOUNDS,
  getDeepLakeBedHeight,
} from '../deepLakeExpansion';
import {
  VORTARIX_CAVE_POS,
  VORTARIX_ISLAND_BOUNDS,
  VORTARIX_ISLAND_CENTER,
  VORTARIX_JETTY_POS,
  VORTARIX_SUMMIT_POS,
  getVortarixIslandElevation,
  isInsideVortarixCave,
} from '../vortarixIsland';
import { buildDamWorld } from '../worldBuilder';
import { MonitorScreenRenderer, TextureLibrary } from '../textures';
import { createRealisticPuddleMaterial, createReservoirWaterMaterial } from '../materials';
import { runStructuralAudit } from '../structuralAudit';
import type { TurbineState } from '../types';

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

function makeSecondaryTurbines(): TurbineState[] {
  return [1, 2, 3, 4, 5].map((id) => ({
    id,
    active: true,
    health: 100,
    powerOutput: 100,
    rpm: 180,
    flowM3s: 0,
    mwOutput: 0,
    underAttack: false,
    status: 'RUNNING',
    rpmRatio: 1,
    flowRatio: 1,
    effectIntensity: 1,
    jammed: false,
  }));
}

describe('Turbine 5-State Physics, GLSL Safety & Vortarix Island', () => {
  it('smoothly transitions both Secondary and Primary turbines across RUNNING -> SHUTTING_DOWN -> STOPPED -> RESTARTING and JAMMED', () => {
    const hydro = new HydroSimulation();
    const secTurbines = makeSecondaryTurbines();

    const stepAll = (dt: number) =>
      hydro.step({
        dt,
        waterLevel: 58,
        safetyLevel: 72,
        criticalLevel: 96,
        breachActive: false,
        damIntegrity: 100,
        fractureDrain: 0,
        rainEnabled: false,
        isStorm: false,
        landslideBlocked: false,
        earthquakeActive: false,
        floodSurgeMultiplier: 1,
        extremeInflowMultiplier: 1,
        activeFires: 0,
        turbines: secTurbines,
      });

    // Warm up to steady RUNNING
    for (let i = 0; i < 6; i++) stepAll(0.1);
    assert.equal(secTurbines[0].status, 'RUNNING');
    assert.equal(hydro.primaryDam.turbines[0].status, 'RUNNING');
    assert.ok((secTurbines[0].rpmRatio ?? 0) > 0.99);
    assert.ok((hydro.primaryDam.turbines[0].rpmRatio ?? 0) > 0.99);

    // Command stop on Secondary #1 and Primary PT-1
    secTurbines[0].active = false;
    hydro.primaryDam.turbines[0].active = false;

    stepAll(0.5);
    assert.equal(secTurbines[0].status, 'SHUTTING_DOWN');
    assert.equal(hydro.primaryDam.turbines[0].status, 'SHUTTING_DOWN');
    const midSecRpm = secTurbines[0].rpmRatio ?? 0;
    const midPrimRpm = hydro.primaryDam.turbines[0].rpmRatio ?? 0;
    assert.ok(midSecRpm > 0.05 && midSecRpm < 0.99, `Expected gradual coast-down on Secondary #1, got ${midSecRpm}`);
    assert.ok(midPrimRpm > 0.05 && midPrimRpm < 0.99, `Expected gradual coast-down on Primary PT-1, got ${midPrimRpm}`);

    // Advance until completely STOPPED
    for (let i = 0; i < 60; i++) stepAll(0.1);
    assert.equal(secTurbines[0].status, 'STOPPED');
    assert.equal(secTurbines[0].rpmRatio, 0);
    assert.equal(secTurbines[0].flowRatio, 0);
    assert.equal(secTurbines[0].effectIntensity, 0);
    assert.equal(secTurbines[0].flowM3s, 0);
    assert.equal(hydro.primaryDam.turbines[0].status, 'STOPPED');
    assert.equal(hydro.primaryDam.turbines[0].rpmRatio, 0);
    assert.equal(hydro.primaryDam.turbines[0].flowRatio, 0);
    assert.equal(hydro.primaryDam.turbines[0].effectIntensity, 0);
    assert.equal(hydro.primaryDam.turbines[0].flowM3s, 0);

    // Restart both turbines -> RESTARTING -> RUNNING
    secTurbines[0].active = true;
    hydro.primaryDam.turbines[0].active = true;
    stepAll(0.5);
    assert.equal(secTurbines[0].status, 'RESTARTING');
    assert.equal(hydro.primaryDam.turbines[0].status, 'RESTARTING');

    for (let i = 0; i < 60; i++) stepAll(0.1);
    assert.equal(secTurbines[0].status, 'RUNNING');
    assert.equal(hydro.primaryDam.turbines[0].status, 'RUNNING');

    // Jammed turbine smoothly coasts to exact zero and remains JAMMED
    secTurbines[1].jammed = true;
    hydro.primaryDam.turbines[1].health = 10;
    for (let i = 0; i < 70; i++) stepAll(0.1);
    assert.equal(secTurbines[1].status, 'JAMMED');
    assert.equal(secTurbines[1].rpmRatio, 0);
    assert.equal(secTurbines[1].flowM3s, 0);
    assert.equal(hydro.primaryDam.turbines[1].status, 'JAMMED');
    assert.equal(hydro.primaryDam.turbines[1].rpmRatio, 0);
    assert.equal(hydro.primaryDam.turbines[1].flowM3s, 0);
  });

  it('guards GLSL ES shaders against reserved identifiers and unbound cube-map sampling', () => {
    const materialsSrc = fs.readFileSync(path.resolve('src/game/materials.ts'), 'utf8');
    const mgSrc = fs.readFileSync(path.resolve('src/game/morningGlorySpillway.ts'), 'utf8');

    assert.equal(/\bfloat\s+active\b/.test(materialsSrc), false, 'materials.ts must not use reserved GLSL identifier active');
    assert.equal(/\bfloat\s+active\b/.test(mgSrc), false, 'morningGlorySpillway.ts must not use reserved GLSL identifier active');
    assert.ok(materialsSrc.includes('uHasEnvMap'), 'materials.ts must guard uEnvMap sampling with uHasEnvMap');
  });

  it('constructs continuous Vortarix Island with walkable jetty/trail/cave/summit while keeping lake portals clear', () => {
    assert.ok(DEEP_LAKE_BOUNDS.minZ <= -1060 && DEEP_LAKE_BOUNDS.maxX >= 310);

    // Abyssal shaft & Primordial rift tunnel must stay completely unaffected by Vortarix Island
    assert.equal(getVortarixIslandElevation(ABYSSAL_SHAFT_CENTER.x, ABYSSAL_SHAFT_CENTER.z), -100);
    assert.equal(getVortarixIslandElevation(PRIMORDIAL_TUNNEL_BOUNDS.centerX, -925), -100);

    // Surrounding deep water channels on West, East, North & South of the island
    assert.ok(getDeepLakeBedHeight(10, VORTARIX_ISLAND_CENTER.z) < 70, 'West channel must remain deep water');
    assert.ok(getDeepLakeBedHeight(270, VORTARIX_ISLAND_CENTER.z) < 90, 'East channel must remain submerged');
    assert.ok(getDeepLakeBedHeight(VORTARIX_ISLAND_CENTER.x, -1046) < 95, 'North strait must remain submerged');
    assert.ok(getDeepLakeBedHeight(VORTARIX_JETTY_POS.x, -824) < 92, 'Boat docking water south of jetty must be deep');

    // Submerged shoal slopes smoothly up onto coastal beach and summit
    const shoalY = getVortarixIslandElevation(VORTARIX_ISLAND_CENTER.x + 95, VORTARIX_ISLAND_CENTER.z);
    assert.ok(shoalY > 30 && shoalY < 98.0, `Expected submerged coastal shoal (30..98m), got ${shoalY}`);
    assert.ok(getVortarixIslandElevation(VORTARIX_SUMMIT_POS.x, VORTARIX_SUMMIT_POS.z) >= 131.5);
    assert.ok(isInsideVortarixCave(VORTARIX_CAVE_POS.x, VORTARIX_CAVE_POS.y, VORTARIX_CAVE_POS.z));
    assert.ok(getVortarixIslandElevation(VORTARIX_CAVE_POS.x, VORTARIX_CAVE_POS.z) < 101.0);
  });

  it('builds Vortarix Island inside full DamWorld with zero water overlaps or wall conflicts', () => {
    const prevDocument = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        width: 512,
        height: 512,
        style: {},
        getContext: () => createMockCanvas2dContext(),
      }),
    };
    try {
      const scene = new THREE.Scene();
      const water = createReservoirWaterMaterial();
      const puddle = createRealisticPuddleMaterial();
      const world = buildDamWorld(
        scene,
        new TextureLibrary(1, false),
        new MonitorScreenRenderer(1),
        water.material,
        puddle.material
      );

      assert.ok(world.vortarixIsland);
      assert.ok(
        world.getLocationName(VORTARIX_SUMMIT_POS.x, VORTARIX_SUMMIT_POS.y + 0.5, VORTARIX_SUMMIT_POS.z).includes('Vortarix Island')
      );
      assert.equal(
        world.getLocationName(VORTARIX_CAVE_POS.x, VORTARIX_CAVE_POS.y, VORTARIX_CAVE_POS.z),
        'Vortarix Island · Coastal Basalt Sea Cave'
      );
      assert.ok(
        world.getGroundHeight(VORTARIX_CAVE_POS.x, VORTARIX_CAVE_POS.y + 0.5, VORTARIX_CAVE_POS.z) < 102.0,
        'Player inside Vortarix Sea Cave must walk on cavern floor, not snap to roof'
      );
      assert.ok(
        world.getGroundHeight(VORTARIX_SUMMIT_POS.x, VORTARIX_SUMMIT_POS.y + 1.0, VORTARIX_SUMMIT_POS.z) >= 131.5
      );
      assert.ok(
        world.getGroundHeight(VORTARIX_JETTY_POS.x, VORTARIX_JETTY_POS.y + 0.8, VORTARIX_JETTY_POS.z) >= 98.7
      );
      assert.ok(VORTARIX_ISLAND_BOUNDS.maxX < DEEP_LAKE_BOUNDS.maxX);

      const report = runStructuralAudit(world, scene);
      assert.equal(report.wallOverlaps.length, 0);
      assert.equal(report.waterOverlaps.length, 0);
      assert.equal(report.fakeWaterMeshes.length, 0);
      world.vortarixIsland.dispose();
    } finally {
      (globalThis as { document?: unknown }).document = prevDocument;
    }
  });
});
