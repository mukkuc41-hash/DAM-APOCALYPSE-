import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ABYSSAL_SHAFT_CENTER,
  DEEP_LAKE_BOUNDS,
  HADAL_CAVERN_BOUNDS,
  SUNKEN_PLAIN_BOUNDS,
  getDeepLakeBedHeight,
  getDeepLakeDepthProfile,
  getDeepLakeSimulatedDepthM,
  getSubterraneanFloorAndBounds,
} from '../deepLakeExpansion';
import { buildHadalCavernExpansion } from '../hadalCavernExpansion';
import {
  AetherChernobogManager,
  CHERNOBOG_CAVERN_SLEEP_POS,
  CHERNOBOG_LORE_HEIGHT_M,
  CHERNOBOG_LORE_LENGTH_M,
  createInitialChernobogState,
  stepChernobogSimulation,
} from '../aetherChernobog';
import { DeepLakeCreatureManager } from '../aquaticCreatureManagers';
import { createInitialTiamatState, stepTiamatSimulation } from '../tiamatPrime';

describe('150,000-ft Hadal Subterranean Cavern & Aether-Chernobog Sovereign', () => {
  it('opens a 76m abyssal sinkhole portal and calibrates 900-ft Sunken Plain through 150,000-ft Hadal Cavern depths', () => {
    const portalY = getDeepLakeBedHeight(ABYSSAL_SHAFT_CENTER.x, ABYSSAL_SHAFT_CENTER.z);
    assert.equal(portalY, SUNKEN_PLAIN_BOUNDS.floorY);

    const upperFloorY = getDeepLakeBedHeight(-90, -490);
    assert.ok(upperFloorY > 6, `Expected upper basin bed above 6m, got ${upperFloorY}`);

    const plainBounds = getSubterraneanFloorAndBounds(-96, -20, -592);
    assert.equal(plainBounds.tier, 'sunken_plain_900ft');
    assert.ok(plainBounds.floorY <= SUNKEN_PLAIN_BOUNDS.floorY + 2);

    const shaftDropBounds = getSubterraneanFloorAndBounds(
      ABYSSAL_SHAFT_CENTER.x,
      -20,
      ABYSSAL_SHAFT_CENTER.z
    );
    assert.equal(shaftDropBounds.floorY, HADAL_CAVERN_BOUNDS.floorY);

    const shaftBounds = getSubterraneanFloorAndBounds(
      ABYSSAL_SHAFT_CENTER.x,
      -150,
      ABYSSAL_SHAFT_CENTER.z
    );
    assert.equal(shaftBounds.tier, 'descending_shaft');
    assert.equal(shaftBounds.floorY, HADAL_CAVERN_BOUNDS.floorY);

    const cavernBounds = getSubterraneanFloorAndBounds(-12, -380, -568);
    assert.equal(cavernBounds.tier, 'hadal_cavern_150kft');
    assert.ok(cavernBounds.floorY <= HADAL_CAVERN_BOUNDS.floorY + 3);
    assert.ok(cavernBounds.maxX - cavernBounds.minX >= 450);

    const plainProfile = getDeepLakeDepthProfile(4.0, DEEP_LAKE_BOUNDS.waterSurfaceY);
    assert.equal(plainProfile.depthFt, 900);

    const hadalProfile = getDeepLakeDepthProfile(
      HADAL_CAVERN_BOUNDS.floorY,
      DEEP_LAKE_BOUNDS.waterSurfaceY
    );
    assert.equal(hadalProfile.tier, 'hadal_cavern_150kft');
    assert.equal(hadalProfile.depthFt, 150000);
    assert.equal(hadalProfile.depthM, 45720);
    assert.equal(getDeepLakeSimulatedDepthM(HADAL_CAVERN_BOUNDS.floorY), 45720);
  });

  it('builds 900-ft Sunken Plain wrecks (2 ships, 2 aircraft, 3 ruins), descending waterfall shaft, and 150k-ft cavern', () => {
    const scene = new THREE.Scene();
    const refs = buildHadalCavernExpansion(scene);

    assert.equal(refs.sunkenShipsCount, 2);
    assert.equal(refs.sunkenAircraftCount, 2);
    assert.equal(refs.sunkenStructuresCount, 3);
    assert.ok(refs.root.getObjectByName('SunkenPlain900ft'));
    assert.ok(refs.root.getObjectByName('DescendingShaft900to150k'));
    assert.ok(refs.root.getObjectByName('HadalCavern150kFt'));
    assert.ok(refs.root.getObjectByName('CaveDivingGuidanceTrail'));

    refs.update(2.5, new THREE.Vector3(-12, -380, -568), 0.75);
    assert.equal(refs.root.visible, true);

    refs.dispose();
  });

  it('keeps Aether-Chernobog hidden and dormant at 150k ft until manually discovered/interrupted, then triggers barrier, gamma beam, and conduit shrink transit', async () => {
    const state = createInitialChernobogState();
    assert.equal(state.discovered, false);
    assert.equal(state.behaviorState, 'HADAL_DORMANCY');
    assert.equal(state.awakened, false);
    assert.equal(state.x, CHERNOBOG_CAVERN_SLEEP_POS.x);
    assert.equal(state.y, CHERNOBOG_CAVERN_SLEEP_POS.y);
    assert.equal(state.z, CHERNOBOG_CAVERN_SLEEP_POS.z);

    // Undisturbed far away on the surface or upper Deep Lake -> stays hidden and sleeping
    const sleepStep = stepChernobogSimulation(state, {
      dt: 0.05,
      elapsed: 4.0,
      probePos: { x: -12, y: 60, z: -500 },
      intruderCount: 0,
      deepLakeWaterY: 98,
      primaryWaterY: 59,
      secondaryWaterY: 0,
      visionModeActive: false,
    });
    assert.equal(sleepStep.discovered, false);
    assert.equal(sleepStep.behaviorState, 'HADAL_DORMANCY');
    assert.equal(sleepStep.awakened, false);
    assert.equal(sleepStep.barrierActive, false);
    assert.equal(sleepStep.beamFiring, false);

    // Bio-Vision scan inside cavern at outer encounter radius discovers sleeping titan without waking it yet
    const discoverStep = stepChernobogSimulation(state, {
      dt: 0.05,
      elapsed: 5.0,
      probePos: {
        x: CHERNOBOG_CAVERN_SLEEP_POS.x + 175,
        y: CHERNOBOG_CAVERN_SLEEP_POS.y + 15,
        z: CHERNOBOG_CAVERN_SLEEP_POS.z,
      },
      intruderCount: 0,
      deepLakeWaterY: 98,
      primaryWaterY: 59,
      secondaryWaterY: 0,
      visionModeActive: true,
    });
    assert.equal(discoverStep.discovered, true);
    assert.equal(discoverStep.awakened, false);

    // Submarine/player closes in inside the 150,000-ft cavern near Chernobog -> awakens!
    const wakeStep = stepChernobogSimulation(state, {
      dt: 0.05,
      elapsed: 6.0,
      probePos: {
        x: CHERNOBOG_CAVERN_SLEEP_POS.x + 24,
        y: CHERNOBOG_CAVERN_SLEEP_POS.y + 12,
        z: CHERNOBOG_CAVERN_SLEEP_POS.z + 18,
      },
      intruderCount: 0,
      deepLakeWaterY: 98,
      primaryWaterY: 59,
      secondaryWaterY: 0,
      visionModeActive: true,
    });
    assert.equal(wakeStep.discovered, true);
    assert.equal(wakeStep.awakened, true);
    assert.equal(wakeStep.behaviorState, 'CHERNOBOG_AWAKENING');
    assert.equal(wakeStep.barrierActive, true);

    // Advance past awakening window into GAMMA_BARRIER_SURGE
    let surgeStep = wakeStep;
    for (let i = 0; i < 80; i++) {
      surgeStep = stepChernobogSimulation(state, {
        dt: 0.05,
        elapsed: 6.1 + i * 0.05,
        probePos: {
          x: CHERNOBOG_CAVERN_SLEEP_POS.x + 30,
          y: CHERNOBOG_CAVERN_SLEEP_POS.y + 18,
          z: CHERNOBOG_CAVERN_SLEEP_POS.z + 20,
        },
        deepLakeWaterY: 98,
        primaryWaterY: 59,
        secondaryWaterY: 0,
        visionModeActive: true,
      });
      if (surgeStep.behaviorState === 'GAMMA_BARRIER_SURGE') break;
    }
    assert.equal(surgeStep.behaviorState, 'GAMMA_BARRIER_SURGE');
    assert.equal(surgeStep.barrierActive, true);
    assert.equal(surgeStep.beamFiring, true);
    assert.equal(surgeStep.cherenkovOutputPct, 100);

    // Verify Cup Spillway shrink & re-expansion via AetherChernobogManager
    const mg = await import('../morningGlorySpillway');
    const scene = new THREE.Scene();
    const dummyMat = new THREE.MeshStandardMaterial();
    const mgRefs = mg.buildMorningGlorySpillway(
      scene,
      { damConcrete: dummyMat, cleanConcrete: dummyMat, steel: dummyMat, darkSteel: dummyMat },
      []
    );
    const mgr = new AetherChernobogManager(scene);
    assert.equal(mgr.rig.limbs.length, 4);
    assert.equal(mgr.rig.tailSegments.length, 10);

    const conduitCfg = {
      enabled: true,
      lakeCupFlowM3s: 60,
      primaryCupFlowM3s: 60,
      lakeCupCenter: mgRefs.conduits[0].funnelCenter,
      lakeOutletPos: mgRefs.conduits[0].outletPos,
      lakeCurve: mgRefs.lakeConduitCurve,
      primaryCupCenter: mgRefs.conduits[1].funnelCenter,
      primaryOutletPos: mgRefs.conduits[1].outletPos,
      primaryCurve: mgRefs.primaryConduitCurve,
    };

    mgr.triggerWingedConduitTransit(conduitCfg);
    assert.equal(mgr.state.behaviorState, 'CONDUIT_SHRUNK_TRANSIT');

    let minScale = 1.0;
    for (let s = 0; s < 120; s++) {
      mgr.update(
        {
          dt: 0.08,
          elapsed: 20 + s * 0.08,
          probePos: { x: 0, y: 120, z: 0 },
          deepLakeWaterY: 98,
          primaryWaterY: 59,
          secondaryWaterY: 0,
          visionModeActive: true,
          conduitTransfer: conduitCfg,
        },
        []
      );
      if (mgr.state.scaleFactor < minScale) minScale = mgr.state.scaleFactor;
      if (mgr.state.currentZone === 'primary_reservoir') break;
    }
    assert.ok(minScale < 0.25, `Expected scaleFactor to shrink < 0.25 inside conduit, got ${minScale}`);
    assert.equal(mgr.state.currentZone, 'primary_reservoir');

    // Step after exit so scale re-expands smoothly back toward 1.0
    for (let s = 0; s < 40; s++) {
      mgr.update(
        {
          dt: 0.1,
          elapsed: 40 + s * 0.1,
          probePos: { x: 0, y: 120, z: 0 },
          deepLakeWaterY: 98,
          primaryWaterY: 59,
          secondaryWaterY: 0,
          visionModeActive: true,
          conduitTransfer: conduitCfg,
        },
        []
      );
    }
    assert.ok(mgr.state.scaleFactor > 0.9, `Expected re-expansion > 0.9, got ${mgr.state.scaleFactor}`);

    const tele = mgr.getTelemetry({ x: mgr.state.x, y: mgr.state.y, z: mgr.state.z });
    assert.equal(tele.codeName, 'AETHER-CHERNOBOG');
    assert.ok(tele.loreHeightM > CHERNOBOG_LORE_HEIGHT_M * 0.85);
    assert.ok(tele.loreLengthM > CHERNOBOG_LORE_LENGTH_M * 0.85);

    mgr.dispose();
  });

  it('causes both aquatic ecosystem creatures and Tiamat-Prime to flee in terror when awakened Chernobog is nearby', () => {
    const scene = new THREE.Scene();
    const deepMgr = new DeepLakeCreatureManager(scene, () => 20);
    const sample = deepMgr.creatures[0];

    deepMgr.update(
      {
        dt: 0.05,
        elapsed: 5,
        cameraPos: new THREE.Vector3(sample.pos.x, sample.pos.y + 10, sample.pos.z + 20),
        activeProbePos: new THREE.Vector3(0, 120, 0),
        playerPos: new THREE.Vector3(0, 120, 0),
        playerMovingSpeed: 0,
        boatActive: false,
        boatSpeedKmh: 0,
        deepLakeWaterY: 98,
        primaryWaterY: 59,
        secondaryWaterY: 0,
        primaryTurbineActivity: 0.5,
        primarySpillwayFlowM3s: 20,
        secondarySpillwayFlowM3s: 15,
        waterTemperatureC: 10,
        turbidityNorm: 0.2,
        isStorm: false,
        adaptiveScale: 1,
        mobileMode: false,
        chernobog: {
          awakened: true,
          zone: 'deep_lake',
          pos: { x: sample.pos.x + 18, y: sample.pos.y, z: sample.pos.z + 18 },
        },
      },
      []
    );
    assert.equal(sample.behaviorState, 'TITAN_TERROR_FLEE');
    assert.equal(sample.alertLevel, 1.0);
    deepMgr.dispose();

    const tiamatState = createInitialTiamatState();
    const tiamatRes = stepTiamatSimulation(
      tiamatState,
      {
        dt: 0.05,
        elapsed: 6,
        deepLakeWaterY: 98,
        primaryTurbinesActive: [true, true, true, true, true],
        primaryTurbineTotalFlowM3s: 90,
        probePos: { x: 0, y: 120, z: 0 },
        probeInDeepLake: false,
        visionModeActive: false,
        chernobog: {
          awakened: true,
          zone: 'deep_lake',
          pos: { x: tiamatState.x + 25, y: tiamatState.y, z: tiamatState.z + 25 },
        },
      },
      () => 18
    );
    assert.equal(tiamatRes.behaviorState, 'TITAN_FEAR_RETREAT');
    assert.ok(tiamatRes.activeAlert?.includes('FLEEING IN FEAR'));
  });
});
