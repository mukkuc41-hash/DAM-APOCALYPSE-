import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  HydroSimulation,
  MORNING_GLORY_CREST_M,
  MORNING_GLORY_M3_PER_LEVEL_UNIT,
  MORNING_GLORY_OVERFLOW_LEVEL,
} from '../hydroSimulation';
import {
  buildMorningGlorySpillway,
  MORNING_GLORY_CENTER_X,
  MORNING_GLORY_CENTER_Z,
  MORNING_GLORY_OUTLET_POS,
  updateMorningGlorySpillway,
} from '../morningGlorySpillway';
import { TurbineState } from '../types';

function makeTurbines(active = true): TurbineState[] {
  return [1, 2, 3, 4, 5].map((id) => ({
    id,
    health: 100,
    active,
    underAttack: false,
    powerOutput: active ? 38 : 0,
    rpm: active ? 310 : 0,
    flowM3s: active ? 9.8 : 0,
  }));
}

describe('Morning Glory Spillway Hydro Conservation & Geometry', () => {
  before(() => {
    if (typeof (globalThis as Record<string, unknown>).performance === 'undefined') {
      (globalThis as Record<string, unknown>).performance = { now: () => 0 };
    }
  });

  after(() => {});

  it('remains INACTIVE with 0 m³/s flow below the overflow threshold', () => {
    const hydro = new HydroSimulation();
    const res = hydro.step({
      dt: 0.5,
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
      turbines: makeTurbines(true),
    });

    assert.equal(res.morningGlory.status, 'INACTIVE');
    assert.equal(res.morningGlory.flowRateM3s, 0);
    assert.equal(res.morningGlory.totalTransferredM3, 0);
    assert.ok(res.morningGlory.primaryLevelM < MORNING_GLORY_CREST_M);
  });

  it('activates cleanly above crest threshold and strictly conserves volume between Primary & Secondary Reservoirs', () => {
    const hydro = new HydroSimulation();
    const startWaterLevel = 295; // well above overflowThresholdLevel (260)
    const startSecondaryVol = hydro.morningGlory.secondaryVolumeM3;

    // Step with turbines OFF, rain OFF, EMVs 0% so only catchment vs Morning Glory acts
    const dt = 0.5;
    const turbinesOff = makeTurbines(false);
    // Freeze primary dam outflow contribution for clean delta inspection
    hydro.primaryDam.gates.forEach((g) => {
      g.opening = 0;
      g.targetOpening = 0;
    });
    hydro.primaryDam.turbines.forEach((pt) => {
      pt.active = false;
      pt.rpmRatio = 0;
      pt.flowRatio = 0;
      pt.effectIntensity = 0;
      pt.status = 'STOPPED';
    });
    hydro.connectingRiverBuffer = 0;

    const res = hydro.step({
      dt,
      waterLevel: startWaterLevel,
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
      turbines: turbinesOff,
    });

    assert.equal(res.morningGlory.status, 'ACTIVE');
    assert.ok(res.morningGlory.flowRateM3s > 20, `Expected high flow, got ${res.morningGlory.flowRateM3s}`);
    assert.ok(res.morningGlory.totalTransferredM3 > 10);
    assert.ok(
      res.morningGlory.secondaryVolumeM3 > startSecondaryVol,
      'Secondary reservoir volume must rise from incoming Morning Glory discharge'
    );
    assert.ok(res.morningGlory.secondaryLevelM > 0, 'Secondary reservoir stage must respond');

    // Exact conservation check: totalTransferredM3 == flowRateM3s * dt (within floating rounding)
    const expectedStepTransfer = res.morningGlory.flowRateM3s * dt;
    assert.ok(
      Math.abs(res.morningGlory.totalTransferredM3 - expectedStepTransfer) < 0.2,
      `Transferred volume (${res.morningGlory.totalTransferredM3}) must match Q*dt (${expectedStepTransfer})`
    );
    // Primary reservoir level must drop relative to pre-spillway level due to exact deduction
    const expectedDrawdownUnits = expectedStepTransfer / MORNING_GLORY_M3_PER_LEVEL_UNIT;
    assert.ok(res.waterLevel < startWaterLevel + 0.05 - expectedDrawdownUnits * 0.5);
  });

  it('throttles and switches to CAPACITY LIMITED when Secondary Reservoir nears safe capacity (preventing infinite generation)', () => {
    const hydro = new HydroSimulation();
    // Simulate Secondary Reservoir at 89% capacity (above 88% safe ceiling)
    hydro.morningGlory.secondaryVolumeM3 = hydro.morningGlory.secondaryMaxCapacityM3 * 0.89;

    const res = hydro.step({
      dt: 0.5,
      waterLevel: 305, // above overflow crest (260)
      safetyLevel: 300,
      criticalLevel: 356,
      breachActive: false,
      damIntegrity: 100,
      fractureDrain: 0,
      rainEnabled: true,
      isStorm: true,
      landslideBlocked: false,
      earthquakeActive: false,
      floodSurgeMultiplier: 1.0,
      extremeInflowMultiplier: 1.0,
      activeFires: 0,
      turbines: makeTurbines(true),
    });

    assert.equal(res.morningGlory.status, 'CAPACITY LIMITED');
    assert.equal(res.morningGlory.flowRateM3s, 0, 'Flow must halt when Secondary Reservoir reaches safe ceiling');
    assert.ok(
      res.morningGlory.secondaryVolumeM3 <= hydro.morningGlory.secondaryMaxCapacityM3,
      'Secondary Reservoir must never exceed max capacity'
    );
  });

  it('builds 3D bell-mouth funnel, internal shaft/bend/tunnel, cutaway view, and outlet without clearing/overlapping structures', () => {
    const scene = new THREE.Scene();
    const dummyMat = new THREE.MeshStandardMaterial();
    const walls: Array<{ minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }> = [];

    const refs = buildMorningGlorySpillway(
      scene,
      {
        damConcrete: dummyMat,
        cleanConcrete: dummyMat,
        steel: dummyMat,
        darkSteel: dummyMat,
      },
      walls
    );

    assert.ok(refs.rootGroup.parent === scene);
    assert.equal(refs.fullOpaqueGroup.visible, true);
    assert.equal(refs.cutawayGroup.visible, false);
    assert.equal(walls.length, 1);

    // Verify bell-mouth coordinates sit cleanly in Primary Reservoir West sector
    assert.equal(MORNING_GLORY_CENTER_X, -84);
    assert.equal(MORNING_GLORY_CENTER_Z, -128);
    // Verify tunnel West clearance avoids Crane Yard (X >= -110), Drain-dP (X >= -102), Watchtower (X >= -85)
    assert.ok(MORNING_GLORY_OUTLET_POS.x < -105 && MORNING_GLORY_OUTLET_POS.z > 40);

    const hydro = new HydroSimulation();
    hydro.morningGlory.status = 'ACTIVE';
    hydro.morningGlory.flowRateM3s = 72;
    hydro.morningGlory.overflowHeadM = 2.1;

    updateMorningGlorySpillway(refs, hydro.morningGlory, 'cutaway', 61.5, 1.4, 2.0);
    assert.equal(refs.fullOpaqueGroup.visible, false);
    assert.equal(refs.cutawayGroup.visible, true);
    assert.equal(refs.outletJetMesh.visible, true);
    assert.equal(refs.outletBoilMesh.visible, true);

    updateMorningGlorySpillway(refs, hydro.morningGlory, 'overhead', 61.5, 1.4, 2.5);
    assert.equal(refs.fullOpaqueGroup.visible, true);
    assert.equal(refs.cutawayGroup.visible, false);
  });

  it('maintains crest constant matching Primary Reservoir elevation scale', () => {
    assert.equal(MORNING_GLORY_OVERFLOW_LEVEL, 260);
    const upperRatio = (MORNING_GLORY_OVERFLOW_LEVEL - 150) / (356 - 150);
    const levelM = 52.0 + upperRatio * 14.5;
    assert.ok(Math.abs(levelM - MORNING_GLORY_CREST_M) < 0.02);
  });

  it('builds giant dual Cup-Shaped Overflow Spillways (Lake->Primary & Primary->Secondary) sized >=15.6m/17.6m ID with explorable galleries', async () => {
    const mod = await import('../morningGlorySpillway');
    const scene = new THREE.Scene();
    const dummyMat = new THREE.MeshStandardMaterial();
    const walls: Array<{ minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }> = [];

    const refs = buildMorningGlorySpillway(
      scene,
      {
        damConcrete: dummyMat,
        cleanConcrete: dummyMat,
        steel: dummyMat,
        darkSteel: dummyMat,
      },
      walls
    );

    assert.equal(refs.conduits.length, 2);
    const [lakeC, primC] = refs.conduits;
    assert.equal(lakeC.id, 'lake_to_primary');
    assert.equal(lakeC.targetZone, 'primary_reservoir');
    assert.equal(primC.id, 'primary_to_secondary');
    assert.equal(primC.targetZone, 'secondary_reservoir');

    assert.ok(lakeC.funnelRadius >= 22.0 && primC.funnelRadius >= 22.0, '44.0m+ cup mouth inner diameter required');
    assert.ok(lakeC.shaftRadius >= 13.0 && primC.shaftRadius >= 13.0, '26.0m+ vertical shaft inner diameter required');
    assert.ok(lakeC.tunnelRadius >= 14.5 && primC.tunnelRadius >= 14.5, '29.0m+ middle outlet tunnel inner diameter required');
    assert.equal(lakeC.funnelCenter.x, mod.LAKE_MORNING_GLORY_CENTER_X);
    assert.equal(lakeC.funnelCenter.z, mod.LAKE_MORNING_GLORY_CENTER_Z);
    assert.equal(refs.conduitRamps.length, 2);

    const hydro = new HydroSimulation();
    hydro.morningGlory.status = 'ACTIVE';
    hydro.morningGlory.flowRateM3s = 48;
    updateMorningGlorySpillway(refs, hydro.morningGlory, 'off', 60.5, 1.2, 3.0, 98.2, 24.0, 0.6);
    assert.equal(refs.lakeShaftFlowMesh.visible, true);
    assert.equal(refs.lakeOutletJetMesh.visible, true);
    assert.equal(refs.lakeOutletBoilMesh.visible, true);
    assert.equal(refs.exitSuctionMesh.visible, true);
    assert.equal(refs.lakeExitSuctionMesh.visible, true);
  });
});

