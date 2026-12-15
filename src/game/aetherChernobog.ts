import * as THREE from 'three';
import {
  ABYSSAL_SHAFT_CENTER,
  DEEP_LAKE_BOUNDS,
  HADAL_CAVERN_BOUNDS,
  getDeepLakeDepthProfile,
} from './deepLakeExpansion';
import type { AquaticCreatureInstance } from './aquaticCreatureManagers';
import type {
  AetherChernobogBehaviorState,
  AetherChernobogTelemetry,
} from './types';

export const CHERNOBOG_WORLD_HEIGHT_M = 84; // Matches full Primary Dam height in 3D world scale
export const CHERNOBOG_LORE_HEIGHT_M = 260;
export const CHERNOBOG_LORE_LENGTH_M = 650;
export const CHERNOBOG_CAVERN_SLEEP_POS = { x: -12, y: -408, z: -568 } as const;
export const CHERNOBOG_INTERRUPT_RADIUS_WORLD = 96;

export type ChernobogZoneId = 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir';

export interface ChernobogConduitConfig {
  enabled: boolean;
  lakeCupFlowM3s: number;
  primaryCupFlowM3s: number;
  lakeCupCenter: THREE.Vector3;
  lakeOutletPos: THREE.Vector3;
  lakeCurve: THREE.Curve<THREE.Vector3>;
  primaryCupCenter: THREE.Vector3;
  primaryOutletPos: THREE.Vector3;
  primaryCurve: THREE.Curve<THREE.Vector3>;
  onChernobogTransited?: (fromZone: ChernobogZoneId, toZone: ChernobogZoneId, direction: 1 | -1) => void;
}

export interface ChernobogConduitTransit {
  conduit: 'lake_to_primary' | 'primary_to_secondary';
  direction: 1 | -1;
  fromZone: ChernobogZoneId;
  toZone: ChernobogZoneId;
  progress: number;
}

export interface ChernobogSimInput {
  dt: number;
  elapsed: number;
  probePos: { x: number; y: number; z: number };
  intruderCount?: number;
  deepLakeWaterY: number;
  primaryWaterY: number;
  secondaryWaterY: number;
  visionModeActive: boolean;
  conduitTransfer?: ChernobogConduitConfig;
}

export interface ChernobogSimResult {
  discovered: boolean;
  behaviorState: AetherChernobogBehaviorState;
  awakened: boolean;
  barrierActive: boolean;
  beamFiring: boolean;
  cherenkovOutputPct: number;
  scaleFactor: number;
  activeAlert: string | null;
}

export interface ChernobogStateSnapshot {
  discovered: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  behaviorState: AetherChernobogBehaviorState;
  currentZone: ChernobogZoneId;
  awakened: boolean;
  scaleFactor: number;
  cherenkovOutputPct: number;
  barrierActive: boolean;
  beamFiring: boolean;
  stateTimer: number;
  cycleTimer: number;
  beamTimer: number;
  portalCooldown: number;
  conduitTransit: ChernobogConduitTransit | null;
  flightWaypointIdx: number;
  activeAlert: string | null;
  voraxisSuppressedRetreat?: boolean;
  energyDrainedByVoraxis?: boolean;
}

export function createInitialChernobogState(): ChernobogStateSnapshot {
  return {
    discovered: false,
    x: CHERNOBOG_CAVERN_SLEEP_POS.x,
    y: CHERNOBOG_CAVERN_SLEEP_POS.y,
    z: CHERNOBOG_CAVERN_SLEEP_POS.z,
    yaw: 0.28,
    pitch: 0,
    behaviorState: 'HADAL_DORMANCY',
    currentZone: 'deep_lake',
    awakened: false,
    scaleFactor: 1.0,
    cherenkovOutputPct: 14,
    barrierActive: false,
    beamFiring: false,
    stateTimer: 0,
    cycleTimer: 0,
    beamTimer: 0,
    portalCooldown: 0,
    conduitTransit: null,
    flightWaypointIdx: 0,
    activeAlert: null,
    voraxisSuppressedRetreat: false,
    energyDrainedByVoraxis: false,
  };
}

/**
 * Invoked by Voraxis (The Cataclysmic Apex) when Aether-Chernobog awakens:
 * instantly drains Chernobog to 0% Cherenkov energy ("energyless") and forces
 * a rapid retreat back to its original 150,000-ft cavern resting spot.
 */
export function triggerChernobogEnergyDrainAndRetreat(state: ChernobogStateSnapshot): void {
  state.cherenkovOutputPct = 0;
  state.barrierActive = false;
  state.beamFiring = false;
  state.conduitTransit = null;
  state.voraxisSuppressedRetreat = true;
  state.energyDrainedByVoraxis = true;
  state.activeAlert =
    'AETHER-CHERNOBOG DRAINED ENERGYLESS BY VORAXIS — FORCED RETREAT TO 150,000-FT CAVERN';
}

const _chernTransitPt = new THREE.Vector3();
const _chernTransitTan = new THREE.Vector3();

const RESERVOIR_FLIGHT_WAYPOINTS: Array<{
  zone: ChernobogZoneId;
  x: number;
  y: number;
  z: number;
}> = [
  { zone: 'deep_lake', x: -16, y: 128, z: -530 },
  { zone: 'primary_reservoir', x: -18, y: 112, z: -158 },
  { zone: 'secondary_reservoir', x: -12, y: 82, z: 112 },
  { zone: 'primary_reservoir', x: -14, y: 118, z: -135 },
  { zone: 'deep_lake', x: -12, y: 132, z: -568 },
];

/**
 * Pure simulation step for Aether-Chernobog (node-testable without WebGL).
 * Remains completely hidden (discovered: false) and asleep (HADAL_DORMANCY) at
 * 150,000-ft depth until a player/submarine/ROV/Bio-Vision probe enters the cavern
 * and discovers/disturbs it manually.
 */
