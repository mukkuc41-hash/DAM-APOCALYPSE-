import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  TIAMAT_EXCLUSION_LORE_M,
  TIAMAT_WORLD_TO_LORE_SCALE,
  TiamatPrimeManager,
  createInitialTiamatState,
  stepTiamatSimulation,
} from '../tiamatPrime';
import { HydroSimulation } from '../hydroSimulation';
import { buildAquaticCreatureRig } from '../aquaticCreatureModels';
import { getCreaturesByZone } from '../aquaticCreatureRegistry';
import type { AquaticCreatureInstance } from '../aquaticCreatureManagers';

const flatBed = () => 18;

describe('Tiamat-Prime (SPECIMEN-00 · The Abyssal Monarch) & Hydro Synchronization', () => {
  it('starts in Abyssal Dormancy with a 0.25 bpm slow resting heart rate and standard 4-9 Hz infrasound range', () => {
    const state = createInitialTiamatState();
    assert.equal(state.behaviorState, 'ABYSSAL_DORMANCY');
    assert.equal(state.heartRateBpm, 0.25);

    const res = stepTiamatSimulation(
      state,
      {
        dt: 0.05,
        elapsed: 2.0,
        deepLakeWaterY: 96,
        primaryTurbinesActive: [true, true, true, true, true],
        primaryTurbineTotalFlowM3s: 60,
        probePos: { x: 0, y: 120, z: 0 },
        probeInDeepLake: false,
        visionModeActive: false,
      },
      flatBed
    );
    assert.equal(res.behaviorState, 'ABYSSAL_DORMANCY');
    assert.equal(res.heartRateBpm, 0.25);
    assert.ok(res.seismicPulseHz >= 4.0 && res.seismicPulseHz <= 9.0);
    assert.equal(res.exclusionBreached, false);
  });

  it('escalates to TURBINE_IRRITATED when PT-1..PT-5 modulate rapidly or acoustic test triggers', () => {
    const state = createInitialTiamatState();
    let res = stepTiamatSimulation(
      state,
      {
        dt: 0.05,
        elapsed: 5,
        deepLakeWaterY: 96,
        primaryTurbinesActive: [false, false, false, false, false],
        primaryTurbineTotalFlowM3s: 0,
        probePos: { x: 0, y: 120, z: 0 },
        probeInDeepLake: false,
        visionModeActive: false,
      },
      flatBed
    );
    for (let step = 0; step < 30; step++) {
      const mask = step % 2 === 0 ? [true, true, true, true, true] : [false, true, false, true, false];
      res = stepTiamatSimulation(
        state,
        {
          dt: 0.05,
          elapsed: 5 + step * 0.05,
          deepLakeWaterY: 96,
          primaryTurbinesActive: mask,
          primaryTurbineTotalFlowM3s: 150,
          probePos: { x: 0, y: 120, z: 0 },
          probeInDeepLake: false,
          visionModeActive: false,
          acousticTestBoost: step === 0,
        },
        flatBed
      );
    }
    assert.ok(res.turbineIrritationPct >= 52, `Expected >=52% irritation, got ${res.turbineIrritationPct}`);
    assert.ok(
      res.behaviorState === 'TURBINE_IRRITATED' || res.behaviorState === 'TERRITORIAL_PULSE',
      `Unexpected state: ${res.behaviorState}`
    );
  });

  it('triggers TERRITORIAL_PULSE and 4-9 Hz infrasound shockwave when probe breaches 150m exclusion perimeter', () => {
    const state = createInitialTiamatState();
    let res = stepTiamatSimulation(
      state,
      {
        dt: 0.05,
        elapsed: 10,
        deepLakeWaterY: 96,
        primaryTurbinesActive: [true, true, true, true, true],
        primaryTurbineTotalFlowM3s: 90,
        probePos: { x: state.x + 10, y: state.y + 4, z: state.z + 10 },
        probeInDeepLake: true,
        visionModeActive: true,
      },
      flatBed
    );
    assert.equal(res.exclusionBreached, true);
    assert.ok(res.exclusionDistanceLoreM < TIAMAT_EXCLUSION_LORE_M);
    assert.equal(res.behaviorState, 'TERRITORIAL_PULSE');
    assert.ok(res.seismicPulseHz >= 4.0 && res.seismicPulseHz <= 9.0);
    assert.ok(res.shaderDistortion > 0);

    // Step across pulse threshold to confirm discrete shockwave emission works
    for (let i = 0; i < 45; i++) {
      res = stepTiamatSimulation(
        state,
        {
          dt: 0.05,
          elapsed: 10 + i * 0.05,
          deepLakeWaterY: 96,
          primaryTurbinesActive: [true, true, true, true, true],
          primaryTurbineTotalFlowM3s: 90,
          probePos: { x: state.x + 8, y: state.y + 3, z: state.z + 8 },
          probeInDeepLake: true,
          visionModeActive: true,
        },
        flatBed
      );
      if (res.pulseActive) break;
    }
    assert.ok(res.displacementWaveCm > 0);
  });

  it('builds complete Tiamat-Prime 3D anatomy & radially yields nearby Deep Lake creatures', () => {
    const scene = new THREE.Scene();
    const mgr = new TiamatPrimeManager(scene, flatBed);
    assert.equal(mgr.rig.barbelChains.length, 4);
    assert.equal(mgr.rig.paddleLimbs.length, 6);
    assert.equal(mgr.rig.tailSegments.length, 6);
    assert.ok(mgr.rig.bioGlowMats.length > 0);

    const sampleSpec = getCreaturesByZone('deep_lake')[0];
    const rig = buildAquaticCreatureRig(sampleSpec);
    const nearby: AquaticCreatureInstance = {
      spec: sampleSpec,
      rig,
      pos: new THREE.Vector3(mgr.state.x + 8, 25, mgr.state.z + 8),
      vel: new THREE.Vector3(),
      yaw: 0,
      phase: 0,
      currentZone: 'deep_lake',
      conduitTransit: null,
      behaviorState: 'PATROL',
      alertLevel: 0.1,
      temperatureReaction: 0,
      sedimentActivity: 0,
      territoryCenter: new THREE.Vector3(mgr.state.x + 8, 25, mgr.state.z + 8),
      lastAcousticElapsed: -99,
    };

    const startDist = Math.hypot(nearby.pos.x - mgr.state.x, nearby.pos.z - mgr.state.z);
    mgr.update(
      {
        dt: 0.08,
        elapsed: 1.5,
        deepLakeWaterY: 96,
        primaryTurbinesActive: [true, true, true, true, true],
        primaryTurbineTotalFlowM3s: 120,
        probePos: { x: mgr.state.x + 5, y: mgr.state.y, z: mgr.state.z + 5 },
        probeInDeepLake: true,
        visionModeActive: true,
      },
      [nearby]
    );
    const endDist = Math.hypot(nearby.pos.x - mgr.state.x, nearby.pos.z - mgr.state.z);
    assert.ok(endDist > startDist, `Expected giant creature to yield outward (${startDist} -> ${endDist})`);
    assert.equal(nearby.behaviorState, 'TERRITORIAL_YIELD');
    assert.ok(nearby.alertLevel >= 0.85);
    assert.equal(mgr.rig.visionOutlineMesh.visible, true);

    const telemetry = mgr.getTelemetry({ x: mgr.state.x, y: mgr.state.y, z: mgr.state.z + 100 });
    assert.equal(telemetry.specimenCode, 'SPECIMEN-00 · APEX SOVEREIGN');
    assert.equal(telemetry.distanceM, Math.round(100 * TIAMAT_WORLD_TO_LORE_SCALE));
    mgr.dispose();
  });

  it('verifies Primary Dam runs 5 turbines and 5 spillway gates', () => {
    const hydro = new HydroSimulation();
    assert.equal(hydro.primaryDam.turbines.length, 5);
    assert.equal(hydro.primaryDam.gates.length, 5);
  });

  it('sucks 240m Tiamat-Prime bidirectionally through the colossal Cup Spillway (Opening <-> Exit)', async () => {
    const mg = await import('../morningGlorySpillway');
    const scene = new THREE.Scene();
    const dummyMat = new THREE.MeshStandardMaterial();
    const mgRefs = mg.buildMorningGlorySpillway(
      scene,
      { damConcrete: dummyMat, cleanConcrete: dummyMat, steel: dummyMat, darkSteel: dummyMat },
      []
    );
    const mgr = new TiamatPrimeManager(scene, flatBed);
    mgr.state.x = mg.LAKE_MORNING_GLORY_CENTER_X + 6;
    mgr.state.y = mg.LAKE_MORNING_GLORY_CREST_Y - 2;
    mgr.state.z = mg.LAKE_MORNING_GLORY_CENTER_Z + 4;

    const transits: Array<{ from: string; to: string; dir: 1 | -1 }> = [];
    const baseTransfer = {
      enabled: true,
      lakeCupFlowM3s: 42,
      primaryCupFlowM3s: 48,
      lakeCupCenter: mgRefs.conduits[0].funnelCenter,
      lakeOutletPos: mgRefs.conduits[0].outletPos,
      lakeCurve: mgRefs.lakeConduitCurve,
      primaryCupCenter: mgRefs.conduits[1].funnelCenter,
      primaryOutletPos: mgRefs.conduits[1].outletPos,
      primaryCurve: mgRefs.primaryConduitCurve,
      onTiamatTransited: (from: string, to: string, dir: 1 | -1) => {
        transits.push({ from, to, dir });
      },
    };

    // 1. Opening -> Exit (Deep Lake -> Primary Reservoir)
    let sawForward = false;
    for (let s = 0; s < 250; s++) {
      mgr.update(
        {
          dt: 0.1,
          elapsed: 20 + s * 0.1,
          deepLakeWaterY: 98,
          primaryWaterY: 59,
          secondaryWaterY: 0,
          primaryTurbinesActive: [true, true, true, true, true],
          primaryTurbineTotalFlowM3s: 100,
          probePos: { x: 0, y: 120, z: 0 },
          probeInDeepLake: false,
          visionModeActive: false,
          conduitTransfer: baseTransfer,
        },
        []
      );
      if (mgr.state.behaviorState === 'CONDUIT_SUCTION_TRANSIT') sawForward = true;
      if (mgr.state.currentZone === 'primary_reservoir') break;
    }

    assert.ok(sawForward, 'Expected Tiamat-Prime to enter forward CONDUIT_SUCTION_TRANSIT');
    assert.equal(mgr.state.currentZone, 'primary_reservoir');

    // 2. Exit -> Opening (Primary Reservoir -> Deep Lake)
    mgr.state.portalCooldown = 0;
    mgr.state.x = mgRefs.conduits[0].outletPos.x + 8;
    mgr.state.y = mgRefs.conduits[0].outletPos.y;
    mgr.state.z = mgRefs.conduits[0].outletPos.z + 6;

    let sawReverse = false;
    for (let s = 0; s < 250; s++) {
      mgr.update(
        {
          dt: 0.1,
          elapsed: 60 + s * 0.1,
          deepLakeWaterY: 98,
          primaryWaterY: 59,
          secondaryWaterY: 0,
          primaryTurbinesActive: [true, true, true, true, true],
          primaryTurbineTotalFlowM3s: 100,
          probePos: { x: 0, y: 120, z: 0 },
          probeInDeepLake: false,
          visionModeActive: false,
          conduitTransfer: baseTransfer,
        },
        []
      );
      if (mgr.state.behaviorState === 'CONDUIT_REVERSE_SUCTION') sawReverse = true;
      if ((mgr.state.currentZone as string) === 'deep_lake') break;
    }

    assert.ok(sawReverse, 'Expected Tiamat-Prime to enter reverse CONDUIT_REVERSE_SUCTION');
    assert.equal(mgr.state.currentZone, 'deep_lake');
    assert.equal(transits.length, 2);
    mgr.dispose();
  });
});
