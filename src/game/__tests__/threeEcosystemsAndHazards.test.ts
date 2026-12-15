import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  FORBIDDEN_SECONDARY_AND_OCEAN_MONSTERS,
  OCEAN_HABITATS,
  OCEAN_SPECIES_CATALOG,
  PRIMARY_GIANT_CREATURES,
  PRIMARY_RESERVOIR_HAZARDS,
  SECONDARY_RESERVOIR_EXTRA_LIFE,
} from '../marineCatalog';
import {
  OCEAN_COASTAL_BARRIER_Z_MAX,
  OCEAN_COASTAL_BARRIER_Z_MIN,
  OCEAN_WATER_SURFACE_Y,
  OceanEcosystem,
  getOceanHabitatAt,
  getOceanSeabedHeight,
} from '../oceanEcosystem';
import {
  PrimaryHazardDirector,
  PrimaryReservoirEcosystem,
} from '../primaryReservoirHazards';
import { SecondaryReservoirEcosystem } from '../UnderwaterEcosystem';
import { HydroSimulation } from '../hydroSimulation';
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

describe('Primary Giants, 21 Hazards, Secondary Zero-Giant Layer & Independent Ocean Biome', () => {
  it('defines all 10 compulsory Primary Reservoir giants confined to Primary Reservoir coordinates', () => {
    assert.equal(PRIMARY_GIANT_CREATURES.length, 10);
    const ids = new Set(PRIMARY_GIANT_CREATURES.map((c) => c.id));
    assert.equal(ids.size, 10);

    const requiredIds = [
      'giant_freshwater_croc',
      'freshwater_shark',
      'giant_octopus',
      'megalodon',
      'giant_catfish',
      'giant_eel',
      'giant_snakehead',
      'giant_sturgeon',
      'giant_predatory_fish',
      'giant_cave_dweller',
    ];
    for (const req of requiredIds) {
      assert.ok(ids.has(req as (typeof PRIMARY_GIANT_CREATURES)[number]['id']), `Missing giant ${req}`);
    }

    for (const c of PRIMARY_GIANT_CREATURES) {
      const [x, , z] = c.homePos;
      assert.ok(x >= -125 && x <= 228, `${c.id} X=${x} out of Primary Reservoir bounds`);
      assert.ok(z >= -245 && z <= -43, `${c.id} Z=${z} out of Primary Reservoir bounds`);
    }
  });

  it('defines exactly 21 unique Primary Reservoir hazards (10 wildlife + 11 environmental)', () => {
    assert.equal(PRIMARY_RESERVOIR_HAZARDS.length, 21);
    const wildlife = PRIMARY_RESERVOIR_HAZARDS.filter((h) => h.category === 'wildlife');
    const environmental = PRIMARY_RESERVOIR_HAZARDS.filter((h) => h.category === 'environmental');
    assert.equal(wildlife.length, 10);
    assert.equal(environmental.length, 11);

    const uniqueIds = new Set(PRIMARY_RESERVOIR_HAZARDS.map((h) => h.id));
    const uniqueNames = new Set(PRIMARY_RESERVOIR_HAZARDS.map((h) => h.name));
    assert.equal(uniqueIds.size, 21);
    assert.equal(uniqueNames.size, 21);

    for (const h of PRIMARY_RESERVOIR_HAZARDS) {
      assert.ok(h.center[2] >= -245 && h.center[2] <= -43, `Hazard ${h.id} must be inside Primary Reservoir`);
    }
  });

  it('evaluates PrimaryReservoirEcosystem and PrimaryHazardDirector physics & alerts accurately', () => {
    const scene = new THREE.Scene();
    const eco = new PrimaryReservoirEcosystem(scene, (_x, _z) => 12);
    const hazards = new PrimaryHazardDirector(scene);

    const playerPos = new THREE.Vector3(-12, 12, -136); // Inside deep pressure zone + near megalodon
    eco.update({
      dt: 0.25,
      elapsed: 12.0,
      waterSurfaceY: 56.0,
      playerPos,
      activePos: playerPos,
      inPrimaryReservoir: true,
      inSubmarine: false,
      inRov: false,
      hasScuba: false,
      hasShield: false,
      morningGloryFlowM3s: 40,
      flashlightOn: false,
    });
    const giantTelemetry = eco.getTelemetry();
    assert.equal(giantTelemetry.length, 10);

    const pressureEffect = hazards.evaluate({
      dt: 0.25,
      elapsed: 20,
      waterSurfaceY: 56.0,
      playerPos,
      activePos: playerPos,
      inPrimaryReservoir: true,
      inSubmarine: false,
      inRov: false,
      hasScuba: false,
      hasShield: false,
      morningGloryFlowM3s: 40,
      flashlightOn: false,
    });
    assert.equal(pressureEffect.activeAlerts.length, 21);
    assert.ok(pressureEffect.healthDamagePerSec > 0, 'Unprotected diver in deep pressure zone should take damage');
    assert.ok(pressureEffect.oxygenDrainMultiplier >= 1.75, 'Deep pressure zone must increase O2 drain');
    assert.ok(pressureEffect.mostUrgentWarning !== null);

    // Whirlpool tangential + downward suction check (haz_deep_whirlpool center [8, 48, -172], radius 24)
    const whirlPos = new THREE.Vector3(12, 46, -168);
    const whirlEffect = hazards.evaluate({
      dt: 0.25,
      elapsed: 40,
      waterSurfaceY: 56.0,
      playerPos: whirlPos,
      activePos: whirlPos,
      inPrimaryReservoir: true,
      inSubmarine: false,
      inRov: false,
      hasScuba: true,
      hasShield: false,
      morningGloryFlowM3s: 60,
      flashlightOn: true,
    });
    assert.ok(whirlEffect.currentPush.length() > 1.0, 'Whirlpool must exert hydrodynamic pull');
    assert.ok(whirlEffect.currentPush.y < 0, 'Whirlpool must exert downward pull');

    eco.dispose();
    hazards.dispose();
  });

  it('enforces zero giant/legendary monsters in Secondary Reservoir and Ocean ecosystems', () => {
    for (const label of SECONDARY_RESERVOIR_EXTRA_LIFE) {
      const lower = label.toLowerCase();
      for (const banned of FORBIDDEN_SECONDARY_AND_OCEAN_MONSTERS) {
        assert.ok(!lower.includes(banned), `Secondary Reservoir extra life contains forbidden monster: ${label}`);
      }
    }

    for (const sp of OCEAN_SPECIES_CATALOG) {
      const lower = sp.commonName.toLowerCase();
      for (const banned of FORBIDDEN_SECONDARY_AND_OCEAN_MONSTERS) {
        assert.ok(!lower.includes(banned), `Ocean species contains forbidden monster: ${sp.commonName}`);
      }
    }

    assert.ok(OCEAN_SPECIES_CATALOG.length >= 45);
    const scene = new THREE.Scene();
    const secEco = new SecondaryReservoirEcosystem(scene, (_x, _z) => 20);
    secEco.update(2.0, 29.0);
    secEco.dispose();
  });

  it('separates Marine Ocean Biome (11 habitats) from reservoirs via dry Coastal Barrier Headland', () => {
    assert.equal(OCEAN_HABITATS.length, 11);
    const habIds = new Set(OCEAN_HABITATS.map((h) => h.id));
    assert.equal(habIds.size, 11);

    // Verify Coastal Barrier Headland crest (midpoint between Z=432..478) is strictly dry above ocean & river water
    const crestCenterY = getOceanSeabedHeight(0, (OCEAN_COASTAL_BARRIER_Z_MIN + OCEAN_COASTAL_BARRIER_Z_MAX) / 2);
    assert.ok(crestCenterY > 6.0, `Coastal Barrier crest should be dry land > +6m, got ${crestCenterY}`);

    // Verify all 11 Ocean habitats reside south of Z=485 and below Ocean water surface (-2.0m)
    for (const hab of OCEAN_HABITATS) {
      assert.ok(hab.center[2] >= 485, `Habitat ${hab.id} Z=${hab.center[2]} must be >= 485`);
      const bedY = getOceanSeabedHeight(hab.center[0], hab.center[2]);
      assert.ok(bedY < OCEAN_WATER_SURFACE_Y, `Habitat ${hab.id} seabed (${bedY}) must be submerged below ${OCEAN_WATER_SURFACE_Y}`);
      const detected = getOceanHabitatAt(hab.center[0], hab.center[1], hab.center[2]);
      assert.equal(detected.id, hab.id);
    }

    const scene = new THREE.Scene();
    const ocean = new OceanEcosystem(scene, null);
    ocean.update(0.1, 5.0, new THREE.Vector3(0, -18, 690), false);
    const tele = ocean.getTelemetry(new THREE.Vector3(10, -76, 945));
    assert.equal(tele.activeHabitat, 'oceanic_trench');
    assert.equal(tele.bioluminescentActive, true);
    assert.equal(tele.habitatCount, 11);
    assert.equal(tele.speciesCount, OCEAN_SPECIES_CATALOG.length);
    ocean.dispose();
  });

  it('operates Composite Dam spillway gates, right-flank conduit valve, and riprap repairs cleanly', () => {
    const hydro = new HydroSimulation();
    hydro.compositeDam.spillwayGates[0].targetOpening = 80;
    hydro.compositeDam.conduit.outletValveTarget = 90;
    hydro.damageCompositeTarget('spillway_gate', 0, 50);
    hydro.damageCompositeTarget('riprap', 1, 45);
    assert.ok(hydro.compositeDam.spillwayGates[0].jammed);
    assert.ok(hydro.compositeDam.riprapZones[1].health < 100);

    hydro.repairCompositeTarget('all');
    assert.equal(hydro.compositeDam.spillwayGates[0].health, 100);
    assert.equal(hydro.compositeDam.spillwayGates[0].jammed, false);
    assert.equal(hydro.compositeDam.riprapZones[1].health, 100);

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

    assert.ok(res.compositeDam.totalCompositeOutflowM3s > 0);
    assert.ok(res.compositeDam.spillwayGates[0].opening > 0);
    assert.ok(res.compositeDam.conduit.outletValveOpening > 22);
  });
});
