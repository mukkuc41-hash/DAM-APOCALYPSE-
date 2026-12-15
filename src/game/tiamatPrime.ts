import * as THREE from 'three';
import { DEEP_LAKE_BOUNDS } from './deepLakeExpansion';
import type { AquaticCreatureInstance } from './aquaticCreatureManagers';
import type { TiamatBehaviorState, TiamatPrimeTelemetry } from './types';

export const TIAMAT_EXCLUSION_LORE_M = 150;
// 1 world meter behind Primary Dam spans ~2.7m of abyssal gorge scale (240m lore length ~ 88m 3D hero rig)
export const TIAMAT_WORLD_TO_LORE_SCALE = 2.72;
export const TIAMAT_EXCLUSION_WORLD_RADIUS = TIAMAT_EXCLUSION_LORE_M / TIAMAT_WORLD_TO_LORE_SCALE; // ~55.1 world units

export type TiamatZoneId = 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir';

export interface TiamatConduitTransferConfig {
  enabled: boolean;
  lakeCupFlowM3s: number;
  primaryCupFlowM3s: number;
  lakeCupCenter: THREE.Vector3;
  lakeOutletPos: THREE.Vector3;
  lakeCurve: THREE.Curve<THREE.Vector3>;
  primaryCupCenter: THREE.Vector3;
  primaryOutletPos: THREE.Vector3;
  primaryCurve: THREE.Curve<THREE.Vector3>;
  onTiamatTransited?: (fromZone: TiamatZoneId, toZone: TiamatZoneId, direction: 1 | -1) => void;
}

export interface TiamatConduitTransit {
  conduit: 'lake_to_primary' | 'primary_to_secondary';
  direction: 1 | -1;
  fromZone: TiamatZoneId;
  toZone: TiamatZoneId;
  progress: number;
}

export interface TiamatSimStepInput {
  dt: number;
  elapsed: number;
  deepLakeWaterY: number;
  primaryWaterY?: number;
  secondaryWaterY?: number;
  primaryTurbinesActive: boolean[];
  primaryTurbineTotalFlowM3s: number;
  probePos: { x: number; y: number; z: number };
  probeInDeepLake: boolean;
  visionModeActive: boolean;
  acousticTestBoost?: boolean;
  conduitTransfer?: TiamatConduitTransferConfig;
  chernobog?: {
    awakened: boolean;
    zone: TiamatZoneId;
    pos: { x: number; y: number; z: number };
  };
}

export interface TiamatSimResult {
  behaviorState: TiamatBehaviorState;
  heartRateBpm: number;
  seismicPulseHz: number;
  pulseActive: boolean;
  turbineIrritationPct: number;
  exclusionBreached: boolean;
  exclusionDistanceLoreM: number;
  intakeStrikeDelta: number;
  displacementWaveCm: number;
  shaderDistortion: number;
  activeAlert: string | null;
}

export interface TiamatStateSnapshot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  behaviorState: TiamatBehaviorState;
  currentZone: TiamatZoneId;
  conduitTransit: TiamatConduitTransit | null;
  portalCooldown: number;
  heartRateBpm: number;
  seismicPulseHz: number;
  turbineIrritationPct: number;
  prevTurbineMask: string;
  switchSpikeEnergy: number;
  patrolTimer: number;
  pulseTimer: number;
  strikeCooldown: number;
  agitation: number;
}

export function createInitialTiamatState(): TiamatStateSnapshot {
  return {
    x: -12,
    y: 22,
    z: -542,
    yaw: 0.15,
    behaviorState: 'ABYSSAL_DORMANCY',
    currentZone: 'deep_lake',
    conduitTransit: null,
    portalCooldown: 0,
    heartRateBpm: 0.25,
    seismicPulseHz: 4.4,
    turbineIrritationPct: 8,
    prevTurbineMask: '11111',
    switchSpikeEnergy: 0,
    patrolTimer: 0,
    pulseTimer: 0,
    strikeCooldown: 0,
    agitation: 0.08,
  };
}

const _tiamatTransitPt = new THREE.Vector3();
const _tiamatTransitTan = new THREE.Vector3();

/**
 * Pure simulation kernel for Tiamat-Prime (unit-testable in Node without WebGL).
 * Tracks Primary Turbine PT-1..PT-5 modulation irritation, 150m submersible exclusion zone,
 * 4-9 Hz infrasound pulse cycles, and displacement waves.
 */