export function stepChernobogSimulation(
  state: ChernobogStateSnapshot,
  input: ChernobogSimInput
): ChernobogSimResult {
  const dt = Math.min(Math.max(input.dt, 0.001), 0.1);
  state.stateTimer += dt;
  state.portalCooldown = Math.max(0, state.portalCooldown - dt);

  const dxP = input.probePos.x - state.x;
  const dyP = input.probePos.y - state.y;
  const dzP = input.probePos.z - state.z;
  const probeDistWorld = Math.hypot(dxP, dyP, dzP);
  const inCavern = input.probePos.y < HADAL_CAVERN_BOUNDS.ceilingY + 25 && input.probePos.z <= -330;
  const triggerRadius = inCavern
    ? CHERNOBOG_INTERRUPT_RADIUS_WORLD * 1.45
    : CHERNOBOG_INTERRUPT_RADIUS_WORLD;

  // Manual discovery check (never spoiled before reaching the 150,000-ft cavern or Bio-Vision close scan)
  if (!state.discovered) {
    const encounterDist = input.visionModeActive ? 205 : 158;
    if (inCavern && probeDistWorld <= encounterDist) {
      state.discovered = true;
    }
  }

  // 0. Voraxis Apex Suppression: Energyless Forced Retreat back to original 150,000-ft cavern
  if (state.voraxisSuppressedRetreat) {
    state.cherenkovOutputPct = 0;
    state.barrierActive = false;
    state.beamFiring = false;
    state.conduitTransit = null;
    state.scaleFactor = THREE.MathUtils.damp(state.scaleFactor, 1.0, 5.0, dt);

    const rdx = CHERNOBOG_CAVERN_SLEEP_POS.x - state.x;
    const rdy = CHERNOBOG_CAVERN_SLEEP_POS.y - state.y;
    const rdz = CHERNOBOG_CAVERN_SLEEP_POS.z - state.z;
    const retreatDist = Math.hypot(rdx, rdy, rdz);
    if (retreatDist <= 4.5) {
      state.x = CHERNOBOG_CAVERN_SLEEP_POS.x;
      state.y = CHERNOBOG_CAVERN_SLEEP_POS.y;
      state.z = CHERNOBOG_CAVERN_SLEEP_POS.z;
      state.yaw = 0.28;
      state.currentZone = 'deep_lake';
      state.awakened = false;
      state.voraxisSuppressedRetreat = false;
      state.energyDrainedByVoraxis = true;
      state.behaviorState = 'HADAL_DORMANCY';
      state.cherenkovOutputPct = 0;
      state.stateTimer = 0;
      state.activeAlert =
        'AETHER-CHERNOBOG ENERGYLESS (0%) — FORCED BACK TO ORIGINAL 150,000-FT RESTING SPOT';
    } else {
      const retreatSpeed = 120.0;
      const step = Math.min(retreatDist, retreatSpeed * dt);
      state.x += (rdx / retreatDist) * step;
      state.y += (rdy / retreatDist) * step;
      state.z += (rdz / retreatDist) * step;
      state.yaw = Math.atan2(rdx, rdz);
      state.currentZone = 'deep_lake';
      state.behaviorState = 'CAVERN_PATROL';
      state.activeAlert =
        'AETHER-CHERNOBOG DRAINED ENERGYLESS BY VORAXIS — RETREATING TO 150,000-FT CAVERN';
    }
    return {
      discovered: state.discovered,
      behaviorState: state.behaviorState,
      awakened: state.awakened,
      barrierActive: false,
      beamFiring: false,
      cherenkovOutputPct: 0,
      scaleFactor: state.scaleFactor,
      activeAlert: state.activeAlert,
    };
  }

  // 1. Always sleeps stealthily at 150,000-ft depth until player/submarine/organism interrupts its sleep
  if (!state.awakened) {
    const interrupted = probeDistWorld <= triggerRadius || (input.intruderCount ?? 0) > 0;
    if (!interrupted) {
      state.behaviorState = 'HADAL_DORMANCY';
      state.barrierActive = false;
      state.beamFiring = false;
      state.cherenkovOutputPct = state.energyDrainedByVoraxis
        ? 0
        : Math.round(14 + Math.sin(input.elapsed * 0.7) * 3);
      state.scaleFactor = THREE.MathUtils.damp(state.scaleFactor, 1.0, 4.0, dt);
      state.x = CHERNOBOG_CAVERN_SLEEP_POS.x;
      state.y = CHERNOBOG_CAVERN_SLEEP_POS.y + Math.sin(input.elapsed * 0.42) * 0.45;
      state.z = CHERNOBOG_CAVERN_SLEEP_POS.z;
      state.activeAlert = null;
      return {
        discovered: state.discovered,
        behaviorState: state.behaviorState,
        awakened: false,
        barrierActive: false,
        beamFiring: false,
        cherenkovOutputPct: state.cherenkovOutputPct,
        scaleFactor: state.scaleFactor,
        activeAlert: null,
      };
    }

    // Wake up!
    state.discovered = true;
    state.awakened = true;
    state.energyDrainedByVoraxis = false;
    state.behaviorState = 'CHERNOBOG_AWAKENING';
    state.stateTimer = 0;
    state.cycleTimer = 0;
    state.beamTimer = 5.5;
    state.barrierActive = true;
    state.beamFiring = false;
    state.activeAlert = 'AETHER-CHERNOBOG AWAKENING AT 150,000 FT — CHERENKOV FISSION REACTOR SURGING';
  }

  let targetX = state.x;
  let targetY = state.y;
  let targetZ = state.z;
  let moveSpeed = 14.0;
  let targetScale = 1.0;

  const cfg = input.conduitTransfer;

  // 2. Cup Spillway Bidirectional Suction Shrink (260m Titan compresses cleanly inside 29m pipes!)
  if (state.conduitTransit && cfg?.enabled) {
    const tr = state.conduitTransit;
    const isLakePipe = tr.conduit === 'lake_to_primary';
    const curve = isLakePipe ? cfg.lakeCurve : cfg.primaryCurve;
    const flowM3s = isLakePipe ? cfg.lakeCupFlowM3s : cfg.primaryCupFlowM3s;
    const progressRate = (0.13 + Math.min(0.16, flowM3s * 0.002)) * tr.direction;
    tr.progress += progressRate * dt;

    targetScale = 0.17;
    state.scaleFactor = THREE.MathUtils.damp(state.scaleFactor, targetScale, 8.5, dt);
    state.behaviorState = 'CONDUIT_SHRUNK_TRANSIT';
    state.barrierActive = true;
    state.beamFiring = false;
    state.cherenkovOutputPct = 88;
    state.activeAlert = `AETHER-CHERNOBOG CUP SPILLWAY SUCTION (${Math.round(state.scaleFactor * 100)}% SCALE · ${tr.fromZone.replace('_', ' ').toUpperCase()} → ${tr.toZone.replace('_', ' ').toUpperCase()})`;

    if (tr.progress >= 1.0 || tr.progress <= 0.0) {
      const endT = tr.direction === 1 ? 1.0 : 0.0;
      curve.getPointAt(endT, _chernTransitPt);
      curve.getTangentAt(endT, _chernTransitTan);
      if (tr.direction === -1) _chernTransitTan.negate();

      if (tr.direction === 1) {
        const outlet = isLakePipe ? cfg.lakeOutletPos : cfg.primaryOutletPos;
        state.x = outlet.x + 12;
        state.y = outlet.y + 8;
        state.z = outlet.z + 10;
      } else {
        const cup = isLakePipe ? cfg.lakeCupCenter : cfg.primaryCupCenter;
        state.x = cup.x + 18;
        state.y = cup.y + 6;
        state.z = cup.z - 16;
      }
      state.yaw = Math.atan2(_chernTransitTan.x, _chernTransitTan.z);
      state.currentZone = tr.toZone;
      state.conduitTransit = null;
      state.portalCooldown = 14.0;
      state.behaviorState = 'RESERVOIR_FLIGHT';
      state.stateTimer = 0;
      cfg.onChernobogTransited?.(tr.fromZone, tr.toZone, tr.direction);
    } else {
      const p = THREE.MathUtils.clamp(tr.progress, 0.0, 1.0);
      curve.getPointAt(p, _chernTransitPt);
      curve.getTangentAt(p, _chernTransitTan);
      if (tr.direction === -1) _chernTransitTan.negate();
      state.x = _chernTransitPt.x;
      state.y = _chernTransitPt.y;
      state.z = _chernTransitPt.z;
      state.yaw = Math.atan2(_chernTransitTan.x, _chernTransitTan.z);
    }

    return {
      discovered: state.discovered,
      behaviorState: state.behaviorState,
      awakened: state.awakened,
      barrierActive: state.barrierActive,
      beamFiring: state.beamFiring,
      cherenkovOutputPct: state.cherenkovOutputPct,
      scaleFactor: state.scaleFactor,
      activeAlert: state.activeAlert,
    };
  }

  // Smoothly restore full 260m scale when outside pipe
  state.scaleFactor = THREE.MathUtils.damp(state.scaleFactor, 1.0, 3.2, dt);

  // Check passive Cup Spillway suction if Chernobog hovers low over either Morning Glory opening
  if (cfg?.enabled && state.portalCooldown <= 0 && state.y > 25 && state.y < 120) {
    if (state.currentZone === 'deep_lake') {
      const distCup = Math.hypot(cfg.lakeCupCenter.x - state.x, cfg.lakeCupCenter.z - state.z);
      if (distCup < 26 && Math.abs(state.y - cfg.lakeCupCenter.y) < 34) {
        state.conduitTransit = {
          conduit: 'lake_to_primary',
          direction: 1,
          fromZone: 'deep_lake',
          toZone: 'primary_reservoir',
          progress: 0.02,
        };
      }
    } else if (state.currentZone === 'primary_reservoir') {
      const distCup = Math.hypot(cfg.primaryCupCenter.x - state.x, cfg.primaryCupCenter.z - state.z);
      if (distCup < 26 && Math.abs(state.y - cfg.primaryCupCenter.y) < 34) {
        state.conduitTransit = {
          conduit: 'primary_to_secondary',
          direction: 1,
          fromZone: 'primary_reservoir',
          toZone: 'secondary_reservoir',
          progress: 0.02,
        };
      }
    }
  }

  // 3. Awakened State Progression:
  //    CHERNOBOG_AWAKENING (3.5s) -> GAMMA_BARRIER_SURGE (7s) -> CAVERN_PATROL (11s) -> WINGED_ASCENT -> RESERVOIR_FLIGHT
  if (state.behaviorState === 'CHERNOBOG_AWAKENING') {
    targetX = CHERNOBOG_CAVERN_SLEEP_POS.x;
    targetY = CHERNOBOG_CAVERN_SLEEP_POS.y + 8;
    targetZ = CHERNOBOG_CAVERN_SLEEP_POS.z;
    moveSpeed = 6.0;
    state.barrierActive = true;
    state.beamFiring = false;
    state.cherenkovOutputPct = Math.round(55 + Math.min(45, state.stateTimer * 12));
    state.activeAlert = 'AETHER-CHERNOBOG ROUSING — HEXAGONAL MAGNETO-PLASMA BARRIER ONLINE';
    if (state.stateTimer >= 3.5) {
      state.behaviorState = 'GAMMA_BARRIER_SURGE';
      state.stateTimer = 0;
      state.beamTimer = 6.5;
      state.beamFiring = true;
      state.cherenkovOutputPct = 100;
    }
  } else if (state.behaviorState === 'GAMMA_BARRIER_SURGE') {
    targetX = CHERNOBOG_CAVERN_SLEEP_POS.x + Math.sin(input.elapsed * 0.35) * 28;
    targetY = HADAL_CAVERN_BOUNDS.floorY + 34;
    targetZ = CHERNOBOG_CAVERN_SLEEP_POS.z + Math.cos(input.elapsed * 0.35) * 28;
    moveSpeed = 12.0;
    state.barrierActive = true;
    state.beamFiring = true;
    state.cherenkovOutputPct = 100;
    state.activeAlert = 'GAMMA-PLASMA CAVITATION BEAM FIRING — HEXAGONAL BARRIER AT MAXIMUM FLUX';
    if (probeDistWorld > 8) {
      state.yaw = Math.atan2(dxP, dzP);
    }
    if (state.stateTimer >= 7.0) {
      state.behaviorState = 'CAVERN_PATROL';
      state.stateTimer = 0;
      state.beamFiring = false;
    }
  } else if (state.behaviorState === 'CAVERN_PATROL') {
    const ang = input.elapsed * 0.24;
    targetX = ABYSSAL_SHAFT_CENTER.x + Math.cos(ang) * 84;
    targetY = HADAL_CAVERN_BOUNDS.floorY + 46 + Math.sin(input.elapsed * 0.6) * 14;
    targetZ = ABYSSAL_SHAFT_CENTER.z + Math.sin(ang) * 84;
    moveSpeed = 24.0;
    state.barrierActive = true;
    state.beamFiring = Math.sin(input.elapsed * 0.7) > 0.65;
    state.cherenkovOutputPct = state.beamFiring ? 96 : 78;
    state.activeAlert = '150,000-FT HADAL SOVEREIGN PATROLLING CAVERN DOME';
    if (state.stateTimer >= 11.0) {
      state.behaviorState = 'WINGED_ASCENT';
      state.stateTimer = 0;
      state.beamFiring = false;
    }
  } else if (state.behaviorState === 'WINGED_ASCENT') {
    targetX = ABYSSAL_SHAFT_CENTER.x;
    targetZ = ABYSSAL_SHAFT_CENTER.z;
    const reachedShaftCenter = Math.hypot(state.x - targetX, state.z - targetZ) < 16;
    targetY = reachedShaftCenter ? DEEP_LAKE_BOUNDS.waterSurfaceY + 26 : state.y;
    moveSpeed = 38.0;
    state.barrierActive = true;
    state.beamFiring = false;
    state.cherenkovOutputPct = 86;
    state.activeAlert = 'COLOSSAL WINGS UNFURLING — ASCENDING 76m ABYSSAL SHAFT TOWARD RESERVOIRS';
    if (state.y >= DEEP_LAKE_BOUNDS.waterSurfaceY + 18) {
      state.behaviorState = 'RESERVOIR_FLIGHT';
      state.stateTimer = 0;
      state.flightWaypointIdx = 0;
    }
  } else {
    // RESERVOIR_FLIGHT across Deep Lake, Primary Reservoir & Secondary Reservoir
    const wp = RESERVOIR_FLIGHT_WAYPOINTS[state.flightWaypointIdx % RESERVOIR_FLIGHT_WAYPOINTS.length];
    targetX = wp.x + Math.sin(input.elapsed * 0.35) * 16;
    targetY = wp.y + Math.sin(input.elapsed * 0.7) * 5;
    targetZ = wp.z + Math.cos(input.elapsed * 0.3) * 14;
    moveSpeed = 34.0;
    state.currentZone = wp.zone;
    state.barrierActive = true;
    state.beamFiring = Math.sin(input.elapsed * 0.55) > 0.72;
    state.cherenkovOutputPct = state.beamFiring ? 98 : 82;
    state.activeAlert = `WINGED FLIGHT OVER ${wp.zone.replace('_', ' ').toUpperCase()} — ALL CREATURES SCATTERING`;

    const distWp = Math.hypot(wp.x - state.x, wp.y - state.y, wp.z - state.z);
    if (distWp < 22 || state.stateTimer > 14.0) {
      state.flightWaypointIdx = (state.flightWaypointIdx + 1) % RESERVOIR_FLIGHT_WAYPOINTS.length;
      state.stateTimer = 0;
    }
  }

  // Smooth kinematics toward target
  const toX = targetX - state.x;
  const toY = targetY - state.y;
  const toZ = targetZ - state.z;
  const distTo = Math.hypot(toX, toY, toZ);
  if (distTo > 0.4) {
    const step = Math.min(distTo, moveSpeed * dt);
    state.x += (toX / distTo) * step;
    state.y += (toY / distTo) * step;
    state.z += (toZ / distTo) * step;
    if (!state.beamFiring && Math.hypot(toX, toZ) > 0.8) {
      const desiredYaw = Math.atan2(toX, toZ);
      let diff = desiredYaw - state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.yaw += diff * Math.min(1, dt * 3.0);
    }
  }

  return {
    discovered: state.discovered,
    behaviorState: state.behaviorState,
    awakened: state.awakened,
    barrierActive: state.barrierActive,
    beamFiring: state.beamFiring,
    cherenkovOutputPct: state.cherenkovOutputPct,
    scaleFactor: state.scaleFactor,
    activeAlert: state.activeAlert,
  };
}

