import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  DEEP_LAKE_BOUNDS,
  PRIMORDIAL_EXPANSE_BOUNDS,
  PRIMORDIAL_TUNNEL_BOUNDS,
  VORAXIS_NEST_POS,
  getDeepLakeBedHeight,
  getPrimordialExpanseGroundY,
  getSubterraneanFloorAndBounds,
} from '../deepLakeExpansion';
import { buildPrimordialExpanse } from '../primordialExpanse';
import {
  ALL_VORAXIS_BEHAVIOR_STATES,
  VORAXIS_ABILITY_CATALOG,
  VORAXIS_MAX_ENERGY,
  VORAXIS_WORLD_HEIGHT_U,
  VoraxisManager,
  activateVoraxisAbility,
  createInitialVoraxisState,
  stepVoraxisSimulation,
} from '../voraxisTitan';
import {
  CHERNOBOG_CAVERN_SLEEP_POS,
  CHERNOBOG_WORLD_HEIGHT_M,
  createInitialChernobogState,
  stepChernobogSimulation,
  triggerChernobogEnergyDrainAndRetreat,
} from '../aetherChernobog';

describe('VORAXIS — The Cataclysmic Apex, 3x Deep Lake & The Primordial Expanse', () => {
  it('expands Deep Lake surface area by >= 3x and provides continuous traversal through the Northern Rift Tunnel into The Primordial Expanse', () => {
    const prevArea = (115 - (-115)) * (-424 - (-693.6)); // 62,008 m^2
    const expandedArea =
      (DEEP_LAKE_BOUNDS.maxX - DEEP_LAKE_BOUNDS.minX) *
      (DEEP_LAKE_BOUNDS.maxZ - DEEP_LAKE_BOUNDS.minZ);
    assert.ok(
      expandedArea >= prevArea * 3.0,
      `Expected >= 3x Deep Lake area (${prevArea * 3}), got ${expandedArea}`
    );

    // Dam abutment anchors preserved while northern basin opens cleanly
    const abutmentBed = getDeepLakeBedHeight(-12, -428);
    assert.ok(abutmentBed > 40, `Expected elevated dam abutment bed, got ${abutmentBed}`);

    const upperBounds = getSubterraneanFloorAndBounds(-12, 60, -820);
    assert.equal(upperBounds.tier, 'upper_deep_lake');

    const tunnelBounds = getSubterraneanFloorAndBounds(-12, -160, -980);
    assert.equal(tunnelBounds.tier, 'primordial_tunnel');
    assert.ok(tunnelBounds.minZ <= PRIMORDIAL_TUNNEL_BOUNDS.minZ);

    const expanseBounds = getSubterraneanFloorAndBounds(
      VORAXIS_NEST_POS.x,
      VORAXIS_NEST_POS.y,
      VORAXIS_NEST_POS.z
    );
    assert.equal(expanseBounds.tier, 'primordial_expanse');
    assert.ok(expanseBounds.maxX - expanseBounds.minX >= 1200);
    assert.ok(
      PRIMORDIAL_EXPANSE_BOUNDS.ceilingY - PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY >= 650,
      'Expected aerial cavern clearance sufficient for 650m wingspan'
    );
  });

  it('builds all 7 Primordial Expanse habitat regions and disposes cleanly', () => {
    const scene = new THREE.Scene();
    const expanse = buildPrimordialExpanse(scene);

    assert.equal(expanse.forestTreeCount, 150);
    assert.equal(expanse.geothermalVentCount, 10);
    assert.equal(expanse.underwaterArchCount, 10);
    assert.equal(expanse.tunnelBeaconCount, 12);
    assert.equal(expanse.root.name, 'PrimordialExpanseRoot');
    assert.ok(expanse.oceanSurface);
    assert.ok(expanse.root.getObjectByName('PrimordialAncientForest'));
    assert.ok(expanse.root.getObjectByName('PrimordialRiftTunnel'));

    // Visible when inside Deep Lake / Primordial Expanse; hidden near surface dams
    expanse.update(1.5, new THREE.Vector3(-12, -140, -1800));
    assert.equal(expanse.root.visible, true);
    expanse.update(1.6, new THREE.Vector3(0, 60, 40));
    assert.equal(expanse.root.visible, false);

    expanse.dispose();
  });

  it('constructs Voraxis at exact 2x Chernobog scale with 6 limbs, 2 wings, 14 tail segments & distance LOD', () => {
    assert.equal(VORAXIS_WORLD_HEIGHT_U, CHERNOBOG_WORLD_HEIGHT_M * 2);
    assert.equal(VORAXIS_WORLD_HEIGHT_U, 168);

    const scene = new THREE.Scene();
    const mgr = new VoraxisManager(scene);
    assert.equal(mgr.rig.limbs.length, 6);
    assert.equal(mgr.rig.tailSegments.length, 14);
    assert.ok(mgr.rig.leftWingPivot);
    assert.ok(mgr.rig.rightWingPivot);
    assert.ok(mgr.rig.leftWingElbow);
    assert.ok(mgr.rig.rightWingElbow);
    assert.ok(mgr.rig.chestCoreMesh);
    assert.ok(mgr.rig.throatGlowMesh);
    assert.equal(mgr.rig.gillFlaps.length, 6);
    assert.equal(mgr.rig.roarRings.length, 3);
    assert.ok(mgr.rig.armorMat.normalMap);
    assert.ok(mgr.rig.armorMat.roughnessMap);
    assert.equal((mgr.rig.armorMat.map?.image as { width: number })?.width, 512);

    // Near camera -> highDetailGroup visible; far camera -> farSilhouetteGroup visible
    mgr.update(
      {
        dt: 0.05,
        elapsed: 1.0,
        probePos: { x: VORAXIS_NEST_POS.x + 20, y: VORAXIS_NEST_POS.y, z: VORAXIS_NEST_POS.z + 20 },
        visionModeActive: false,
        chernobogAwakened: false,
      },
      new THREE.Vector3(VORAXIS_NEST_POS.x, VORAXIS_NEST_POS.y + 40, VORAXIS_NEST_POS.z + 180)
    );
    assert.equal(mgr.rig.highDetailGroup.visible, true);
    assert.equal(mgr.rig.farSilhouetteGroup.visible, false);

    mgr.update(
      {
        dt: 0.05,
        elapsed: 1.1,
        probePos: { x: 0, y: 50, z: 0 },
        visionModeActive: false,
        chernobogAwakened: false,
      },
      new THREE.Vector3(0, 80, 0)
    );
    assert.equal(mgr.rig.highDetailGroup.visible, false);
    assert.equal(mgr.rig.farSilhouetteGroup.visible, true);

    mgr.dispose();
  });

  it('implements all 12 functional abilities with finite energy, cooldowns, durations, and VFX meshes', () => {
    assert.equal(VORAXIS_ABILITY_CATALOG.length, 12);
    assert.equal(ALL_VORAXIS_BEHAVIOR_STATES.length, 15);

    const scene = new THREE.Scene();
    const mgr = new VoraxisManager(scene);
    const startEnergy = mgr.state.energy;
    assert.equal(startEnergy, VORAXIS_MAX_ENERGY);

    // Activate Predator Sonar & verify finite energy deduction + cooldown + VFX visibility
    const triggered = activateVoraxisAbility(mgr.state, 'PREDATOR_SONAR', false);
    assert.equal(triggered, true);
    assert.ok(mgr.state.energy < startEnergy);
    assert.ok(mgr.state.abilities.PREDATOR_SONAR.cooldownRemaining > 0);
    assert.ok(mgr.state.abilities.PREDATOR_SONAR.activeRemaining > 0);

    // Cannot immediately re-trigger while active/on cooldown
    assert.equal(activateVoraxisAbility(mgr.state, 'PREDATOR_SONAR', false), false);

    // Trigger Storm Wings, Null Core Shield, Thermal Flight, Seismic Roar & Cataclysm Pulse and update VFX
    mgr.triggerAbility('STORM_WINGS');
    mgr.triggerAbility('NULL_CORE_SHIELD');
    mgr.triggerAbility('ABYSSAL_PRESSURE_CONTROL');
    mgr.triggerAbility('CATACLYSM_PULSE');
    mgr.triggerAbility('THERMAL_FLIGHT');
    mgr.triggerAbility('SEISMIC_ROAR');
    const res = mgr.update(
      {
        dt: 0.05,
        elapsed: 2.0,
        probePos: { x: VORAXIS_NEST_POS.x + 80, y: VORAXIS_NEST_POS.y + 10, z: VORAXIS_NEST_POS.z + 80 },
        visionModeActive: true,
        chernobogAwakened: false,
      },
      new THREE.Vector3(VORAXIS_NEST_POS.x, VORAXIS_NEST_POS.y + 30, VORAXIS_NEST_POS.z + 150)
    );

    assert.equal(mgr.rig.shieldDome.visible, true);
    assert.equal(mgr.rig.shieldOrbitRing.visible, true);
    assert.equal(mgr.rig.cataclysmRing.visible, true);
    assert.equal(mgr.rig.cataclysmPillar.visible, true);
    assert.equal(mgr.rig.sonarRing.visible, true);
    assert.equal(mgr.rig.roarRings.every((r) => r.visible), true);
    assert.equal(mgr.rig.stormLeftCone.visible, true);
    assert.equal(mgr.rig.stormRightCone.visible, true);
    assert.equal(mgr.rig.thermalLeftCone.visible, true);
    assert.equal(mgr.rig.thermalRightCone.visible, true);
    assert.equal(mgr.rig.pressureSphere.visible, true);
    assert.ok(res.activeAbilityIds.length >= 6);

    // Verify finite durations expire back to 0 when stepped forward
    for (let i = 0; i < 120; i++) {
      stepVoraxisSimulation(mgr.state, {
        dt: 0.1,
        elapsed: 3.0 + i * 0.1,
        probePos: { x: 0, y: 50, z: 0 },
        visionModeActive: false,
        chernobogAwakened: false,
      });
    }
    assert.equal(mgr.state.abilities.CATACLYSM_PULSE.activeRemaining, 0);
    assert.equal(mgr.state.abilities.PREDATOR_SONAR.activeRemaining, 0);

    // Terrain boundary clamping holds Voraxis above ground and below cavern ceiling
    const groundY = getPrimordialExpanseGroundY(mgr.state.x, mgr.state.z);
    assert.ok(mgr.state.y >= groundY);
    assert.ok(mgr.state.y <= PRIMORDIAL_EXPANSE_BOUNDS.ceilingY - 60);

    mgr.dispose();
  });

  it('awakens Voraxis whenever Aether-Chernobog awakens, drains Chernobog to 0% energy, and forces Chernobog back to its 150,000-ft resting cavern', () => {
    const chernState = createInitialChernobogState();
    const voraxisState = createInitialVoraxisState();
    assert.equal(voraxisState.awakened, false);

    // 1. Interrupt Chernobog inside the 150,000-ft cavern so it awakens
    // Move Chernobog partway out of sleep spot as if surging/ascending
    const wakeChern = stepChernobogSimulation(chernState, {
      dt: 0.05,
      elapsed: 5.0,
      probePos: {
        x: CHERNOBOG_CAVERN_SLEEP_POS.x + 20,
        y: CHERNOBOG_CAVERN_SLEEP_POS.y + 10,
        z: CHERNOBOG_CAVERN_SLEEP_POS.z + 20,
      },
      deepLakeWaterY: 98,
      primaryWaterY: 59,
      secondaryWaterY: 0,
      visionModeActive: true,
    });
    assert.equal(wakeChern.awakened, true);
    chernState.x = 24;
    chernState.y = -210;
    chernState.z = -510;
    chernState.barrierActive = true;
    chernState.beamFiring = true;
    chernState.cherenkovOutputPct = 100;

    // 2. Step Voraxis with chernobogAwakened: true -> Voraxis immediately awakens and triggers suppression
    const vStep = stepVoraxisSimulation(voraxisState, {
      dt: 0.05,
      elapsed: 5.1,
      probePos: { x: 0, y: 80, z: 0 },
      visionModeActive: false,
      chernobogAwakened: chernState.awakened,
      chernobogInRetreat: Boolean(chernState.voraxisSuppressedRetreat),
    });
    assert.equal(vStep.awakened, true);
    assert.equal(vStep.behaviorState, 'AWAKENING');
    assert.equal(vStep.drainChernobogNow, true);
    assert.ok(vStep.activeAbilityIds.includes('NULL_CORE_SHIELD'));
    assert.ok(vStep.activeAbilityIds.includes('CATACLYSM_PULSE'));
    assert.equal(voraxisState.chernobogSuppressedCount, 1);

    // 3. Apply forced drain & retreat to Chernobog and step until it settles at its original resting spot
    triggerChernobogEnergyDrainAndRetreat(chernState);
    assert.equal(chernState.cherenkovOutputPct, 0);
    assert.equal(chernState.barrierActive, false);
    assert.equal(chernState.beamFiring, false);
    assert.equal(chernState.voraxisSuppressedRetreat, true);

    for (let i = 0; i < 80; i++) {
      stepChernobogSimulation(chernState, {
        dt: 0.1,
        elapsed: 5.2 + i * 0.1,
        probePos: { x: 0, y: 80, z: 0 },
        deepLakeWaterY: 98,
        primaryWaterY: 59,
        secondaryWaterY: 0,
        visionModeActive: false,
      });
      if (!chernState.voraxisSuppressedRetreat && chernState.behaviorState === 'HADAL_DORMANCY') {
        break;
      }
    }

    assert.equal(chernState.voraxisSuppressedRetreat, false);
    assert.equal(chernState.awakened, false);
    assert.equal(chernState.energyDrainedByVoraxis, true);
    assert.equal(chernState.cherenkovOutputPct, 0);
    assert.equal(chernState.barrierActive, false);
    assert.equal(chernState.beamFiring, false);
    assert.equal(chernState.behaviorState, 'HADAL_DORMANCY');
    assert.equal(chernState.x, CHERNOBOG_CAVERN_SLEEP_POS.x);
    assert.equal(chernState.y, CHERNOBOG_CAVERN_SLEEP_POS.y);
    assert.equal(chernState.z, CHERNOBOG_CAVERN_SLEEP_POS.z);
  });
});