export function stepTiamatSimulation(
  state: TiamatStateSnapshot,
  input: TiamatSimStepInput,
  bedHeightFn: (x: number, z: number) => number
): TiamatSimResult {
  const dt = Math.min(Math.max(input.dt, 0.001), 0.1);

  // Detect Primary Dam PT-1..PT-5 rapid switching modulation
  const mask = input.primaryTurbinesActive.map((a) => (a ? '1' : '0')).join('');
  if (mask !== state.prevTurbineMask) {
    let diffCount = 0;
    for (let i = 0; i < Math.max(mask.length, state.prevTurbineMask.length); i++) {
      if (mask[i] !== state.prevTurbineMask[i]) diffCount++;
    }
    state.switchSpikeEnergy = Math.min(100, state.switchSpikeEnergy + diffCount * 22);
    state.prevTurbineMask = mask;
  } else {
    state.switchSpikeEnergy = Math.max(0, state.switchSpikeEnergy - dt * 5.2);
  }

  if (input.acousticTestBoost) {
    state.switchSpikeEnergy = Math.min(100, state.switchSpikeEnergy + 45);
  }

  const activeTurbineCount = input.primaryTurbinesActive.filter(Boolean).length;
  const acousticResonanceLoad =
    activeTurbineCount >= 4 && input.primaryTurbineTotalFlowM3s > 110 ? (activeTurbineCount - 3) * 4.5 : 0;

  const targetIrritation = THREE.MathUtils.clamp(
    state.switchSpikeEnergy * 0.92 + acousticResonanceLoad * 2.4,
    4,
    100
  );
  state.turbineIrritationPct = THREE.MathUtils.damp(
    state.turbineIrritationPct,
    targetIrritation,
    targetIrritation > state.turbineIrritationPct ? 3.2 : 0.45,
    dt
  );

  // Distance to active submersible / ROV / diver
  const dxP = input.probePos.x - state.x;
  const dyP = input.probePos.y - state.y;
  const dzP = input.probePos.z - state.z;
  const worldDist = Math.hypot(dxP, dyP, dzP);
  const loreDist = Math.round(worldDist * TIAMAT_WORLD_TO_LORE_SCALE);
  const exclusionBreached = input.probeInDeepLake && loreDist <= TIAMAT_EXCLUSION_LORE_M;

  state.patrolTimer += dt;
  state.pulseTimer = Math.max(0, state.pulseTimer - dt);
  state.strikeCooldown = Math.max(0, state.strikeCooldown - dt);
  state.portalCooldown = Math.max(0, state.portalCooldown - dt);

  let targetX = -12;
  let targetY = 20;
  let targetZ = -542;
  let moveSpeed = 1.4;
  let intakeStrikeDelta = 0;
  let activeAlert: string | null = null;
  let inConduitNow = false;

  // ── Colossal Morning Glory Bidirectional Suction & Transit (Opening <-> Exit) ──
  const cfg = input.conduitTransfer;
  if (cfg?.enabled) {
    if (state.conduitTransit) {
      inConduitNow = true;
      const tr = state.conduitTransit;
      const isLakePipe = tr.conduit === 'lake_to_primary';
      const curve = isLakePipe ? cfg.lakeCurve : cfg.primaryCurve;
      const flowM3s = isLakePipe ? cfg.lakeCupFlowM3s : cfg.primaryCupFlowM3s;
      const progressRate = (0.145 + Math.min(0.18, flowM3s * 0.0022)) * tr.direction;
      tr.progress += progressRate * dt;

      if (tr.progress >= 1.0 || tr.progress <= 0.0) {
        const endT = tr.direction === 1 ? 1.0 : 0.0;
        curve.getPointAt(endT, _tiamatTransitPt);
        curve.getTangentAt(endT, _tiamatTransitTan);
        if (tr.direction === -1) _tiamatTransitTan.negate();

        if (tr.direction === 1) {
          const outlet = isLakePipe ? cfg.lakeOutletPos : cfg.primaryOutletPos;
          state.x = outlet.x + 14.0;
          state.y = outlet.y - 1.5;
          state.z = outlet.z + 10.0;
        } else {
          const cupCenter = isLakePipe ? cfg.lakeCupCenter : cfg.primaryCupCenter;
          state.x = cupCenter.x + 28.0;
          state.y = cupCenter.y - 5.0;
          state.z = cupCenter.z - 18.0;
        }
        state.yaw = Math.atan2(_tiamatTransitTan.x, _tiamatTransitTan.z);
        state.currentZone = tr.toZone;
        state.conduitTransit = null;
        state.portalCooldown = 10.0;
        state.behaviorState = 'FEEDING_VORTEX';
        activeAlert = `TIAMAT-PRIME TRANSITED CUP SPILLWAY (${tr.direction === 1 ? 'OPENING → EXIT' : 'EXIT → OPENING'}) → ${tr.toZone.replace('_', ' ').toUpperCase()}`;
        cfg.onTiamatTransited?.(tr.fromZone, tr.toZone, tr.direction);
      } else {
        const p = THREE.MathUtils.clamp(tr.progress, 0.0, 1.0);
        curve.getPointAt(p, _tiamatTransitPt);
        curve.getTangentAt(p, _tiamatTransitTan);
        if (tr.direction === -1) _tiamatTransitTan.negate();
        state.x = _tiamatTransitPt.x;
        state.y = _tiamatTransitPt.y;
        state.z = _tiamatTransitPt.z;
        state.yaw = Math.atan2(_tiamatTransitTan.x, _tiamatTransitTan.z);
        state.behaviorState = tr.direction === 1 ? 'CONDUIT_SUCTION_TRANSIT' : 'CONDUIT_REVERSE_SUCTION';
        moveSpeed = 16.0;
        activeAlert = `240M SOVEREIGN INSIDE 29M CONDUIT (${tr.direction === 1 ? 'OPENING → EXIT' : 'EXIT → OPENING'})`;
      }
    } else if (state.portalCooldown <= 0) {
      if (state.currentZone === 'deep_lake') {
        const dx = cfg.lakeCupCenter.x - state.x;
        const dz = cfg.lakeCupCenter.z - state.z;
        const distH = Math.hypot(dx, dz);
        const suctionR = 72.0;
        if (distH < suctionR) {
          const pull = (1.0 - distH / suctionR) * (8.5 + Math.min(12.0, cfg.lakeCupFlowM3s * 0.18));
          if (distH > 0.5) {
            state.x += (dx / distH) * pull * dt;
            state.z += (dz / distH) * pull * dt;
          }
          state.y = THREE.MathUtils.damp(state.y, cfg.lakeCupCenter.y - 3.0, 2.5, dt);
          if (distH < 24.0 && state.y >= cfg.lakeCupCenter.y - 30.0) {
            state.conduitTransit = {
              conduit: 'lake_to_primary',
              direction: 1,
              fromZone: 'deep_lake',
              toZone: 'primary_reservoir',
              progress: 0.015,
            };
            state.behaviorState = 'CONDUIT_SUCTION_TRANSIT';
            inConduitNow = true;
          }
        }
      } else if (state.currentZone === 'primary_reservoir') {
        // Reverse Suction at Lake Exit Portal (Primary -> Deep Lake)
        const dxOut = cfg.lakeOutletPos.x - state.x;
        const dyOut = cfg.lakeOutletPos.y - state.y;
        const dzOut = cfg.lakeOutletPos.z - state.z;
        const distOut = Math.hypot(dxOut, dyOut, dzOut);
        if (distOut < 64.0) {
          const pull = (1.0 - distOut / 64.0) * (8.5 + Math.min(11.0, cfg.lakeCupFlowM3s * 0.16));
          if (distOut > 0.5) {
            state.x += (dxOut / distOut) * pull * dt;
            state.y += (dyOut / distOut) * pull * dt;
            state.z += (dzOut / distOut) * pull * dt;
          }
          if (distOut < 18.0) {
            state.conduitTransit = {
              conduit: 'lake_to_primary',
              direction: -1,
              fromZone: 'primary_reservoir',
              toZone: 'deep_lake',
              progress: 0.985,
            };
            state.behaviorState = 'CONDUIT_REVERSE_SUCTION';
            inConduitNow = true;
          }
        }
        // Forward Suction at Primary Cup Opening (Primary -> Secondary)
        if (!inConduitNow) {
          const dxCup = cfg.primaryCupCenter.x - state.x;
          const dzCup = cfg.primaryCupCenter.z - state.z;
          const distCup = Math.hypot(dxCup, dzCup);
          if (distCup < 72.0) {
            const pull = (1.0 - distCup / 72.0) * (8.5 + Math.min(12.0, cfg.primaryCupFlowM3s * 0.18));
            if (distCup > 0.5) {
              state.x += (dxCup / distCup) * pull * dt;
              state.z += (dzCup / distCup) * pull * dt;
            }
            state.y = THREE.MathUtils.damp(state.y, cfg.primaryCupCenter.y - 3.0, 2.5, dt);
            if (distCup < 24.0 && state.y >= cfg.primaryCupCenter.y - 28.0) {
              state.conduitTransit = {
                conduit: 'primary_to_secondary',
                direction: 1,
                fromZone: 'primary_reservoir',
                toZone: 'secondary_reservoir',
                progress: 0.015,
              };
              state.behaviorState = 'CONDUIT_SUCTION_TRANSIT';
              inConduitNow = true;
            }
          }
        }
      } else if (state.currentZone === 'secondary_reservoir') {
        // Reverse Suction at Primary Exit Portal (Secondary -> Primary)
        const dxSecOut = cfg.primaryOutletPos.x - state.x;
        const dySecOut = cfg.primaryOutletPos.y - state.y;
        const dzSecOut = cfg.primaryOutletPos.z - state.z;
        const distSecOut = Math.hypot(dxSecOut, dySecOut, dzSecOut);
        if (distSecOut < 58.0) {
          const pull = (1.0 - distSecOut / 58.0) * (8.5 + Math.min(11.0, cfg.primaryCupFlowM3s * 0.16));
          if (distSecOut > 0.5) {
            state.x += (dxSecOut / distSecOut) * pull * dt;
            state.y += (dySecOut / distSecOut) * pull * dt;
            state.z += (dzSecOut / distSecOut) * pull * dt;
          }
          if (distSecOut < 17.5) {
            state.conduitTransit = {
              conduit: 'primary_to_secondary',
              direction: -1,
              fromZone: 'secondary_reservoir',
              toZone: 'primary_reservoir',
              progress: 0.985,
            };
            state.behaviorState = 'CONDUIT_REVERSE_SUCTION';
            inConduitNow = true;
          }
        }
      }
    }
  }

  if (!inConduitNow) {
    const ch = input.chernobog;
    const chDist = ch ? Math.hypot(state.x - ch.pos.x, state.y - ch.pos.y, state.z - ch.pos.z) : 9999;
    if (ch?.awakened && ch.zone === state.currentZone && chDist < 210) {
      state.behaviorState = 'TITAN_FEAR_RETREAT';
      const inv = chDist > 0.5 ? 1 / chDist : 1;
      targetX = state.x + (chDist > 0.5 ? (state.x - ch.pos.x) * inv : 1) * 75;
      targetZ = state.z + (chDist > 0.5 ? (state.z - ch.pos.z) * inv : 0) * 75;
      targetY = Math.max(12, Math.max(bedHeightFn(targetX, targetZ), 10.0) + 10.0);
      moveSpeed = 13.5;
      activeAlert = 'TIAMAT-PRIME FLEEING IN FEAR FROM AETHER-CHERNOBOG!';
    } else if (state.currentZone === 'primary_reservoir') {
      const pWaterY = input.primaryWaterY ?? 58;
      state.behaviorState = exclusionBreached ? 'TERRITORIAL_PULSE' : 'GORGE_CRAWL';
      targetX = -18 + Math.sin(input.elapsed * 0.14) * 58;
      targetZ = -142 + Math.cos(input.elapsed * 0.11) * 52;
      targetY = Math.min(pWaterY - 9.5, Math.max(bedHeightFn(targetX, targetZ) + 7.0, 28));
      moveSpeed = exclusionBreached ? 5.6 : 4.2;
      if (exclusionBreached && state.pulseTimer <= 0) state.pulseTimer = 2.6;
    } else if (state.currentZone === 'secondary_reservoir') {
      const sWaterY = input.secondaryWaterY ?? 0;
      state.behaviorState = exclusionBreached ? 'TERRITORIAL_PULSE' : 'FEEDING_VORTEX';
      targetX = -18 + Math.sin(input.elapsed * 0.18) * 48;
      targetZ = 112 + Math.cos(input.elapsed * 0.15) * 44;
      targetY = Math.min(sWaterY - 5.0, Math.max(bedHeightFn(targetX, targetZ) + 5.5, sWaterY - 12));
      moveSpeed = 4.6;
    } else if (state.turbineIrritationPct >= 52) {
      state.behaviorState = 'TURBINE_IRRITATED';
      // Migrate straight toward Primary Dam Intake Plunge Pool & scrape intake grilles
      targetX = -10 + Math.sin(input.elapsed * 0.35) * 18;
      targetZ = -454 + Math.cos(input.elapsed * 0.28) * 6;
      targetY = Math.min(input.deepLakeWaterY - 12, 54);
      moveSpeed = 8.4;

      const distToIntake = Math.hypot(state.x + 10, state.z + 448);
      if (distToIntake < 28 && state.strikeCooldown <= 0) {
        intakeStrikeDelta = 0.65 + (state.turbineIrritationPct / 100) * 1.1;
        state.strikeCooldown = 6.5;
        state.pulseTimer = 2.4;
        activeAlert = 'TIAMAT-PRIME AGITATED BY PT-1..5 MODULATION · INTAKE GRILLE IMPACT DETECTED';
      } else if (state.pulseTimer <= 0) {
        state.pulseTimer = 3.2;
        activeAlert = 'TURBINE ACOUSTIC IRRITATION (>52%) · ABYSSAL SOVEREIGN APPROACHING PRIMARY INTAKE';
      }
    } else if (exclusionBreached) {
      state.behaviorState = 'TERRITORIAL_PULSE';
      // Orient subtly toward intruder submersible and emit 4-9 Hz infrasound pulse
      targetX = THREE.MathUtils.clamp(state.x + dxP * 0.15, DEEP_LAKE_BOUNDS.minX + 35, DEEP_LAKE_BOUNDS.maxX - 35);
      targetZ = THREE.MathUtils.clamp(state.z + dzP * 0.15, DEEP_LAKE_BOUNDS.minZ + 45, -456);
      targetY = Math.max(bedHeightFn(targetX, targetZ) + 7.5, Math.min(input.deepLakeWaterY - 14, input.probePos.y - 4));
      moveSpeed = 3.6;
      if (state.pulseTimer <= 0) {
        state.pulseTimer = 2.6;
      }
      activeAlert = `150m EXCLUSION ZONE BREACH (${loreDist}m) · 4–9 Hz INFRASOUND PULSE ACTIVE`;
    } else {
      // 85-second abyssal cycle: Deep Central Chasm Dormancy -> Gorge Floor Crawl -> Plunge Pool Sweep -> Feeding Vortex
      const cycle = state.patrolTimer % 85;
      if (cycle < 28) {
        state.behaviorState = 'ABYSSAL_DORMANCY';
        targetX = -12 + Math.sin(input.elapsed * 0.06) * 6;
        targetZ = -542 + Math.cos(input.elapsed * 0.05) * 6;
        targetY = bedHeightFn(targetX, targetZ) + 7.2;
        moveSpeed = 0.9;
      } else if (cycle < 52) {
        state.behaviorState = 'GORGE_CRAWL';
        const t = (cycle - 28) / 24;
        targetX = THREE.MathUtils.lerp(-38, 36, Math.sin(t * Math.PI));
        targetZ = THREE.MathUtils.lerp(-585, -505, t);
        targetY = bedHeightFn(targetX, targetZ) + 8.0;
        moveSpeed = 3.2;
      } else if (cycle < 70) {
        state.behaviorState = 'PLUNGE_POOL_APPROACH';
        targetX = -10 + Math.sin(input.elapsed * 0.18) * 26;
        targetZ = -466 + Math.cos(input.elapsed * 0.16) * 14;
        targetY = Math.min(input.deepLakeWaterY - 16, Math.max(bedHeightFn(targetX, targetZ) + 8.5, 48));
        moveSpeed = 4.5;
      } else {
        state.behaviorState = 'FEEDING_VORTEX';
        const angle = (cycle - 70) * 0.38;
        targetX = -14 + Math.cos(angle) * 32;
        targetZ = -536 + Math.sin(angle) * 32;
        targetY = Math.min(input.deepLakeWaterY - 22, bedHeightFn(targetX, targetZ) + 14);
        moveSpeed = 5.4;
        if (state.pulseTimer <= 0 && cycle > 74 && cycle < 76) {
          state.pulseTimer = 2.0;
        }
      }
    }

    // Smooth locomotion toward target
    const toX = targetX - state.x;
    const toY = targetY - state.y;
    const toZ = targetZ - state.z;
    const distToTarget = Math.hypot(toX, toY, toZ);
    if (distToTarget > 0.35) {
      const stepLen = Math.min(distToTarget, moveSpeed * dt);
      state.x += (toX / distToTarget) * stepLen;
      state.y += (toY / distToTarget) * stepLen;
      state.z += (toZ / distToTarget) * stepLen;
      const desiredYaw = Math.atan2(toX, toZ);
      let diff = desiredYaw - state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.yaw += diff * Math.min(1, dt * 2.2);
    }

    // Clamp cleanly inside current zone bounds
    if (state.currentZone === 'deep_lake') {
      state.x = THREE.MathUtils.clamp(state.x, DEEP_LAKE_BOUNDS.minX + 26, DEEP_LAKE_BOUNDS.maxX - 26);
      state.z = THREE.MathUtils.clamp(state.z, DEEP_LAKE_BOUNDS.minZ + 32, -448);
      const floorY = Math.max(10.0, bedHeightFn(state.x, state.z)) + 6.8;
      const ceilY = Math.max(floorY + 2, input.deepLakeWaterY - 11.5);
      state.y = THREE.MathUtils.clamp(state.y, floorY, ceilY);
    } else if (state.currentZone === 'primary_reservoir') {
      const pWaterY = input.primaryWaterY ?? 58;
      state.x = THREE.MathUtils.clamp(state.x, -112, 96);
      state.z = THREE.MathUtils.clamp(state.z, -234, -52);
      const floorY = bedHeightFn(state.x, state.z) + 6.0;
      const ceilY = Math.max(floorY + 2, pWaterY - 7.5);
      state.y = THREE.MathUtils.clamp(state.y, floorY, ceilY);
    } else {
      const sWaterY = input.secondaryWaterY ?? 0;
      state.x = THREE.MathUtils.clamp(state.x, -108, 88);
      state.z = THREE.MathUtils.clamp(state.z, 40, 198);
      const floorY = bedHeightFn(state.x, state.z) + 4.5;
      const ceilY = Math.max(floorY + 1.5, sWaterY - 4.0);
      state.y = THREE.MathUtils.clamp(state.y, floorY, ceilY);
    }
  }

  // Heartbeat bpm: ~0.25 bpm dormant -> 1.6-4.6 bpm agitated
  const targetBpm =
    state.behaviorState === 'ABYSSAL_DORMANCY'
      ? 0.25
      : state.behaviorState === 'TURBINE_IRRITATED' || inConduitNow
      ? 4.2 + (state.turbineIrritationPct / 100) * 1.4
      : state.behaviorState === 'TERRITORIAL_PULSE'
      ? 3.1
      : state.behaviorState === 'FEEDING_VORTEX'
      ? 2.4
      : 1.15;
  state.heartRateBpm = Number(THREE.MathUtils.damp(state.heartRateBpm, targetBpm, 1.5, dt).toFixed(2));

  // Agitation 0..1 drives cold violet-blue / pale cyan bioluminescence & pulse Hz (4-9 Hz)
  const targetAgitation = THREE.MathUtils.clamp(
    state.turbineIrritationPct / 100 * 0.72 + (exclusionBreached ? 0.45 : 0) + (state.behaviorState === 'FEEDING_VORTEX' || inConduitNow ? 0.32 : 0),
    0.08,
    1.0
  );
  state.agitation = THREE.MathUtils.damp(state.agitation, targetAgitation, 2.2, dt);
  state.seismicPulseHz = Number((4.2 + state.agitation * 4.8).toFixed(1)); // strictly 4.2 - 9.0 Hz

  const pulseActive = state.pulseTimer > 0;
  const displacementWaveCm = Number((18 + moveSpeed * 9.5 + (pulseActive ? 42 : 0)).toFixed(1));
  const shaderDistortion =
    exclusionBreached && input.probeInDeepLake
      ? THREE.MathUtils.clamp(0.35 + (1 - loreDist / TIAMAT_EXCLUSION_LORE_M) * 0.65, 0.25, 1.0)
      : pulseActive && input.probeInDeepLake
      ? 0.22
      : 0;

  return {
    behaviorState: state.behaviorState,
    heartRateBpm: state.heartRateBpm,
    seismicPulseHz: state.seismicPulseHz,
    pulseActive,
    turbineIrritationPct: Math.round(state.turbineIrritationPct),
    exclusionBreached,
    exclusionDistanceLoreM: loreDist,
    intakeStrikeDelta,
    displacementWaveCm,
    shaderDistortion,
    activeAlert,
  };
}