// ============================================================================
// PROCEDURAL PBR TEXTURES (DOM-free DataTexture for Node.js + WebGL parity)
// ============================================================================

function createObsidianScaleTextures(): {
  albedoMap: THREE.DataTexture;
  bumpMap: THREE.DataTexture;
} {
  const size = 128;
  const albedoData = new Uint8Array(size * size * 4);
  const bumpData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Interlocking hexagonal/diamond reptile armor scales
      const row = Math.floor(y / 16);
      const shiftX = (row % 2) * 8;
      const sx = ((x + shiftX) % 16) / 16 - 0.5;
      const sy = (y % 16) / 16 - 0.5;
      const dist = Math.hypot(sx * 1.15, sy * 1.35);
      const rim = THREE.MathUtils.clamp(1.0 - dist * 1.65, 0, 1);
      const ridge = Math.pow(rim, 0.65);
      const microNoise =
        (Math.sin(x * 0.67 + y * 0.43) * 0.5 + 0.5) * 0.12 +
        (Math.cos(x * 1.3 - y * 0.9) * 0.5 + 0.5) * 0.08;

      const shade = THREE.MathUtils.clamp(0.14 + ridge * 0.24 + microNoise, 0.06, 0.58);
      const idx = (y * size + x) * 4;
      albedoData[idx] = Math.round(shade * 145);
      albedoData[idx + 1] = Math.round(shade * 165);
      albedoData[idx + 2] = Math.round(shade * 215);
      albedoData[idx + 3] = 255;

      const bVal = Math.round(THREE.MathUtils.clamp(ridge * 0.85 + microNoise, 0, 1) * 255);
      bumpData[idx] = bVal;
      bumpData[idx + 1] = bVal;
      bumpData[idx + 2] = bVal;
      bumpData[idx + 3] = 255;
    }
  }

  const albedoMap = new THREE.DataTexture(albedoData, size, size, THREE.RGBAFormat);
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.repeat.set(3, 3);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.needsUpdate = true;

  const bumpMap = new THREE.DataTexture(bumpData, size, size, THREE.RGBAFormat);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.needsUpdate = true;

  return { albedoMap, bumpMap };
}

function createWingMembraneTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      // Organic radiating vascular ribs & dark leather grain
      const veinA = Math.exp(-Math.pow(Math.sin((u * 3.5 + v * 0.4) * Math.PI), 2) * 24);
      const veinB = Math.exp(-Math.pow(Math.sin((u * 8.0 - v * 2.2) * Math.PI), 2) * 32) * 0.55;
      const leather = (Math.sin(x * 0.45) * Math.cos(y * 0.52) * 0.5 + 0.5) * 0.15;
      const veinBoost = veinA * 0.42 + veinB * 0.25;

      // Scalloped trailing edge near v > 0.86
      const scallopEdge = 0.88 + Math.sin(u * Math.PI * 5.0) * 0.09;
      const alpha = v > scallopEdge ? 0 : 245;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(48 + veinBoost * 95 + leather * 28);
      data[idx + 1] = Math.round(32 + veinBoost * 65 + leather * 20);
      data[idx + 2] = Math.round(62 + veinBoost * 155 + leather * 34);
      data[idx + 3] = alpha;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper to create a swept scalloped dragon-wing membrane panel between two finger bones.
 */
function createScallopedWingPanel(
  pOrigin: THREE.Vector3,
  pTipA: THREE.Vector3,
  pTipB: THREE.Vector3,
  scallopDip: number
): THREE.BufferGeometry {
  const midAB = new THREE.Vector3()
    .addVectors(pTipA, pTipB)
    .multiplyScalar(0.5)
    .add(new THREE.Vector3(0, scallopDip, scallopDip * 0.4));
  const midOA = new THREE.Vector3().lerpVectors(pOrigin, pTipA, 0.52);
  const midOB = new THREE.Vector3().lerpVectors(pOrigin, pTipB, 0.52);
  const center = new THREE.Vector3()
    .addVectors(pOrigin, midAB)
    .multiplyScalar(0.5)
    .add(new THREE.Vector3(0, 1.4, -0.8));

  const pts = [pOrigin, midOA, pTipA, midAB, pTipB, midOB, center];
  const positions: number[] = [];
  const uvs: number[] = [];
  const uvCoords: Array<[number, number]> = [
    [0.5, 0.0],
    [0.2, 0.48],
    [0.0, 0.92],
    [0.5, 0.78],
    [1.0, 0.92],
    [0.8, 0.48],
    [0.5, 0.48],
  ];

  // Fan triangles around center vertex (index 6)
  const tris: Array<[number, number, number]> = [
    [0, 1, 6],
    [1, 2, 6],
    [2, 3, 6],
    [3, 4, 6],
    [4, 5, 6],
    [5, 0, 6],
  ];
  for (const [a, b, c] of tris) {
    for (const i of [a, b, c]) {
      positions.push(pts[i].x, pts[i].y, pts[i].z);
      uvs.push(uvCoords[i][0], uvCoords[i][1]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export interface ChernobogRigHandles {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  limbs: THREE.Group[];
  tailSegments: THREE.Group[];
  barrierGroup: THREE.Group;
  barrierUniforms: { uTime: { value: number }; uSurge: { value: number } };
  beamGroup: THREE.Group;
  beamUniforms: { uTime: { value: number }; uPulse: { value: number } };
  crystalMats: THREE.MeshStandardMaterial[];
  eyeMat: THREE.MeshStandardMaterial;
  auraLight: THREE.PointLight;
  visionOutlineMesh: THREE.Mesh;
  visionOutlineMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

/**
 * Builds the hyper-realistic 260m-equivalent (84u height) procedural 3D Aether-Chernobog:
 * - Sculpted muscular obsidian & lead-scaled dragon-juggernaut torso with overlapping dorsal/ventral armor scutes
 * - S-curved 6-segment armored neck, ridged curved horns, 28 curved fangs, glowing eyes & throat focusing lens
 * - Jagged translucent Cherenkov blue & nuclear violet crystalline reactor spine clusters
 * - Colossal 136u articulated bat-dragon wings with 4 curved finger-spars & scalloped veined membranes
 * - 4 pillar-like muscular clawed limbs & 10-segment spiked tail with blade fin
 * - Custom GLSL Hexagonal Magneto-Plasma Barrier & Volumetric Gamma-Plasma Cavitation Beam
 */
export function buildAetherChernobogRig(): ChernobogRigHandles {
  const root = new THREE.Group();
  root.name = 'AetherChernobog_HadalSovereign';
  const disposables: Array<{ dispose: () => void }> = [];

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const { albedoMap, bumpMap } = createObsidianScaleTextures();
  const wingMemTex = createWingMembraneTexture();
  disposables.push(albedoMap, bumpMap, wingMemTex);

  const obsidianArmorMat = new THREE.MeshStandardMaterial({
    color: 0x222938,
    map: albedoMap,
    bumpMap,
    bumpScale: 0.55,
    roughness: 0.58,
    metalness: 0.38,
  });
  const leadPlateMat = new THREE.MeshStandardMaterial({
    color: 0x353f54,
    map: albedoMap,
    bumpMap,
    bumpScale: 0.42,
    roughness: 0.48,
    metalness: 0.52,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    bumpMap,
    bumpScale: 0.35,
    roughness: 0.45,
    metalness: 0.28,
  });
  const teethMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.25,
    metalness: 0.25,
  });
  const wingMembraneMat = new THREE.MeshStandardMaterial({
    map: wingMemTex,
    roughness: 0.72,
    metalness: 0.14,
    emissive: 0x3b0764,
    emissiveIntensity: 0.18,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  });
  const cherenkovMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.2,
    transparent: true,
    opacity: 0.9,
  });
  const violetReactorMat = new THREE.MeshStandardMaterial({
    color: 0xd8b4fe,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.2,
    transparent: true,
    opacity: 0.9,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xf5f3ff,
    emissive: 0xa855f7,
    emissiveIntensity: 0.45,
    roughness: 0.08,
  });
  disposables.push(
    obsidianArmorMat,
    leadPlateMat,
    hornMat,
    teethMat,
    wingMembraneMat,
    cherenkovMat,
    violetReactorMat,
    eyeMat
  );

  // 1. Sculpted Muscular Torso, Interlocking Ventral Chest Scutes & Dorsal Carapace
  const torsoProfile = [
    new THREE.Vector2(0.0, -19.5),
    new THREE.Vector2(6.8, -17.5),
    new THREE.Vector2(9.2, -10.5),
    new THREE.Vector2(10.8, -2.0),
    new THREE.Vector2(13.2, 6.5),
    new THREE.Vector2(12.2, 13.5),
    new THREE.Vector2(8.6, 18.0),
    new THREE.Vector2(0.0, 19.8),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 16);
  torsoGeo.rotateX(Math.PI / 2);
  torsoGeo.scale(1.06, 0.92, 1.0);
  const torso = new THREE.Mesh(torsoGeo, obsidianArmorMat);
  torso.position.set(0, 26, 0);
  bodyGroup.add(torso);
  disposables.push(torsoGeo);

  // Overlapping curved ventral breastplate scutes
  const bellyPlateGeo = new THREE.CylinderGeometry(11.4, 10.6, 4.6, 12, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
  bellyPlateGeo.rotateX(Math.PI / 2);
  const dorsalPlateGeo = new THREE.CylinderGeometry(11.8, 12.6, 5.4, 12, 1, false, Math.PI * 0.58, Math.PI * 0.84);
  dorsalPlateGeo.rotateX(Math.PI / 2);
  disposables.push(bellyPlateGeo, dorsalPlateGeo);

  for (let i = 0; i < 6; i++) {
    const bp = new THREE.Mesh(bellyPlateGeo, leadPlateMat);
    bp.position.set(0, 24.5 - Math.abs(i - 2.5) * 0.7, 13.0 - i * 5.2);
    bp.scale.setScalar(1.02 - i * 0.04);
    bodyGroup.add(bp);

    const dp = new THREE.Mesh(dorsalPlateGeo, obsidianArmorMat);
    dp.position.set(0, 27.4 - i * 0.35, 13.2 - i * 5.2);
    dp.scale.setScalar(1.04 - i * 0.045);
    bodyGroup.add(dp);
  }

  // Thoracic biological fission heart visible behind rib cage slats
  const chestCoreGeo = new THREE.IcosahedronGeometry(5.0, 1);
  const chestCore = new THREE.Mesh(chestCoreGeo, cherenkovMat);
  chestCore.position.set(0, 25.5, 11.5);
  bodyGroup.add(chestCore);
  disposables.push(chestCoreGeo);

  // Jagged Multi-Shard Dorsal Crystalline Reactor Spines (twin staggered rows like artwork)
  const shardGeoA = new THREE.ConeGeometry(1.9, 14.5, 5);
  const shardGeoB = new THREE.ConeGeometry(1.25, 10.0, 5);
  disposables.push(shardGeoA, shardGeoB);
  const addCrystalCluster = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    scale: number,
    tiltX: number
  ) => {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.x = tiltX;
    grp.scale.setScalar(scale);
    const main = new THREE.Mesh(shardGeoA, cherenkovMat);
    main.position.y = 5.5;
    const left = new THREE.Mesh(shardGeoB, violetReactorMat);
    left.position.set(-1.3, 3.8, -0.6);
    left.rotation.z = 0.28;
    const right = new THREE.Mesh(shardGeoB, cherenkovMat);
    right.position.set(1.3, 4.1, 0.4);
    right.rotation.z = -0.26;
    grp.add(main, left, right);
    parent.add(grp);
  };

  for (let i = 0; i < 7; i++) {
    const sc = i === 1 || i === 2 ? 1.25 : 0.95 - i * 0.06;
    addCrystalCluster(bodyGroup, -1.9, 36.2 - i * 0.5, 12.5 - i * 4.5, sc, -0.42);
    addCrystalCluster(bodyGroup, 1.9, 36.2 - i * 0.5, 12.5 - i * 4.5, sc * 0.92, -0.42);
  }

  // 2. S-Curved 6-Segment Muscular Neck & Fierce Horn-Crowned Dragon Skull
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 32, 15);
  bodyGroup.add(neckGroup);

  const neckSegGeo = new THREE.CylinderGeometry(5.2, 6.8, 7.6, 12);
  const neckCollarGeo = new THREE.TorusGeometry(5.6, 0.95, 7, 14);
  disposables.push(neckSegGeo, neckCollarGeo);

  for (let n = 0; n < 6; n++) {
    const t = n / 5;
    const seg = new THREE.Mesh(neckSegGeo, n % 2 === 0 ? obsidianArmorMat : leadPlateMat);
    const nx = 0;
    const ny = 4.0 + n * 4.7;
    const nz = 2.0 + n * 2.5 - Math.sin(t * Math.PI) * 2.2;
    seg.position.set(nx, ny, nz);
    seg.rotation.x = 0.42 - t * 0.28;
    seg.scale.setScalar(1.08 - t * 0.28);
    neckGroup.add(seg);

    const collar = new THREE.Mesh(neckCollarGeo, n % 2 === 0 ? leadPlateMat : obsidianArmorMat);
    collar.position.set(nx, ny + 1.4, nz + 0.8);
    collar.rotation.x = Math.PI * 0.62 - t * 0.18;
    collar.scale.setScalar(1.04 - t * 0.28);
    neckGroup.add(collar);

    if (n % 2 === 0) {
      addCrystalCluster(neckGroup, 0, ny + 1.8, nz - 3.6, 0.58 - t * 0.14, -0.58);
    }
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 29.5, 14.5);
  neckGroup.add(headGroup);

  const skullGeo = new THREE.DodecahedronGeometry(6.8, 1);
  skullGeo.scale(0.88, 0.68, 1.35);
  const snoutGeo = new THREE.CylinderGeometry(2.6, 4.4, 12.5, 8);
  snoutGeo.rotateX(Math.PI / 2);
  snoutGeo.scale(1.05, 0.64, 1.0);
  const crestGeo = new THREE.ConeGeometry(1.3, 6.2, 5);
  const toothGeo = new THREE.ConeGeometry(0.42, 2.3, 5);
  const eyeGeo = new THREE.SphereGeometry(1.05, 10, 10);
  const lensGeo = new THREE.SphereGeometry(2.8, 14, 12);
  disposables.push(skullGeo, snoutGeo, crestGeo, toothGeo, eyeGeo, lensGeo);

  const skull = new THREE.Mesh(skullGeo, obsidianArmorMat);
  skull.position.set(0, 2.2, 2.8);
  headGroup.add(skull);

  const snout = new THREE.Mesh(snoutGeo, leadPlateMat);
  snout.position.set(0, 1.5, 11.8);
  headGroup.add(snout);

  // Swept-back curved ridged dragon horns + cheek spikes
  for (const side of [-1, 1]) {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 3.8, 4.8, 0.5),
      new THREE.Vector3(side * 6.5, 8.6, -5.2),
      new THREE.Vector3(side * 8.2, 11.8, -12.8),
      new THREE.Vector3(side * 6.8, 13.4, -18.8),
    ]);
    const curvedHornGeo = new THREE.TubeGeometry(hornCurve, 16, 1.15, 7, false);
    // Taper horn vertices smoothly toward tip
    const posAttr = curvedHornGeo.getAttribute('position');
    for (let i = 0; i < posAttr.count; i++) {
      const hz = posAttr.getZ(i);
      const taper = THREE.MathUtils.clamp(1.0 - (-hz / 20.0) * 0.78, 0.18, 1.0);
      const center = hornCurve.getPointAt(THREE.MathUtils.clamp(-hz / 19.0, 0, 1));
      posAttr.setXYZ(
        i,
        center.x + (posAttr.getX(i) - center.x) * taper,
        center.y + (posAttr.getY(i) - center.y) * taper,
        hz
      );
    }
    curvedHornGeo.computeVertexNormals();
    const curvedHorn = new THREE.Mesh(curvedHornGeo, hornMat);
    headGroup.add(curvedHorn);
    disposables.push(curvedHornGeo);

    const browHorn = new THREE.Mesh(crestGeo, violetReactorMat);
    browHorn.position.set(side * 4.2, 5.2, 3.2);
    browHorn.rotation.set(-0.92, side * 0.24, -side * 0.32);
    headGroup.add(browHorn);

    const cheekSpike = new THREE.Mesh(crestGeo, hornMat);
    cheekSpike.position.set(side * 5.2, 0.4, 2.2);
    cheekSpike.scale.setScalar(0.7);
    cheekSpike.rotation.set(-1.3, side * 0.35, -side * 0.55);
    headGroup.add(cheekSpike);

    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 4.1, 3.1, 7.6);
    eye.scale.set(0.8, 0.7, 1.35);
    headGroup.add(eye);
  }

  // Upper jaw interlocking fangs (14 teeth)
  for (let t = 0; t < 7; t++) {
    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(toothGeo, teethMat);
      const zOff = 7.4 + t * 1.55;
      const xOff = side * (3.1 - t * 0.19);
      fang.position.set(xOff, -0.65, zOff);
      fang.rotation.x = Math.PI + 0.14;
      fang.scale.setScalar(t === 1 || t === 5 ? 1.28 : 0.88);
      headGroup.add(fang);
    }
  }

  // Hinged Lower Jaw with 14 teeth & chin spikes
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.8, 3.5);
  headGroup.add(jawGroup);

  const lowerJawGeo = new THREE.CylinderGeometry(2.1, 3.8, 13.5, 8);
  lowerJawGeo.rotateX(Math.PI / 2);
  lowerJawGeo.scale(1.0, 0.52, 1.0);
  const lowerJaw = new THREE.Mesh(lowerJawGeo, leadPlateMat);
  lowerJaw.position.set(0, -1.2, 7.2);
  jawGroup.add(lowerJaw);
  disposables.push(lowerJawGeo);

  const chinSpikes = new THREE.Mesh(crestGeo, hornMat);
  chinSpikes.position.set(0, -3.1, 12.2);
  chinSpikes.rotation.x = Math.PI * 0.72;
  chinSpikes.scale.setScalar(0.62);
  jawGroup.add(chinSpikes);

  for (let t = 0; t < 7; t++) {
    for (const side of [-1, 1]) {
      const lFang = new THREE.Mesh(toothGeo, teethMat);
      lFang.position.set(side * (2.6 - t * 0.16), 0.15, 4.5 + t * 1.4);
      lFang.rotation.x = -0.15;
      lFang.scale.setScalar(t === 5 ? 1.2 : 0.8);
      jawGroup.add(lFang);
    }
  }

  // Biological throat focusing lens
  const throatLens = new THREE.Mesh(lensGeo, violetReactorMat);
  throatLens.position.set(0, 0.4, 7.2);
  headGroup.add(throatLens);

  // 3. Four Colossal Muscular Pillar-Like Clawed Limbs
  const limbs: THREE.Group[] = [];
  const shoulderGeo = new THREE.DodecahedronGeometry(6.4, 1);
  const bicepGeo = new THREE.CylinderGeometry(4.4, 3.6, 16, 10);
  const forearmGeo = new THREE.CylinderGeometry(3.5, 4.1, 15.5, 10);
  const footGeo = new THREE.CylinderGeometry(4.8, 5.6, 3.2, 8);
  const clawGeo = new THREE.ConeGeometry(0.95, 4.8, 5);
  disposables.push(shoulderGeo, bicepGeo, forearmGeo, footGeo, clawGeo);

  const limbCoords: Array<[number, number, number]> = [
    [-12.8, 22, 11],
    [12.8, 22, 11],
    [-12.0, 21, -13],
    [12.0, 21, -13],
  ];
  for (const [lx, ly, lz] of limbCoords) {
    const limb = new THREE.Group();
    limb.position.set(lx, ly, lz);

    const shoulder = new THREE.Mesh(shoulderGeo, obsidianArmorMat);
    shoulder.scale.set(0.95, 1.05, 1.15);
    limb.add(shoulder);

    const uLeg = new THREE.Mesh(bicepGeo, leadPlateMat);
    uLeg.position.set(0, -8, -0.5);
    uLeg.rotation.x = -0.14;
    limb.add(uLeg);

    const lLeg = new THREE.Mesh(forearmGeo, obsidianArmorMat);
    lLeg.position.set(0, -18, 2.2);
    lLeg.rotation.x = 0.18;
    limb.add(lLeg);

    const foot = new THREE.Mesh(footGeo, leadPlateMat);
    foot.position.set(0, -24.5, 3.8);
    limb.add(foot);

    // Lateral crystal armor spurs on limbs (matches artwork)
    addCrystalCluster(limb, Math.sign(lx) * 3.8, -14, 1.2, 0.56, 0.35);

    for (let c = 0; c < 4; c++) {
      const ang = (c - 1.5) * 0.34;
      const claw = new THREE.Mesh(clawGeo, hornMat);
      claw.position.set(Math.sin(ang) * 4.4, -25.0, 6.2 + Math.cos(ang) * 2.4);
      claw.rotation.set(Math.PI * 0.44, ang, 0);
      limb.add(claw);
    }

    bodyGroup.add(limb);
    limbs.push(limb);
  }

  // 4. Ten-Segment Muscular Spiked Tail with Spade Blade Fin
  const tailSegments: THREE.Group[] = [];
  let prevTailParent: THREE.Group = bodyGroup;
  const tailBladeGeo = new THREE.OctahedronGeometry(4.2, 0);
  tailBladeGeo.scale(0.35, 1.1, 2.2);
  disposables.push(tailBladeGeo);

  for (let s = 0; s < 10; s++) {
    const segGrp = new THREE.Group();
    segGrp.position.set(0, s === 0 ? 22 : -0.25, s === 0 ? -17 : -7.6);
    const radiusTop = Math.max(0.8, 6.8 - s * 0.62);
    const radiusBot = Math.max(0.55, 6.0 - s * 0.6);
    const segGeo = new THREE.CylinderGeometry(radiusBot, radiusTop, 8.6, 10);
    const segMesh = new THREE.Mesh(segGeo, s % 2 === 0 ? obsidianArmorMat : leadPlateMat);
    segMesh.rotation.x = Math.PI / 2;
    segMesh.position.z = -3.8;
    segGrp.add(segMesh);
    disposables.push(segGeo);

    if (s % 2 === 0 && s < 8) {
      addCrystalCluster(segGrp, 0, radiusTop + 0.5, -3.8, Math.max(0.3, 0.68 - s * 0.06), -0.45);
    }
    if (s === 9) {
      const blade = new THREE.Mesh(tailBladeGeo, hornMat);
      blade.position.set(0, 0.4, -9.2);
      segGrp.add(blade);
    }

    prevTailParent.add(segGrp);
    tailSegments.push(segGrp);
    prevTailParent = segGrp;
  }

  // 5. Colossal Articulated Bat-Dragon Wings (~136u Wingspan, 4 Curved Finger Spars + Scalloped Membranes)
  const buildWing = (side: -1 | 1): THREE.Group => {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 9.5, 35.5, 5.5);

    const armBoneGeo = new THREE.CylinderGeometry(1.7, 2.4, 24, 9);
    const foreArmGeo = new THREE.CylinderGeometry(1.3, 1.8, 22, 9);
    const thumbClawGeo = new THREE.ConeGeometry(1.1, 6.5, 6);
    disposables.push(armBoneGeo, foreArmGeo, thumbClawGeo);

    const pShoulder = new THREE.Vector3(0, 0, 0);
    const pElbow = new THREE.Vector3(side * 15, 9, -7);
    const pWrist = new THREE.Vector3(side * 30, 18, 2);

    const upperArm = new THREE.Mesh(armBoneGeo, obsidianArmorMat);
    upperArm.position.copy(pShoulder).lerp(pElbow, 0.5);
    upperArm.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      pElbow.clone().sub(pShoulder).normalize()
    );
    wingPivot.add(upperArm);

    const foreArm = new THREE.Mesh(foreArmGeo, leadPlateMat);
    foreArm.position.copy(pElbow).lerp(pWrist, 0.5);
    foreArm.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      pWrist.clone().sub(pElbow).normalize()
    );
    wingPivot.add(foreArm);

    const thumbClaw = new THREE.Mesh(thumbClawGeo, hornMat);
    thumbClaw.position.copy(pWrist).add(new THREE.Vector3(side * 1.2, 3.0, 2.2));
    thumbClaw.rotation.set(0.45, 0, -side * 0.28);
    wingPivot.add(thumbClaw);

    // 4 curved finger spars radiating outward from wrist
    const fingerTips = [
      new THREE.Vector3(side * 66, 20, -4),
      new THREE.Vector3(side * 62, 7, -18),
      new THREE.Vector3(side * 46, -6, -24),
      new THREE.Vector3(side * 24, -12, -22),
    ];
    for (const tip of fingerTips) {
      const mid = new THREE.Vector3().lerpVectors(pWrist, tip, 0.5).add(new THREE.Vector3(0, 3.5, 1.5));
      const fCurve = new THREE.CatmullRomCurve3([pWrist, mid, tip]);
      const sparGeo = new THREE.TubeGeometry(fCurve, 12, 0.85, 6, false);
      const spar = new THREE.Mesh(sparGeo, leadPlateMat);
      wingPivot.add(spar);
      disposables.push(sparGeo);
    }

    // Scalloped veined wing membranes between wrist-to-finger panels & body flank
    const panelPairs: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, number]> = [
      [pWrist, fingerTips[0], fingerTips[1], -3.2],
      [pWrist, fingerTips[1], fingerTips[2], -3.8],
      [pWrist, fingerTips[2], fingerTips[3], -3.0],
      [pElbow, fingerTips[3], new THREE.Vector3(side * 3, -10, -18), -2.4],
    ];
    for (const [org, tA, tB, dip] of panelPairs) {
      const panelGeo = createScallopedWingPanel(org, tA, tB, dip);
      const panel = new THREE.Mesh(panelGeo, wingMembraneMat);
      wingPivot.add(panel);
      disposables.push(panelGeo);
    }

    bodyGroup.add(wingPivot);
    return wingPivot;
  };
  const leftWingPivot = buildWing(-1);
  const rightWingPivot = buildWing(1);

  // 6. Custom GLSL Hexagonal Magneto-Plasma Barrier Dome
  const barrierGroup = new THREE.Group();
  barrierGroup.position.set(0, 26, 2);
  barrierGroup.visible = false;
  root.add(barrierGroup);

  const barrierUniforms = {
    uTime: { value: 0 },
    uSurge: { value: 1.0 },
  };
  const hexDomeGeo = new THREE.SphereGeometry(52, 40, 28);
  const hexDomeMat = new THREE.ShaderMaterial({
    uniforms: barrierUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vLocalPos;
      varying vec3 vViewDir;
      void main() {
        vLocalPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      varying vec3 vNormalWorld;
      varying vec3 vLocalPos;
      varying vec3 vViewDir;

      // Analytic hexagonal honeycomb distance
      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.73205)));
        return max(c, p.x);
      }

      float hexGrid(vec2 uv, float scale) {
        vec2 r = vec2(1.0, 1.73205);
        vec2 h = r * 0.5;
        vec2 p = uv * scale;
        vec2 a = mod(p, r) - h;
        vec2 b = mod(p - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = 0.5 - hexDist(gv);
        return smoothstep(0.08, 0.0, d);
      }

      void main() {
        float theta = atan(vLocalPos.z, vLocalPos.x);
        float phi = asin(clamp(vLocalPos.y, -0.999, 0.999));
        vec2 sphereUv = vec2(theta / 3.14159, phi / 1.57079);

        float hex = hexGrid(sphereUv * vec2(2.4, 1.3), 8.5);
        float arcWave = sin(vLocalPos.y * 16.0 - uTime * 5.2 + sin(theta * 5.0 + uTime * 2.5) * 2.0);
        float lightning = smoothstep(0.92, 1.0, arcWave);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalWorld), normalize(vViewDir))), 2.2);

        vec3 cyanCol = vec3(0.24, 0.82, 1.0);
        vec3 violetCol = vec3(0.68, 0.35, 1.0);
        vec3 col = mix(cyanCol, violetCol, 0.45 + 0.4 * sin(uTime * 2.0 + phi * 4.0));
        col += vec3(0.85, 0.95, 1.0) * lightning * 0.65;

        float alpha = (hex * (0.34 + fresnel * 0.52) + fresnel * 0.24 + lightning * 0.28) * uSurge;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
  const hexDomeMesh = new THREE.Mesh(hexDomeGeo, hexDomeMat);
  barrierGroup.add(hexDomeMesh);

  // Base cavitation shock ring where barrier meets cavern water/floor
  const baseShockGeo = new THREE.RingGeometry(44, 54, 48);
  const baseShockMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const baseShockMesh = new THREE.Mesh(baseShockGeo, baseShockMat);
  baseShockMesh.rotation.x = -Math.PI / 2;
  baseShockMesh.position.y = -24;
  barrierGroup.add(baseShockMesh);
  disposables.push(hexDomeGeo, hexDomeMat, baseShockGeo, baseShockMat);

  // 7. Volumetric GLSL Gamma-Plasma Cavitation Beam (from Mouth / Throat Lens)
  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, 0.5, 15.5);
  beamGroup.visible = false;
  headGroup.add(beamGroup);

  const beamUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 1.0 },
  };
  const beamOuterGeo = new THREE.CylinderGeometry(5.6, 2.0, 240, 20, 12, true);
  beamOuterGeo.translate(0, 120, 0);
  beamOuterGeo.rotateX(Math.PI / 2);
  const beamOuterMat = new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      varying vec2 vUv;
      void main() {
        float helix = sin(vUv.x * 18.85 + vUv.y * 28.0 - uTime * 14.0) * 0.5 + 0.5;
        float surge = sin(vUv.y * 42.0 - uTime * 22.0) * 0.5 + 0.5;
        float tipFade = smoothstep(1.0, 0.72, vUv.y);
        vec3 outerViolet = vec3(0.68, 0.28, 1.0);
        vec3 innerCyan = vec3(0.42, 0.88, 1.0);
        vec3 col = mix(outerViolet, innerCyan, helix * 0.65);
        float alpha = (0.35 + helix * 0.35 + surge * 0.25) * tipFade * uPulse;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const beamOuter = new THREE.Mesh(beamOuterGeo, beamOuterMat);
  beamGroup.add(beamOuter);

  const beamCoreGeo = new THREE.CylinderGeometry(2.1, 1.0, 240, 14);
  beamCoreGeo.translate(0, 120, 0);
  beamCoreGeo.rotateX(Math.PI / 2);
  const beamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xf5f3ff,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beamCore = new THREE.Mesh(beamCoreGeo, beamCoreMat);
  beamGroup.add(beamCore);
  disposables.push(beamOuterGeo, beamOuterMat, beamCoreGeo, beamCoreMat);

  // 8. Bio-Sonar Vision [N] Wireframe Hull + Cherenkov PointLight
  const visionGeo = new THREE.SphereGeometry(42, 16, 12);
  const visionOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.5,
  });
  const visionOutlineMesh = new THREE.Mesh(visionGeo, visionOutlineMat);
  visionOutlineMesh.position.set(0, 26, 0);
  visionOutlineMesh.visible = false;
  root.add(visionOutlineMesh);
  disposables.push(visionGeo, visionOutlineMat);

  const auraLight = new THREE.PointLight(0x38bdf8, 0.8, 180, 1.25);
  auraLight.position.set(0, 32, 14);
  root.add(auraLight);

  return {
    root,
    bodyGroup,
    neckGroup,
    headGroup,
    jawGroup,
    leftWingPivot,
    rightWingPivot,
    limbs,
    tailSegments,
    barrierGroup,
    barrierUniforms,
    beamGroup,
    beamUniforms,
    crystalMats: [cherenkovMat, violetReactorMat],
    eyeMat,
    auraLight,
    visionOutlineMesh,
    visionOutlineMat,
    dispose: () => {
      root.parent?.remove(root);
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
      disposables.length = 0;
    },
  };
}

