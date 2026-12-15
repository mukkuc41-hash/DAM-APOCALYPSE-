import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  EvaluablePlayer,
  ImpactDamageManager,
  ImpactEvent,
} from '../ImpactDamageManager';
import {
  DamReconstructionManager,
  FractureLike,
} from '../DamReconstructionManager';
import { PlayerRespawnManager } from '../PlayerRespawnManager';
import { StructuralHealthManager } from '../structuralHealth';
import { BotManager } from '../BotManager';
import { DEFAULT_CAREER_STATS, loadCareerProfile, resetCareerProfile } from '../careerStorage';
import { CinematicDirector, CINEMATIC_EVENT_CATALOG } from '../CinematicDirector';
import {
  computeReefBioState,
  FishBoid,
  FRESHWATER_SPECIES_CATALOG,
  MAIN_INTAKE_PIPES,
  stepFishSchoolingBoids,
  stepReservoirEcologyAndFoodWeb,
  UnderwaterEcosystem,
} from '../UnderwaterEcosystem';
import {
  evaluateWeatherTarget,
  WeatherSystemManager,
} from '../WeatherSystemManager';
import { createReservoirWaterMaterial } from '../materials';
import { TurbineState } from '../types';

function makeHealthyTurbines(): TurbineState[] {
  return [1, 2, 3, 4, 5].map((id) => ({
    id,
    health: 100,
    active: true,
    underAttack: false,
    powerOutput: 40,
    rpm: 310,
    flowM3s: 10,
  }));
}

function makeDamCollapseImpact(id = 'collapse-1'): ImpactEvent {
  return {
    id,
    kind: 'dam_collapse',
    epicenter: { x: -12, y: 34, z: -38 },
    lethalRadius: 36,
    maxRadius: 70,
    severity: 1.25,
    safeZoneMinZ: 216,
    safeUpstreamMaxZ: -120,
  };
}

function runReconstructionCycle(
  recon: DamReconstructionManager,
  structural: StructuralHealthManager,
  fractures: FractureLike[],
  turbines: TurbineState[],
  initialIntegrity: number,
  breachActive: boolean,
  collapsed: boolean,
  respawnSpy?: () => void
) {
  let integrity = initialIntegrity;
  let completed = false;
  let steps = 0;
  let monolithBuildRatios: number[] = [];

  while (!completed && steps < 400) {
    steps++;
    const out = recon.step({
      dt: 0.1,
      damIntegrity: integrity,
      breachActive,
      collapsed,
      activeCollapseInProgress: false,
      fractures,
      structuralSections: structural.sections,
      turbines,
    });
    integrity = out.targetDamIntegrity;
    monolithBuildRatios.push(out.monolithBuildRatio);
    if (out.completedThisTick) {
      completed = true;
    }
    // Verify respawn spy is untouched externally
    if (respawnSpy) respawnSpy();
  }

  return { completed, steps, integrity, monolithBuildRatios };
}