export interface TiamatRigHandles {
  root: THREE.Group;
  skullGroup: THREE.Group;
  jawGroup: THREE.Group;
  paddleLimbs: THREE.Group[];
  tailSegments: THREE.Group[];
  barbelChains: THREE.Group[][];
  bioGlowMats: THREE.MeshStandardMaterial[];
  eyeMats: THREE.MeshStandardMaterial[];
  pulseRingMesh: THREE.Mesh;
  pulseRingMat: THREE.MeshBasicMaterial;
  auraLight: THREE.PointLight;
  visionOutlineMat: THREE.MeshBasicMaterial;
  visionOutlineMesh: THREE.Mesh;
}

export function buildTiamatPrimeRig(): TiamatRigHandles {
  const root = new THREE.Group();
  root.name = 'TiamatPrime_AbyssalMonarch';

  // Authentic Dossier Materials: basalt-grey, obsidian-black calcified armor + crusty barnacles/silt
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x13161c,
    roughness: 0.78,
    metalness: 0.24,
  });
  const basaltArmorMat = new THREE.MeshStandardMaterial({
    color: 0x2c323d,
    roughness: 0.85,
    metalness: 0.18,
  });
  const barnacleCrustMat = new THREE.MeshStandardMaterial({
    color: 0x6f6c61,
    roughness: 0.94,
    metalness: 0.06,
  });
  const boneHornMat = new THREE.MeshStandardMaterial({
    color: 0x4d4a44,
    roughness: 0.74,
    metalness: 0.12,
  });
  const teethMat = new THREE.MeshStandardMaterial({
    color: 0xbcb6a8,
    roughness: 0.45,
    metalness: 0.1,
  });

  // Violet-blue & pale cyan bacterial fissure bioluminescence
  const violetFissureMat = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    emissive: 0x6d28d9,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const cyanFissureMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xcbeafe,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });

  const bioGlowMats = [violetFissureMat, cyanFissureMat];
  const eyeMats = [eyeMat];

  // 1. Massive Armored Thoracic Core (world scale ~36m thoracic torso, ~15m wide, ~11m tall -> overall ~88m total length)
  const thoraxGroup = new THREE.Group();
  root.add(thoraxGroup);

  const coreHull = new THREE.Mesh(new THREE.BoxGeometry(10.8, 7.2, 26.0), obsidianMat);
  coreHull.position.set(0, 0, 0);
  thoraxGroup.add(coreHull);

  // Tapered pectoral collar & belly keel
  const keelHull = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.8, 28.0), obsidianMat);
  keelHull.position.set(0, -3.2, 1.0);
  thoraxGroup.add(keelHull);

  // Overlapping basalt-grey dermal carapace plates + dorsal ridge spines + glowing violet/cyan fissures
  const plateGeo = new THREE.BoxGeometry(11.8, 1.8, 4.6);
  const flankPlateGeo = new THREE.BoxGeometry(1.6, 5.2, 4.4);
  const fissureGeo = new THREE.BoxGeometry(0.45, 3.6, 0.72);
  const spineGeo = new THREE.ConeGeometry(1.05, 4.6, 5);
  const barnacleGeo = new THREE.DodecahedronGeometry(0.75, 0);

  for (let i = 0; i < 6; i++) {
    const pz = 10.5 - i * 4.5;
    const widthScale = 1.0 - Math.abs(i - 2) * 0.08;

    const topPlate = new THREE.Mesh(plateGeo, i % 2 === 0 ? basaltArmorMat : obsidianMat);
    topPlate.position.set(0, 3.45, pz);
    topPlate.rotation.x = -0.18;
    topPlate.scale.set(widthScale, 1, 1);
    thoraxGroup.add(topPlate);

    // Jagged dorsal crest ridge spine
    const spine = new THREE.Mesh(spineGeo, boneHornMat);
    spine.position.set(0, 5.4 - i * 0.12, pz - 0.8);
    spine.rotation.x = -0.45;
    spine.scale.set(1.0, 1.0 + (i % 2) * 0.25, 1.4);
    thoraxGroup.add(spine);

    for (const side of [-1, 1]) {
      const fPlate = new THREE.Mesh(flankPlateGeo, basaltArmorMat);
      fPlate.position.set(side * (5.9 * widthScale), 0.3, pz);
      fPlate.rotation.z = side * -0.18;
      fPlate.rotation.y = side * 0.12;
      thoraxGroup.add(fPlate);

      // Inter-plate glowing violet-blue & cyan bacterial fissure
      const fissure = new THREE.Mesh(fissureGeo, i % 2 === 0 ? violetFissureMat : cyanFissureMat);
      fissure.position.set(side * (5.6 * widthScale), 0.75, pz - 2.2);
      fissure.rotation.z = side * -0.22;
      thoraxGroup.add(fissure);

      // Silt/barnacle calcifications fused onto upper back
      const bCluster = new THREE.Mesh(barnacleGeo, barnacleCrustMat);
      bCluster.position.set(side * (3.1 * widthScale), 4.1, pz + 0.6);
      bCluster.scale.set(1.2, 0.55, 1.4);
      thoraxGroup.add(bCluster);
    }
  }

  // 2. Massive Wedge-Shaped Skull (Forward +Z, ~16m long), 6 Backward Horns, 2 Chin Tusks, 8 Eyes, 4 Barbels
  const skullGroup = new THREE.Group();
  skullGroup.position.set(0, 0.4, 13.5);
  root.add(skullGroup);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(9.2, 4.4, 12.2), basaltArmorMat);
  cranium.position.set(0, 1.2, 5.4);
  skullGroup.add(cranium);

  const snoutWedge = new THREE.Mesh(new THREE.ConeGeometry(5.8, 12.5, 4), obsidianMat);
  snoutWedge.rotation.x = Math.PI / 2;
  snoutWedge.rotation.y = Math.PI / 4;
  snoutWedge.scale.set(1.05, 1.0, 0.52);
  snoutWedge.position.set(0, 1.15, 11.4);
  skullGroup.add(snoutWedge);

  // Crown ridge crest plates on skull
  for (let s = 0; s < 3; s++) {
    const browPlate = new THREE.Mesh(new THREE.BoxGeometry(7.2 - s * 1.4, 1.3, 3.8), basaltArmorMat);
    browPlate.position.set(0, 3.1 - s * 0.25, 2.2 + s * 3.6);
    browPlate.rotation.x = -0.15;
    skullGroup.add(browPlate);
  }

  // 6 heavy backward-sweeping calcified horns crowning the skull (3 pairs)
  const hornConfigs: Array<[number, number, number, number, number]> = [
    [3.8, 3.3, 1.2, -0.58, 0.34],
    [4.4, 2.4, 3.4, -0.68, 0.48],
    [3.2, 3.7, 5.2, -0.52, 0.24],
  ];
  for (const [hx, hy, hz, pitchX, splayZ] of hornConfigs) {
    for (const side of [-1, 1]) {
      const hornBase = new THREE.Group();
      hornBase.position.set(side * hx, hy, hz);
      hornBase.rotation.set(pitchX, 0, side * -splayZ);
      const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.92, 6.2, 6), boneHornMat);
      h1.rotation.x = -Math.PI * 0.36;
      h1.position.set(0, 1.8, -2.1);
      const hTip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.4, 5), obsidianMat);
      hTip.rotation.x = -Math.PI * 0.44;
      hTip.position.set(0, 2.9, -4.6);
      hornBase.add(h1, hTip);
      skullGroup.add(hornBase);
    }
  }

  // 8 recessed milky-white eyes arranged in 2 horizontal rows of 4 along the temples
  const eyeGeo = new THREE.SphereGeometry(0.42, 10, 8);
  const socketGeo = new THREE.TorusGeometry(0.52, 0.14, 6, 10);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        // 4 per temple side arranged in two horizontal rows (outer-front & inner-rear pairs per row -> 4 each side = 8 total)
        const ex = side * (4.42 - col * 0.18);
        const ey = 1.68 - row * 0.72;
        const ez = 5.4 + col * 1.45 + row * 0.4;
        const socket = new THREE.Mesh(socketGeo, obsidianMat);
        socket.position.set(ex, ey, ez);
        socket.rotation.y = side * (Math.PI / 2 - 0.18);
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(ex + side * 0.08, ey, ez);
        skullGroup.add(socket, eye);
      }
    }
    // Second pair on temple to guarantee 2 horizontal rows of 4 per bio spec (total 8 eyes across upper/lower temple rows)
  }
  // Rebuild exact 4 per side (2 rows × 2? Wait: dossier says "Eight recessed, milky-white eyes arranged in two horizontal rows of four along its temples" -> 4 on left, 4 on right in two horizontal rows)
  // Let's add 2 extra eyes on the upper & lower cheek ridge per side cleanly? No, 2 rows of 4 = 8 eyes total (2 upper-left, 2 lower-left, 2 upper-right, 2 lower-right OR 4 left + 4 right = 8 total). Currently loop does side(2)*row(2)*col(2) = 8 eyes total! Exact match!

  // Articulated Lower Jaw + Jagged Teeth + 2 Downward-Curving Chin Tusks
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -1.35, 1.5);
  skullGroup.add(jawGroup);

  const mandible = new THREE.Mesh(new THREE.BoxGeometry(7.8, 2.1, 13.6), obsidianMat);
  mandible.position.set(0, -0.4, 6.2);
  jawGroup.add(mandible);

  const chinArmor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.5, 4.2), basaltArmorMat);
  chinArmor.position.set(0, -0.7, 12.2);
  jawGroup.add(chinArmor);

  // Two downward-curving chin tusks anchoring into seabed
  for (const side of [-1, 1]) {
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.68, 4.2, 6), boneHornMat);
    tusk.position.set(side * 2.15, -2.4, 12.6);
    tusk.rotation.x = Math.PI - 0.35;
    tusk.rotation.z = side * 0.14;
    jawGroup.add(tusk);
  }

  // Jagged upper & lower teeth rows
  const toothGeo = new THREE.ConeGeometry(0.26, 1.15, 4);
  for (let t = 0; t < 7; t++) {
    const tz = 4.2 + t * 1.45;
    for (const side of [-1, 1]) {
      const upperT = new THREE.Mesh(toothGeo, teethMat);
      upperT.position.set(side * (3.55 - t * 0.24), -0.95, tz);
      upperT.rotation.x = Math.PI;
      skullGroup.add(upperT);

      const lowerT = new THREE.Mesh(toothGeo, teethMat);
      lowerT.position.set(side * (3.25 - t * 0.22), 0.72, tz - 0.3);
      jawGroup.add(lowerT);
    }
  }

  // 4 whip-like sensory barbels (lower jaw + cheeks) - each 4 articulated segments (~11m world / ~30m lore)
  const barbelChains: THREE.Group[][] = [];
  const barbelAnchors: Array<[number, number, number, number]> = [
    [-3.6, -0.6, 10.2, -0.32],
    [3.6, -0.6, 10.2, 0.32],
    [-4.6, 0.1, 6.4, -0.58],
    [4.6, 0.1, 6.4, 0.58],
  ];
  for (const [bx, by, bz, spreadYaw] of barbelAnchors) {
    const chain: THREE.Group[] = [];
    let parent: THREE.Group = skullGroup;
    for (let s = 0; s < 4; s++) {
      const seg = new THREE.Group();
      if (s === 0) {
        seg.position.set(bx, by, bz);
        seg.rotation.y = spreadYaw;
      } else {
        seg.position.set(0, -0.25, 2.7);
      }
      const r0 = 0.34 - s * 0.065;
      const r1 = 0.27 - s * 0.06;
      const limbMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(Math.max(0.06, r1), Math.max(0.09, r0), 2.8, 6),
        s === 3 ? cyanFissureMat : basaltArmorMat
      );
      limbMesh.rotation.x = Math.PI / 2;
      limbMesh.position.z = 1.4;
      seg.add(limbMesh);
      parent.add(seg);
      chain.push(seg);
      parent = seg;
    }
    barbelChains.push(chain);
  }

  // 3. Six Massive Muscled Paddle-Limbs (3 pairs along flanks)
  const paddleLimbs: THREE.Group[] = [];
  const limbZOffsets = [8.5, -1.0, -10.5];
  for (let l = 0; l < 3; l++) {
    for (const side of [-1, 1]) {
      const limbRoot = new THREE.Group();
      limbRoot.position.set(side * 5.8, -1.6, limbZOffsets[l]);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(2.1, 8, 6), obsidianMat);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(7.2 - l * 0.7, 1.05, 3.6 - l * 0.3), basaltArmorMat);
      blade.position.set(side * 3.8, -0.6, -0.6);
      blade.rotation.y = side * -0.28;
      blade.rotation.z = side * -0.22;
      const clawRidge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 2.8), boneHornMat);
      clawRidge.position.set(side * 7.2, -1.2, -1.2);
      const limbFissure = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 0.42), cyanFissureMat);
      limbFissure.position.set(side * 3.6, 0.05, -0.4);
      limbRoot.add(shoulder, blade, clawRidge, limbFissure);
      root.add(limbRoot);
      paddleLimbs.push(limbRoot);
    }
  }

  // 4. Serpentine Muscular Tail (6 tapering articulated segments = ~46m world extension, total ~88m rig)
  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Group = root;
  for (let s = 0; s < 6; s++) {
    const seg = new THREE.Group();
    seg.position.set(0, s === 0 ? -0.2 : 0, s === 0 ? -13.0 : -7.4);
    const scaleT = 1 - s * 0.135;
    const bodyBox = new THREE.Mesh(
      new THREE.BoxGeometry(8.2 * scaleT, 5.6 * scaleT, 8.2),
      s % 2 === 0 ? obsidianMat : basaltArmorMat
    );
    bodyBox.position.z = -3.8;
    seg.add(bodyBox);

    // Tall jagged dorsal tail spine
    const tailSpine = new THREE.Mesh(new THREE.ConeGeometry(0.95 * scaleT, 4.4 * scaleT, 5), boneHornMat);
    tailSpine.position.set(0, 3.6 * scaleT, -3.5);
    tailSpine.rotation.x = -0.5;
    seg.add(tailSpine);

    // Bioluminescent lateral node
    if (s < 5) {
      for (const side of [-1, 1]) {
        const node = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 1.5 * scaleT, 2.2),
          s % 2 === 0 ? violetFissureMat : cyanFissureMat
        );
        node.position.set(side * (4.12 * scaleT), 0.3, -3.8);
        seg.add(node);
      }
    } else {
      // Caudal Fluke at tail end
      const fluke = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.9, 6.2), obsidianMat);
      fluke.position.set(0, 0.1, -8.5);
      seg.add(fluke);
    }

    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  // 5. 4-9 Hz Infrasound Shockwave Ring + Bio-Sonar Vision Outline + Abyssal Aura PointLight
  const pulseRingMat = new THREE.MeshBasicMaterial({
    color: 0x8b5cf6,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseRingMesh = new THREE.Mesh(new THREE.RingGeometry(8, 12.5, 36), pulseRingMat);
  pulseRingMesh.rotation.x = -Math.PI / 2;
  pulseRingMesh.visible = false;
  root.add(pulseRingMesh);

  const visionOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.25,
  });
  const visionOutlineMesh = new THREE.Mesh(new THREE.BoxGeometry(15.5, 11.5, 62), visionOutlineMat);
  visionOutlineMesh.position.set(0, 0.5, -5);
  visionOutlineMesh.visible = false;
  root.add(visionOutlineMesh);

  const auraLight = new THREE.PointLight(0x7c3aed, 6.5, 68, 1.6);
  auraLight.position.set(0, 4.5, 8);
  root.add(auraLight);

  return {
    root,
    skullGroup,
    jawGroup,
    paddleLimbs,
    tailSegments,
    barbelChains,
    bioGlowMats,
    eyeMats,
    pulseRingMesh,
    pulseRingMat,
    auraLight,
    visionOutlineMat,
    visionOutlineMesh,
  };
}