export class AetherChernobogManager {
  public readonly state: ChernobogStateSnapshot;
  public readonly rig: ChernobogRigHandles;

  constructor(scene: THREE.Scene) {
    this.state = createInitialChernobogState();
    this.rig = buildAetherChernobogRig();
    this.rig.root.position.set(this.state.x, this.state.y, this.state.z);
    this.rig.root.rotation.y = this.state.yaw;
    scene.add(this.rig.root);
  }

  public triggerManualAwakenAndBeam(): void {
    this.state.discovered = true;
    this.state.awakened = true;
    this.state.behaviorState = 'GAMMA_BARRIER_SURGE';
    this.state.stateTimer = 0;
    this.state.beamTimer = 7.5;
    this.state.barrierActive = true;
    this.state.beamFiring = true;
    this.state.cherenkovOutputPct = 100;
    this.state.activeAlert = 'AETHER-CHERNOBOG AWAKENED · GAMMA-PLASMA BEAM ACTIVE';
  }

  public triggerWingedConduitTransit(cfg?: ChernobogConduitConfig): void {
    if (!cfg?.enabled) return;
    this.state.discovered = true;
    this.state.awakened = true;
    this.state.portalCooldown = 0;
    if (this.state.currentZone === 'deep_lake') {
      this.state.conduitTransit = {
        conduit: 'lake_to_primary',
        direction: 1,
        fromZone: 'deep_lake',
        toZone: 'primary_reservoir',
        progress: 0.02,
      };
    } else if (this.state.currentZone === 'primary_reservoir') {
      this.state.conduitTransit = {
        conduit: 'primary_to_secondary',
        direction: 1,
        fromZone: 'primary_reservoir',
        toZone: 'secondary_reservoir',
        progress: 0.02,
      };
    } else {
      this.state.conduitTransit = {
        conduit: 'primary_to_secondary',
        direction: -1,
        fromZone: 'secondary_reservoir',
        toZone: 'primary_reservoir',
        progress: 0.98,
      };
    }
    this.state.behaviorState = 'CONDUIT_SHRUNK_TRANSIT';
  }