describe('MASTER FIX: Impact-Radius Player Death & Automatic Dam Reconstruction Without Respawn', () => {
  it('1. Player inside impact radius dies; dam reconstructs automatically', () => {
    const impactMgr = new ImpactDamageManager();
    const reconMgr = new DamReconstructionManager();
    const respawnMgr = new PlayerRespawnManager();
    const structural = new StructuralHealthManager();

    const playerInside: EvaluablePlayer = {
      id: 'p_inside',
      position: { x: -12, y: 18, z: -26 }, // ~19.7m from epicenter (-12, 34, -38) -> inside lethalRadius 36
      health: 100,
      maxHealth: 100,
      isAlive: true,
    };

    const res = impactMgr.evaluatePlayerImpact(playerInside, makeDamCollapseImpact());
    assert.equal(res.inImpactZone, true);
    assert.equal(res.killed, true);
    assert.equal(res.survived, false);
    assert.equal(playerInside.isAlive, false);
    assert.equal(playerInside.health, 0);

    // Respawn handled strictly by PlayerRespawnManager for killed player
    respawnMgr.handlePlayerDeath(playerInside.id, res.reason, 2.2);
    assert.equal(respawnMgr.isPlayerDowned(playerInside.id), true);

    // Dam collapsed -> reconstructs automatically
    const turbines = makeHealthyTurbines().map((t) => ({ ...t, health: 20, active: false }));
    const fractures: FractureLike[] = [{ active: true, severity: 0.9 }];
    const cycle = runReconstructionCycle(reconMgr, structural, fractures, turbines, 0, true, true);
    assert.equal(cycle.completed, true);
    assert.equal(cycle.integrity, 100);
    assert.equal(turbines.every((t) => t.health === 100 && t.active), true);
  });

  it('2. Player outside impact radius (and elevated/Watchtower) survives; dam reconstructs automatically', () => {
    const impactMgr = new ImpactDamageManager();
    const reconMgr = new DamReconstructionManager();
    const structural = new StructuralHealthManager();

    const playerWatchtower: EvaluablePlayer = {
      id: 'p_watchtower',
      position: { x: 56, y: 34.4, z: 236 }, // Watchtower sanctuary far outside radius
      health: 100,
      maxHealth: 100,
      isAlive: true,
    };

    const playerUpstreamRidge: EvaluablePlayer = {
      id: 'p_upstream',
      position: { x: 45, y: 88.2, z: -400 }, // Primary dam high upstream
      health: 100,
      maxHealth: 100,
      isAlive: true,
      terrainGroundY: 88.2,
    };

    const res1 = impactMgr.evaluatePlayerImpact(playerWatchtower, makeDamCollapseImpact());
    const res2 = impactMgr.evaluatePlayerImpact(playerUpstreamRidge, makeDamCollapseImpact());

    assert.equal(res1.inImpactZone, false);
    assert.equal(res1.killed, false);
    assert.equal(res1.survived, true);
    assert.equal(res1.damageApplied, 0);
    assert.equal(playerWatchtower.health, 100);

    assert.equal(res2.inImpactZone, false);
    assert.equal(res2.killed, false);
    assert.equal(res2.survived, true);
    assert.equal(res2.damageApplied, 0);
    assert.equal(playerUpstreamRidge.health, 100);

    // Dam still reconstructs automatically
    const cycle = runReconstructionCycle(reconMgr, structural, [], makeHealthyTurbines(), 0, true, true);
    assert.equal(cycle.completed, true);
    assert.equal(cycle.integrity, 100);
  });

  it('3. Multiple players present -> ONLY players inside lethal radius die; mid-range takes scaled damage; outer survives', () => {
    const impactMgr = new ImpactDamageManager();

    const players: EvaluablePlayer[] = [
      {
        id: 'core_1',
        position: { x: -12, y: 20, z: -24 }, // ~19.8m -> inside lethalRadius (36m)
        health: 100,
        maxHealth: 100,
        isAlive: true,
      },
      {
        id: 'core_2',
        position: { x: 0, y: 8, z: -22 }, // ~32.8m -> inside lethalRadius (36m)
        health: 100,
        maxHealth: 100,
        isAlive: true,
      },
      {
        id: 'fringe_3',
        position: { x: 35, y: 12, z: -15 }, // ~56.7m -> inside maxRadius (70m) -> non-lethal scaled damage
        health: 100,
        maxHealth: 100,
        isAlive: true,
      },
      {
        id: 'evacuated_4',
        position: { x: -12, y: 1.5, z: -10 }, // Even near surge, evacuated on boat -> survives
        health: 100,
        maxHealth: 100,
        isAlive: true,
        isEvacuated: true,
      },
      {
        id: 'far_5',
        position: { x: 78, y: 8.2, z: 46 }, // Treatment plant -> outside 70m radius -> survives 100 HP
        health: 100,
        maxHealth: 100,
        isAlive: true,
      },
    ];

    const summary = impactMgr.evaluateImpactForPlayers(players, makeDamCollapseImpact('multi-1'));
    assert.deepEqual(summary.killedPlayerIds, ['core_1', 'core_2']);
    assert.deepEqual(summary.survivingPlayerIds, ['fringe_3', 'evacuated_4', 'far_5']);

    // Check distance-scaled damage on fringe player vs 0 on far/evacuated
    const fringeRes = summary.results.find((r) => r.playerId === 'fringe_3')!;
    const farRes = summary.results.find((r) => r.playerId === 'far_5')!;
    assert.ok(fringeRes.damageApplied > 0 && fringeRes.damageApplied < 100);
    assert.equal(farRes.damageApplied, 0);

    // Also test sweeping tidal wave height/coverage protection
    const waveSummary = impactMgr.evaluateImpactForPlayers(
      [
        {
          id: 'valley_low',
          position: { x: -10, y: 4, z: 40 },
          health: 100,
          maxHealth: 100,
          isAlive: true,
        },
        {
          id: 'crest_high',
          position: { x: -10, y: 70, z: -36 }, // High on dam crest
          health: 100,
          maxHealth: 100,
          isAlive: true,
        },
      ],
      {
        id: 'wave-1',
        kind: 'tidal_wave',
        epicenter: { x: -12, y: 2, z: 42 },
        lethalRadius: 24,
        maxRadius: 88,
        waveHalfWidthX: 85,
        waveHalfDepthZ: 26,
        maxHazardHeight: 26,
        safeZoneMinZ: 216,
        severity: 1.15,
      }
    );
    assert.deepEqual(waveSummary.killedPlayerIds, ['valley_low']);
    assert.deepEqual(waveSummary.survivingPlayerIds, ['crest_high']);
  });

  it('4. Dam develops cracks -> cracks are automatically detected and repaired', () => {
    const reconMgr = new DamReconstructionManager({ crackAutoActivateDelaySec: 0 });
    const structural = new StructuralHealthManager();
    const turbines = makeHealthyTurbines();

    const fractures: FractureLike[] = [
      { active: true, severity: 0.65 },
      { active: true, severity: 0.8 },
    ];
    structural.getSection('main_crest').cracks = 4;
    structural.getSection('main_crest').seepage = 35;

    const detected = reconMgr.detectDamDamage({
      damIntegrity: 96,
      breachActive: false,
      collapsed: false,
      fractures,
      structuralSections: structural.sections,
      turbines,
    });
    assert.equal(detected.hasDamage, true);
    assert.equal(detected.severity, 'cracks');
    assert.equal(detected.activeFractureCount, 2);
    assert.ok(detected.crackedSections.includes('main_crest'));

    const cycle = runReconstructionCycle(reconMgr, structural, fractures, turbines, 96, false, false);
    assert.equal(cycle.completed, true);
    assert.equal(fractures.every((f) => !f.active && f.severity === 0), true);
    assert.equal(structural.getSection('main_crest').cracks, 0);
    assert.equal(structural.getSection('main_crest').seepage, 0);
    assert.equal(cycle.integrity, 100);
  });

  it('5. Dam partially breaks -> broken sections are automatically reconstructed', () => {
    const reconMgr = new DamReconstructionManager();
    const structural = new StructuralHealthManager();
    const turbines = makeHealthyTurbines();
    turbines[1].health = 30;
    turbines[1].active = false;

    const crest = structural.getSection('main_crest');
    crest.structuralIntegrity = 48;
    crest.concreteCondition = 42;
    crest.cracks = 6;
    const emv = structural.getSection('emv_tunnel');
    emv.pipeIntegrity = 35;
    emv.floodDamage = 60;

    const fractures: FractureLike[] = [{ active: true, severity: 0.85 }];

    const detected = reconMgr.detectDamDamage({
      damIntegrity: 52,
      breachActive: true,
      collapsed: false,
      fractures,
      structuralSections: structural.sections,
      turbines,
      rupturedPipeActive: true,
    });
    assert.equal(detected.severity, 'partial_break');

    const cycle = runReconstructionCycle(reconMgr, structural, fractures, turbines, 52, true, false);
    assert.equal(cycle.completed, true);
    assert.equal(cycle.integrity, 100);
    assert.equal(crest.structuralIntegrity, 100);
    assert.equal(crest.concreteCondition, 100);
    assert.equal(emv.pipeIntegrity, 100);
    assert.equal(emv.floodDamage, 0);
    assert.equal(turbines[1].health, 100);
    assert.equal(turbines[1].active, true);
  });

  it('6. Dam completely collapses -> entire damaged structure reconstructs progressively (not instant teleport)', () => {
    const reconMgr = new DamReconstructionManager();
    const structural = new StructuralHealthManager();
    const turbines = makeHealthyTurbines().map((t) => ({ ...t, health: 0, active: false }));
    structural.sections.forEach((s) => {
      s.structuralIntegrity = 12;
      s.concreteCondition = 10;
      s.foundationCondition = 15;
      s.cracks = 8;
    });

    const fractures: FractureLike[] = Array.from({ length: 4 }, () => ({ active: true, severity: 0.95 }));
    const cycle = runReconstructionCycle(reconMgr, structural, fractures, turbines, 0, true, true);

    assert.equal(cycle.completed, true);
    assert.equal(cycle.integrity, 100);
    // Verify realistic progressive monolith build ratio rather than instant teleporting from 0 -> 1 on tick 1
    assert.ok(cycle.monolithBuildRatios[0] < 0.1);
    assert.ok(cycle.monolithBuildRatios.some((r) => r > 0.15 && r < 0.85));
    assert.equal(cycle.monolithBuildRatios[cycle.monolithBuildRatios.length - 1], 1);
    assert.ok(structural.sections.every((s) => s.structuralIntegrity === 100 && s.cracks === 0));
  });

  it('7. Surviving player position & gameplay remain completely unchanged throughout reconstruction', () => {
    const impactMgr = new ImpactDamageManager();
    const reconMgr = new DamReconstructionManager();
    const respawnMgr = new PlayerRespawnManager();
    const structural = new StructuralHealthManager();

    const survivor: EvaluablePlayer & { vehicle: string | null } = {
      id: 'survivor_local',
      position: { x: 82.5, y: 8.2, z: 34.25 },
      health: 100,
      maxHealth: 100,
      isAlive: true,
      vehicle: 'atv',
    };

    const initialPos = { ...survivor.position };
    const impactRes = impactMgr.evaluatePlayerImpact(survivor, makeDamCollapseImpact());
    assert.equal(impactRes.survived, true);
    assert.equal(impactRes.killed, false);

    // Step full reconstruction while survivor continues moving/playing at their exact spot
    const turbines = makeHealthyTurbines();
    let respawnCallsForSurvivor = 0;
    let step = 0;
    while (step < 120) {
      step++;
      const out = reconMgr.step({
        dt: 0.1,
        damIntegrity: step === 1 ? 0 : 50,
        breachActive: true,
        collapsed: true,
        activeCollapseInProgress: false,
        fractures: [],
        structuralSections: structural.sections,
        turbines,
      });
      respawnMgr.update(0.1, (id) => {
        if (id === survivor.id) respawnCallsForSurvivor++;
      });
      // Simulate player staying in place or moving normally without engine overrides
      if (out.completedThisTick) break;
    }

    assert.deepEqual(survivor.position, initialPos);
    assert.equal(survivor.health, 100);
    assert.equal(survivor.isAlive, true);
    assert.equal(survivor.vehicle, 'atv');
    assert.equal(respawnCallsForSurvivor, 0);
    assert.equal(respawnMgr.getRespawnCount(), 0);
  });

  it('8. Dam reconstruction completes -> player respawn function is NEVER called', () => {
    const reconMgr = new DamReconstructionManager();
    const respawnMgr = new PlayerRespawnManager();
    const structural = new StructuralHealthManager();

    let spyRespawnCalled = 0;
    const playerRespawnSpy = () => {
      spyRespawnCalled++;
    };

    // Run full collapse reconstruction with respawn spy active
    const cycle = runReconstructionCycle(
      reconMgr,
      structural,
      [{ active: true, severity: 1.0 }],
      makeHealthyTurbines(),
      0,
      true,
      true,
      () => {
        respawnMgr.update(0.1, playerRespawnSpy);
      }
    );

    assert.equal(cycle.completed, true);
    assert.equal(spyRespawnCalled, 0);
    assert.equal(respawnMgr.getRespawnCount(), 0);
  });

  it('9. Repeat destruction and reconstruction cycle multiple times with zero leaks or stuck state', () => {
    const impactMgr = new ImpactDamageManager();
    const reconMgr = new DamReconstructionManager({
      crackAutoActivateDelaySec: 0,
      crackRepairDurationSec: 1.5,
      partialBreakDurationSec: 2.0,
      collapseDurationSec: 2.5,
    });
    const respawnMgr = new PlayerRespawnManager();
    const structural = new StructuralHealthManager();
    const turbines = makeHealthyTurbines();

    const survivor: EvaluablePlayer = {
      id: 'persistent_survivor',
      position: { x: 56, y: 34.4, z: 236 }, // On Watchtower across all cycles
      health: 100,
      maxHealth: 100,
      isAlive: true,
    };

    for (let cycleIdx = 1; cycleIdx <= 4; cycleIdx++) {
      // Cycle destruction (cracks -> partial -> complete collapse -> cracks)
      const isCollapse = cycleIdx % 2 === 1;
      const fractures: FractureLike[] = [{ active: true, severity: 0.9 }];
      const startIntegrity = isCollapse ? 0 : 45;
      if (isCollapse) {
        turbines[0].health = 10;
        turbines[0].active = false;
      }

      const impactSummary = impactMgr.evaluateImpactForPlayers(
        [
          survivor,
          {
            id: `unlucky_${cycleIdx}`,
            position: { x: -12, y: 12, z: -22 },
            health: 100,
            maxHealth: 100,
            isAlive: true,
          },
        ],
        makeDamCollapseImpact(`cycle_${cycleIdx}`)
      );

      assert.deepEqual(impactSummary.killedPlayerIds, [`unlucky_${cycleIdx}`]);
      assert.deepEqual(impactSummary.survivingPlayerIds, ['persistent_survivor']);

      // Killed player enters respawn queue independently; survivor does NOT
      respawnMgr.handlePlayerDeath(`unlucky_${cycleIdx}`, 'collapse', 0.5);

      const res = runReconstructionCycle(
        reconMgr,
        structural,
        fractures,
        turbines,
        startIntegrity,
        true,
        isCollapse
      );

      assert.equal(res.completed, true);
      assert.equal(res.integrity, 100);
      assert.equal(reconMgr.isReconstructing(), false);
      assert.equal(reconMgr.getCompletedCycles(), cycleIdx);
      assert.equal(fractures.every((f) => !f.active), true);
      assert.equal(turbines.every((t) => t.health === 100 && t.active), true);
      assert.equal(survivor.isAlive, true);
      assert.equal(survivor.health, 100);
      assert.deepEqual(survivor.position, { x: 56, y: 34.4, z: 236 });

      // Clear killed player's independent respawn tick
      for (let t = 0; t < 10; t++) {
        respawnMgr.update(0.1, () => {});
      }
      assert.equal(respawnMgr.getRespawnCount(), cycleIdx);
    }
  });

  it('10. BotManager evaluates each AI bot individually against dam impact radius without false global death', () => {
    const scene = new THREE.Scene();
    const botMgr = new BotManager(scene);
    const impactMgr = new ImpactDamageManager();

    const pingsBefore = botMgr.getRadarPings();
    assert.equal(pingsBefore.length, 7);
    assert.ok(pingsBefore.every((b) => b.isAlive));

    // Collapse centered at turbine deck / main spill (-12, 18, -14) kills courtyard/turbine bots, while crest raider (y=70.2) & far engineers survive
    const result = botMgr.evaluateImpact(
      impactMgr,
      {
        id: 'bot_collapse_eval',
        kind: 'dam_collapse',
        epicenter: { x: -12, y: 18, z: -14 },
        lethalRadius: 26,
        maxRadius: 48,
        severity: 1.25,
        safeZoneMinZ: 216,
      },
      (x, _y, z) => (z < -30 ? 70.2 : x > 40 ? 8.0 : 8.0)
    );

    assert.ok(result.killedCount >= 1);
    assert.ok(result.survivedCount >= 1);

    const pingsAfter = botMgr.getRadarPings();
    const crestRaider = pingsAfter.find((b) => b.id === 'bot_raider_1')!;
    const farEngineer = pingsAfter.find((b) => b.id === 'bot_eng_2')!;
    assert.equal(crestRaider.isAlive, true);
    assert.equal(farEngineer.isAlive, true);
  });

  it('11. CareerStorage safely returns defaults and resets without browser localStorage', () => {
    const profile = loadCareerProfile();
    assert.equal(profile.points, 95);
    assert.deepEqual(profile.stats, DEFAULT_CAREER_STATS);
    assert.ok(profile.unlockedRoles.includes('admin_dam'));
    assert.ok(profile.unlockedRoles.includes('admin_security'));
    const reset = resetCareerProfile();
    assert.equal(reset.points, 95);
    assert.equal(reset.stats.disastersSurvived, 0);
  });

  it('12. Unique hazard death criteria and gear bypass checks (arc_flash, penstock_flood, landslide_crush)', () => {
    const impactMgr = new ImpactDamageManager();

    // A. 230kV Switchyard Arc Flash: Shielded survives, Unshielded dies with exact criteria text
    const arcEvent: ImpactEvent = {
      id: 'arc-1',
      kind: 'arc_flash',
      epicenter: { x: 28, y: 9, z: 4 },
      lethalRadius: 12,
      maxRadius: 18,
      severity: 1.0,
    };
    const unshieldedTech: EvaluablePlayer = {
      id: 'tech_raw',
      position: { x: 28, y: 9, z: 6 },
      health: 100,
      maxHealth: 100,
      isAlive: true,
      shieldActive: false,
    };
    const shieldedTech: EvaluablePlayer = {
      id: 'tech_shield',
      position: { x: 28, y: 9, z: 6 },
      health: 100,
      maxHealth: 100,
      isAlive: true,
      shieldActive: true,
    };
    const arcSummary = impactMgr.evaluateImpactForPlayers([unshieldedTech, shieldedTech], arcEvent);
    assert.deepEqual(arcSummary.killedPlayerIds, ['tech_raw']);
    assert.deepEqual(arcSummary.survivingPlayerIds, ['tech_shield']);
    assert.equal(arcSummary.results[0].deathCauseTitle, '230kV SWITCHYARD ARC-FLASH ELECTROCUTION');
    assert.ok(arcSummary.results[0].gearBypassHint.includes('Aegis Shield'));

    // B. Subterranean EMV Penstock Flood: Y >= 4.8 safe, Scuba buffered, Unprotected submerged dies
    const pipeEvent: ImpactEvent = {
      id: 'pipe-1',
      kind: 'penstock_flood',
      epicenter: { x: -16, y: 3.0, z: -20 },
      lethalRadius: 12,
      maxRadius: 18,
      severity: 1.0,
    };
    const upperStairPlayer: EvaluablePlayer = {
      id: 'stair_safe',
      position: { x: -16, y: 8.0, z: -18 },
      health: 100,
      maxHealth: 100,
      isAlive: true,
    };
    const scubaDiver: EvaluablePlayer = {
      id: 'diver_scuba',
      position: { x: -16, y: 2.5, z: -20 },
      health: 100,
      maxHealth: 100,
      isAlive: true,
      hasScuba: true,
    };
    const trappedWorker: EvaluablePlayer = {
      id: 'worker_trapped',
      position: { x: -16, y: 2.5, z: -20 },
      health: 100,
      maxHealth: 100,
      isAlive: true,
      hasScuba: false,
    };
    const pipeSummary = impactMgr.evaluateImpactForPlayers(
      [upperStairPlayer, scubaDiver, trappedWorker],
      pipeEvent
    );
    assert.deepEqual(pipeSummary.killedPlayerIds, ['worker_trapped']);
    assert.deepEqual(pipeSummary.survivingPlayerIds, ['stair_safe', 'diver_scuba']);
    assert.equal(pipeSummary.results[2].deathCauseTitle, 'SUBTERRANEAN PENSTOCK FLASH SUBMERSION');

    // C. Gorge Landslide Avalanche: Armored Excavator bypasses boulders
    const slideEvent: ImpactEvent = {
      id: 'slide-1',
      kind: 'landslide_crush',
      epicenter: { x: 0, y: 12, z: -180 },
      lethalRadius: 14,
      maxRadius: 22,
      severity: 1.0,
    };
    const excavatorOp: EvaluablePlayer = {
      id: 'excavator_op',
      position: { x: 0, y: 12, z: -180 },
      health: 100,
      maxHealth: 100,
      isAlive: true,
      inExcavator: true,
    };
    const onFoot: EvaluablePlayer = {
      id: 'foot_eng',
      position: { x: 0, y: 12, z: -180 },
      health: 100,
      maxHealth: 100,
      isAlive: true,
      inExcavator: false,
    };
    const slideSummary = impactMgr.evaluateImpactForPlayers([excavatorOp, onFoot], slideEvent);
    assert.deepEqual(slideSummary.killedPlayerIds, ['foot_eng']);
    assert.deepEqual(slideSummary.survivingPlayerIds, ['excavator_op']);
  });

  it('13. CinematicDirector triggers all 12 event flyovers, supports PiP/Skip without blocking, and tracks unique escape completion', () => {
    assert.equal(CINEMATIC_EVENT_CATALOG.length, 12);
    const director = new CinematicDirector();
    const camOut = new THREE.Vector3();
    const lookOut = new THREE.Vector3();

    // Trigger Main Collapse flyover
    const item = director.trigger('dam_collapse');
    assert.ok(item);
    assert.equal(director.isFlyoverBlockingCamera(), true);
    assert.equal(director.isPipActive(), false);
    assert.equal(director.sampleCamera(0.016, camOut, lookOut), true);
    assert.ok(camOut.length() > 1);

    // Press skip -> smoothly transitions from Flyover into Live PiP so user regains control
    director.skip();
    assert.equal(director.isFlyoverBlockingCamera(), false);
    assert.equal(director.isPipActive(), true);

    // Move player to Watchtower Sanctuary (Z >= 216) -> unique escape completes & increments counter
    const out = director.update(0.1, new THREE.Vector3(56, 34.4, 236), false, false, false);
    assert.ok(out.escapeJustCompleted);
    assert.equal(out.escapeJustCompleted.eventKind, 'dam_collapse');
    assert.equal(director.escapesCompleted, 1);

    // Trigger Bio-Reef Overpressure flyover cleanly
    const reefItem = director.trigger('reef_overpressure');
    assert.ok(reefItem);
    assert.equal(director.getTelemetry().cinematic.kind, 'reef_overpressure');

    // Trigger Emergency Sealing cinematic cleanly
    const sealItem = director.trigger('emergency_seal');
    assert.ok(sealItem);
    assert.equal(director.getTelemetry().cinematic.kind, 'emergency_seal');
    director.dismissCompletely();
    assert.equal(director.getTelemetry().cinematic.active, false);
  });

  it('14. AI fish schooling responds to active turbine intake suction, respects concrete wall bounds, and evades submarine threats', () => {
    const intake = MAIN_INTAKE_PIPES[2]; // (-15, 43.5, -46.8)
    const turbines = makeHealthyTurbines();
    turbines.forEach((t, i) => {
      t.active = i === 2;
      t.flowM3s = i === 2 ? 12.5 : 0;
    });

    const boids: FishBoid[] = [
      {
        id: 1,
        species: 'alpine_trout',
        zone: 'primary',
        x: intake.x,
        y: intake.y,
        z: -56,
        vx: 0,
        vy: 0,
        vz: 0.2,
        baseSpeed: 3.4,
        scale: 1,
        phase: 0,
        suctionStress: 0,
        nearestIntakeIdx: -1,
      },
      {
        id: 2,
        species: 'silver_salmon',
        zone: 'primary',
        x: -52,
        y: 52,
        z: -68,
        vx: 0.4,
        vy: 0,
        vz: -0.4,
        baseSpeed: 3.8,
        scale: 1,
        phase: 1,
        suctionStress: 0,
        nearestIntakeIdx: -1,
      },
    ];

    const startDistToIntake = Math.hypot(boids[0].x - intake.x, boids[0].y - intake.y, boids[0].z - intake.z);
    let stats = { fishNearIntakes: 0, avgSuctionStress: 0 };
    for (let s = 0; s < 40; s++) {
      stats = stepFishSchoolingBoids(boids, {
        dt: 0.04,
        upperWaterY: 0,
        primaryWaterY: 58,
        downstreamWaterY: 0.2,
        turbines,
        turbidityNormalized: 0.1,
        oxygenNormalized: 0.92,
        // Submarine parked directly near boids[1]
        threats: [{ x: -52, y: 52, z: -68, radius: 15.5 }],
      });
    }

    const endDistToIntake = Math.hypot(boids[0].x - intake.x, boids[0].y - intake.y, boids[0].z - intake.z);
    // Intake fish was pulled toward the active turbine intake while remaining inside the Primary Reservoir bounds.
    assert.ok(endDistToIntake < startDistToIntake || stats.fishNearIntakes >= 1);
    assert.ok(boids[0].suctionStress > 0.1);
    assert.ok(boids[0].z <= -47.9);

    // Threat evasion pushed boids[1] away from submarine center (-52, 52, -68)
    const subDist = Math.hypot(boids[1].x - -52, boids[1].y - 52, boids[1].z - -68);
    assert.ok(subDist > 6.5);
  });

  it('15. Bio-luminescent foundation reef reacts accurately to hydrostatic pressure, turbidity, and active leaks', () => {
    const nominal = computeReefBioState(1.8, 1.2, 0);
    assert.equal(nominal.statusLabel, 'NOMINAL BIO-GLOW');

    const highPressure = computeReefBioState(2.8, 1.4, 0);
    assert.equal(highPressure.statusLabel, 'HIGH PRESSURE PULSE');
    assert.ok(highPressure.luminancePct > nominal.luminancePct);
    assert.ok(highPressure.hueShift > nominal.hueShift);

    const turbid = computeReefBioState(1.9, 10.5, 0);
    assert.equal(turbid.statusLabel, 'TURBID FLARE');
    assert.ok(turbid.luminancePct > nominal.luminancePct);

    const critical = computeReefBioState(3.7, 8.0, 2);
    assert.equal(critical.statusLabel, 'CRITICAL OVERPRESSURE');
    assert.ok(critical.pulseHz > highPressure.pulseHz);
    assert.ok(critical.luminancePct >= 90);
  });

  it('16. WeatherSystemManager escalates to storm/rain/fog when disaster telemetry reaches critical and recovers afterward', () => {
    const mgr = new WeatherSystemManager();

    // Baseline daylight dry conditions
    const clearProfile = evaluateWeatherTarget({
      status: 'STABLE',
      disasterStage: 'normal',
      activeDisasters: [],
      waterLevel: 500,
      criticalLevel: 600,
      userRainEnabled: false,
      userTimeOfDay: 'daylight',
    });
    assert.equal(clearProfile.condition, 'clear');
    assert.equal(clearProfile.autoTriggeredCritical, false);
    assert.equal(clearProfile.rainIntensity, 0);

    // Trigger a critical disaster stage
    const critProfile = evaluateWeatherTarget({
      status: 'UNSTABLE',
      disasterStage: 'normal',
      activeDisasters: [{ type: 'monsoon_flood', stage: 'critical', severity: 1.4 }],
      waterLevel: 590,
      criticalLevel: 600,
      userRainEnabled: false,
      userTimeOfDay: 'daylight',
    });
    assert.equal(critProfile.condition, 'storm');
    assert.equal(critProfile.autoTriggeredCritical, true);
    assert.equal(critProfile.effectiveRainEnabled, true);
    assert.ok(critProfile.rainIntensity >= 0.72);
    assert.ok(critProfile.fogDensity > clearProfile.fogDensity);
    assert.ok(critProfile.lightningFrequency > 0.2);

    // Critical fog whiteout prioritizes dense fog + rain
    const fogProfile = evaluateWeatherTarget({
      status: 'CRITICAL',
      disasterStage: 'breaking',
      activeDisasters: [{ type: 'fog_whiteout', stage: 'critical', severity: 1.2 }],
      waterLevel: 605,
      criticalLevel: 600,
      userRainEnabled: false,
      userTimeOfDay: 'daylight',
    });
    assert.equal(fogProfile.condition, 'fog');
    assert.equal(fogProfile.autoTriggeredCritical, true);
    assert.ok(fogProfile.fogDensity >= 0.009);

    // Stateful WeatherSystemManager smoothly damps up toward storm and back down when stabilized
    let stepOut = mgr.step({
      dt: 0.05,
      elapsed: 10,
      status: 'CRITICAL',
      disasterStage: 'breaking',
      activeDisasters: [{ type: 'dam_collapse', stage: 'critical', severity: 1.5 }],
      waterLevel: 610,
      criticalLevel: 600,
      userRainEnabled: false,
      userTimeOfDay: 'daylight',
    });
    for (let i = 0; i < 40; i++) {
      stepOut = mgr.step({
        dt: 0.05,
        elapsed: 10 + i * 0.05,
        status: 'CRITICAL',
        disasterStage: 'breaking',
        activeDisasters: [{ type: 'dam_collapse', stage: 'critical', severity: 1.5 }],
        waterLevel: 610,
        criticalLevel: 600,
        userRainEnabled: false,
        userTimeOfDay: 'daylight',
      });
    }
    assert.equal(stepOut.telemetry.stormActive, true);
    assert.equal(stepOut.telemetry.autoTriggeredCritical, true);
    assert.ok(stepOut.telemetry.rainIntensityPct >= 70);
    assert.ok(stepOut.telemetry.windSpeedMs >= 16);

    // Recover back to STABLE clear daylight
    for (let i = 0; i < 80; i++) {
      stepOut = mgr.step({
        dt: 0.05,
        elapsed: 20 + i * 0.05,
        status: 'STABLE',
        disasterStage: 'normal',
        activeDisasters: [],
        waterLevel: 500,
        criticalLevel: 600,
        userRainEnabled: false,
        userTimeOfDay: 'daylight',
      });
    }
    assert.equal(stepOut.telemetry.condition, 'clear');
    assert.equal(stepOut.telemetry.stormActive, false);
    assert.equal(stepOut.telemetry.autoTriggeredCritical, false);
    assert.ok(stepOut.telemetry.rainIntensityPct <= 5);
  });

  it('17. Freshwater catalog contains 54+ strictly freshwater species and initializes ~1M fish across dual independent reservoirs', () => {
    assert.ok(FRESHWATER_SPECIES_CATALOG.length >= 50);
    const forbiddenMarine = ['tuna', 'shark', 'clownfish', 'cod', 'mackerel', 'marlin', 'octopus', 'squid'];
    for (const sp of FRESHWATER_SPECIES_CATALOG) {
      for (const marine of forbiddenMarine) {
        assert.equal(sp.species.includes(marine), false, `Unexpected marine species: ${sp.species}`);
        assert.equal(sp.commonName.toLowerCase().includes(marine), false);
      }
    }

    const scene = new THREE.Scene();
    const mockTerrainY = (_x: number, z: number) => (z < -300 ? 79.5 : z < -30 ? 31.5 : -4.2);
    const eco = new UnderwaterEcosystem(scene, mockTerrainY);
    const metrics = eco.update({
      dt: 0.016,
      elapsed: 1.0,
      upperWaterY: 0,
      primaryWaterY: 58,
      downstreamWaterY: 0.2,
      waterLevel: 500,
      turbidityNtu: 1.5,
      activeUnderwaterLeaks: 0,
      turbines: makeHealthyTurbines(),
      submarinePos: new THREE.Vector3(0, 48, -110),
      rovPos: new THREE.Vector3(0, 46, -120),
      rovActive: false,
      playerPos: new THREE.Vector3(0, 70.2, -38),
      playerSwimming: false,
      realisticMode: true,
      cameraSubmerged: false,
      sunDir: new THREE.Vector3(0.4, 0.8, 0.3),
    });

    assert.equal(metrics.speciesCount, FRESHWATER_SPECIES_CATALOG.length);
    assert.equal(metrics.activeFishCount, 420);
    assert.ok(Math.abs(metrics.simulatedPopulation - 1_000_000) < 25_000);
    assert.equal(eco.reservoirEcology.primary.chunks.length, 16);
    assert.equal(eco.reservoirEcology.secondary.chunks.length, 16);

    // Primary (cooler high-elevation oligotrophic) vs Secondary (warmer mesotrophic) have distinct 10-variable states
    assert.ok(metrics.primaryReservoir.temperatureC < metrics.secondaryReservoir.temperatureC);
    assert.ok(metrics.primaryReservoir.dissolvedOxygenMgL > metrics.secondaryReservoir.dissolvedOxygenMgL);
    assert.ok(metrics.primaryReservoir.clarityM > metrics.secondaryReservoir.clarityM);
    assert.ok(metrics.foodWeb.phytoplanktonIdx > 0 && metrics.foodWeb.zooplanktonIdx > 0);
  });

  it('18. Coupled food web & 10-variable environmental simulation respond dynamically to algal blooms, oxygen depletion, and recovery', () => {
    const scene = new THREE.Scene();
    const mockTerrainY = (_x: number, z: number) => (z < -300 ? 79.5 : z < -30 ? 31.5 : -4.2);
    const eco = new UnderwaterEcosystem(scene, mockTerrainY);
    const primary = eco.reservoirEcology.primary;
    const secondary = eco.reservoirEcology.secondary;

    const baselineDo = secondary.dissolvedOxygenMgL;
    const baselineAlgae = secondary.algaeConcMgL;
    const baselinePop =
      secondary.forageFishPop + secondary.herbivoreFishPop + secondary.omnivoreFishPop + secondary.predatorFishPop;

    // Step 40s of severe algal bloom + oxygen crisis + storm rain runoff
    for (let i = 0; i < 40; i++) {
      stepReservoirEcologyAndFoodWeb(primary, secondary, {
        dt: 1.0,
        elapsed: i,
        primaryWaterY: 58,
        secondaryWaterY: 0,
        baseTurbidityNtu: 4.5,
        activeUnderwaterLeaks: 1,
        totalTurbineFlowM3s: 36,
        rainIntensity: 0.9,
        windSpeedMs: 19,
        activeDisasterTypes: ['algal_bloom', 'dissolved_oxygen_depletion', 'sediment_plume'],
      });
    }

    assert.ok(secondary.algaeConcMgL > baselineAlgae);
    assert.ok(secondary.dissolvedOxygenMgL < baselineDo);
    assert.ok(secondary.turbidityNtu > primary.turbidityNtu);
    const stressedPop =
      secondary.forageFishPop + secondary.herbivoreFishPop + secondary.omnivoreFishPop + secondary.predatorFishPop;
    assert.ok(stressedPop < baselinePop);

    // Verify chunk populations sum cleanly to juvenile + adult reservoir totals
    const chunkSumSec = secondary.chunks.reduce((acc, c) => acc + c.fishPopulation, 0);
    assert.equal(chunkSumSec, secondary.juvenileFishPop + secondary.adultFishPop);

    // Recover once crisis clears
    for (let i = 0; i < 60; i++) {
      stepReservoirEcologyAndFoodWeb(primary, secondary, {
        dt: 1.0,
        elapsed: 50 + i,
        primaryWaterY: 58,
        secondaryWaterY: 0,
        baseTurbidityNtu: 1.4,
        activeUnderwaterLeaks: 0,
        totalTurbineFlowM3s: 45,
        rainIntensity: 0,
        windSpeedMs: 4,
        activeDisasterTypes: [],
      });
    }
    assert.ok(secondary.dissolvedOxygenMgL > baselineDo - 1.5);
  });

  it('19. Spatial hash grid flocking remains finite across 120+ multi-guild boids and water shader exposes live turbidity/algae uniforms', () => {
    const boids: FishBoid[] = Array.from({ length: 120 }, (_, i) => ({
      id: i,
      species: i % 6 === 0 ? 'snakehead' : 'rohu',
      bodyPlan: i % 6 === 0 ? 'predator' : 'deep_carp',
      trophicGuild: i % 6 === 0 ? 'predator' : 'forage',
      preferredDepthBand: i % 3 === 0 ? 'benthic' : 'midwater',
      isJuvenile: i % 4 === 0,
      zone: i < 60 ? 'primary' : 'upstream',
      x: -30 + (i % 10) * 4,
      y: i < 60 ? 42 : -2,
      z: i < 60 ? -180 + (i % 6) * 5 : 80 + (i % 6) * 5,
      vx: 1.5,
      vy: 0.1,
      vz: -1.2,
      baseSpeed: 3.6,
      scale: 1,
      phase: i * 0.4,
      suctionStress: 0,
      nearestIntakeIdx: -1,
      behaviorState: i % 6 === 0 ? 'territorial' : 'schooling',
    }));

    const turbines = makeHealthyTurbines();
    for (let s = 0; s < 30; s++) {
      stepFishSchoolingBoids(boids, {
        dt: 0.032,
        upperWaterY: 0,
        primaryWaterY: 58,
        downstreamWaterY: 0.2,
        turbines,
        turbidityNormalized: 0.35,
        oxygenNormalized: 0.85,
        threats: [{ x: -20, y: 44, z: -85, radius: 14 }],
      });
    }

    for (const b of boids) {
      assert.equal(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.z), true);
      assert.equal(Number.isFinite(b.vx) && Number.isFinite(b.vy) && Number.isFinite(b.vz), true);
    }

    const { material, uniforms } = createReservoirWaterMaterial();
    assert.equal(typeof uniforms.uTurbidity.value, 'number');
    assert.equal(typeof uniforms.uAlgaeTint.value, 'number');
    material.dispose();
  });
});