export class TiamatPrimeManager {
  public readonly state: TiamatStateSnapshot;
  public readonly rig: TiamatRigHandles;
  private readonly bedFn: (x: number, z: number) => number;
  private pulseRingExpand = 0;
  private lastResult: TiamatSimResult;

  constructor(scene: THREE.Scene, bedFn: (x: number, z: number) => number) {
    this.bedFn = bedFn;
    this.state = createInitialTiamatState();
    this.rig = buildTiamatPrimeRig();
    this.rig.root.position.set(this.state.x, this.state.y, this.state.z);
    this.rig.root.rotation.y = this.state.yaw;
    scene.add(this.rig.root);

    this.lastResult = {
      behaviorState: 'ABYSSAL_DORMANCY',
      heartRateBpm: 0.25,
      seismicPulseHz: 4.4,
      pulseActive: false,
      turbineIrritationPct: 8,
      exclusionBreached: false,
      exclusionDistanceLoreM: 320,
      intakeStrikeDelta: 0,
      displacementWaveCm: 22,
      shaderDistortion: 0,
      activeAlert: null,
    };
  }

  public triggerAcousticResonanceSpike(): void {
    this.state.switchSpikeEnergy = Math.min(100, this.state.switchSpikeEnergy + 62);
    this.state.turbineIrritationPct = Math.max(this.state.turbineIrritationPct, 68);
    this.state.pulseTimer = 2.8;
    this.pulseRingExpand = 0.01;
  }