  public resetToDormancy(): void {
    const fresh = createInitialChernobogState();
    Object.assign(this.state, fresh);
    this.rig.root.scale.setScalar(1.0);
    this.rig.root.position.set(this.state.x, this.state.y, this.state.z);
    this.rig.root.rotation.y = this.state.yaw;
  }

  public forceDrainAndRetreat(): void {
    triggerChernobogEnergyDrainAndRetreat(this.state);
  }

  public getFearSource(): {
    awakened: boolean;
    zone: ChernobogZoneId;
    pos: { x: number; y: number; z: number };
  } {
    return {
      awakened: this.state.awakened,
      zone: this.state.currentZone,
      pos: { x: this.state.x, y: this.state.y, z: this.state.z },
    };
  }

  public update(
    input: ChernobogSimInput,
    _creatures: AquaticCreatureInstance[]
  ): ChernobogSimResult {
    const sim = stepChernobogSimulation(this.state, input);
    const { rig, state } = this;
    const t = input.elapsed;

    rig.root.position.set(state.x, state.y, state.z);
    rig.root.rotation.y = state.yaw;
    rig.root.scale.setScalar(state.scaleFactor);

    const isFlying =
      state.behaviorState === 'WINGED_ASCENT' ||
      state.behaviorState === 'RESERVOIR_FLIGHT';
    const isSleeping = state.behaviorState === 'HADAL_DORMANCY';

    // Realistic crouched sleeping posture vs towering awakened stance
    const targetBodyY = isSleeping ? -4.2 + Math.sin(t * 0.65) * 0.45 : Math.sin(t * 1.4) * 0.7;
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, targetBodyY, 3.5, input.dt);

