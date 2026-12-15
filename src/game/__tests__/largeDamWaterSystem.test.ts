import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HydroSimulation } from '../hydroSimulation';
import {
  buildLargeDamWaterSystem,
  updateLargeDamWaterSystem,
} from '../largeDamWaterSystem';
import { TextureLibrary } from '../textures';
import type { FloorZone, InteractiveZone, RampZone, WallBox } from '../worldBuilder';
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

function makeMockTextureLibrary(): TextureLibrary {
  const dummyTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  return {
    createSignTexture: () => dummyTex,
  } as unknown as TextureLibrary;
}

describe('Large Dam Water-Management System & Water Conservation', () => {
  before(() => {
    if (typeof (globalThis as Record<string, unknown>).performance === 'undefined') {
      (globalThis as Record<string, unknown>).performance = { now: () => 0 };
    }
  });

  it('builds Main & East Stilling Basins, 3 Vertical Lift Gates, 3 Low-Level Sluices, and 3 Outlet Works Pathways with zero invalid geometry', () => {
    const scene = new THREE.Scene();
    const dummyMat = new THREE.MeshStandardMaterial();
    const floors: FloorZone[] = [];
    const ramps: RampZone[] = [];
    const walls: WallBox[] = [];
    const interactives: InteractiveZone[] = [];

    const refs = buildLargeDamWaterSystem(
      scene,
      makeMockTextureLibrary(),
      {
        damConcreteMat: dummyMat,
        cleanConcreteMat: dummyMat,
        steelMat: dummyMat,
        darkSteelMat: dummyMat,
        roadMat: dummyMat,
      },
      floors,
      ramps,
      walls,
      interactives,
      dummyMat
    );

    assert.equal(refs.verticalGates.length, 3);
    assert.equal(refs.sluiceOutlets.length, 3);
    assert.ok(floors.length >= 3, 'Should register Stilling Basin, Crest Bridge & Screening floors');
    assert.ok(ramps.length >= 1, 'Should register accessible Stilling Basin ramp');
    assert.ok(walls.length >= 4, 'Should register basin walls and East crest piers');
    assert.ok(
      interactives.filter((i) => i.type === 'vertical_gate').length === 3 &&
        interactives.filter((i) => i.type === 'sluice_gate').length === 3 &&
        interactives.filter((i) => i.type === 'outlet_works').length === 1,
      'Should register all 7 interactive water-management controls'
    );

    // Ensure no NaN positions on dynamic objects
    for (const obj of refs.dynamicObjects) {
      assert.ok(
        Number.isFinite(obj.position.x) &&
          Number.isFinite(obj.position.y) &&
          Number.isFinite(obj.position.z),
        `Invalid dynamic object coordinates on ${obj.name}`
      );
    }

    const hydro = new HydroSimulation();
    hydro.largeDamWater.verticalLiftGates[0].opening = 100;
    hydro.largeDamWater.verticalLiftGates[0].flowM3s = 12.0;
    hydro.largeDamWater.sluiceOutlets[0].opening = 80;
    hydro.largeDamWater.sluiceOutlets[0].flowM3s = 9.5;
    hydro.largeDamWater.sluiceOutlets[0].sedimentFlushActive = true;
    hydro.largeDamWater.mainOverflowFlowM3s = 15.0;
    hydro.largeDamWater.outletWorks.irrigationFlowM3s = 5.2;
    hydro.largeDamWater.outletWorks.secondaryFeedFlowM3s = 3.1;
    hydro.largeDamWater.outletWorks.downstreamBypassFlowM3s = 4.5;
    hydro.largeDamWater.stillingBasin.inflowM3s = 36.5;
    hydro.largeDamWater.stillingBasin.outflowM3s = 36.5;
    hydro.largeDamWater.stillingBasin.turbulenceIdx = 0.6;

    updateLargeDamWaterSystem(refs, hydro.largeDamWater, 60.5, 0.8, 1.1, 'xray_dam', 4.0);

    assert.equal(refs.overflowWaterSheet.visible, true);
    assert.equal(refs.verticalGates[0].nappeMesh.visible, true);
    assert.equal(refs.sluiceOutlets[0].waterJetMesh.visible, true);
    assert.equal(refs.sluiceOutlets[0].siltPlumeMesh.visible, true);
    assert.equal(refs.intakeCutawayConduit.visible, true);
    assert.equal(refs.irrigationWaterMesh.visible, true);
    assert.equal(refs.secondaryFeedJetMesh.visible, true);
    assert.equal(refs.downstreamBypassFlowMesh.visible, true);
  });

  it('conserves water volume across Primary Reservoir, Stilling Basin, Irrigation, Secondary Feed, and Downstream River', () => {
    const hydro = new HydroSimulation();
    // Open Vertical Lift Gate VLG-1, Sluice SL-1 with sediment flush, and Irrigation Canal
    hydro.largeDamWater.verticalLiftGates[0].opening = 100;
    hydro.largeDamWater.verticalLiftGates[0].targetOpening = 100;
    hydro.largeDamWater.sluiceOutlets[0].opening = 85;
    hydro.largeDamWater.sluiceOutlets[0].targetOpening = 85;
    hydro.largeDamWater.sluiceOutlets[0].sedimentFlushActive = true;
    hydro.largeDamWater.sluiceOutlets[0].sedimentLoadPct = 55;
    hydro.largeDamWater.outletWorks.irrigationValveOpening = 100;
    hydro.largeDamWater.outletWorks.irrigationValveTarget = 100;

    const initialSilt = hydro.largeDamWater.sluiceOutlets[0].sedimentLoadPct;
    const res = hydro.step({
      dt: 1.0,
      waterLevel: 268, // above 59.8m main overflow crest & 59.74m Morning Glory crest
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

    assert.ok(res.largeDamWater.mainOverflowFlowM3s > 0, 'Main overflow crest should spill above 59.8m');
    assert.ok(res.largeDamWater.verticalLiftGates[0].flowM3s > 5, 'VLG-1 should discharge water');
    assert.ok(res.largeDamWater.totalSluiceFlowM3s > 5, 'SL-1 should discharge water');
    assert.equal(res.largeDamWater.sluiceOutlets[0].status, 'SEDIMENT FLUSH');
    assert.ok(
      res.largeDamWater.sluiceOutlets[0].sedimentLoadPct < initialSilt,
      'Sediment flush should reduce silt load'
    );
    assert.ok(res.largeDamWater.outletWorks.irrigationFlowM3s > 3);
    assert.ok(res.largeDamWater.outletWorks.totalIrrigationDeliveredM3 > 3);
    assert.ok(res.largeDamWater.stillingBasin.inflowM3s > 15);
    assert.ok(res.largeDamWater.stillingBasin.energyDissipatedPct >= 62);
    assert.ok(res.largeDamWater.downstreamFlowM3s > 10);
    assert.ok(res.largeDamWater.totalWaterTransferredM3 > 10);
  });

  it('throttles Secondary Reservoir Outlet Works feed to 0 when Secondary Reservoir exceeds safe capacity ceiling', () => {
    const hydro = new HydroSimulation();
    hydro.morningGlory.secondaryVolumeM3 = hydro.morningGlory.secondaryMaxCapacityM3 * 0.91;
    hydro.largeDamWater.outletWorks.secondaryFeedValveOpening = 100;
    hydro.largeDamWater.outletWorks.secondaryFeedValveTarget = 100;

    const res = hydro.step({
      dt: 0.5,
      waterLevel: 265,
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

    assert.equal(
      res.largeDamWater.outletWorks.secondaryFeedFlowM3s,
      0,
      'Secondary feed must throttle cleanly when Secondary Reservoir hits safe limit'
    );
    assert.equal(res.largeDamWater.outletWorks.status, 'THROTTLED');
  });

  it('repairs vertical lift gates, sluice outlets, and intake trash-rack screens via repairLargeDamTarget', () => {
    const hydro = new HydroSimulation();
    hydro.largeDamWater.verticalLiftGates[1].health = 35;
    hydro.largeDamWater.verticalLiftGates[1].jammed = true;
    hydro.largeDamWater.sluiceOutlets[2].health = 40;
    hydro.largeDamWater.sluiceOutlets[2].jammed = true;
    hydro.largeDamWater.outletWorks.intakeScreenHealthPct = 45;
    hydro.largeDamWater.outletWorks.screenClogPct = 72;

    hydro.repairLargeDamTarget('all');

    assert.equal(hydro.largeDamWater.verticalLiftGates[1].health, 100);
    assert.equal(hydro.largeDamWater.verticalLiftGates[1].jammed, false);
    assert.equal(hydro.largeDamWater.sluiceOutlets[2].health, 100);
    assert.equal(hydro.largeDamWater.sluiceOutlets[2].jammed, false);
    assert.equal(hydro.largeDamWater.outletWorks.intakeScreenHealthPct, 100);
    assert.equal(hydro.largeDamWater.outletWorks.screenClogPct, 0);
  });

  it('isolates PT-1..PT-3 via Deep-Lake intake valves and bypasses gorge landslide via Twin Gorge Siphon', () => {
    const hydro = new HydroSimulation();
    hydro.primaryDam.lakeIntakeValvesOpen = [false, true, true];
    hydro.primaryDam.gorgeBypassOpening = 100;
    hydro.primaryDam.gorgeBypassTarget = 100;

    hydro.step({
      dt: 0.5,
      waterLevel: 240,
      safetyLevel: 300,
      criticalLevel: 356,
      breachActive: false,
      damIntegrity: 100,
      fractureDrain: 0,
      rainEnabled: false,
      isStorm: false,
      landslideBlocked: true,
      earthquakeActive: false,
      floodSurgeMultiplier: 1.0,
      extremeInflowMultiplier: 1.0,
      activeFires: 0,
      turbines: makeTurbines(true),
    });

    assert.equal(hydro.primaryDam.turbines[0].flowM3s, 0, 'PT-1 flow must halt when intake valve #1 is closed');
    assert.ok(hydro.primaryDam.turbines[1].flowM3s > 0, 'PT-2 must continue flowing when intake valve #2 is open');
    assert.ok(hydro.primaryDam.gorgeBypassFlowM3s > 5, 'Twin Gorge Siphon must carry full bypass flow despite landslide');
  });
});