  public update(
    input: TiamatSimStepInput,
    deepLakeCreatures: AquaticCreatureInstance[]
  ): TiamatSimResult {
    const res = stepTiamatSimulation(this.state, input, this.bedFn);
    this.lastResult = res;

    // Synchronize 3D articulated mesh & animations
    this.rig.root.position.set(this.state.x, this.state.y, this.state.z);
    this.rig.root.rotation.y = this.state.yaw;
    const inTransit = Boolean(this.state.conduitTransit);
    const targetScale = inTransit ? 0.42 : 1.0;
    const curScale = THREE.MathUtils.damp(this.rig.root.scale.x, targetScale, 5.5, input.dt);
    this.rig.root.scale.setScalar(curScale);
    const transitPitch = inTransit
      ? (_tiamatTransitTan.y < -0.35 ? -0.65 : _tiamatTransitTan.y > 0.35 ? 0.65 : 0)
      : 0;
    this.rig.root.rotation.x = THREE.MathUtils.damp(this.rig.root.rotation.x, transitPitch, 6.0, input.dt);

    const animSpeed =
      this.state.behaviorState === 'ABYSSAL_DORMANCY'
        ? 0.55
        : this.state.behaviorState === 'TURBINE_IRRITATED' || inTransit
        ? 2.8
        : 1.45;
    const t = input.elapsed * animSpeed;

    // Undulating jaw breathing & skull pitch
    this.rig.skullGroup.rotation.x = Math.sin(t * 0.5) * 0.04;
    this.rig.jawGroup.rotation.x =
      this.state.behaviorState === 'TURBINE_IRRITATED' || this.state.behaviorState === 'FEEDING_VORTEX' || inTransit
        ? 0.14 + Math.sin(t * 1.4) * 0.08
        : 0.03 + Math.sin(t * 0.45) * 0.02;

    // 4 whip-like sensory barbels sweeping the silt floor
    for (let b = 0; b < this.rig.barbelChains.length; b++) {
      const chain = this.rig.barbelChains[b];
      for (let s = 0; s < chain.length; s++) {
        chain[s].rotation.x = 0.12 + Math.sin(t * 1.6 + b * 1.3 - s * 0.55) * 0.16;
        chain[s].rotation.y += (Math.cos(t * 1.1 + b - s * 0.4) * 0.08 - (s === 0 ? 0 : chain[s].rotation.y)) * 0.15;
      }
    }

    // 6 paddle-limbs rowing/crawling kinematics
    for (let i = 0; i < this.rig.paddleLimbs.length; i++) {
      const pairIdx = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const phase = t * 1.1 + pairIdx * 1.1 + (side > 0 ? 0 : Math.PI * 0.35);
      this.rig.paddleLimbs[i].rotation.y = Math.sin(phase) * 0.24 * side;
      this.rig.paddleLimbs[i].rotation.z = Math.cos(phase) * 0.14 * side;
    }

    // Serpentine tail propagation
    for (let s = 0; s < this.rig.tailSegments.length; s++) {
      this.rig.tailSegments[s].rotation.y = Math.sin(t * 1.25 - s * 0.65) * (0.1 + s * 0.032);
    }

    // Violet-blue & pale cyan bacterial fissure bioluminescence modulation
    const bioIntensity =
      (0.85 + this.state.agitation * 2.6 + (input.visionModeActive ? 1.4 : 0)) *
      (0.82 + Math.sin(input.elapsed * res.seismicPulseHz * 0.7) * 0.18);
    for (const mat of this.rig.bioGlowMats) {
      mat.emissiveIntensity = bioIntensity;
    }
    this.rig.auraLight.intensity = 4.0 + this.state.agitation * 14.0 + (input.visionModeActive ? 6.0 : 0);
    this.rig.auraLight.color.setHex(res.exclusionBreached || res.turbineIrritationPct > 55 ? 0x38bdf8 : 0x7c3aed);

    // Bio-Sonar Vision outline wireframe highlight
    this.rig.visionOutlineMesh.visible = input.visionModeActive;
    if (input.visionModeActive) {
      this.rig.visionOutlineMat.opacity = 0.18 + Math.sin(input.elapsed * 4.5) * 0.08;
      this.rig.visionOutlineMat.color.setHex(res.exclusionBreached ? 0xf43f5e : 0x38bdf8);
    }

    // 4-9 Hz Infrasound shockwave pulse ring visual
    if (res.pulseActive && this.pulseRingExpand <= 0) {
      this.pulseRingExpand = 0.01;
    }
    if (this.pulseRingExpand > 0) {
      this.pulseRingExpand += input.dt * 1.45;
      this.rig.pulseRingMesh.visible = true;
      const sc = 1 + this.pulseRingExpand * 6.5;
      this.rig.pulseRingMesh.scale.set(sc, sc, 1);
      this.rig.pulseRingMat.opacity = Math.max(0, (1 - this.pulseRingExpand) * 0.55);
      this.rig.pulseRingMat.color.setHex(res.exclusionBreached ? 0x38bdf8 : 0x8b5cf6);
      if (this.pulseRingExpand >= 1) {
        this.pulseRingExpand = 0;
        this.rig.pulseRingMesh.visible = false;
      }
    }

    // Territorial Dominance: radially displace nearby Deep Lake giants outward when Tiamat moves/pulses
    const repelRadius = res.pulseActive ? 68 : 42;
    const repelStrength = res.pulseActive ? 16 : 6.5;
    for (let i = 0; i < deepLakeCreatures.length; i++) {
      const c = deepLakeCreatures[i];
      if (c.currentZone !== 'deep_lake' || c.conduitTransit) continue;
      const dx = c.pos.x - this.state.x;
      const dz = c.pos.z - this.state.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.1 && dist < repelRadius) {
        const factor = (1 - dist / repelRadius) * repelStrength * input.dt;
        c.pos.x = THREE.MathUtils.clamp(
          c.pos.x + (dx / dist) * factor,
          DEEP_LAKE_BOUNDS.minX + 8,
          DEEP_LAKE_BOUNDS.maxX - 8
        );
        c.pos.z = THREE.MathUtils.clamp(
          c.pos.z + (dz / dist) * factor,
          DEEP_LAKE_BOUNDS.minZ + 8,
          DEEP_LAKE_BOUNDS.maxZ - 8
        );
        c.alertLevel = Math.max(c.alertLevel, 0.85);
        c.behaviorState = 'TERRITORIAL_YIELD';
      }
    }