    // Serpentine neck & head breathing / roar articulation
    const targetNeckPitch = isSleeping ? 0.36 + Math.sin(t * 0.65) * 0.03 : state.beamFiring ? -0.18 : 0.04;
    rig.neckGroup.rotation.x = THREE.MathUtils.damp(rig.neckGroup.rotation.x, targetNeckPitch, 4.0, input.dt);

    // Wing articulation: folded low & tucked while sleeping, sweeping during ascent/flight
    const flapSpeed = isFlying ? 2.4 : isSleeping ? 0.55 : 1.35;
    const flapAmp = isFlying ? 0.48 : isSleeping ? 0.025 : 0.16;
    const baseWingLift = isSleeping ? -0.58 : 0.16;
    const flap = baseWingLift + Math.sin(t * flapSpeed) * flapAmp;
    rig.leftWingPivot.rotation.z = flap;
    rig.rightWingPivot.rotation.z = -flap;
    rig.leftWingPivot.rotation.y = THREE.MathUtils.damp(
      rig.leftWingPivot.rotation.y,
      isSleeping ? 0.55 : 0.05,
      4.0,
      input.dt
    );
    rig.rightWingPivot.rotation.y = THREE.MathUtils.damp(
      rig.rightWingPivot.rotation.y,
      isSleeping ? -0.55 : -0.05,
      4.0,
      input.dt
    );

