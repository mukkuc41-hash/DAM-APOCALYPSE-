import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  EXPECTED_CREATURE_COUNTS,
  FORTY_AQUATIC_CREATURES,
  ZONE_WORLD_BOUNDS,
  getCreaturesByZone,
  validateFortyCreatureCatalog,
} from '../aquaticCreatureRegistry';
import {
  DEEP_LAKE_BOUNDS,
  DEEP_LAKE_FEATURES,
  buildDeepLakeExpansion,
  getDeepLakeBedHeight,
  getDeepLakeSimulatedDepthM,
} from '../deepLakeExpansion';
import {
  FortyCreatureEcosystemCoordinator,
  FortyCreatureStepInput,
} from '../aquaticCreatureManagers';
import { AquaticEcosystemSaveData } from '../aquaticSaveStorage';

function makeStepInput(overrides: Partial<FortyCreatureStepInput> = {}): FortyCreatureStepInput {
  return {
    dt: 0.05,
    elapsed: 10,
    cameraPos: new THREE.Vector3(-12, 50, -540),
    activeProbePos: new THREE.Vector3(-12, 48, -540),
    playerPos: new THREE.Vector3(-12, 48, -540),
    playerMovingSpeed: 0,
    boatActive: false,
    boatSpeedKmh: 0,
    deepLakeWaterY: 98,
    primaryWaterY: 57,
    secondaryWaterY: 0,
    primaryTurbineActivity: 0.6,
    primarySpillwayFlowM3s: 32,
    secondarySpillwayFlowM3s: 28,
    waterTemperatureC: 14,
    turbidityNorm: 0.2,
    isStorm: false,
    adaptiveScale: 1.0,
    mobileMode: false,
    ...overrides,
  };
}