    return res;
  }

  public getTelemetry(probePos?: { x: number; y: number; z: number }): TiamatPrimeTelemetry {
    const distWorld = probePos
      ? Math.hypot(probePos.x - this.state.x, probePos.y - this.state.y, probePos.z - this.state.z)
      : 140;
    const distLore = Math.round(distWorld * TIAMAT_WORLD_TO_LORE_SCALE);
    const depthM = Math.round(
      THREE.MathUtils.lerp(820, 415, THREE.MathUtils.clamp((this.state.y - 12) / 76, 0, 1))
    );
    return {
      specimenCode: 'SPECIMEN-00 · APEX SOVEREIGN',
      name: 'Tiamat-Prime (The Abyssal Monarch)',
      behaviorState: this.state.behaviorState,
      currentZone: this.state.currentZone,
      simulatedDepthM: depthM,
      distanceM: distLore,
      heartRateBpm: this.state.heartRateBpm,
      seismicPulseHz: this.state.seismicPulseHz,
      turbineIrritationPct: Math.round(this.state.turbineIrritationPct),
      exclusionBreached: this.lastResult.exclusionBreached,
      displacementWaveCm: this.lastResult.displacementWaveCm,
      standardSonarStatus: this.state.conduitTransit ? 'CONDUIT VORTEX LOCK' : 'TERRAIN CLUTTER (SONAR BLIND)',
      seismicSensorStatus:
        this.state.behaviorState === 'ABYSSAL_DORMANCY'
          ? 'LOW-FREQ DRIFT LOCK'
          : 'ACTIVE FOUNDATION SENSORS LOCKED',
      coords: [Math.round(this.state.x), Math.round(this.state.y), Math.round(this.state.z)],
      activeAlert: this.lastResult.activeAlert,
    };
  }

  public dispose(): void {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.geometry) geos.add(m.geometry);
        if (Array.isArray(m.material)) {
          m.material.forEach((mt) => mats.add(mt));
        } else if (m.material) {
          mats.add(m.material);
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((mt) => mt.dispose());
  }
}