    // Jaw opens wide during Gamma-Plasma Beam fire
    const targetJaw = state.beamFiring ? 0.58 : state.awakened ? 0.16 : 0.01;
    rig.jawGroup.rotation.x = THREE.MathUtils.damp(rig.jawGroup.rotation.x, targetJaw, 7, input.dt);

    // Serpentine 10-segment tail sweep
    for (let i = 0; i < rig.tailSegments.length; i++) {
      const freq = isSleeping ? 0.45 : 1.9;
      rig.tailSegments[i].rotation.y = Math.sin(t * freq - i * 0.42) * (isSleeping ? 0.03 : 0.15);
    }

    // Hexagonal Magneto-Plasma Barrier GLSL shader animation
    rig.barrierGroup.visible = state.barrierActive;
    if (state.barrierActive) {
      rig.barrierGroup.rotation.y = t * 0.24;
      rig.barrierUniforms.uTime.value = t;
      rig.barrierUniforms.uSurge.value = state.beamFiring ? 1.15 : 0.85;
    }

    // Focused Gamma-Plasma Cavitation Beam pulse
    rig.beamGroup.visible = state.beamFiring;
    if (state.beamFiring) {
      rig.beamUniforms.uTime.value = t;
      rig.beamUniforms.uPulse.value = 0.88 + Math.sin(t * 19.0) * 0.14;
      const pulse = 1.0 + Math.sin(t * 22.0) * 0.1;
      rig.beamGroup.scale.set(pulse, pulse, 1);
    }

    // Stealthy dim ember while sleeping -> blinding Cherenkov surge when awakened
    const glowScale = isSleeping ? 0.16 : state.cherenkovOutputPct / 45;
    for (let i = 0; i < rig.crystalMats.length; i++) {
      rig.crystalMats[i].emissiveIntensity =
        (isSleeping ? 0.22 : 0.95) + glowScale * 1.1 + Math.sin(t * 2.2 + i) * 0.12;
    }
    rig.eyeMat.emissiveIntensity = isSleeping ? 0.28 : 2.9;
    rig.auraLight.intensity = isSleeping ? 0.55 : 2.8 + glowScale * 3.0;
    rig.visionOutlineMesh.visible = input.visionModeActive;

    return sim;
  }

  public getTelemetry(
    probePos: { x: number; y: number; z: number },
    waterSurfaceY: number = DEEP_LAKE_BOUNDS.waterSurfaceY
  ): AetherChernobogTelemetry {
    const profile = getDeepLakeDepthProfile(this.state.y, waterSurfaceY);
    const distWorld = Math.hypot(
      probePos.x - this.state.x,
      probePos.y - this.state.y,
      probePos.z - this.state.z
    );

    return {
      discovered: this.state.discovered,
      codeName: 'AETHER-CHERNOBOG',
      title: 'The Hadal Cherenkov Sovereign',
      classification: 'Singular Thermonuclear Abyssal Titan',
      behaviorState: this.state.behaviorState,
      currentZone: this.state.currentZone,
      awakened: this.state.awakened,
      scaleFactor: Number(this.state.scaleFactor.toFixed(2)),
      loreHeightM: Math.round(CHERNOBOG_LORE_HEIGHT_M * this.state.scaleFactor),
      loreLengthM: Math.round(CHERNOBOG_LORE_LENGTH_M * this.state.scaleFactor),
      depthFt: profile.depthFt,
      depthM: profile.depthM,
      distanceM: Math.round(distWorld * 3.1),
      cherenkovOutputPct: this.state.cherenkovOutputPct,
      barrierActive: this.state.barrierActive,
      beamFiring: this.state.beamFiring,
      coords: [Math.round(this.state.x), Math.round(this.state.y), Math.round(this.state.z)],
      activeAlert: this.state.activeAlert,
    };
  }

  public dispose(): void {
    this.rig.dispose();
  }
}
