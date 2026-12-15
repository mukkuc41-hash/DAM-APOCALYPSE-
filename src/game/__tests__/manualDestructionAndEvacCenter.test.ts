import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  EVAC_BOAT_COUNT,
  EVAC_BOATS_DEPART_AT_SEC,
  EVAC_BOATS_SPAWN_AT_SEC,
  MANUAL_COUNTDOWN_TOTAL_SEC,
  MANUAL_WARNING_FLASHES,
  ManualDestructionController,
} from '../manualDestruction';
import { DisasterDirector, DisasterCallbacks } from '../disasterDirector';
import { DamReconstructionManager } from '../DamReconstructionManager';
import { ImpactDamageManager } from '../ImpactDamageManager';
import { buildDamWorld, DamWorld } from '../worldBuilder';
import { MonitorScreenRenderer, TextureLibrary } from '../textures';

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

describe('Manual Destruction Sequence, Safe Evacuation Center & Dual-Dam Water Effects', () => {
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

  it('1. Automatic / natural disasters never trigger on their own across all difficulties', () => {
    const director = new DisasterDirector();
    const alerts: string[] = [];
    const callbacks: DisasterCallbacks = {
      onAlert: (m) => alerts.push(m),
      onEarthquakePulse: () => {},
      onTriggerAircraftCrash: () => alerts.push('aircraft'),
      onTriggerLandslide: () => alerts.push('landslide'),
      onTriggerPipeRupture: () => alerts.push('pipe'),
      onTriggerTransformerFire: () => alerts.push('fire'),
      onTriggerUnderwaterLeak: () => alerts.push('leak'),
      onTriggerTurbineFault: () => alerts.push('turbine'),
      onTriggerGateMalfunction: () => alerts.push('gate'),
      onTriggerLightning: () => alerts.push('lightning'),
      onTriggerBlackout: () => alerts.push('blackout'),
      onTriggerSpawnFracture: () => alerts.push('fracture'),
    };

    for (const diff of ['free', 'easy', 'normal', 'hard', 'extreme', 'survival'] as const) {
      director.reset(diff);
      for (let t = 0; t < 240; t++) {
        director.update(1.0, true, callbacks);
      }
      assert.equal(director.activeDisasters.length, 0, `Unexpected natural disaster spawned on ${diff}`);
    }
    assert.equal(alerts.length, 0);
  });

  it('2. Manual 30s Destruction Sequence executes warning flashes, holes, 4 boats at 26s->20s, and collapse at 0s', () => {
    const ctrl = new ManualDestructionController();
    assert.equal(ctrl.active, false);
    assert.equal(ctrl.start(), true);
    assert.equal(ctrl.start(), false); // prevents duplicate trigger while running
    assert.equal(ctrl.countdownSec, MANUAL_COUNTDOWN_TOTAL_SEC);
    assert.equal(EVAC_BOAT_COUNT, 4);

    const seenWarnings = new Set<string>();
    let spawnedBoatsAt: number | null = null;
    let departedBoatsAt: number | null = null;
    let collapsedAt: number | null = null;
    let holesSpawned = 0;
    let maxWater = 0;
    let maxPrimary = 0;

    for (let step = 0; step < 300; step++) {
      const ev = ctrl.step(0.1, 225, 98);
      maxWater = Math.max(maxWater, ev.targetWaterLevel);
      maxPrimary = Math.max(maxPrimary, ev.targetPrimaryReservoirLevel);
      if (ev.spawnHoleAtIndex !== null) holesSpawned++;
      if (ev.spawnBoatsNow) spawnedBoatsAt = Number((ctrl.countdownSec + 0.1).toFixed(1));
      if (ev.departBoatsNow) departedBoatsAt = Number((ctrl.countdownSec + 0.1).toFixed(1));
      if (ev.triggerCollapseNow) collapsedAt = Number(ctrl.countdownSec.toFixed(1));

      const tel = ctrl.getTelemetry(
        ctrl.boatsSpawned && !ctrl.boatsDeparted,
        ctrl.boatsDeparted && ctrl.phase === 'countdown',
        false
      );
      if (tel.warningFlash && ctrl.phase === 'countdown') {
        seenWarnings.add(tel.warningFlash);
      }
      if (ev.triggerCollapseNow) break;
    }

    for (const expectedFlash of MANUAL_WARNING_FLASHES) {
      assert.ok(seenWarnings.has(expectedFlash), `Missing warning flash: ${expectedFlash}`);
    }
    assert.ok(holesSpawned >= 6, `Expected multiple dam wall holes, got ${holesSpawned}`);
    assert.ok(maxWater >= 350, `Expected water level to surge toward breach, got ${maxWater}`);
    assert.ok(maxPrimary >= 120, `Expected primary reservoir to rise, got ${maxPrimary}`);
    assert.ok(
      spawnedBoatsAt !== null && spawnedBoatsAt <= EVAC_BOATS_SPAWN_AT_SEC + 0.2 && spawnedBoatsAt >= EVAC_BOATS_SPAWN_AT_SEC - 0.2,
      `Expected 4 evac boats spawn at 26s, got ${spawnedBoatsAt}`
    );
    assert.ok(
      departedBoatsAt !== null && departedBoatsAt <= EVAC_BOATS_DEPART_AT_SEC + 0.2 && departedBoatsAt >= EVAC_BOATS_DEPART_AT_SEC - 0.2,
      `Expected 4 evac boats depart at 20s, got ${departedBoatsAt}`
    );
    assert.equal(collapsedAt, 0);
    assert.equal(ctrl.phase, 'dam_break');
  });

  it('3. Players outside collapse/wave radius or inside 3F Evacuation Center survive dam collapse unharmed', () => {
    const impactMgr = new ImpactDamageManager();
    const collapseEvent = {
      id: 'dam_collapse_1',
      kind: 'dam_collapse' as const,
      epicenter: { x: -12, y: 34, z: -38 },
      lethalRadius: 36,
      maxRadius: 70,
      severity: 1.25,
      safeZoneMinZ: 216,
      safeUpstreamMaxZ: -120,
    };

    const atEvacCenter = impactMgr.evaluatePlayerImpact(
      { id: 'survivor-3f', position: { x: 56, y: 34.4, z: 236 }, health: 100, maxHealth: 100, isAlive: true },
      collapseEvent
    );
    assert.equal(atEvacCenter.killed, false);
    assert.equal(atEvacCenter.damageApplied, 0);

    const outsideRadiusEast = impactMgr.evaluatePlayerImpact(
      { id: 'secondary-safe', position: { x: 95, y: 16, z: -24 }, health: 100, maxHealth: 100, isAlive: true },
      collapseEvent
    );
    assert.equal(outsideRadiusEast.killed, false);
    assert.equal(outsideRadiusEast.damageApplied, 0);

    const insideBlastCore = impactMgr.evaluatePlayerImpact(
      { id: 'core-casualty', position: { x: -12, y: 32, z: -30 }, health: 100, maxHealth: 100, isAlive: true },
      collapseEvent
    );
    assert.equal(insideBlastCore.killed, true);
  });

  it('4. Huge 3-Floor Emergency Evacuation Center is furnished, walkable 1F->2F->3F, has 4 evac boats, and sees dams clearly', () => {
    assert.equal(world.evacBoats.length, 4);
    assert.equal(world.evacCenter.danceFloorMats.length, 36);
    assert.equal(world.evacCenter.partySpotLights.length, 4);

    // 1F Entrance & Reception -> 2F Party/Lounge/Restaurant -> 3F Observation Deck -> Helipad
    assert.equal(world.getLocationName(56, 2.0, 232), 'Evac Center · 1F Entrance & Reception');
    assert.equal(world.getLocationName(56, 14.0, 241), 'Evac Center · 2F Party, Lounge & Restaurant');
    assert.equal(world.getLocationName(56, 34.4, 234), 'Evac Center · 3F Observation Deck');
    assert.equal(world.getLocationName(56, 41.8, 244), 'Evac Center · Helipad Roof');

    // Continuous floor & staircase ramp ground support across all 3 levels
    assert.ok(world.getGroundHeight(56, 2.2, 238) >= 1.9);
    assert.ok(world.getGroundHeight(76, 5.2, 245) >= 4.5); // 1F -> Mid Stair
    assert.ok(world.getGroundHeight(77.7, 8.2, 261) >= 7.8); // 1F-2F Landing
    assert.ok(world.getGroundHeight(79.5, 11.2, 245) >= 10.5); // Mid -> 2F Stair
    assert.ok(world.getGroundHeight(56, 14.2, 241) >= 13.8); // 2F Dance Floor
    assert.ok(world.getGroundHeight(32.2, 19.2, 247) >= 18.5); // 2F -> Mid Stair
    assert.ok(world.getGroundHeight(34.0, 24.4, 264) >= 24.0); // 2F-3F Landing
    assert.ok(world.getGroundHeight(35.8, 29.4, 247) >= 28.5); // Mid -> 3F Stair
    assert.ok(world.getGroundHeight(56, 34.6, 234) >= 34.2); // 3F Observation Deck

    // Distinct Primary (variant=1) vs Secondary (variant=0) water ejection visuals
    const primUniform = world.expansion.primaryTurbineJetUniforms[0][0];
    const secUniform = world.turbineJetUniforms[0][0];
    assert.equal(primUniform.uVariant.value, 1.0);
    assert.equal(primUniform.uHasJetTex.value, 1.0);
    assert.equal(secUniform.uVariant.value, 0.0);
    assert.equal(secUniform.uHasJetTex.value, 1.0);
    assert.notEqual(primUniform.uJetTex.value, secUniform.uJetTex.value);
  });

  it('5. Auto-construction is disabled during damage/countdown and activates strictly after sequence completion', () => {
    const recon = new DamReconstructionManager({
      autoActivateOnDamage: false,
      collapseDurationSec: 2.0,
    });
    const fractures = [
      { active: true, severity: 0.9 },
      { active: true, severity: 0.95 },
    ];
    const sections = [
      {
        id: 'main_crest' as const,
        name: 'Main Crest',
        structuralIntegrity: 22,
        concreteCondition: 25,
        foundationCondition: 40,
        seepage: 50,
        cracks: 5,
        pipeIntegrity: 60,
        gateCondition: 60,
        electricalCondition: 60,
        fireDamage: 0,
        floodDamage: 40,
        earthquakeDamage: 0,
        status: 'CRITICAL' as const,
      },
    ];
    const turbines = [
      { id: 1, health: 15, active: false, underAttack: false, powerOutput: 0, rpm: 0, flowM3s: 0 },
    ];

    // Step repeatedly while damaged (simulating countdown holes/cracks before collapse finishes):
    // must NOT auto-activate or heal fractures!
    for (let i = 0; i < 30; i++) {
      const out = recon.step({
        dt: 0.2,
        damIntegrity: 22,
        breachActive: true,
        collapsed: false,
        activeCollapseInProgress: false,
        fractures,
        structuralSections: sections,
        turbines,
      });
      assert.equal(out.isReconstructing, false);
      assert.equal(out.status, 'idle');
      assert.equal(out.progressPct, 0);
      assert.equal(fractures.filter((f) => f.active).length, 2);
    }

    // Now start reconstruction strictly after destruction sequence completes:
    recon.startReconstruction('complete_collapse', 0);
    let completed = false;
    for (let i = 0; i < 30; i++) {
      const out = recon.step({
        dt: 0.1,
        damIntegrity: 0,
        breachActive: true,
        collapsed: true,
        activeCollapseInProgress: false,
        fractures,
        structuralSections: sections,
        turbines,
      });
      if (out.completedThisTick) {
        completed = true;
        break;
      }
    }
    assert.equal(completed, true);
    assert.equal(fractures.every((f) => !f.active && f.severity === 0), true);
    assert.equal(sections[0].structuralIntegrity, 100);
    assert.equal(turbines[0].health, 100);
  });
});