describe('Mega Aquatic Ecosystem — 40 Unique Creatures & Deep Lake Expansion', () => {
  it('validates canonical 40 creatures: 9 Deep Lake (46-70m), 21 Primary (26-35m, 3x7 pods), 10 Secondary (2.6-4.0m)', () => {
    assert.equal(FORTY_AQUATIC_CREATURES.length, 40);
    assert.equal(EXPECTED_CREATURE_COUNTS.deep_lake, 9);
    assert.equal(EXPECTED_CREATURE_COUNTS.primary_reservoir, 21);
    assert.equal(EXPECTED_CREATURE_COUNTS.secondary_reservoir, 10);

    const report = validateFortyCreatureCatalog();
    assert.equal(report.total, 40);
    assert.equal(report.countsByZone.deep_lake, 9);
    assert.equal(report.countsByZone.primary_reservoir, 21);
    assert.equal(report.countsByZone.secondary_reservoir, 10);
    assert.deepEqual(report.errors, []);

    const deep = getCreaturesByZone('deep_lake');
    const primary = getCreaturesByZone('primary_reservoir');
    const secondary = getCreaturesByZone('secondary_reservoir');

    for (const c of deep) {
      assert.ok(c.lengthMeters >= 46 && c.lengthMeters <= 70, `${c.codeName} size ${c.lengthMeters}m out of 46-70m`);
    }
    for (const c of primary) {
      assert.ok(c.lengthMeters >= 26 && c.lengthMeters <= 35, `${c.codeName} size ${c.lengthMeters}m out of 26-35m`);
    }
    for (const c of secondary) {
      assert.ok(c.lengthMeters >= 2.6 && c.lengthMeters <= 4.0, `${c.codeName} size ${c.lengthMeters}m out of 2.6-4.0m`);
    }

    assert.equal(primary.filter((c) => c.podId === 'alpha_pod').length, 7);
    assert.equal(primary.filter((c) => c.podId === 'beta_pod').length, 7);
    assert.equal(primary.filter((c) => c.podId === 'gamma_pod').length, 7);

    const expectedNames = [
      'VAELGOR', 'SYRITH', 'KORGATH', 'MIRELLA', 'THALOR', 'NYXARA', 'DURNAK', 'OPHIRA', 'BAELOR',
      'BRONTIS', 'VESPER', 'GARRICK', 'TALIA', 'BRAM', 'CORA', 'DAX',
      'MAKOA', 'SOLA', 'RONAN', 'LYRA', 'KAEL', 'VESPERA', 'ORIN',
      'TORIN', 'NERA', 'ZANE', 'FAYE', 'JORAK', 'MIRA', 'SOREN',
      'SKARR', 'FLICK', 'GRIM', 'VEX', 'MIRE', 'DART', 'SNAG', 'PEBBLE', 'RIPTIDE', 'ECHO',
    ];
    assert.deepEqual(FORTY_AQUATIC_CREATURES.map((c) => c.codeName), expectedNames);
  });

  it('carves expanded Deep Lake bathymetry (0-900 ft upper basin to 150,000 ft Hadal Cavern) while anchoring dam bedrock solidly', () => {
    const damBaseY = getDeepLakeBedHeight(-12, -428);
    const chasmCenterY = getDeepLakeBedHeight(-12, -542);
    assert.ok(damBaseY > chasmCenterY + 25, 'Dam abutment must support primary dam wall cleanly');
    assert.ok(chasmCenterY < 16, `Expected deep chasm bed < 16m, got ${chasmCenterY}`);

    const simDepthSurface = getDeepLakeSimulatedDepthM(98, 98);
    const simDepthMid = getDeepLakeSimulatedDepthM(52, 98);
    const simDepthAbyss = getDeepLakeSimulatedDepthM(8, 98);
    const simDepthHadal = getDeepLakeSimulatedDepthM(-420, 98);
    assert.equal(simDepthSurface, 0);
    assert.ok(simDepthMid >= 110 && simDepthMid <= 170, `Expected mid upper-basin depth 110-170m, got ${simDepthMid}`);
    assert.ok(simDepthAbyss >= 240 && simDepthAbyss <= 280, `Expected upper-basin floor depth 240-280m (~900 ft), got ${simDepthAbyss}`);
    assert.equal(simDepthHadal, 45720);

    const scene = new THREE.Scene();
    const lake = buildDeepLakeExpansion(scene, getDeepLakeBedHeight);
    assert.ok(scene.children.includes(lake.root));
    assert.ok(DEEP_LAKE_FEATURES.submergedSteelBridge.z < -480);
    lake.update(12.5, new THREE.Vector3(-12, 50, -540), 98);
    lake.dispose();
  });

  it('spawns 40 isolated creature models, enforces water-body isolation & terrain clearance, and drives special AI behaviors', () => {
    const scene = new THREE.Scene();
    const bedFn = (x: number, z: number): number => {
      if (z <= -424) return getDeepLakeBedHeight(x, z);
      if (z < -43) return 11;
      return -5.5;
    };
    const coord = new FortyCreatureEcosystemCoordinator(scene, bedFn);
    const all = coord.getAllCreatures();
    assert.equal(all.length, 40);
    assert.equal(coord.deepLakeManager.creatures.length, 9);
    assert.equal(coord.primaryReservoirManager.creatures.length, 21);
    assert.equal(coord.secondaryReservoirManager.creatures.length, 10);

    // Step across storm + boat + shore footsteps + turbid high-flow states, probing each zone
    let heardEchoBark = false;
    let heardSolaWhistle = false;
    let heardKorgathClick = false;
    let heardTorinRumble = false;

    const echoSpec = coord.getCreatureById(40)!.spec;
    const solaSpec = coord.getCreatureById(18)!.spec;
    const korgathSpec = coord.getCreatureById(3)!.spec;
    const torinSpec = coord.getCreatureById(24)!.spec;

    const probes = [
      new THREE.Vector3(...echoSpec.habitatAnchor),
      new THREE.Vector3(...solaSpec.habitatAnchor),
      new THREE.Vector3(...korgathSpec.habitatAnchor),
      new THREE.Vector3(...torinSpec.habitatAnchor),
    ];

    for (let step = 0; step < 32; step++) {
      const elapsed = 20 + step * 1.6;
      const probe = probes[step % probes.length];
      const acoustics = coord.update(
        makeStepInput({
          dt: 0.05,
          elapsed,
          isStorm: true,
          boatActive: true,
          boatSpeedKmh: 28,
          turbidityNorm: 0.85,
          primaryTurbineActivity: 0.95,
          primarySpillwayFlowM3s: 120,
          secondarySpillwayFlowM3s: 65,
          playerPos: new THREE.Vector3(echoSpec.habitatAnchor[0], 0.4, echoSpec.habitatAnchor[2] - 4),
          playerMovingSpeed: 9.5,
          activeProbePos: probe,
        })
      );
      for (const a of acoustics) {
        if (a.signature === 'echo_bark') heardEchoBark = true;
        if (a.signature === 'sola_whistle') heardSolaWhistle = true;
        if (a.signature === 'korgath_click') heardKorgathClick = true;
        if (a.signature === 'torin_rumble') heardTorinRumble = true;
      }
    }

    assert.ok(heardEchoBark, 'Expected Echo clicking-bark signal when footsteps occur near shore');
    assert.ok(heardSolaWhistle, 'Expected Sola high-pitched whistle in turbid water');
    assert.ok(heardKorgathClick, 'Expected Korgath low-frequency territorial click');
    assert.ok(heardTorinRumble, 'Expected Torin sub-bass spillway rumble');

    const cora = coord.getCreatureById(15);
    assert.equal(cora?.spec.codeName, 'CORA');
    assert.equal(cora?.behaviorState, 'STORM_BREACH');

    const dax = coord.getCreatureById(16);
    assert.equal(dax?.spec.codeName, 'DAX');
    assert.equal(dax?.behaviorState, 'ENGINE_ALERT');

    const syrith = coord.getCreatureById(2);
    assert.equal(syrith?.spec.codeName, 'SYRITH');
    assert.equal(syrith?.behaviorState, 'VIBRATION_HOVER');

    // Verify strict zone clamping and terrain floor clearance for all 40 creatures
    for (const c of all) {
      const b = ZONE_WORLD_BOUNDS[c.spec.ecosystemZone];
      assert.ok(c.pos.x >= b.minX && c.pos.x <= b.maxX, `${c.spec.codeName} escaped X bounds`);
      assert.ok(c.pos.z >= b.minZ && c.pos.z <= b.maxZ, `${c.spec.codeName} escaped Z bounds`);
      assert.ok(c.pos.y >= bedFn(c.pos.x, c.pos.z) - 0.05, `${c.spec.codeName} clipped below terrain`);
    }

    // Verify Deep Lake never overlaps Primary or Secondary Z range
    assert.ok(DEEP_LAKE_BOUNDS.maxZ < ZONE_WORLD_BOUNDS.primary_reservoir.minZ);
    assert.ok(ZONE_WORLD_BOUNDS.primary_reservoir.maxZ < ZONE_WORLD_BOUNDS.secondary_reservoir.minZ);

    coord.dispose();
  });

  it('persists and restores exact positions & states for all 40 creatures without duplicating entities', () => {
    const scene = new THREE.Scene();
    const bedFn = () => -6;
    const coord = new FortyCreatureEcosystemCoordinator(scene, bedFn);

    // Advance simulation so creatures move away from initial anchors
    for (let i = 0; i < 12; i++) {
      coord.update(makeStepInput({ dt: 0.05, elapsed: 1 + i * 0.2 }));
    }
    const serialized: AquaticEcosystemSaveData = coord.serialize();
    assert.equal(serialized.totalCreatures, 40);
    assert.equal(serialized.countsByZone.deep_lake, 9);
    assert.equal(serialized.countsByZone.primary_reservoir, 21);
    assert.equal(serialized.countsByZone.secondary_reservoir, 10);

    // Move them elsewhere / reset then restore serialized snapshot
    coord.resetToInitialHabitats();
    const restoredCount = coord.restore(serialized);
    assert.equal(restoredCount, 40);
    assert.equal(coord.getAllCreatures().length, 40);

    for (const rec of serialized.creatures) {
      const live = coord.getCreatureById(rec.id);
      assert.ok(live);
      assert.ok(Math.abs(live.pos.x - rec.x) < 1e-4);
      assert.ok(Math.abs(live.pos.z - rec.z) < 1e-4);
    }

    const telem = coord.getTelemetry(98, 57, 0);
    assert.equal(telem.totalCount, 40);
    assert.equal(telem.creatures.length, 40);
    assert.deepEqual(
      telem.zones.map((z) => z.population),
      [9, 21, 10]
    );

    coord.dispose();
  });

  it('transports even 70m Deep Lake and 35m Primary Reservoir giants safely through both giant Cup Spillway pipes with zero damage', async () => {
    const mg = await import('../morningGlorySpillway');
    const scene = new THREE.Scene();
    const dummyMat = new THREE.MeshStandardMaterial();
    const mgRefs = mg.buildMorningGlorySpillway(
      scene,
      { damConcrete: dummyMat, cleanConcrete: dummyMat, steel: dummyMat, darkSteel: dummyMat },
      []
    );
    const bedFn = () => -6;
    const coord = new FortyCreatureEcosystemCoordinator(scene, bedFn);
    const transited: Array<{ code: string; from: string; to: string }> = [];

    const vaelgor = coord.getCreatureById(1)!; // 70m Abyssal giant
    const brontis = coord.getCreatureById(10)!; // 35m Primary giant
    vaelgor.pos.set(mg.LAKE_MORNING_GLORY_CENTER_X + 4, mg.LAKE_MORNING_GLORY_CREST_Y - 2, mg.LAKE_MORNING_GLORY_CENTER_Z + 3);
    brontis.pos.set(mg.MORNING_GLORY_CENTER_X - 3, mg.MORNING_GLORY_CREST_Y - 2, mg.MORNING_GLORY_CENTER_Z + 4);

    let sawConduitState = false;
    for (let step = 0; step < 300; step++) {
      coord.update(
        makeStepInput({
          dt: 0.1,
          elapsed: 50 + step * 0.1,
          conduitTransfer: {
            enabled: true,
            lakeCupFlowM3s: 36,
            primaryCupFlowM3s: 44,
            lakeCupCenter: mgRefs.conduits[0].funnelCenter,
            primaryCupCenter: mgRefs.conduits[1].funnelCenter,
            lakeCurve: mgRefs.lakeConduitCurve,
            primaryCurve: mgRefs.primaryConduitCurve,
            onCreatureTransited: (c, from, to) => {
              transited.push({ code: c.codeName, from, to });
            },
          },
        })
      );
      if (vaelgor.behaviorState === 'CONDUIT_SUCTION_TRANSIT' || brontis.behaviorState === 'CONDUIT_SUCTION_TRANSIT') {
        sawConduitState = true;
      }
      if (vaelgor.currentZone === 'primary_reservoir' && brontis.currentZone === 'secondary_reservoir') {
        break;
      }
    }

    assert.ok(sawConduitState, 'Expected creatures inside Cup Spillway pipe suction transit');
    assert.equal(vaelgor.currentZone, 'primary_reservoir', '70m Vaelgor must emerge into Primary Reservoir');
    assert.equal(brontis.currentZone, 'secondary_reservoir', '35m Brontis must emerge into Secondary Reservoir');
    assert.ok(transited.some((t) => t.code === 'VAELGOR' && t.from === 'deep_lake' && t.to === 'primary_reservoir'));
    assert.ok(transited.some((t) => t.code === 'BRONTIS' && t.from === 'primary_reservoir' && t.to === 'secondary_reservoir'));

    const postTelem = coord.getTelemetry(98, 57, 0);
    assert.equal(postTelem.totalCount, 40, 'No creature lost or damaged during pipe transit');

    // Now test Exit -> Opening reverse suction (Secondary -> Primary, and Primary -> Deep Lake)
    const echo = coord.getCreatureById(40)!; // Secondary Reservoir creature
    const korgath = coord.getCreatureById(3)!; // Deep Lake creature placed near Lake Exit Portal in Primary Reservoir
    korgath.currentZone = 'primary_reservoir';
    korgath.portalCooldown = 0;
    korgath.pos.copy(mgRefs.conduits[0].outletPos).add(new THREE.Vector3(6, 0, 5));
    echo.currentZone = 'secondary_reservoir';
    echo.portalCooldown = 0;
    echo.pos.copy(mgRefs.conduits[1].outletPos).add(new THREE.Vector3(5, 0, 5));

    let sawReverseState = false;
    for (let step = 0; step < 300; step++) {
      coord.update(
        makeStepInput({
          dt: 0.1,
          elapsed: 120 + step * 0.1,
          conduitTransfer: {
            enabled: true,
            lakeCupFlowM3s: 36,
            primaryCupFlowM3s: 44,
            lakeCupCenter: mgRefs.conduits[0].funnelCenter,
            lakeOutletPos: mgRefs.conduits[0].outletPos,
            primaryCupCenter: mgRefs.conduits[1].funnelCenter,
            primaryOutletPos: mgRefs.conduits[1].outletPos,
            lakeCurve: mgRefs.lakeConduitCurve,
            primaryCurve: mgRefs.primaryConduitCurve,
            onCreatureTransited: (c, from, to) => {
              transited.push({ code: c.codeName, from, to });
            },
          },
        })
      );
      if (korgath.behaviorState === 'CONDUIT_REVERSE_SUCTION' || echo.behaviorState === 'CONDUIT_REVERSE_SUCTION') {
        sawReverseState = true;
      }
      if ((korgath.currentZone as string) === 'deep_lake' && (echo.currentZone as string) === 'primary_reservoir') {
        break;
      }
    }

    assert.ok(sawReverseState, 'Expected creatures to ride Exit -> Opening reverse suction');
    assert.equal(korgath.currentZone, 'deep_lake', 'Korgath (64m) must travel Exit -> Opening back to Deep Lake');
    assert.equal(echo.currentZone, 'primary_reservoir', 'Echo must travel Exit -> Opening into Primary Reservoir');

    coord.dispose();
  });
});

